import { describe, expect, it } from "vitest";

import { DomainError } from "../src/domain/domain-errors";
import { createDomainId, formatDisplayOrder } from "../src/services/node-id-generator";
import {
  createNodeFileName,
  createSessionFolderName,
  joinVaultPath,
  normalizeVaultPath,
  resolveFilePathConflict,
  resolveFolderPathConflict,
  slugifyTitle,
} from "../src/services/path-sanitizer";

describe("ID and display helpers", () => {
  it("uses UUIDs independently from file names", () => {
    const id = createDomainId(() => "55555555-5555-4555-8555-555555555555");
    expect(id).toBe("55555555-5555-4555-8555-555555555555");
    expect(formatDisplayOrder(1)).toBe("01");
    expect(formatDisplayOrder(123)).toBe("123");
  });

  it("rejects invalid generated IDs and display orders", () => {
    expect(() => createDomainId(() => "node-1")).toThrow(DomainError);
    expect(() => formatDisplayOrder(0)).toThrow(DomainError);
    expect(() => formatDisplayOrder(1.5)).toThrow(DomainError);
  });
});

describe("slugifyTitle", () => {
  it.each([
    ["注意力机制 入门", "注意力机制-入门"],
    ["Transformer: Q/K/V & Scale", "transformer-q-k-v-scale"],
    ["  全角ＡＢＣ　１２３  ", "全角abc-123"],
    ["***", "untitled"],
    ["CON", "note-con"],
  ])("converts %s to %s", (input, expected) => {
    expect(slugifyTitle(input)).toBe(expected);
  });

  it("caps slugs by Unicode code points", () => {
    expect(Array.from(slugifyTitle("知识".repeat(100)))).toHaveLength(64);
  });
});

describe("Vault paths and conflicts", () => {
  it("normalizes separators, duplicate separators and dot segments", () => {
    expect(normalizeVaultPath(" AI Learning\\Sessions//./会话.md ")).toBe(
      "AI Learning/Sessions/会话.md",
    );
    expect(joinVaultPath("AI Learning", "Sessions", "会话.md")).toBe(
      "AI Learning/Sessions/会话.md",
    );
  });

  it.each(["../secret.md", "AI Learning/../secret.md", "C:\\Vault\\note.md", "/note.md"])(
    "rejects unsafe path %s",
    (path) => {
      expect(() => normalizeVaultPath(path)).toThrow(DomainError);
    },
  );

  it("creates readable node and session names", () => {
    expect(createNodeFileName(3, "缩放点积注意力？")).toBe("03-缩放点积注意力.md");
    expect(createSessionFolderName(new Date(2026, 6, 23), "Transformer 入门")).toBe(
      "2026-07-23-transformer-入门",
    );
    expect(
      createSessionFolderName(
        "2026-07-23T00:30:00-07:00",
        "Transformer 入门",
      ),
    ).toBe("2026-07-23-transformer-入门");
  });

  it("resolves same-name files and folders deterministically", async () => {
    const occupied = new Set([
      "nodes/03-attention.md",
      "nodes/03-attention-2.md",
      "2026-07-23-transformer",
    ]);
    const exists = (path: string) => occupied.has(path);

    await expect(
      resolveFilePathConflict("nodes/03-attention.md", exists),
    ).resolves.toBe("nodes/03-attention-3.md");
    await expect(
      resolveFolderPathConflict("2026-07-23-transformer", exists),
    ).resolves.toBe("2026-07-23-transformer-2");
  });
});
