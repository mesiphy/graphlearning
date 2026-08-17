use crate::markdown::{parse_node_file, write_node_to_file, write_session_to_file};
use crate::models::{
    GenerationStatus, LearningNode, LearningSession, LearningStatus, QuestionType,
};
use crate::services::draft_store::{
    answer_draft_dir, delete_answer_draft, load_answer_draft as read_answer_draft, AnswerDraft,
};
use crate::vault::{VaultLockManager, VaultManager};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, State};

use super::operation::SessionOperationState;
use super::session::VaultManagerState;
use super::vault::LockManagerState;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteNodeResponse {
    pub deleted_node_ids: Vec<String>,
    pub trash_path: String,
}

fn collect_subtree_ids(
    root_node_id: &str,
    nodes: &HashMap<String, LearningNode>,
) -> Result<Vec<String>, String> {
    if !nodes.contains_key(root_node_id) {
        return Err(format!("Node not found: {root_node_id}"));
    }

    let mut result = Vec::new();
    let mut pending = vec![root_node_id.to_string()];
    let mut visited = HashSet::new();

    while let Some(node_id) = pending.pop() {
        if !visited.insert(node_id.clone()) {
            return Err(
                "The node hierarchy contains a cycle and cannot be deleted safely".to_string(),
            );
        }
        result.push(node_id.clone());

        let mut children = nodes
            .values()
            .filter(|node| node.parent_id.as_deref() == Some(node_id.as_str()))
            .map(|node| node.id.clone())
            .collect::<Vec<_>>();
        children.sort();
        pending.extend(children.into_iter().rev());
    }

    Ok(result)
}

fn move_subtree_to_trash(
    vault_path: &Path,
    node_ids: &[String],
    root_node_id: &str,
    owner: &str,
    lock_manager: &VaultLockManager,
) -> Result<PathBuf, String> {
    let timestamp = chrono::Utc::now().format("%Y%m%dT%H%M%S%3fZ");
    let relative_trash_path =
        PathBuf::from(".learnbranch-trash").join(format!("{timestamp}-{root_node_id}"));
    let trash_path = vault_path.join(&relative_trash_path);
    fs::create_dir_all(&trash_path)
        .map_err(|error| format!("Failed to create the recovery directory: {error}"))?;

    let files = node_ids
        .iter()
        .map(|node_id| {
            let source = vault_path.join(format!("node-{node_id}.md"));
            let destination = trash_path.join(format!("node-{node_id}.md"));
            (source, destination)
        })
        .collect::<Vec<_>>();

    for (source, _) in &files {
        if !source.is_file() {
            return Err(format!("Node file not found: {}", source.display()));
        }
    }

    let mut acquired = Vec::new();
    for (source, _) in &files {
        match lock_manager.acquire_lock(source, owner) {
            Ok(version) => acquired.push((source.clone(), version)),
            Err(error) => {
                for (path, _) in &acquired {
                    let _ = lock_manager.release_lock(path, owner);
                }
                return Err(error.to_string());
            }
        }
    }

    let mut moved = Vec::new();
    let move_result = files.iter().try_for_each(|(source, destination)| {
        let expected_version = acquired
            .iter()
            .find(|(path, _)| path == source)
            .map(|(_, version)| *version)
            .ok_or_else(|| "Internal lock bookkeeping error".to_string())?;
        lock_manager
            .check_version(source, expected_version)
            .map_err(|error| error.to_string())?;
        fs::rename(source, destination)
            .map_err(|error| format!("Failed to move a node to recovery storage: {error}"))?;
        moved.push((source.clone(), destination.clone()));
        Ok::<(), String>(())
    });

    if let Err(error) = move_result {
        for (source, destination) in moved.iter().rev() {
            if let Err(rollback_error) = fs::rename(destination, source) {
                eprintln!(
                    "Failed to roll back deleted node {}: {}",
                    source.display(),
                    rollback_error
                );
            }
        }
        for (path, _) in &acquired {
            let _ = lock_manager.release_lock(path, owner);
        }
        return Err(error);
    }

    for (path, _) in &acquired {
        let _ = lock_manager.release_lock(path, owner);
    }

    Ok(relative_trash_path)
}

/// Save a node to disk with lock management
#[tauri::command]
pub fn save_node(
    node: LearningNode,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
) -> Result<(), String> {
    VaultManager::validate_record_id(&node.id).map_err(|error| error.to_string())?;
    let manager = state.manager.lock().unwrap();

    // Get vault path
    let vault_path = manager
        .get_vault_path()
        .ok_or("Vault path not configured")?;

    let file_path = vault_path.join(format!("node-{}.md", node.id));

    // Acquire lock
    lock_state
        .manager
        .acquire_lock(&file_path, &owner)
        .map_err(|e| e.to_string())?;

    // Write to file
    let result = write_node_to_file(&node, &file_path).map_err(|e| e.to_string());

    // Release lock regardless of write result
    let _ = lock_state.manager.release_lock(&file_path, &owner);

    result
}

/// Load an AI answer that is waiting for user review in application storage.
/// Drafts from an older generation request are hidden.
#[tauri::command]
pub fn load_answer_draft(
    node_id: String,
    state: State<VaultManagerState>,
    app: AppHandle,
) -> Result<Option<AnswerDraft>, String> {
    VaultManager::validate_record_id(&node_id).map_err(|error| error.to_string())?;
    let node = state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .load_node(&node_id)
        .map_err(|error| error.to_string())?;
    let draft_dir = answer_draft_dir(&app)?;
    let draft = read_answer_draft(&draft_dir, &node_id)?;

    Ok(draft.filter(|draft| draft.request_id == node.request_id))
}

/// Update the user-owned question and answer fields. The expected values stop
/// an editor opened on stale Vault content from overwriting external changes.
#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn update_node_content(
    node_id: String,
    question: String,
    answer_markdown: String,
    expected_question: String,
    expected_answer_markdown: String,
    expected_updated_at: String,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
    operation_state: State<SessionOperationState>,
    app: AppHandle,
) -> Result<LearningNode, String> {
    VaultManager::validate_record_id(&node_id).map_err(|error| error.to_string())?;
    let question = question.trim();
    if question.is_empty() {
        return Err("Question cannot be empty".to_string());
    }
    let draft_dir = answer_draft_dir(&app)?;
    let draft_to_restore = read_answer_draft(&draft_dir, &node_id)?;

    let (vault_path, session_id) = {
        let manager = state
            .manager
            .lock()
            .map_err(|_| "Vault manager lock is poisoned".to_string())?;
        let existing = manager
            .load_node(&node_id)
            .map_err(|error| error.to_string())?;
        let vault_path = manager
            .get_vault_path()
            .ok_or("Vault path not configured")?
            .to_path_buf();
        (vault_path, existing.session_id)
    };
    let _operation = operation_state.try_acquire(&session_id)?;
    let file_path = vault_path.join(format!("node-{node_id}.md"));
    if !file_path.is_file() {
        return Err(format!("Node file not found: {node_id}"));
    }

    let expected_version = lock_state
        .manager
        .acquire_lock(&file_path, &owner)
        .map_err(|error| error.to_string())?;
    let result = (|| {
        let mut node = parse_node_file(&file_path).map_err(|error| error.to_string())?;
        if node.updated_at != expected_updated_at
            || node.question != expected_question
            || node.answer_markdown != expected_answer_markdown
        {
            return Err(
                "Version conflict: this node changed after the editor was opened".to_string(),
            );
        }
        if node.generation_status == GenerationStatus::Generating {
            return Err("Cannot edit a node while an answer is being generated".to_string());
        }

        node.question = question.to_string();
        node.answer_markdown = answer_markdown;
        node.generation_status = GenerationStatus::Ready;
        node.last_error = None;
        node.updated_at = chrono::Utc::now().to_rfc3339();

        lock_state
            .manager
            .check_version(&file_path, expected_version)
            .map_err(|error| error.to_string())?;
        delete_answer_draft(&draft_dir, &node_id)?;
        if let Err(error) = write_node_to_file(&node, &file_path) {
            if let Some(draft) = &draft_to_restore {
                if let Err(restore_error) =
                    crate::services::draft_store::save_answer_draft(&draft_dir, draft)
                {
                    eprintln!("Failed to restore answer draft after write error: {restore_error}");
                }
            }
            return Err(error.to_string());
        }
        Ok(node)
    })();
    let _ = lock_state.manager.release_lock(&file_path, &owner);
    let node = result?;

    Ok(node)
}

/// Save a session to disk with lock management
#[tauri::command]
pub fn save_session(
    session: LearningSession,
    body: String,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
) -> Result<(), String> {
    VaultManager::validate_record_id(&session.id).map_err(|error| error.to_string())?;
    let manager = state.manager.lock().unwrap();

    // Get vault path
    let vault_path = manager
        .get_vault_path()
        .ok_or("Vault path not configured")?;

    let file_path = vault_path.join(format!("session-{}.md", session.id));

    // Acquire lock
    lock_state
        .manager
        .acquire_lock(&file_path, &owner)
        .map_err(|e| e.to_string())?;

    // Write to file
    let result = write_session_to_file(&session, &file_path, &body).map_err(|e| e.to_string());

    // Release lock regardless of write result
    let _ = lock_state.manager.release_lock(&file_path, &owner);

    result
}

/// Delete a non-root branch and all of its descendants. Files are moved into
/// a hidden recovery directory inside the Vault instead of being destroyed.
#[tauri::command]
pub fn delete_node_subtree(
    node_id: String,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
    operation_state: State<SessionOperationState>,
    app: AppHandle,
) -> Result<DeleteNodeResponse, String> {
    VaultManager::validate_record_id(&node_id).map_err(|error| error.to_string())?;
    let (target, nodes, vault_path) = {
        let manager = state
            .manager
            .lock()
            .map_err(|_| "Vault manager lock is poisoned".to_string())?;
        let target = manager
            .load_node(&node_id)
            .map_err(|error| error.to_string())?;
        let nodes = manager
            .load_nodes(&target.session_id)
            .map_err(|error| error.to_string())?;
        let vault_path = manager
            .get_vault_path()
            .ok_or("Vault path not configured")?
            .to_path_buf();
        (target, nodes, vault_path)
    };

    if target.parent_id.is_none() {
        return Err("Root nodes cannot be deleted from the branch panel".to_string());
    }
    let _operation = operation_state.try_acquire(&target.session_id)?;
    let deleted_node_ids = collect_subtree_ids(&node_id, &nodes)?;
    let trash_path = move_subtree_to_trash(
        &vault_path,
        &deleted_node_ids,
        &node_id,
        &owner,
        &lock_state.manager,
    )?;

    if let Ok(draft_dir) = answer_draft_dir(&app) {
        for deleted_id in &deleted_node_ids {
            if let Err(error) = delete_answer_draft(&draft_dir, deleted_id) {
                eprintln!("{error}");
            }
        }
    }

    Ok(DeleteNodeResponse {
        deleted_node_ids,
        trash_path: trash_path.to_string_lossy().replace('\\', "/"),
    })
}

/// Delete a session file with lock management
#[tauri::command]
pub fn delete_session(
    session_id: String,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
) -> Result<(), String> {
    VaultManager::validate_record_id(&session_id).map_err(|error| error.to_string())?;
    let manager = state.manager.lock().unwrap();

    // Get vault path
    let vault_path = manager
        .get_vault_path()
        .ok_or("Vault path not configured")?;

    let file_path = vault_path.join(format!("session-{}.md", session_id));

    // Acquire lock
    lock_state
        .manager
        .acquire_lock(&file_path, &owner)
        .map_err(|e| e.to_string())?;

    // Delete file
    let result = std::fs::remove_file(&file_path).map_err(|e| e.to_string());

    // Release lock regardless of delete result
    let _ = lock_state.manager.release_lock(&file_path, &owner);

    result
}

/// Update node status (question_type and/or learning_status) - P3-09
#[tauri::command]
pub fn update_node_status(
    node_id: String,
    question_type: Option<QuestionType>,
    learning_status: Option<LearningStatus>,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
) -> Result<LearningNode, String> {
    VaultManager::validate_record_id(&node_id).map_err(|error| error.to_string())?;
    let manager = state.manager.lock().unwrap();

    // Get vault path
    let vault_path = manager
        .get_vault_path()
        .ok_or("Vault path not configured")?;

    let file_path = vault_path.join(format!("node-{}.md", node_id));

    // Check if file exists
    if !file_path.exists() {
        return Err(format!("Node file not found: {}", node_id));
    }

    // Acquire lock and retain the disk version so an external edit made while
    // this command is running cannot be overwritten.
    let expected_version = lock_state
        .manager
        .acquire_lock(&file_path, &owner)
        .map_err(|e| e.to_string())?;

    // Read existing node
    let mut node = parse_node_file(&file_path).map_err(|e| {
        let _ = lock_state.manager.release_lock(&file_path, &owner);
        e.to_string()
    })?;

    // Update fields if provided
    if let Some(qt) = question_type {
        node.question_type = qt;
    }
    if let Some(ls) = learning_status {
        node.learning_status = ls;
    }

    // Update timestamp
    node.updated_at = chrono::Utc::now().to_rfc3339();

    // Write back to file
    let write_result = lock_state
        .manager
        .check_version(&file_path, expected_version)
        .map_err(|e| e.to_string())
        .and_then(|_| write_node_to_file(&node, &file_path).map_err(|e| e.to_string()));

    // Release lock
    let _ = lock_state.manager.release_lock(&file_path, &owner);

    write_result?;
    Ok(node)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    fn node(id: &str, parent_id: Option<&str>) -> LearningNode {
        LearningNode::new(
            id.to_string(),
            "session-1".to_string(),
            parent_id.map(str::to_string),
            format!("Question {id}"),
            "deepseek-chat".to_string(),
        )
    }

    #[test]
    fn collects_only_the_selected_branch() {
        let nodes = [
            node("root", None),
            node("branch-a", Some("root")),
            node("branch-a-child", Some("branch-a")),
            node("branch-b", Some("root")),
        ]
        .into_iter()
        .map(|node| (node.id.clone(), node))
        .collect::<HashMap<_, _>>();

        assert_eq!(
            collect_subtree_ids("branch-a", &nodes).unwrap(),
            vec!["branch-a".to_string(), "branch-a-child".to_string()]
        );
    }

    #[test]
    fn moves_deleted_files_to_recovery_storage() {
        let directory = tempdir().unwrap();
        let first = node("branch-a", Some("root"));
        let second = node("branch-a-child", Some("branch-a"));
        for item in [&first, &second] {
            write_node_to_file(item, directory.path().join(format!("node-{}.md", item.id)))
                .unwrap();
        }

        let lock_manager = VaultLockManager::new();
        let relative_path = move_subtree_to_trash(
            directory.path(),
            &[first.id.clone(), second.id.clone()],
            &first.id,
            "test-owner",
            &lock_manager,
        )
        .unwrap();

        assert!(!directory.path().join("node-branch-a.md").exists());
        assert!(!directory.path().join("node-branch-a-child.md").exists());
        assert!(directory
            .path()
            .join(relative_path)
            .join("node-branch-a.md")
            .is_file());
    }
}
