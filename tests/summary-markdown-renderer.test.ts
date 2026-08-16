import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { renderLearningSummary } from "../src/application/services/summary-markdown-renderer";
import { parseMarkdownDocument } from "../src/codecs/frontmatter-codec";
import {
  parseLearningMapDraft,
  type LearningMapDraft,
} from "../src/domain/learning-map-draft";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import type { StoredLearningNode } from "../src/repositories/node-repository";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const A_ID = "22222222-2222-4222-8222-222222222222";
const B_ID = "44444444-4444-4444-8444-444444444444";
const C_ID = "66666666-6666-4666-8666-666666666666";
const ALLOWED_IDS = new Set([A_ID, B_ID, C_ID]);
const GENERATED_AT = "2026-07-23T10:15:30+08:00";

const validFixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/organizer/learning-map.valid.json", import.meta.url),
    "utf8",
  ),
) as unknown;

describe("Summary Markdown renderer", () => {
  it("renders every section with links derived only from stored node paths", () => {
    const draft = parseLearningMapDraft(validFixture, ALLOWED_IDS);
    const markdown = renderLearningSummary({
      session,
      draft,
      nodeFiles,
      generatedAt: GENERATED_AT,
      model: "deepseek-v4-pro",
    });
    const document = parseMarkdownDocument(markdown);

    expect(document.frontmatter).toEqual({
      type: "learning-summary",
      learning_session: SESSION_ID,
      generated_at: GENERATED_AT,
      model: "deepseek-v4-pro",
      schema_version: 1,
    });
    expect(document.body).toContain("# Transformer 学习总结");
    expect(document.body).toContain("## 建议学习顺序");
    expect(document.body).toContain("## 核心认识");
    expect(document.body).toContain("## 尚未解决的问题");
    expect(document.body).toContain("## 偏离主线但值得保留");
    expect(document.body).toContain("## 建议下一步");
    expect(document.body).toContain(
      "[[AI Learning/Sessions/test/nodes/01-root|来源：A 根问题]]",
    );
    expect(document.body).toContain(
      "[[AI Learning/Sessions/test/nodes/02-scaled|来源：B 缩放点积]]",
    );
    expect(document.body).not.toContain(".md|来源");
  });

  it("neutralizes model-authored Markdown and Wiki Links", () => {
    const candidate = structuredClone(validFixture) as LearningMapDraft;
    candidate.title = "标题\n---\n[[伪造路径]]";
    candidate.keyInsights[0]!.text =
      "认识\n## 注入标题\n[[private/secret|伪造来源]]";
    const draft = parseLearningMapDraft(candidate, ALLOWED_IDS);

    const markdown = renderLearningSummary({
      session,
      draft,
      nodeFiles,
      generatedAt: GENERATED_AT,
      model: "deepseek-v4-pro",
    });

    expect(markdown).not.toContain("[[伪造路径]]");
    expect(markdown).not.toContain("[[private/secret");
    expect(markdown).not.toContain("\n## 注入标题");
    expect(markdown.match(/\[\[/gu)).toHaveLength(8);
  });
});

const session: LearningSessionV1 = {
  schemaVersion: 1,
  id: SESSION_ID,
  title: "Transformer",
  rootNodeId: A_ID,
  status: "active",
  createdAt: "2026-07-23T09:00:00+08:00",
  updatedAt: "2026-07-23T09:00:00+08:00",
};

const nodeFiles: readonly StoredLearningNode[] = [
  storedNode("AI Learning/Sessions/test/nodes/01-root.md", A_ID, null, "A 根问题"),
  storedNode(
    "AI Learning/Sessions/test/nodes/02-scaled.md",
    B_ID,
    A_ID,
    "B 缩放点积",
  ),
  storedNode(
    "AI Learning/Sessions/test/nodes/03-branch.md",
    C_ID,
    A_ID,
    "C 注意力类比",
  ),
];

function storedNode(
  filePath: string,
  id: string,
  parentId: string | null,
  question: string,
): StoredLearningNode {
  const node: LearningNodeV1 = {
    schemaVersion: 1,
    id,
    sessionId: SESSION_ID,
    parentId,
    question,
    answerMarkdown: `Answer for ${question}`,
    userNotesMarkdown: "",
    questionType: parentId === null ? "root" : "deepening",
    learningStatus: "exploring",
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:05+08:00",
    model: "deepseek-v4-flash",
    thinkingEnabled: false,
  };
  return { filePath, node, writable: true, warnings: [] };
}
