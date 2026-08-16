export type Sleep = (milliseconds: number) => Promise<void>;

export interface RetryPolicy {
  maxAttempts: number;
  delaysMs: readonly number[];
  sleep: Sleep;
}

export interface RetryEvent {
  failedAttempt: number;
  nextAttempt: number;
  delayMs: number;
  error: unknown;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 3,
  delaysMs: [1_000, 2_000],
  sleep: (milliseconds) =>
    new Promise((resolve) => {
      globalThis.setTimeout(resolve, milliseconds);
    }),
};

export async function executeWithRetry<T>(
  operation: (attempt: number) => Promise<T>,
  shouldRetry: (error: unknown) => boolean,
  onRetry: (event: RetryEvent) => void,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY,
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(3, Math.trunc(policy.maxAttempts)));

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= maxAttempts || !shouldRetry(error)) {
        throw error;
      }

      const delayMs = policy.delaysMs[attempt - 1] ?? 0;
      onRetry({
        failedAttempt: attempt,
        nextAttempt: attempt + 1,
        delayMs,
        error,
      });
      await policy.sleep(delayMs);
    }
  }

  throw new Error("Retry loop exited unexpectedly");
}
