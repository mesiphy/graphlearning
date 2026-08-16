use crate::markdown::{parse_node_file, parse_session_file};
use crate::models::{LearningNode, LearningSession};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

/// VaultManager handles loading and managing learning sessions and nodes from the file system
pub struct VaultManager {
    vault_path: Option<PathBuf>,
}

#[derive(Debug, thiserror::Error)]
pub enum VaultError {
    #[error("Vault path not configured")]
    PathNotConfigured,

    #[error("Invalid vault path: {0}")]
    InvalidPath(String),

    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Parse error: {0}")]
    Parse(String),

    #[error("Config error: {0}")]
    Config(String),
}

impl VaultManager {
    /// Create a new VaultManager instance
    pub fn new() -> Result<Self, VaultError> {
        Ok(Self { vault_path: None })
    }

    /// Set the vault path and save to config
    pub fn set_vault_path(&mut self, path: PathBuf) -> Result<(), VaultError> {
        // Validate the path exists and is a directory
        if !path.exists() {
            return Err(VaultError::InvalidPath(format!(
                "Path does not exist: {}",
                path.display()
            )));
        }

        if !path.is_dir() {
            return Err(VaultError::InvalidPath(format!(
                "Path is not a directory: {}",
                path.display()
            )));
        }

        self.vault_path = Some(path);
        Ok(())
    }

    /// Get the current vault path
    pub fn get_vault_path(&self) -> Option<&Path> {
        self.vault_path.as_deref()
    }

    /// Record IDs are used as file-name fragments and must not be able to
    /// escape the configured Vault directory.
    pub fn validate_record_id(id: &str) -> Result<(), VaultError> {
        let valid = !id.is_empty()
            && id.len() <= 128
            && id.chars().all(|character| {
                character.is_ascii_alphanumeric() || matches!(character, '-' | '_')
            });
        if valid {
            Ok(())
        } else {
            Err(VaultError::InvalidPath(format!("Invalid record ID: {id}")))
        }
    }

    /// Scan the vault directory and return all session IDs
    pub fn scan_sessions(&self) -> Result<Vec<String>, VaultError> {
        let vault_path = self
            .vault_path
            .as_ref()
            .ok_or(VaultError::PathNotConfigured)?;

        let mut session_ids = Vec::new();

        // Read the vault directory
        let entries = fs::read_dir(vault_path)?;

        for entry in entries {
            let entry = entry?;
            let path = entry.path();

            // Look for session-*.md files
            if path.is_file() {
                if let Some(file_name) = path.file_name() {
                    let file_name = file_name.to_string_lossy();
                    if file_name.starts_with("session-") && file_name.ends_with(".md") {
                        // Extract session ID from filename
                        let id = file_name
                            .trim_start_matches("session-")
                            .trim_end_matches(".md")
                            .to_string();
                        session_ids.push(id);
                    }
                }
            }
        }

        Ok(session_ids)
    }

    /// Load a session by ID
    pub fn load_session(&self, session_id: &str) -> Result<LearningSession, VaultError> {
        Self::validate_record_id(session_id)?;
        let vault_path = self
            .vault_path
            .as_ref()
            .ok_or(VaultError::PathNotConfigured)?;

        let session_file = vault_path.join(format!("session-{}.md", session_id));

        if !session_file.exists() {
            return Err(VaultError::InvalidPath(format!(
                "Session file not found: {}",
                session_file.display()
            )));
        }

        parse_session_file(&session_file).map_err(|e| VaultError::Parse(e.to_string()))
    }

    /// Load all nodes for a given session
    pub fn load_nodes(
        &self,
        session_id: &str,
    ) -> Result<HashMap<String, LearningNode>, VaultError> {
        Self::validate_record_id(session_id)?;
        let vault_path = self
            .vault_path
            .as_ref()
            .ok_or(VaultError::PathNotConfigured)?;

        let mut nodes = HashMap::new();

        // Read the vault directory
        let entries = fs::read_dir(vault_path)?;

        for entry in entries {
            let entry = entry?;
            let path = entry.path();

            // Look for node-*.md files
            if path.is_file() {
                if let Some(file_name) = path.file_name() {
                    let file_name = file_name.to_string_lossy();
                    if file_name.starts_with("node-") && file_name.ends_with(".md") {
                        // Parse the node
                        match parse_node_file(&path) {
                            Ok(node) => {
                                // Only include nodes from this session
                                if node.session_id == session_id {
                                    nodes.insert(node.id.clone(), node);
                                }
                            }
                            Err(e) => {
                                // Log but don't fail - skip invalid nodes
                                eprintln!("Failed to parse node file {}: {}", path.display(), e);
                            }
                        }
                    }
                }
            }
        }

        Ok(nodes)
    }

    /// Load a single node by ID
    pub fn load_node(&self, node_id: &str) -> Result<LearningNode, VaultError> {
        Self::validate_record_id(node_id)?;
        let vault_path = self
            .vault_path
            .as_ref()
            .ok_or(VaultError::PathNotConfigured)?;

        let node_file = vault_path.join(format!("node-{}.md", node_id));

        if !node_file.exists() {
            return Err(VaultError::InvalidPath(format!(
                "Node file not found: {}",
                node_file.display()
            )));
        }

        parse_node_file(&node_file).map_err(|e| VaultError::Parse(e.to_string()))
    }
}

impl Default for VaultManager {
    fn default() -> Self {
        Self::new().expect("Failed to create VaultManager")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::markdown::write_session_to_file;
    use crate::models::SessionStatus;
    use tempfile::tempdir;

    #[test]
    fn test_vault_manager_creation() {
        let manager = VaultManager::new();
        assert!(manager.is_ok());
    }

    #[test]
    fn test_set_vault_path() {
        let dir = tempdir().unwrap();
        let mut manager = VaultManager::new().unwrap();

        let result = manager.set_vault_path(dir.path().to_path_buf());
        assert!(result.is_ok());
        assert_eq!(manager.get_vault_path(), Some(dir.path()));
    }

    #[test]
    fn test_set_invalid_vault_path() {
        let mut manager = VaultManager::new().unwrap();
        let invalid_path = PathBuf::from("/nonexistent/path");

        let result = manager.set_vault_path(invalid_path);
        assert!(result.is_err());
    }

    #[test]
    fn test_rejects_record_id_path_traversal() {
        assert!(VaultManager::validate_record_id("../../outside").is_err());
        assert!(VaultManager::validate_record_id("C:\\outside").is_err());
        assert!(VaultManager::validate_record_id("valid-id_123").is_ok());
    }

    #[test]
    fn test_scan_sessions() {
        let dir = tempdir().unwrap();
        let mut manager = VaultManager::new().unwrap();
        manager.set_vault_path(dir.path().to_path_buf()).unwrap();

        // Create test session files
        let session1 = LearningSession {
            schema_version: 1,
            id: "test-001".to_string(),
            title: "Test Session 1".to_string(),
            root_node_id: "root-001".to_string(),
            created_at: "2024-01-01T00:00:00Z".to_string(),
            updated_at: "2024-01-01T00:00:00Z".to_string(),
            status: SessionStatus::Active,
            source_note_path: None,
            summary_path: None,
            latest_canvas_path: None,
        };

        let file1 = dir.path().join("session-test-001.md");
        write_session_to_file(&session1, &file1, "# Test Session 1").unwrap();

        let sessions = manager.scan_sessions().unwrap();
        assert_eq!(sessions.len(), 1);
        assert!(sessions.contains(&"test-001".to_string()));
    }
}
