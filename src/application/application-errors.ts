export type ApplicationErrorCode =
  | "session_busy"
  | "session_node_limit_reached"
  | "invalid_parent"
  | "node_not_found"
  | "node_not_retryable"
  | "stale_response"
  | "invalid_question"
  | "invalid_source_selection"
  | "not_learning_node";

export class ApplicationError extends Error {
  constructor(
    readonly code: ApplicationErrorCode,
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "ApplicationError";
  }
}

export function toApplicationUserMessage(error: ApplicationError): string {
  switch (error.code) {
    case "session_busy":
      return "当前学习会话正在处理另一个请求，请稍候。";
    case "session_node_limit_reached":
      return "当前会话已达到 50 个节点的 MVP 上限。";
    case "invalid_parent":
      return "无法在当前节点下创建分支，请重新打开学习节点。";
    case "node_not_found":
      return "找不到当前学习节点，请刷新学习导航。";
    case "node_not_retryable":
      return "只有生成失败的节点可以重试。";
    case "stale_response":
      return "已忽略过期的模型响应，较新的请求状态保持不变。";
    case "invalid_question":
      return "请输入非空问题。";
    case "invalid_source_selection":
      return "请先在编辑器中选择一段学习材料。";
    case "not_learning_node":
      return "当前文件不是 LearnBranch 学习节点。";
  }
}
