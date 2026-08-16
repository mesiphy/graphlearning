import { useState } from 'react';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';
import ReactMarkdown from 'react-markdown';
import AncestorBreadcrumb from './AncestorBreadcrumb';
import { CreateBranchDialog } from './CreateBranchDialog';
import ConflictDialog from './ConflictDialog';
import { createChildNode, updateNodeStatus, retryBranch } from '../services/ai';
import type { QuestionType, LearningStatus } from '../types';
import '../styles/markdown.css';

/**
 * Node detail panel - shows complete node information (P3-08)
 */
export default function NodeDetailPanel() {
  const { nodes, selectedNodeId, loadNodes, setGenerating, isGenerating } = useNodeStore();
  const { currentSessionId } = useSessionStore();
  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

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
          <p>选择一个节点查看详情</p>
        </div>
      </div>
    );
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const calculateCost = (usage: typeof selectedNode.usage, model: string): string => {
    if (!usage) return 'N/A';

    // DeepSeek pricing (as of 2024, in USD per million tokens)
    // Reference: https://platform.deepseek.com/api-docs/pricing/
    const pricing: Record<string, { input: number; output: number; cachedInput: number }> = {
      'deepseek-chat': { input: 0.14, output: 0.28, cachedInput: 0.014 },
      'deepseek-reasoner': { input: 0.55, output: 2.19, cachedInput: 0.055 },
    };

    const modelPricing = pricing[model] || pricing['deepseek-chat'];

    // Calculate costs
    const inputTokens = usage.cacheMissTokens ?? usage.promptTokens;
    const cachedTokens = usage.cacheHitTokens ?? 0;

    const inputCost = (inputTokens / 1_000_000) * modelPricing.input;
    const cachedCost = (cachedTokens / 1_000_000) * modelPricing.cachedInput;
    const outputCost = (usage.completionTokens / 1_000_000) * modelPricing.output;

    const totalCost = inputCost + cachedCost + outputCost;

    // Format as USD with appropriate precision
    if (totalCost < 0.0001) {
      return `< $0.0001`;
    } else if (totalCost < 0.01) {
      return `$${totalCost.toFixed(4)}`;
    } else {
      return `$${totalCost.toFixed(4)}`;
    }
  };

  const handleCreateBranch = async (
    question: string,
    questionType: QuestionType,
    model: string,
    thinkingEnabled: boolean
  ) => {
    if (!selectedNode || !currentSessionId) return;

    const parentNodeId = selectedNode.id;
    setError(null);

    try {
      setGenerating(parentNodeId, true);
      const response = await createChildNode(parentNodeId, question, questionType, model, {
        thinkingEnabled,
      });

      // Reload nodes to get the new branch
      await loadNodes(currentSessionId);

      console.log('Branch created successfully:', response);
    } catch (err) {
      const message = captureError(err, 'Failed to create branch');
      // The backend persists a failed child node before returning generation
      // errors. Reload so the recoverable node is immediately visible.
      await loadNodes(currentSessionId);
      console.error('Failed to create branch:', err);
      throw new Error(message);
    } finally {
      setGenerating(parentNodeId, false);
    }
  };

  const isCreatingBranch = selectedNode ? isGenerating(selectedNode.id) : false;

  const handleStatusChange = async (newStatus: LearningStatus) => {
    if (!selectedNode || !currentSessionId || isUpdatingStatus) return;

    setIsUpdatingStatus(true);
    setError(null);

    try {
      await updateNodeStatus(selectedNode.id, {
        learningStatus: newStatus,
      });

      // Reload nodes to get updated data
      await loadNodes(currentSessionId);
    } catch (err) {
      captureError(err, 'Failed to update status');
      console.error('Failed to update status:', err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleTypeChange = async (newType: QuestionType) => {
    if (!selectedNode || !currentSessionId || isUpdatingStatus) return;

    setIsUpdatingStatus(true);
    setError(null);

    try {
      await updateNodeStatus(selectedNode.id, {
        questionType: newType,
      });

      // Reload nodes to get updated data
      await loadNodes(currentSessionId);
    } catch (err) {
      captureError(err, 'Failed to update type');
      console.error('Failed to update type:', err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleRetry = async () => {
    if (!selectedNode || !currentSessionId || isUpdatingStatus) return;

    setIsUpdatingStatus(true);
    setError(null);

    try {
      await retryBranch(selectedNode.id);

      // Reload nodes to get updated data
      await loadNodes(currentSessionId);
    } catch (err) {
      captureError(err, 'Failed to retry');
      console.error('Failed to retry:', err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="node-detail-panel">
      <div className="panel-header">
        <h3>节点详情</h3>
      </div>

      <div className="panel-content">
        {/* Ancestor Path */}
        <AncestorBreadcrumb nodeId={selectedNode.id} />

        {/* Question Section */}
        <section className="detail-section">
          <h4 className="section-title">问题</h4>
          <div className="question-text">{selectedNode.question}</div>
        </section>

        {/* Answer Section */}
        <section className="detail-section">
          <h4 className="section-title">回答</h4>

          {/* Show error if generation failed */}
          {selectedNode.generationStatus === 'failed' && selectedNode.lastError && (
            <div
              style={{
                padding: '12px',
                marginBottom: '12px',
                borderRadius: '8px',
                backgroundColor: '#7f1d1d',
                border: '1px solid #dc2626',
                color: '#fecaca',
                fontSize: '14px',
              }}
            >
              <div style={{ fontWeight: '600', marginBottom: '4px' }}>生成失败</div>
              <div>{selectedNode.lastError}</div>
              <div style={{ marginTop: '8px', fontSize: '12px', color: '#fca5a5' }}>
                尝试次数: {selectedNode.attemptCount}
              </div>
            </div>
          )}

          <div className="answer-content markdown-body">
            <ReactMarkdown>{selectedNode.answerMarkdown}</ReactMarkdown>
          </div>
        </section>

        {/* Metadata Section */}
        <section className="detail-section metadata">
          <h4 className="section-title">元数据</h4>
          <div className="metadata-grid">
            <div className="metadata-item">
              <span className="metadata-label">类型</span>
              <select
                className="metadata-select"
                value={selectedNode.questionType}
                onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
                disabled={isUpdatingStatus}
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid #334155',
                  backgroundColor: '#1e293b',
                  color: '#e2e8f0',
                  fontSize: '14px',
                  cursor: isUpdatingStatus ? 'not-allowed' : 'pointer',
                  opacity: isUpdatingStatus ? 0.6 : 1,
                }}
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
                onChange={(e) => handleStatusChange(e.target.value as LearningStatus)}
                disabled={isUpdatingStatus}
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid #334155',
                  backgroundColor: '#1e293b',
                  color: '#e2e8f0',
                  fontSize: '14px',
                  cursor: isUpdatingStatus ? 'not-allowed' : 'pointer',
                  opacity: isUpdatingStatus ? 0.6 : 1,
                }}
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
              <span className="metadata-label">更新时间</span>
              <span className="metadata-value">{formatDate(selectedNode.updatedAt)}</span>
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
                {selectedNode.usage.reasoningTokens !== undefined && (
                  <div className="metadata-item">
                    <span className="metadata-label">Reasoning Tokens</span>
                    <span className="metadata-value">
                      {selectedNode.usage.reasoningTokens.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="metadata-item">
                  <span className="metadata-label">Estimated Cost</span>
                  <span className="metadata-value">
                    {calculateCost(selectedNode.usage, selectedNode.model)}
                  </span>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Actions Section */}
        <section className="detail-section actions">
          <h4 className="section-title">操作</h4>

          {error && (
            <div
              className="error-message"
              style={{
                padding: '12px',
                marginBottom: '12px',
                borderRadius: '8px',
                backgroundColor: '#dc2626',
                color: 'white',
                fontSize: '14px',
              }}
            >
              {error}
            </div>
          )}

          <div className="action-buttons">
            {selectedNode.generationStatus === 'failed' && (
              <button
                className="action-button secondary"
                onClick={handleRetry}
                disabled={isUpdatingStatus}
                style={{
                  backgroundColor: '#dc2626',
                  color: 'white',
                }}
              >
                <span className="icon">🔄</span>
                {isUpdatingStatus ? '重试中...' : '重试生成'}
              </button>
            )}
            <button
              className="action-button secondary"
              onClick={() => setIsDialogOpen(true)}
              disabled={isCreatingBranch}
            >
              <span className="icon">🌳</span>
              {isCreatingBranch ? '创建中...' : '创建分支'}
            </button>
            <button className="action-button secondary" disabled>
              <span className="icon">✏️</span>
              编辑
            </button>
            <button className="action-button secondary" disabled>
              <span className="icon">🗑️</span>
              删除
            </button>
          </div>
        </section>
      </div>

      {/* Create Branch Dialog */}
      <CreateBranchDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSubmit={handleCreateBranch}
      />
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
