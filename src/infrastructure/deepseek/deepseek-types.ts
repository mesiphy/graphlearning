import { z } from "zod";

import { DEEPSEEK_MODELS } from "../../application/ports/deepseek-client";

export const DeepSeekChatInputSchema = z
  .object({
    model: z.enum(DEEPSEEK_MODELS),
    messages: z
      .array(
        z
          .object({
            role: z.enum(["system", "user", "assistant"]),
            content: z.string().min(1).max(120_000),
          })
          .strict(),
      )
      .min(1)
      .max(100),
    thinkingMode: z.enum(["enabled", "disabled"]).default("disabled"),
    reasoningEffort: z.enum(["high", "max"]).optional(),
    maxTokens: z.number().int().min(1).max(384_000).optional(),
    responseFormat: z.enum(["text", "json_object"]).default("text"),
  })
  .strict()
  .superRefine((value, context) => {
    const totalCharacters = value.messages.reduce(
      (total, message) => total + message.content.length,
      0,
    );

    if (totalCharacters > 120_000) {
      context.addIssue({
        code: "custom",
        message: "Combined message content exceeds 120,000 characters",
        path: ["messages"],
      });
    }

    if (value.thinkingMode === "disabled" && value.reasoningEffort !== undefined) {
      context.addIssue({
        code: "custom",
        message: "Reasoning effort is only valid when thinking mode is enabled",
        path: ["reasoningEffort"],
      });
    }
  });

export type ValidatedDeepSeekChatInput = z.output<typeof DeepSeekChatInputSchema>;

export const DeepSeekApiResponseSchema = z.object({
  id: z.string().min(1),
  choices: z.array(
    z.object({
      finish_reason: z.enum([
        "stop",
        "length",
        "content_filter",
        "tool_calls",
        "insufficient_system_resource",
      ]),
      index: z.number().int().nonnegative(),
      message: z.object({
        content: z.string().nullable(),
        reasoning_content: z.string().nullable().optional(),
        role: z.literal("assistant"),
      }),
    }),
  ),
  created: z.number().int().nonnegative(),
  model: z.string().min(1),
  object: z.literal("chat.completion"),
  system_fingerprint: z.string().optional(),
  usage: z.object({
    completion_tokens: z.number().int().nonnegative(),
    prompt_tokens: z.number().int().nonnegative(),
    prompt_cache_hit_tokens: z.number().int().nonnegative().optional(),
    prompt_cache_miss_tokens: z.number().int().nonnegative().optional(),
    total_tokens: z.number().int().nonnegative(),
    completion_tokens_details: z
      .object({
        reasoning_tokens: z.number().int().nonnegative().optional(),
      })
      .nullable()
      .optional(),
  }),
});
