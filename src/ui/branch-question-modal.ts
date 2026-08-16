import { App, Modal, Notice, Setting } from "obsidian";

import type { QuestionType } from "../domain/learning-node";
import type {
  AskLearningQuestionInput,
  AskLearningQuestionPreview,
  AskedLearningQuestionResult,
} from "../application/use-cases/ask-learning-question";
import { toUserMessageForCode } from "../infrastructure/deepseek/deepseek-errors";
import { toUiErrorMessage } from "./ui-errors";

type BranchQuestionType = Exclude<QuestionType, "root">;

export interface BranchQuestionModalOptions {
  readonly folderPath: string;
  readonly parentNodeId: string;
  readonly sourceExcerpt?: string;
  readonly sourceNotePath?: string;
  readonly preview: (
    input: AskLearningQuestionInput,
  ) => Promise<AskLearningQuestionPreview>;
  readonly execute: (
    input: AskLearningQuestionInput,
  ) => Promise<AskedLearningQuestionResult>;
  readonly onComplete: (result: AskedLearningQuestionResult) => Promise<void>;
}

export class BranchQuestionModal extends Modal {
  private question = "";
  private questionType: BranchQuestionType = "deepening";
  private scopeElement?: HTMLElement;
  private previewSequence = 0;

  constructor(
    app: App,
    private readonly options: BranchQuestionModalOptions,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle("创建学习分支");
    this.contentEl.empty();

    if (this.options.sourceExcerpt !== undefined) {
      this.contentEl.createDiv({
        cls: "learn-branch-source-summary",
        text: `已选择 ${this.options.sourceExcerpt.length.toLocaleString()} 个字符；正文将放入不可信材料边界。`,
      });
    }

    new Setting(this.contentEl)
      .setName("派生问题")
      .setDesc("只会继承根节点到当前父节点的祖先路径。")
      .addTextArea((text) =>
        text.setPlaceholder("围绕当前分支继续提问").onChange((value) => {
          this.question = value;
          void this.refreshPreview();
        }),
      );

    new Setting(this.contentEl)
      .setName("问题类型")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("prerequisite", "前置知识")
          .addOption("clarification", "澄清")
          .addOption("deepening", "深入")
          .addOption("application", "应用")
          .addOption("challenge", "挑战")
          .setValue(this.questionType)
          .onChange((value) => {
            this.questionType = value as BranchQuestionType;
          }),
      );

    this.scopeElement = this.contentEl.createDiv({
      cls: "learn-branch-sending-scope",
      text: "输入问题后计算发送范围。",
    });

    new Setting(this.contentEl).addButton((button) =>
      button.setButtonText("保存并提问").setCta().onClick(async () => {
        if (this.question.trim() === "") {
          new Notice("请输入派生问题。");
          return;
        }
        button.setDisabled(true).setButtonText("正在回答…");
        try {
          await this.refreshPreview();
          const result = await this.options.execute(this.createInput());
          this.close();
          await this.options.onComplete(result);
          if (result.generation.outcome === "failed") {
            new Notice(toUserMessageForCode(result.generation.errorCode));
          } else {
            new Notice("分支回答已保存。");
          }
        } catch (error) {
          new Notice(toUiErrorMessage(error));
          button.setDisabled(false).setButtonText("保存并提问");
        }
      }),
    );
  }

  onClose(): void {
    this.previewSequence += 1;
    this.contentEl.empty();
  }

  private createInput(): AskLearningQuestionInput {
    return {
      folderPath: this.options.folderPath,
      parentNodeId: this.options.parentNodeId,
      question: this.question,
      questionType: this.questionType,
      sourceExcerpt: this.options.sourceExcerpt,
      sourceNotePath: this.options.sourceNotePath,
    };
  }

  private async refreshPreview(): Promise<void> {
    const sequence = ++this.previewSequence;
    if (this.question.trim() === "") {
      this.scopeElement?.setText("输入问题后计算发送范围。");
      return;
    }
    this.scopeElement?.setText("正在计算发送范围…");
    try {
      const preview = await this.options.preview(this.createInput());
      if (sequence !== this.previewSequence) return;
      const { context } = preview;
      this.scopeElement?.setText(
        `本次将发送：当前问题 · ${context.ancestorCount} 个祖先节点 · ${context.excerptCount} 段选中文字 · 约 ${context.estimatedChars.toLocaleString()} 个字符`,
      );
    } catch (error) {
      if (sequence !== this.previewSequence) return;
      this.scopeElement?.setText(toUiErrorMessage(error));
    }
  }
}
