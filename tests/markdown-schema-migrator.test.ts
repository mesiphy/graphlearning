import { describe, expect, it } from "vitest";

import { renderNodeMarkdown } from "../src/codecs/node-markdown-codec";
import { renderSessionMarkdown } from "../src/codecs/session-markdown-codec";
import { LearningNodeV1Schema } from "../src/domain/learning-node";
import { LearningSessionV1Schema } from "../src/domain/learning-session";
import {
  MarkdownMigrationError,
  MarkdownSchemaMigrator,
} from "../src/migrations/markdown-schema-migrator";
import validNode from "./fixtures/domain/learning-node.valid.json";
import validSession from "./fixtures/domain/learning-session.valid.json";

describe("MarkdownSchemaMigrator", () => {
  const sessionMarkdown = renderSessionMarkdown(
    LearningSessionV1Schema.parse(validSession),
  );
  const nodeMarkdown = renderNodeMarkdown(LearningNodeV1Schema.parse(validNode));

  it("treats current v1 documents as an explicit no-op", () => {
    const migrator = new MarkdownSchemaMigrator();

    expect(migrator.migrate(sessionMarkdown, "session")).toEqual({
      markdown: sessionMarkdown,
      kind: "session",
      fromVersion: 1,
      toVersion: 1,
      appliedVersions: [],
    });
    expect(migrator.migrate(nodeMarkdown, "node").appliedVersions).toEqual([]);
  });

  it("rejects an unknown higher schema version", () => {
    const future = sessionMarkdown.replace("schema_version: 1", "schema_version: 2");

    expectMigrationError(
      () => new MarkdownSchemaMigrator().migrate(future, "session"),
      "future_schema_version",
    );
  });

  it("requires an explicit path for a lower schema version", () => {
    const legacy = sessionMarkdown.replace("schema_version: 1", "schema_version: 0");

    expectMigrationError(
      () => new MarkdownSchemaMigrator().migrate(legacy, "session"),
      "migration_required",
    );
  });

  it("runs a registered lower-version migration and verifies its output", () => {
    const legacy = sessionMarkdown.replace("schema_version: 1", "schema_version: 0");
    const migrator = new MarkdownSchemaMigrator([
      {
        kind: "session",
        fromVersion: 0,
        toVersion: 1,
        migrate: (markdown) =>
          markdown.replace("schema_version: 0", "schema_version: 1"),
      },
    ]);

    const result = migrator.migrate(legacy, "session");

    expect(result.markdown).toBe(sessionMarkdown);
    expect(result.appliedVersions).toEqual([0]);
    expect(result.toVersion).toBe(1);
  });

  it("rejects a migration that does not produce its declared version", () => {
    const legacy = sessionMarkdown.replace("schema_version: 1", "schema_version: 0");
    const migrator = new MarkdownSchemaMigrator([
      {
        kind: "session",
        fromVersion: 0,
        toVersion: 1,
        migrate: (markdown) => markdown,
      },
    ]);

    expectMigrationError(
      () => migrator.migrate(legacy, "session"),
      "invalid_migration",
    );
  });
});

function expectMigrationError(
  action: () => unknown,
  code: MarkdownMigrationError["code"],
): void {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(MarkdownMigrationError);
    if (error instanceof MarkdownMigrationError) {
      expect(error.code).toBe(code);
      return;
    }
  }
  throw new Error("Expected schema migration to fail.");
}
