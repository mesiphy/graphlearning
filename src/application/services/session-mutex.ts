import { ApplicationError } from "../application-errors";

export class SessionMutex {
  private readonly activeSessionIds = new Set<string>();

  isLocked(sessionId: string): boolean {
    return this.activeSessionIds.has(sessionId);
  }

  async runExclusive<T>(
    sessionId: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    if (this.activeSessionIds.has(sessionId)) {
      throw new ApplicationError(
        "session_busy",
        "A request is already active for this learning session.",
      );
    }

    this.activeSessionIds.add(sessionId);
    try {
      return await operation();
    } finally {
      this.activeSessionIds.delete(sessionId);
    }
  }
}
