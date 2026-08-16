import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { open } from '@tauri-apps/plugin-dialog';
import { getConfig, setVaultPath } from '../services/config';

/**
 * Welcome page shown when no vault is configured
 * Allows user to select or create a vault
 */
export default function WelcomePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkVaultPath = async () => {
    try {
      const config = await getConfig();
      if (config.vaultPath) {
        // Vault already configured, redirect to sessions
        navigate('/sessions');
      }
    } catch (error) {
      console.error('Failed to get vault path:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkVaultPath();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSelectVault() {
    try {
      setError(null);

      // Open directory picker dialog
      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Select Vault Folder',
      });

      if (selected && typeof selected === 'string') {
        // Set the vault path
        await setVaultPath(selected);

        // Navigate to sessions page
        navigate('/sessions');
      }
    } catch (err) {
      console.error('Failed to select vault:', err);
      setError(err instanceof Error ? err.message : 'Failed to select vault folder');
    }
  }

  if (loading) {
    return (
      <div className="welcome-page loading">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="welcome-page">
      <div className="welcome-content">
        <h1>Welcome to LearnBranch</h1>
        <p>A conversation branching and knowledge convergence learning tool</p>

        {error && (
          <div className="error-message" style={{ color: 'red', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <div className="welcome-actions">
          <button className="primary-button" onClick={handleSelectVault}>
            Select Vault Folder
          </button>
          <button className="secondary-button" onClick={handleSelectVault}>
            Create New Vault
          </button>
        </div>

        <div className="welcome-hint">
          <p>Choose a folder where your learning sessions will be stored.</p>
          <p style={{ fontSize: '0.9em', color: '#666' }}>
            You can select an existing folder or create a new empty folder.
          </p>
        </div>
      </div>
    </div>
  );
}
