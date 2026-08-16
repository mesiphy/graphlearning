interface TopBarProps {
  vaultPath?: string;
  onVaultChange?: () => void;
  onSettings?: () => void;
}

/**
 * Top navigation bar
 * Shows app title, vault path, and settings button
 */
export default function TopBar({ vaultPath, onVaultChange, onSettings }: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <h1 className="app-title">LearnBranch</h1>
      </div>

      <div className="top-bar-center">
        {vaultPath && (
          <button
            className="vault-path-button"
            onClick={onVaultChange}
            title="Click to change vault"
          >
            <span className="vault-icon">📁</span>
            <span className="vault-path">{vaultPath}</span>
          </button>
        )}
      </div>

      <div className="top-bar-right">
        <button className="settings-button" onClick={onSettings} title="Settings">
          ⚙️
        </button>
      </div>
    </header>
  );
}
