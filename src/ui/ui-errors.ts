import {
  ApplicationError,
  toApplicationUserMessage,
} from "../application/application-errors";
import { LearningTreeValidationError } from "../domain/learning-tree";
import {
  DeepSeekError,
  toUserMessage,
} from "../infrastructure/deepseek/deepseek-errors";
import { LearningMapValidationError } from "../domain/learning-map-draft";
import { OrganizerInputError } from "../application/services/organizer-input-builder";
import { MarkdownMigrationError } from "../migrations/markdown-schema-migrator";
import { RepositoryError } from "../repositories/repository-errors";

export function toUiErrorMessage(error: unknown): string {
  if (error instanceof ApplicationError) return toApplicationUserMessage(error);
  if (error instanceof DeepSeekError) return toUserMessage(error);
  if (error instanceof OrganizerInputError) {
    return error.code === "empty_session"
      ? "当前学习会话没有可整理的节点。"
      : "当前学习会话无法在整理预算内安全处理。";
  }
  if (error instanceof LearningMapValidationError) {
    return "整理结果未通过本地来源和依赖校验。";
  }
  if (error instanceof LearningTreeValidationError) {
    return "学习树存在损坏关系，请检查重复 ID、parent_id 或循环引用。";
  }
  if (error instanceof MarkdownMigrationError) {
    return error.code === "future_schema_version"
      ? "该学习文件由更高版本的 LearnBranch 创建，当前版本不会改写它。"
      : "该学习文件需要先执行显式格式迁移。";
  }
  if (error instanceof RepositoryError) {
    return "无法读取或更新当前学习会话，请确认文件仍在原位置。";
  }
  return "操作失败，原有学习文件未被覆盖。";
}
