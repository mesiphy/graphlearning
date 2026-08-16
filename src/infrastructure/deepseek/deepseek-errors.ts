import type { NodeGenerationErrorCode } from "../../domain/learning-node";

export type DeepSeekErrorCode = NodeGenerationErrorCode;

interface DeepSeekErrorOptions {
  requestId: string;
  status?: number;
  retryable?: boolean;
}

export class DeepSeekError extends Error {
  readonly code: DeepSeekErrorCode;
  readonly requestId: string;
  readonly status?: number;
  readonly retryable: boolean;

  constructor(
    code: DeepSeekErrorCode,
    safeMessage: string,
    options: DeepSeekErrorOptions,
  ) {
    super(safeMessage);
    this.name = "DeepSeekError";
    this.code = code;
    this.requestId = options.requestId;
    this.status = options.status;
    this.retryable = options.retryable ?? false;
  }
}

export function mapHttpError(status: number, requestId: string): DeepSeekError {
  switch (status) {
    case 400:
      return new DeepSeekError("invalid_request", "DeepSeek rejected the request format.", {
        requestId,
        status,
      });
    case 401:
      return new DeepSeekError("invalid_api_key", "DeepSeek authentication failed.", {
        requestId,
        status,
      });
    case 402:
      return new DeepSeekError(
        "insufficient_balance",
        "The DeepSeek account has insufficient balance.",
        { requestId, status },
      );
    case 422:
      return new DeepSeekError(
        "invalid_parameters",
        "DeepSeek rejected one or more request parameters.",
        { requestId, status },
      );
    case 429:
      return new DeepSeekError("rate_limited", "DeepSeek rate limited the request.", {
        requestId,
        status,
        retryable: true,
      });
    case 500:
    case 503:
      return new DeepSeekError(
        "server_unavailable",
        "DeepSeek is temporarily unavailable.",
        { requestId, status, retryable: true },
      );
    default:
      if (status >= 500) {
        return new DeepSeekError(
          "server_unavailable",
          "DeepSeek is temporarily unavailable.",
          { requestId, status, retryable: true },
        );
      }

      return new DeepSeekError("unknown", "DeepSeek returned an unexpected status.", {
        requestId,
        status,
      });
  }
}

export function toUserMessage(error: DeepSeekError): string {
  return toUserMessageForCode(error.code);
}

export function toUserMessageForCode(code: DeepSeekErrorCode): string {
  switch (code) {
    case "missing_api_key":
      return "请先在插件设置中选择 DeepSeek API 密钥。";
    case "invalid_api_key":
      return "DeepSeek API 密钥无效，请重新选择。";
    case "insufficient_balance":
      return "DeepSeek 账户余额不足，请充值后重试。";
    case "rate_limited":
      return "DeepSeek 请求过于频繁，请稍后重试。";
    case "invalid_request":
    case "invalid_parameters":
      return "DeepSeek 请求参数无效，请检查模型设置。";
    case "server_unavailable":
      return "DeepSeek 服务暂时不可用，请稍后重试。";
    case "empty_response":
      return "DeepSeek 返回了空内容，请重试。";
    case "invalid_json":
      return "DeepSeek 返回格式无法解析，请重试。";
    case "content_filtered":
      return "DeepSeek 未返回内容，可能触发了内容过滤。";
    case "network_error":
      return "无法连接 DeepSeek，请检查网络后重试。";
    case "timeout":
      return "DeepSeek 响应超时，请稍后重试。";
    case "unknown":
      return "DeepSeek 请求失败，请稍后重试。";
  }
}
