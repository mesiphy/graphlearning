import { describe, it, expect } from 'vitest';
import {
  LearningSessionSchema,
  LearningNodeSchema,
  validateSession,
  validateNode,
  isRootNode,
  isActiveSession,
  type LearningSession,
  type LearningNode,
} from '../types';

describe('LearningSession Schema', () => {
  it('should validate a valid session', () => {
    const validSession = {
      schemaVersion: 1,
      id: 'session-123',
      title: 'Test Session',
      rootNodeId: 'node-root',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:00:00Z',
      status: 'active',
    };

    const result = LearningSessionSchema.parse(validSession);
    expect(result).toEqual(validSession);
  });

  it('should validate a session with optional fields', () => {
    const sessionWithOptionals = {
      schemaVersion: 1,
      id: 'session-456',
      title: 'Session with Optionals',
      rootNodeId: 'node-xyz',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:30:00Z',
      status: 'organized',
      summaryPath: 'summaries/summary-123.md',
      latestCanvasPath: 'canvas/canvas-123.canvas',
    };

    const result = LearningSessionSchema.parse(sessionWithOptionals);
    expect(result.summaryPath).toBe('summaries/summary-123.md');
    expect(result.latestCanvasPath).toBe('canvas/canvas-123.canvas');
  });

  it('should reject invalid status', () => {
    const invalidSession = {
      schemaVersion: 1,
      id: 'session-789',
      title: 'Invalid Session',
      rootNodeId: 'node-abc',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:00:00Z',
      status: 'invalid-status',
    };

    expect(() => LearningSessionSchema.parse(invalidSession)).toThrow();
  });

  it('should reject missing required fields', () => {
    const incompleteSession = {
      schemaVersion: 1,
      id: 'session-incomplete',
      title: 'Incomplete Session',
    };

    expect(() => LearningSessionSchema.parse(incompleteSession)).toThrow();
  });
});

describe('LearningNode Schema', () => {
  it('should validate a valid root node', () => {
    const validRootNode = {
      schemaVersion: 1,
      id: 'node-root',
      sessionId: 'session-123',
      parentId: null,
      question: 'What is Rust?',
      answerMarkdown: 'Rust is a systems programming language.',
      questionType: 'root',
      learningStatus: 'exploring',
      generationStatus: 'ready',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:30:00Z',
      model: 'deepseek-v4-flash',
      thinkingEnabled: false,
      attemptCount: 1,
    };

    const result = LearningNodeSchema.parse(validRootNode);
    expect(result).toEqual(validRootNode);
  });

  it('should validate a node with parent', () => {
    const childNode = {
      schemaVersion: 1,
      id: 'node-child',
      sessionId: 'session-123',
      parentId: 'node-root',
      question: 'How does ownership work?',
      answerMarkdown: 'Ownership is a key concept...',
      questionType: 'deepening',
      learningStatus: 'understood',
      generationStatus: 'ready',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:30:00Z',
      model: 'deepseek-v4-flash',
      thinkingEnabled: true,
      attemptCount: 1,
    };

    const result = LearningNodeSchema.parse(childNode);
    expect(result.parentId).toBe('node-root');
  });

  it('should validate a node with usage statistics', () => {
    const nodeWithUsage = {
      schemaVersion: 1,
      id: 'node-usage',
      sessionId: 'session-123',
      parentId: null,
      question: 'Test question',
      answerMarkdown: 'Test answer',
      questionType: 'root',
      learningStatus: 'exploring',
      generationStatus: 'ready',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:30:00Z',
      model: 'deepseek-v4-flash',
      thinkingEnabled: false,
      attemptCount: 1,
      usage: {
        promptTokens: 100,
        completionTokens: 200,
        cacheHitTokens: 50,
        cacheMissTokens: 50,
        reasoningTokens: 10,
      },
    };

    const result = LearningNodeSchema.parse(nodeWithUsage);
    expect(result.usage?.promptTokens).toBe(100);
    expect(result.usage?.completionTokens).toBe(200);
  });

  it('should reject invalid question type', () => {
    const invalidNode = {
      schemaVersion: 1,
      id: 'node-invalid',
      sessionId: 'session-123',
      parentId: null,
      question: 'Test',
      answerMarkdown: 'Answer',
      questionType: 'invalid-type',
      learningStatus: 'exploring',
      generationStatus: 'ready',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:30:00Z',
      model: 'deepseek-v4-flash',
      thinkingEnabled: false,
      attemptCount: 1,
    };

    expect(() => LearningNodeSchema.parse(invalidNode)).toThrow();
  });
});

describe('Helper Functions', () => {
  it('validateSession should parse valid data', () => {
    const data = {
      schemaVersion: 1,
      id: 'session-test',
      title: 'Test',
      rootNodeId: 'node-root',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:00:00Z',
      status: 'active',
    };

    const result = validateSession(data);
    expect(result.id).toBe('session-test');
  });

  it('validateNode should parse valid data', () => {
    const data = {
      schemaVersion: 1,
      id: 'node-test',
      sessionId: 'session-123',
      parentId: null,
      question: 'Test',
      answerMarkdown: 'Answer',
      questionType: 'root',
      learningStatus: 'exploring',
      generationStatus: 'ready',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:30:00Z',
      model: 'deepseek-v4-flash',
      thinkingEnabled: false,
      attemptCount: 1,
    };

    const result = validateNode(data);
    expect(result.id).toBe('node-test');
  });

  it('isRootNode should identify root nodes', () => {
    const rootNode: LearningNode = {
      schemaVersion: 1,
      id: 'node-root',
      sessionId: 'session-123',
      parentId: null,
      question: 'Root question',
      answerMarkdown: 'Answer',
      questionType: 'root',
      learningStatus: 'exploring',
      generationStatus: 'ready',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:30:00Z',
      model: 'deepseek-v4-flash',
      thinkingEnabled: false,
      attemptCount: 1,
    };

    const childNode: LearningNode = {
      ...rootNode,
      id: 'node-child',
      parentId: 'node-root',
    };

    expect(isRootNode(rootNode)).toBe(true);
    expect(isRootNode(childNode)).toBe(false);
  });

  it('isActiveSession should identify active sessions', () => {
    const activeSession: LearningSession = {
      schemaVersion: 1,
      id: 'session-active',
      title: 'Active Session',
      rootNodeId: 'node-root',
      createdAt: '2026-08-13T10:00:00Z',
      updatedAt: '2026-08-13T10:00:00Z',
      status: 'active',
    };

    const archivedSession: LearningSession = {
      ...activeSession,
      id: 'session-archived',
      status: 'archived',
    };

    expect(isActiveSession(activeSession)).toBe(true);
    expect(isActiveSession(archivedSession)).toBe(false);
  });
});
