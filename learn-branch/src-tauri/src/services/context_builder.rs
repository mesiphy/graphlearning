use crate::models::LearningNode;
use crate::services::deepseek_client::ChatMessage;
use std::collections::HashMap;

/// Maximum context length in characters (conservative estimate)
const MAX_CONTEXT_CHARS: usize = 40_000;

/// Build conversation context for AI API requests
pub struct BranchContextBuilder;

impl BranchContextBuilder {
    /// Build context from a node's ancestors only
    ///
    /// Walks from the given node to the root, collecting ancestor Q&A pairs.
    /// Returns messages in chronological order (root → leaf).
    /// Note: Does NOT include the current node itself, only its ancestors.
    ///
    /// # Arguments
    /// * `node_id` - The node to build context for
    /// * `all_nodes` - HashMap of all nodes in the session
    ///
    /// # Returns
    /// Vec of ChatMessages representing the conversation history
    pub fn build_context(
        node_id: &str,
        all_nodes: &HashMap<String, LearningNode>,
    ) -> Result<Vec<ChatMessage>, String> {
        // Get the starting node
        let node = all_nodes
            .get(node_id)
            .ok_or_else(|| format!("Node {} not found", node_id))?;

        // If this is a root node (no parent), return empty context
        if node.parent_id.is_none() {
            return Ok(Vec::new());
        }

        // Collect ancestor chain from node to root (excluding the node itself)
        let mut ancestor_chain = Vec::new();
        let mut current_id = node.parent_id.clone();

        while let Some(parent_id) = current_id {
            let parent = all_nodes
                .get(&parent_id)
                .ok_or_else(|| format!("Parent node {} not found", parent_id))?;

            ancestor_chain.push(parent.clone());
            current_id = parent.parent_id.clone();
        }

        // Reverse to get root → leaf order
        ancestor_chain.reverse();

        // Build conversation messages
        let mut messages = Vec::new();

        for ancestor in ancestor_chain {
            // Add user question
            messages.push(ChatMessage {
                role: "user".to_string(),
                content: ancestor.prompt_question().to_string(),
            });

            // Add assistant answer (if available)
            if !ancestor.answer_markdown.is_empty() {
                messages.push(ChatMessage {
                    role: "assistant".to_string(),
                    content: ancestor.answer_markdown.clone(),
                });
            }
        }

        Ok(messages)
    }

    /// Build context with budget control
    ///
    /// Same as build_context but truncates oldest messages if over budget.
    /// Always keeps at least the immediate parent.
    pub fn build_context_with_budget(
        node_id: &str,
        all_nodes: &HashMap<String, LearningNode>,
        max_chars: Option<usize>,
    ) -> Result<Vec<ChatMessage>, String> {
        let mut messages = Self::build_context(node_id, all_nodes)?;
        let budget = max_chars.unwrap_or(MAX_CONTEXT_CHARS);

        // Calculate total character count
        let total_chars: usize = messages.iter().map(|m| m.content.len()).sum();

        if total_chars <= budget {
            return Ok(messages);
        }

        // Truncate from the beginning (oldest ancestors)
        let mut current_chars = 0;
        let mut keep_from_index = 0;

        // Find the cutoff point, working backwards
        for (i, msg) in messages.iter().enumerate().rev() {
            current_chars += msg.content.len();
            if current_chars > budget {
                keep_from_index = i + 1;
                break;
            }
        }

        // Always keep at least 2 messages (last Q&A pair)
        if keep_from_index >= messages.len().saturating_sub(2) {
            keep_from_index = messages.len().saturating_sub(2);
        }

        if keep_from_index > 0 {
            tracing::warn!(
                "Context truncated: removed {} oldest messages (over {} char limit)",
                keep_from_index,
                budget
            );
            messages.drain(0..keep_from_index);
        }

        Ok(messages)
    }

    /// Estimate token count from character count
    /// Using rough heuristic: ~3.5 chars per token for English text
    #[cfg(test)]
    pub fn estimate_tokens(messages: &[ChatMessage]) -> usize {
        let total_chars: usize = messages.iter().map(|m| m.content.len()).sum();
        (total_chars as f32 / 3.5) as usize
    }

    /// Validate that no sibling nodes are in the context
    ///
    /// Used for testing to ensure context isolation
    #[cfg(test)]
    pub fn contains_node(messages: &[ChatMessage], node: &LearningNode) -> bool {
        messages.iter().any(|m| {
            m.content.contains(&node.question) || m.content.contains(&node.answer_markdown)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{GenerationStatus, LearningStatus, QuestionType};

    fn create_test_node(
        id: &str,
        parent_id: Option<String>,
        question: &str,
        answer: &str,
    ) -> LearningNode {
        LearningNode {
            schema_version: 1,
            id: id.to_string(),
            session_id: "test-session".to_string(),
            parent_id,
            question: question.to_string(),
            question_description: None,
            answer_markdown: answer.to_string(),
            note_file_name: None,
            question_type: QuestionType::Deepening,
            learning_status: LearningStatus::Exploring,
            generation_status: GenerationStatus::Ready,
            source_note_path: None,
            source_excerpt: None,
            created_at: "2026-08-14T00:00:00Z".to_string(),
            updated_at: "2026-08-14T00:00:00Z".to_string(),
            model: "deepseek-chat".to_string(),
            thinking_enabled: false,
            request_id: None,
            last_error: None,
            attempt_count: 0,
            usage: None,
        }
    }

    #[test]
    fn test_simple_ancestor_chain() {
        let mut nodes = HashMap::new();

        // Root (A)
        nodes.insert(
            "node-a".to_string(),
            create_test_node(
                "node-a",
                None,
                "What is Rust?",
                "Rust is a systems programming language.",
            ),
        );

        // Child (B)
        nodes.insert(
            "node-b".to_string(),
            create_test_node(
                "node-b",
                Some("node-a".to_string()),
                "Why is Rust memory safe?",
                "Rust uses ownership and borrowing.",
            ),
        );

        let context = BranchContextBuilder::build_context("node-b", &nodes).unwrap();

        // Context should include only A (B's parent), not B itself
        // So: A's Q + A's answer = 2 messages
        assert_eq!(context.len(), 2);
        assert_eq!(context[0].role, "user");
        assert_eq!(context[0].content, "What is Rust?");
        assert_eq!(context[1].role, "assistant");
        assert_eq!(
            context[1].content,
            "Rust is a systems programming language."
        );
    }

    #[test]
    fn test_sibling_isolation() {
        let mut nodes = HashMap::new();

        // Root (A)
        nodes.insert(
            "node-a".to_string(),
            create_test_node("node-a", None, "Root question", "Root answer"),
        );

        // Child B
        nodes.insert(
            "node-b".to_string(),
            create_test_node(
                "node-b",
                Some("node-a".to_string()),
                "Branch B question",
                "Branch B answer",
            ),
        );

        // Sibling C (should NOT appear in D's context)
        nodes.insert(
            "node-c".to_string(),
            create_test_node(
                "node-c",
                Some("node-a".to_string()),
                "Sibling C question",
                "Sibling C answer",
            ),
        );

        // Child D of B
        nodes.insert(
            "node-d".to_string(),
            create_test_node(
                "node-d",
                Some("node-b".to_string()),
                "Deep question",
                "Deep answer",
            ),
        );

        let context = BranchContextBuilder::build_context("node-d", &nodes).unwrap();

        // Context for D should include: A (root) and B (parent), but NOT D itself
        // So: A's Q+A + B's Q+A = 4 messages
        assert_eq!(context.len(), 4);

        // Verify C is NOT in context
        let node_c = nodes.get("node-c").unwrap();
        assert!(!BranchContextBuilder::contains_node(&context, node_c));

        // Verify A and B ARE in context
        assert!(context.iter().any(|m| m.content.contains("Root question")));
        assert!(context
            .iter()
            .any(|m| m.content.contains("Branch B question")));

        // Verify D is NOT in context (we're building context FOR D, not including D)
        assert!(!context.iter().any(|m| m.content.contains("Deep question")));
    }

    #[test]
    fn test_context_order() {
        let mut nodes = HashMap::new();

        nodes.insert(
            "node-a".to_string(),
            create_test_node("node-a", None, "Q1", "A1"),
        );
        nodes.insert(
            "node-b".to_string(),
            create_test_node("node-b", Some("node-a".to_string()), "Q2", "A2"),
        );
        nodes.insert(
            "node-c".to_string(),
            create_test_node("node-c", Some("node-b".to_string()), "Q3", "A3"),
        );

        let context = BranchContextBuilder::build_context("node-c", &nodes).unwrap();

        // Context for C includes ancestors A and B (not C itself)
        // So: A's Q+A + B's Q+A = 4 messages
        assert_eq!(context.len(), 4);
        assert_eq!(context[0].content, "Q1");
        assert_eq!(context[1].content, "A1");
        assert_eq!(context[2].content, "Q2");
        assert_eq!(context[3].content, "A2");
    }

    #[test]
    fn test_missing_node_error() {
        let nodes = HashMap::new();
        let result = BranchContextBuilder::build_context("nonexistent", &nodes);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("not found"));
    }

    #[test]
    fn test_root_node_context() {
        let mut nodes = HashMap::new();
        nodes.insert(
            "node-a".to_string(),
            create_test_node("node-a", None, "Root Q", "Root A"),
        );

        let context = BranchContextBuilder::build_context("node-a", &nodes).unwrap();

        // Root node has no ancestors, so context should be empty
        assert_eq!(context.len(), 0);
    }

    #[test]
    fn test_context_truncation() {
        let mut nodes = HashMap::new();

        // Create a deep chain with large content
        let large_q = "Q".repeat(5000);
        let large_a = "A".repeat(5000);

        nodes.insert(
            "node-a".to_string(),
            create_test_node("node-a", None, &large_q, &large_a),
        );

        nodes.insert(
            "node-b".to_string(),
            create_test_node("node-b", Some("node-a".to_string()), &large_q, &large_a),
        );

        nodes.insert(
            "node-c".to_string(),
            create_test_node("node-c", Some("node-b".to_string()), &large_q, &large_a),
        );

        let context =
            BranchContextBuilder::build_context_with_budget("node-c", &nodes, Some(15_000))
                .unwrap();

        // Should truncate oldest messages
        let total_chars: usize = context.iter().map(|m| m.content.len()).sum();
        assert!(total_chars <= 15_000);

        // Should keep at least last 2 messages
        assert!(context.len() >= 2);
    }

    #[test]
    fn test_token_estimation() {
        let messages = vec![
            ChatMessage {
                role: "user".to_string(),
                content: "a".repeat(350), // ~100 tokens
            },
            ChatMessage {
                role: "assistant".to_string(),
                content: "b".repeat(700), // ~200 tokens
            },
        ];

        let estimated_tokens = BranchContextBuilder::estimate_tokens(&messages);
        assert!((280..=320).contains(&estimated_tokens)); // ~300 tokens
    }

    #[test]
    fn test_empty_answer() {
        let mut nodes = HashMap::new();

        nodes.insert(
            "node-a".to_string(),
            create_test_node("node-a", None, "Question", "Answer"),
        );

        // Node with question but no answer yet (draft state)
        nodes.insert(
            "node-b".to_string(),
            create_test_node("node-b", Some("node-a".to_string()), "Follow-up", ""),
        );

        let context = BranchContextBuilder::build_context("node-b", &nodes).unwrap();

        // Context for B includes only ancestor A (not B itself)
        // A has Q+A = 2 messages
        assert_eq!(context.len(), 2);
        assert_eq!(context[0].content, "Question");
        assert_eq!(context[1].content, "Answer");
    }
}
