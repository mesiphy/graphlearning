import { LearningSession } from '../types';
import AppIcon from './AppIcon';

interface SessionCardProps {
  session: LearningSession;
  nodeCount: number;
  active?: boolean;
  onClick: () => void;
}

/**
 * Session card component - displays a single session
 */
export default function SessionCard({
  session,
  nodeCount,
  active = false,
  onClick,
}: SessionCardProps) {
  const statusColors = {
    active: 'var(--accent-primary)',
    organized: 'var(--accent-muted)',
    archived: 'var(--text-tertiary)',
  };

  const statusLabels = {
    active: '进行中',
    organized: '已整理',
    archived: '已归档',
  };

  return (
    <button
      type="button"
      className={`session-card${active ? ' active' : ''}`}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
    >
      <div className="session-card-header">
        <h3 className="session-title">{session.title}</h3>
        <span className="status-badge" style={{ backgroundColor: statusColors[session.status] }}>
          {statusLabels[session.status]}
        </span>
      </div>

      <div className="session-meta">
        <div className="meta-item">
          <AppIcon name="calendar" size={14} />
          <span className="meta-text">{new Date(session.createdAt).toLocaleDateString()}</span>
        </div>
        <div className="meta-item">
          <AppIcon name="hash" size={14} />
          <span className="meta-text">{nodeCount} 个节点</span>
        </div>
      </div>
    </button>
  );
}
