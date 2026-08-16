use crate::models::{LearningNode, LearningSession};
use crate::vault::VaultManager;
use std::collections::HashMap;
use tauri::State;

/// Shared state for VaultManager
pub struct VaultManagerState {
    pub manager: std::sync::Mutex<VaultManager>,
}

impl Default for VaultManagerState {
    fn default() -> Self {
        Self {
            manager: std::sync::Mutex::new(
                VaultManager::new().expect("Failed to create VaultManager"),
            ),
        }
    }
}

/// Load a session by ID
#[tauri::command]
pub fn load_session(
    session_id: String,
    state: State<VaultManagerState>,
) -> Result<LearningSession, String> {
    let manager = state.manager.lock().unwrap();
    manager.load_session(&session_id).map_err(|e| e.to_string())
}

/// Load all nodes for a session
#[tauri::command]
pub fn load_nodes(
    session_id: String,
    state: State<VaultManagerState>,
) -> Result<HashMap<String, LearningNode>, String> {
    let manager = state.manager.lock().unwrap();
    manager.load_nodes(&session_id).map_err(|e| e.to_string())
}

/// Load a single node by ID
#[tauri::command]
pub fn load_node(node_id: String, state: State<VaultManagerState>) -> Result<LearningNode, String> {
    let manager = state.manager.lock().unwrap();
    manager.load_node(&node_id).map_err(|e| e.to_string())
}

/// Scan all sessions in the vault
#[tauri::command]
pub fn scan_sessions(state: State<VaultManagerState>) -> Result<Vec<LearningSession>, String> {
    let manager = state.manager.lock().unwrap();
    let session_ids = manager.scan_sessions().map_err(|e| e.to_string())?;

    // Load each session
    let mut sessions = Vec::new();
    for session_id in session_ids {
        match manager.load_session(&session_id) {
            Ok(session) => sessions.push(session),
            Err(e) => {
                eprintln!("Failed to load session {}: {}", session_id, e);
                // Continue loading other sessions
            }
        }
    }

    Ok(sessions)
}

/// Count nodes for a session
#[tauri::command]
pub fn count_nodes(session_id: String, state: State<VaultManagerState>) -> Result<usize, String> {
    let manager = state.manager.lock().unwrap();
    let nodes = manager.load_nodes(&session_id).map_err(|e| e.to_string())?;
    Ok(nodes.len())
}
