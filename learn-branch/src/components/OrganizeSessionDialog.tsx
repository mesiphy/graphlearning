import { useState } from 'react';
import { organizeSession, saveFailedOrganization } from '../services/organizer';
import type { LearningSession, OrganizeSessionResponse } from '../types';

interface OrganizeSessionDialogProps {
  session: LearningSession;
  onClose: () => void;
  onSuccess: (response: OrganizeSessionResponse) => void;
}

/**
 * Dialog for organizing a learning session into a structured summary
 * (P4-09)
 */
export default function OrganizeSessionDialog({
  session,
  onClose,
  onSuccess,
}: OrganizeSessionDialogProps) {
  const [model, setModel] = useState('deepseek-chat');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState('');

  const handleOrganize = async () => {
    setLoading(true);
    setError(null);
    setProgress('Analyzing session tree...');

    try {
      const response = await organizeSession({
        sessionId: session.id,
        model,
      });

      setProgress('Summary generated successfully!');
      setTimeout(() => {
        onSuccess(response);
        onClose();
      }, 1000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      setProgress('');

      // Save failed attempt for debugging
      try {
        await saveFailedOrganization(session.id, errorMessage, JSON.stringify(err, null, 2));
      } catch (saveErr) {
        console.error('Failed to save error log:', saveErr);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog-content" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <h2>Organize Session</h2>
          <button className="dialog-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="dialog-body">
          <p className="dialog-description">Generate a structured learning summary with:</p>
          <ul className="features-list">
            <li>📚 Recommended learning order</li>
            <li>💡 Core insights with sources</li>
            <li>❓ Unresolved questions</li>
          </ul>

          <div className="form-group">
            <label htmlFor="model-select">Model:</label>
            <select
              id="model-select"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={loading}
              className="model-select"
            >
              <option value="deepseek-chat">deepseek-chat</option>
              <option value="deepseek-reasoner">deepseek-reasoner</option>
            </select>
          </div>

          {progress && <div className="progress-message">{progress}</div>}

          {error && (
            <div className="error-message">
              <strong>Error:</strong> {error}
            </div>
          )}
        </div>

        <div className="dialog-footer">
          <button className="button-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button className="button-primary" onClick={handleOrganize} disabled={loading}>
            {loading ? 'Organizing...' : 'Organize'}
          </button>
        </div>
      </div>
    </div>
  );
}
