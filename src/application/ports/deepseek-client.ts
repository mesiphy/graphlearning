export const DEEPSEEK_MODELS = [
  "deepseek-v4-flash",
  "deepseek-v4-pro",
] as const;

export type DeepSeekModel = (typeof DEEPSEEK_MODELS)[number];
export type DeepSeekThinkingMode = "enabled" | "disabled";
export type DeepSeekReasoningEffort = "high" | "max";
export type DeepSeekResponseFormat = "text" | "json_object";
export type DeepSeekMessageRole = "system" | "user" | "assistant";
export type DeepSeekFinishReason =
  | "stop"
  | "length"
  | "content_filter"
  | "tool_calls"
  | "insufficient_system_resource";

export interface DeepSeekMessage {
  role: DeepSeekMessageRole;
  content: string;
}

export interface DeepSeekChatInput {
  model: DeepSeekModel;
  messages: DeepSeekMessage[];
  thinkingMode?: DeepSeekThinkingMode;
  reasoningEffort?: DeepSeekReasoningEffort;
  maxTokens?: number;
  responseFormat?: DeepSeekResponseFormat;
}

export interface DeepSeekUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  promptCacheHitTokens?: number;
  promptCacheMissTokens?: number;
  reasoningTokens?: number;
}

export interface DeepSeekChatResult {
  id: string;
  model: string;
  content: string;
  reasoningContent?: string;
  finishReason: DeepSeekFinishReason;
  usage: DeepSeekUsage;
}

export interface DeepSeekClient {
  chat(input: DeepSeekChatInput): Promise<DeepSeekChatResult>;
}
