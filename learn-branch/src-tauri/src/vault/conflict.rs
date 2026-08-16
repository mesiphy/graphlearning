use serde::{Deserialize, Serialize};
use std::path::Path;

/// Represents a file conflict detected by the system
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileConflict {
    /// Path to the conflicted file
    pub file_path: String,

    /// Expected version (what the user had)
    pub expected_version: u64,

    /// Actual version (what's on disk)
    pub actual_version: u64,

    /// Who currently holds the lock (if any)
    pub locked_by: Option<String>,

    /// Timestamp of the conflict detection
    pub detected_at: u64,

    /// Type of conflict
    pub conflict_type: ConflictType,
}

/// Types of conflicts that can occur
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ConflictType {
    /// File was modified by another process
    Modified,

    /// File is locked by another user/session
    Locked,

    /// File was deleted externally
    Deleted,

    /// File was created externally (shouldn't exist)
    Created,
}

impl FileConflict {
    /// Create a new FileConflict
    pub fn new(
        file_path: String,
        expected_version: u64,
        actual_version: u64,
        conflict_type: ConflictType,
    ) -> Self {
        let detected_at = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();

        Self {
            file_path,
            expected_version,
            actual_version,
            locked_by: None,
            detected_at,
            conflict_type,
        }
    }

    /// Set who locked the file
    pub fn with_locked_by(mut self, locked_by: String) -> Self {
        self.locked_by = Some(locked_by);
        self
    }
}

/// Strategy for resolving conflicts
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ConflictResolution {
    /// Use the local version (overwrite)
    UseLocal,

    /// Use the remote version (discard local changes)
    UseRemote,

    /// Manually merge (user will handle it)
    ManualMerge,

    /// Cancel the operation
    Cancel,
}

/// Conflict detector that checks for various conflict scenarios
pub struct ConflictDetector;

impl ConflictDetector {
    /// Detect if a file has been modified since the given version
    pub fn detect_modification<P: AsRef<Path>>(
        path: P,
        expected_version: u64,
    ) -> Result<Option<FileConflict>, std::io::Error> {
        let path_str = path.as_ref().to_string_lossy().to_string();

        if !path.as_ref().exists() {
            // File was deleted
            return Ok(Some(FileConflict::new(
                path_str,
                expected_version,
                0,
                ConflictType::Deleted,
            )));
        }

        let metadata = std::fs::metadata(path.as_ref())?;
        let modified = metadata.modified()?;
        let actual_version = modified
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();

        if actual_version != expected_version {
            return Ok(Some(FileConflict::new(
                path_str,
                expected_version,
                actual_version,
                ConflictType::Modified,
            )));
        }

        Ok(None)
    }

    /// Detect if a file that shouldn't exist has been created
    pub fn detect_unexpected_creation<P: AsRef<Path>>(
        path: P,
    ) -> Result<Option<FileConflict>, std::io::Error> {
        let path_str = path.as_ref().to_string_lossy().to_string();

        if path.as_ref().exists() {
            let metadata = std::fs::metadata(path.as_ref())?;
            let modified = metadata.modified()?;
            let actual_version = modified
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs();

            return Ok(Some(FileConflict::new(
                path_str,
                0,
                actual_version,
                ConflictType::Created,
            )));
        }

        Ok(None)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::thread;
    use std::time::Duration;
    use tempfile::tempdir;

    #[test]
    fn test_conflict_serialization() {
        let conflict = FileConflict::new(
            "/path/to/file.md".to_string(),
            100,
            200,
            ConflictType::Modified,
        );

        let json = serde_json::to_string(&conflict).unwrap();
        assert!(json.contains("modified"));
        assert!(json.contains("expectedVersion"));
        assert!(json.contains("actualVersion"));
    }

    #[test]
    fn test_detect_modification() {
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        fs::write(&file_path, "original").unwrap();
        thread::sleep(Duration::from_millis(10));

        let metadata = fs::metadata(&file_path).unwrap();
        let original_version = metadata
            .modified()
            .unwrap()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs();

        // Modify the file
        thread::sleep(Duration::from_secs(2));
        fs::write(&file_path, "modified").unwrap();

        // Detect conflict
        let conflict = ConflictDetector::detect_modification(&file_path, original_version)
            .unwrap()
            .unwrap();

        assert_eq!(conflict.conflict_type, ConflictType::Modified);
        assert_eq!(conflict.expected_version, original_version);
        assert!(conflict.actual_version > original_version);
    }

    #[test]
    fn test_detect_no_conflict() {
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        fs::write(&file_path, "content").unwrap();

        let metadata = fs::metadata(&file_path).unwrap();
        let version = metadata
            .modified()
            .unwrap()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs();

        // No modification, no conflict
        let conflict = ConflictDetector::detect_modification(&file_path, version).unwrap();
        assert!(conflict.is_none());
    }

    #[test]
    fn test_detect_deletion() {
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        // File doesn't exist
        let conflict = ConflictDetector::detect_modification(&file_path, 100)
            .unwrap()
            .unwrap();

        assert_eq!(conflict.conflict_type, ConflictType::Deleted);
        assert_eq!(conflict.expected_version, 100);
        assert_eq!(conflict.actual_version, 0);
    }

    #[test]
    fn test_detect_unexpected_creation() {
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        fs::write(&file_path, "unexpected").unwrap();

        let conflict = ConflictDetector::detect_unexpected_creation(&file_path)
            .unwrap()
            .unwrap();

        assert_eq!(conflict.conflict_type, ConflictType::Created);
        assert_eq!(conflict.expected_version, 0);
        assert!(conflict.actual_version > 0);
    }

    #[test]
    fn test_conflict_with_locked_by() {
        let conflict = FileConflict::new(
            "/path/to/file.md".to_string(),
            100,
            100,
            ConflictType::Locked,
        )
        .with_locked_by("user-123".to_string());

        assert_eq!(conflict.locked_by, Some("user-123".to_string()));
    }
}
