/**
 * CreateBranchDialog - Modal for creating branch questions (P3-07)
 */

import { useState } from 'react';
import { QuestionType } from '../types';

interface CreateBranchDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    question: string,
    questionDescription: string,
    questionType: QuestionType,
    model: string,
    thinkingEnabled: boolean
  ) => Promise<void>;
}

const QUESTION_TYPES: { value: QuestionType; label: string; description: string }[] = [
  { value: 'prerequisite', label: 'Prerequisite', description: 'What do I need to know first?' },
  {
    value: 'clarification',
    label: 'Clarification',
    description: 'Can you explain this in simpler terms?',
  },
  { value: 'deepening', label: 'Deepening', description: 'Tell me more about this aspect' },
  { value: 'application', label: 'Application', description: 'How do I use this in practice?' },
  {
    value: 'challenge',
    label: 'Challenge',
    description: 'What are the edge cases or limitations?',
  },
];

const MODELS = [
  { value: 'deepseek-chat', label: 'DeepSeek Chat (Balanced)' },
  { value: 'deepseek-reasoner', label: 'DeepSeek Reasoner (Deep Thinking)' },
];

export function CreateBranchDialog({ isOpen, onClose, onSubmit }: CreateBranchDialogProps) {
  const [question, setQuestion] = useState('');
  const [questionDescription, setQuestionDescription] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>('deepening');
  const [model, setModel] = useState('deepseek-chat');
  const [thinkingEnabled, setThinkingEnabled] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const resetForm = () => {
    setQuestion('');
    setQuestionDescription('');
    setQuestionType('deepening');
    setModel('deepseek-chat');
    setThinkingEnabled(false);
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !questionDescription.trim() || isSubmitting) return;

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(
        question.trim(),
        questionDescription.trim(),
        questionType,
        model,
        thinkingEnabled
      );
      resetForm();
      onClose();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error || 'Failed to create branch');
      setSubmitError(message);
      console.error('Failed to create branch:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      resetForm();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="dialog-overlay"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
    >
      <div className="dialog-content branch-dialog-content" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <h2 id="dialog-title">创建分支问题</h2>
          <button
            type="button"
            className="close-button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="关闭创建分支弹窗"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="dialog-body">
            <div className="form-group">
              <label htmlFor="branch-question">问题（节点名称） *</label>
              <input
                id="branch-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="例如：异步编程的核心机制"
                disabled={isSubmitting}
                maxLength={60}
                required
                autoFocus
              />
              <span className="form-hint">用于图谱节点和页面标题，建议控制在 20 个字以内。</span>
            </div>

            <div className="form-group">
              <label htmlFor="branch-question-description">问题描述（发送给 AI） *</label>
              <textarea
                id="branch-question-description"
                value={questionDescription}
                onChange={(e) => setQuestionDescription(e.target.value)}
                placeholder="完整描述你希望 AI 回答的问题、背景和具体要求。"
                disabled={isSubmitting}
                required
              />
              <span className="form-hint">
                这里可以写较长内容；AI 实际接收的是问题描述，而不是上方的节点名称。
              </span>
            </div>

            <div className="form-group">
              <label htmlFor="branch-question-type">问题类型</label>
              <select
                id="branch-question-type"
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                disabled={isSubmitting}
              >
                {QUESTION_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label} - {type.description}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="branch-model">AI 模型</label>
              <select
                id="branch-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                disabled={isSubmitting}
              >
                {MODELS.map((modelOption) => (
                  <option key={modelOption.value} value={modelOption.value}>
                    {modelOption.label}
                  </option>
                ))}
              </select>
            </div>

            <label className="branch-thinking-option" htmlFor="branch-thinking-mode">
              <input
                type="checkbox"
                id="branch-thinking-mode"
                checked={thinkingEnabled}
                onChange={(e) => setThinkingEnabled(e.target.checked)}
                disabled={isSubmitting}
              />
              <span>
                启用深度思考模式
                <span className="form-hint">适合需要多步推理的复杂问题</span>
              </span>
            </label>

            {submitError && (
              <div className="error-message" role="alert">
                <strong>创建失败：</strong> {submitError}
              </div>
            )}
          </div>

          <div className="dialog-footer">
            <button type="button" onClick={handleClose} disabled={isSubmitting}>
              取消
            </button>
            <button
              type="submit"
              disabled={!question.trim() || !questionDescription.trim() || isSubmitting}
              className="primary-button"
            >
              {isSubmitting ? '创建中…' : '创建分支'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
