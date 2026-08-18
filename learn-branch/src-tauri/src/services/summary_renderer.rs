use crate::models::{LearningMapDraft, LearningNode, LearningSession};
use std::collections::HashMap;
use std::path::Path;

/// Render a learning map draft to markdown format
pub struct SummaryRenderer;

impl SummaryRenderer {
    /// Render the learning map to a markdown string
    ///
    /// This implements P4-06: Markdown summary rendering with safe wiki links
    pub fn render_to_markdown(
        learning_map: &LearningMapDraft,
        session: &LearningSession,
        nodes: &[LearningNode],
        vault_path: &Path,
    ) -> String {
        let mut markdown = String::new();

        // Build node map for lookups
        let node_map: HashMap<String, &LearningNode> =
            nodes.iter().map(|n| (n.id.clone(), n)).collect();

        // Header
        markdown.push_str("---\n");
        markdown.push_str("type: learning-summary\n");
        markdown.push_str(&format!("session-id: {}\n", session.id));
        markdown.push_str(&format!("session-title: {}\n", session.title));
        markdown.push_str(&format!(
            "generated-at: {}\n",
            chrono::Utc::now().to_rfc3339()
        ));
        markdown.push_str("---\n\n");

        markdown.push_str(&format!("# Learning Summary: {}\n\n", session.title));

        // Learning Order section
        markdown.push_str("## 📚 Recommended Learning Order\n\n");
        markdown.push_str(
            "Review these nodes in the following sequence for optimal understanding:\n\n",
        );

        for item in &learning_map.learning_order {
            let node_link = Self::create_node_link(&item.node_id, &node_map, vault_path);
            markdown.push_str(&format!(
                "{}. {} - {}\n",
                item.order, node_link, item.rationale
            ));
        }
        markdown.push('\n');

        // Core Insights section
        markdown.push_str("## 💡 Core Insights\n\n");
        markdown.push_str("Key discoveries from this learning session:\n\n");

        for (idx, insight) in learning_map.core_insights.iter().enumerate() {
            markdown.push_str(&format!("### {}. {}\n\n", idx + 1, insight.title));
            markdown.push_str(&format!("{}\n\n", insight.content));

            // Add sources
            markdown.push_str("**Sources**: ");
            let source_links: Vec<String> = insight
                .source_node_ids
                .iter()
                .map(|id| Self::create_node_link(id, &node_map, vault_path))
                .collect();
            markdown.push_str(&source_links.join(", "));
            markdown.push_str("\n\n");
        }

        // Unresolved Questions section
        if !learning_map.unresolved_questions.is_empty() {
            markdown.push_str("## ❓ Unresolved Questions\n\n");
            markdown.push_str("Areas that need further exploration:\n\n");

            for question in &learning_map.unresolved_questions {
                markdown.push_str(&format!("### {}\n\n", question.question));
                markdown.push_str(&format!("**Why unresolved**: {}\n\n", question.reason));

                if !question.related_node_ids.is_empty() {
                    markdown.push_str("**Related nodes**: ");
                    let related_links: Vec<String> = question
                        .related_node_ids
                        .iter()
                        .map(|id| Self::create_node_link(id, &node_map, vault_path))
                        .collect();
                    markdown.push_str(&related_links.join(", "));
                    markdown.push_str("\n\n");
                }
            }
        }

        // Footer
        markdown.push_str("---\n\n");
        markdown.push_str(&format!(
            "*This summary was generated from {} nodes in session {}*\n",
            nodes.len(),
            session.id
        ));

        markdown
    }

    /// Create a safe wiki link to a node file (P4-07)
    ///
    /// Returns a markdown link in the format: [[node-xxx|Question preview]]
    fn create_node_link(
        node_id: &str,
        node_map: &HashMap<String, &LearningNode>,
        _vault_path: &Path,
    ) -> String {
        if let Some(node) = node_map.get(node_id) {
            // Create a preview of the question (first 50 chars)
            let preview = if node.question.chars().count() > 50 {
                format!("{}...", node.question.chars().take(50).collect::<String>())
            } else {
                node.question.clone()
            };

            // Wiki link format: [[filename|display text]]
            let file_name = node
                .note_file_name
                .as_deref()
                .and_then(|name| name.strip_suffix(".md"))
                .unwrap_or_else(|| node.note_file_name.as_deref().unwrap_or(""));
            if file_name.is_empty() {
                format!("[[node-{}|{}]]", node_id, preview)
            } else {
                format!("[[{}|{}]]", file_name, preview)
            }
        } else {
            // Fallback if node not found
            format!("[[node-{}]]", node_id)
        }
    }

    /// Generate a timestamped filename for the summary
    pub fn generate_summary_filename(session_id: &str) -> String {
        let timestamp = chrono::Utc::now().format("%Y%m%d-%H%M%S");
        format!("summary-{}-{}.md", session_id, timestamp)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{
        CoreInsight, GenerationStatus, LearningOrderItem, LearningStatus, QuestionType,
        UnresolvedQuestion,
    };
    use std::path::PathBuf;

    fn create_test_session() -> LearningSession {
        LearningSession::new(
            "session-test".to_string(),
            "Test Session".to_string(),
            "node-root".to_string(),
        )
    }

    fn create_test_nodes() -> Vec<LearningNode> {
        vec![
            LearningNode {
                schema_version: 1,
                id: "node-root".to_string(),
                session_id: "session-test".to_string(),
                parent_id: None,
                question: "What is Rust?".to_string(),
                question_description: None,
                answer_markdown: "Rust is a systems programming language.".to_string(),
                note_file_name: None,
                question_type: QuestionType::Root,
                learning_status: LearningStatus::Understood,
                generation_status: GenerationStatus::Ready,
                source_note_path: None,
                source_excerpt: None,
                created_at: "2026-08-15T10:00:00Z".to_string(),
                updated_at: "2026-08-15T10:05:00Z".to_string(),
                model: "deepseek-chat".to_string(),
                thinking_enabled: false,
                request_id: Some("req-1".to_string()),
                last_error: None,
                attempt_count: 1,
                usage: None,
            },
            LearningNode {
                schema_version: 1,
                id: "node-child1".to_string(),
                session_id: "session-test".to_string(),
                parent_id: Some("node-root".to_string()),
                question: "What are Rust's key features?".to_string(),
                question_description: None,
                answer_markdown: "Memory safety and concurrency.".to_string(),
                note_file_name: None,
                question_type: QuestionType::Deepening,
                learning_status: LearningStatus::Exploring,
                generation_status: GenerationStatus::Ready,
                source_note_path: None,
                source_excerpt: None,
                created_at: "2026-08-15T10:10:00Z".to_string(),
                updated_at: "2026-08-15T10:15:00Z".to_string(),
                model: "deepseek-chat".to_string(),
                thinking_enabled: false,
                request_id: Some("req-2".to_string()),
                last_error: None,
                attempt_count: 1,
                usage: None,
            },
        ]
    }

    fn create_test_learning_map() -> LearningMapDraft {
        LearningMapDraft {
            learning_order: vec![
                LearningOrderItem {
                    order: 1,
                    node_id: "node-root".to_string(),
                    rationale: "Foundation concept".to_string(),
                },
                LearningOrderItem {
                    order: 2,
                    node_id: "node-child1".to_string(),
                    rationale: "Build on basics".to_string(),
                },
            ],
            core_insights: vec![CoreInsight {
                title: "Rust is memory safe".to_string(),
                content: "Rust provides memory safety without garbage collection.".to_string(),
                source_node_ids: vec!["node-root".to_string(), "node-child1".to_string()],
            }],
            unresolved_questions: vec![UnresolvedQuestion {
                question: "How does ownership work in detail?".to_string(),
                reason: "Not explored deeply enough".to_string(),
                related_node_ids: vec!["node-child1".to_string()],
            }],
        }
    }

    #[test]
    fn test_render_to_markdown() {
        let session = create_test_session();
        let nodes = create_test_nodes();
        let learning_map = create_test_learning_map();
        let vault_path = PathBuf::from("/test/vault");

        let markdown =
            SummaryRenderer::render_to_markdown(&learning_map, &session, &nodes, &vault_path);

        // Check header
        assert!(markdown.contains("type: learning-summary"));
        assert!(markdown.contains("session-id: session-test"));
        assert!(markdown.contains("# Learning Summary: Test Session"));

        // Check learning order
        assert!(markdown.contains("## 📚 Recommended Learning Order"));
        assert!(markdown.contains("1. [[node-node-root"));
        assert!(markdown.contains("Foundation concept"));

        // Check core insights
        assert!(markdown.contains("## 💡 Core Insights"));
        assert!(markdown.contains("### 1. Rust is memory safe"));
        assert!(markdown.contains("**Sources**:"));

        // Check unresolved questions
        assert!(markdown.contains("## ❓ Unresolved Questions"));
        assert!(markdown.contains("How does ownership work in detail?"));
        assert!(markdown.contains("**Why unresolved**:"));

        // Check footer
        assert!(markdown.contains("This summary was generated from 2 nodes"));
    }

    #[test]
    fn test_create_node_link() {
        let nodes = create_test_nodes();
        let node_map: HashMap<String, &LearningNode> =
            nodes.iter().map(|n| (n.id.clone(), n)).collect();
        let vault_path = PathBuf::from("/test/vault");

        let link = SummaryRenderer::create_node_link("node-root", &node_map, &vault_path);
        assert!(link.contains("[[node-node-root"));
        assert!(link.contains("What is Rust?"));
    }

    #[test]
    fn test_create_node_link_long_question() {
        let nodes = [LearningNode {
            schema_version: 1,
            id: "node-long".to_string(),
            session_id: "session-test".to_string(),
            parent_id: None,
            question: "This is a very long question that should be truncated to fit in the link preview nicely"
                .to_string(),
            question_description: None,
            answer_markdown: "Answer".to_string(),
            note_file_name: None,
            question_type: QuestionType::Root,
            learning_status: LearningStatus::Exploring,
            generation_status: GenerationStatus::Ready,
            source_note_path: None,
            source_excerpt: None,
            created_at: "2026-08-15T10:00:00Z".to_string(),
            updated_at: "2026-08-15T10:00:00Z".to_string(),
            model: "deepseek-chat".to_string(),
            thinking_enabled: false,
            request_id: None,
            last_error: None,
            attempt_count: 0,
            usage: None,
        }];

        let node_map: HashMap<String, &LearningNode> =
            nodes.iter().map(|n| (n.id.clone(), n)).collect();
        let vault_path = PathBuf::from("/test/vault");

        let link = SummaryRenderer::create_node_link("node-long", &node_map, &vault_path);
        assert!(link.contains("..."));
        assert!(link.len() < 100); // Should be truncated
    }

    #[test]
    fn test_generate_summary_filename() {
        let filename = SummaryRenderer::generate_summary_filename("session-123");
        assert!(filename.starts_with("summary-session-123-"));
        assert!(filename.ends_with(".md"));
    }

    #[test]
    fn test_render_empty_unresolved_questions() {
        let session = create_test_session();
        let nodes = create_test_nodes();
        let mut learning_map = create_test_learning_map();
        learning_map.unresolved_questions = vec![];
        let vault_path = PathBuf::from("/test/vault");

        let markdown =
            SummaryRenderer::render_to_markdown(&learning_map, &session, &nodes, &vault_path);

        // Should not contain unresolved questions section
        assert!(!markdown.contains("## ❓ Unresolved Questions"));
    }
}
