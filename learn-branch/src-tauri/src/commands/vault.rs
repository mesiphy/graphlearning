use crate::commands::session::VaultManagerState;
use crate::vault::{
    ConflictDetector, ConflictResolution, FileConflict, VaultLockManager, VaultWatcher,
};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};

/// Global state to hold the VaultWatcher instance
pub struct WatcherState {
    pub watcher: Mutex<Option<VaultWatcher>>,
}

impl Default for WatcherState {
    fn default() -> Self {
        Self {
            watcher: Mutex::new(None),
        }
    }
}

/// Global state to hold the VaultLockManager instance
#[derive(Default)]
pub struct LockManagerState {
    pub manager: VaultLockManager,
}

/// Start watching the vault directory for file changes
#[tauri::command]
pub fn start_vault_watch(
    app: AppHandle,
    state: State<WatcherState>,
    vault_state: State<VaultManagerState>,
) -> Result<(), String> {
    let vault_path = vault_state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .get_vault_path()
        .ok_or_else(|| "Vault path not configured".to_string())?
        .to_path_buf();
    let watcher = VaultWatcher::new(&vault_path, app)
        .map_err(|e| format!("Failed to start watcher: {}", e))?;

    let mut guard = state.watcher.lock().unwrap();
    *guard = Some(watcher);

    Ok(())
}

/// Stop watching the vault directory
#[tauri::command]
pub fn stop_vault_watch(state: State<WatcherState>) -> Result<(), String> {
    let mut guard = state.watcher.lock().unwrap();
    *guard = None;
    Ok(())
}

/// Acquire a lock for a file before writing
#[tauri::command]
pub fn acquire_file_lock(
    file_path: String,
    owner: String,
    state: State<LockManagerState>,
) -> Result<u64, String> {
    state
        .manager
        .acquire_lock(&file_path, &owner)
        .map_err(|e| e.to_string())
}

/// Release a lock after writing
#[tauri::command]
pub fn release_file_lock(
    file_path: String,
    owner: String,
    state: State<LockManagerState>,
) -> Result<(), String> {
    state
        .manager
        .release_lock(&file_path, &owner)
        .map_err(|e| e.to_string())
}

/// Check if a file version matches expected version
#[tauri::command]
pub fn check_file_version(
    file_path: String,
    expected_version: u64,
    state: State<LockManagerState>,
) -> Result<(), String> {
    state
        .manager
        .check_version(&file_path, expected_version)
        .map_err(|e| e.to_string())
}

/// Get lock info for a file
#[tauri::command]
pub fn get_file_lock_info(
    file_path: String,
    state: State<LockManagerState>,
) -> Result<Option<(String, u64)>, String> {
    let lock_info = state.manager.get_lock_info(&file_path);
    Ok(lock_info.map(|(owner, time)| {
        let timestamp = time
            .duration_since(std::time::SystemTime::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        (owner, timestamp)
    }))
}

/// Detect file conflicts before writing
#[tauri::command]
pub fn detect_file_conflict(
    file_path: String,
    expected_version: u64,
) -> Result<Option<FileConflict>, String> {
    ConflictDetector::detect_modification(&file_path, expected_version).map_err(|e| e.to_string())
}

/// Detect if a file was unexpectedly created
#[tauri::command]
pub fn detect_unexpected_file(file_path: String) -> Result<Option<FileConflict>, String> {
    ConflictDetector::detect_unexpected_creation(&file_path).map_err(|e| e.to_string())
}

/// Handle conflict resolution with lock check
#[tauri::command]
pub fn resolve_file_conflict(
    file_path: String,
    resolution: ConflictResolution,
    owner: String,
    app: AppHandle,
    state: State<LockManagerState>,
) -> Result<(), String> {
    match resolution {
        ConflictResolution::UseLocal => {
            // Try to acquire lock and proceed with local version
            state
                .manager
                .acquire_lock(&file_path, &owner)
                .map_err(|e| e.to_string())?;

            // Emit event to frontend to proceed with write
            app.emit(
                "conflict-resolved",
                serde_json::json!({
                    "filePath": file_path,
                    "resolution": "useLocal"
                }),
            )
            .map_err(|e| e.to_string())?;

            Ok(())
        }
        ConflictResolution::UseRemote => {
            // Discard local changes, reload from disk
            app.emit(
                "conflict-resolved",
                serde_json::json!({
                    "filePath": file_path,
                    "resolution": "useRemote"
                }),
            )
            .map_err(|e| e.to_string())?;

            Ok(())
        }
        ConflictResolution::ManualMerge => {
            // User will manually merge, just emit event
            app.emit(
                "conflict-resolved",
                serde_json::json!({
                    "filePath": file_path,
                    "resolution": "manualMerge"
                }),
            )
            .map_err(|e| e.to_string())?;

            Ok(())
        }
        ConflictResolution::Cancel => {
            // Just cancel the operation
            app.emit(
                "conflict-resolved",
                serde_json::json!({
                    "filePath": file_path,
                    "resolution": "cancel"
                }),
            )
            .map_err(|e| e.to_string())?;

            Ok(())
        }
    }
}
