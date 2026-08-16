import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  JsonCanvasSchema,
  parseJsonCanvasJson,
  serializeJsonCanvas,
} from "../src/infrastructure/canvas/json-canvas";

const validFixtureJson = readFileSync(
  new URL("./fixtures/canvas/json-canvas.valid.json", import.meta.url),
  "utf8",
);

describe("JSON Canvas 1.0 runtime validation", () => {
  it("parses all four standard node types and standard edge fields", () => {
    const canvas = parseJsonCanvasJson(validFixtureJson);

    expect(canvas.nodes?.map((node) => node.type)).toEqual([
      "group",
      "text",
      "file",
      "link",
    ]);
    expect(canvas.edges).toHaveLength(2);
    expect(canvas.edges?.[0]).toMatchObject({
      fromSide: "right",
      fromEnd: "none",
      toSide: "left",
      toEnd: "arrow",
      label: "深入",
    });
  });

  it("accepts the spec's optional top-level arrays", () => {
    expect(JsonCanvasSchema.parse({})).toEqual({});
  });

  it("rejects invalid geometry, colors, subpaths and type-specific fields", () => {
    const base = JSON.parse(validFixtureJson) as {
      nodes: Record<string, unknown>[];
      edges: Record<string, unknown>[];
    };

    expect(
      JsonCanvasSchema.safeParse({
        ...base,
        nodes: base.nodes.map((node, index) =>
          index === 1 ? { ...node, x: 0.5 } : node,
        ),
      }).success,
    ).toBe(false);
    expect(
      JsonCanvasSchema.safeParse({
        ...base,
        nodes: base.nodes.map((node, index) =>
          index === 1 ? { ...node, width: 0, color: "7" } : node,
        ),
      }).success,
    ).toBe(false);
    expect(
      JsonCanvasSchema.safeParse({
        ...base,
        nodes: base.nodes.map((node, index) =>
          index === 2 ? { ...node, subpath: "回答" } : node,
        ),
      }).success,
    ).toBe(false);
    expect(
      JsonCanvasSchema.safeParse({
        nodes: [
          {
            id: "bad-file",
            type: "file",
            x: 0,
            y: 0,
            width: 100,
            height: 100,
            text: "wrong field",
          },
        ],
        edges: [],
      }).success,
    ).toBe(false);
  });

  it("rejects duplicate IDs and dangling edge endpoints", () => {
    const duplicateNodes = {
      nodes: [
        {
          id: "same",
          type: "text",
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          text: "A",
        },
        {
          id: "same",
          type: "text",
          x: 200,
          y: 0,
          width: 100,
          height: 100,
          text: "B",
        },
      ],
      edges: [],
    };
    const danglingEdge = {
      nodes: duplicateNodes.nodes.slice(0, 1),
      edges: [
        {
          id: "edge",
          fromNode: "same",
          toNode: "missing",
        },
      ],
    };

    expect(JsonCanvasSchema.safeParse(duplicateNodes).success).toBe(false);
    expect(JsonCanvasSchema.safeParse(danglingEdge).success).toBe(false);
  });

  it("serializes validated JSON deterministically with a trailing newline", () => {
    const canvas = parseJsonCanvasJson(validFixtureJson);
    const first = serializeJsonCanvas(canvas);
    const second = serializeJsonCanvas(canvas);

    expect(first).toBe(second);
    expect(first.endsWith("\n")).toBe(true);
    expect(parseJsonCanvasJson(first)).toEqual(canvas);
  });
});
