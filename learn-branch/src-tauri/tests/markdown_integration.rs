use learn_branch_lib::markdown::parser::{parse_node_file, parse_session_file};
use std::path::PathBuf;

#[test]
fn test_parse_real_node_file() {
    let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    path.push("../test-fixtures/sample-node.md");

    let result = parse_node_file(&path);
    assert!(
        result.is_ok(),
        "Failed to parse node file: {:?}",
        result.err()
    );

    let node = result.unwrap();
    assert_eq!(node.id, "node-001");
    assert_eq!(node.session_id, "session-001");
    assert_eq!(node.question, "What is Rust?");
    assert!(node
        .answer_markdown
        .contains("Rust is a systems programming language"));
    assert!(node.answer_markdown.contains("## Key Features"));
}

#[test]
fn test_parse_real_session_file() {
    let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    path.push("../test-fixtures/sample-session.md");

    let result = parse_session_file(&path);
    assert!(
        result.is_ok(),
        "Failed to parse session file: {:?}",
        result.err()
    );

    let session = result.unwrap();
    assert_eq!(session.id, "session-001");
    assert_eq!(session.title, "Learning Rust Basics");
    assert_eq!(session.root_node_id, "node-001");
}
