// Non-secret application settings live in Tauri Store. Secrets live in the
// operating system credential store and are never serialized into config.json.

use keyring::{Entry, Error as KeyringError};
use serde::{Deserialize, Serialize};
use tauri_plugin_store::StoreExt;

const KEYRING_SERVICE: &str = "com.learnbranch.desktop";
const KEYRING_USER: &str = "deepseek-api-key";

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AppTheme {
    #[default]
    Watercolor,
    Dark,
}

impl AppTheme {
    fn parse(value: Option<&str>) -> Option<Self> {
        match value {
            Some("watercolor") => Some(Self::Watercolor),
            Some("dark") => Some(Self::Dark),
            _ => None,
        }
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Watercolor => "watercolor",
            Self::Dark => "dark",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub vault_path: Option<String>,
    pub api_key_configured: bool,
    pub theme: AppTheme,
    pub last_opened_session: Option<String>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            vault_path: None,
            api_key_configured: false,
            theme: AppTheme::Watercolor,
            last_opened_session: None,
        }
    }
}

fn resolve_theme(stored_theme: Option<&str>, explicit_marker: Option<bool>) -> (AppTheme, bool) {
    match (explicit_marker, AppTheme::parse(stored_theme)) {
        (Some(true), Some(theme)) => (theme, true),
        _ => (AppTheme::Watercolor, false),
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

    let stored_theme = store
        .get("theme")
        .and_then(|v| v.as_str().map(String::from));
    let stored_explicit = store.get("theme_explicit").and_then(|v| v.as_bool());
    let (theme, theme_explicit) = resolve_theme(stored_theme.as_deref(), stored_explicit);

    if stored_theme.as_deref() != Some(theme.as_str()) || stored_explicit != Some(theme_explicit) {
        store.set("theme", serde_json::json!(theme.as_str()));
        store.set("theme_explicit", serde_json::json!(theme_explicit));
        store
            .save()
            .map_err(|error| format!("Failed to migrate theme preference: {error}"))?;
    }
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

    store.set("theme", serde_json::json!(config.theme.as_str()));

    if let Some(ref session) = config.last_opened_session {
        store.set("last_opened_session", serde_json::json!(session));
    }

    store
        .save()
        .map_err(|e| format!("Failed to save store: {}", e))?;

    Ok(())
}

pub fn set_theme(app: &tauri::AppHandle, theme: AppTheme) -> Result<(), String> {
    let store = app
        .store("config.json")
        .map_err(|error| format!("Failed to access store: {error}"))?;

    store.set("theme", serde_json::json!(theme.as_str()));
    store.set("theme_explicit", serde_json::json!(true));
    store
        .save()
        .map_err(|error| format!("Failed to save theme preference: {error}"))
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
        assert_eq!(config.theme, AppTheme::Watercolor);
        assert!(config.vault_path.is_none());
        assert!(!config.api_key_configured);
    }

    #[test]
    fn legacy_default_dark_migrates_to_watercolor() {
        assert_eq!(
            resolve_theme(Some("dark"), None),
            (AppTheme::Watercolor, false)
        );
    }

    #[test]
    fn explicit_dark_preference_is_preserved() {
        assert_eq!(
            resolve_theme(Some("dark"), Some(true)),
            (AppTheme::Dark, true)
        );
    }

    #[test]
    fn invalid_explicit_theme_falls_back_to_watercolor() {
        assert_eq!(
            resolve_theme(Some("sepia"), Some(true)),
            (AppTheme::Watercolor, false)
        );
    }

    #[test]
    fn public_theme_enum_rejects_empty_and_unknown_values() {
        assert!(serde_json::from_str::<AppTheme>(r#"""#).is_err());
        assert!(serde_json::from_str::<AppTheme>(r#""sepia""#).is_err());
    }

    #[test]
    fn migrated_non_explicit_theme_remains_watercolor() {
        assert_eq!(
            resolve_theme(Some("watercolor"), Some(false)),
            (AppTheme::Watercolor, false)
        );
    }

    #[test]
    fn serialized_config_never_contains_api_key_material() {
        let config = AppConfig {
            vault_path: Some("C:/vault".to_string()),
            api_key_configured: true,
            theme: AppTheme::Dark,
            last_opened_session: None,
        };

        let json = serde_json::to_string(&config).unwrap();
        assert!(json.contains("apiKeyConfigured"));
        assert!(!json.contains("deepseekApiKey"));
        assert!(!json.contains("api_key"));
    }
}
