use crate::models::{LearningNode, LearningSession};
use std::fs;
use std::io;
use std::path::Path;

/// Write a LearningNode to a Markdown file with YAML frontmatter
#[allow(dead_code)] // Will be used in P1-04 and later
pub fn write_node_to_file<P: AsRef<Path>>(node: &LearningNode, path: P) -> io::Result<()> {
    let content = render_node_markdown(node)?;

    // Ensure parent directory exists
    if let Some(parent) = path.as_ref().parent() {
        fs::create_dir_all(parent)?;
    }

    fs::write(path, content)
}

/// Render a LearningNode without writing it. Importers use this to combine
/// `create_new` semantics with the canonical Markdown representation.
pub fn render_node_markdown(node: &LearningNode) -> io::Result<String> {
    let yaml =
        serde_yaml::to_string(node).map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    Ok(format!("---\n{}---\n\n{}", yaml, node.answer_markdown))
}

/// Write a LearningSession to a Markdown file with YAML frontmatter
#[allow(dead_code)] // Will be used in P1-04 and later
pub fn write_session_to_file<P: AsRef<Path>>(
    session: &LearningSession,
    path: P,
    body: &str,
) -> io::Result<()> {
    let content = render_session_markdown(session, body)?;

    // Ensure parent directory exists
    if let Some(parent) = path.as_ref().parent() {
        fs::create_dir_all(parent)?;
    }

    fs::write(path, content)
}

/// Render a LearningSession without writing it.
pub fn render_session_markdown(session: &LearningSession, body: &str) -> io::Result<String> {
    let yaml = serde_yaml::to_string(session)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    Ok(format!("---\n{}---\n\n{}", yaml, body))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{GenerationStatus, LearningStatus, QuestionType, TokenUsage};
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn test_write_node_to_file() {
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test-node.md");

        let node = LearningNode {
            schema_version: 1,
            id: "test-001".to_string(),
            session_id: "session-001".to_string(),
            parent_id: None,
            question: "What is testing?".to_string(),
            question_description: None,
            answer_markdown: "Testing is important.\n\n## Why?\n- Ensures quality".to_string(),
            note_file_name: None,
            question_type: QuestionType::Root,
            learning_status: LearningStatus::Understood,
            generation_status: GenerationStatus::Ready,
            source_note_path: None,
            source_excerpt: None,
            created_at: "2024-01-01T00:00:00Z".to_string(),
            updated_at: "2024-01-01T00:00:00Z".to_string(),
            model: "claude-opus-5".to_string(),
            thinking_enabled: false,
            request_id: None,
            last_error: None,
            attempt_count: 1,
            usage: Some(TokenUsage {
                prompt_tokens: 100,
                completion_tokens: 200,
                cache_hit_tokens: Some(50),
                cache_miss_tokens: Some(25),
                reasoning_tokens: Some(10),
            }),
        };

        write_node_to_file(&node, &file_path).unwrap();

        let content = fs::read_to_string(&file_path).unwrap();
        assert!(content.starts_with("---\n"));
        assert!(content.contains("id: test-001"));
        assert!(content.contains("question: What is testing?"));
        assert!(content.contains("---\n\nTesting is important."));
    }

    #[test]
    fn test_write_session_to_file() {
        let dir = tempdir().unwrap();
        let file_path = dir.path().join("test-session.md");

        let session = LearningSession::new(
            "session-001".to_string(),
            "Test Session".to_string(),
            "node-001".to_string(),
        );

        let body = "# Test Session\n\nThis is a test session.";
        write_session_to_file(&session, &file_path, body).unwrap();

        let content = fs::read_to_string(&file_path).unwrap();
        assert!(content.starts_with("---\n"));
        assert!(content.contains("id: session-001"));
        assert!(content.contains("title: Test Session"));
        assert!(content.contains("---\n\n# Test Session"));
    }

    #[test]
    fn test_write_creates_parent_directory() {
        let dir = tempdir().unwrap();
        let nested_path = dir.path().join("nested").join("deep").join("test.md");

        let session = LearningSession::new(
            "session-001".to_string(),
            "Test".to_string(),
            "node-001".to_string(),
        );

        write_session_to_file(&session, &nested_path, "content").unwrap();
        assert!(nested_path.exists());
    }
}
