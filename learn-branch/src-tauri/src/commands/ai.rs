use crate::commands::operation::{SessionOperationState, MAX_SESSION_NODES};
use crate::commands::session::VaultManagerState;
use crate::commands::vault::LockManagerState;
use crate::config::store::load_api_key;
use crate::markdown::{parse_node_file, write_node_to_file, write_session_to_file};
use crate::models::{
    GenerationStatus, LearningNode, LearningSession, LearningStatus, QuestionType, TokenUsage,
};
use crate::services::context_builder::BranchContextBuilder;
use crate::services::deepseek_client::{ChatMessage, DeepSeekClient};
use crate::services::draft_store::{
    answer_draft_dir, delete_answer_draft, load_answer_draft, save_answer_draft, AnswerDraft,
};
use crate::vault::{VaultLockManager, VaultManager};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, State};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBranchRequest {
    pub parent_node_id: String,
    pub question: String,
    pub question_description: String,
    pub question_type: QuestionType,
    pub model: String,
    pub request_id: String,
    #[serde(default)]
    pub temperature: Option<f32>,
    #[serde(default)]
    pub thinking_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBranchResponse {
    pub node_id: String,
    pub request_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateLearningSessionRequest {
    pub title: String,
    pub question: String,
    pub model: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub thinking_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateLearningSessionResponse {
    pub session: LearningSession,
    pub node_id: String,
    pub request_id: String,
    pub generation_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateRootQuestionRequest {
    pub session_id: String,
    pub question: String,
    pub model: String,
    pub temperature: Option<f32>,
    #[serde(default)]
    pub thinking_enabled: bool,
}

fn vault_path(vault_state: &VaultManagerState) -> Result<PathBuf, String> {
    vault_state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .get_vault_path()
        .ok_or_else(|| "Vault path not configured".to_string())
        .map(Path::to_path_buf)
}

fn persist_node(
    node: &LearningNode,
    node_path: &Path,
    owner: &str,
    lock_manager: &VaultLockManager,
) -> Result<u64, String> {
    lock_manager
        .acquire_lock(node_path, owner)
        .map_err(|error| error.to_string())?;
    let result = write_node_to_file(node, node_path).map_err(|error| error.to_string());
    let _ = lock_manager.release_lock(node_path, owner);
    result?;
    lock_manager
        .file_version(node_path)
        .map_err(|error| error.to_string())
}

fn persist_if_current(
    node: &LearningNode,
    node_path: &Path,
    owner: &str,
    lock_manager: &VaultLockManager,
    expected_version: Option<u64>,
) -> Result<u64, String> {
    lock_manager
        .acquire_lock(node_path, owner)
        .map_err(|error| error.to_string())?;

    let result = expected_version
        .map(|version| lock_manager.check_version(node_path, version))
        .transpose()
        .map_err(|error| error.to_string())
        .and_then(|_| parse_node_file(node_path).map_err(|error| error.to_string()))
        .map_err(|error| error.to_string())
        .and_then(|current| {
            if current.request_id != node.request_id {
                return Err("A newer generation request replaced this response".to_string());
            }
            write_node_to_file(node, node_path).map_err(|error| error.to_string())
        });

    let _ = lock_manager.release_lock(node_path, owner);
    result?;
    lock_manager
        .file_version(node_path)
        .map_err(|error| error.to_string())
}

fn persist_request_replacement(
    node: &LearningNode,
    node_path: &Path,
    previous_request_id: &Option<String>,
    owner: &str,
    lock_manager: &VaultLockManager,
    expected_version: u64,
) -> Result<u64, String> {
    lock_manager
        .acquire_lock(node_path, owner)
        .map_err(|error| error.to_string())?;

    let result = lock_manager
        .check_version(node_path, expected_version)
        .map_err(|error| error.to_string())
        .and_then(|_| parse_node_file(node_path).map_err(|error| error.to_string()))
        .and_then(|current| {
            if &current.request_id != previous_request_id {
                return Err("A newer generation request replaced this retry".to_string());
            }
            write_node_to_file(node, node_path).map_err(|error| error.to_string())
        });

    let _ = lock_manager.release_lock(node_path, owner);
    result?;
    lock_manager
        .file_version(node_path)
        .map_err(|error| error.to_string())
}

fn fail_node(
    node: &mut LearningNode,
    error: &str,
    node_path: &Path,
    owner: &str,
    lock_manager: &VaultLockManager,
    expected_version: u64,
) -> String {
    node.generation_status = GenerationStatus::Failed;
    node.last_error = Some(error.to_string());
    node.attempt_count += 1;
    node.updated_at = chrono::Utc::now().to_rfc3339();

    match persist_if_current(node, node_path, owner, lock_manager, Some(expected_version)) {
        Ok(_) => error.to_string(),
        Err(persist_error) => format!("{error}; failed to persist error state: {persist_error}"),
    }
}

struct GenerationStorage<'a> {
    vault_path: &'a Path,
    draft_dir: &'a Path,
    owner: &'a str,
    lock_manager: &'a VaultLockManager,
}

async fn generate_node(
    mut node: LearningNode,
    messages: Vec<ChatMessage>,
    temperature: Option<f32>,
    persist_draft: bool,
    storage: GenerationStorage<'_>,
) -> Result<LearningNode, String> {
    let node_path = storage.vault_path.join(VaultManager::node_file_name(&node));

    if persist_draft {
        persist_node(&node, &node_path, storage.owner, storage.lock_manager)?;
    }

    node.generation_status = GenerationStatus::Generating;
    node.last_error = None;
    node.updated_at = chrono::Utc::now().to_rfc3339();
    let generation_version =
        persist_if_current(&node, &node_path, storage.owner, storage.lock_manager, None)?;

    let api_key = match load_api_key() {
        Ok(api_key) => api_key,
        Err(error) => {
            return Err(fail_node(
                &mut node,
                &error,
                &node_path,
                storage.owner,
                storage.lock_manager,
                generation_version,
            ));
        }
    };
    let client = match DeepSeekClient::new(api_key) {
        Ok(client) => client,
        Err(error) => {
            return Err(fail_node(
                &mut node,
                &error.to_string(),
                &node_path,
                storage.owner,
                storage.lock_manager,
                generation_version,
            ));
        }
    };
    let response = match client.chat(&node.model, messages, temperature).await {
        Ok(response) => response,
        Err(error) => {
            let message = format!("API call failed: {error}");
            return Err(fail_node(
                &mut node,
                &message,
                &node_path,
                storage.owner,
                storage.lock_manager,
                generation_version,
            ));
        }
    };

    let Some(answer) = response
        .choices
        .first()
        .map(|choice| choice.message.content.clone())
    else {
        let message = "No answer in API response";
        return Err(fail_node(
            &mut node,
            message,
            &node_path,
            storage.owner,
            storage.lock_manager,
            generation_version,
        ));
    };

    // The generated answer deliberately stays out of the Obsidian Vault until
    // the user reviews and commits it through update_node_content.
    node.generation_status = GenerationStatus::Ready;
    node.learning_status = LearningStatus::Exploring;
    node.last_error = None;
    node.usage = Some(TokenUsage {
        prompt_tokens: response.usage.prompt_tokens,
        completion_tokens: response.usage.completion_tokens,
        cache_hit_tokens: response.usage.prompt_cache_hit_tokens,
        cache_miss_tokens: response.usage.prompt_cache_miss_tokens,
        reasoning_tokens: None,
    });
    node.attempt_count += 1;
    node.updated_at = chrono::Utc::now().to_rfc3339();
    let answer_draft = AnswerDraft {
        node_id: node.id.clone(),
        request_id: node.request_id.clone(),
        answer_markdown: answer,
        generated_at: chrono::Utc::now().to_rfc3339(),
        node_updated_at: node.updated_at.clone(),
    };
    if let Err(error) = save_answer_draft(storage.draft_dir, &answer_draft) {
        return Err(fail_node(
            &mut node,
            &error,
            &node_path,
            storage.owner,
            storage.lock_manager,
            generation_version,
        ));
    }
    if let Err(error) = persist_if_current(
        &node,
        &node_path,
        storage.owner,
        storage.lock_manager,
        Some(generation_version),
    ) {
        let _ = delete_answer_draft(storage.draft_dir, &node.id);
        return Err(error);
    }

    Ok(node)
}

fn ensure_node_capacity(nodes: &HashMap<String, LearningNode>) -> Result<(), String> {
    if nodes.len() >= MAX_SESSION_NODES {
        return Err(format!(
            "This session has reached the {MAX_SESSION_NODES}-node limit"
        ));
    }
    Ok(())
}

fn overlay_pending_answers(
    nodes: &mut HashMap<String, LearningNode>,
    draft_dir: &Path,
) -> Result<(), String> {
    for node in nodes.values_mut() {
        if let Some(draft) = load_answer_draft(draft_dir, &node.id)? {
            if draft.request_id == node.request_id {
                node.answer_markdown = draft.answer_markdown;
            }
        }
    }
    Ok(())
}

/// Creates a complete session record before starting root-node generation, so
/// an API failure still leaves a recoverable session and failed node on disk.
#[tauri::command]
pub async fn create_learning_session(
    request: CreateLearningSessionRequest,
    owner: String,
    vault_state: State<'_, VaultManagerState>,
    lock_state: State<'_, LockManagerState>,
    operation_state: State<'_, SessionOperationState>,
    app: AppHandle,
) -> Result<CreateLearningSessionResponse, String> {
    let title = request.title.trim();
    let question = request.question.trim();
    if title.is_empty() || question.is_empty() {
        return Err("Session title and root question are required".to_string());
    }

    let session_id = uuid::Uuid::new_v4().to_string();
    let node_id = uuid::Uuid::new_v4().to_string();
    let request_id = format!("req-{}", uuid::Uuid::new_v4());
    let _operation = operation_state.try_acquire(&session_id)?;
    let vault_path = vault_path(&vault_state)?;
    let draft_dir = answer_draft_dir(&app)?;

    let session = LearningSession::new(session_id.clone(), title.to_string(), node_id.clone());
    let session_path = vault_path.join(format!("session-{session_id}.md"));
    let body = if request.description.trim().is_empty() {
        format!("# {title}\n")
    } else {
        format!("# {title}\n\n{}\n", request.description.trim())
    };

    lock_state
        .manager
        .acquire_lock(&session_path, &owner)
        .map_err(|error| error.to_string())?;
    let write_result =
        write_session_to_file(&session, &session_path, &body).map_err(|error| error.to_string());
    let _ = lock_state.manager.release_lock(&session_path, &owner);
    write_result?;

    let mut node = LearningNode::new(
        node_id.clone(),
        session_id,
        None,
        question.to_string(),
        request.model,
    );
    node.question_type = QuestionType::Root;
    node.thinking_enabled = request.thinking_enabled;
    node.request_id = Some(request_id.clone());

    let messages = vec![ChatMessage {
        role: "user".to_string(),
        content: question.to_string(),
    }];
    let generation_error = generate_node(
        node,
        messages,
        None,
        true,
        GenerationStorage {
            vault_path: &vault_path,
            draft_dir: &draft_dir,
            owner: &owner,
            lock_manager: &lock_state.manager,
        },
    )
    .await
    .err();

    Ok(CreateLearningSessionResponse {
        session,
        node_id,
        request_id,
        generation_error,
    })
}

#[tauri::command]
pub async fn create_branch(
    request: CreateBranchRequest,
    owner: String,
    vault_state: State<'_, VaultManagerState>,
    lock_state: State<'_, LockManagerState>,
    operation_state: State<'_, SessionOperationState>,
    app: AppHandle,
) -> Result<CreateBranchResponse, String> {
    let question = request.question.trim().to_string();
    let question_description = request.question_description.trim().to_string();
    if question.is_empty() || question_description.is_empty() {
        return Err("Branch question and question description are required".to_string());
    }

    let (session_id, vault_path) = {
        let manager = vault_state
            .manager
            .lock()
            .map_err(|_| "Vault manager lock is poisoned".to_string())?;
        let parent = manager
            .load_node(&request.parent_node_id)
            .map_err(|error| format!("Failed to load parent node: {error}"))?;
        let path = manager
            .get_vault_path()
            .ok_or_else(|| "Vault path not configured".to_string())?
            .to_path_buf();
        (parent.session_id, path)
    };
    let _operation = operation_state.try_acquire(&session_id)?;
    let draft_dir = answer_draft_dir(&app)?;

    let mut all_nodes = vault_state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .load_nodes(&session_id)
        .map_err(|error| format!("Failed to load nodes: {error}"))?;
    overlay_pending_answers(&mut all_nodes, &draft_dir)?;

    if let Some(existing) = all_nodes
        .values()
        .find(|node| node.request_id.as_deref() == Some(request.request_id.as_str()))
    {
        return Ok(CreateBranchResponse {
            node_id: existing.id.clone(),
            request_id: request.request_id,
        });
    }
    ensure_node_capacity(&all_nodes)?;

    let mut messages =
        BranchContextBuilder::build_context_with_budget(&request.parent_node_id, &all_nodes, None)
            .map_err(|error| format!("Failed to build context: {error}"))?;
    messages.push(ChatMessage {
        role: "user".to_string(),
        content: question_description.clone(),
    });

    let node_id = uuid::Uuid::new_v4().to_string();
    let mut node = LearningNode::new(
        node_id.clone(),
        session_id,
        Some(request.parent_node_id),
        question,
        request.model,
    );
    node.question_description = Some(question_description);
    node.question_type = request.question_type;
    node.thinking_enabled = request.thinking_enabled;
    node.request_id = Some(request.request_id.clone());

    generate_node(
        node,
        messages,
        request.temperature,
        true,
        GenerationStorage {
            vault_path: &vault_path,
            draft_dir: &draft_dir,
            owner: &owner,
            lock_manager: &lock_state.manager,
        },
    )
    .await?;

    Ok(CreateBranchResponse {
        node_id,
        request_id: request.request_id,
    })
}

#[tauri::command]
pub async fn retry_branch(
    node_id: String,
    owner: String,
    vault_state: State<'_, VaultManagerState>,
    lock_state: State<'_, LockManagerState>,
    operation_state: State<'_, SessionOperationState>,
    app: AppHandle,
) -> Result<LearningNode, String> {
    let (mut node, vault_path) = {
        let manager = vault_state
            .manager
            .lock()
            .map_err(|_| "Vault manager lock is poisoned".to_string())?;
        let node = manager
            .load_node(&node_id)
            .map_err(|error| format!("Failed to load node: {error}"))?;
        let path = manager
            .get_vault_path()
            .ok_or_else(|| "Vault path not configured".to_string())?
            .to_path_buf();
        (node, path)
    };
    let _operation = operation_state.try_acquire(&node.session_id)?;
    let draft_dir = answer_draft_dir(&app)?;
    let node_path = VaultManager::find_node_path_in(&vault_path, &node.id)
        .map_err(|error| error.to_string())?;
    let retry_version = lock_state
        .manager
        .file_version(&node_path)
        .map_err(|error| error.to_string())?;

    let mut all_nodes = vault_state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .load_nodes(&node.session_id)
        .map_err(|error| format!("Failed to load nodes: {error}"))?;
    overlay_pending_answers(&mut all_nodes, &draft_dir)?;

    let mut messages = if let Some(parent_id) = &node.parent_id {
        BranchContextBuilder::build_context_with_budget(parent_id, &all_nodes, None)
            .map_err(|error| format!("Failed to build context: {error}"))?
    } else {
        Vec::new()
    };
    messages.push(ChatMessage {
        role: "user".to_string(),
        content: node.prompt_question().to_string(),
    });

    let previous_request_id = node.request_id.clone();
    node.request_id = Some(format!("req-{}", uuid::Uuid::new_v4()));
    persist_request_replacement(
        &node,
        &node_path,
        &previous_request_id,
        &owner,
        &lock_state.manager,
        retry_version,
    )?;
    generate_node(
        node,
        messages,
        None,
        false,
        GenerationStorage {
            vault_path: &vault_path,
            draft_dir: &draft_dir,
            owner: &owner,
            lock_manager: &lock_state.manager,
        },
    )
    .await
}

/// Backward-compatible root command for existing callers.
#[tauri::command]
pub async fn create_root_question(
    request: CreateRootQuestionRequest,
    owner: String,
    vault_state: State<'_, VaultManagerState>,
    lock_state: State<'_, LockManagerState>,
    operation_state: State<'_, SessionOperationState>,
    app: AppHandle,
) -> Result<CreateBranchResponse, String> {
    let _operation = operation_state.try_acquire(&request.session_id)?;
    let vault_path = vault_path(&vault_state)?;
    let draft_dir = answer_draft_dir(&app)?;
    let nodes = vault_state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .load_nodes(&request.session_id)
        .map_err(|error| format!("Failed to load nodes: {error}"))?;
    ensure_node_capacity(&nodes)?;

    let node_id = uuid::Uuid::new_v4().to_string();
    let request_id = format!("req-{}", uuid::Uuid::new_v4());
    let mut node = LearningNode::new(
        node_id.clone(),
        request.session_id,
        None,
        request.question.clone(),
        request.model,
    );
    node.question_type = QuestionType::Root;
    node.thinking_enabled = request.thinking_enabled;
    node.request_id = Some(request_id.clone());

    generate_node(
        node,
        vec![ChatMessage {
            role: "user".to_string(),
            content: request.question,
        }],
        request.temperature,
        true,
        GenerationStorage {
            vault_path: &vault_path,
            draft_dir: &draft_dir,
            owner: &owner,
            lock_manager: &lock_state.manager,
        },
    )
    .await?;

    Ok(CreateBranchResponse {
        node_id,
        request_id,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enforces_session_node_limit() {
        let mut nodes = HashMap::new();
        for index in 0..MAX_SESSION_NODES {
            let node = LearningNode::new(
                index.to_string(),
                "session".to_string(),
                None,
                "question".to_string(),
                "model".to_string(),
            );
            nodes.insert(node.id.clone(), node);
        }

        assert!(ensure_node_capacity(&nodes).is_err());
    }

    #[test]
    fn rejects_final_write_after_external_modification() {
        let directory = tempfile::tempdir().unwrap();
        let node_path = directory.path().join("node-1.md");
        let lock_manager = VaultLockManager::new();
        let mut node = LearningNode::new(
            "1".to_string(),
            "session".to_string(),
            None,
            "question".to_string(),
            "model".to_string(),
        );
        node.request_id = Some("request-1".to_string());
        let version = persist_node(&node, &node_path, "test", &lock_manager).unwrap();

        std::thread::sleep(std::time::Duration::from_millis(10));
        std::fs::write(&node_path, "external edit").unwrap();
        node.answer_markdown = "late response".to_string();

        let result = persist_if_current(&node, &node_path, "test", &lock_manager, Some(version));
        assert!(result.is_err());
        assert_eq!(std::fs::read_to_string(node_path).unwrap(), "external edit");
    }

    #[test]
    fn retry_can_replace_the_previous_request_id() {
        let directory = tempfile::tempdir().unwrap();
        let node_path = directory.path().join("node-1.md");
        let lock_manager = VaultLockManager::new();
        let mut node = LearningNode::new(
            "1".to_string(),
            "session".to_string(),
            None,
            "question".to_string(),
            "model".to_string(),
        );
        node.request_id = Some("request-1".to_string());
        let version = persist_node(&node, &node_path, "test", &lock_manager).unwrap();

        let previous_request_id = node.request_id.clone();
        node.request_id = Some("request-2".to_string());
        let replacement_version = persist_request_replacement(
            &node,
            &node_path,
            &previous_request_id,
            "test",
            &lock_manager,
            version,
        )
        .unwrap();

        let persisted = parse_node_file(&node_path).unwrap();
        assert_eq!(persisted.request_id.as_deref(), Some("request-2"));
        assert!(persist_if_current(
            &node,
            &node_path,
            "test",
            &lock_manager,
            Some(replacement_version)
        )
        .is_ok());
    }

    #[test]
    fn rejects_final_write_after_newer_request_id() {
        let directory = tempfile::tempdir().unwrap();
        let node_path = directory.path().join("node-1.md");
        let lock_manager = VaultLockManager::new();
        let mut late_node = LearningNode::new(
            "1".to_string(),
            "session".to_string(),
            None,
            "question".to_string(),
            "model".to_string(),
        );
        late_node.request_id = Some("request-1".to_string());

        let mut current_node = late_node.clone();
        current_node.request_id = Some("request-2".to_string());
        let version = persist_node(&current_node, &node_path, "test", &lock_manager).unwrap();
        late_node.answer_markdown = "late response".to_string();

        let result =
            persist_if_current(&late_node, &node_path, "test", &lock_manager, Some(version));
        assert!(result.is_err());
        assert_eq!(
            parse_node_file(&node_path).unwrap().request_id.as_deref(),
            Some("request-2")
        );
    }
}
