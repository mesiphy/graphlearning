use serde::{Deserialize, Serialize};

/// Question type classification
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
#[allow(dead_code)] // Will be used in P1-04 and later
pub enum QuestionType {
    Root,
    Prerequisite,
    Clarification,
    Deepening,
    Application,
    Challenge,
}

/// Learning status for a node
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
#[allow(dead_code)] // Will be used in P1-04 and later
pub enum LearningStatus {
    Todo,
    Exploring,
    Understood,
    Uncertain,
}

/// Generation status for tracking node creation
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
#[allow(dead_code)] // Will be used in P1-04 and later
pub enum GenerationStatus {
    Draft,
    Generating,
    Ready,
    Failed,
}

/// Token usage statistics
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)] // Will be used in P1-04 and later
pub struct TokenUsage {
    pub prompt_tokens: u32,
    pub completion_tokens: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cache_hit_tokens: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cache_miss_tokens: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reasoning_tokens: Option<u32>,
}

/// Learning node data structure
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)] // Will be used in P1-04 and later
pub struct LearningNode {
    pub schema_version: u32,
    pub id: String,
    pub session_id: String,
    pub parent_id: Option<String>,

    pub question: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub question_description: Option<String>,
    pub answer_markdown: String,

    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note_file_name: Option<String>,

    pub question_type: QuestionType,
    pub learning_status: LearningStatus,
    pub generation_status: GenerationStatus,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_note_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_excerpt: Option<String>,

    pub created_at: String,
    pub updated_at: String,

    pub model: String,
    pub thinking_enabled: bool,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub request_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_error: Option<String>,
    pub attempt_count: u32,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub usage: Option<TokenUsage>,
}

impl LearningNode {
    /// Create a new learning node
    #[allow(clippy::too_many_arguments)]
    #[allow(dead_code)] // Will be used in P1-04 and later
    pub fn new(
        id: String,
        session_id: String,
        parent_id: Option<String>,
        question: String,
        model: String,
    ) -> Self {
        let now = chrono::Utc::now().to_rfc3339();
        let question_type = if parent_id.is_none() {
            QuestionType::Root
        } else {
            QuestionType::Deepening
        };

        Self {
            schema_version: 1,
            id,
            session_id,
            parent_id,
            question,
            question_description: None,
            answer_markdown: String::new(),
            note_file_name: None,
            question_type,
            learning_status: LearningStatus::Exploring,
            generation_status: GenerationStatus::Draft,
            source_note_path: None,
            source_excerpt: None,
            created_at: now.clone(),
            updated_at: now,
            model,
            thinking_enabled: false,
            request_id: None,
            last_error: None,
            attempt_count: 0,
            usage: None,
        }
    }

    /// Check if this is a root node
    #[allow(dead_code)] // Will be used in P1-04 and later
    pub fn is_root(&self) -> bool {
        self.parent_id.is_none()
    }

    /// Text submitted to the model. Older nodes fall back to their display question.
    pub fn prompt_question(&self) -> &str {
        self.question_description
            .as_deref()
            .filter(|description| !description.trim().is_empty())
            .unwrap_or(&self.question)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_node_creation() {
        let node = LearningNode::new(
            "node-123".to_string(),
            "session-456".to_string(),
            Some("parent-789".to_string()),
            "What is Rust?".to_string(),
            "deepseek-v4-flash".to_string(),
        );

        assert_eq!(node.schema_version, 1);
        assert_eq!(node.id, "node-123");
        assert_eq!(node.session_id, "session-456");
        assert_eq!(node.parent_id, Some("parent-789".to_string()));
        assert_eq!(node.question, "What is Rust?");
        assert_eq!(node.question_type, QuestionType::Deepening);
        assert_eq!(node.learning_status, LearningStatus::Exploring);
        assert_eq!(node.generation_status, GenerationStatus::Draft);
        assert!(!node.is_root());
    }

    #[test]
    fn test_root_node_creation() {
        let node = LearningNode::new(
            "node-root".to_string(),
            "session-123".to_string(),
            None,
            "Root question".to_string(),
            "deepseek-v4-flash".to_string(),
        );

        assert_eq!(node.question_type, QuestionType::Root);
        assert!(node.is_root());
    }

    #[test]
    fn prompt_question_prefers_the_long_description() {
        let mut node = LearningNode::new(
            "node-prompt".to_string(),
            "session-123".to_string(),
            Some("node-root".to_string()),
            "简短标题".to_string(),
            "deepseek-chat".to_string(),
        );
        assert_eq!(node.prompt_question(), "简短标题");
        node.question_description = Some("提供给模型的完整问题描述".to_string());
        assert_eq!(node.prompt_question(), "提供给模型的完整问题描述");
    }

    #[test]
    fn test_node_serialization() {
        let node = LearningNode::new(
            "node-abc".to_string(),
            "session-xyz".to_string(),
            Some("parent-def".to_string()),
            "Test question".to_string(),
            "deepseek-v4-flash".to_string(),
        );

        let json = serde_json::to_string(&node).expect("Failed to serialize");
        assert!(json.contains("\"schemaVersion\":1"));
        assert!(json.contains("\"id\":\"node-abc\""));
        assert!(json.contains("\"questionType\":\"deepening\""));
        assert!(json.contains("\"learningStatus\":\"exploring\""));
    }

    #[test]
    fn test_node_deserialization() {
        let json = r#"{
            "schemaVersion": 1,
            "id": "node-test",
            "sessionId": "session-test",
            "parentId": "parent-test",
            "question": "Test question?",
            "answerMarkdown": "Test answer",
            "questionType": "clarification",
            "learningStatus": "understood",
            "generationStatus": "ready",
            "createdAt": "2026-08-13T10:00:00Z",
            "updatedAt": "2026-08-13T10:30:00Z",
            "model": "deepseek-v4-flash",
            "thinkingEnabled": true,
            "attemptCount": 1
        }"#;

        let node: LearningNode = serde_json::from_str(json).expect("Failed to deserialize");
        assert_eq!(node.id, "node-test");
        assert_eq!(node.question_type, QuestionType::Clarification);
        assert_eq!(node.learning_status, LearningStatus::Understood);
        assert_eq!(node.generation_status, GenerationStatus::Ready);
        assert!(node.thinking_enabled);
    }

    #[test]
    fn test_node_with_usage() {
        let mut node = LearningNode::new(
            "node-usage".to_string(),
            "session-usage".to_string(),
            None,
            "Question with usage".to_string(),
            "deepseek-v4-flash".to_string(),
        );

        node.usage = Some(TokenUsage {
            prompt_tokens: 100,
            completion_tokens: 200,
            cache_hit_tokens: Some(50),
            cache_miss_tokens: Some(50),
            reasoning_tokens: Some(10),
        });

        let json = serde_json::to_string(&node).expect("Failed to serialize");
        let deserialized: LearningNode =
            serde_json::from_str(&json).expect("Failed to deserialize");

        assert!(deserialized.usage.is_some());
        let usage = deserialized.usage.unwrap();
        assert_eq!(usage.prompt_tokens, 100);
        assert_eq!(usage.completion_tokens, 200);
        assert_eq!(usage.cache_hit_tokens, Some(50));
    }

    #[test]
    fn test_node_round_trip() {
        let original = LearningNode::new(
            "node-round".to_string(),
            "session-round".to_string(),
            Some("parent-round".to_string()),
            "Round trip question".to_string(),
            "deepseek-v4-flash".to_string(),
        );

        let json = serde_json::to_string(&original).expect("Failed to serialize");
        let deserialized: LearningNode =
            serde_json::from_str(&json).expect("Failed to deserialize");

        assert_eq!(original.id, deserialized.id);
        assert_eq!(original.session_id, deserialized.session_id);
        assert_eq!(original.question, deserialized.question);
        assert_eq!(original.question_type, deserialized.question_type);
    }
}
