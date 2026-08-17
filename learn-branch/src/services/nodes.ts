import { invoke } from '@tauri-apps/api/core';
import {
  AnswerDraftSchema,
  DeleteNodeResponseSchema,
  LearningNodeSchema,
  type AnswerDraft,
  type DeleteNodeResponse,
  type LearningNode,
} from '../types';

const LOCK_OWNER = 'learnbranch-frontend';

export async function loadAnswerDraft(nodeId: string): Promise<AnswerDraft | null> {
  const response = await invoke<unknown>('load_answer_draft', { nodeId });
  return response === null ? null : AnswerDraftSchema.parse(response);
}

export async function updateNodeContent(
  baseNode: LearningNode,
  question: string,
  answerMarkdown: string
): Promise<LearningNode> {
  const response = await invoke<unknown>('update_node_content', {
    nodeId: baseNode.id,
    question,
    answerMarkdown,
    expectedQuestion: baseNode.question,
    expectedAnswerMarkdown: baseNode.answerMarkdown,
    expectedUpdatedAt: baseNode.updatedAt,
    owner: LOCK_OWNER,
  });
  return LearningNodeSchema.parse(response);
}

export async function deleteNodeSubtree(nodeId: string): Promise<DeleteNodeResponse> {
  const response = await invoke<unknown>('delete_node_subtree', {
    nodeId,
    owner: LOCK_OWNER,
  });
  return DeleteNodeResponseSchema.parse(response);
}
