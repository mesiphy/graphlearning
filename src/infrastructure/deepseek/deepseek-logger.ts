import type { DeepSeekErrorCode } from "./deepseek-errors";

export type DurationBucket = "under_1s" | "1s_to_5s" | "5s_to_15s" | "15s_to_60s" | "over_60s";

export type DeepSeekLogEvent =
  | {
      type: "request_succeeded";
      requestId: string;
      attempts: number;
      duration: DurationBucket;
      promptTokens: number;
      completionTokens: number;
    }
  | {
      type: "request_retry";
      requestId: string;
      failedAttempt: number;
      nextAttempt: number;
      delayMs: number;
      code: DeepSeekErrorCode;
      status?: number;
    }
  | {
      type: "request_failed";
      requestId: string;
      attempts: number;
      duration: DurationBucket;
      code: DeepSeekErrorCode;
      status?: number;
    };

export interface DeepSeekLogger {
  record(event: DeepSeekLogEvent): void;
}

export const NOOP_DEEPSEEK_LOGGER: DeepSeekLogger = {
  record: () => undefined,
};

export function durationBucket(milliseconds: number): DurationBucket {
  if (milliseconds < 1_000) return "under_1s";
  if (milliseconds < 5_000) return "1s_to_5s";
  if (milliseconds < 15_000) return "5s_to_15s";
  if (milliseconds < 60_000) return "15s_to_60s";
  return "over_60s";
}
