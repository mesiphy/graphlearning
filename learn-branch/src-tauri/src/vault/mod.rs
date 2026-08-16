mod conflict;
mod lock;
mod manager;
mod watcher;

pub use conflict::{ConflictDetector, ConflictResolution, ConflictType, FileConflict};
pub use lock::{LockError, VaultLockManager};
pub use manager::VaultManager;
pub use watcher::{FileChangeEvent, VaultWatcher};
