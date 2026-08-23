import { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { importLegacySessions, scanLegacyImport } from '../services/data';
import type { LegacyImportPreview } from '../types';

interface LegacyImportPanelProps {
  disabled?: boolean;
  onImported?: () => void | Promise<void>;
  onBusyChange?: (busy: boolean) => void;
}

export default function LegacyImportPanel({
  disabled = false,
  onImported,
  onBusyChange,
}: LegacyImportPanelProps) {
  const [sourcePath, setSourcePath] = useState('');
  const [preview, setPreview] = useState<LegacyImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setWorking = (value: boolean) => {
    setBusy(value);
    onBusyChange?.(value);
  };

  const chooseAndScan = async () => {
    const selected = await open({
      directory: true,
      multiple: false,
      title: '选择旧版 LearnBranch 插件数据目录',
    });
    if (typeof selected !== 'string') return;

    setWorking(true);
    setMessage(null);
    setError(null);
    setPreview(null);
    try {
      const result = await scanLegacyImport(selected);
      setSourcePath(selected);
      setPreview(result);
    } catch (cause) {
      setSourcePath(selected);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setWorking(false);
    }
  };

  const executeImport = async () => {
    if (!preview?.canImport || preview.readySessionCount === 0) return;
    setWorking(true);
    setMessage(null);
    setError(null);
    try {
      const result = await importLegacySessions(sourcePath, preview.fingerprint);
      await onImported?.();
      const refreshed = await scanLegacyImport(sourcePath);
      setPreview(refreshed);
      setMessage(
        `已导入 ${result.importedSessionIds.length} 个会话、${result.importedNodeCount} 个节点。备份：${result.backupPath ?? '无需新建'}`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setWorking(false);
    }
  };

  const unavailable = disabled || busy;

  return (
    <section className="legacy-import-panel" aria-labelledby="legacy-import-title">
      <div className="legacy-import-heading">
        <div>
          <h3 id="legacy-import-title">旧插件数据导入</h3>
          <p className="form-hint">
            只读扫描旧版 <code>AI Learning/Sessions</code>，确认预览后先备份，再导入当前 Vault。
          </p>
        </div>
        <button type="button" onClick={chooseAndScan} disabled={unavailable}>
          {busy ? '处理中…' : '选择目录并扫描'}
        </button>
      </div>

      {sourcePath ? (
        <p className="legacy-import-source" title={sourcePath}>
          {sourcePath}
        </p>
      ) : null}

      {preview ? (
        <div className="legacy-import-preview" aria-live="polite">
          <div className="legacy-import-summary">
            <span>{preview.sessions.length} 个会话</span>
            <span>{preview.totalNodes} 个节点</span>
            <span>{preview.readySessionCount} 个待导入</span>
            {preview.alreadyImportedCount > 0 ? (
              <span>{preview.alreadyImportedCount} 个已导入</span>
            ) : null}
          </div>

          <ul className="legacy-session-preview-list" aria-label="旧插件会话预览">
            {preview.sessions.map((session) => (
              <li key={session.sessionId}>
                <div>
                  <strong>{session.title}</strong>
                  <small>
                    {session.nodeCount} 节点 · {session.outputCount} 输出
                  </small>
                </div>
                <span className={`legacy-import-status ${session.status}`}>
                  {session.status === 'ready' ? '待导入' : '已导入'}
                </span>
              </li>
            ))}
          </ul>

          {preview.issues.length > 0 ? (
            <ul className="legacy-import-issues" aria-label="导入检查问题">
              {preview.issues.map((issue, index) => (
                <li key={`${issue.code}-${issue.relativePath ?? index}`}>
                  <strong>{issue.code}</strong>
                  <span>{issue.message}</span>
                  {issue.relativePath ? <small>{issue.relativePath}</small> : null}
                </li>
              ))}
            </ul>
          ) : null}

          {preview.readySessionCount > 0 ? (
            <button
              type="button"
              className="legacy-import-confirm"
              onClick={executeImport}
              disabled={unavailable || !preview.canImport}
            >
              备份并导入 {preview.readySessionCount} 个会话
            </button>
          ) : preview.canImport ? (
            <p className="legacy-import-complete">该目录中的会话均已导入，无需重复写入。</p>
          ) : null}
        </div>
      ) : null}

      {message ? <div className="success-message">{message}</div> : null}
      {error ? <div className="error-message">{error}</div> : null}
    </section>
  );
}
