import type { LearningNodeV1 } from "../domain/learning-node";
import type { RebuiltLearningTree } from "../domain/learning-tree";
import type { StoredLearningNode } from "../repositories/node-repository";

export interface LearningNavigatorNodeViewModel {
  readonly id: string;
  readonly filePath: string;
  readonly title: string;
  readonly statusIcon: string;
  readonly learningStatus: LearningNodeV1["learningStatus"];
  readonly questionType: LearningNodeV1["questionType"];
  readonly generationStatus: LearningNodeV1["generationStatus"];
  readonly generationLabel?: string;
  readonly usageLabel?: string;
  readonly current: boolean;
  readonly children: readonly LearningNavigatorNodeViewModel[];
}

export interface LearningNavigatorViewModel {
  readonly sessionTitle: string;
  readonly nodeCount: number;
  readonly currentPath: readonly LearningNavigatorNodeViewModel[];
  readonly root: LearningNavigatorNodeViewModel;
}

export function buildLearningNavigatorViewModel(
  tree: RebuiltLearningTree,
  nodeFiles: readonly StoredLearningNode[],
  currentNodeId?: string,
): LearningNavigatorViewModel {
  const filesById = new Map(
    nodeFiles.map((record) => [record.node.id, record.filePath] as const),
  );
  const modelsById = new Map<string, LearningNavigatorNodeViewModel>();

  for (const node of [...tree.preorder].reverse()) {
    const filePath = filesById.get(node.id);
    if (filePath === undefined) {
      throw new Error("A learning tree node has no Markdown file.");
    }
    const children = (tree.childrenByParentId.get(node.id) ?? []).map((child) => {
      const childModel = modelsById.get(child.id);
      if (childModel === undefined) {
        throw new Error("Learning Navigator child ordering is inconsistent.");
      }
      return childModel;
    });
    modelsById.set(node.id, {
      id: node.id,
      filePath,
      title: readableQuestion(node.question),
      statusIcon: statusIcon(node.learningStatus),
      learningStatus: node.learningStatus,
      questionType: node.questionType,
      generationStatus: node.generationStatus,
      generationLabel: generationLabel(node.generationStatus),
      usageLabel: usageLabel(node),
      current: node.id === currentNodeId,
      children,
    });
  }

  const root = modelsById.get(tree.root.id);
  if (root === undefined) throw new Error("Learning Navigator root is missing.");
  return {
    sessionTitle: tree.session.title,
    nodeCount: tree.nodesById.size,
    currentPath: buildCurrentPath(tree, modelsById, currentNodeId),
    root,
  };
}

function buildCurrentPath(
  tree: RebuiltLearningTree,
  modelsById: ReadonlyMap<string, LearningNavigatorNodeViewModel>,
  currentNodeId: string | undefined,
): LearningNavigatorNodeViewModel[] {
  if (currentNodeId === undefined) return [];
  const reversed: LearningNavigatorNodeViewModel[] = [];
  let current = tree.nodesById.get(currentNodeId);
  while (current !== undefined) {
    const model = modelsById.get(current.id);
    if (model === undefined) break;
    reversed.push(model);
    current = current.parentId === null
      ? undefined
      : tree.nodesById.get(current.parentId);
  }
  return reversed.reverse();
}

function readableQuestion(question: string): string {
  const firstLine = question
    .split(/\r?\n/u)
    .find((line) => line.trim() !== "")
    ?.trim()
    .replace(/^#+\s*/u, "") ?? "学习节点";
  return Array.from(firstLine).slice(0, 100).join("");
}

function statusIcon(status: LearningNodeV1["learningStatus"]): string {
  switch (status) {
    case "todo":
      return "○";
    case "exploring":
      return "◐";
    case "understood":
      return "●";
    case "uncertain":
      return "?";
  }
}

function generationLabel(
  status: LearningNodeV1["generationStatus"],
): string | undefined {
  switch (status) {
    case "draft":
      return "草稿";
    case "generating":
      return "生成中";
    case "failed":
      return "失败";
    case "ready":
      return undefined;
  }
}

function usageLabel(node: LearningNodeV1): string | undefined {
  if (node.usage === undefined) return undefined;
  const parts = [
    `输入 ${node.usage.promptTokens}`,
    node.usage.cacheHitTokens === undefined
      ? undefined
      : `缓存命中 ${node.usage.cacheHitTokens}`,
    `输出 ${node.usage.completionTokens}`,
    node.usage.reasoningTokens === undefined
      ? undefined
      : `推理 ${node.usage.reasoningTokens}`,
  ].filter((part): part is string => part !== undefined);
  return parts.join(" · ");
}
