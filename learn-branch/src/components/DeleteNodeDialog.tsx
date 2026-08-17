import { useEffect, useState } from 'react';

interface DeleteNodeDialogProps {
  question: string;
  descendantCount: number;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export default function DeleteNodeDialog({
  question,
  descendantCount,
  onClose,
  onConfirm,
}: DeleteNodeDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleting, onClose]);

  const handleConfirm = async () => {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '删除分支失败');
      setDeleting(false);
    }
  };

  const totalCount = descendantCount + 1;

  return (
    <div className="dialog-overlay" role="presentation">
      <div className="dialog-content delete-node-dialog" role="alertdialog" aria-modal="true">
        <div className="dialog-header">
          <h2>删除这个分支？</h2>
          <button
            type="button"
            className="close-button"
            onClick={onClose}
            disabled={deleting}
            aria-label="关闭删除确认"
          >
            ×
          </button>
        </div>
        <div className="dialog-body">
          {error && <div className="error-message">{error}</div>}
          <p className="delete-node-question">{question}</p>
          <p>
            将移除 {totalCount} 个节点
            {descendantCount > 0 ? `（当前节点及 ${descendantCount} 个后代节点）` : ''}。
          </p>
          <p className="delete-recovery-note">
            节点文件会移入 Vault 的隐藏恢复目录 <code>.learnbranch-trash</code>，不会立即永久销毁。
          </p>
        </div>
        <div className="dialog-footer">
          <button type="button" onClick={onClose} disabled={deleting}>
            取消
          </button>
          <button
            type="button"
            className="danger-button"
            onClick={handleConfirm}
            disabled={deleting}
          >
            {deleting ? '删除中...' : `删除 ${totalCount} 个节点`}
          </button>
        </div>
      </div>
    </div>
  );
}
