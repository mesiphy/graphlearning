import { useCallback, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { createChildNode, retryBranch, updateNodeStatus } from '../services/ai';
import {
  deleteNodeSubtree,
  exportBranchNote,
  loadAnswerDraft,
  updateNodeContent,
} from '../services/nodes';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';
import type { AnswerDraft, LearningNode, LearningStatus, QuestionType } from '../types';
import '../styles/markdown.css';
import AncestorBreadcrumb from './AncestorBreadcrumb';
import AppIcon from './AppIcon';
import ConflictDialog from './ConflictDialog';
import { CreateBranchDialog } from './CreateBranchDialog';
import DeleteNodeDialog from './DeleteNodeDialog';
import EditNodeDialog from './EditNodeDialog';
import ExportBranchDialog from './ExportBranchDialog';

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function calculateCost(usage: LearningNode['usage'], model: string): string {
  if (!usage) return 'N/A';

  const pricing: Record<string, { input: number; output: number; cachedInput: number }> = {
    'deepseek-chat': { input: 0.14, output: 0.28, cachedInput: 0.014 },
    'deepseek-reasoner': { input: 0.55, output: 2.19, cachedInput: 0.055 },
  };
  const modelPricing = pricing[model] || pricing['deepseek-chat'];
  const inputTokens = usage.cacheMissTokens ?? usage.promptTokens;
  const cachedTokens = usage.cacheHitTokens ?? 0;
  const totalCost =
    (inputTokens / 1_000_000) * modelPricing.input +
    (cachedTokens / 1_000_000) * modelPricing.cachedInput +
    (usage.completionTokens / 1_000_000) * modelPricing.output;

  return totalCost < 0.0001 ? '< $0.0001' : `$${totalCost.toFixed(4)}`;
}

function countDescendants(nodeId: string, nodes: LearningNode[]): number {
  const visited = new Set<string>([nodeId]);
  const pending = [nodeId];
  let count = 0;

  while (pending.length > 0) {
    const parentId = pending.pop();
    for (const node of nodes) {
      if (node.parentId === parentId && !visited.has(node.id)) {
        visited.add(node.id);
        pending.push(node.id);
        count += 1;
      }
    }
  }
  return count;
}

const questionTypeLabels: Record<QuestionType, string> = {
  root: '根节点',
  prerequisite: '前置知识',
  clarification: '澄清问题',
  deepening: '深化理解',
  application: '应用场景',
  challenge: '挑战问题',
};

interface NodeDetailPanelProps {
  isFocusMode?: boolean;
  onFocusModeChange?: (isFocusMode: boolean) => void;
}

/** Node detail panel with review, editing, branch deletion, and expanded reading. */
export default function NodeDetailPanel({
  isFocusMode,
  onFocusModeChange,
}: NodeDetailPanelProps = {}) {
  const nodes = useNodeStore((state) => state.nodes);
  const selectedNodeId = useNodeStore((state) => state.selectedNodeId);
  const loadNodes = useNodeStore((state) => state.loadNodes);
  const selectNode = useNodeStore((state) => state.selectNode);
  const updateNode = useNodeStore((state) => state.updateNode);
  const setGenerating = useNodeStore((state) => state.setGenerating);
  const isGenerating = useNodeStore((state) => state.isGenerating);
  const currentSessionId = useSessionStore((state) => state.currentSessionId);
  const selectedNode = nodes.find((node) => node.id === selectedNodeId);
  const draftNodeId = selectedNode?.id;
  const draftNodeUpdatedAt = selectedNode?.updatedAt;

  const [branchDialogOpen, setBranchDialogOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [localFocusMode, setLocalFocusMode] = useState(false);
  const [answerDraft, setAnswerDraft] = useState<AnswerDraft | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const expanded = isFocusMode ?? localFocusMode;

  const setExpanded = useCallback(
    (nextValue: boolean) => {
      if (onFocusModeChange) {
        onFocusModeChange(nextValue);
      } else {
        setLocalFocusMode(nextValue);
      }
    },
    [onFocusModeChange]
  );

  useEffect(() => {
    setBranchDialogOpen(false);
    setEditorOpen(false);
    setDeleteDialogOpen(false);
    setExportDialogOpen(false);
    setExpanded(false);
    setError(null);
    setExportMessage(null);
  }, [selectedNodeId, setExpanded]);

  useEffect(() => {
    if (!draftNodeId) {
      setAnswerDraft(null);
      setDraftLoading(false);
      return;
    }

    let cancelled = false;
    setAnswerDraft(null);
    setDraftLoading(true);
    void loadAnswerDraft(draftNodeId)
      .then((draft) => {
        if (!cancelled) setAnswerDraft(draft);
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '无法读取 AI 草稿');
        }
      })
      .finally(() => {
        if (!cancelled) setDraftLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [draftNodeId, draftNodeUpdatedAt]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        expanded &&
        !editorOpen &&
        !deleteDialogOpen &&
        !exportDialogOpen
      ) {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteDialogOpen, editorOpen, expanded, exportDialogOpen, setExpanded]);

  const captureError = (cause: unknown, fallback: string) => {
    const message = cause instanceof Error ? cause.message : String(cause || fallback);
    if (/version conflict|newer generation request/i.test(message)) {
      setConflictMessage(message);
    }
    setError(message || fallback);
    return message || fallback;
  };

  if (!selectedNode) {
    return (
      <div className="node-detail-panel empty">
        <div className="empty-state">
          <AppIcon name="network" size={32} />
          <h2>选择一个节点开始阅读</h2>
          <p>从右侧图谱选择节点，问题与回答会显示在中央。</p>
        </div>
      </div>
    );
  }

  const handleCreateBranch = async (
    question: string,
    questionDescription: string,
    questionType: QuestionType,
    model: string,
    thinkingEnabled: boolean
  ) => {
    if (!currentSessionId) return;
    const parentNodeId = selectedNode.id;
    setError(null);

    try {
      setGenerating(parentNodeId, true);
      const response = await createChildNode(
        parentNodeId,
        question,
        questionDescription,
        questionType,
        model,
        { thinkingEnabled }
      );
      await loadNodes(currentSessionId);
      selectNode(response.nodeId);
    } catch (cause) {
      const message = captureError(cause, '创建分支失败');
      await loadNodes(currentSessionId);
      throw new Error(message);
    } finally {
      setGenerating(parentNodeId, false);
    }
  };

  const handleStatusChange = async (learningStatus: LearningStatus) => {
    if (!currentSessionId || isUpdating) return;
    setIsUpdating(true);
    setError(null);
    try {
      const updated = await updateNodeStatus(selectedNode.id, { learningStatus });
      updateNode(updated.id, updated);
    } catch (cause) {
      captureError(cause, '更新学习状态失败');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTypeChange = async (questionType: QuestionType) => {
    if (!currentSessionId || isUpdating) return;
    setIsUpdating(true);
    setError(null);
    try {
      const updated = await updateNodeStatus(selectedNode.id, { questionType });
      updateNode(updated.id, updated);
    } catch (cause) {
      captureError(cause, '更新问题类型失败');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRetry = async () => {
    if (!currentSessionId || isUpdating) return;
    setIsUpdating(true);
    setError(null);
    try {
      await retryBranch(selectedNode.id);
      await loadNodes(currentSessionId);
    } catch (cause) {
      captureError(cause, '重新生成失败');
      await loadNodes(currentSessionId);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSave = async (answerMarkdown: string, fileName?: string) => {
    if (!currentSessionId) return;
    setError(null);
    try {
      const updated = await updateNodeContent(
        selectedNode,
        selectedNode.question,
        answerMarkdown,
        fileName
      );
      updateNode(updated.id, updated);
      setAnswerDraft(null);
      setEditorOpen(false);
      await loadNodes(currentSessionId);
    } catch (cause) {
      captureError(cause, '保存节点失败');
      throw cause;
    }
  };

  const handleDelete = async () => {
    if (!currentSessionId || !selectedNode.parentId) return;
    const parentId = selectedNode.parentId;
    setError(null);
    try {
      await deleteNodeSubtree(selectedNode.id);
      setDeleteDialogOpen(false);
      await loadNodes(currentSessionId);
      selectNode(parentId);
    } catch (cause) {
      captureError(cause, '删除分支失败');
      throw cause;
    }
  };

  const handleExportBranch = async (fileName?: string) => {
    setError(null);
    setExportMessage(null);
    try {
      const response = await exportBranchNote(selectedNode.id, fileName);
      setExportDialogOpen(false);
      setExportMessage(`已将 ${response.nodeCount} 个节点保存为 ${response.relativePath}`);
    } catch (cause) {
      const message = captureError(cause, '创建分支笔记失败');
      throw new Error(message);
    }
  };

  const isCreatingBranch = isGenerating(selectedNode.id);
  const displayedAnswer = answerDraft?.answerMarkdown ?? selectedNode.answerMarkdown;
  const pendingReview = answerDraft !== null;
  const descendantCount = countDescendants(selectedNode.id, nodes);

  return (
    <div className={`node-detail-panel${expanded ? ' expanded' : ''}`}>
      <div className="panel-content detail-workspace">
        <header className="node-detail-header">
          <div className="node-detail-heading">
            <div className="workspace-heading-row">
              <p className="workspace-label">节点详情 · 主工作区</p>
              {pendingReview && <span className="draft-status-dot">AI 草稿待审核</span>}
            </div>
            <h2>{selectedNode.question}</h2>
          </div>
          <div className="node-detail-header-actions">
            <span className="node-updated-at">更新于 {formatDate(selectedNode.updatedAt)}</span>
            <button
              type="button"
              className="workspace-action secondary"
              onClick={() => setBranchDialogOpen(true)}
              disabled={isCreatingBranch || isUpdating}
            >
              <AppIcon name="branch" />
              {isCreatingBranch ? '创建中...' : '创建分支'}
            </button>
            <button
              type="button"
              className="workspace-action secondary"
              onClick={() => setExportDialogOpen(true)}
              disabled={
                pendingReview || isUpdating || selectedNode.generationStatus === 'generating'
              }
              title={pendingReview ? '请先保存当前 AI 草稿' : '将当前节点及全部后代合并为一份笔记'}
            >
              <AppIcon name="file-export" />
              导出整支
            </button>
            {!pendingReview && (
              <button
                type="button"
                className="workspace-action primary"
                onClick={() => setEditorOpen(true)}
                disabled={
                  draftLoading || isUpdating || selectedNode.generationStatus === 'generating'
                }
              >
                <AppIcon name="edit" />
                编辑节点
              </button>
            )}
            {selectedNode.generationStatus === 'failed' && (
              <button
                type="button"
                className="workspace-action danger"
                onClick={handleRetry}
                disabled={isUpdating}
              >
                {isUpdating ? '重试中...' : '重试生成'}
              </button>
            )}
            <button
              type="button"
              className="workspace-action danger"
              onClick={() => setDeleteDialogOpen(true)}
              disabled={!selectedNode.parentId || isUpdating || isCreatingBranch}
              title={selectedNode.parentId ? '删除当前分支' : '根节点不能在这里删除'}
            >
              <AppIcon name="trash" />
              {selectedNode.parentId ? '删除分支' : '根节点不可删除'}
            </button>
            <button
              type="button"
              className="workspace-action secondary"
              onClick={() => setExpanded(!expanded)}
              aria-pressed={expanded}
              aria-label={expanded ? '退出展开阅读' : '展开阅读'}
            >
              <AppIcon name={expanded ? 'minimize' : 'maximize'} />
              {expanded ? '退出专注' : '专注阅读'}
            </button>
          </div>
        </header>

        <AncestorBreadcrumb nodeId={selectedNode.id} />

        {pendingReview && (
          <div className="draft-review-banner" role="status">
            <div>
              <strong>这是 AI 初版草稿</strong>
              <p>当前只保存在 LearnBranch 应用数据中，尚未写入 Obsidian。</p>
            </div>
            <button type="button" onClick={() => setEditorOpen(true)}>
              编辑或保存
            </button>
          </div>
        )}

        <details className="metadata-disclosure">
          <summary>节点元数据</summary>
          <div className="metadata-grid">
            <div className="metadata-item">
              <span className="metadata-label">类型</span>
              <select
                className="metadata-select"
                value={selectedNode.questionType}
                onChange={(event) => handleTypeChange(event.target.value as QuestionType)}
                disabled={isUpdating}
              >
                <option value="root">根节点</option>
                <option value="prerequisite">前置知识</option>
                <option value="clarification">澄清问题</option>
                <option value="deepening">深化理解</option>
                <option value="application">应用场景</option>
                <option value="challenge">挑战问题</option>
              </select>
            </div>
            <div className="metadata-item">
              <span className="metadata-label">状态</span>
              <select
                className="metadata-select"
                value={selectedNode.learningStatus}
                onChange={(event) => handleStatusChange(event.target.value as LearningStatus)}
                disabled={isUpdating}
              >
                <option value="todo">待学习</option>
                <option value="exploring">探索中</option>
                <option value="understood">已理解</option>
                <option value="uncertain">存疑</option>
              </select>
            </div>
            <div className="metadata-item">
              <span className="metadata-label">模型</span>
              <span className="metadata-value">{selectedNode.model}</span>
            </div>
            <div className="metadata-item">
              <span className="metadata-label">创建时间</span>
              <span className="metadata-value">{formatDate(selectedNode.createdAt)}</span>
            </div>
            <div className="metadata-item">
              <span className="metadata-label">笔记文件</span>
              <span className="metadata-value">
                {selectedNode.noteFileName ?? `node-${selectedNode.id}.md`}
              </span>
            </div>
            {selectedNode.usage && (
              <>
                <div className="metadata-item">
                  <span className="metadata-label">Prompt Tokens</span>
                  <span className="metadata-value">
                    {selectedNode.usage.promptTokens.toLocaleString()}
                  </span>
                </div>
                <div className="metadata-item">
                  <span className="metadata-label">Completion Tokens</span>
                  <span className="metadata-value">
                    {selectedNode.usage.completionTokens.toLocaleString()}
                  </span>
                </div>
                {selectedNode.usage.cacheHitTokens !== undefined && (
                  <div className="metadata-item">
                    <span className="metadata-label">Cache Hit Tokens</span>
                    <span className="metadata-value">
                      {selectedNode.usage.cacheHitTokens.toLocaleString()}
                    </span>
                  </div>
                )}
                {selectedNode.usage.cacheMissTokens !== undefined && (
                  <div className="metadata-item">
                    <span className="metadata-label">Cache Miss Tokens</span>
                    <span className="metadata-value">
                      {selectedNode.usage.cacheMissTokens.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="metadata-item">
                  <span className="metadata-label">预估费用</span>
                  <span className="metadata-value">
                    {calculateCost(selectedNode.usage, selectedNode.model)}
                  </span>
                </div>
              </>
            )}
          </div>
        </details>

        {error && <div className="error-message workspace-error">{error}</div>}
        {exportMessage && (
          <div className="success-message workspace-success" role="status">
            <AppIcon name="check" size={16} />
            {exportMessage}
          </div>
        )}

        <div className="node-content-stack">
          <section className="detail-section question-section">
            <div className="content-label-row">
              <h3>问题</h3>
              <span className="question-type-label">
                {questionTypeLabels[selectedNode.questionType]}
              </span>
            </div>
            <div className="question-text">{selectedNode.question}</div>
            {selectedNode.questionDescription && (
              <div className="question-description">
                <span>问题描述</span>
                <p>{selectedNode.questionDescription}</p>
              </div>
            )}
          </section>

          <section className="detail-section answer-section">
            <div className="content-label-row">
              <h3>{pendingReview ? 'AI 草稿回答' : '已确认回答'}</h3>
              {!pendingReview && displayedAnswer.trim() && (
                <span className="obsidian-sync-status">
                  <AppIcon name="check" size={15} />
                  已同步 Obsidian
                </span>
              )}
            </div>

            {selectedNode.generationStatus === 'failed' && selectedNode.lastError && (
              <div className="generation-error">
                <strong>生成失败</strong>
                <span>{selectedNode.lastError}</span>
                <small>尝试次数：{selectedNode.attemptCount}</small>
              </div>
            )}

            {draftLoading ? (
              <div className="answer-placeholder">正在读取回答...</div>
            ) : displayedAnswer.trim() ? (
              <div className="answer-content markdown-body">
                <ReactMarkdown>{displayedAnswer}</ReactMarkdown>
              </div>
            ) : (
              <div className="answer-placeholder">
                {selectedNode.generationStatus === 'generating'
                  ? 'AI 正在生成回答...'
                  : '尚无已保存回答'}
              </div>
            )}
          </section>
        </div>
      </div>

      <CreateBranchDialog
        isOpen={branchDialogOpen}
        onClose={() => setBranchDialogOpen(false)}
        onSubmit={handleCreateBranch}
      />
      {editorOpen && (
        <EditNodeDialog
          node={selectedNode}
          initialAnswer={displayedAnswer}
          isPendingDraft={pendingReview}
          onClose={() => setEditorOpen(false)}
          onSave={handleSave}
        />
      )}
      {deleteDialogOpen && selectedNode.parentId && (
        <DeleteNodeDialog
          question={selectedNode.question}
          descendantCount={descendantCount}
          onClose={() => setDeleteDialogOpen(false)}
          onConfirm={handleDelete}
        />
      )}
      {exportDialogOpen && (
        <ExportBranchDialog
          question={selectedNode.question}
          descendantCount={descendantCount}
          onClose={() => setExportDialogOpen(false)}
          onConfirm={handleExportBranch}
        />
      )}
      {conflictMessage && currentSessionId && (
        <ConflictDialog
          message={conflictMessage}
          onClose={() => setConflictMessage(null)}
          onReload={() => loadNodes(currentSessionId)}
        />
      )}
    </div>
  );
}
