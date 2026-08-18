// Configuration Tauri commands

use crate::commands::session::VaultManagerState;
use crate::config::store::{
    clear_api_key as delete_api_key, load_config, save_config, set_api_key as save_api_key,
    set_theme as save_theme, AppConfig, AppTheme,
};
use std::path::PathBuf;
use tauri::{AppHandle, State};

#[tauri::command]
pub async fn get_config(
    app: AppHandle,
    state: State<'_, VaultManagerState>,
) -> Result<AppConfig, String> {
    let config = load_config(&app)?;
    if let Some(path) = &config.vault_path {
        state
            .manager
            .lock()
            .map_err(|_| "Vault manager lock is poisoned".to_string())?
            .set_vault_path(PathBuf::from(path))
            .map_err(|error| error.to_string())?;
    }
    Ok(config)
}

#[tauri::command]
pub async fn set_vault_path(
    app: AppHandle,
    path: String,
    state: State<'_, VaultManagerState>,
) -> Result<(), String> {
    state
        .manager
        .lock()
        .map_err(|_| "Vault manager lock is poisoned".to_string())?
        .set_vault_path(PathBuf::from(&path))
        .map_err(|error| error.to_string())?;

    let mut config = load_config(&app).unwrap_or_default();
    config.vault_path = Some(path);
    save_config(&app, &config)
}

#[tauri::command]
pub async fn set_api_key(api_key: String) -> Result<(), String> {
    save_api_key(&api_key)
}

#[tauri::command]
pub async fn clear_api_key() -> Result<(), String> {
    delete_api_key()
}

#[tauri::command]
pub async fn set_theme(app: AppHandle, theme: AppTheme) -> Result<(), String> {
    save_theme(&app, theme)
}
