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

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportBranchResponse {
    pub relative_path: String,
    pub node_count: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BranchExportMetadata<'a> {
    schema_version: u32,
    note_type: &'static str,
    session_id: &'a str,
    root_node_id: &'a str,
    root_question: &'a str,
    node_count: usize,
    generated_at: &'a str,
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
    nodes: &HashMap<String, LearningNode>,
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
            let node = nodes
                .get(node_id)
                .ok_or_else(|| format!("Node not found: {node_id}"))?;
            let source = VaultManager::find_node_path_in(vault_path, node_id)
                .map_err(|error| error.to_string())?;
            let file_name = source
                .file_name()
                .ok_or_else(|| format!("Invalid node path: {}", source.display()))?;
            let destination = trash_path.join(file_name);
            debug_assert_eq!(node.id, *node_id);
            Ok((source, destination))
        })
        .collect::<Result<Vec<_>, String>>()?;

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

    let file_path = VaultManager::find_node_path_in(vault_path, &node.id)
        .unwrap_or_else(|_| vault_path.join(VaultManager::node_file_name(&node)));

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
    file_name: Option<String>,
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
    let requested_file_name = file_name
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(VaultManager::normalize_markdown_file_name)
        .transpose()
        .map_err(|error| error.to_string())?;
    let draft_dir = answer_draft_dir(&app)?;

    let (vault_path, session_id, file_path) = {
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
        let file_path = VaultManager::find_node_path_in(&vault_path, &node_id)
            .map_err(|error| error.to_string())?;
        (vault_path, existing.session_id, file_path)
    };
    let _operation = operation_state.try_acquire(&session_id)?;
    let target_path = requested_file_name
        .as_ref()
        .map(|name| vault_path.join(name))
        .unwrap_or_else(|| file_path.clone());
    let is_renaming = target_path != file_path;
    if is_renaming && target_path.exists() {
        return Err(format!(
            "A Markdown note named '{}' already exists",
            target_path
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
        ));
    }

    let expected_version = lock_state
        .manager
        .acquire_lock(&file_path, &owner)
        .map_err(|error| error.to_string())?;
    let target_version = if is_renaming {
        match lock_state.manager.acquire_lock(&target_path, &owner) {
            Ok(0) => Some(0),
            Ok(_) => {
                let _ = lock_state.manager.release_lock(&target_path, &owner);
                let _ = lock_state.manager.release_lock(&file_path, &owner);
                return Err(format!(
                    "A Markdown note named '{}' already exists",
                    target_path
                        .file_name()
                        .unwrap_or_default()
                        .to_string_lossy()
                ));
            }
            Err(error) => {
                let _ = lock_state.manager.release_lock(&file_path, &owner);
                return Err(error.to_string());
            }
        }
    } else {
        None
    };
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
        if let Some(file_name) = &requested_file_name {
            node.note_file_name = Some(file_name.clone());
        }
        node.generation_status = GenerationStatus::Ready;
        node.last_error = None;
        node.updated_at = chrono::Utc::now().to_rfc3339();

        lock_state
            .manager
            .check_version(&file_path, expected_version)
            .map_err(|error| error.to_string())?;
        if let Some(version) = target_version {
            lock_state
                .manager
                .check_version(&target_path, version)
                .map_err(|error| error.to_string())?;
        }

        write_node_to_file(&node, &target_path).map_err(|error| error.to_string())?;
        if is_renaming {
            if let Err(error) = fs::remove_file(&file_path) {
                let _ = fs::remove_file(&target_path);
                return Err(format!("Failed to rename the node note: {error}"));
            }
        }
        if let Err(error) = delete_answer_draft(&draft_dir, &node_id) {
            eprintln!("Failed to delete the saved answer draft: {error}");
        }
        Ok(node)
    })();
    let _ = lock_state.manager.release_lock(&file_path, &owner);
    if is_renaming {
        let _ = lock_state.manager.release_lock(&target_path, &owner);
    }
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
        &nodes,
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

fn branch_node_depth(
    node_id: &str,
    root_node_id: &str,
    nodes: &HashMap<String, LearningNode>,
) -> usize {
    let mut depth = 0;
    let mut current = nodes.get(node_id);
    while let Some(node) = current {
        if node.id == root_node_id {
            break;
        }
        depth += 1;
        current = node
            .parent_id
            .as_deref()
            .and_then(|parent_id| nodes.get(parent_id));
    }
    depth
}

fn render_branch_markdown(
    root: &LearningNode,
    nodes: &HashMap<String, LearningNode>,
    node_ids: &[String],
) -> Result<String, String> {
    let generated_at = chrono::Utc::now().to_rfc3339();
    let metadata = BranchExportMetadata {
        schema_version: 1,
        note_type: "learnbranch-branch",
        session_id: &root.session_id,
        root_node_id: &root.id,
        root_question: &root.question,
        node_count: node_ids.len(),
        generated_at: &generated_at,
    };
    let yaml = serde_yaml::to_string(&metadata).map_err(|error| error.to_string())?;
    let mut markdown = format!(
        "---\n{yaml}---\n\n# {} · 分支笔记\n\n> 由 LearnBranch 基于当前节点及其全部后代节点生成。\n\n",
        root.question
    );

    for node_id in node_ids {
        let node = nodes
            .get(node_id)
            .ok_or_else(|| format!("Node not found while exporting: {node_id}"))?;
        let heading_level = (2 + branch_node_depth(node_id, &root.id, nodes)).min(6);
        markdown.push_str(&format!(
            "{} {}\n\n",
            "#".repeat(heading_level),
            node.question
        ));
        if let Some(description) = node
            .question_description
            .as_deref()
            .filter(|description| !description.trim().is_empty())
        {
            markdown.push_str("**问题描述**\n\n");
            markdown.push_str(description.trim());
            markdown.push_str("\n\n");
        }
        if node.answer_markdown.trim().is_empty() {
            markdown.push_str("*回答尚未确认并保存。*\n\n");
        } else {
            markdown.push_str(node.answer_markdown.trim());
            markdown.push_str("\n\n");
        }
    }

    Ok(markdown)
}

fn available_markdown_path(directory: &Path, file_name: &str) -> (PathBuf, String) {
    let first_path = directory.join(file_name);
    if !first_path.exists() {
        return (first_path, file_name.to_string());
    }

    let stem = file_name.strip_suffix(".md").unwrap_or(file_name);
    for suffix in 2..=999 {
        let candidate_name = format!("{stem}-{suffix}.md");
        let candidate_path = directory.join(&candidate_name);
        if !candidate_path.exists() {
            return (candidate_path, candidate_name);
        }
    }

    let timestamp = chrono::Utc::now().format("%Y%m%dT%H%M%SZ");
    let candidate_name = format!("{stem}-{timestamp}.md");
    (directory.join(&candidate_name), candidate_name)
}

/// Export the selected node and all descendants into one human-readable
/// Markdown note under `outputs/branches/` without changing canonical nodes.
#[tauri::command]
pub fn export_branch_note(
    node_id: String,
    file_name: Option<String>,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
    operation_state: State<SessionOperationState>,
) -> Result<ExportBranchResponse, String> {
    VaultManager::validate_record_id(&node_id).map_err(|error| error.to_string())?;
    let (root, nodes, vault_path) = {
        let manager = state
            .manager
            .lock()
            .map_err(|_| "Vault manager lock is poisoned".to_string())?;
        let root = manager
            .load_node(&node_id)
            .map_err(|error| error.to_string())?;
        let nodes = manager
            .load_nodes(&root.session_id)
            .map_err(|error| error.to_string())?;
        let vault_path = manager
            .get_vault_path()
            .ok_or("Vault path not configured")?
            .to_path_buf();
        (root, nodes, vault_path)
    };
    let _operation = operation_state.try_acquire(&root.session_id)?;
    let node_ids = collect_subtree_ids(&node_id, &nodes)?;
    let requested_name = file_name
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("{}-分支笔记", root.question));
    let normalized_name = VaultManager::normalize_markdown_file_name(&requested_name)
        .map_err(|error| error.to_string())?;
    let relative_directory = PathBuf::from("outputs").join("branches");
    let output_directory = vault_path.join(&relative_directory);
    fs::create_dir_all(&output_directory)
        .map_err(|error| format!("Failed to create branch output directory: {error}"))?;
    let (output_path, final_name) = available_markdown_path(&output_directory, &normalized_name);
    let relative_path = relative_directory.join(&final_name);
    let markdown = render_branch_markdown(&root, &nodes, &node_ids)?;

    let expected_version = lock_state
        .manager
        .acquire_lock(&output_path, &owner)
        .map_err(|error| error.to_string())?;
    if expected_version != 0 {
        let _ = lock_state.manager.release_lock(&output_path, &owner);
        return Err(
            "The branch note target was created by another process; retry export".to_string(),
        );
    }
    let result = lock_state
        .manager
        .check_version(&output_path, expected_version)
        .map_err(|error| error.to_string())
        .and_then(|_| {
            fs::write(&output_path, markdown)
                .map_err(|error| format!("Failed to write branch note: {error}"))
        });
    let _ = lock_state.manager.release_lock(&output_path, &owner);
    result?;

    Ok(ExportBranchResponse {
        relative_path: relative_path.to_string_lossy().replace('\\', "/"),
        node_count: node_ids.len(),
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

    let file_path =
        VaultManager::find_node_path_in(vault_path, &node_id).map_err(|error| error.to_string())?;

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
        let mut first = node("branch-a", Some("root"));
        first.note_file_name = Some("易读的分支名称.md".to_string());
        let second = node("branch-a-child", Some("branch-a"));
        for item in [&first, &second] {
            write_node_to_file(
                item,
                directory.path().join(VaultManager::node_file_name(item)),
            )
            .unwrap();
        }

        let lock_manager = VaultLockManager::new();
        let nodes = [first.clone(), second.clone()]
            .into_iter()
            .map(|node| (node.id.clone(), node))
            .collect::<HashMap<_, _>>();
        let relative_path = move_subtree_to_trash(
            directory.path(),
            &[first.id.clone(), second.id.clone()],
            &nodes,
            &first.id,
            "test-owner",
            &lock_manager,
        )
        .unwrap();

        assert!(!directory.path().join("易读的分支名称.md").exists());
        assert!(!directory.path().join("node-branch-a-child.md").exists());
        assert!(directory
            .path()
            .join(relative_path)
            .join("易读的分支名称.md")
            .is_file());
    }

    #[test]
    fn renders_one_hierarchical_markdown_note_for_a_branch() {
        let mut root = node("branch-a", Some("root"));
        root.question = "异步编程".to_string();
        root.question_description = Some("解释异步任务如何调度".to_string());
        root.answer_markdown = "## 核心结论\n\n异步任务不会阻塞线程。".to_string();
        let mut child = node("branch-a-child", Some("branch-a"));
        child.question = "事件循环".to_string();
        child.answer_markdown = "事件循环负责推进任务。".to_string();
        let nodes = [root.clone(), child.clone()]
            .into_iter()
            .map(|node| (node.id.clone(), node))
            .collect::<HashMap<_, _>>();

        let markdown =
            render_branch_markdown(&root, &nodes, &[root.id.clone(), child.id.clone()]).unwrap();

        assert!(markdown.contains("noteType: learnbranch-branch"));
        assert!(markdown.contains("# 异步编程 · 分支笔记"));
        assert!(markdown.contains("## 异步编程"));
        assert!(markdown.contains("### 事件循环"));
        assert!(markdown.contains("解释异步任务如何调度"));
        assert!(markdown.contains("异步任务不会阻塞线程"));
    }
}
