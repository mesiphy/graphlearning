use crate::markdown::{parse_node_file, write_node_to_file, write_session_to_file};
use crate::models::{LearningNode, LearningSession, LearningStatus, QuestionType};
use crate::vault::VaultManager;
use tauri::State;

use super::session::VaultManagerState;
use super::vault::LockManagerState;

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

/// Delete a node file with lock management
#[tauri::command]
pub fn delete_node(
    node_id: String,
    owner: String,
    state: State<VaultManagerState>,
    lock_state: State<LockManagerState>,
) -> Result<(), String> {
    VaultManager::validate_record_id(&node_id).map_err(|error| error.to_string())?;
    let manager = state.manager.lock().unwrap();

    // Get vault path
    let vault_path = manager
        .get_vault_path()
        .ok_or("Vault path not configured")?;

    let file_path = vault_path.join(format!("node-{}.md", node_id));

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
