use crate::commands::operation::SessionOperationState;
use crate::commands::session::VaultManagerState;
use crate::commands::vault::LockManagerState;
use crate::services::canvas_export::{
    export_session_canvas as run_canvas_export, CanvasExportResponse,
};
use crate::services::legacy_import::{
    import_legacy_sessions as run_legacy_import, scan_legacy_import as scan_legacy_source,
    LegacyImportPreview, LegacyImportResponse, LegacySessionImportStatus,
};
use std::path::PathBuf;
use tauri::State;

#[tauri::command]
pub fn export_session_canvas(
    session_id: String,
    owner: String,
    vault_state: State<'_, VaultManagerState>,
    lock_state: State<'_, LockManagerState>,
    operation_state: State<'_, SessionOperationState>,
) -> Result<CanvasExportResponse, String> {
    let _operation = operation_state.try_acquire(&session_id)?;
    let vault_path = vault_state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .get_vault_path()
        .ok_or_else(|| "Vault path not configured".to_string())?
        .to_path_buf();

    run_canvas_export(
        &vault_path,
        &session_id,
        chrono::Utc::now(),
        &owner,
        &lock_state.manager,
    )
    .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn scan_legacy_import(
    source_path: String,
    vault_state: State<'_, VaultManagerState>,
) -> Result<LegacyImportPreview, String> {
    let vault_path = configured_vault_path(&vault_state)?;
    scan_legacy_source(&PathBuf::from(source_path), &vault_path).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn import_legacy_sessions(
    source_path: String,
    expected_fingerprint: String,
    vault_state: State<'_, VaultManagerState>,
    operation_state: State<'_, SessionOperationState>,
) -> Result<LegacyImportResponse, String> {
    let vault_path = configured_vault_path(&vault_state)?;
    let source_path = PathBuf::from(source_path);
    let preview =
        scan_legacy_source(&source_path, &vault_path).map_err(|error| error.to_string())?;
    let _import_operation = operation_state.try_acquire("__legacy-import__")?;
    let mut session_operations = Vec::new();
    for session in preview
        .sessions
        .iter()
        .filter(|session| session.status == LegacySessionImportStatus::Ready)
    {
        session_operations.push(operation_state.try_acquire(&session.session_id)?);
    }

    run_legacy_import(
        &source_path,
        &vault_path,
        &expected_fingerprint,
        chrono::Utc::now(),
    )
    .map_err(|error| error.to_string())
}

fn configured_vault_path(state: &State<'_, VaultManagerState>) -> Result<PathBuf, String> {
    state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .get_vault_path()
        .ok_or_else(|| "Vault path not configured".to_string())
        .map(Path::to_path_buf)
}

use std::path::Path;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canvas_response_uses_camel_case() {
        let session = crate::models::LearningSession::new(
            "session".to_string(),
            "title".to_string(),
            "root".to_string(),
        );
        let response = CanvasExportResponse {
            canvas_path: "outputs/canvas/map.canvas".to_string(),
            learning_node_count: 1,
            canvas_node_count: 1,
            edge_count: 0,
            includes_summary: false,
            session,
        };
        let json = serde_json::to_string(&response).unwrap();
        assert!(json.contains("canvasPath"));
        assert!(json.contains("learningNodeCount"));
    }

    #[test]
    fn import_preview_uses_camel_case() {
        let preview = LegacyImportPreview {
            source_root: "source".to_string(),
            fingerprint: "fingerprint".to_string(),
            sessions: Vec::new(),
            total_nodes: 0,
            ready_session_count: 0,
            already_imported_count: 0,
            can_import: false,
            issues: Vec::new(),
        };
        let json = serde_json::to_string(&preview).unwrap();
        assert!(json.contains("sourceRoot"));
        assert!(json.contains("readySessionCount"));
        assert!(json.contains("canImport"));
    }
}
