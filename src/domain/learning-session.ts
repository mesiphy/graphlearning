import { z } from "zod";

import {
  DOMAIN_SCHEMA_VERSION,
  DomainUuidSchema,
  IsoDateTimeSchema,
  VaultPathSchema,
  isChronological,
} from "./domain-primitives";

export const LearningSessionStatusSchema = z.enum([
  "active",
  "organized",
  "archived",
]);

export type LearningSessionStatus = z.infer<typeof LearningSessionStatusSchema>;

export const LearningSessionV1Schema = z
  .object({
    schemaVersion: z.literal(DOMAIN_SCHEMA_VERSION),
    id: DomainUuidSchema,
    title: z
      .string()
      .min(1)
      .max(200)
      .refine((value) => value.trim() === value, "Title must not have outer whitespace")
      .refine((value) => !/[\r\n]/u.test(value), "Title must be a single line"),
    rootNodeId: DomainUuidSchema,
    status: LearningSessionStatusSchema,
    sourceNotePath: VaultPathSchema.optional(),
    latestSummaryPath: VaultPathSchema.optional(),
    latestCanvasPath: VaultPathSchema.optional(),
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (!isChronological(value.createdAt, value.updatedAt)) {
      context.addIssue({
        code: "custom",
        message: "updatedAt must not be earlier than createdAt",
        path: ["updatedAt"],
      });
    }
  });

export type LearningSessionV1 = z.infer<typeof LearningSessionV1Schema>;
