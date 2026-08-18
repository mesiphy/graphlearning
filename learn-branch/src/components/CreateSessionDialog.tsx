import { useState } from 'react';
import { createPortal } from 'react-dom';
import { createLearningSession } from '../services/ai';
import { useSessionStore } from '../stores/sessionStore';

interface CreateSessionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (sessionId: string) => void;
}

export default function CreateSessionDialog({
  isOpen,
  onClose,
  onSuccess,
}: CreateSessionDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rootQuestion, setRootQuestion] = useState('');
  const [model, setModel] = useState('deepseek-chat');
  const [thinkingEnabled, setThinkingEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { addSession } = useSessionStore();

  const reset = () => {
    setTitle('');
    setDescription('');
    setRootQuestion('');
    setModel('deepseek-chat');
    setThinkingEnabled(false);
    setError(null);
  };

  const handleClose = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !rootQuestion.trim()) {
      setError('Title and root question are required.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await createLearningSession({
        title: title.trim(),
        description: description.trim(),
        question: rootQuestion.trim(),
        model,
        thinkingEnabled,
      });
      addSession(response.session);
      onSuccess(response.session.id);
      reset();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="dialog-overlay" onClick={handleClose} role="presentation">
      <div
        className="dialog-content"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-session-title"
      >
        <div className="dialog-header">
          <h2 id="create-session-title">Create Learning Session</h2>
          <button className="close-button" onClick={handleClose} aria-label="Close">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="dialog-body">
            <div className="form-group">
              <label htmlFor="session-title">Title *</label>
              <input
                id="session-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                disabled={loading}
                autoFocus
              />
            </div>
            <div className="form-group">
              <label htmlFor="session-description">Description</label>
              <textarea
                id="session-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="root-question">Root question *</label>
              <textarea
                id="root-question"
                value={rootQuestion}
                onChange={(event) => setRootQuestion(event.target.value)}
                rows={4}
                disabled={loading}
              />
              <p className="form-hint">
                The session is saved before AI generation, so a failed answer can be retried.
              </p>
            </div>
            <div className="form-group">
              <label htmlFor="session-model">Model</label>
              <select
                id="session-model"
                value={model}
                onChange={(event) => setModel(event.target.value)}
                disabled={loading}
              >
                <option value="deepseek-chat">deepseek-chat</option>
                <option value="deepseek-reasoner">deepseek-reasoner</option>
              </select>
            </div>
            <label className="checkbox-label" htmlFor="session-thinking">
              <input
                id="session-thinking"
                type="checkbox"
                checked={thinkingEnabled}
                onChange={(event) => setThinkingEnabled(event.target.checked)}
                disabled={loading}
              />
              Enable thinking mode
            </label>
            {error && <div className="error-message">{error}</div>}
          </div>

          <div className="dialog-footer">
            <button type="button" onClick={handleClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="primary-button" disabled={loading}>
              {loading ? 'Creating…' : 'Create Session'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
