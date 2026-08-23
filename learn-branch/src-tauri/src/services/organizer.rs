use crate::models::{LearningMapDraft, LearningNode, LearningSession};
use crate::services::deepseek_client::{ChatMessage, DeepSeekClient};
use serde_json;
use std::collections::HashMap;
use thiserror::Error;

/// Errors that can occur during session organization
#[derive(Error, Debug)]
pub enum OrganizerError {
    #[error("API call failed: {0}")]
    ApiError(String),

    #[error("Invalid JSON response: {0}")]
    InvalidJson(String),

    #[error("Schema validation failed: {0}")]
    SchemaValidation(String),

    #[error("Content validation failed: {0}")]
    ContentValidation(String),

    #[error("Empty or truncated response")]
    EmptyResponse,
}

/// Session organizer that generates learning summaries
pub struct SessionOrganizer {
    client: DeepSeekClient,
}

impl SessionOrganizer {
    /// Create a new session organizer
    pub fn new(api_key: String) -> Result<Self, OrganizerError> {
        let client =
            DeepSeekClient::new(api_key).map_err(|e| OrganizerError::ApiError(e.to_string()))?;
        Ok(Self { client })
    }

    /// Build the organizer prompt from session nodes
    fn build_organizer_prompt(
        session: &LearningSession,
        nodes: &[LearningNode],
    ) -> Result<String, OrganizerError> {
        // Build node map for easy lookup
        let node_map: HashMap<String, &LearningNode> =
            nodes.iter().map(|n| (n.id.clone(), n)).collect();

        // Build tree structure representation
        let mut tree_text = String::new();
        tree_text.push_str(&format!("# Session: {}\n\n", session.title));

        // Find root node
        let root = nodes.iter().find(|n| n.parent_id.is_none()).ok_or(
            OrganizerError::ContentValidation("No root node found".to_string()),
        )?;

        // Recursively build tree
        Self::append_node_tree(&mut tree_text, root, &node_map, 0);

        // Build the prompt
        let prompt = format!(
            r#"You are an expert learning advisor. Your task is to analyze a learning session tree and create a structured summary.

The user has explored a topic by asking questions and creating branches. Each node contains a question and its answer.

Here is the complete session tree:

{}

Your task:
1. **Learning Order**: Recommend the optimal sequence to review these nodes for understanding. Provide the order number, node ID, and rationale.
2. **Core Insights**: Extract 3-7 key insights discovered during this session. Each insight must cite specific source node IDs.
3. **Unresolved Questions**: Identify important questions that remain unanswered or need deeper exploration.

IMPORTANT RULES:
- Every node ID you reference MUST exist in the tree above
- Every core insight MUST have at least one source node ID
- Do not invent or hallucinate node IDs
- Be specific and cite evidence

Output your response as valid JSON matching this schema:
{{
  "learningOrder": [
    {{"order": 1, "nodeId": "node-xxx", "rationale": "why this comes first"}},
    ...
  ],
  "coreInsights": [
    {{"title": "insight title", "content": "detailed explanation", "sourceNodeIds": ["node-xxx", "node-yyy"]}},
    ...
  ],
  "unresolvedQuestions": [
    {{"question": "what remains unclear?", "reason": "why unresolved", "relatedNodeIds": ["node-xxx"]}},
    ...
  ]
}}

Output ONLY the JSON, no additional text."#,
            tree_text
        );

        Ok(prompt)
    }

    /// Recursively append node and children to tree text
    fn append_node_tree(
        text: &mut String,
        node: &LearningNode,
        node_map: &HashMap<String, &LearningNode>,
        depth: usize,
    ) {
        let indent = "  ".repeat(depth);
        text.push_str(&format!(
            "{}## Node: {} ({:?})\n",
            indent, node.id, node.question_type
        ));
        text.push_str(&format!("{}**Question**: {}\n", indent, node.question));

        // Truncate long answers
        let answer_preview = if node.answer_markdown.chars().count() > 500 {
            format!(
                "{}...",
                node.answer_markdown.chars().take(500).collect::<String>()
            )
        } else {
            node.answer_markdown.clone()
        };
        text.push_str(&format!("{}**Answer**: {}\n", indent, answer_preview));
        text.push_str(&format!(
            "{}**Status**: {:?}\n\n",
            indent, node.learning_status
        ));

        // Find and recurse into children
        let children: Vec<&LearningNode> = node_map
            .values()
            .filter(|n| n.parent_id.as_ref() == Some(&node.id))
            .copied()
            .collect();

        for child in children {
            Self::append_node_tree(text, child, node_map, depth + 1);
        }
    }

    /// Organize a learning session and return the structured summary
    ///
    /// This implements P4-02 through P4-04: API call, validation, and retry logic
    pub async fn organize_session(
        &self,
        session: &LearningSession,
        nodes: &[LearningNode],
        model: &str,
    ) -> Result<LearningMapDraft, OrganizerError> {
        if nodes.is_empty() {
            return Err(OrganizerError::ContentValidation(
                "Cannot organize empty session".to_string(),
            ));
        }

        // Build prompt
        let prompt = Self::build_organizer_prompt(session, nodes)?;

        // Call API
        let messages = vec![ChatMessage {
            role: "user".to_string(),
            content: prompt,
        }];

        let response = self
            .client
            .chat(model, messages.clone(), Some(0.3)) // Lower temperature for structured output
            .await
            .map_err(|e| OrganizerError::ApiError(e.to_string()))?;

        // Extract response content
        let content = response
            .choices
            .first()
            .map(|c| c.message.content.as_str())
            .ok_or(OrganizerError::EmptyResponse)?;

        // Try to parse JSON
        let learning_map = self.parse_and_validate(content, nodes)?;

        Ok(learning_map)
    }

    /// Parse JSON and validate the learning map
    fn parse_and_validate(
        &self,
        content: &str,
        nodes: &[LearningNode],
    ) -> Result<LearningMapDraft, OrganizerError> {
        // Clean up content - sometimes models wrap JSON in markdown
        let json_content = content.trim();
        let json_content = if json_content.starts_with("```json") {
            json_content
                .strip_prefix("```json")
                .unwrap_or(json_content)
                .strip_suffix("```")
                .unwrap_or(json_content)
                .trim()
        } else if json_content.starts_with("```") {
            json_content
                .strip_prefix("```")
                .unwrap_or(json_content)
                .strip_suffix("```")
                .unwrap_or(json_content)
                .trim()
        } else {
            json_content
        };

        // Parse JSON
        let learning_map: LearningMapDraft = serde_json::from_str(json_content)
            .map_err(|e| OrganizerError::InvalidJson(e.to_string()))?;

        // Validate node IDs
        let valid_ids: Vec<String> = nodes.iter().map(|n| n.id.clone()).collect();
        learning_map
            .validate_node_ids(&valid_ids)
            .map_err(OrganizerError::SchemaValidation)?;

        // Validate content
        learning_map
            .validate_content()
            .map_err(OrganizerError::ContentValidation)?;

        Ok(learning_map)
    }

    /// Retry organization with a simpler prompt on failure
    pub async fn organize_with_retry(
        &self,
        session: &LearningSession,
        nodes: &[LearningNode],
        model: &str,
    ) -> Result<LearningMapDraft, OrganizerError> {
        // First attempt
        match self.organize_session(session, nodes, model).await {
            Ok(result) => Ok(result),
            Err(first_error) => {
                // Log first error (in production, use tracing)
                eprintln!("First organization attempt failed: {}", first_error);

                // Second attempt with explicit instruction
                let prompt = Self::build_organizer_prompt(session, nodes)?;
                let retry_prompt = format!(
                    "{}\n\nPREVIOUS ATTEMPT FAILED. Please ensure:\n\
                    1. Output is valid JSON only\n\
                    2. All node IDs are from the list above\n\
                    3. Every insight has source nodes\n\
                    4. No markdown code blocks around JSON",
                    prompt
                );

                let messages = vec![ChatMessage {
                    role: "user".to_string(),
                    content: retry_prompt,
                }];

                let response = self
                    .client
                    .chat(model, messages, Some(0.1)) // Even lower temperature
                    .await
                    .map_err(|e| OrganizerError::ApiError(e.to_string()))?;

                let content = response
                    .choices
                    .first()
                    .map(|c| c.message.content.as_str())
                    .ok_or(OrganizerError::EmptyResponse)?;

                self.parse_and_validate(content, nodes)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{GenerationStatus, LearningStatus, QuestionType};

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
                answer_markdown: "Memory safety, zero-cost abstractions, and concurrency."
                    .to_string(),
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

    #[test]
    fn test_build_organizer_prompt() {
        let session = create_test_session();
        let nodes = create_test_nodes();

        let prompt = SessionOrganizer::build_organizer_prompt(&session, &nodes)
            .expect("Failed to build prompt");

        assert!(prompt.contains("Session: Test Session"));
        assert!(prompt.contains("node-root"));
        assert!(prompt.contains("What is Rust?"));
        assert!(prompt.contains("node-child1"));
        assert!(prompt.contains("learningOrder"));
        assert!(prompt.contains("coreInsights"));
        assert!(prompt.contains("unresolvedQuestions"));
    }

    #[test]
    fn test_build_organizer_prompt_truncates_unicode_on_char_boundary() {
        let session = create_test_session();
        let mut nodes = create_test_nodes();
        nodes[0].answer_markdown = "中".repeat(600);

        let prompt = SessionOrganizer::build_organizer_prompt(&session, &nodes)
            .expect("Failed to build prompt with a long Unicode answer");

        assert!(prompt.contains(&format!("{}...", "中".repeat(500))));
        assert!(!prompt.contains(&"中".repeat(501)));
    }

    #[test]
    fn test_parse_valid_json() {
        let json = r#"{
            "learningOrder": [
                {"order": 1, "nodeId": "node-root", "rationale": "Foundation"}
            ],
            "coreInsights": [
                {"title": "Insight", "content": "Content", "sourceNodeIds": ["node-root"]}
            ],
            "unresolvedQuestions": []
        }"#;

        let nodes = create_test_nodes();

        // We can't test the full method without a real API key, but we can test parsing
        let learning_map: LearningMapDraft = serde_json::from_str(json).expect("Parse failed");

        let valid_ids: Vec<String> = nodes.iter().map(|n| n.id.clone()).collect();
        assert!(learning_map.validate_node_ids(&valid_ids).is_ok());
        assert!(learning_map.validate_content().is_ok());
    }

    #[test]
    fn test_parse_json_with_markdown_wrapper() {
        let json = r#"```json
{
    "learningOrder": [
        {"order": 1, "nodeId": "node-root", "rationale": "Start"}
    ],
    "coreInsights": [
        {"title": "Key", "content": "Info", "sourceNodeIds": ["node-root"]}
    ],
    "unresolvedQuestions": []
}
```"#;

        let cleaned = json
            .trim()
            .strip_prefix("```json")
            .unwrap()
            .strip_suffix("```")
            .unwrap()
            .trim();

        let learning_map: LearningMapDraft = serde_json::from_str(cleaned).expect("Parse failed");
        assert_eq!(learning_map.learning_order.len(), 1);
        assert_eq!(learning_map.core_insights.len(), 1);
    }

    #[test]
    fn test_empty_session_error() {
        let session = create_test_session();
        let nodes = vec![];

        let result = SessionOrganizer::build_organizer_prompt(&session, &nodes);
        assert!(result.is_err());
    }
}
