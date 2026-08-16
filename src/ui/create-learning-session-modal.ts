import { App, Modal, Notice, Setting } from "obsidian";

import type {
  CreatedLearningSessionResult,
  CreateLearningSessionInput,
} from "../application/use-cases/create-learning-session";
import { LEARNING_TUTOR_SYSTEM_PROMPT } from "../application/prompts/learning-tutor-prompt";
import { toUserMessageForCode } from "../infrastructure/deepseek/deepseek-errors";
import { toUiErrorMessage } from "./ui-errors";

export interface CreateLearningSessionModalOptions {
  readonly sourceNotePath?: string;
  readonly execute: (
    input: CreateLearningSessionInput,
  ) => Promise<CreatedLearningSessionResult>;
  readonly onComplete: (result: CreatedLearningSessionResult) => Promise<void>;
}

export class CreateLearningSessionModal extends Modal {
  private title = "";
  private rootQuestion = "";
  private scopeElement?: HTMLElement;

  constructor(
    app: App,
    private readonly options: CreateLearningSessionModalOptions,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle("创建学习会话");
    this.contentEl.empty();

    new Setting(this.contentEl)
      .setName("会话主题")
      .setDesc("用于会话目录和 session.md 标题。")
      .addText((text) =>
        text.setPlaceholder("例如：注意力机制入门").onChange((value) => {
          this.title = value;
        }),
      );

    new Setting(this.contentEl)
      .setName("根问题")
      .setDesc("问题会先保存为草稿，再发送给模型。")
      .addTextArea((text) =>
        text
          .setPlaceholder("输入本次学习的起点问题")
          .onChange((value) => {
            this.rootQuestion = value;
            this.updateScope();
          }),
      );

    this.scopeElement = this.contentEl.createDiv({
      cls: "learn-branch-sending-scope",
    });
    this.updateScope();

    new Setting(this.contentEl).addButton((button) =>
      button.setButtonText("创建并提问").setCta().onClick(async () => {
        if (this.title.trim() === "" || this.rootQuestion.trim() === "") {
          new Notice("请输入会话主题和根问题。");
          return;
        }
        button.setDisabled(true).setButtonText("正在创建…");
        try {
          const result = await this.options.execute({
            title: this.title,
            rootQuestion: this.rootQuestion,
            sourceNotePath: this.options.sourceNotePath,
          });
          this.close();
          await this.options.onComplete(result);
          if (result.generation.outcome === "failed") {
            new Notice(toUserMessageForCode(result.generation.errorCode));
          } else {
            new Notice("学习会话和根节点已创建。");
          }
        } catch (error) {
          new Notice(toUiErrorMessage(error));
          button.setDisabled(false).setButtonText("创建并提问");
        }
      }),
    );
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private updateScope(): void {
    const questionCharacters = this.rootQuestion.trim().length;
    const estimatedCharacters =
      LEARNING_TUTOR_SYSTEM_PROMPT.length + questionCharacters;
    this.scopeElement?.setText(
      `本次将发送：当前问题 · 0 个祖先节点 · 0 段选中文字 · 约 ${estimatedCharacters.toLocaleString()} 个字符`,
    );
  }
}
