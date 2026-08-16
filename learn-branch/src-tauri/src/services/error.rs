use thiserror::Error;

/// Errors that can occur when interacting with AI services
#[derive(Error, Debug, Clone)]
pub enum DeepSeekError {
    #[error("API request failed: {0}")]
    RequestFailed(String),

    #[error("Rate limit exceeded (429). Retry after: {retry_after:?}")]
    RateLimitExceeded { retry_after: Option<u64> },

    #[error("Authentication failed: {0}")]
    AuthenticationFailed(String),

    #[error("Invalid request: {0}")]
    InvalidRequest(String),

    #[error("Network error: {0}")]
    NetworkError(String),

    #[error("Timeout: request took longer than {timeout_seconds}s")]
    Timeout { timeout_seconds: u64 },

    #[error("JSON parse error: {0}")]
    JsonParseError(String),

    #[error("Invalid response: {0}")]
    InvalidResponse(String),

    #[error("API error: {code} - {message}")]
    ApiError { code: String, message: String },

    #[error("Maximum retry attempts ({max_attempts}) exceeded")]
    MaxRetriesExceeded { max_attempts: u32 },
}

impl From<reqwest::Error> for DeepSeekError {
    fn from(err: reqwest::Error) -> Self {
        if err.is_timeout() {
            DeepSeekError::Timeout {
                timeout_seconds: 30,
            }
        } else if err.is_connect() {
            DeepSeekError::NetworkError(format!("Connection failed: {}", err))
        } else if err.is_status() {
            let status = err.status().unwrap();
            match status.as_u16() {
                401 => DeepSeekError::AuthenticationFailed("Invalid API key".to_string()),
                429 => DeepSeekError::RateLimitExceeded { retry_after: None },
                400 => DeepSeekError::InvalidRequest(err.to_string()),
                _ => DeepSeekError::RequestFailed(format!("HTTP {}: {}", status, err)),
            }
        } else {
            DeepSeekError::NetworkError(err.to_string())
        }
    }
}

impl From<serde_json::Error> for DeepSeekError {
    fn from(err: serde_json::Error) -> Self {
        DeepSeekError::JsonParseError(err.to_string())
    }
}
