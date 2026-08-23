use crate::commands::operation::MAX_SESSION_NODES;
use crate::markdown::{parse_node_file, parse_session_file_with_body, write_session_to_file};
use crate::models::{LearningNode, LearningSession, LearningStatus, QuestionType};
use crate::vault::{VaultLockManager, VaultManager};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Component, Path, PathBuf};

const NODE_WIDTH: i64 = 400;
const NODE_HEIGHT: i64 = 280;
const COLUMN_GAP: i64 = 240;
const ROW_GAP: i64 = 100;

#[derive(Debug, thiserror::Error)]
pub enum CanvasExportError {
    #[error("Invalid learning tree: {0}")]
    InvalidTree(String),
    #[error("Invalid Vault-relative path: {0}")]
    InvalidRelativePath(String),
    #[error("Failed to parse LearnBranch data: {0}")]
    Parse(String),
    #[error("File operation failed: {0}")]
    Io(#[from] std::io::Error),
    #[error("Concurrent file update prevented Canvas export: {0}")]
    Conflict(String),
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JsonCanvas {
    pub nodes: Vec<CanvasFileNode>,
    pub edges: Vec<CanvasEdge>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanvasFileNode {
    pub id: String,
    #[serde(rename = "type")]
    pub node_type: String,
    pub file: String,
    pub x: i64,
    pub y: i64,
    pub width: i64,
    pub height: i64,
    pub color: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanvasEdge {
    pub id: String,
    pub from_node: String,
    pub from_side: String,
    pub from_end: String,
    pub to_node: String,
    pub to_side: String,
    pub to_end: String,
    pub color: String,
    pub label: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanvasExportResponse {
    pub canvas_path: String,
    pub learning_node_count: usize,
    pub canvas_node_count: usize,
    pub edge_count: usize,
    pub includes_summary: bool,
    pub session: LearningSession,
}

#[derive(Debug, Clone)]
struct NodeRecord {
    node: LearningNode,
    relative_path: String,
}

pub fn export_session_canvas(
    vault_path: &Path,
    session_id: &str,
    generated_at: DateTime<Utc>,
    owner: &str,
    lock_manager: &VaultLockManager,
) -> Result<CanvasExportResponse, CanvasExportError> {
    VaultManager::validate_record_id(session_id)
        .map_err(|error| CanvasExportError::InvalidTree(error.to_string()))?;
    let session_path = vault_path.join(format!("session-{session_id}.md"));
    let original_version = lock_manager
        .file_version(&session_path)
        .map_err(|error| CanvasExportError::Conflict(error.to_string()))?;
    let (session, _) = parse_session_file_with_body(&session_path)
        .map_err(|error| CanvasExportError::Parse(error.to_string()))?;
    if session.id != session_id {
        return Err(CanvasExportError::InvalidTree(
            "session file identity does not match the requested session".to_string(),
        ));
    }
    if session.schema_version != 1 {
        return Err(CanvasExportError::InvalidTree(format!(
            "unsupported session schema version {}",
            session.schema_version
        )));
    }

    let records = load_node_records(vault_path, session_id)?;
    let ordered = validate_and_order_tree(&session, &records)?;
    let (canvas, includes_summary) = build_canvas(vault_path, &session, &records, &ordered)?;
    let content = format!(
        "{}\n",
        serde_json::to_string_pretty(&canvas)
            .map_err(|error| CanvasExportError::Parse(error.to_string()))?
    );
    let (canvas_path, relative_canvas_path) =
        write_versioned_canvas(vault_path, generated_at, content.as_bytes())?;

    let session_lock = lock_manager
        .acquire_lock(&session_path, owner)
        .map_err(|error| CanvasExportError::Conflict(error.to_string()))?;
    let update_result = (|| {
        if session_lock != original_version {
            return Err(CanvasExportError::Conflict(
                "session metadata changed while the Canvas was generated".to_string(),
            ));
        }
        lock_manager
            .check_version(&session_path, original_version)
            .map_err(|error| CanvasExportError::Conflict(error.to_string()))?;
        let (mut current, body) = parse_session_file_with_body(&session_path)
            .map_err(|error| CanvasExportError::Parse(error.to_string()))?;
        if current.id != session.id || current.root_node_id != session.root_node_id {
            return Err(CanvasExportError::Conflict(
                "session identity changed while the Canvas was generated".to_string(),
            ));
        }
        current.latest_canvas_path = Some(relative_canvas_path.clone());
        current.updated_at = generated_at.to_rfc3339();
        write_session_to_file(&current, &session_path, &body)?;
        Ok(current)
    })();
    let _ = lock_manager.release_lock(&session_path, owner);

    let updated_session = match update_result {
        Ok(session) => session,
        Err(error) => {
            let _ = fs::remove_file(&canvas_path);
            return Err(error);
        }
    };

    Ok(CanvasExportResponse {
        canvas_path: relative_canvas_path,
        learning_node_count: ordered.len(),
        canvas_node_count: canvas.nodes.len(),
        edge_count: canvas.edges.len(),
        includes_summary,
        session: updated_session,
    })
}

fn load_node_records(
    vault_path: &Path,
    session_id: &str,
) -> Result<Vec<NodeRecord>, CanvasExportError> {
    let mut paths = fs::read_dir(vault_path)?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.is_file()
                && path.extension().and_then(|extension| extension.to_str()) == Some("md")
                && !path
                    .file_name()
                    .is_some_and(|name| name.to_string_lossy().starts_with("session-"))
        })
        .collect::<Vec<_>>();
    paths.sort();

    let mut records = Vec::new();
    let mut ids = HashSet::new();
    for path in paths {
        match parse_node_file(&path) {
            Ok(node) if node.session_id == session_id => {
                if node.schema_version != 1 {
                    return Err(CanvasExportError::InvalidTree(format!(
                        "node {} uses unsupported schema version {}",
                        node.id, node.schema_version
                    )));
                }
                if !ids.insert(node.id.clone()) {
                    return Err(CanvasExportError::InvalidTree(format!(
                        "duplicate node ID {}",
                        node.id
                    )));
                }
                let relative_path = relative_vault_path(vault_path, &path)?;
                records.push(NodeRecord {
                    node,
                    relative_path,
                });
            }
            Ok(_) => {}
            Err(error)
                if path
                    .file_name()
                    .is_some_and(|name| name.to_string_lossy().starts_with("node-")) =>
            {
                return Err(CanvasExportError::Parse(format!(
                    "{}: {error}",
                    path.display()
                )));
            }
            Err(_) => {}
        }
    }
    Ok(records)
}

fn validate_and_order_tree(
    session: &LearningSession,
    records: &[NodeRecord],
) -> Result<Vec<String>, CanvasExportError> {
    if records.is_empty() {
        return Err(CanvasExportError::InvalidTree(
            "the session has no nodes".to_string(),
        ));
    }
    if records.len() > MAX_SESSION_NODES {
        return Err(CanvasExportError::InvalidTree(format!(
            "the session has {} nodes; the maximum is {MAX_SESSION_NODES}",
            records.len()
        )));
    }

    let records_by_id = records
        .iter()
        .map(|record| (record.node.id.as_str(), record))
        .collect::<HashMap<_, _>>();
    let root = records_by_id
        .get(session.root_node_id.as_str())
        .ok_or_else(|| {
            CanvasExportError::InvalidTree("the declared root node is missing".to_string())
        })?;
    if root.node.parent_id.is_some() || root.node.question_type != QuestionType::Root {
        return Err(CanvasExportError::InvalidTree(
            "the declared root node has an invalid parent or question type".to_string(),
        ));
    }

    let root_count = records
        .iter()
        .filter(|record| record.node.parent_id.is_none())
        .count();
    if root_count != 1 {
        return Err(CanvasExportError::InvalidTree(format!(
            "the session must contain exactly one root, found {root_count}"
        )));
    }

    let mut children = HashMap::<String, Vec<&NodeRecord>>::new();
    for record in records {
        if record.node.session_id != session.id {
            return Err(CanvasExportError::InvalidTree(format!(
                "node {} belongs to another session",
                record.node.id
            )));
        }
        if record.node.id != session.root_node_id && record.node.question_type == QuestionType::Root
        {
            return Err(CanvasExportError::InvalidTree(format!(
                "non-root node {} uses the root question type",
                record.node.id
            )));
        }
        if let Some(parent_id) = &record.node.parent_id {
            if parent_id == &record.node.id {
                return Err(CanvasExportError::InvalidTree(format!(
                    "node {} is its own parent",
                    record.node.id
                )));
            }
            if !records_by_id.contains_key(parent_id.as_str()) {
                return Err(CanvasExportError::InvalidTree(format!(
                    "node {} references missing parent {parent_id}",
                    record.node.id
                )));
            }
            children.entry(parent_id.clone()).or_default().push(record);
        }
    }
    for siblings in children.values_mut() {
        siblings.sort_by(|left, right| {
            left.node
                .created_at
                .cmp(&right.node.created_at)
                .then_with(|| left.node.id.cmp(&right.node.id))
        });
    }

    let mut ordered = Vec::with_capacity(records.len());
    let mut visiting = HashSet::new();
    let mut visited = HashSet::new();
    visit_node(
        &session.root_node_id,
        &children,
        &mut visiting,
        &mut visited,
        &mut ordered,
    )?;
    if ordered.len() != records.len() {
        return Err(CanvasExportError::InvalidTree(
            "the tree contains a cycle or nodes disconnected from the declared root".to_string(),
        ));
    }
    Ok(ordered)
}

fn visit_node(
    node_id: &str,
    children: &HashMap<String, Vec<&NodeRecord>>,
    visiting: &mut HashSet<String>,
    visited: &mut HashSet<String>,
    ordered: &mut Vec<String>,
) -> Result<(), CanvasExportError> {
    if visiting.contains(node_id) {
        return Err(CanvasExportError::InvalidTree(format!(
            "cycle detected at node {node_id}"
        )));
    }
    if !visited.insert(node_id.to_string()) {
        return Ok(());
    }
    visiting.insert(node_id.to_string());
    ordered.push(node_id.to_string());
    if let Some(items) = children.get(node_id) {
        for child in items {
            visit_node(&child.node.id, children, visiting, visited, ordered)?;
        }
    }
    visiting.remove(node_id);
    Ok(())
}

fn build_canvas(
    vault_path: &Path,
    session: &LearningSession,
    records: &[NodeRecord],
    ordered: &[String],
) -> Result<(JsonCanvas, bool), CanvasExportError> {
    let records_by_id = records
        .iter()
        .map(|record| (record.node.id.as_str(), record))
        .collect::<HashMap<_, _>>();
    let mut depths = HashMap::<String, i64>::new();
    let mut nodes = Vec::with_capacity(ordered.len() + 1);
    let mut edges = Vec::with_capacity(ordered.len());

    for (index, node_id) in ordered.iter().enumerate() {
        let record = records_by_id.get(node_id.as_str()).ok_or_else(|| {
            CanvasExportError::InvalidTree(format!("missing ordered node {node_id}"))
        })?;
        let depth = match &record.node.parent_id {
            None => 0,
            Some(parent_id) => {
                depths.get(parent_id).copied().ok_or_else(|| {
                    CanvasExportError::InvalidTree(format!(
                        "parent {parent_id} was not laid out before child {node_id}"
                    ))
                })? + 1
            }
        };
        depths.insert(node_id.clone(), depth);
        nodes.push(CanvasFileNode {
            id: canvas_node_id(node_id),
            node_type: "file".to_string(),
            file: record.relative_path.clone(),
            x: depth * (NODE_WIDTH + COLUMN_GAP),
            y: index as i64 * (NODE_HEIGHT + ROW_GAP),
            width: NODE_WIDTH,
            height: NODE_HEIGHT,
            color: learning_status_color(&record.node.learning_status).to_string(),
        });

        if let Some(parent_id) = &record.node.parent_id {
            let (color, label) = question_type_style(&record.node.question_type)?;
            edges.push(CanvasEdge {
                id: format!("learnbranch-edge-{parent_id}-{node_id}"),
                from_node: canvas_node_id(parent_id),
                from_side: "right".to_string(),
                from_end: "none".to_string(),
                to_node: canvas_node_id(node_id),
                to_side: "left".to_string(),
                to_end: "arrow".to_string(),
                color: color.to_string(),
                label: label.to_string(),
            });
        }
    }

    let includes_summary = if let Some(summary_path) = &session.summary_path {
        let normalized = validate_relative_string(summary_path)?;
        if !vault_path
            .join(path_from_forward_slashes(&normalized))
            .is_file()
        {
            return Err(CanvasExportError::InvalidRelativePath(format!(
                "summary file does not exist: {normalized}"
            )));
        }
        nodes.push(CanvasFileNode {
            id: format!("learnbranch-summary-{}", session.id),
            node_type: "file".to_string(),
            file: normalized,
            x: 0,
            y: ordered.len() as i64 * (NODE_HEIGHT + ROW_GAP),
            width: NODE_WIDTH,
            height: NODE_HEIGHT,
            color: "4".to_string(),
        });
        edges.push(CanvasEdge {
            id: format!("learnbranch-edge-summary-{}", session.id),
            from_node: canvas_node_id(&session.root_node_id),
            from_side: "bottom".to_string(),
            from_end: "none".to_string(),
            to_node: format!("learnbranch-summary-{}", session.id),
            to_side: "top".to_string(),
            to_end: "arrow".to_string(),
            color: "4".to_string(),
            label: "学习总结".to_string(),
        });
        true
    } else {
        false
    };

    Ok((JsonCanvas { nodes, edges }, includes_summary))
}

fn write_versioned_canvas(
    vault_path: &Path,
    generated_at: DateTime<Utc>,
    content: &[u8],
) -> Result<(PathBuf, String), CanvasExportError> {
    let relative_directory = PathBuf::from("outputs").join("canvas");
    let output_directory = vault_path.join(&relative_directory);
    fs::create_dir_all(&output_directory)?;
    let stem = format!("learning-map-{}", generated_at.format("%Y%m%d-%H%M%S"));

    for suffix in 1_u32..=10_000 {
        let file_name = if suffix == 1 {
            format!("{stem}.canvas")
        } else {
            format!("{stem}-{suffix}.canvas")
        };
        let path = output_directory.join(&file_name);
        match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut file) => {
                file.write_all(content)?;
                file.sync_all()?;
                let relative = relative_directory
                    .join(file_name)
                    .to_string_lossy()
                    .replace('\\', "/");
                return Ok((path, relative));
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(CanvasExportError::Io(error)),
        }
    }
    Err(CanvasExportError::Io(std::io::Error::new(
        std::io::ErrorKind::AlreadyExists,
        "too many Canvas snapshots share the same timestamp",
    )))
}

fn relative_vault_path(vault_path: &Path, path: &Path) -> Result<String, CanvasExportError> {
    let relative = path
        .strip_prefix(vault_path)
        .map_err(|_| CanvasExportError::InvalidRelativePath(path.to_string_lossy().to_string()))?;
    if relative
        .components()
        .any(|component| !matches!(component, Component::Normal(_)))
    {
        return Err(CanvasExportError::InvalidRelativePath(
            relative.to_string_lossy().to_string(),
        ));
    }
    Ok(relative.to_string_lossy().replace('\\', "/"))
}

fn validate_relative_string(value: &str) -> Result<String, CanvasExportError> {
    let normalized = value.replace('\\', "/");
    if normalized.is_empty()
        || normalized.starts_with('/')
        || normalized
            .split('/')
            .any(|part| part.is_empty() || part == "." || part == "..")
        || normalized.as_bytes().get(1) == Some(&b':')
    {
        return Err(CanvasExportError::InvalidRelativePath(value.to_string()));
    }
    Ok(normalized)
}

fn path_from_forward_slashes(value: &str) -> PathBuf {
    value.split('/').collect()
}

fn canvas_node_id(node_id: &str) -> String {
    format!("learnbranch-node-{node_id}")
}

fn learning_status_color(status: &LearningStatus) -> &'static str {
    match status {
        LearningStatus::Todo => "2",
        LearningStatus::Exploring => "5",
        LearningStatus::Understood => "4",
        LearningStatus::Uncertain => "3",
    }
}

fn question_type_style(
    question_type: &QuestionType,
) -> Result<(&'static str, &'static str), CanvasExportError> {
    match question_type {
        QuestionType::Prerequisite => Ok(("3", "前置")),
        QuestionType::Clarification => Ok(("5", "澄清")),
        QuestionType::Deepening => Ok(("6", "深入")),
        QuestionType::Application => Ok(("4", "应用")),
        QuestionType::Challenge => Ok(("1", "挑战")),
        QuestionType::Root => Err(CanvasExportError::InvalidTree(
            "a non-root Canvas node uses the root question type".to_string(),
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::markdown::{parse_session_file, write_node_to_file, write_session_to_file};
    use crate::models::{GenerationStatus, SessionStatus};
    use chrono::TimeZone;
    use tempfile::tempdir;

    fn session() -> LearningSession {
        LearningSession {
            schema_version: 1,
            id: "session-canvas".to_string(),
            title: "Canvas Test".to_string(),
            root_node_id: "root".to_string(),
            created_at: "2026-08-18T10:00:00Z".to_string(),
            updated_at: "2026-08-18T10:00:00Z".to_string(),
            status: SessionStatus::Active,
            source_note_path: None,
            summary_path: None,
            latest_canvas_path: None,
        }
    }

    fn node(id: &str, parent_id: Option<&str>, created_at: &str) -> LearningNode {
        let mut node = LearningNode::new(
            id.to_string(),
            "session-canvas".to_string(),
            parent_id.map(str::to_string),
            format!("Question {id}"),
            "deepseek-chat".to_string(),
        );
        node.created_at = created_at.to_string();
        node.updated_at = created_at.to_string();
        node.answer_markdown = format!("Answer {id}");
        node.generation_status = GenerationStatus::Ready;
        node
    }

    fn write_fixture(vault: &Path) {
        write_session_to_file(
            &session(),
            vault.join("session-session-canvas.md"),
            "# Canvas Test",
        )
        .unwrap();
        write_node_to_file(
            &node("root", None, "2026-08-18T10:00:00Z"),
            vault.join("node-root.md"),
        )
        .unwrap();
        let mut child = node("child", Some("root"), "2026-08-18T10:01:00Z");
        child.question_type = QuestionType::Clarification;
        child.learning_status = LearningStatus::Understood;
        write_node_to_file(&child, vault.join("可读节点.md")).unwrap();
    }

    #[test]
    fn exports_deterministic_versioned_json_canvas_and_updates_session() {
        let directory = tempdir().unwrap();
        write_fixture(directory.path());
        let locks = VaultLockManager::new();
        let now = Utc.with_ymd_and_hms(2026, 8, 18, 12, 30, 45).unwrap();

        let first =
            export_session_canvas(directory.path(), "session-canvas", now, "test", &locks).unwrap();
        let first_content = fs::read_to_string(directory.path().join(&first.canvas_path)).unwrap();
        let first_canvas: JsonCanvas = serde_json::from_str(&first_content).unwrap();
        assert_eq!(
            first.canvas_path,
            "outputs/canvas/learning-map-20260818-123045.canvas"
        );
        assert_eq!(first_canvas.nodes.len(), 2);
        assert_eq!(first_canvas.edges.len(), 1);
        assert_eq!(first_canvas.nodes[0].file, "node-root.md");
        assert_eq!(first_canvas.nodes[1].file, "可读节点.md");
        assert_eq!(first_canvas.edges[0].label, "澄清");

        let second =
            export_session_canvas(directory.path(), "session-canvas", now, "test", &locks).unwrap();
        assert_eq!(
            second.canvas_path,
            "outputs/canvas/learning-map-20260818-123045-2.canvas"
        );
        assert_eq!(
            fs::read_to_string(directory.path().join(&first.canvas_path)).unwrap(),
            first_content
        );
        let stored =
            parse_session_file(&directory.path().join("session-session-canvas.md")).unwrap();
        assert_eq!(
            stored.latest_canvas_path.as_deref(),
            Some(second.canvas_path.as_str())
        );
    }

    #[test]
    fn lays_out_fifty_nodes_without_overlap() {
        let session = session();
        let records = (0..50)
            .map(|index| {
                let id = if index == 0 {
                    "root".to_string()
                } else {
                    format!("node-{index}")
                };
                let parent = if index == 0 { None } else { Some("root") };
                NodeRecord {
                    node: node(&id, parent, &format!("2026-08-18T10:{index:02}:00Z")),
                    relative_path: format!("node-{id}.md"),
                }
            })
            .collect::<Vec<_>>();
        let ordered = validate_and_order_tree(&session, &records).unwrap();
        let (canvas, _) = build_canvas(Path::new("."), &session, &records, &ordered).unwrap();
        let positions = canvas
            .nodes
            .iter()
            .map(|node| (node.x, node.y))
            .collect::<HashSet<_>>();
        assert_eq!(positions.len(), 50);
        assert_eq!(canvas.edges.len(), 49);
    }

    #[test]
    fn rejects_a_damaged_tree_before_writing_canvas() {
        let directory = tempdir().unwrap();
        write_fixture(directory.path());
        let mut orphan = node("orphan", Some("missing"), "2026-08-18T10:02:00Z");
        orphan.question_type = QuestionType::Deepening;
        write_node_to_file(&orphan, directory.path().join("node-orphan.md")).unwrap();

        let result = export_session_canvas(
            directory.path(),
            "session-canvas",
            Utc.with_ymd_and_hms(2026, 8, 18, 12, 30, 45).unwrap(),
            "test",
            &VaultLockManager::new(),
        );
        assert!(matches!(result, Err(CanvasExportError::InvalidTree(_))));
        assert!(!directory.path().join("outputs/canvas").exists());
    }
}
