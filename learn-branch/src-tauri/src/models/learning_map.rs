use serde::{Deserialize, Serialize};

/// Learning order recommendation
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningOrderItem {
    /// Sequential number in learning path
    pub order: u32,
    /// Node ID this recommendation refers to
    pub node_id: String,
    /// Why this should be learned at this point
    pub rationale: String,
}

/// Core insight extracted from the session
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CoreInsight {
    /// Brief title of the insight
    pub title: String,
    /// Detailed explanation
    pub content: String,
    /// Source node IDs that support this insight
    pub source_node_ids: Vec<String>,
}

/// Unresolved question from the session
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnresolvedQuestion {
    /// The question text
    pub question: String,
    /// Why it remains unresolved
    pub reason: String,
    /// Related node IDs
    pub related_node_ids: Vec<String>,
}

/// Learning map draft output from AI
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningMapDraft {
    /// Recommended learning order
    pub learning_order: Vec<LearningOrderItem>,
    /// Core insights discovered
    pub core_insights: Vec<CoreInsight>,
    /// Unresolved questions
    pub unresolved_questions: Vec<UnresolvedQuestion>,
}

impl LearningMapDraft {
    /// Validate that all referenced node IDs exist in the session
    pub fn validate_node_ids(&self, valid_node_ids: &[String]) -> Result<(), String> {
        let mut invalid_ids = Vec::new();

        // Check learning order
        for item in &self.learning_order {
            if !valid_node_ids.contains(&item.node_id) {
                invalid_ids.push(format!("learning_order: {}", item.node_id));
            }
        }

        // Check core insights
        for insight in &self.core_insights {
            for node_id in &insight.source_node_ids {
                if !valid_node_ids.contains(node_id) {
                    invalid_ids.push(format!("core_insight '{}': {}", insight.title, node_id));
                }
            }
        }

        // Check unresolved questions
        for question in &self.unresolved_questions {
            for node_id in &question.related_node_ids {
                if !valid_node_ids.contains(node_id) {
                    invalid_ids.push(format!(
                        "unresolved_question '{}': {}",
                        question.question, node_id
                    ));
                }
            }
        }

        if invalid_ids.is_empty() {
            Ok(())
        } else {
            Err(format!(
                "Invalid node IDs found: {}",
                invalid_ids.join(", ")
            ))
        }
    }

    /// Check for empty content that would make the summary useless
    pub fn validate_content(&self) -> Result<(), String> {
        let mut errors: Vec<String> = Vec::new();

        if self.learning_order.is_empty() {
            errors.push("learning_order is empty".to_string());
        }

        if self.core_insights.is_empty() {
            errors.push("core_insights is empty".to_string());
        }

        // Check for insights with empty sources
        for insight in &self.core_insights {
            if insight.source_node_ids.is_empty() {
                errors.push(format!(
                    "core_insight '{}' has no source nodes",
                    insight.title
                ));
            }
        }

        if errors.is_empty() {
            Ok(())
        } else {
            Err(format!("Content validation failed: {}", errors.join(", ")))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_learning_map_serialization() {
        let map = LearningMapDraft {
            learning_order: vec![LearningOrderItem {
                order: 1,
                node_id: "node-1".to_string(),
                rationale: "Start here".to_string(),
            }],
            core_insights: vec![CoreInsight {
                title: "Key concept".to_string(),
                content: "Explanation".to_string(),
                source_node_ids: vec!["node-1".to_string()],
            }],
            unresolved_questions: vec![UnresolvedQuestion {
                question: "What about X?".to_string(),
                reason: "Not covered".to_string(),
                related_node_ids: vec!["node-1".to_string()],
            }],
        };

        let json = serde_json::to_string(&map).expect("Failed to serialize");
        assert!(json.contains("learningOrder"));
        assert!(json.contains("coreInsights"));
        assert!(json.contains("unresolvedQuestions"));
    }

    #[test]
    fn test_validate_node_ids_success() {
        let map = LearningMapDraft {
            learning_order: vec![LearningOrderItem {
                order: 1,
                node_id: "node-1".to_string(),
                rationale: "Start".to_string(),
            }],
            core_insights: vec![CoreInsight {
                title: "Insight".to_string(),
                content: "Content".to_string(),
                source_node_ids: vec!["node-1".to_string(), "node-2".to_string()],
            }],
            unresolved_questions: vec![],
        };

        let valid_ids = vec!["node-1".to_string(), "node-2".to_string()];
        assert!(map.validate_node_ids(&valid_ids).is_ok());
    }

    #[test]
    fn test_validate_node_ids_failure() {
        let map = LearningMapDraft {
            learning_order: vec![LearningOrderItem {
                order: 1,
                node_id: "node-999".to_string(),
                rationale: "Start".to_string(),
            }],
            core_insights: vec![],
            unresolved_questions: vec![],
        };

        let valid_ids = vec!["node-1".to_string()];
        let result = map.validate_node_ids(&valid_ids);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("node-999"));
    }

    #[test]
    fn test_validate_content_success() {
        let map = LearningMapDraft {
            learning_order: vec![LearningOrderItem {
                order: 1,
                node_id: "node-1".to_string(),
                rationale: "Start".to_string(),
            }],
            core_insights: vec![CoreInsight {
                title: "Insight".to_string(),
                content: "Content".to_string(),
                source_node_ids: vec!["node-1".to_string()],
            }],
            unresolved_questions: vec![],
        };

        assert!(map.validate_content().is_ok());
    }

    #[test]
    fn test_validate_content_empty_learning_order() {
        let map = LearningMapDraft {
            learning_order: vec![],
            core_insights: vec![CoreInsight {
                title: "Insight".to_string(),
                content: "Content".to_string(),
                source_node_ids: vec!["node-1".to_string()],
            }],
            unresolved_questions: vec![],
        };

        let result = map.validate_content();
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("learning_order is empty"));
    }

    #[test]
    fn test_validate_content_empty_insights() {
        let map = LearningMapDraft {
            learning_order: vec![LearningOrderItem {
                order: 1,
                node_id: "node-1".to_string(),
                rationale: "Start".to_string(),
            }],
            core_insights: vec![],
            unresolved_questions: vec![],
        };

        let result = map.validate_content();
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("core_insights is empty"));
    }

    #[test]
    fn test_validate_content_insight_without_sources() {
        let map = LearningMapDraft {
            learning_order: vec![LearningOrderItem {
                order: 1,
                node_id: "node-1".to_string(),
                rationale: "Start".to_string(),
            }],
            core_insights: vec![CoreInsight {
                title: "Bad Insight".to_string(),
                content: "Content".to_string(),
                source_node_ids: vec![],
            }],
            unresolved_questions: vec![],
        };

        let result = map.validate_content();
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("has no source nodes"));
    }
}
