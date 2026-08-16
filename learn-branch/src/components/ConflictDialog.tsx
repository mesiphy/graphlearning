import { useState } from 'react';

interface ConflictDialogProps {
  message: string;
  onReload: () => Promise<void>;
  onClose: () => void;
}

export default function ConflictDialog({ message, onReload, onClose }: ConflictDialogProps) {
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      await onReload();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dialog-overlay" role="presentation">
      <div className="dialog-content" role="alertdialog" aria-modal="true">
        <div className="dialog-header">
          <h2>File changed outside LearnBranch</h2>
        </div>
        <div className="dialog-body">
          <p>
            LearnBranch stopped the write to preserve the newer file. Reload the Vault before
            retrying this operation.
          </p>
          <div className="error-message">{message}</div>
        </div>
        <div className="dialog-footer">
          <button type="button" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="button" className="primary-button" onClick={reload} disabled={loading}>
            {loading ? 'Reloading…' : 'Reload external changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
