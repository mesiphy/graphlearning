import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import SessionList from '../components/SessionList';
import SettingsDialog from '../components/SettingsDialog';
import TopBar from '../components/TopBar';
import { useVaultSync } from '../hooks/useVaultSync';
import { getConfig } from '../services/config';
import { useSessionStore } from '../stores/sessionStore';

export default function SessionsPage() {
  const navigate = useNavigate();
  const [vaultPath, setVaultPath] = useState('');
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const syncError = useVaultSync(vaultPath);
  const loadSessions = useSessionStore((state) => state.loadSessions);

  useEffect(() => {
    let cancelled = false;
    void getConfig()
      .then((config) => {
        if (cancelled) return;
        if (!config.vaultPath) {
          navigate('/');
          return;
        }
        setVaultPath(config.vaultPath);
      })
      .catch(() => navigate('/'))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (loading) return <div className="loading-page">Loading…</div>;

  return (
    <div className="sessions-page">
      <TopBar
        vaultPath={vaultPath}
        onVaultChange={() => setSettingsOpen(true)}
        onSettings={() => setSettingsOpen(true)}
      />
      <MainLayout leftSidebar={<SessionList />}>
        {syncError && <div className="sync-error-banner">Vault sync failed: {syncError}</div>}
        <div className="welcome-prompt">
          <h2>Select a session to view the conversation map</h2>
          <p>Or create a new session to get started</p>
        </div>
      </MainLayout>
      <SettingsDialog
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onVaultChanged={setVaultPath}
        onImported={loadSessions}
      />
    </div>
  );
}
