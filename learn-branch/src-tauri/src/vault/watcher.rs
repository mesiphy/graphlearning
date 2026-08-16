use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};
use std::path::Path;
use std::sync::mpsc::channel;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileChangeEvent {
    pub path: String,
    pub event_type: String,
}

/// VaultWatcher monitors file system changes in the vault directory
pub struct VaultWatcher {
    watcher: RecommendedWatcher,
}

impl VaultWatcher {
    /// Create a new VaultWatcher and start monitoring the given path
    pub fn new<P: AsRef<Path>>(path: P, app_handle: AppHandle) -> Result<Self, notify::Error> {
        let (tx, rx) = channel();

        let mut watcher = RecommendedWatcher::new(
            move |res: notify::Result<Event>| {
                let _ = tx.send(res);
            },
            Config::default(),
        )?;

        watcher.watch(path.as_ref(), RecursiveMode::Recursive)?;

        // Spawn a task to handle events
        let app = app_handle.clone();
        std::thread::spawn(move || {
            Self::handle_events(rx, app);
        });

        Ok(Self { watcher })
    }

    /// Handle file system events and emit to frontend
    fn handle_events(rx: std::sync::mpsc::Receiver<notify::Result<Event>>, app: AppHandle) {
        loop {
            match rx.recv() {
                Ok(Ok(event)) => {
                    // Filter for markdown files only
                    let paths: Vec<String> = event
                        .paths
                        .iter()
                        .filter(|p| {
                            p.extension()
                                .and_then(|ext| ext.to_str())
                                .map(|ext| ext == "md")
                                .unwrap_or(false)
                        })
                        .filter_map(|p| p.to_str().map(String::from))
                        .collect();

                    if paths.is_empty() {
                        continue;
                    }

                    let event_type = match event.kind {
                        notify::EventKind::Create(_) => "created",
                        notify::EventKind::Modify(_) => "modified",
                        notify::EventKind::Remove(_) => "removed",
                        _ => continue,
                    };

                    for path in paths {
                        let change_event = FileChangeEvent {
                            path: path.clone(),
                            event_type: event_type.to_string(),
                        };

                        if let Err(e) = app.emit("file-changed", &change_event) {
                            eprintln!("Failed to emit file-changed event: {}", e);
                        }
                    }
                }
                Ok(Err(e)) => {
                    eprintln!("Watch error: {}", e);
                }
                Err(_) => {
                    // Channel closed, exit loop
                    break;
                }
            }
        }
    }

    /// Stop watching (watcher is dropped automatically)
    pub fn unwatch<P: AsRef<Path>>(&mut self, path: P) -> notify::Result<()> {
        self.watcher.unwatch(path.as_ref())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    #[ignore] // Requires Tauri runtime
    fn test_watcher_creation() {
        let dir = tempdir().unwrap();
        // This test is ignored because it requires a Tauri AppHandle
        // Manual testing will be done through the application
        assert!(dir.path().exists());
    }

    #[test]
    fn test_file_change_event_serialization() {
        let event = FileChangeEvent {
            path: "/path/to/file.md".to_string(),
            event_type: "modified".to_string(),
        };

        let json = serde_json::to_string(&event).unwrap();
        assert!(json.contains("modified"));
        assert!(json.contains("/path/to/file.md"));
    }
}
