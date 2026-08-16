import { App, Modal, Notice, Setting, type ButtonComponent } from "obsidian";

import type {
  OrganizeLearningSessionPreview,
  OrganizeLearningSessionResult,
} from "../application/use-cases/organize-learning-session";
import { toUiErrorMessage } from "./ui-errors";

export interface OrganizeLearningSessionModalOptions {
  readonly preview: () => Promise<OrganizeLearningSessionPreview>;
  readonly execute: () => Promise<OrganizeLearningSessionResult>;
  readonly onComplete: (result: OrganizeLearningSessionResult) => Promise<void>;
}

export class OrganizeLearningSessionModal extends Modal {
  private scopeElement?: HTMLElement;
  private previewSequence = 0;

  constructor(
    app: App,
    private readonly options: OrganizeLearningSessionModalOptions,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle("整理学习会话");
    this.contentEl.empty();
    this.contentEl.createEl("p", {
      text: "将当前会话的节点问题、回答、问题类型和学习状态发送给模型；不会发送文件路径。",
    });
    this.scopeElement = this.contentEl.createDiv({
      cls: "learn-branch-sending-scope",
      text: "正在计算整理范围…",
    });

    new Setting(this.contentEl).addButton((button) => {
      button.setButtonText("整理并生成总结").setCta().setDisabled(true);
      button.onClick(async () => {
        button.setDisabled(true).setButtonText("正在整理…");
        try {
          const result = await this.options.execute();
          this.close();
          await this.options.onComplete(result);
          new Notice(
            result.outcome === "ready"
              ? "学习总结已生成。"
              : "整理结果未通过校验，原始结果已保存。",
          );
        } catch (error) {
          new Notice(toUiErrorMessage(error));
          button.setDisabled(false).setButtonText("整理并生成总结");
        }
      });
      void this.loadPreview(button);
    });
  }

  onClose(): void {
    this.previewSequence += 1;
    this.contentEl.empty();
  }

  private async loadPreview(button: ButtonComponent): Promise<void> {
    const sequence = ++this.previewSequence;
    try {
      const preview = await this.options.preview();
      if (sequence !== this.previewSequence) return;
      const truncation =
        preview.truncatedNodeIds.length === 0
          ? ""
          : ` · ${preview.truncatedNodeIds.length} 个节点内容按预算截断`;
      this.scopeElement?.setText(
        `本次将发送：${preview.nodeCount} 个当前会话节点 · 约 ${preview.estimatedChars.toLocaleString()} 个字符 · 模型 ${preview.model}${truncation}`,
      );
      button.setDisabled(false);
    } catch (error) {
      if (sequence !== this.previewSequence) return;
      this.scopeElement?.setText(toUiErrorMessage(error));
      button.setDisabled(true);
    }
  }
}
