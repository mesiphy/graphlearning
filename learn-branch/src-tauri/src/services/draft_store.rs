use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

use crate::vault::VaultManager;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnswerDraft {
    pub node_id: String,
    pub request_id: Option<String>,
    pub answer_markdown: String,
    pub generated_at: String,
    pub node_updated_at: String,
}

pub fn answer_draft_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|path| path.join("answer-drafts"))
        .map_err(|error| format!("Failed to resolve the application data directory: {error}"))
}

fn draft_path(draft_dir: &Path, node_id: &str) -> Result<PathBuf, String> {
    VaultManager::validate_record_id(node_id).map_err(|error| error.to_string())?;
    Ok(draft_dir.join(format!("node-{node_id}.json")))
}

pub fn save_answer_draft(draft_dir: &Path, draft: &AnswerDraft) -> Result<(), String> {
    fs::create_dir_all(draft_dir)
        .map_err(|error| format!("Failed to create the answer draft directory: {error}"))?;
    let path = draft_path(draft_dir, &draft.node_id)?;
    let serialized = serde_json::to_vec_pretty(draft)
        .map_err(|error| format!("Failed to serialize the answer draft: {error}"))?;
    fs::write(path, serialized).map_err(|error| format!("Failed to save the answer draft: {error}"))
}

pub fn load_answer_draft(draft_dir: &Path, node_id: &str) -> Result<Option<AnswerDraft>, String> {
    let path = draft_path(draft_dir, node_id)?;
    if !path.exists() {
        return Ok(None);
    }

    let serialized =
        fs::read(&path).map_err(|error| format!("Failed to read the answer draft: {error}"))?;
    let draft: AnswerDraft = serde_json::from_slice(&serialized)
        .map_err(|error| format!("Failed to parse the answer draft: {error}"))?;

    if draft.node_id != node_id {
        return Err("The answer draft does not belong to the requested node".to_string());
    }

    Ok(Some(draft))
}

pub fn delete_answer_draft(draft_dir: &Path, node_id: &str) -> Result<(), String> {
    let path = draft_path(draft_dir, node_id)?;
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Failed to remove the answer draft: {error}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    fn draft() -> AnswerDraft {
        AnswerDraft {
            node_id: "node-1".to_string(),
            request_id: Some("request-1".to_string()),
            answer_markdown: "# AI draft\n\nNeeds review.".to_string(),
            generated_at: "2026-08-16T00:00:00Z".to_string(),
            node_updated_at: "2026-08-16T00:00:01Z".to_string(),
        }
    }

    #[test]
    fn saves_loads_and_deletes_a_draft_outside_the_vault() {
        let directory = tempdir().unwrap();
        let expected = draft();

        save_answer_draft(directory.path(), &expected).unwrap();
        assert_eq!(
            load_answer_draft(directory.path(), &expected.node_id).unwrap(),
            Some(expected.clone())
        );

        delete_answer_draft(directory.path(), &expected.node_id).unwrap();
        assert_eq!(
            load_answer_draft(directory.path(), &expected.node_id).unwrap(),
            None
        );
    }

    #[test]
    fn rejects_path_traversal_in_node_ids() {
        let directory = tempdir().unwrap();
        assert!(load_answer_draft(directory.path(), "../outside").is_err());
    }
}
