use crate::models::{LearningNode, LearningSession};
use gray_matter::engine::YAML;
use gray_matter::Matter;
use std::path::Path;

#[derive(Debug)]
pub enum MarkdownParseError {
    IoError(std::io::Error),
    YamlError(String),
    MissingFrontmatter,
    InvalidData(String),
}

impl std::fmt::Display for MarkdownParseError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::IoError(e) => write!(f, "IO error: {}", e),
            Self::YamlError(e) => write!(f, "YAML error: {}", e),
            Self::MissingFrontmatter => write!(f, "Missing YAML frontmatter"),
            Self::InvalidData(e) => write!(f, "Invalid data: {}", e),
        }
    }
}

impl std::error::Error for MarkdownParseError {}

impl From<std::io::Error> for MarkdownParseError {
    fn from(err: std::io::Error) -> Self {
        Self::IoError(err)
    }
}

/// Parse a learning node file from markdown with YAML frontmatter
#[allow(dead_code)] // Will be used in P1-04
pub fn parse_node_file(path: &Path) -> Result<LearningNode, MarkdownParseError> {
    let content = std::fs::read_to_string(path)?;
    parse_node_content(&content)
}

/// Parse a learning node from markdown content
pub fn parse_node_content(content: &str) -> Result<LearningNode, MarkdownParseError> {
    let matter = Matter::<YAML>::new();
    let result: gray_matter::ParsedEntity<serde_yaml::Value> = matter
        .parse(content)
        .map_err(|e| MarkdownParseError::YamlError(e.to_string()))?;

    if result.data.is_none() {
        return Err(MarkdownParseError::MissingFrontmatter);
    }

    // Parse frontmatter as LearningNode
    let frontmatter_value = result.data.ok_or(MarkdownParseError::MissingFrontmatter)?;
    let mut node: LearningNode = serde_yaml::from_value(frontmatter_value)
        .map_err(|e| MarkdownParseError::InvalidData(e.to_string()))?;

    // The markdown body content becomes the answer
    node.answer_markdown = result.content;

    Ok(node)
}

/// Parse a learning session file from markdown with YAML frontmatter
#[allow(dead_code)] // Will be used in P1-04
pub fn parse_session_file(path: &Path) -> Result<LearningSession, MarkdownParseError> {
    let content = std::fs::read_to_string(path)?;
    parse_session_content(&content)
}

/// Parse session frontmatter and retain its Markdown body for safe metadata
/// updates that must not overwrite user-authored notes.
pub fn parse_session_file_with_body(
    path: &Path,
) -> Result<(LearningSession, String), MarkdownParseError> {
    let content = std::fs::read_to_string(path)?;
    parse_session_content_with_body(&content)
}

/// Parse a learning session from markdown content
pub fn parse_session_content(content: &str) -> Result<LearningSession, MarkdownParseError> {
    parse_session_content_with_body(content).map(|(session, _)| session)
}

pub fn parse_session_content_with_body(
    content: &str,
) -> Result<(LearningSession, String), MarkdownParseError> {
    let matter = Matter::<YAML>::new();
    let result: gray_matter::ParsedEntity<serde_yaml::Value> = matter
        .parse(content)
        .map_err(|e| MarkdownParseError::YamlError(e.to_string()))?;

    if result.data.is_none() {
        return Err(MarkdownParseError::MissingFrontmatter);
    }

    // Parse frontmatter as LearningSession
    let frontmatter_value = result.data.ok_or(MarkdownParseError::MissingFrontmatter)?;
    let session: LearningSession = serde_yaml::from_value(frontmatter_value)
        .map_err(|e| MarkdownParseError::InvalidData(e.to_string()))?;

    Ok((session, result.content))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_node_with_frontmatter() {
        let markdown = r#"---
schemaVersion: 1
id: "node-123"
sessionId: "session-456"
parentId: null
question: "What is Rust?"
answerMarkdown: ""
questionType: "root"
learningStatus: "exploring"
generationStatus: "ready"
createdAt: "2026-08-13T10:00:00Z"
updatedAt: "2026-08-13T10:30:00Z"
model: "deepseek-v4-flash"
thinkingEnabled: false
attemptCount: 1
---

# Rust Programming Language

Rust is a systems programming language focused on safety, speed, and concurrency.

## Key Features
- Memory safety without garbage collection
- Zero-cost abstractions
- Ownership system
"#;

        let result = parse_node_content(markdown);
        assert!(result.is_ok());

        let node = result.unwrap();
        assert_eq!(node.id, "node-123");
        assert_eq!(node.session_id, "session-456");
        assert_eq!(node.parent_id, None);
        assert_eq!(node.question, "What is Rust?");
        assert!(node
            .answer_markdown
            .contains("Rust is a systems programming language"));
    }

    #[test]
    fn test_parse_node_missing_frontmatter() {
        let markdown = r#"
# Just Markdown

No frontmatter here.
"#;

        let result = parse_node_content(markdown);
        assert!(result.is_err());
        assert!(matches!(
            result.unwrap_err(),
            MarkdownParseError::MissingFrontmatter
        ));
    }

    #[test]
    fn test_parse_session_with_frontmatter() {
        let markdown = r#"---
schemaVersion: 1
id: "session-789"
title: "Learning Rust"
rootNodeId: "node-root"
createdAt: "2026-08-13T09:00:00Z"
updatedAt: "2026-08-13T12:00:00Z"
status: "active"
---

# Session Notes

This session explores Rust programming.
"#;

        let result = parse_session_content(markdown);
        assert!(result.is_ok());

        let session = result.unwrap();
        assert_eq!(session.id, "session-789");
        assert_eq!(session.title, "Learning Rust");
        assert_eq!(session.root_node_id, "node-root");
    }

    #[test]
    fn test_parse_session_with_optional_fields() {
        let markdown = r#"---
schemaVersion: 1
id: "session-999"
title: "Advanced Topics"
rootNodeId: "node-advanced"
createdAt: "2026-08-13T09:00:00Z"
updatedAt: "2026-08-13T12:00:00Z"
status: "organized"
summaryPath: "summaries/summary-999.md"
latestCanvasPath: "canvas/canvas-999.canvas"
---

# Advanced Session
"#;

        let result = parse_session_content(markdown);
        assert!(result.is_ok());

        let session = result.unwrap();
        assert_eq!(
            session.summary_path,
            Some("summaries/summary-999.md".to_string())
        );
        assert_eq!(
            session.latest_canvas_path,
            Some("canvas/canvas-999.canvas".to_string())
        );
    }

    #[test]
    fn test_parse_session_preserves_body() {
        let markdown = r#"---
schemaVersion: 1
id: "session-body"
title: "Body Test"
rootNodeId: "node-root"
createdAt: "2026-08-13T09:00:00Z"
updatedAt: "2026-08-13T12:00:00Z"
status: "active"
---

# Notes

Keep this text.
"#;

        let (_, body) = parse_session_content_with_body(markdown).unwrap();
        assert!(body.contains("Keep this text."));
    }
}
