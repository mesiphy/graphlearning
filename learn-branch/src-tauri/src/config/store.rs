// Non-secret application settings live in Tauri Store. Secrets live in the
// operating system credential store and are never serialized into config.json.

use keyring::{Entry, Error as KeyringError};
use serde::{Deserialize, Serialize};
use tauri_plugin_store::StoreExt;

const KEYRING_SERVICE: &str = "com.learnbranch.desktop";
const KEYRING_USER: &str = "deepseek-api-key";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub vault_path: Option<String>,
    pub api_key_configured: bool,
    pub theme: String,
    pub last_opened_session: Option<String>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            vault_path: None,
            api_key_configured: false,
            theme: "dark".to_string(),
            last_opened_session: None,
        }
    }
}

// P0-07: Load configuration from store
pub fn load_config(app: &tauri::AppHandle) -> Result<AppConfig, String> {
    let store = app
        .store("config.json")
        .map_err(|e| format!("Failed to access store: {}", e))?;

    let vault_path = store
        .get("vault_path")
        .and_then(|v| v.as_str().map(String::from));

    // Remove the legacy reversible XOR/Base64 value if it exists. It is not
    // migrated because reading it back into application memory would preserve
    // an insecure storage contract.
    if store.get("deepseek_api_key").is_some() {
        store.delete("deepseek_api_key");
        store
            .save()
            .map_err(|error| format!("Failed to remove legacy API key: {error}"))?;
    }

    let theme = store
        .get("theme")
        .and_then(|v| v.as_str().map(String::from))
        .unwrap_or_else(|| "dark".to_string());
    let last_opened_session = store
        .get("last_opened_session")
        .and_then(|v| v.as_str().map(String::from));

    Ok(AppConfig {
        vault_path,
        api_key_configured: has_api_key()?,
        theme,
        last_opened_session,
    })
}

// P0-07: Save configuration to store
pub fn save_config(app: &tauri::AppHandle, config: &AppConfig) -> Result<(), String> {
    let store = app
        .store("config.json")
        .map_err(|e| format!("Failed to access store: {}", e))?;

    if let Some(ref path) = config.vault_path {
        store.set("vault_path", serde_json::json!(path));
    }

    store.set("theme", serde_json::json!(config.theme));

    if let Some(ref session) = config.last_opened_session {
        store.set("last_opened_session", serde_json::json!(session));
    }

    store
        .save()
        .map_err(|e| format!("Failed to save store: {}", e))?;

    Ok(())
}

fn api_key_entry() -> Result<Entry, String> {
    Entry::new(KEYRING_SERVICE, KEYRING_USER)
        .map_err(|error| format!("Failed to access the system credential store: {error}"))
}

pub fn set_api_key(api_key: &str) -> Result<(), String> {
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        return Err("API key must not be empty".to_string());
    }

    api_key_entry()?
        .set_password(trimmed)
        .map_err(|error| format!("Failed to save API key in the system credential store: {error}"))
}

pub fn load_api_key() -> Result<String, String> {
    api_key_entry()?
        .get_password()
        .map_err(|error| match error {
            KeyringError::NoEntry => "DeepSeek API key is not configured".to_string(),
            other => format!("Failed to read API key from the system credential store: {other}"),
        })
}

pub fn clear_api_key() -> Result<(), String> {
    match api_key_entry()?.delete_credential() {
        Ok(()) | Err(KeyringError::NoEntry) => Ok(()),
        Err(error) => Err(format!(
            "Failed to delete API key from the system credential store: {error}"
        )),
    }
}

pub fn has_api_key() -> Result<bool, String> {
    match api_key_entry()?.get_password() {
        Ok(value) => Ok(!value.is_empty()),
        Err(KeyringError::NoEntry) => Ok(false),
        Err(error) => Err(format!(
            "Failed to inspect the system credential store: {error}"
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_default_config() {
        let config = AppConfig::default();
        assert_eq!(config.theme, "dark");
        assert!(config.vault_path.is_none());
        assert!(!config.api_key_configured);
    }

    #[test]
    fn serialized_config_never_contains_api_key_material() {
        let config = AppConfig {
            vault_path: Some("C:/vault".to_string()),
            api_key_configured: true,
            theme: "dark".to_string(),
            last_opened_session: None,
        };

        let json = serde_json::to_string(&config).unwrap();
        assert!(json.contains("apiKeyConfigured"));
        assert!(!json.contains("deepseekApiKey"));
        assert!(!json.contains("api_key"));
    }
}
