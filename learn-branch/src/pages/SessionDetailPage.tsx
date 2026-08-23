import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate, useParams } from 'react-router-dom';
import AppIcon from '../components/AppIcon';
import GraphNavigator from '../components/GraphNavigator';
import LeftSidebar from '../components/LeftSidebar';
import NodeDetailPanel from '../components/NodeDetailPanel';
import OrganizeSessionDialog from '../components/OrganizeSessionDialog';
import SettingsDialog from '../components/SettingsDialog';
import TopBar from '../components/TopBar';
import { useVaultSync } from '../hooks/useVaultSync';
import MainLayout from '../layouts/MainLayout';
import { getConfig } from '../services/config';
import { exportSessionCanvas } from '../services/data';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';
import { validateSession, type LearningSession } from '../types';

export default function SessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [vaultPath, setVaultPath] = useState('');
  const [session, setSession] = useState<LearningSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [graphCollapsed, setGraphCollapsed] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [canvasExporting, setCanvasExporting] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const syncError = useVaultSync(vaultPath, id);

  const selectSession = useSessionStore((state) => state.selectSession);
  const updateSession = useSessionStore((state) => state.updateSession);
  const currentSessionId = useSessionStore((state) => state.currentSessionId);
  const nodes = useNodeStore((state) => state.nodes);
  const loadNodes = useNodeStore((state) => state.loadNodes);
  const selectNode = useNodeStore((state) => state.selectNode);
  const selectedNodeId = useNodeStore((state) => state.selectedNodeId);
  const loadSessions = useSessionStore((state) => state.loadSessions);

  const exportCanvas = async () => {
    if (!session || canvasExporting) return;
    setCanvasExporting(true);
    setWorkspaceMessage(null);
    setWorkspaceError(null);
    try {
      const response = await exportSessionCanvas(session.id);
      setSession(response.session);
      updateSession(session.id, response.session);
      setWorkspaceMessage(
        `Canvas 已导出：${response.canvasPath}（${response.canvasNodeCount} 个节点，${response.edgeCount} 条边）`
      );
    } catch (cause) {
      setWorkspaceError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setCanvasExporting(false);
    }
  };

  useEffect(() => {
    if (!id) {
      navigate('/sessions');
      return;
    }

    let cancelled = false;
    void getConfig()
      .then(async (config) => {
        if (cancelled) return;
        if (!config.vaultPath) {
          navigate('/');
          return;
        }
        setVaultPath(config.vaultPath);
        const sessionData = await invoke<unknown>('load_session', { sessionId: id });
        if (cancelled) return;
        setSession(validateSession(sessionData));
        selectSession(id);
        await loadNodes(id);
      })
      .catch((cause) => {
        console.error('Failed to load session:', cause);
        navigate('/sessions');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, loadNodes, navigate, selectSession]);

  if (loading) return <div className="loading-page">正在加载会话…</div>;

  const graphNavigation = currentSessionId ? (
    graphCollapsed ? (
      <button
        type="button"
        className="graph-rail"
        onClick={() => setGraphCollapsed(false)}
        aria-label={`展开图谱，当前 ${nodes.length} 个节点`}
        title="展开图谱"
      >
        <AppIcon name="network" />
        <span>{nodes.length}</span>
      </button>
    ) : (
      <GraphNavigator
        nodes={nodes}
        selectedNodeId={selectedNodeId}
        onNodeSelect={selectNode}
        onCollapse={() => setGraphCollapsed(true)}
        onOrganize={session ? () => setOrganizerOpen(true) : undefined}
        onExportCanvas={session ? exportCanvas : undefined}
        exportingCanvas={canvasExporting}
      />
    )
  ) : (
    <div className="empty-graph">未选择会话</div>
  );

  return (
    <div className="session-detail-page">
      <TopBar
        vaultPath={vaultPath}
        onVaultChange={() => setSettingsOpen(true)}
        onSettings={() => setSettingsOpen(true)}
      />
      <MainLayout
        detailFirst
        graphCollapsed={graphCollapsed}
        focusMode={focusMode}
        leftSidebar={focusMode ? undefined : <LeftSidebar />}
        rightSidebar={focusMode ? undefined : graphNavigation}
      >
        {syncError && <div className="sync-error-banner">Obsidian 同步失败：{syncError}</div>}
        {workspaceError ? <div className="sync-error-banner">{workspaceError}</div> : null}
        {workspaceMessage ? <div className="sync-success-banner">{workspaceMessage}</div> : null}
        <NodeDetailPanel isFocusMode={focusMode} onFocusModeChange={setFocusMode} />
      </MainLayout>

      <SettingsDialog
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onVaultChanged={setVaultPath}
        onImported={loadSessions}
      />
      {organizerOpen && session && (
        <OrganizeSessionDialog
          session={session}
          onClose={() => setOrganizerOpen(false)}
          onSuccess={(response) => {
            const updates = {
              summaryPath: response.summaryPath,
              status: 'organized' as const,
              updatedAt: new Date().toISOString(),
            };
            setSession({ ...session, ...updates });
            updateSession(session.id, updates);
          }}
        />
      )}
    </div>
  );
}
