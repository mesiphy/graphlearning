use learn_branch_lib::markdown::write_node_to_file;
use learn_branch_lib::models::{GenerationStatus, LearningNode, LearningStatus, QuestionType};
use learn_branch_lib::vault::{ConflictDetector, ConflictResolution, ConflictType};
use std::thread;
use std::time::Duration;
use tempfile::tempdir;

#[test]
fn test_detect_modification_conflict() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("conflict-test.md");

    // Create initial node
    let node = LearningNode {
        schema_version: 1,
        id: "conflict-node-001".to_string(),
        session_id: "session-001".to_string(),
        parent_id: None,
        question: "Initial question?".to_string(),
        question_description: None,
        answer_markdown: "Initial answer.".to_string(),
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

    write_node_to_file(&node, &file_path).unwrap();

    // Get initial version
    let metadata = std::fs::metadata(&file_path).unwrap();
    let initial_version = metadata
        .modified()
        .unwrap()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs();

    // Wait to ensure file system timestamp changes
    thread::sleep(Duration::from_secs(2));

    let mut modified_node = node.clone();
    modified_node.answer_markdown = "Modified answer.".to_string();
    write_node_to_file(&modified_node, &file_path).unwrap();

    // Get new version to verify it changed
    let new_metadata = std::fs::metadata(&file_path).unwrap();
    let new_version = new_metadata
        .modified()
        .unwrap()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs();

    // Debug: print versions
    println!(
        "Initial version: {}, New version: {}",
        initial_version, new_version
    );

    // Detect conflict
    let conflict = ConflictDetector::detect_modification(&file_path, initial_version).unwrap();

    assert!(conflict.is_some(), "Should detect modification conflict");
    let conflict = conflict.unwrap();
    assert_eq!(conflict.conflict_type, ConflictType::Modified);
    assert_eq!(conflict.expected_version, initial_version);
    assert_ne!(conflict.actual_version, initial_version);
}

#[test]
fn test_no_conflict_when_versions_match() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("no-conflict-test.md");

    // Create node
    let node = LearningNode {
        schema_version: 1,
        id: "no-conflict-node-001".to_string(),
        session_id: "session-001".to_string(),
        parent_id: None,
        question: "Question?".to_string(),
        question_description: None,
        answer_markdown: "Answer.".to_string(),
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

    write_node_to_file(&node, &file_path).unwrap();

    // Get current version
    let metadata = std::fs::metadata(&file_path).unwrap();
    let current_version = metadata
        .modified()
        .unwrap()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs();

    // Check with correct version - no conflict
    let conflict = ConflictDetector::detect_modification(&file_path, current_version).unwrap();
    assert!(
        conflict.is_none(),
        "Should not detect conflict when versions match"
    );
}

#[test]
fn test_detect_unexpected_file_creation() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("unexpected-file.md");

    // File doesn't exist initially
    assert!(!file_path.exists());

    // No conflict for non-existent file
    let conflict = ConflictDetector::detect_unexpected_creation(&file_path).unwrap();
    assert!(conflict.is_none());

    // Create file
    let node = LearningNode {
        schema_version: 1,
        id: "unexpected-node-001".to_string(),
        session_id: "session-001".to_string(),
        parent_id: None,
        question: "Question?".to_string(),
        question_description: None,
        answer_markdown: "Answer.".to_string(),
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

    write_node_to_file(&node, &file_path).unwrap();

    // Now detect unexpected creation
    let conflict = ConflictDetector::detect_unexpected_creation(&file_path).unwrap();
    assert!(conflict.is_some(), "Should detect unexpected file creation");

    let conflict = conflict.unwrap();
    assert_eq!(conflict.conflict_type, ConflictType::Created);
}

#[test]
fn test_detect_file_deletion() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("deleted-file.md");

    // Create file first
    let node = LearningNode {
        schema_version: 1,
        id: "deleted-node-001".to_string(),
        session_id: "session-001".to_string(),
        parent_id: None,
        question: "Question?".to_string(),
        question_description: None,
        answer_markdown: "Answer.".to_string(),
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

    write_node_to_file(&node, &file_path).unwrap();

    let version = std::fs::metadata(&file_path)
        .unwrap()
        .modified()
        .unwrap()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs();

    // Delete file
    std::fs::remove_file(&file_path).unwrap();

    // Detect deletion conflict
    let conflict = ConflictDetector::detect_modification(&file_path, version).unwrap();
    assert!(conflict.is_some(), "Should detect deletion");

    let conflict = conflict.unwrap();
    assert_eq!(conflict.conflict_type, ConflictType::Deleted);
}

#[test]
fn test_conflict_resolution_types() {
    // Test that all resolution types can be serialized/deserialized
    let resolutions = vec![
        ConflictResolution::UseLocal,
        ConflictResolution::UseRemote,
        ConflictResolution::ManualMerge,
        ConflictResolution::Cancel,
    ];

    for resolution in resolutions {
        let json = serde_json::to_string(&resolution).unwrap();
        let deserialized: ConflictResolution = serde_json::from_str(&json).unwrap();
        assert_eq!(
            std::mem::discriminant(&resolution),
            std::mem::discriminant(&deserialized)
        );
    }
}

#[test]
fn test_concurrent_modification_detection() {
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("concurrent-mod-test.md");

    // Create initial file
    let node = LearningNode {
        schema_version: 1,
        id: "concurrent-node-001".to_string(),
        session_id: "session-001".to_string(),
        parent_id: None,
        question: "Question?".to_string(),
        question_description: None,
        answer_markdown: "Initial answer.".to_string(),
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

    write_node_to_file(&node, &file_path).unwrap();

    // User 1 reads file
    let version1 = std::fs::metadata(&file_path)
        .unwrap()
        .modified()
        .unwrap()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs();

    // User 2 modifies file
    thread::sleep(Duration::from_secs(2));
    let mut modified_node = node.clone();
    modified_node.answer_markdown = "User 2 modified.".to_string();
    write_node_to_file(&modified_node, &file_path).unwrap();

    // User 1 tries to write with old version
    let conflict = ConflictDetector::detect_modification(&file_path, version1).unwrap();
    assert!(
        conflict.is_some(),
        "User 1 should detect that User 2 modified the file"
    );
}
