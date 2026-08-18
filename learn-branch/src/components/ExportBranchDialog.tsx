import { useState } from 'react';

interface ExportBranchDialogProps {
  question: string;
  descendantCount: number;
  onClose: () => void;
  onConfirm: (fileName?: string) => Promise<void>;
}

/** Create one derived Obsidian note from the selected node and its descendants. */
export default function ExportBranchDialog({
  question,
  descendantCount,
  onClose,
  onConfirm,
}: ExportBranchDialogProps) {
  const [fileName, setFileName] = useState('');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (exporting) return;
    setExporting(true);
    setError(null);
    try {
      await onConfirm(fileName.trim() || undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '创建分支笔记失败');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="dialog-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !exporting) onClose();
      }}
    >
      <div className="dialog-content export-branch-dialog" role="dialog" aria-modal="true">
        <form onSubmit={handleSubmit}>
          <div className="dialog-header">
            <div>
              <h2>导出整个分支</h2>
              <p className="dialog-subtitle">
                将“{question}”及其 {descendantCount} 个后代节点合并为一份 Obsidian 笔记。
              </p>
            </div>
            <button
              type="button"
              className="close-button"
              onClick={onClose}
              disabled={exporting}
              aria-label="关闭分支导出弹窗"
            >
              ×
            </button>
          </div>

          <div className="dialog-body">
            <div className="form-group">
              <label htmlFor="branch-export-file-name">文件名称（可选）</label>
              <input
                id="branch-export-file-name"
                value={fileName}
                onChange={(event) => setFileName(event.target.value)}
                placeholder={`${question}-分支笔记.md`}
                disabled={exporting}
                autoFocus
                maxLength={100}
              />
              <span className="form-hint">
                留空会根据当前节点生成名称；重名文件会自动追加编号。文件保存到 outputs/branches/。
              </span>
            </div>
            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}
          </div>

          <div className="dialog-footer">
            <button type="button" onClick={onClose} disabled={exporting}>
              取消
            </button>
            <button type="submit" className="primary-button" disabled={exporting}>
              {exporting ? '正在创建…' : '创建分支笔记'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
