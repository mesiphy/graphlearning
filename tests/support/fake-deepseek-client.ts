import type {
  DeepSeekChatInput,
  DeepSeekChatResult,
  DeepSeekClient,
} from "../../src/application/ports/deepseek-client";

export type FakeDeepSeekHandler = (
  input: DeepSeekChatInput,
) => DeepSeekChatResult | Promise<DeepSeekChatResult>;

export class FakeDeepSeekClient implements DeepSeekClient {
  readonly calls: DeepSeekChatInput[] = [];
  private readonly handlers: FakeDeepSeekHandler[] = [];

  enqueueSuccess(
    content: string,
    usage: Partial<DeepSeekChatResult["usage"]> = {},
  ): void {
    this.handlers.push((input) => ({
      id: `fake-chat-${this.calls.length}`,
      model: input.model,
      content,
      finishReason: "stop",
      usage: {
        promptTokens: usage.promptTokens ?? 100,
        completionTokens: usage.completionTokens ?? 20,
        totalTokens: usage.totalTokens ?? 120,
        promptCacheHitTokens: usage.promptCacheHitTokens,
        promptCacheMissTokens: usage.promptCacheMissTokens,
        reasoningTokens: usage.reasoningTokens,
      },
    }));
  }

  enqueueFailure(error: Error): void {
    this.handlers.push(() => {
      throw error;
    });
  }

  enqueue(handler: FakeDeepSeekHandler): void {
    this.handlers.push(handler);
  }

  async chat(input: DeepSeekChatInput): Promise<DeepSeekChatResult> {
    this.calls.push({
      ...input,
      messages: input.messages.map((message) => ({ ...message })),
    });
    const handler = this.handlers.shift();
    if (handler === undefined) {
      throw new Error("No Fake DeepSeek response was queued.");
    }
    return handler(input);
  }
}
