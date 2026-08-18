use learn_branch_lib::markdown::{parse_node_file, parse_session_file};
use learn_branch_lib::markdown::{write_node_to_file, write_session_to_file};
use learn_branch_lib::models::{
    GenerationStatus, LearningNode, LearningSession, LearningStatus, QuestionType, TokenUsage,
};
use tempfile::tempdir;

#[test]
fn test_node_roundtrip() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("node-roundtrip.md");

    // Create original node
    let original = LearningNode {
        schema_version: 1,
        id: "test-roundtrip-001".to_string(),
        session_id: "session-roundtrip-001".to_string(),
        parent_id: Some("parent-001".to_string()),
        question: "What is a roundtrip test?".to_string(),
        question_description: Some("Explain every serialization step".to_string()),
        answer_markdown: "A roundtrip test ensures data integrity.\n\n## Benefits\n- Verifies serialization\n- Catches data loss".to_string(),
        note_file_name: Some("Roundtrip test.md".to_string()),
        question_type: QuestionType::Clarification,
        learning_status: LearningStatus::Uncertain,
        generation_status: GenerationStatus::Ready,
        source_note_path: Some("/path/to/note.md".to_string()),
        source_excerpt: Some("excerpt text".to_string()),
        created_at: "2024-01-15T10:30:00Z".to_string(),
        updated_at: "2024-01-15T11:45:00Z".to_string(),
        model: "claude-opus-5".to_string(),
        thinking_enabled: true,
        request_id: Some("req-12345".to_string()),
        last_error: Some("timeout error".to_string()),
        attempt_count: 3,
        usage: Some(TokenUsage {
            prompt_tokens: 500,
            completion_tokens: 1000,
            cache_hit_tokens: Some(200),
            cache_miss_tokens: Some(100),
            reasoning_tokens: Some(50),
        }),
    };

    // Write to file
    write_node_to_file(&original, &file_path).unwrap();

    // Read back
    let parsed = parse_node_file(&file_path).unwrap();

    // Verify all fields match
    assert_eq!(parsed.schema_version, original.schema_version);
    assert_eq!(parsed.id, original.id);
    assert_eq!(parsed.session_id, original.session_id);
    assert_eq!(parsed.parent_id, original.parent_id);
    assert_eq!(parsed.question, original.question);
    assert_eq!(parsed.question_description, original.question_description);
    assert_eq!(parsed.answer_markdown, original.answer_markdown);
    assert_eq!(parsed.note_file_name, original.note_file_name);
    assert_eq!(parsed.question_type, original.question_type);
    assert_eq!(parsed.learning_status, original.learning_status);
    assert_eq!(parsed.generation_status, original.generation_status);
    assert_eq!(parsed.source_note_path, original.source_note_path);
    assert_eq!(parsed.source_excerpt, original.source_excerpt);
    assert_eq!(parsed.created_at, original.created_at);
    assert_eq!(parsed.updated_at, original.updated_at);
    assert_eq!(parsed.model, original.model);
    assert_eq!(parsed.thinking_enabled, original.thinking_enabled);
    assert_eq!(parsed.request_id, original.request_id);
    assert_eq!(parsed.last_error, original.last_error);
    assert_eq!(parsed.attempt_count, original.attempt_count);
    assert_eq!(parsed.usage, original.usage);
}

#[test]
fn test_session_roundtrip() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("session-roundtrip.md");

    // Create original session
    let mut original = LearningSession::new(
        "session-rt-001".to_string(),
        "Roundtrip Test Session".to_string(),
        "root-node-001".to_string(),
    );
    original.source_note_path = Some("/path/to/source.md".to_string());
    original.summary_path = Some("/path/to/summary.md".to_string());

    let body = "# Roundtrip Test Session\n\nThis is the session content.";

    // Write to file
    write_session_to_file(&original, &file_path, body).unwrap();

    // Read back
    let parsed = parse_session_file(&file_path).unwrap();

    // Verify all fields match
    assert_eq!(parsed.schema_version, original.schema_version);
    assert_eq!(parsed.id, original.id);
    assert_eq!(parsed.title, original.title);
    assert_eq!(parsed.root_node_id, original.root_node_id);
    assert_eq!(parsed.source_note_path, original.source_note_path);
    assert_eq!(parsed.summary_path, original.summary_path);
    assert_eq!(parsed.latest_canvas_path, original.latest_canvas_path);
    assert_eq!(parsed.status, original.status);
    assert_eq!(parsed.created_at, original.created_at);
    assert_eq!(parsed.updated_at, original.updated_at);
}

#[test]
fn test_node_with_empty_answer() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("empty-answer.md");

    let original = LearningNode {
        schema_version: 1,
        id: "test-empty".to_string(),
        session_id: "session-001".to_string(),
        parent_id: None,
        question: "Unanswered question?".to_string(),
        question_description: None,
        answer_markdown: "".to_string(),
        note_file_name: None,
        question_type: QuestionType::Root,
        learning_status: LearningStatus::Todo,
        generation_status: GenerationStatus::Draft,
        source_note_path: None,
        source_excerpt: None,
        created_at: "2024-01-01T00:00:00Z".to_string(),
        updated_at: "2024-01-01T00:00:00Z".to_string(),
        model: "claude-opus-5".to_string(),
        thinking_enabled: false,
        request_id: None,
        last_error: None,
        attempt_count: 0,
        usage: None,
    };

    write_node_to_file(&original, &file_path).unwrap();
    let parsed = parse_node_file(&file_path).unwrap();

    assert_eq!(parsed.answer_markdown, "");
}
