import { z } from "zod";

import {
  DEEPSEEK_MODELS,
  type DeepSeekModel,
} from "../application/ports/deepseek-client";

export const SETTINGS_SCHEMA_VERSION = 1;
export const DEFAULT_DEEPSEEK_MODEL: DeepSeekModel = "deepseek-v4-flash";
export const DEFAULT_ORGANIZER_MODEL: DeepSeekModel = "deepseek-v4-flash";
export const DEFAULT_REQUEST_TIMEOUT_MS = 45_000;

const secretNameSchema = z
  .string()
  .trim()
  .max(128)
  .refine(
    (value) => value === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value),
    "Secret name must be lowercase alphanumeric with optional dashes",
  );

export const LearnBranchSettingsSchema = z
  .object({
    schemaVersion: z.literal(SETTINGS_SCHEMA_VERSION),
    installationId: z.uuid(),
    apiSecretName: secretNameSchema,
    model: z.enum(DEEPSEEK_MODELS),
    organizerModel: z.enum(DEEPSEEK_MODELS).default(DEFAULT_ORGANIZER_MODEL),
    requestTimeoutMs: z.number().int().min(5_000).max(120_000),
  })
  .strict();

export type LearnBranchSettings = z.infer<typeof LearnBranchSettingsSchema>;
export type InstallationIdFactory = () => string;

export function createDefaultSettings(
  createInstallationId: InstallationIdFactory = () => crypto.randomUUID(),
): LearnBranchSettings {
  return LearnBranchSettingsSchema.parse({
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    installationId: createInstallationId(),
    apiSecretName: "",
    model: DEFAULT_DEEPSEEK_MODEL,
    organizerModel: DEFAULT_ORGANIZER_MODEL,
    requestTimeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
  });
}
