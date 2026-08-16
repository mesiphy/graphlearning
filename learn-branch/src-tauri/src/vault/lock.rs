use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::SystemTime;

/// Represents a file lock with version tracking
#[derive(Debug, Clone)]
struct FileLock {
    locked_by: String,
    locked_at: SystemTime,
    version: u64,
}

/// VaultLockManager handles concurrent file access and version control
pub struct VaultLockManager {
    locks: Arc<Mutex<HashMap<PathBuf, FileLock>>>,
}

#[derive(Debug, thiserror::Error)]
pub enum LockError {
    #[error("File is locked by another process: {0}")]
    FileLocked(String),

    #[error("Version conflict: expected {expected}, got {actual}")]
    VersionConflict { expected: u64, actual: u64 },

    #[error("Lock not found for path: {0}")]
    LockNotFound(String),

    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
}

impl VaultLockManager {
    /// Create a new VaultLockManager
    pub fn new() -> Self {
        Self {
            locks: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    /// Try to acquire a lock for a file
    /// Returns the current version number if successful
    pub fn acquire_lock<P: AsRef<Path>>(&self, path: P, owner: &str) -> Result<u64, LockError> {
        let path_buf = path.as_ref().to_path_buf();
        let mut locks = self.locks.lock().unwrap();

        // Check if file is already locked by someone else
        if let Some(lock) = locks.get(&path_buf) {
            if lock.locked_by != owner {
                return Err(LockError::FileLocked(lock.locked_by.clone()));
            }
            // Already locked by this owner, return current version
            return Ok(lock.version);
        }

        // Acquire new lock
        let version = self.file_version(&path_buf)?;
        let lock = FileLock {
            locked_by: owner.to_string(),
            locked_at: SystemTime::now(),
            version,
        };

        locks.insert(path_buf, lock);
        Ok(version)
    }

    /// Release a lock for a file and increment version
    pub fn release_lock<P: AsRef<Path>>(&self, path: P, owner: &str) -> Result<(), LockError> {
        let path_buf = path.as_ref().to_path_buf();
        let mut locks = self.locks.lock().unwrap();

        match locks.get(&path_buf) {
            Some(lock) if lock.locked_by == owner => {
                locks.remove(&path_buf);
                Ok(())
            }
            Some(lock) => Err(LockError::FileLocked(lock.locked_by.clone())),
            None => Err(LockError::LockNotFound(
                path_buf.to_string_lossy().to_string(),
            )),
        }
    }

    /// Check if a file version matches the expected version
    pub fn check_version<P: AsRef<Path>>(
        &self,
        path: P,
        expected_version: u64,
    ) -> Result<(), LockError> {
        let actual_version = self.file_version(path.as_ref())?;

        if actual_version != expected_version {
            return Err(LockError::VersionConflict {
                expected: expected_version,
                actual: actual_version,
            });
        }

        Ok(())
    }

    /// Get the current version of a file based on modification time
    pub fn file_version(&self, path: &Path) -> Result<u64, LockError> {
        if !path.exists() {
            // New file, version 0
            return Ok(0);
        }

        let metadata = std::fs::metadata(path)?;
        let modified = metadata.modified()?;

        // Use sub-second precision so quick editor saves are still detected.
        let version = modified
            .duration_since(SystemTime::UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos()
            .min(u128::from(u64::MAX)) as u64;

        Ok(version)
    }

    /// Get current lock info for a file
    pub fn get_lock_info<P: AsRef<Path>>(&self, path: P) -> Option<(String, SystemTime)> {
        let path_buf = path.as_ref().to_path_buf();
        let locks = self.locks.lock().unwrap();

        locks
            .get(&path_buf)
            .map(|lock| (lock.locked_by.clone(), lock.locked_at))
    }

    /// Force release all locks (use with caution)
    pub fn clear_all_locks(&self) {
        let mut locks = self.locks.lock().unwrap();
        locks.clear();
    }
}

impl Default for VaultLockManager {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn test_acquire_and_release_lock() {
        let manager = VaultLockManager::new();
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        fs::write(&file_path, "test content").unwrap();

        // Acquire lock
        let version = manager.acquire_lock(&file_path, "user1").unwrap();
        assert!(version > 0);

        // Check lock info
        let lock_info = manager.get_lock_info(&file_path);
        assert!(lock_info.is_some());
        let (owner, _) = lock_info.unwrap();
        assert_eq!(owner, "user1");

        // Release lock
        manager.release_lock(&file_path, "user1").unwrap();

        // Lock should be gone
        assert!(manager.get_lock_info(&file_path).is_none());
    }

    #[test]
    fn test_lock_conflict() {
        let manager = VaultLockManager::new();
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        fs::write(&file_path, "test content").unwrap();

        // User1 acquires lock
        manager.acquire_lock(&file_path, "user1").unwrap();

        // User2 tries to acquire lock - should fail
        let result = manager.acquire_lock(&file_path, "user2");
        assert!(result.is_err());
        match result {
            Err(LockError::FileLocked(owner)) => assert_eq!(owner, "user1"),
            _ => panic!("Expected FileLocked error"),
        }
    }

    #[test]
    fn test_same_owner_reacquire() {
        let manager = VaultLockManager::new();
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        fs::write(&file_path, "test content").unwrap();

        // User1 acquires lock
        let v1 = manager.acquire_lock(&file_path, "user1").unwrap();

        // User1 acquires again - should succeed with same version
        let v2 = manager.acquire_lock(&file_path, "user1").unwrap();
        assert_eq!(v1, v2);
    }

    #[test]
    fn test_version_check() {
        let manager = VaultLockManager::new();
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test.md");

        fs::write(&file_path, "test content").unwrap();

        let version = manager.file_version(&file_path).unwrap();

        // Version check should pass
        manager.check_version(&file_path, version).unwrap();

        // Modify file - need longer sleep to ensure modification time changes
        std::thread::sleep(std::time::Duration::from_secs(2));
        fs::write(&file_path, "modified content").unwrap();

        // Version check should fail
        let result = manager.check_version(&file_path, version);
        assert!(result.is_err());
        match result {
            Err(LockError::VersionConflict { expected, actual }) => {
                assert_eq!(expected, version);
                assert!(actual > version);
            }
            _ => panic!("Expected VersionConflict error"),
        }
    }

    #[test]
    fn test_new_file_version() {
        let manager = VaultLockManager::new();
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("nonexistent.md");

        // New file should have version 0
        let version = manager.file_version(&file_path).unwrap();
        assert_eq!(version, 0);
    }

    #[test]
    fn test_clear_all_locks() {
        let manager = VaultLockManager::new();
        let dir = tempdir().unwrap();
        let file1 = dir.path().join("test1.md");
        let file2 = dir.path().join("test2.md");

        fs::write(&file1, "content1").unwrap();
        fs::write(&file2, "content2").unwrap();

        manager.acquire_lock(&file1, "user1").unwrap();
        manager.acquire_lock(&file2, "user2").unwrap();

        // Clear all locks
        manager.clear_all_locks();

        assert!(manager.get_lock_info(&file1).is_none());
        assert!(manager.get_lock_info(&file2).is_none());
    }
}
