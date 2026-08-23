use super::error::DeepSeekError;
use serde::{Deserialize, Serialize};
use std::time::Duration;

const DEEPSEEK_API_URL: &str = "https://api.deepseek.com/v1/chat/completions";
const REQUEST_TIMEOUT_SECS: u64 = 120;
const MAX_RETRY_ATTEMPTS: u32 = 3;
const INITIAL_RETRY_DELAY_MS: u64 = 1000;

/// Chat message for DeepSeek API
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

/// Token usage statistics from API response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TokenUsage {
    pub prompt_tokens: u32,
    pub completion_tokens: u32,
    pub total_tokens: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub prompt_cache_hit_tokens: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub prompt_cache_miss_tokens: Option<u32>,
}

/// Response from DeepSeek API
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatResponse {
    pub id: String,
    pub model: String,
    pub choices: Vec<ChatChoice>,
    pub usage: TokenUsage,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatChoice {
    pub index: u32,
    pub message: ChatMessage,
    pub finish_reason: String,
}

/// DeepSeek API client
pub struct DeepSeekClient {
    api_key: String,
    client: reqwest::Client,
}

impl std::fmt::Debug for DeepSeekClient {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("DeepSeekClient")
            .field("api_key", &"[REDACTED]")
            .finish_non_exhaustive()
    }
}

pub(crate) fn authorized_deepseek_post(
    client: &reqwest::Client,
    api_key: &str,
) -> reqwest::RequestBuilder {
    client.post(DEEPSEEK_API_URL).bearer_auth(api_key)
}

impl DeepSeekClient {
    /// Create a new DeepSeek client with the given API key
    pub fn new(api_key: String) -> Result<Self, DeepSeekError> {
        if api_key.is_empty() {
            return Err(DeepSeekError::AuthenticationFailed(
                "API key is empty".to_string(),
            ));
        }

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
            .build()
            .map_err(|e| DeepSeekError::NetworkError(e.to_string()))?;

        Ok(Self { api_key, client })
    }

    /// Send a chat completion request to DeepSeek API
    ///
    /// # Arguments
    /// * `model` - Model name (e.g., "deepseek-chat" or "deepseek-reasoner")
    /// * `messages` - Conversation history
    /// * `temperature` - Sampling temperature (0.0 to 2.0)
    ///
    /// # Returns
    /// ChatResponse with generated message and token usage
    pub async fn chat(
        &self,
        model: &str,
        messages: Vec<ChatMessage>,
        temperature: Option<f32>,
    ) -> Result<ChatResponse, DeepSeekError> {
        let mut attempts = 0;
        let mut last_error = None;

        while attempts < MAX_RETRY_ATTEMPTS {
            match self.send_request(model, &messages, temperature).await {
                Ok(response) => return Ok(response),
                Err(e) => {
                    attempts += 1;
                    last_error = Some(e.clone());

                    // Check if we should retry
                    if attempts < MAX_RETRY_ATTEMPTS && self.should_retry(&e) {
                        let retry_delay = self.calculate_retry_delay(attempts);
                        tokio::time::sleep(retry_delay).await;
                        continue;
                    } else {
                        return Err(e);
                    }
                }
            }
        }

        Err(last_error.unwrap_or(DeepSeekError::MaxRetriesExceeded {
            max_attempts: MAX_RETRY_ATTEMPTS,
        }))
    }

    /// Send a single HTTP request to the API
    async fn send_request(
        &self,
        model: &str,
        messages: &[ChatMessage],
        temperature: Option<f32>,
    ) -> Result<ChatResponse, DeepSeekError> {
        let mut request_body = serde_json::json!({
            "model": model,
            "messages": messages,
        });

        if let Some(temp) = temperature {
            request_body["temperature"] = serde_json::json!(temp);
        }

        let result = authorized_deepseek_post(&self.client, &self.api_key)
            .header("Content-Type", "application/json")
            .json(&request_body)
            .send()
            .await;

        match result {
            Ok(response) => {
                let status = response.status();

                // Handle rate limiting
                if status.as_u16() == 429 {
                    return Err(DeepSeekError::RateLimitExceeded { retry_after: None });
                }

                // Handle other HTTP errors
                if !status.is_success() {
                    let error_text = response.text().await.unwrap_or_default();
                    return Err(self.parse_api_error(status.as_u16(), &error_text));
                }

                // Parse successful response
                let response_text = response.text().await.map_err(|e| {
                    DeepSeekError::NetworkError(format!("Failed to read response: {}", e))
                })?;

                let chat_response: ChatResponse = serde_json::from_str(&response_text)?;

                // Validate response structure
                if chat_response.choices.is_empty() {
                    return Err(DeepSeekError::InvalidResponse(
                        "No choices in response".to_string(),
                    ));
                }

                Ok(chat_response)
            }
            Err(e) => Err(DeepSeekError::from(e)),
        }
    }

    /// Check if an error should trigger a retry
    fn should_retry(&self, error: &DeepSeekError) -> bool {
        matches!(
            error,
            DeepSeekError::NetworkError(_)
                | DeepSeekError::Timeout { .. }
                | DeepSeekError::RateLimitExceeded { .. }
                | DeepSeekError::RequestFailed(_)
        )
    }

    /// Calculate exponential backoff delay
    fn calculate_retry_delay(&self, attempt: u32) -> Duration {
        let delay_ms = INITIAL_RETRY_DELAY_MS * 2_u64.pow(attempt);
        Duration::from_millis(delay_ms.min(10000)) // Cap at 10 seconds
    }

    /// Parse API error response
    fn parse_api_error(&self, status_code: u16, error_text: &str) -> DeepSeekError {
        // Try to parse structured error
        if let Ok(error_json) = serde_json::from_str::<serde_json::Value>(error_text) {
            if let Some(error_obj) = error_json.get("error") {
                let code = error_obj
                    .get("code")
                    .and_then(|c| c.as_str())
                    .unwrap_or("unknown");
                let message = error_obj
                    .get("message")
                    .and_then(|m| m.as_str())
                    .unwrap_or("Unknown error");

                return DeepSeekError::ApiError {
                    code: code.to_string(),
                    message: message.to_string(),
                };
            }
        }

        // Fallback to status code mapping
        match status_code {
            401 => DeepSeekError::AuthenticationFailed("Invalid API key".to_string()),
            400 => DeepSeekError::InvalidRequest(error_text.to_string()),
            429 => DeepSeekError::RateLimitExceeded { retry_after: None },
            500..=599 => DeepSeekError::RequestFailed(format!(
                "Server error {}: {}",
                status_code, error_text
            )),
            _ => DeepSeekError::RequestFailed(format!("HTTP {}: {}", status_code, error_text)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_client_creation() {
        let client = DeepSeekClient::new("test-key".to_string());
        assert!(client.is_ok());
    }

    #[test]
    fn debug_output_redacts_api_key() {
        let secret = ["sensitive", "debug", "credential", "7f09"].join("-");
        let client = DeepSeekClient::new(secret.clone()).unwrap();
        let output = format!("{client:?}");

        assert!(output.contains("[REDACTED]"));
        assert!(!output.contains(&secret));
    }

    #[test]
    fn authorization_header_is_sensitive_and_redacted_from_debug_output() {
        let secret = ["sensitive", "header", "credential", "52c1"].join("-");
        let request = authorized_deepseek_post(&reqwest::Client::new(), &secret)
            .build()
            .unwrap();
        let authorization = request
            .headers()
            .get(reqwest::header::AUTHORIZATION)
            .unwrap();

        assert!(authorization.is_sensitive());
        assert!(!format!("{request:?}").contains(&secret));
    }

    #[test]
    fn test_empty_api_key() {
        let client = DeepSeekClient::new("".to_string());
        assert!(client.is_err());
        match client.unwrap_err() {
            DeepSeekError::AuthenticationFailed(msg) => {
                assert!(msg.contains("empty"));
            }
            _ => panic!("Expected AuthenticationFailed error"),
        }
    }

    #[test]
    fn test_chat_message_serialization() {
        let msg = ChatMessage {
            role: "user".to_string(),
            content: "Hello".to_string(),
        };

        let json = serde_json::to_string(&msg).unwrap();
        assert!(json.contains("\"role\":\"user\""));
        assert!(json.contains("\"content\":\"Hello\""));
    }

    #[test]
    fn test_token_usage_deserialization() {
        let json = r#"{
            "prompt_tokens": 10,
            "completion_tokens": 20,
            "total_tokens": 30,
            "prompt_cache_hit_tokens": 5,
            "prompt_cache_miss_tokens": 5
        }"#;

        let usage: TokenUsage = serde_json::from_str(json).unwrap();
        assert_eq!(usage.prompt_tokens, 10);
        assert_eq!(usage.completion_tokens, 20);
        assert_eq!(usage.total_tokens, 30);
        assert_eq!(usage.prompt_cache_hit_tokens, Some(5));
        assert_eq!(usage.prompt_cache_miss_tokens, Some(5));
    }

    #[test]
    fn test_chat_response_deserialization() {
        let json = r#"{
            "id": "chatcmpl-123",
            "model": "deepseek-chat",
            "choices": [{
                "index": 0,
                "message": {
                    "role": "assistant",
                    "content": "Hello! How can I help you?"
                },
                "finish_reason": "stop"
            }],
            "usage": {
                "prompt_tokens": 10,
                "completion_tokens": 8,
                "total_tokens": 18
            }
        }"#;

        let response: ChatResponse = serde_json::from_str(json).unwrap();
        assert_eq!(response.id, "chatcmpl-123");
        assert_eq!(response.model, "deepseek-chat");
        assert_eq!(response.choices.len(), 1);
        assert_eq!(response.choices[0].message.role, "assistant");
        assert_eq!(response.usage.prompt_tokens, 10);
    }

    #[tokio::test]
    async fn test_retry_delay_calculation() {
        let client = DeepSeekClient::new("test-key".to_string()).unwrap();

        let delay0 = client.calculate_retry_delay(0);
        let delay1 = client.calculate_retry_delay(1);
        let delay2 = client.calculate_retry_delay(2);

        assert_eq!(delay0.as_millis(), 1000);
        assert_eq!(delay1.as_millis(), 2000);
        assert_eq!(delay2.as_millis(), 4000);
    }
}
