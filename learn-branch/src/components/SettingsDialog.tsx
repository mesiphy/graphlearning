import { useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import {
  clearApiKey,
  getConfig,
  setApiKey,
  setVaultPath,
  testApiConnection,
} from '../services/config';
import type { AppTheme } from '../services/config';
import { useTheme } from '../theme/ThemeProvider';
import LegacyImportPanel from './LegacyImportPanel';

interface SettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onVaultChanged?: (path: string) => void;
  onImported?: () => void | Promise<void>;
}

export default function SettingsDialog({
  isOpen,
  onClose,
  onVaultChanged,
  onImported,
}: SettingsDialogProps) {
  const { theme, setTheme } = useTheme();
  const [vaultPath, setVaultPathValue] = useState('');
  const [apiKey, setApiKeyValue] = useState('');
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialogBusy = busy || importBusy;

  useEffect(() => {
    setApiKeyValue('');
    if (!isOpen) return;
    let cancelled = false;
    void getConfig()
      .then((config) => {
        if (cancelled) return;
        setVaultPathValue(config.vaultPath ?? '');
        setApiKeyConfigured(config.apiKeyConfigured);
        setMessage(null);
        setError(null);
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  const closeDialog = () => {
    setApiKeyValue('');
    onClose();
  };

  const chooseVault = async () => {
    const selected = await open({
      directory: true,
      multiple: false,
      title: 'Select Vault Folder',
    });
    if (typeof selected !== 'string') return;

    await run(async () => {
      await setVaultPath(selected);
      setVaultPathValue(selected);
      setMessage('Vault updated.');
      onVaultChanged?.(selected);
    });
  };

  const chooseTheme = (nextTheme: AppTheme) => {
    if (nextTheme === theme) return;
    void run(async () => {
      await setTheme(nextTheme);
      setMessage(nextTheme === 'watercolor' ? '已切换到水彩纸主题。' : '已切换到深色主题。');
    });
  };

  const saveKey = () =>
    run(async () => {
      await setApiKey(apiKey);
      setApiKeyValue('');
      setApiKeyConfigured(true);
      setMessage('API key saved in the operating system credential store.');
    });

  const removeKey = () =>
    run(async () => {
      await clearApiKey();
      setApiKeyValue('');
      setApiKeyConfigured(false);
      setMessage('API key removed.');
    });

  const testConnection = () =>
    run(async () => {
      await testApiConnection();
      setMessage('DeepSeek connection succeeded.');
    });

  if (!isOpen) return null;

  return (
    <div
      className="dialog-overlay"
      onClick={dialogBusy ? undefined : closeDialog}
      role="presentation"
    >
      <div
        className="dialog-content settings-dialog"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="dialog-header">
          <h2 id="settings-title">Settings</h2>
          <button
            className="close-button"
            onClick={closeDialog}
            aria-label="Close"
            disabled={dialogBusy}
          >
            ×
          </button>
        </div>
        <div className="dialog-body">
          <fieldset className="theme-picker">
            <legend>外观</legend>
            <p className="form-hint">选择适合当前阅读环境的界面主题。</p>
            <div className="theme-options">
              <label className={`theme-option${theme === 'watercolor' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="app-theme"
                  value="watercolor"
                  checked={theme === 'watercolor'}
                  onChange={() => chooseTheme('watercolor')}
                  disabled={dialogBusy}
                />
                <span className="theme-preview watercolor-preview" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="theme-option-copy">
                  <strong>水彩纸</strong>
                  <small>暖象牙纸面，蓝灰与杏桃晕染</small>
                </span>
              </label>

              <label className={`theme-option${theme === 'dark' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="app-theme"
                  value="dark"
                  checked={theme === 'dark'}
                  onChange={() => chooseTheme('dark')}
                  disabled={dialogBusy}
                />
                <span className="theme-preview dark-preview" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="theme-option-copy">
                  <strong>深色</strong>
                  <small>保留原有的深色学习工作区</small>
                </span>
              </label>
            </div>
          </fieldset>

          <div className="form-group">
            <label htmlFor="vault-path">Vault folder</label>
            <div className="settings-row">
              <input id="vault-path" value={vaultPath} readOnly />
              <button type="button" onClick={chooseVault} disabled={dialogBusy}>
                Browse…
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="api-key">DeepSeek API key</label>
            <input
              id="api-key"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKeyValue(event.target.value)}
              placeholder={apiKeyConfigured ? 'Configured — enter a new key to replace it' : 'sk-…'}
              autoComplete="off"
              disabled={dialogBusy}
            />
            <p className="form-hint">
              Status: {apiKeyConfigured ? 'configured' : 'not configured'}. The key is never
              returned to the UI.
            </p>
          </div>

          <div className="settings-actions">
            <button type="button" onClick={saveKey} disabled={dialogBusy || !apiKey.trim()}>
              Save key
            </button>
            <button
              type="button"
              onClick={testConnection}
              disabled={dialogBusy || !apiKeyConfigured}
            >
              Test connection
            </button>
            <button type="button" onClick={removeKey} disabled={dialogBusy || !apiKeyConfigured}>
              Remove key
            </button>
          </div>

          <LegacyImportPanel disabled={busy} onImported={onImported} onBusyChange={setImportBusy} />

          {message && <div className="success-message">{message}</div>}
          {error && <div className="error-message">{error}</div>}
        </div>
        <div className="dialog-footer">
          <button type="button" onClick={closeDialog} disabled={dialogBusy}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
