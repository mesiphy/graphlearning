import { renderMarkdownDocument } from "../../codecs/frontmatter-codec";
import {
  assertLearningMapSemantics,
  type LearningMapDraft,
} from "../../domain/learning-map-draft";
import type { LearningSessionV1 } from "../../domain/learning-session";
import type { StoredLearningNode } from "../../repositories/node-repository";

export interface SummaryRenderInput {
  readonly session: LearningSessionV1;
  readonly draft: LearningMapDraft;
  readonly nodeFiles: readonly StoredLearningNode[];
  readonly generatedAt: string;
  readonly model: string;
}

export function renderLearningSummary(input: SummaryRenderInput): string {
  const nodesById = new Map(
    input.nodeFiles.map((record) => [record.node.id, record] as const),
  );
  assertLearningMapSemantics(input.draft, new Set(nodesById.keys()));

  const body: string[] = [
    `# ${escapeMarkdownInline(input.draft.title)}`,
    "",
    "## 建议学习顺序",
    "",
  ];
  const learningPath = [...input.draft.learningPath].sort(
    (left, right) => left.order - right.order,
  );
  for (const step of learningPath) {
    body.push(
      `${step.order}. ${escapeMarkdownInline(step.title)}`,
      `   - 原因：${escapeMarkdownInline(step.reason)}`,
      `   - 来源：${renderSourceLinks([step.nodeId], nodesById)}`,
    );
    if (step.prerequisiteNodeIds.length > 0) {
      body.push(
        `   - 前置：${renderSourceLinks(step.prerequisiteNodeIds, nodesById)}`,
      );
    }
    body.push("");
  }

  body.push("## 核心认识", "");
  for (const insight of input.draft.keyInsights) {
    body.push(
      `- ${escapeMarkdownInline(insight.text)}`,
      `  - 来源：${renderSourceLinks(insight.sourceNodeIds, nodesById)}`,
      "",
    );
  }

  body.push("## 尚未解决的问题", "");
  if (input.draft.unresolvedQuestions.length === 0) {
    body.push("- 暂无。", "");
  } else {
    for (const question of input.draft.unresolvedQuestions) {
      body.push(
        `- ${escapeMarkdownInline(question.question)}`,
        `  - 优先级：${priorityLabel(question.priority)}`,
        `  - 来源：${renderSourceLinks(question.sourceNodeIds, nodesById)}`,
        "",
      );
    }
  }

  body.push("## 偏离主线但值得保留", "");
  if (input.draft.sideBranches.length === 0) {
    body.push("- 暂无。", "");
  } else {
    for (const branch of input.draft.sideBranches) {
      body.push(
        `- ${escapeMarkdownInline(branch.title)}`,
        `  - 原因：${escapeMarkdownInline(branch.reason)}`,
        `  - 来源：${renderSourceLinks(branch.sourceNodeIds, nodesById)}`,
        "",
      );
    }
  }

  body.push(
    "## 建议下一步",
    "",
    escapeMarkdownInline(input.draft.suggestedNextStep.question),
    "",
    `来源：${renderSourceLinks(
      input.draft.suggestedNextStep.basedOnNodeIds,
      nodesById,
    )}`,
  );

  return renderMarkdownDocument(
    [
      ["type", "learning-summary"],
      ["learning_session", input.session.id],
      ["generated_at", input.generatedAt],
      ["model", input.model],
      ["schema_version", 1],
    ],
    body.join("\n"),
  );
}

function renderSourceLinks(
  nodeIds: readonly string[],
  nodesById: ReadonlyMap<string, StoredLearningNode>,
): string {
  return nodeIds
    .map((nodeId) => {
      const record = nodesById.get(nodeId);
      if (record === undefined) {
        throw new Error("A validated summary source node is missing.");
      }
      const target = encodeWikiTarget(record.filePath.replace(/\.md$/iu, ""));
      const label = safeWikiAlias(readableQuestion(record.node.question));
      return `[[${target}|来源：${label}]]`;
    })
    .join("、");
}

function readableQuestion(question: string): string {
  const firstLine =
    question
      .split(/\r?\n/u)
      .find((line) => line.trim() !== "")
      ?.trim()
      .replace(/^#+\s*/u, "") ?? "学习节点";
  return Array.from(firstLine).slice(0, 80).join("");
}

function encodeWikiTarget(value: string): string {
  return value
    .replace(/%/gu, "%25")
    .replace(/\[/gu, "%5B")
    .replace(/\]/gu, "%5D")
    .replace(/#/gu, "%23")
    .replace(/\^/gu, "%5E")
    .replace(/\|/gu, "%7C");
}

function safeWikiAlias(value: string): string {
  return value
    .replace(/\r?\n/gu, " ")
    .replace(/\[/gu, "［")
    .replace(/\]/gu, "］")
    .replace(/\|/gu, "｜")
    .replace(/\s+/gu, " ")
    .trim();
}

function escapeMarkdownInline(value: string): string {
  return value
    .replace(/\r?\n/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/\\/gu, "\\\\")
    .replace(/([`*_{}[\]<>()#+.!|~-])/gu, "\\$1");
}

function priorityLabel(priority: "high" | "medium" | "low"): string {
  switch (priority) {
    case "high":
      return "高";
    case "medium":
      return "中";
    case "low":
      return "低";
  }
}
