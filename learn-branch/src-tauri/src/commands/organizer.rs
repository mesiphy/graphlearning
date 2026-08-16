use crate::commands::operation::SessionOperationState;
use crate::commands::session::VaultManagerState;
use crate::commands::vault::LockManagerState;
use crate::config::store::load_api_key;
use crate::markdown::{parse_session_file_with_body, write_session_to_file};
use crate::models::{LearningMapDraft, SessionStatus};
use crate::services::{SessionOrganizer, SummaryRenderer};
use crate::vault::VaultManager;
use serde::{Deserialize, Serialize};
use std::fs;
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganizeSessionRequest {
    pub session_id: String,
    pub model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganizeSessionResponse {
    pub summary_path: String,
    pub learning_map: LearningMapDraft,
}

#[tauri::command]
pub async fn organize_session(
    request: OrganizeSessionRequest,
    owner: String,
    vault_state: State<'_, VaultManagerState>,
    lock_state: State<'_, LockManagerState>,
    operation_state: State<'_, SessionOperationState>,
) -> Result<OrganizeSessionResponse, String> {
    let _operation = operation_state.try_acquire(&request.session_id)?;
    let (mut session, nodes_map, vault_path) = {
        let manager = vault_state
            .manager
            .lock()
            .map_err(|_| "Vault manager lock is poisoned".to_string())?;
        let session = manager
            .load_session(&request.session_id)
            .map_err(|error| format!("Failed to load session: {error}"))?;
        let nodes = manager
            .load_nodes(&request.session_id)
            .map_err(|error| format!("Failed to load nodes: {error}"))?;
        let path = manager
            .get_vault_path()
            .ok_or_else(|| "Vault path not configured".to_string())?
            .to_path_buf();
        (session, nodes, path)
    };

    let nodes: Vec<_> = nodes_map.values().cloned().collect();
    if nodes.is_empty() {
        return Err("Cannot organize an empty session".to_string());
    }

    let organizer = SessionOrganizer::new(load_api_key()?).map_err(|error| error.to_string())?;
    let learning_map = organizer
        .organize_with_retry(&session, &nodes, &request.model)
        .await
        .map_err(|error| format!("Organization failed: {error}"))?;
    let markdown =
        SummaryRenderer::render_to_markdown(&learning_map, &session, &nodes, &vault_path);
    let summary_filename = SummaryRenderer::generate_summary_filename(&session.id);
    let relative_summary_path = format!("outputs/{summary_filename}");
    let outputs_dir = vault_path.join("outputs");
    fs::create_dir_all(&outputs_dir)
        .map_err(|error| format!("Failed to create outputs directory: {error}"))?;
    let final_summary_path = outputs_dir.join(&summary_filename);

    lock_state
        .manager
        .acquire_lock(&final_summary_path, &owner)
        .map_err(|error| error.to_string())?;
    let summary_result = fs::write(&final_summary_path, markdown)
        .map_err(|error| format!("Failed to write summary: {error}"));
    let _ = lock_state.manager.release_lock(&final_summary_path, &owner);
    summary_result?;

    let session_path = vault_path.join(format!("session-{}.md", session.id));
    let (_, body) =
        parse_session_file_with_body(&session_path).map_err(|error| error.to_string())?;
    session.summary_path = Some(relative_summary_path.clone());
    session.status = SessionStatus::Organized;
    session.updated_at = chrono::Utc::now().to_rfc3339();

    lock_state
        .manager
        .acquire_lock(&session_path, &owner)
        .map_err(|error| error.to_string())?;
    let session_result = write_session_to_file(&session, &session_path, &body)
        .map_err(|error| format!("Failed to update session metadata: {error}"));
    let _ = lock_state.manager.release_lock(&session_path, &owner);
    session_result?;

    Ok(OrganizeSessionResponse {
        summary_path: relative_summary_path,
        learning_map,
    })
}

#[tauri::command]
pub async fn save_failed_organization(
    session_id: String,
    error_message: String,
    raw_response: String,
    vault_state: State<'_, VaultManagerState>,
    lock_state: State<'_, LockManagerState>,
    owner: String,
) -> Result<String, String> {
    VaultManager::validate_record_id(&session_id).map_err(|error| error.to_string())?;
    let vault_path = vault_state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .get_vault_path()
        .ok_or_else(|| "Vault path not configured".to_string())?
        .to_path_buf();
    let failed_dir = vault_path.join("outputs").join("_failed");
    fs::create_dir_all(&failed_dir)
        .map_err(|error| format!("Failed to create failure directory: {error}"))?;

    let timestamp = chrono::Utc::now().format("%Y%m%d-%H%M%S");
    let filename = format!("failed-{session_id}-{timestamp}.txt");
    let failed_path = failed_dir.join(&filename);
    let report = format!(
        "Session ID: {session_id}\nTimestamp: {}\nError: {error_message}\n\n--- Raw Response ---\n{raw_response}",
        chrono::Utc::now().to_rfc3339()
    );

    lock_state
        .manager
        .acquire_lock(&failed_path, &owner)
        .map_err(|error| error.to_string())?;
    let write_result = fs::write(&failed_path, report)
        .map_err(|error| format!("Failed to write failure report: {error}"));
    let _ = lock_state.manager.release_lock(&failed_path, &owner);
    write_result?;

    Ok(format!("outputs/_failed/{filename}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn organize_request_uses_camel_case() {
        let request = OrganizeSessionRequest {
            session_id: "session-1".to_string(),
            model: "deepseek-chat".to_string(),
        };
        let json = serde_json::to_string(&request).unwrap();
        assert!(json.contains("sessionId"));
    }
}
