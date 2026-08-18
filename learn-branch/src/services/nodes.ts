import { invoke } from '@tauri-apps/api/core';
import {
  AnswerDraftSchema,
  DeleteNodeResponseSchema,
  ExportBranchResponseSchema,
  LearningNodeSchema,
  type AnswerDraft,
  type DeleteNodeResponse,
  type ExportBranchResponse,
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
  answerMarkdown: string,
  fileName?: string
): Promise<LearningNode> {
  const response = await invoke<unknown>('update_node_content', {
    nodeId: baseNode.id,
    question,
    answerMarkdown,
    ...(fileName ? { fileName } : {}),
    expectedQuestion: baseNode.question,
    expectedAnswerMarkdown: baseNode.answerMarkdown,
    expectedUpdatedAt: baseNode.updatedAt,
    owner: LOCK_OWNER,
  });
  return LearningNodeSchema.parse(response);
}

export async function exportBranchNote(
  nodeId: string,
  fileName?: string
): Promise<ExportBranchResponse> {
  const response = await invoke<unknown>('export_branch_note', {
    nodeId,
    ...(fileName ? { fileName } : {}),
    owner: LOCK_OWNER,
  });
  return ExportBranchResponseSchema.parse(response);
}

export async function deleteNodeSubtree(nodeId: string): Promise<DeleteNodeResponse> {
  const response = await invoke<unknown>('delete_node_subtree', {
    nodeId,
    owner: LOCK_OWNER,
  });
  return DeleteNodeResponseSchema.parse(response);
}
