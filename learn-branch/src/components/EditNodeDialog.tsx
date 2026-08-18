import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import type { LearningNode } from '../types';

interface EditNodeDialogProps {
  node: LearningNode;
  initialAnswer: string;
  isPendingDraft: boolean;
  onClose: () => void;
  onSave: (answerMarkdown: string, fileName?: string) => Promise<void>;
}

export default function EditNodeDialog({
  node,
  initialAnswer,
  isPendingDraft,
  onClose,
  onSave,
}: EditNodeDialogProps) {
  const [answerMarkdown, setAnswerMarkdown] = useState(initialAnswer);
  const [fileName, setFileName] = useState(node.noteFileName ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answerEditorRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setAnswerMarkdown(initialAnswer);
    setFileName(node.noteFileName ?? '');
    setError(null);
  }, [initialAnswer, node.id, node.noteFileName]);

  useLayoutEffect(() => {
    const editor = answerEditorRef.current;
    if (!editor) return;
    editor.style.height = 'auto';
    editor.style.height = `${Math.max(420, editor.scrollHeight)}px`;
  }, [answerMarkdown]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError(null);
    try {
      await onSave(answerMarkdown, fileName.trim() || undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存节点失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="dialog-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div className="dialog-content node-editor-dialog" role="dialog" aria-modal="true">
        <form onSubmit={handleSubmit}>
          <div className="dialog-header">
            <div>
              <h2>{isPendingDraft ? '审核 AI 草稿' : '编辑节点'}</h2>
              <p className="dialog-subtitle">
                {isPendingDraft
                  ? '此回答尚未写入 Obsidian，确认保存后才会成为笔记正文。'
                  : '保存后将更新 Obsidian 中对应的节点笔记。'}
              </p>
            </div>
            <button
              type="button"
              className="close-button"
              onClick={onClose}
              disabled={saving}
              aria-label="关闭编辑器"
            >
              ×
            </button>
          </div>

          <div className="dialog-body node-editor-body">
            {error && <div className="error-message">{error}</div>}
            <div className="form-group node-file-name-control">
              <label htmlFor="node-file-name">保存文件名称（可选）</label>
              <input
                id="node-file-name"
                value={fileName}
                onChange={(event) => setFileName(event.target.value)}
                placeholder={`${node.question}.md`}
                disabled={saving}
                maxLength={100}
              />
              <span className="form-hint">
                留空时保留现有文件名；填写后会保存为便于在 Obsidian 中识别的 Markdown 文件。
              </span>
            </div>
            <div className="node-answer-editor-scroll">
              <div className="node-answer-editor-grid">
                <div className="node-editor-pane">
                  <label htmlFor="node-answer">Markdown 回答</label>
                  <textarea
                    ref={answerEditorRef}
                    id="node-answer"
                    value={answerMarkdown}
                    onChange={(event) => setAnswerMarkdown(event.target.value)}
                    disabled={saving}
                    spellCheck="false"
                    autoFocus
                  />
                </div>
                <div className="node-editor-pane">
                  <span className="node-editor-label">实时预览</span>
                  <div className="node-editor-preview markdown-body">
                    {answerMarkdown.trim() ? (
                      <ReactMarkdown>{answerMarkdown}</ReactMarkdown>
                    ) : (
                      <p className="empty-preview">回答为空</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="dialog-footer">
            <button type="button" onClick={onClose} disabled={saving}>
              取消
            </button>
            <button type="submit" className="primary-button" disabled={saving}>
              {saving ? '保存中...' : '保存到 Obsidian'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
