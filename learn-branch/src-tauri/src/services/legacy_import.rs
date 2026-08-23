use crate::commands::operation::MAX_SESSION_NODES;
use crate::markdown::{parse_node_file, render_node_markdown, render_session_markdown};
use crate::models::{
    GenerationStatus, LearningNode, LearningSession, LearningStatus, QuestionType, SessionStatus,
    TokenUsage,
};
use crate::vault::VaultManager;
use chrono::{DateTime, Utc};
use gray_matter::engine::YAML;
use gray_matter::Matter;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs::{self, OpenOptions};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};

const IMPORT_MARKER_SCHEMA_VERSION: u32 = 1;
const QUESTION_START: &str = "<!-- learnbranch:question:start -->";
const QUESTION_END: &str = "<!-- learnbranch:question:end -->";
const ANSWER_START: &str = "<!-- learnbranch:answer:start -->";
const ANSWER_END: &str = "<!-- learnbranch:answer:end -->";
const SOURCE_START: &str = "<!-- learnbranch:source-excerpt:start -->";
const SOURCE_END: &str = "<!-- learnbranch:source-excerpt:end -->";
const NOTES_START: &str = "<!-- learnbranch:user-notes:start -->";
const NOTES_END: &str = "<!-- learnbranch:user-notes:end -->";

#[derive(Debug, thiserror::Error)]
pub enum LegacyImportError {
    #[error("Legacy import path is invalid: {0}")]
    InvalidPath(String),
    #[error("Legacy import preview is stale: {0}")]
    StalePreview(String),
    #[error("Legacy import is blocked: {0}")]
    Blocked(String),
    #[error("File operation failed: {0}")]
    Io(#[from] std::io::Error),
    #[error("Failed to serialize imported data: {0}")]
    Serialization(String),
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LegacyImportIssue {
    pub severity: String,
    pub code: String,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relative_path: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LegacySessionImportStatus {
    Ready,
    AlreadyImported,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LegacySessionPreview {
    pub session_id: String,
    pub title: String,
    pub source_folder: String,
    pub node_count: usize,
    pub output_count: usize,
    pub status: LegacySessionImportStatus,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LegacyImportPreview {
    pub source_root: String,
    pub fingerprint: String,
    pub sessions: Vec<LegacySessionPreview>,
    pub total_nodes: usize,
    pub ready_session_count: usize,
    pub already_imported_count: usize,
    pub can_import: bool,
    pub issues: Vec<LegacyImportIssue>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LegacyImportResponse {
    pub imported_session_ids: Vec<String>,
    pub skipped_session_ids: Vec<String>,
    pub imported_node_count: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub backup_path: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LegacySessionFrontmatter {
    #[serde(rename = "type")]
    document_type: String,
    schema_version: u32,
    session_id: String,
    title: String,
    root_node_id: String,
    status: SessionStatus,
    source_note: Option<String>,
    latest_summary: Option<String>,
    latest_canvas: Option<String>,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
struct LegacyNodeFrontmatter {
    #[serde(rename = "type")]
    document_type: String,
    schema_version: u32,
    learning_session: String,
    node_id: String,
    parent_id: Option<String>,
    question_type: QuestionType,
    learning_status: LearningStatus,
    generation_status: GenerationStatus,
    request_id: Option<String>,
    last_error: Option<String>,
    attempt_count: u32,
    source_note: Option<String>,
    source_excerpt: Option<String>,
    model: String,
    thinking_enabled: bool,
    prompt_tokens: Option<u32>,
    completion_tokens: Option<u32>,
    cache_hit_tokens: Option<u32>,
    cache_miss_tokens: Option<u32>,
    reasoning_tokens: Option<u32>,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Clone)]
struct SourceFile {
    source_path: PathBuf,
    backup_relative_path: PathBuf,
    target_relative_path: Option<PathBuf>,
}

#[derive(Debug, Clone)]
struct LegacySessionPlan {
    source_folder: PathBuf,
    source_relative_folder: String,
    session: LearningSession,
    session_body: String,
    nodes: Vec<LearningNode>,
    source_files: Vec<SourceFile>,
    fingerprint: String,
    status: LegacySessionImportStatus,
}

#[derive(Debug)]
struct ScanResult {
    preview: LegacyImportPreview,
    plans: Vec<LegacySessionPlan>,
}

#[derive(Debug)]
struct ParseIssue {
    code: &'static str,
    message: String,
    path: PathBuf,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ImportMarker {
    schema_version: u32,
    session_id: String,
    source_fingerprint: String,
    imported_at: String,
    backup_path: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupManifest {
    schema_version: u32,
    created_at: String,
    source_root: String,
    sessions: Vec<BackupManifestSession>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupManifestSession {
    session_id: String,
    source_folder: String,
    source_fingerprint: String,
    file_count: usize,
}

pub fn scan_legacy_import(
    source_path: &Path,
    target_vault: &Path,
) -> Result<LegacyImportPreview, LegacyImportError> {
    Ok(scan_legacy_import_internal(source_path, target_vault)?.preview)
}

pub fn import_legacy_sessions(
    source_path: &Path,
    target_vault: &Path,
    expected_fingerprint: &str,
    imported_at: DateTime<Utc>,
) -> Result<LegacyImportResponse, LegacyImportError> {
    import_legacy_sessions_internal(
        source_path,
        target_vault,
        expected_fingerprint,
        imported_at,
        None,
    )
}

fn import_legacy_sessions_internal(
    source_path: &Path,
    target_vault: &Path,
    expected_fingerprint: &str,
    imported_at: DateTime<Utc>,
    fail_after_writes: Option<usize>,
) -> Result<LegacyImportResponse, LegacyImportError> {
    let scan = scan_legacy_import_internal(source_path, target_vault)?;
    if scan.preview.fingerprint != expected_fingerprint {
        return Err(LegacyImportError::StalePreview(
            "the source changed after preview; scan it again".to_string(),
        ));
    }
    if !scan.preview.can_import {
        let summary = scan
            .preview
            .issues
            .iter()
            .filter(|issue| issue.severity == "error")
            .map(|issue| format!("{}: {}", issue.code, issue.message))
            .collect::<Vec<_>>()
            .join("; ");
        return Err(LegacyImportError::Blocked(summary));
    }

    let ready = scan
        .plans
        .iter()
        .filter(|plan| plan.status == LegacySessionImportStatus::Ready)
        .cloned()
        .collect::<Vec<_>>();
    let skipped_session_ids = scan
        .plans
        .iter()
        .filter(|plan| plan.status == LegacySessionImportStatus::AlreadyImported)
        .map(|plan| plan.session.id.clone())
        .collect::<Vec<_>>();
    if ready.is_empty() {
        return Ok(LegacyImportResponse {
            imported_session_ids: Vec::new(),
            skipped_session_ids,
            imported_node_count: 0,
            backup_path: None,
        });
    }

    let (backup_directory, backup_relative_path) =
        create_source_backup(target_vault, &scan.preview.source_root, &ready, imported_at)?;
    for plan in &ready {
        let current_fingerprint = fingerprint_source_files(&plan.source_files)?;
        if current_fingerprint != plan.fingerprint {
            return Err(LegacyImportError::StalePreview(format!(
                "source files changed while backing up session {}",
                plan.session.id
            )));
        }
    }

    let mut created_files = Vec::<PathBuf>::new();
    let mut created_directories = Vec::<PathBuf>::new();
    let import_result = write_import_batch(
        target_vault,
        &backup_directory,
        &backup_relative_path,
        &ready,
        imported_at,
        fail_after_writes,
        &mut created_files,
        &mut created_directories,
    );
    if let Err(error) = import_result {
        rollback_created_paths(&created_files, &created_directories);
        return Err(error);
    }

    Ok(LegacyImportResponse {
        imported_session_ids: ready.iter().map(|plan| plan.session.id.clone()).collect(),
        skipped_session_ids,
        imported_node_count: ready.iter().map(|plan| plan.nodes.len()).sum(),
        backup_path: Some(backup_relative_path),
    })
}

fn scan_legacy_import_internal(
    source_path: &Path,
    target_vault: &Path,
) -> Result<ScanResult, LegacyImportError> {
    if !source_path.is_dir() {
        return Err(LegacyImportError::InvalidPath(format!(
            "{} is not a directory",
            source_path.display()
        )));
    }
    if !target_vault.is_dir() {
        return Err(LegacyImportError::InvalidPath(format!(
            "target Vault {} is not a directory",
            target_vault.display()
        )));
    }
    let source_root = source_path.canonicalize()?;
    let target_vault = target_vault.canonicalize()?;
    let (sessions_root, session_folders) = discover_session_folders(&source_root)?;
    let mut issues = Vec::<LegacyImportIssue>::new();
    let mut plans = Vec::<LegacySessionPlan>::new();

    for folder in session_folders {
        match parse_legacy_session(&folder, &sessions_root) {
            Ok(plan) => plans.push(plan),
            Err(issue) => issues.push(issue_to_preview(&sessions_root, issue)),
        }
    }

    plans.sort_by(|left, right| left.session.id.cmp(&right.session.id));
    find_batch_duplicates(&plans, &mut issues);
    apply_target_statuses(&target_vault, &mut plans, &mut issues)?;

    let fingerprint = batch_fingerprint(&plans);
    let sessions = plans
        .iter()
        .map(|plan| LegacySessionPreview {
            session_id: plan.session.id.clone(),
            title: plan.session.title.clone(),
            source_folder: plan.source_relative_folder.clone(),
            node_count: plan.nodes.len(),
            output_count: plan
                .source_files
                .iter()
                .filter(|file| file.target_relative_path.is_some())
                .count(),
            status: plan.status,
        })
        .collect::<Vec<_>>();
    let error_count = issues
        .iter()
        .filter(|issue| issue.severity == "error")
        .count();
    let ready_session_count = sessions
        .iter()
        .filter(|session| session.status == LegacySessionImportStatus::Ready)
        .count();
    let already_imported_count = sessions.len() - ready_session_count;

    let preview = LegacyImportPreview {
        source_root: sessions_root.to_string_lossy().to_string(),
        fingerprint,
        total_nodes: sessions.iter().map(|session| session.node_count).sum(),
        ready_session_count,
        already_imported_count,
        can_import: error_count == 0 && !sessions.is_empty(),
        sessions,
        issues,
    };
    Ok(ScanResult { preview, plans })
}

fn discover_session_folders(source: &Path) -> Result<(PathBuf, Vec<PathBuf>), LegacyImportError> {
    let standard = source.join("AI Learning").join("Sessions");
    let ai_learning_sessions = source.join("Sessions");
    let sessions_root = if standard.is_dir() {
        standard
    } else if source
        .file_name()
        .is_some_and(|name| name.to_string_lossy().eq_ignore_ascii_case("AI Learning"))
        && ai_learning_sessions.is_dir()
    {
        ai_learning_sessions
    } else if source
        .file_name()
        .is_some_and(|name| name.to_string_lossy().eq_ignore_ascii_case("Sessions"))
    {
        source.to_path_buf()
    } else if source.join("session.md").is_file() {
        return Ok((
            source.parent().unwrap_or(source).to_path_buf(),
            vec![source.to_path_buf()],
        ));
    } else {
        source.to_path_buf()
    };

    let mut folders = Vec::new();
    for entry in fs::read_dir(&sessions_root)? {
        let entry = entry?;
        let metadata = fs::symlink_metadata(entry.path())?;
        if metadata.file_type().is_symlink() {
            return Err(LegacyImportError::InvalidPath(format!(
                "symbolic links are not supported in the legacy sessions directory: {}",
                entry.path().display()
            )));
        }
        if metadata.is_dir() && entry.path().join("session.md").is_file() {
            folders.push(entry.path());
        }
    }
    folders.sort();
    if folders.is_empty() {
        return Err(LegacyImportError::InvalidPath(format!(
            "no legacy session.md files were found under {}",
            sessions_root.display()
        )));
    }
    Ok((sessions_root, folders))
}

fn parse_legacy_session(
    folder: &Path,
    sessions_root: &Path,
) -> Result<LegacySessionPlan, ParseIssue> {
    reject_symlink(folder)?;
    let session_path = folder.join("session.md");
    reject_symlink(&session_path)?;
    let (frontmatter, session_body) = parse_markdown::<LegacySessionFrontmatter>(&session_path)?;
    if frontmatter.document_type != "learning-session" {
        return Err(parse_issue(
            "invalid_document_type",
            "session.md is not a learning-session document",
            &session_path,
        ));
    }
    if frontmatter.schema_version != 1 {
        return Err(parse_issue(
            "unsupported_schema_version",
            format!(
                "session schema version {} is not supported",
                frontmatter.schema_version
            ),
            &session_path,
        ));
    }
    validate_id(&frontmatter.session_id, &session_path)?;
    validate_id(&frontmatter.root_node_id, &session_path)?;
    validate_timestamp(&frontmatter.created_at, &session_path)?;
    validate_timestamp(&frontmatter.updated_at, &session_path)?;
    if frontmatter.title.trim().is_empty() {
        return Err(parse_issue(
            "invalid_session",
            "session title cannot be empty",
            &session_path,
        ));
    }

    let nodes_directory = folder.join("nodes");
    if !nodes_directory.is_dir() {
        return Err(parse_issue(
            "missing_nodes_directory",
            "legacy session has no nodes directory",
            &nodes_directory,
        ));
    }
    reject_symlink(&nodes_directory)?;
    let mut node_paths = fs::read_dir(&nodes_directory)
        .map_err(|error| parse_issue("read_failed", error.to_string(), &nodes_directory))?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| path.extension().and_then(|extension| extension.to_str()) == Some("md"))
        .collect::<Vec<_>>();
    node_paths.sort();
    if node_paths.is_empty() {
        return Err(parse_issue(
            "empty_session",
            "legacy session contains no node Markdown files",
            &nodes_directory,
        ));
    }
    if node_paths.len() > MAX_SESSION_NODES {
        return Err(parse_issue(
            "session_node_limit",
            format!(
                "legacy session contains {} nodes; the maximum is {MAX_SESSION_NODES}",
                node_paths.len()
            ),
            &nodes_directory,
        ));
    }

    let mut nodes = Vec::with_capacity(node_paths.len());
    let mut source_files = vec![SourceFile {
        source_path: session_path.clone(),
        backup_relative_path: PathBuf::from("session.md"),
        target_relative_path: None,
    }];
    for node_path in node_paths {
        reject_symlink(&node_path)?;
        let node = parse_legacy_node(&node_path, &frontmatter.session_id)?;
        source_files.push(SourceFile {
            source_path: node_path.clone(),
            backup_relative_path: PathBuf::from("nodes").join(
                node_path.file_name().ok_or_else(|| {
                    parse_issue("invalid_path", "node file has no name", &node_path)
                })?,
            ),
            target_relative_path: None,
        });
        nodes.push(node);
    }
    validate_legacy_tree(&frontmatter, &nodes, &session_path)?;

    let outputs_directory = folder.join("outputs");
    if outputs_directory.exists() {
        reject_symlink(&outputs_directory)?;
        collect_output_files(
            &outputs_directory,
            &outputs_directory,
            &frontmatter.session_id,
            &mut source_files,
        )?;
    }
    let summary_path = map_output_reference(
        frontmatter.latest_summary.as_deref(),
        &source_files,
        &frontmatter.session_id,
        &session_path,
    )?;
    let latest_canvas_path = map_output_reference(
        frontmatter.latest_canvas.as_deref(),
        &source_files,
        &frontmatter.session_id,
        &session_path,
    )?;

    let session = LearningSession {
        schema_version: 1,
        id: frontmatter.session_id,
        title: frontmatter.title,
        root_node_id: frontmatter.root_node_id,
        created_at: frontmatter.created_at,
        updated_at: frontmatter.updated_at,
        status: frontmatter.status,
        source_note_path: frontmatter.source_note,
        summary_path,
        latest_canvas_path,
    };
    let fingerprint = fingerprint_source_files(&source_files)
        .map_err(|error| parse_issue("read_failed", error.to_string(), folder))?;
    Ok(LegacySessionPlan {
        source_folder: folder.to_path_buf(),
        source_relative_folder: safe_relative_display(sessions_root, folder),
        session,
        session_body,
        nodes,
        source_files,
        fingerprint,
        status: LegacySessionImportStatus::Ready,
    })
}

fn parse_legacy_node(path: &Path, session_id: &str) -> Result<LearningNode, ParseIssue> {
    let (frontmatter, body) = parse_markdown::<LegacyNodeFrontmatter>(path)?;
    if frontmatter.document_type != "learning-node" {
        return Err(parse_issue(
            "invalid_document_type",
            "node Markdown is not a learning-node document",
            path,
        ));
    }
    if frontmatter.schema_version != 1 {
        return Err(parse_issue(
            "unsupported_schema_version",
            format!(
                "node schema version {} is not supported",
                frontmatter.schema_version
            ),
            path,
        ));
    }
    validate_id(&frontmatter.node_id, path)?;
    if let Some(parent_id) = &frontmatter.parent_id {
        validate_id(parent_id, path)?;
    }
    if frontmatter.learning_session != session_id {
        return Err(parse_issue(
            "session_mismatch",
            format!(
                "node {} belongs to session {} instead of {session_id}",
                frontmatter.node_id, frontmatter.learning_session
            ),
            path,
        ));
    }
    validate_timestamp(&frontmatter.created_at, path)?;
    validate_timestamp(&frontmatter.updated_at, path)?;

    let fields = parse_legacy_node_body(&body, frontmatter.source_excerpt.as_deref(), path)?;
    if fields.question.trim().is_empty() {
        return Err(parse_issue(
            "invalid_node",
            "node question cannot be empty",
            path,
        ));
    }
    if frontmatter.model.trim().is_empty() {
        return Err(parse_issue(
            "invalid_node",
            "node model cannot be empty",
            path,
        ));
    }
    validate_generation_state(&frontmatter, &fields.answer, path)?;
    let usage = build_usage(&frontmatter, path)?;
    let answer_markdown = merge_user_notes(&fields.answer, &fields.user_notes);

    Ok(LearningNode {
        schema_version: 1,
        id: frontmatter.node_id,
        session_id: frontmatter.learning_session,
        parent_id: frontmatter.parent_id,
        question: fields.question,
        question_description: None,
        answer_markdown,
        note_file_name: None,
        question_type: frontmatter.question_type,
        learning_status: frontmatter.learning_status,
        generation_status: frontmatter.generation_status,
        source_note_path: frontmatter.source_note,
        source_excerpt: fields.source_excerpt,
        created_at: frontmatter.created_at,
        updated_at: frontmatter.updated_at,
        model: frontmatter.model,
        thinking_enabled: frontmatter.thinking_enabled,
        request_id: frontmatter.request_id,
        last_error: frontmatter.last_error,
        attempt_count: frontmatter.attempt_count,
        usage,
    })
}

struct LegacyNodeBody {
    question: String,
    answer: String,
    source_excerpt: Option<String>,
    user_notes: String,
}

fn parse_legacy_node_body(
    body: &str,
    legacy_source_excerpt: Option<&str>,
    path: &Path,
) -> Result<LegacyNodeBody, ParseIssue> {
    if body.contains("<!-- learnbranch:") {
        let markers = [
            QUESTION_START,
            QUESTION_END,
            ANSWER_START,
            ANSWER_END,
            SOURCE_START,
            SOURCE_END,
            NOTES_START,
            NOTES_END,
        ];
        let mut previous = 0;
        for marker in markers {
            if body.matches(marker).count() != 1 {
                return Err(parse_issue(
                    "damaged_node_boundaries",
                    format!("required marker is missing or duplicated: {marker}"),
                    path,
                ));
            }
            let index = body.find(marker).unwrap_or(0);
            if index < previous {
                return Err(parse_issue(
                    "damaged_node_boundaries",
                    "controlled node markers are out of order",
                    path,
                ));
            }
            previous = index;
        }
        let question = extract_region(body, QUESTION_START, QUESTION_END, path)?;
        let answer = extract_region(body, ANSWER_START, ANSWER_END, path)?;
        let source = extract_region(body, SOURCE_START, SOURCE_END, path)?;
        let user_notes = extract_region(body, NOTES_START, NOTES_END, path)?;
        Ok(LegacyNodeBody {
            question,
            answer,
            source_excerpt: non_blank(source),
            user_notes,
        })
    } else {
        let sections = legacy_heading_sections(body, path)?;
        let question = sections.get("问题").cloned().ok_or_else(|| {
            parse_issue(
                "legacy_node_format_invalid",
                "legacy node requires a 问题 section",
                path,
            )
        })?;
        let answer = sections.get("回答").cloned().ok_or_else(|| {
            parse_issue(
                "legacy_node_format_invalid",
                "legacy node requires a 回答 section",
                path,
            )
        })?;
        let source_excerpt = sections
            .get("来源摘录")
            .cloned()
            .and_then(non_blank)
            .or_else(|| {
                legacy_source_excerpt
                    .map(str::to_string)
                    .and_then(non_blank)
            });
        Ok(LegacyNodeBody {
            question,
            answer,
            source_excerpt,
            user_notes: sections.get("我的补充").cloned().unwrap_or_default(),
        })
    }
}

fn extract_region(body: &str, start: &str, end: &str, path: &Path) -> Result<String, ParseIssue> {
    let start_index = body
        .find(start)
        .ok_or_else(|| parse_issue("damaged_node_boundaries", "missing start marker", path))?
        + start.len();
    let end_index = body
        .find(end)
        .ok_or_else(|| parse_issue("damaged_node_boundaries", "missing end marker", path))?;
    if end_index < start_index {
        return Err(parse_issue(
            "damaged_node_boundaries",
            "node markers are reversed",
            path,
        ));
    }
    Ok(body[start_index..end_index]
        .trim_matches(['\r', '\n'])
        .to_string())
}

fn legacy_heading_sections(body: &str, path: &Path) -> Result<HashMap<String, String>, ParseIssue> {
    let normalized = body.replace("\r\n", "\n").replace('\r', "\n");
    let lines = normalized.lines().collect::<Vec<_>>();
    let headings = lines
        .iter()
        .enumerate()
        .filter_map(|(index, line)| {
            line.strip_prefix("## ")
                .map(|title| (title.trim().to_string(), index))
        })
        .collect::<Vec<_>>();
    let mut sections = HashMap::new();
    for (position, (title, line_index)) in headings.iter().enumerate() {
        if sections.contains_key(title) {
            return Err(parse_issue(
                "legacy_node_format_invalid",
                format!("duplicate section: {title}"),
                path,
            ));
        }
        let next = headings
            .get(position + 1)
            .map(|(_, index)| *index)
            .unwrap_or(lines.len());
        sections.insert(
            title.clone(),
            lines[line_index + 1..next].join("\n").trim().to_string(),
        );
    }
    Ok(sections)
}

fn validate_generation_state(
    node: &LegacyNodeFrontmatter,
    answer: &str,
    path: &Path,
) -> Result<(), ParseIssue> {
    let valid = match node.generation_status {
        GenerationStatus::Ready => !answer.trim().is_empty() && node.last_error.is_none(),
        GenerationStatus::Failed => {
            node.request_id.is_some() && node.last_error.is_some() && node.attempt_count > 0
        }
        GenerationStatus::Generating => node.request_id.is_some() && node.last_error.is_none(),
        GenerationStatus::Draft => node.last_error.is_none(),
    };
    if valid {
        Ok(())
    } else {
        Err(parse_issue(
            "invalid_generation_state",
            format!("node {} has inconsistent generation metadata", node.node_id),
            path,
        ))
    }
}

fn build_usage(
    node: &LegacyNodeFrontmatter,
    path: &Path,
) -> Result<Option<TokenUsage>, ParseIssue> {
    match (node.prompt_tokens, node.completion_tokens) {
        (None, None)
            if node.cache_hit_tokens.is_none()
                && node.cache_miss_tokens.is_none()
                && node.reasoning_tokens.is_none() =>
        {
            Ok(None)
        }
        (Some(prompt_tokens), Some(completion_tokens)) => Ok(Some(TokenUsage {
            prompt_tokens,
            completion_tokens,
            cache_hit_tokens: node.cache_hit_tokens,
            cache_miss_tokens: node.cache_miss_tokens,
            reasoning_tokens: node.reasoning_tokens,
        })),
        _ => Err(parse_issue(
            "invalid_token_usage",
            "token usage requires both prompt_tokens and completion_tokens",
            path,
        )),
    }
}

fn validate_legacy_tree(
    session: &LegacySessionFrontmatter,
    nodes: &[LearningNode],
    path: &Path,
) -> Result<(), ParseIssue> {
    let mut by_id = HashMap::<&str, &LearningNode>::new();
    for node in nodes {
        if by_id.insert(&node.id, node).is_some() {
            return Err(parse_issue(
                "duplicate_node_id",
                format!("duplicate node ID {}", node.id),
                path,
            ));
        }
    }
    let root = by_id.get(session.root_node_id.as_str()).ok_or_else(|| {
        parse_issue(
            "missing_root",
            format!("declared root {} is missing", session.root_node_id),
            path,
        )
    })?;
    if root.parent_id.is_some() || root.question_type != QuestionType::Root {
        return Err(parse_issue(
            "damaged_tree",
            "declared root has an invalid parent or question type",
            path,
        ));
    }
    if nodes.iter().filter(|node| node.parent_id.is_none()).count() != 1 {
        return Err(parse_issue(
            "damaged_tree",
            "session must contain exactly one root node",
            path,
        ));
    }
    for node in nodes {
        if node.id != session.root_node_id && node.question_type == QuestionType::Root {
            return Err(parse_issue(
                "damaged_tree",
                format!("non-root node {} uses root question type", node.id),
                path,
            ));
        }
        if let Some(parent_id) = &node.parent_id {
            if parent_id == &node.id || !by_id.contains_key(parent_id.as_str()) {
                return Err(parse_issue(
                    "damaged_tree",
                    format!("node {} has an invalid parent {parent_id}", node.id),
                    path,
                ));
            }
        }
    }
    for node in nodes {
        let mut seen = HashSet::new();
        let mut current = node;
        while let Some(parent_id) = &current.parent_id {
            if !seen.insert(current.id.as_str()) {
                return Err(parse_issue(
                    "damaged_tree",
                    format!("cycle detected at node {}", current.id),
                    path,
                ));
            }
            current = by_id.get(parent_id.as_str()).ok_or_else(|| {
                parse_issue("damaged_tree", "parent disappeared during validation", path)
            })?;
        }
        if current.id != session.root_node_id {
            return Err(parse_issue(
                "damaged_tree",
                format!("node {} is disconnected from the declared root", node.id),
                path,
            ));
        }
    }
    Ok(())
}

fn collect_output_files(
    root: &Path,
    current: &Path,
    session_id: &str,
    files: &mut Vec<SourceFile>,
) -> Result<(), ParseIssue> {
    let mut entries = fs::read_dir(current)
        .map_err(|error| parse_issue("read_failed", error.to_string(), current))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| parse_issue("read_failed", error.to_string(), current))?;
    entries.sort_by_key(|entry| entry.path());
    for entry in entries {
        let path = entry.path();
        let metadata = fs::symlink_metadata(&path)
            .map_err(|error| parse_issue("read_failed", error.to_string(), &path))?;
        if metadata.file_type().is_symlink() {
            return Err(parse_issue(
                "unsupported_symlink",
                "symbolic links are not supported in legacy outputs",
                &path,
            ));
        }
        if metadata.is_dir() {
            collect_output_files(root, &path, session_id, files)?;
        } else if metadata.is_file() {
            let relative = path
                .strip_prefix(root)
                .map_err(|_| {
                    parse_issue(
                        "invalid_path",
                        "output escaped its session directory",
                        &path,
                    )
                })?
                .to_path_buf();
            validate_relative_path(&relative, &path)?;
            files.push(SourceFile {
                source_path: path,
                backup_relative_path: PathBuf::from("outputs").join(&relative),
                target_relative_path: Some(
                    PathBuf::from("outputs")
                        .join("imported")
                        .join(session_id)
                        .join(&relative),
                ),
            });
        }
    }
    Ok(())
}

fn map_output_reference(
    reference: Option<&str>,
    files: &[SourceFile],
    session_id: &str,
    path: &Path,
) -> Result<Option<String>, ParseIssue> {
    let Some(reference) = reference else {
        return Ok(None);
    };
    let normalized = reference.replace('\\', "/");
    let (_, output_suffix) = normalized
        .rsplit_once("/outputs/")
        .or_else(|| {
            normalized
                .strip_prefix("outputs/")
                .map(|suffix| ("", suffix))
        })
        .ok_or_else(|| {
            parse_issue(
                "invalid_output_reference",
                format!("legacy output reference is not under outputs/: {reference}"),
                path,
            )
        })?;
    let suffix_path = path_from_forward_slashes(output_suffix);
    validate_relative_path(&suffix_path, path)?;
    let expected_backup = PathBuf::from("outputs").join(&suffix_path);
    if !files
        .iter()
        .any(|file| file.backup_relative_path == expected_backup)
    {
        return Err(parse_issue(
            "missing_output_reference",
            format!("referenced legacy output does not exist: {reference}"),
            path,
        ));
    }
    Ok(Some(
        PathBuf::from("outputs")
            .join("imported")
            .join(session_id)
            .join(suffix_path)
            .to_string_lossy()
            .replace('\\', "/"),
    ))
}

fn apply_target_statuses(
    target_vault: &Path,
    plans: &mut [LegacySessionPlan],
    issues: &mut Vec<LegacyImportIssue>,
) -> Result<(), LegacyImportError> {
    let existing_nodes = scan_target_node_ids(target_vault)?;
    for plan in plans {
        let marker_path = target_vault
            .join(".learnbranch-imports")
            .join(format!("{}.json", plan.session.id));
        let session_path = target_vault.join(format!("session-{}.md", plan.session.id));
        let node_paths = plan
            .nodes
            .iter()
            .map(|node| target_vault.join(VaultManager::default_node_file_name(&node.id)))
            .collect::<Vec<_>>();

        if marker_path.is_file() {
            let marker = fs::read_to_string(&marker_path)
                .ok()
                .and_then(|content| serde_json::from_str::<ImportMarker>(&content).ok());
            match marker {
                Some(marker)
                    if marker.schema_version == IMPORT_MARKER_SCHEMA_VERSION
                        && marker.session_id == plan.session.id
                        && marker.source_fingerprint == plan.fingerprint
                        && session_path.is_file()
                        && node_paths.iter().all(|path| path.is_file())
                        && plan
                            .source_files
                            .iter()
                            .filter_map(|file| file.target_relative_path.as_ref())
                            .all(|path| target_vault.join(path).is_file()) =>
                {
                    plan.status = LegacySessionImportStatus::AlreadyImported;
                }
                Some(marker) if marker.source_fingerprint != plan.fingerprint => {
                    issues.push(error_issue(
                        "source_changed_after_import",
                        format!(
                            "session {} was imported before, but its source fingerprint changed",
                            plan.session.id
                        ),
                        Some(plan.source_relative_folder.clone()),
                    ));
                }
                _ => issues.push(error_issue(
                    "partial_previous_import",
                    format!(
                        "session {} has an incomplete or invalid import marker",
                        plan.session.id
                    ),
                    Some(plan.source_relative_folder.clone()),
                )),
            }
            continue;
        }

        let conflicting_node = plan
            .nodes
            .iter()
            .find(|node| existing_nodes.contains_key(node.id.as_str()));
        let output_directory = target_vault
            .join("outputs")
            .join("imported")
            .join(&plan.session.id);
        if session_path.exists() || conflicting_node.is_some() || output_directory.exists() {
            let detail = conflicting_node
                .map(|node| format!("node {} already exists", node.id))
                .unwrap_or_else(|| "a target session or output path already exists".to_string());
            issues.push(error_issue(
                "target_conflict",
                format!("cannot import session {}: {detail}", plan.session.id),
                Some(plan.source_relative_folder.clone()),
            ));
        }
    }
    Ok(())
}

fn scan_target_node_ids(
    target_vault: &Path,
) -> Result<HashMap<String, PathBuf>, LegacyImportError> {
    let mut nodes = HashMap::new();
    for entry in fs::read_dir(target_vault)? {
        let path = entry?.path();
        if !path.is_file()
            || path.extension().and_then(|extension| extension.to_str()) != Some("md")
            || path
                .file_name()
                .is_some_and(|name| name.to_string_lossy().starts_with("session-"))
        {
            continue;
        }
        if let Ok(node) = parse_node_file(&path) {
            nodes.entry(node.id).or_insert(path);
        }
    }
    Ok(nodes)
}

fn find_batch_duplicates(plans: &[LegacySessionPlan], issues: &mut Vec<LegacyImportIssue>) {
    let mut session_ids = HashSet::new();
    let mut node_ids = HashSet::new();
    for plan in plans {
        if !session_ids.insert(plan.session.id.as_str()) {
            issues.push(error_issue(
                "duplicate_session_id",
                format!("duplicate session ID {}", plan.session.id),
                Some(plan.source_relative_folder.clone()),
            ));
        }
        for node in &plan.nodes {
            if !node_ids.insert(node.id.as_str()) {
                issues.push(error_issue(
                    "duplicate_node_id",
                    format!("duplicate node ID {} across the import batch", node.id),
                    Some(plan.source_relative_folder.clone()),
                ));
            }
        }
    }
}

fn create_source_backup(
    target_vault: &Path,
    source_root: &str,
    plans: &[LegacySessionPlan],
    imported_at: DateTime<Utc>,
) -> Result<(PathBuf, String), LegacyImportError> {
    let backup_parent = target_vault.join(".learnbranch-import-backups");
    fs::create_dir_all(&backup_parent)?;
    let stem = format!(
        "{}-{}",
        imported_at.format("%Y%m%d-%H%M%S"),
        uuid::Uuid::new_v4()
    );
    let backup_directory = backup_parent.join(stem);
    fs::create_dir(&backup_directory)?;

    let backup_result = (|| {
        for plan in plans {
            for source in &plan.source_files {
                let destination = backup_directory
                    .join("legacy-source")
                    .join(&plan.session.id)
                    .join(&source.backup_relative_path);
                if let Some(parent) = destination.parent() {
                    fs::create_dir_all(parent)?;
                }
                fs::copy(&source.source_path, destination)?;
            }
            let backup_files = plan
                .source_files
                .iter()
                .map(|source| SourceFile {
                    source_path: backup_directory
                        .join("legacy-source")
                        .join(&plan.session.id)
                        .join(&source.backup_relative_path),
                    backup_relative_path: source.backup_relative_path.clone(),
                    target_relative_path: source.target_relative_path.clone(),
                })
                .collect::<Vec<_>>();
            if fingerprint_source_files(&backup_files)? != plan.fingerprint {
                return Err(LegacyImportError::StalePreview(format!(
                    "backup verification failed for session {}",
                    plan.session.id
                )));
            }
        }
        let manifest = BackupManifest {
            schema_version: IMPORT_MARKER_SCHEMA_VERSION,
            created_at: imported_at.to_rfc3339(),
            source_root: source_root.to_string(),
            sessions: plans
                .iter()
                .map(|plan| BackupManifestSession {
                    session_id: plan.session.id.clone(),
                    source_folder: plan.source_folder.to_string_lossy().to_string(),
                    source_fingerprint: plan.fingerprint.clone(),
                    file_count: plan.source_files.len(),
                })
                .collect(),
        };
        let manifest_json = format!(
            "{}\n",
            serde_json::to_string_pretty(&manifest)
                .map_err(|error| LegacyImportError::Serialization(error.to_string()))?
        );
        fs::write(backup_directory.join("manifest.json"), manifest_json)?;
        Ok::<(), LegacyImportError>(())
    })();
    if let Err(error) = backup_result {
        let _ = fs::remove_dir_all(&backup_directory);
        return Err(error);
    }
    let relative = backup_directory
        .strip_prefix(target_vault)
        .map_err(|_| LegacyImportError::InvalidPath("backup escaped the target Vault".to_string()))?
        .to_string_lossy()
        .replace('\\', "/");
    Ok((backup_directory, relative))
}

#[allow(clippy::too_many_arguments)]
fn write_import_batch(
    target_vault: &Path,
    backup_directory: &Path,
    backup_relative_path: &str,
    plans: &[LegacySessionPlan],
    imported_at: DateTime<Utc>,
    fail_after_writes: Option<usize>,
    created_files: &mut Vec<PathBuf>,
    created_directories: &mut Vec<PathBuf>,
) -> Result<(), LegacyImportError> {
    let mut write_count = 0_usize;
    let marker_directory = target_vault.join(".learnbranch-imports");
    ensure_directory(&marker_directory, created_directories)?;

    for plan in plans {
        for source in plan
            .source_files
            .iter()
            .filter(|source| source.target_relative_path.is_some())
        {
            let target_relative = source.target_relative_path.as_ref().unwrap();
            let target = target_vault.join(target_relative);
            if let Some(parent) = target.parent() {
                ensure_directory_tree(target_vault, parent, created_directories)?;
            }
            let backup_source = backup_directory
                .join("legacy-source")
                .join(&plan.session.id)
                .join(&source.backup_relative_path);
            copy_create_new(&backup_source, &target)?;
            created_files.push(target);
            note_write(&mut write_count, fail_after_writes)?;
        }

        for node in &plan.nodes {
            let path = target_vault.join(VaultManager::default_node_file_name(&node.id));
            let content = render_node_markdown(node)
                .map_err(|error| LegacyImportError::Serialization(error.to_string()))?;
            write_create_new(&path, content.as_bytes())?;
            created_files.push(path);
            note_write(&mut write_count, fail_after_writes)?;
        }

        let session_path = target_vault.join(format!("session-{}.md", plan.session.id));
        let session_content = render_session_markdown(&plan.session, &plan.session_body)
            .map_err(|error| LegacyImportError::Serialization(error.to_string()))?;
        write_create_new(&session_path, session_content.as_bytes())?;
        created_files.push(session_path);
        note_write(&mut write_count, fail_after_writes)?;

        let marker_path = marker_directory.join(format!("{}.json", plan.session.id));
        let marker = ImportMarker {
            schema_version: IMPORT_MARKER_SCHEMA_VERSION,
            session_id: plan.session.id.clone(),
            source_fingerprint: plan.fingerprint.clone(),
            imported_at: imported_at.to_rfc3339(),
            backup_path: backup_relative_path.to_string(),
        };
        let marker_content = format!(
            "{}\n",
            serde_json::to_string_pretty(&marker)
                .map_err(|error| LegacyImportError::Serialization(error.to_string()))?
        );
        write_create_new(&marker_path, marker_content.as_bytes())?;
        created_files.push(marker_path);
        note_write(&mut write_count, fail_after_writes)?;
    }
    Ok(())
}

fn ensure_directory_tree(
    root: &Path,
    target: &Path,
    created: &mut Vec<PathBuf>,
) -> Result<(), LegacyImportError> {
    let relative = target.strip_prefix(root).map_err(|_| {
        LegacyImportError::InvalidPath("target directory escaped the Vault".to_string())
    })?;
    let mut current = root.to_path_buf();
    for component in relative.components() {
        if let Component::Normal(part) = component {
            current.push(part);
            ensure_directory(&current, created)?;
        } else {
            return Err(LegacyImportError::InvalidPath(
                "target directory contains unsafe components".to_string(),
            ));
        }
    }
    Ok(())
}

fn ensure_directory(path: &Path, created: &mut Vec<PathBuf>) -> Result<(), LegacyImportError> {
    if path.is_dir() {
        return Ok(());
    }
    if path.exists() {
        return Err(LegacyImportError::InvalidPath(format!(
            "{} blocks a required directory",
            path.display()
        )));
    }
    fs::create_dir(path)?;
    created.push(path.to_path_buf());
    Ok(())
}

fn write_create_new(path: &Path, content: &[u8]) -> Result<(), LegacyImportError> {
    let mut file = OpenOptions::new().write(true).create_new(true).open(path)?;
    let result = file.write_all(content).and_then(|_| file.sync_all());
    drop(file);
    if let Err(error) = result {
        let _ = fs::remove_file(path);
        return Err(LegacyImportError::Io(error));
    }
    Ok(())
}

fn copy_create_new(source: &Path, target: &Path) -> Result<(), LegacyImportError> {
    let mut input = fs::File::open(source)?;
    let mut output = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(target)?;
    let result = std::io::copy(&mut input, &mut output).and_then(|_| output.sync_all());
    drop(output);
    if let Err(error) = result {
        let _ = fs::remove_file(target);
        return Err(LegacyImportError::Io(error));
    }
    Ok(())
}

fn note_write(count: &mut usize, fail_after: Option<usize>) -> Result<(), LegacyImportError> {
    *count += 1;
    if fail_after == Some(*count) {
        return Err(LegacyImportError::Io(std::io::Error::other(
            "injected import failure",
        )));
    }
    Ok(())
}

fn rollback_created_paths(files: &[PathBuf], directories: &[PathBuf]) {
    for path in files.iter().rev() {
        let _ = fs::remove_file(path);
    }
    for path in directories.iter().rev() {
        let _ = fs::remove_dir(path);
    }
}

fn fingerprint_source_files(files: &[SourceFile]) -> Result<String, std::io::Error> {
    let mut sorted = files.iter().collect::<Vec<_>>();
    sorted.sort_by(|left, right| left.backup_relative_path.cmp(&right.backup_relative_path));
    let mut hash = 0xcbf29ce484222325_u64;
    for file in sorted {
        feed_hash(
            &mut hash,
            file.backup_relative_path.to_string_lossy().as_bytes(),
        );
        let mut input = fs::File::open(&file.source_path)?;
        let mut buffer = [0_u8; 8192];
        loop {
            let read = input.read(&mut buffer)?;
            if read == 0 {
                break;
            }
            feed_hash(&mut hash, &buffer[..read]);
        }
    }
    Ok(format!("fnv1a64-{hash:016x}"))
}

fn batch_fingerprint(plans: &[LegacySessionPlan]) -> String {
    let mut hash = 0xcbf29ce484222325_u64;
    for plan in plans {
        feed_hash(&mut hash, plan.session.id.as_bytes());
        feed_hash(&mut hash, plan.fingerprint.as_bytes());
    }
    format!("fnv1a64-{hash:016x}")
}

fn feed_hash(hash: &mut u64, bytes: &[u8]) {
    for byte in bytes {
        *hash ^= u64::from(*byte);
        *hash = hash.wrapping_mul(0x100000001b3);
    }
}

fn parse_markdown<T: for<'de> Deserialize<'de>>(path: &Path) -> Result<(T, String), ParseIssue> {
    let content = fs::read_to_string(path)
        .map_err(|error| parse_issue("read_failed", error.to_string(), path))?;
    let parsed: gray_matter::ParsedEntity<serde_yaml::Value> = Matter::<YAML>::new()
        .parse(&content)
        .map_err(|error| parse_issue("invalid_frontmatter", error.to_string(), path))?;
    let data = parsed.data.ok_or_else(|| {
        parse_issue(
            "missing_frontmatter",
            "Markdown file has no YAML frontmatter",
            path,
        )
    })?;
    let frontmatter = serde_yaml::from_value(data)
        .map_err(|error| parse_issue("invalid_frontmatter", error.to_string(), path))?;
    Ok((frontmatter, parsed.content))
}

fn validate_id(id: &str, path: &Path) -> Result<(), ParseIssue> {
    VaultManager::validate_record_id(id)
        .map_err(|error| parse_issue("invalid_id", error.to_string(), path))
}

fn validate_timestamp(value: &str, path: &Path) -> Result<(), ParseIssue> {
    DateTime::parse_from_rfc3339(value)
        .map(|_| ())
        .map_err(|_| {
            parse_issue(
                "invalid_timestamp",
                format!("invalid RFC 3339 timestamp: {value}"),
                path,
            )
        })
}

fn reject_symlink(path: &Path) -> Result<(), ParseIssue> {
    let metadata = fs::symlink_metadata(path)
        .map_err(|error| parse_issue("read_failed", error.to_string(), path))?;
    if metadata.file_type().is_symlink() {
        Err(parse_issue(
            "unsupported_symlink",
            "symbolic links are not supported during legacy import",
            path,
        ))
    } else {
        Ok(())
    }
}

fn validate_relative_path(relative: &Path, source: &Path) -> Result<(), ParseIssue> {
    if relative.as_os_str().is_empty()
        || relative
            .components()
            .any(|component| !matches!(component, Component::Normal(_)))
    {
        Err(parse_issue(
            "invalid_path",
            "path contains unsafe components",
            source,
        ))
    } else {
        Ok(())
    }
}

fn path_from_forward_slashes(value: &str) -> PathBuf {
    value.split('/').collect()
}

fn merge_user_notes(answer: &str, notes: &str) -> String {
    if notes.trim().is_empty() {
        answer.to_string()
    } else if answer.trim().is_empty() {
        format!("## 我的补充\n\n{}", notes.trim())
    } else {
        format!("{}\n\n## 我的补充\n\n{}", answer.trim_end(), notes.trim())
    }
}

fn non_blank(value: String) -> Option<String> {
    if value.trim().is_empty() {
        None
    } else {
        Some(value)
    }
}

fn parse_issue(code: &'static str, message: impl Into<String>, path: &Path) -> ParseIssue {
    ParseIssue {
        code,
        message: message.into(),
        path: path.to_path_buf(),
    }
}

fn issue_to_preview(root: &Path, issue: ParseIssue) -> LegacyImportIssue {
    error_issue(
        issue.code,
        issue.message,
        Some(safe_relative_display(root, &issue.path)),
    )
}

fn error_issue(
    code: impl Into<String>,
    message: impl Into<String>,
    relative_path: Option<String>,
) -> LegacyImportIssue {
    LegacyImportIssue {
        severity: "error".to_string(),
        code: code.into(),
        message: message.into(),
        relative_path,
    }
}

fn safe_relative_display(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('\\', "/")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::markdown::{parse_node_file, parse_session_file};
    use tempfile::tempdir;

    const SESSION: &str = include_str!("../../tests/fixtures/legacy-plugin/p4-smoke/session.md");
    const ROOT: &str = include_str!("../../tests/fixtures/legacy-plugin/p4-smoke/nodes/01-root.md");
    const CHILD: &str =
        include_str!("../../tests/fixtures/legacy-plugin/p4-smoke/nodes/02-child.md");
    const SUMMARY: &str = include_str!(
        "../../tests/fixtures/legacy-plugin/p4-smoke/outputs/learning-summary-20260818-100000.md"
    );

    fn legacy_fixture(root: &Path) -> PathBuf {
        let session = root
            .join("AI Learning")
            .join("Sessions")
            .join("2026-08-18-m2-import");
        fs::create_dir_all(session.join("nodes")).unwrap();
        fs::create_dir_all(session.join("outputs")).unwrap();
        fs::write(session.join("session.md"), SESSION).unwrap();
        fs::write(session.join("nodes/01-root.md"), ROOT).unwrap();
        fs::write(session.join("nodes/02-child.md"), CHILD).unwrap();
        fs::write(
            session.join("outputs/learning-summary-20260818-100000.md"),
            SUMMARY,
        )
        .unwrap();
        root.to_path_buf()
    }

    #[test]
    fn previews_imports_and_skips_an_identical_second_import() {
        let source = tempdir().unwrap();
        let target = tempdir().unwrap();
        legacy_fixture(source.path());
        let source_before = fs::read(
            source
                .path()
                .join("AI Learning/Sessions/2026-08-18-m2-import/session.md"),
        )
        .unwrap();

        let preview = scan_legacy_import(source.path(), target.path()).unwrap();
        assert!(preview.can_import);
        assert_eq!(preview.ready_session_count, 1);
        assert_eq!(preview.total_nodes, 2);

        let imported = import_legacy_sessions(
            source.path(),
            target.path(),
            &preview.fingerprint,
            Utc::now(),
        )
        .unwrap();
        assert_eq!(imported.imported_session_ids, vec!["m2-session"]);
        assert_eq!(imported.imported_node_count, 2);
        assert!(target.path().join("session-m2-session.md").is_file());
        assert!(target.path().join("node-m2-root.md").is_file());
        assert!(target.path().join("node-m2-child.md").is_file());
        assert!(target
            .path()
            .join(imported.backup_path.as_deref().unwrap())
            .join("manifest.json")
            .is_file());
        let stored_session =
            parse_session_file(&target.path().join("session-m2-session.md")).unwrap();
        assert_eq!(stored_session.root_node_id, "m2-root");
        assert_eq!(
            stored_session.summary_path.as_deref(),
            Some("outputs/imported/m2-session/learning-summary-20260818-100000.md")
        );
        let stored_child = parse_node_file(&target.path().join("node-m2-child.md")).unwrap();
        assert!(stored_child.answer_markdown.contains("## 我的补充"));
        assert_eq!(
            fs::read(
                source
                    .path()
                    .join("AI Learning/Sessions/2026-08-18-m2-import/session.md")
            )
            .unwrap(),
            source_before
        );

        let second_preview = scan_legacy_import(source.path(), target.path()).unwrap();
        assert!(second_preview.can_import);
        assert_eq!(second_preview.already_imported_count, 1);
        let second = import_legacy_sessions(
            source.path(),
            target.path(),
            &second_preview.fingerprint,
            Utc::now(),
        )
        .unwrap();
        assert!(second.imported_session_ids.is_empty());
        assert_eq!(second.skipped_session_ids, vec!["m2-session"]);
        assert!(second.backup_path.is_none());
    }

    #[test]
    fn unknown_schema_duplicate_ids_and_damaged_tree_block_all_writes() {
        for replacement in [
            ("schema_version: 1", "schema_version: 2"),
            ("node_id: \"m2-child\"", "node_id: \"m2-root\""),
            ("parent_id: \"m2-root\"", "parent_id: \"missing\""),
        ] {
            let source = tempdir().unwrap();
            let target = tempdir().unwrap();
            legacy_fixture(source.path());
            let file = if replacement.0.starts_with("schema") {
                source
                    .path()
                    .join("AI Learning/Sessions/2026-08-18-m2-import/session.md")
            } else {
                source
                    .path()
                    .join("AI Learning/Sessions/2026-08-18-m2-import/nodes/02-child.md")
            };
            let changed = fs::read_to_string(&file)
                .unwrap()
                .replace(replacement.0, replacement.1);
            fs::write(file, changed).unwrap();

            let preview = scan_legacy_import(source.path(), target.path()).unwrap();
            assert!(!preview.can_import);
            assert!(!preview.issues.is_empty());
            assert!(fs::read_dir(target.path()).unwrap().next().is_none());
        }
    }

    #[test]
    fn injected_mid_batch_failure_rolls_back_target_but_keeps_backup() {
        let source = tempdir().unwrap();
        let target = tempdir().unwrap();
        legacy_fixture(source.path());
        let preview = scan_legacy_import(source.path(), target.path()).unwrap();

        let result = import_legacy_sessions_internal(
            source.path(),
            target.path(),
            &preview.fingerprint,
            Utc::now(),
            Some(2),
        );
        assert!(result.is_err());
        assert!(!target.path().join("session-m2-session.md").exists());
        assert!(!target.path().join("node-m2-root.md").exists());
        assert!(!target.path().join("node-m2-child.md").exists());
        assert!(target.path().join(".learnbranch-import-backups").is_dir());
    }
}
