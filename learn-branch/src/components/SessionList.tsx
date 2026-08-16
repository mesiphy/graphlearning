import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/core';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';
import SessionCard from './SessionCard';
import CreateSessionDialog from './CreateSessionDialog';

interface SessionWithCount {
  sessionId: string;
  nodeCount: number;
}

/**
 * Session list component - displays all learning sessions
 */
export default function SessionList() {
  const navigate = useNavigate();
  const { sessions, loading, error, loadSessions, selectSession, clearError } = useSessionStore();
  const visibleNodeCount = useNodeStore((state) => state.nodes.length);

  // Separate state for node counts
  const [sessionCounts, setSessionCounts] = useState<SessionWithCount[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Refresh counts when sessions change or the open session gains/loses a node.
  useEffect(() => {
    const loadNodeCounts = async () => {
      if (sessions.length === 0) {
        setSessionCounts([]);
        return;
      }

      const counts = await Promise.all(
        sessions.map(async (session) => {
          try {
            const nodeCount = await invoke<number>('count_nodes', {
              sessionId: session.id,
            });
            return { sessionId: session.id, nodeCount };
          } catch (err) {
            console.error(`Failed to count nodes for session ${session.id}:`, err);
            return { sessionId: session.id, nodeCount: 0 };
          }
        })
      );

      setSessionCounts(counts);
    };

    loadNodeCounts();
  }, [sessions, visibleNodeCount]);

  const handleSessionClick = (sessionId: string) => {
    selectSession(sessionId);
    navigate(`/session/${sessionId}`);
  };

  const handleNewSession = () => {
    setIsDialogOpen(true);
  };

  const handleDialogClose = () => {
    setIsDialogOpen(false);
  };

  const handleSessionCreated = (sessionId: string) => {
    // Navigate to the new session
    selectSession(sessionId);
    navigate(`/session/${sessionId}`);
  };

  const getNodeCount = (sessionId: string): number => {
    return sessionCounts.find((sc) => sc.sessionId === sessionId)?.nodeCount ?? 0;
  };

  if (loading) {
    return (
      <div className="session-list loading">
        <p>Loading sessions...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="session-list error">
        <p>{error}</p>
        <button
          onClick={() => {
            clearError();
            loadSessions();
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="session-list">
      <div className="session-list-header">
        <h2>Sessions</h2>
        <button className="new-session-button" onClick={handleNewSession}>
          + New
        </button>
      </div>

      <div className="session-list-content">
        {sessions.length === 0 ? (
          <div className="empty-sessions">
            <p>No sessions yet</p>
            <button className="primary-button" onClick={handleNewSession}>
              Create First Session
            </button>
          </div>
        ) : (
          sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              nodeCount={getNodeCount(session.id)}
              onClick={() => handleSessionClick(session.id)}
            />
          ))
        )}
      </div>

      <CreateSessionDialog
        isOpen={isDialogOpen}
        onClose={handleDialogClose}
        onSuccess={handleSessionCreated}
      />
    </div>
  );
}
