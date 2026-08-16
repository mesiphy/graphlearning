import { z } from "zod";

const CanvasIdSchema = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => !/[\r\n]/u.test(value), "Canvas IDs must be a single line");

export const CanvasColorSchema = z.union([
  z.enum(["1", "2", "3", "4", "5", "6"]),
  z.string().regex(/^#[0-9a-f]{6}$/iu),
]);

export const CanvasSideSchema = z.enum(["top", "right", "bottom", "left"]);
export const CanvasEndSchema = z.enum(["none", "arrow"]);

const CanvasNodeBaseSchema = z.object({
  id: CanvasIdSchema,
  x: z.number().int(),
  y: z.number().int(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  color: CanvasColorSchema.optional(),
});

export const CanvasTextNodeSchema = CanvasNodeBaseSchema.extend({
  type: z.literal("text"),
  text: z.string(),
}).strict();

export const CanvasFileNodeSchema = CanvasNodeBaseSchema.extend({
  type: z.literal("file"),
  file: z.string().min(1),
  subpath: z.string().regex(/^#/u).optional(),
}).strict();

export const CanvasLinkNodeSchema = CanvasNodeBaseSchema.extend({
  type: z.literal("link"),
  url: z.string().min(1),
}).strict();

export const CanvasGroupNodeSchema = CanvasNodeBaseSchema.extend({
  type: z.literal("group"),
  label: z.string().optional(),
  background: z.string().min(1).optional(),
  backgroundStyle: z.enum(["cover", "ratio", "repeat"]).optional(),
}).strict();

export const CanvasNodeSchema = z.discriminatedUnion("type", [
  CanvasTextNodeSchema,
  CanvasFileNodeSchema,
  CanvasLinkNodeSchema,
  CanvasGroupNodeSchema,
]);

export const CanvasEdgeSchema = z
  .object({
    id: CanvasIdSchema,
    fromNode: CanvasIdSchema,
    fromSide: CanvasSideSchema.optional(),
    fromEnd: CanvasEndSchema.optional(),
    toNode: CanvasIdSchema,
    toSide: CanvasSideSchema.optional(),
    toEnd: CanvasEndSchema.optional(),
    color: CanvasColorSchema.optional(),
    label: z.string().optional(),
  })
  .strict();

/**
 * JSON Canvas 1.0 makes both top-level arrays optional. LearnBranch writers
 * always emit both arrays, while the parser remains compatible with the spec.
 */
export const JsonCanvasSchema = z
  .object({
    nodes: z.array(CanvasNodeSchema).optional(),
    edges: z.array(CanvasEdgeSchema).optional(),
  })
  .strict()
  .superRefine((canvas, context) => {
    const nodeIds = new Set<string>();
    for (const [index, node] of (canvas.nodes ?? []).entries()) {
      if (nodeIds.has(node.id)) {
        context.addIssue({
          code: "custom",
          message: "Canvas node IDs must be unique",
          path: ["nodes", index, "id"],
        });
      }
      nodeIds.add(node.id);
    }

    const edgeIds = new Set<string>();
    for (const [index, edge] of (canvas.edges ?? []).entries()) {
      if (edgeIds.has(edge.id)) {
        context.addIssue({
          code: "custom",
          message: "Canvas edge IDs must be unique",
          path: ["edges", index, "id"],
        });
      }
      edgeIds.add(edge.id);

      if (!nodeIds.has(edge.fromNode)) {
        context.addIssue({
          code: "custom",
          message: "Canvas edge source must reference an existing node",
          path: ["edges", index, "fromNode"],
        });
      }
      if (!nodeIds.has(edge.toNode)) {
        context.addIssue({
          code: "custom",
          message: "Canvas edge target must reference an existing node",
          path: ["edges", index, "toNode"],
        });
      }
    }
  });

export type CanvasColor = z.infer<typeof CanvasColorSchema>;
export type CanvasSide = z.infer<typeof CanvasSideSchema>;
export type CanvasEnd = z.infer<typeof CanvasEndSchema>;
export type CanvasTextNode = z.infer<typeof CanvasTextNodeSchema>;
export type CanvasFileNode = z.infer<typeof CanvasFileNodeSchema>;
export type CanvasLinkNode = z.infer<typeof CanvasLinkNodeSchema>;
export type CanvasGroupNode = z.infer<typeof CanvasGroupNodeSchema>;
export type CanvasNode = z.infer<typeof CanvasNodeSchema>;
export type CanvasEdge = z.infer<typeof CanvasEdgeSchema>;
export type JsonCanvas = z.infer<typeof JsonCanvasSchema>;

export function parseJsonCanvasJson(json: string): JsonCanvas {
  const parsed: unknown = JSON.parse(json) as unknown;
  return JsonCanvasSchema.parse(parsed);
}

export function serializeJsonCanvas(canvas: JsonCanvas): string {
  const validated = JsonCanvasSchema.parse(canvas);
  return `${JSON.stringify(validated, null, 2)}\n`;
}
