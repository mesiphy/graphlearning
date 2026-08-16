import { LearningSession } from '../types';

interface SessionCardProps {
  session: LearningSession;
  nodeCount: number;
  onClick: () => void;
}

/**
 * Session card component - displays a single session
 */
export default function SessionCard({ session, nodeCount, onClick }: SessionCardProps) {
  const statusColors = {
    active: 'var(--accent-primary)',
    organized: 'var(--accent-muted)',
    archived: 'var(--text-tertiary)',
  };

  const statusLabels = {
    active: 'Active',
    organized: 'Organized',
    archived: 'Archived',
  };

  return (
    <div className="session-card" onClick={onClick}>
      <div className="session-card-header">
        <h3 className="session-title">{session.title}</h3>
        <span className="status-badge" style={{ backgroundColor: statusColors[session.status] }}>
          {statusLabels[session.status]}
        </span>
      </div>

      <div className="session-meta">
        <div className="meta-item">
          <span className="meta-icon">📅</span>
          <span className="meta-text">{new Date(session.createdAt).toLocaleDateString()}</span>
        </div>
        <div className="meta-item">
          <span className="meta-icon">🔢</span>
          <span className="meta-text">{nodeCount} nodes</span>
        </div>
      </div>
    </div>
  );
}
