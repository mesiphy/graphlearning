use serde::{Deserialize, Serialize};

/// Session status
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
#[allow(dead_code)] // Will be used in P1-04 and later
pub enum SessionStatus {
    Active,
    Organized,
    Archived,
}

/// Learning session data structure
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)] // Will be used in P1-04 and later
pub struct LearningSession {
    pub schema_version: u32,
    pub id: String,
    pub title: String,
    pub root_node_id: String,
    pub created_at: String,
    pub updated_at: String,
    pub status: SessionStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_note_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub summary_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub latest_canvas_path: Option<String>,
}

impl LearningSession {
    /// Create a new learning session
    #[allow(dead_code)] // Will be used in P1-04 and later
    pub fn new(id: String, title: String, root_node_id: String) -> Self {
        let now = chrono::Utc::now().to_rfc3339();
        Self {
            schema_version: 1,
            id,
            title,
            root_node_id,
            created_at: now.clone(),
            updated_at: now,
            status: SessionStatus::Active,
            source_note_path: None,
            summary_path: None,
            latest_canvas_path: None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_session_creation() {
        let session = LearningSession::new(
            "session-123".to_string(),
            "Test Session".to_string(),
            "node-root".to_string(),
        );

        assert_eq!(session.schema_version, 1);
        assert_eq!(session.id, "session-123");
        assert_eq!(session.title, "Test Session");
        assert_eq!(session.root_node_id, "node-root");
        assert_eq!(session.status, SessionStatus::Active);
        assert!(session.source_note_path.is_none());
    }

    #[test]
    fn test_session_serialization() {
        let session = LearningSession::new(
            "session-456".to_string(),
            "Serialization Test".to_string(),
            "node-abc".to_string(),
        );

        let json = serde_json::to_string(&session).expect("Failed to serialize");
        assert!(json.contains("\"schemaVersion\":1"));
        assert!(json.contains("\"id\":\"session-456\""));
        assert!(json.contains("\"status\":\"active\""));
    }

    #[test]
    fn test_session_deserialization() {
        let json = r#"{
            "schemaVersion": 1,
            "id": "session-789",
            "title": "Deserialization Test",
            "rootNodeId": "node-xyz",
            "createdAt": "2026-08-13T10:00:00Z",
            "updatedAt": "2026-08-13T10:30:00Z",
            "status": "active"
        }"#;

        let session: LearningSession = serde_json::from_str(json).expect("Failed to deserialize");
        assert_eq!(session.schema_version, 1);
        assert_eq!(session.id, "session-789");
        assert_eq!(session.title, "Deserialization Test");
        assert_eq!(session.status, SessionStatus::Active);
    }

    #[test]
    fn test_session_round_trip() {
        let original = LearningSession::new(
            "session-round".to_string(),
            "Round Trip Test".to_string(),
            "node-round".to_string(),
        );

        let json = serde_json::to_string(&original).expect("Failed to serialize");
        let deserialized: LearningSession =
            serde_json::from_str(&json).expect("Failed to deserialize");

        assert_eq!(original.id, deserialized.id);
        assert_eq!(original.title, deserialized.title);
        assert_eq!(original.status, deserialized.status);
    }
}
