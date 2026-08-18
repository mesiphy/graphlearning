use learn_branch_lib::markdown::{write_node_to_file, write_session_to_file};
use learn_branch_lib::models::{
    GenerationStatus, LearningNode, LearningSession, LearningStatus, QuestionType, SessionStatus,
};
use learn_branch_lib::vault::VaultManager;
use tempfile::tempdir;

#[test]
fn test_full_vault_workflow() {
    let dir = tempdir().unwrap();
    let vault_path = dir.path().to_path_buf();

    // Create a VaultManager
    let mut manager = VaultManager::new().unwrap();
    manager.set_vault_path(vault_path.clone()).unwrap();

    // Create a test session
    let session = LearningSession {
        schema_version: 1,
        id: "integration-session-001".to_string(),
        title: "Integration Test Session".to_string(),
        root_node_id: "integration-root-001".to_string(),
        created_at: "2024-01-01T00:00:00Z".to_string(),
        updated_at: "2024-01-01T00:00:00Z".to_string(),
        status: SessionStatus::Active,
        source_note_path: None,
        summary_path: None,
        latest_canvas_path: None,
    };

    let session_file = vault_path.join("session-integration-session-001.md");
    write_session_to_file(&session, &session_file, "# Integration Test Session").unwrap();

    // Create test nodes
    let root_node = LearningNode {
        schema_version: 1,
        id: "integration-root-001".to_string(),
        session_id: "integration-session-001".to_string(),
        parent_id: None,
        question: "What is the root question?".to_string(),
        question_description: None,
        answer_markdown: "This is the root answer.".to_string(),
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
        attempt_count: 0,
        usage: None,
    };

    let child_node = LearningNode {
        schema_version: 1,
        id: "integration-child-001".to_string(),
        session_id: "integration-session-001".to_string(),
        parent_id: Some("integration-root-001".to_string()),
        question: "What is a child question?".to_string(),
        question_description: None,
        answer_markdown: "This is a child answer.".to_string(),
        note_file_name: None,
        question_type: QuestionType::Deepening,
        learning_status: LearningStatus::Uncertain,
        generation_status: GenerationStatus::Ready,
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

    let root_file = vault_path.join("node-integration-root-001.md");
    write_node_to_file(&root_node, &root_file).unwrap();

    let child_file = vault_path.join("node-integration-child-001.md");
    write_node_to_file(&child_node, &child_file).unwrap();

    // Test scanning sessions
    let session_ids = manager.scan_sessions().unwrap();
    assert_eq!(session_ids.len(), 1);
    assert!(session_ids.contains(&"integration-session-001".to_string()));

    // Test loading session
    let loaded_session = manager.load_session("integration-session-001").unwrap();
    assert_eq!(loaded_session.id, session.id);
    assert_eq!(loaded_session.title, session.title);

    // Test loading nodes
    let nodes = manager.load_nodes("integration-session-001").unwrap();
    assert_eq!(nodes.len(), 2);
    assert!(nodes.contains_key("integration-root-001"));
    assert!(nodes.contains_key("integration-child-001"));

    // Test loading single node
    let loaded_node = manager.load_node("integration-root-001").unwrap();
    assert_eq!(loaded_node.id, root_node.id);
    assert_eq!(loaded_node.question, root_node.question);

    // Verify parent-child relationship
    let loaded_child = manager.load_node("integration-child-001").unwrap();
    assert_eq!(
        loaded_child.parent_id,
        Some("integration-root-001".to_string())
    );
}

#[test]
fn test_multiple_sessions() {
    let dir = tempdir().unwrap();
    let vault_path = dir.path().to_path_buf();

    let mut manager = VaultManager::new().unwrap();
    manager.set_vault_path(vault_path.clone()).unwrap();

    // Create multiple sessions
    for i in 1..=3 {
        let session = LearningSession {
            schema_version: 1,
            id: format!("session-{:03}", i),
            title: format!("Test Session {}", i),
            root_node_id: format!("root-{:03}", i),
            created_at: "2024-01-01T00:00:00Z".to_string(),
            updated_at: "2024-01-01T00:00:00Z".to_string(),
            status: SessionStatus::Active,
            source_note_path: None,
            summary_path: None,
            latest_canvas_path: None,
        };

        let session_file = vault_path.join(format!("session-session-{:03}.md", i));
        write_session_to_file(&session, &session_file, &format!("# Test Session {}", i)).unwrap();
    }

    // Scan and verify all sessions
    let session_ids = manager.scan_sessions().unwrap();
    assert_eq!(session_ids.len(), 3, "Should find 3 sessions");

    for i in 1..=3 {
        let expected = format!("{:03}", i);
        assert!(
            session_ids.contains(&expected),
            "Should contain session ID '{}', but found: {:?}",
            expected,
            session_ids
        );
    }
}

#[test]
fn test_node_filtering_by_session() {
    let dir = tempdir().unwrap();
    let vault_path = dir.path().to_path_buf();

    let mut manager = VaultManager::new().unwrap();
    manager.set_vault_path(vault_path.clone()).unwrap();

    // Create nodes for different sessions
    for session_num in 1..=2 {
        for node_num in 1..=3 {
            let node = LearningNode {
                schema_version: 1,
                id: format!("node-s{}-n{}", session_num, node_num),
                session_id: format!("session-{}", session_num),
                parent_id: None,
                question: format!("Question {} in session {}", node_num, session_num),
                question_description: None,
                answer_markdown: "Answer".to_string(),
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

            let node_file = vault_path.join(format!("node-node-s{}-n{}.md", session_num, node_num));
            write_node_to_file(&node, &node_file).unwrap();
        }
    }

    // Load nodes for session 1 only
    let session1_nodes = manager.load_nodes("session-1").unwrap();
    assert_eq!(session1_nodes.len(), 3);
    for node in session1_nodes.values() {
        assert_eq!(node.session_id, "session-1");
    }

    // Load nodes for session 2 only
    let session2_nodes = manager.load_nodes("session-2").unwrap();
    assert_eq!(session2_nodes.len(), 3);
    for node in session2_nodes.values() {
        assert_eq!(node.session_id, "session-2");
    }
}
