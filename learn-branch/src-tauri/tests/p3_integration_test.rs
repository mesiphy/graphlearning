/// P3 Backend Integration Tests
///
/// Tests the complete flow from frontend → Tauri commands → file system
use learn_branch_lib::{
    markdown::{parse_node_file, parse_session_file, write_node_to_file, write_session_to_file},
    models::{GenerationStatus, LearningNode, LearningSession, LearningStatus, QuestionType},
};
use std::fs;
use std::path::Path;
use tempfile::TempDir;
use uuid::Uuid;

/// Helper: Create a test vault
fn create_test_vault() -> TempDir {
    TempDir::new().expect("Failed to create temp dir")
}

/// Helper: Create a test session
fn create_test_session(vault_path: &Path, title: &str, root_node_id: &str) -> LearningSession {
    let session = LearningSession::new(
        Uuid::new_v4().to_string(),
        title.to_string(),
        root_node_id.to_string(),
    );

    let session_path = vault_path.join(format!("session-{}.md", session.id));
    write_session_to_file(&session, &session_path, "Test session body")
        .expect("Failed to write session");

    session
}

/// Helper: Create a test node
fn create_test_node(
    session_id: &str,
    parent_id: Option<String>,
    question: &str,
    answer: &str,
) -> LearningNode {
    LearningNode {
        schema_version: 1,
        id: Uuid::new_v4().to_string(),
        session_id: session_id.to_string(),
        parent_id,
        question: question.to_string(),
        question_description: None,
        answer_markdown: answer.to_string(),
        note_file_name: None,
        question_type: QuestionType::Root,
        learning_status: LearningStatus::Exploring,
        generation_status: GenerationStatus::Ready,
        model: "deepseek-chat".to_string(),
        thinking_enabled: false,
        created_at: chrono::Utc::now().to_rfc3339(),
        updated_at: chrono::Utc::now().to_rfc3339(),
        usage: None,
        attempt_count: 1,
        last_error: None,
        request_id: None,
        source_note_path: None,
        source_excerpt: None,
    }
}

#[test]
fn test_happy_path_session_and_nodes() {
    let temp_dir = create_test_vault();
    let vault_path = temp_dir.path().to_path_buf();

    // 1. Create root node first (needed for session)
    let root = create_test_node(
        "temp-session-id",
        None,
        "What is Rust?",
        "Rust is a systems programming language.",
    );

    // 2. Create session with root node id
    let session = create_test_session(&vault_path, "Test Session", &root.id);
    assert!(vault_path
        .join(format!("session-{}.md", session.id))
        .exists());

    // 3. Update root node with correct session_id
    let mut root = root;
    root.session_id = session.id.clone();
    let root_path = vault_path.join(format!("node-{}.md", root.id));
    write_node_to_file(&root, &root_path).expect("Failed to write root node");
    assert!(root_path.exists());

    // 4. Create two branches from root
    let branch1 = create_test_node(
        &session.id,
        Some(root.id.clone()),
        "What is ownership?",
        "Ownership is a unique feature...",
    );
    let branch1_path = vault_path.join(format!("node-{}.md", branch1.id));
    write_node_to_file(&branch1, &branch1_path).expect("Failed to write branch1");

    let branch2 = create_test_node(
        &session.id,
        Some(root.id.clone()),
        "What is borrowing?",
        "Borrowing allows references...",
    );
    let branch2_path = vault_path.join(format!("node-{}.md", branch2.id));
    write_node_to_file(&branch2, &branch2_path).expect("Failed to write branch2");

    // 5. Create sub-branch from branch1
    let subbranch = create_test_node(
        &session.id,
        Some(branch1.id.clone()),
        "Give me an ownership example",
        "Here is an example...",
    );
    let subbranch_path = vault_path.join(format!("node-{}.md", subbranch.id));
    write_node_to_file(&subbranch, &subbranch_path).expect("Failed to write subbranch");

    // 6. Verify all files exist
    assert!(root_path.exists());
    assert!(branch1_path.exists());
    assert!(branch2_path.exists());
    assert!(subbranch_path.exists());

    // 7. Count files: 1 session + 4 nodes = 5 files
    let file_count = fs::read_dir(&vault_path)
        .expect("Failed to read vault")
        .filter(|entry| {
            entry
                .as_ref()
                .map(|e| e.path().extension().and_then(|s| s.to_str()) == Some("md"))
                .unwrap_or(false)
        })
        .count();
    assert_eq!(file_count, 5);
}

#[test]
fn test_node_parent_relationships() {
    let temp_dir = create_test_vault();
    let vault_path = temp_dir.path().to_path_buf();

    // Create A → B → D structure
    let node_a = create_test_node("temp-session", None, "What is A?", "Answer A");
    let session = create_test_session(&vault_path, "Relationship Test", &node_a.id);

    let mut node_a = node_a;
    node_a.session_id = session.id.clone();
    let node_a_path = vault_path.join(format!("node-{}.md", node_a.id));
    write_node_to_file(&node_a, &node_a_path).unwrap();

    let node_b = create_test_node(
        &session.id,
        Some(node_a.id.clone()),
        "What is B?",
        "Answer B",
    );
    let node_b_path = vault_path.join(format!("node-{}.md", node_b.id));
    write_node_to_file(&node_b, &node_b_path).unwrap();

    let node_d = create_test_node(
        &session.id,
        Some(node_b.id.clone()),
        "What is D?",
        "Answer D",
    );
    let node_d_path = vault_path.join(format!("node-{}.md", node_d.id));
    write_node_to_file(&node_d, &node_d_path).unwrap();

    // Create C as sibling of B
    let node_c = create_test_node(
        &session.id,
        Some(node_a.id.clone()),
        "What is C?",
        "Answer C",
    );
    let node_c_path = vault_path.join(format!("node-{}.md", node_c.id));
    write_node_to_file(&node_c, &node_c_path).unwrap();

    // Verify parent relationships
    let parsed_d = parse_node_file(&node_d_path).unwrap();
    assert_eq!(parsed_d.parent_id, Some(node_b.id.clone()));

    let parsed_b = parse_node_file(&node_b_path).unwrap();
    assert_eq!(parsed_b.parent_id, Some(node_a.id.clone()));

    let parsed_c = parse_node_file(&node_c_path).unwrap();
    assert_eq!(parsed_c.parent_id, Some(node_a.id.clone()));

    let parsed_a = parse_node_file(&node_a_path).unwrap();
    assert_eq!(parsed_a.parent_id, None);
}

#[test]
fn test_error_node_persistence() {
    let temp_dir = create_test_vault();
    let vault_path = temp_dir.path().to_path_buf();

    // Create a failed node
    let mut failed_node = create_test_node("temp-session", None, "Test question", "");
    let session = create_test_session(&vault_path, "Error Test", &failed_node.id);

    failed_node.session_id = session.id.clone();
    failed_node.generation_status = GenerationStatus::Failed;
    failed_node.last_error = Some("API call failed: Invalid API key".to_string());
    failed_node.attempt_count = 1;

    let failed_path = vault_path.join(format!("node-{}.md", failed_node.id));
    write_node_to_file(&failed_node, &failed_path).expect("Failed to write failed node");

    // Read back and verify
    let parsed = parse_node_file(&failed_path).expect("Failed to parse failed node");
    assert_eq!(parsed.generation_status, GenerationStatus::Failed);
    assert!(parsed.last_error.is_some());
    assert_eq!(
        parsed.last_error.as_ref().unwrap(),
        "API call failed: Invalid API key"
    );
    assert_eq!(parsed.attempt_count, 1);

    // Simulate retry: update to Ready
    let mut retried_node = parsed;
    retried_node.generation_status = GenerationStatus::Ready;
    retried_node.last_error = None;
    retried_node.answer_markdown = "Successful answer after retry".to_string();
    retried_node.attempt_count = 2;

    write_node_to_file(&retried_node, &failed_path).expect("Failed to write retried node");

    // Read back final state
    let final_parsed = parse_node_file(&failed_path).expect("Failed to parse retried node");
    assert_eq!(final_parsed.generation_status, GenerationStatus::Ready);
    assert!(final_parsed.last_error.is_none());
    assert_eq!(final_parsed.attempt_count, 2);
}

#[test]
fn test_node_status_update() {
    let temp_dir = create_test_vault();
    let vault_path = temp_dir.path().to_path_buf();

    // Create node with initial status
    let mut node = create_test_node("temp-session", None, "Test", "Answer");
    let session = create_test_session(&vault_path, "Status Update Test", &node.id);

    node.session_id = session.id.clone();
    node.learning_status = LearningStatus::Todo;
    node.question_type = QuestionType::Clarification;

    let node_path = vault_path.join(format!("node-{}.md", node.id));
    write_node_to_file(&node, &node_path).unwrap();

    // Update status
    let mut updated_node = parse_node_file(&node_path).unwrap();
    updated_node.learning_status = LearningStatus::Understood;
    updated_node.question_type = QuestionType::Deepening;
    updated_node.updated_at = chrono::Utc::now().to_rfc3339();

    write_node_to_file(&updated_node, &node_path).unwrap();

    // Verify persistence
    let final_node = parse_node_file(&node_path).unwrap();
    assert_eq!(final_node.learning_status, LearningStatus::Understood);
    assert_eq!(final_node.question_type, QuestionType::Deepening);
}

#[test]
fn test_session_persistence() {
    let temp_dir = create_test_vault();
    let vault_path = temp_dir.path().to_path_buf();

    // Create session
    let session = LearningSession::new(
        Uuid::new_v4().to_string(),
        "Persistence Test Session".to_string(),
        "node-root-123".to_string(),
    );

    let session_path = vault_path.join(format!("session-{}.md", session.id));
    write_session_to_file(&session, &session_path, "Session description here")
        .expect("Failed to write session");

    // Read back
    let parsed = parse_session_file(&session_path).expect("Failed to parse session");
    assert_eq!(parsed.id, session.id);
    assert_eq!(parsed.title, session.title);
    assert_eq!(parsed.root_node_id, session.root_node_id);
    assert_eq!(parsed.created_at, session.created_at);
}
