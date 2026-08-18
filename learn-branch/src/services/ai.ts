import { invoke } from '@tauri-apps/api/core';
import {
  CreateBranchResponseSchema,
  CreateBranchRequestSchema,
  CreateLearningSessionResponseSchema,
  LearningNodeSchema,
  type CreateBranchRequest,
  type CreateBranchResponse,
  type CreateLearningSessionRequest,
  type CreateLearningSessionResponse,
  type LearningNode,
  type LearningStatus,
  type QuestionType,
} from '../types';

const LOCK_OWNER = 'learnbranch-frontend';

export async function createLearningSession(
  request: CreateLearningSessionRequest
): Promise<CreateLearningSessionResponse> {
  const response = await invoke<unknown>('create_learning_session', {
    request,
    owner: LOCK_OWNER,
  });
  return CreateLearningSessionResponseSchema.parse(response);
}

export async function createRootQuestion(
  sessionId: string,
  question: string,
  model: string,
  options?: { temperature?: number; thinkingEnabled?: boolean }
): Promise<CreateBranchResponse> {
  const response = await invoke<unknown>('create_root_question', {
    request: {
      sessionId,
      question,
      model,
      temperature: options?.temperature,
      thinkingEnabled: options?.thinkingEnabled ?? false,
    },
    owner: LOCK_OWNER,
  });
  return CreateBranchResponseSchema.parse(response);
}

export async function createBranch(request: CreateBranchRequest): Promise<CreateBranchResponse> {
  const validatedRequest = CreateBranchRequestSchema.parse(request);
  const response = await invoke<unknown>('create_branch', {
    request: validatedRequest,
    owner: LOCK_OWNER,
  });
  return CreateBranchResponseSchema.parse(response);
}

export async function createChildNode(
  parentNodeId: string,
  question: string,
  questionDescription: string,
  questionType: QuestionType,
  model: string,
  options?: { temperature?: number; thinkingEnabled?: boolean }
): Promise<CreateBranchResponse> {
  return createBranch({
    parentNodeId,
    question,
    questionDescription,
    questionType,
    model,
    requestId: crypto.randomUUID(),
    temperature: options?.temperature,
    thinkingEnabled: options?.thinkingEnabled ?? false,
  });
}

export async function updateNodeStatus(
  nodeId: string,
  options?: { questionType?: QuestionType; learningStatus?: LearningStatus }
): Promise<LearningNode> {
  const response = await invoke<unknown>('update_node_status', {
    nodeId,
    questionType: options?.questionType,
    learningStatus: options?.learningStatus,
    owner: LOCK_OWNER,
  });
  return LearningNodeSchema.parse(response);
}

export async function retryBranch(nodeId: string): Promise<LearningNode> {
  const response = await invoke<unknown>('retry_branch', {
    nodeId,
    owner: LOCK_OWNER,
  });
  return LearningNodeSchema.parse(response);
}
