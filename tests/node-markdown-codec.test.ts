import { describe, expect, it } from "vitest";

import {
  NODE_BOUNDARIES,
  parseNodeMarkdown,
  renderNodeMarkdown,
} from "../src/codecs/node-markdown-codec";
import { MarkdownCodecError } from "../src/domain/domain-errors";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import validNodeFixture from "./fixtures/domain/learning-node.valid.json";

const validNode = validNodeFixture as LearningNodeV1;

function withoutBoundaryLines(markdown: string): string {
  return markdown
    .split("\n")
    .filter((line) => !line.startsWith("<!-- learnbranch:"))
    .join("\n");
}

describe("Node Markdown codec", () => {
  it("round-trips v1 fields and keeps source excerpts out of frontmatter", () => {
    const markdown = renderNodeMarkdown(validNode);
    const parsed = parseNodeMarkdown(markdown);
    const frontmatter = markdown.split("---")[1] ?? "";

    expect(parsed.node).toEqual(validNode);
    expect(parsed.format).toBe("controlled-v1");
    expect(parsed.writable).toBe(true);
    expect(parsed.warnings).toEqual([]);
    expect(frontmatter).not.toContain("source_excerpt");
    expect(frontmatter).not.toContain("这是一个多行摘录");
  });

  it("reads a user-edited answer from inside the controlled boundary", () => {
    const editedAnswer = "我修改后的回答。\n\n- 新增例子\n- 新增推导";
    const markdown = renderNodeMarkdown(validNode).replace(
      validNode.answerMarkdown,
      editedAnswer,
    );

    expect(parseNodeMarkdown(markdown).node.answerMarkdown).toBe(editedAnswer);
  });

  it("ignores a manually changed H1 because the question boundary is authoritative", () => {
    const markdown = renderNodeMarkdown(validNode).replace(
      "# 为什么注意力分数需要除以 √d？",
      "# 用户随手改过的标题",
    );

    expect(parseNodeMarkdown(markdown).node.question).toBe(validNode.question);
  });

  it("preserves intentional leading and trailing newlines inside a region", () => {
    const node: LearningNodeV1 = {
      ...validNode,
      answerMarkdown: "\n第一段\n",
    };

    expect(parseNodeMarkdown(renderNodeMarkdown(node)).node.answerMarkdown).toBe(
      node.answerMarkdown,
    );
  });

  it("parses the old heading layout read-only and emits a repair warning", () => {
    const legacy = withoutBoundaryLines(renderNodeMarkdown(validNode));
    const parsed = parseNodeMarkdown(legacy);

    expect(parsed.node).toEqual(validNode);
    expect(parsed.format).toBe("legacy-headings");
    expect(parsed.writable).toBe(false);
    expect(parsed.warnings.map((warning) => warning.code)).toContain(
      "legacy_headings_read_only",
    );
  });

  it("reads legacy source_excerpt frontmatter without rewriting", () => {
    const nodeWithoutSource: LearningNodeV1 = {
      ...validNode,
      sourceExcerpt: undefined,
    };
    const legacy = withoutBoundaryLines(renderNodeMarkdown(nodeWithoutSource)).replace(
      "schema_version: 1",
      'schema_version: 1\nsource_excerpt: "旧版摘录"',
    );
    const parsed = parseNodeMarkdown(legacy);

    expect(parsed.node.sourceExcerpt).toBe("旧版摘录");
    expect(parsed.warnings.map((warning) => warning.code)).toContain(
      "legacy_source_excerpt_frontmatter",
    );
  });

  it("rejects partial, duplicated and reordered boundaries", () => {
    const rendered = renderNodeMarkdown(validNode);
    const partial = rendered.replace(NODE_BOUNDARIES.answer.end, "");
    const duplicated = rendered.replace(
      NODE_BOUNDARIES.question.start,
      `${NODE_BOUNDARIES.question.start}\n${NODE_BOUNDARIES.question.start}`,
    );
    const reordered = rendered.replace(
      NODE_BOUNDARIES.answer.start,
      NODE_BOUNDARIES.userNotes.start,
    );
    const unknown = rendered.replace(
      "## 回答",
      "<!-- learnbranch:unknown:start -->\n\n## 回答",
    );

    for (const damaged of [partial, duplicated, reordered, unknown]) {
      try {
        parseNodeMarkdown(damaged);
        throw new Error("Expected damaged boundary error");
      } catch (error) {
        expect(error).toBeInstanceOf(MarkdownCodecError);
        expect((error as MarkdownCodecError).code).toBe("damaged_boundaries");
      }
    }
  });

  it("rejects reserved markers embedded in content", () => {
    const node: LearningNodeV1 = {
      ...validNode,
      answerMarkdown: `Do not write ${NODE_BOUNDARIES.answer.start} here.`,
    };

    try {
      renderNodeMarkdown(node);
      throw new Error("Expected reserved marker error");
    } catch (error) {
      expect(error).toBeInstanceOf(MarkdownCodecError);
      expect((error as MarkdownCodecError).code).toBe("reserved_marker_in_content");
    }
  });

  it("rejects a legacy file without required headings", () => {
    const invalidLegacy = withoutBoundaryLines(renderNodeMarkdown(validNode)).replace(
      "## 回答",
      "## 模型输出",
    );

    try {
      parseNodeMarkdown(invalidLegacy);
      throw new Error("Expected legacy format error");
    } catch (error) {
      expect(error).toBeInstanceOf(MarkdownCodecError);
      expect((error as MarkdownCodecError).code).toBe("legacy_format_invalid");
    }
  });
});
