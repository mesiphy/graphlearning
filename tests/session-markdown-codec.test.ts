import { describe, expect, it } from "vitest";

import { parseSessionMarkdown, renderSessionMarkdown } from "../src/codecs/session-markdown-codec";
import { MarkdownCodecError } from "../src/domain/domain-errors";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import validSessionFixture from "./fixtures/domain/learning-session.valid.json";

const validSession = validSessionFixture as LearningSessionV1;

describe("Session Markdown codec", () => {
  it("round-trips all v1 domain fields", () => {
    const markdown = renderSessionMarkdown(validSession);

    expect(parseSessionMarkdown(markdown)).toEqual(validSession);
    expect(markdown).toContain('type: "learning-session"');
    expect(markdown).toContain('# Transformer 学习');
    expect(markdown.endsWith("\n")).toBe(true);
  });

  it("quotes frontmatter strings with punctuation and Chinese safely", () => {
    const session: LearningSessionV1 = {
      ...validSession,
      title: '注意力: "查询/键"',
    };

    const markdown = renderSessionMarkdown(session);

    expect(parseSessionMarkdown(markdown)).toEqual(session);
    expect(markdown).toContain('title: "注意力: \\"查询/键\\""');
  });

  it("tolerates unknown user frontmatter without adding it to the domain object", () => {
    const markdown = renderSessionMarkdown(validSession).replace(
      'type: "learning-session"',
      'type: "learning-session"\ncustom_tag: "user-owned"',
    );

    expect(parseSessionMarkdown(markdown)).toEqual(validSession);
  });

  it("rejects missing frontmatter and unsupported versions", () => {
    expect(() => parseSessionMarkdown("# No frontmatter\n")).toThrow(
      MarkdownCodecError,
    );
    const future = renderSessionMarkdown(validSession).replace(
      "schema_version: 1",
      "schema_version: 2",
    );

    try {
      parseSessionMarkdown(future);
      throw new Error("Expected unsupported schema error");
    } catch (error) {
      expect(error).toBeInstanceOf(MarkdownCodecError);
      expect((error as MarkdownCodecError).code).toBe("unsupported_schema_version");
    }
  });
});
