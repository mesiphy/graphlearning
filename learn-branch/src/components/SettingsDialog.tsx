import { useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import {
  clearApiKey,
  getConfig,
  setApiKey,
  setVaultPath,
  testApiConnection,
} from '../services/config';

interface SettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onVaultChanged?: (path: string) => void;
}

export default function SettingsDialog({ isOpen, onClose, onVaultChanged }: SettingsDialogProps) {
  const [vaultPath, setVaultPathValue] = useState('');
  const [apiKey, setApiKeyValue] = useState('');
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void getConfig()
      .then((config) => {
        if (cancelled) return;
        setVaultPathValue(config.vaultPath ?? '');
        setApiKeyConfigured(config.apiKeyConfigured);
        setApiKeyValue('');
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
    <div className="dialog-overlay" onClick={onClose} role="presentation">
      <div
        className="dialog-content"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="dialog-header">
          <h2 id="settings-title">Settings</h2>
          <button className="close-button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="dialog-body">
          <div className="form-group">
            <label htmlFor="vault-path">Vault folder</label>
            <div className="settings-row">
              <input id="vault-path" value={vaultPath} readOnly />
              <button type="button" onClick={chooseVault} disabled={busy}>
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
              disabled={busy}
            />
            <p className="form-hint">
              Status: {apiKeyConfigured ? 'configured' : 'not configured'}. The key is never
              returned to the UI.
            </p>
          </div>

          <div className="settings-actions">
            <button type="button" onClick={saveKey} disabled={busy || !apiKey.trim()}>
              Save key
            </button>
            <button type="button" onClick={testConnection} disabled={busy || !apiKeyConfigured}>
              Test connection
            </button>
            <button type="button" onClick={removeKey} disabled={busy || !apiKeyConfigured}>
              Remove key
            </button>
          </div>

          {message && <div className="success-message">{message}</div>}
          {error && <div className="error-message">{error}</div>}
        </div>
        <div className="dialog-footer">
          <button type="button" onClick={onClose} disabled={busy}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
