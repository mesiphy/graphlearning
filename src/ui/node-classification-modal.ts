import { App, Modal, Notice, Setting } from "obsidian";

import type {
  LearningNodeV1,
  LearningStatus,
  QuestionType,
} from "../domain/learning-node";
import type { StoredLearningNode } from "../repositories/node-repository";
import type { UpdateNodeClassificationInput } from "../application/use-cases/update-node-classification";
import { toUiErrorMessage } from "./ui-errors";

export interface NodeClassificationModalOptions {
  readonly folderPath: string;
  readonly node: LearningNodeV1;
  readonly execute: (
    input: UpdateNodeClassificationInput,
  ) => Promise<StoredLearningNode>;
  readonly onComplete: (record: StoredLearningNode) => Promise<void>;
}

export class NodeClassificationModal extends Modal {
  private questionType: QuestionType;
  private learningStatus: LearningStatus;

  constructor(
    app: App,
    private readonly options: NodeClassificationModalOptions,
  ) {
    super(app);
    this.questionType = options.node.questionType;
    this.learningStatus = options.node.learningStatus;
  }

  onOpen(): void {
    this.setTitle("修改节点标记");
    this.contentEl.empty();

    new Setting(this.contentEl)
      .setName("问题类型")
      .setDesc("根节点类型固定为“根问题”；其他类型完全由用户选择。")
      .addDropdown((dropdown) => {
        if (this.options.node.parentId === null) {
          dropdown.addOption("root", "根问题");
        } else {
          dropdown
            .addOption("prerequisite", "前置知识")
            .addOption("clarification", "澄清")
            .addOption("deepening", "深入")
            .addOption("application", "应用")
            .addOption("challenge", "挑战");
        }
        return dropdown.setValue(this.questionType).onChange((value) => {
          this.questionType = value as QuestionType;
        });
      });

    new Setting(this.contentEl)
      .setName("学习状态")
      .setDesc("模型不会自动修改该状态。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("todo", "待探索")
          .addOption("exploring", "探索中")
          .addOption("understood", "基本理解")
          .addOption("uncertain", "仍有疑问")
          .setValue(this.learningStatus)
          .onChange((value) => {
            this.learningStatus = value as LearningStatus;
          }),
      );

    new Setting(this.contentEl).addButton((button) =>
      button.setButtonText("保存标记").setCta().onClick(async () => {
        button.setDisabled(true);
        try {
          const record = await this.options.execute({
            folderPath: this.options.folderPath,
            nodeId: this.options.node.id,
            questionType: this.questionType,
            learningStatus: this.learningStatus,
          });
          this.close();
          await this.options.onComplete(record);
          new Notice("节点标记已保存。");
        } catch (error) {
          new Notice(toUiErrorMessage(error));
          button.setDisabled(false);
        }
      }),
    );
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
