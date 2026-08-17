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
        <h1 className="app-title">
          <AppIcon name="network" size={20} />
          LearnBranch
        </h1>
      </div>

      <div className="top-bar-center">
        {vaultPath && (
          <button className="vault-path-button" onClick={onVaultChange} title="更改 Obsidian 仓库">
            <AppIcon name="folder" size={16} />
            <span className="vault-path">{vaultPath}</span>
          </button>
        )}
      </div>

      <div className="top-bar-right">
        <button className="settings-button" onClick={onSettings} title="设置" aria-label="设置">
          <AppIcon name="settings" />
        </button>
      </div>
    </header>
  );
}
import AppIcon from './AppIcon';
