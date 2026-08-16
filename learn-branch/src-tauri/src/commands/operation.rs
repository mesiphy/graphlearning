use std::collections::HashSet;
use std::sync::Mutex;

pub const MAX_SESSION_NODES: usize = 50;

/// Serializes long-running mutations for one session while allowing different
/// sessions to progress independently.
#[derive(Default)]
pub struct SessionOperationState {
    active_sessions: Mutex<HashSet<String>>,
}

impl SessionOperationState {
    pub fn try_acquire(&self, session_id: &str) -> Result<SessionOperationGuard<'_>, String> {
        let mut active_sessions = self
            .active_sessions
            .lock()
            .map_err(|_| "Session operation lock is poisoned".to_string())?;

        if !active_sessions.insert(session_id.to_string()) {
            return Err(format!(
                "Another operation is already running for session {session_id}"
            ));
        }

        Ok(SessionOperationGuard {
            state: self,
            session_id: session_id.to_string(),
        })
    }
}

pub struct SessionOperationGuard<'a> {
    state: &'a SessionOperationState,
    session_id: String,
}

impl Drop for SessionOperationGuard<'_> {
    fn drop(&mut self) {
        if let Ok(mut active_sessions) = self.state.active_sessions.lock() {
            active_sessions.remove(&self.session_id);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_operations_for_the_same_session() {
        let state = SessionOperationState::default();
        let guard = state.try_acquire("session-1").unwrap();

        assert!(state.try_acquire("session-1").is_err());
        assert!(state.try_acquire("session-2").is_ok());

        drop(guard);
        assert!(state.try_acquire("session-1").is_ok());
    }
}
