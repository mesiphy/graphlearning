import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/core';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';
import AppIcon from './AppIcon';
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
  const sessions = useSessionStore((state) => state.sessions);
  const loading = useSessionStore((state) => state.loading);
  const error = useSessionStore((state) => state.error);
  const currentSessionId = useSessionStore((state) => state.currentSessionId);
  const loadSessions = useSessionStore((state) => state.loadSessions);
  const selectSession = useSessionStore((state) => state.selectSession);
  const clearError = useSessionStore((state) => state.clearError);
  const visibleNodeCount = useNodeStore((state) => state.nodes.length);

  // Separate state for node counts
  const [sessionCounts, setSessionCounts] = useState<SessionWithCount[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [sessionQuery, setSessionQuery] = useState('');
  const visibleSessions = sessions.filter((session) =>
    session.title.toLocaleLowerCase().includes(sessionQuery.trim().toLocaleLowerCase())
  );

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
        <p>正在加载会话...</p>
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
          重试
        </button>
      </div>
    );
  }

  return (
    <div className="session-list">
      <div className="session-list-header">
        <h2>学习会话</h2>
        <button className="new-session-button" onClick={handleNewSession} aria-label="新建会话">
          <AppIcon name="plus" size={17} />
        </button>
      </div>

      <label className="session-search">
        <AppIcon name="search" size={15} />
        <span className="sr-only">搜索会话</span>
        <input
          type="search"
          placeholder="搜索会话"
          value={sessionQuery}
          onChange={(event) => setSessionQuery(event.target.value)}
        />
      </label>

      <div className="session-list-content">
        {sessions.length === 0 ? (
          <div className="empty-sessions">
            <p>还没有学习会话</p>
            <button className="primary-button" onClick={handleNewSession}>
              创建第一个会话
            </button>
          </div>
        ) : visibleSessions.length === 0 ? (
          <div className="empty-sessions compact">
            <p>没有匹配的会话</p>
          </div>
        ) : (
          visibleSessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              nodeCount={getNodeCount(session.id)}
              active={session.id === currentSessionId}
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
