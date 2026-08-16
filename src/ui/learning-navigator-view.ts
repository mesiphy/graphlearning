import { ItemView, Notice, type WorkspaceLeaf } from "obsidian";

import type { LearningNavigatorViewModel } from "./learning-navigator-view-model";
import type { LearningNavigatorNodeViewModel } from "./learning-navigator-view-model";
import { toUiErrorMessage } from "./ui-errors";

export const LEARNING_NAVIGATOR_VIEW_TYPE = "learn-branch-navigator";

export interface LearningNavigatorController {
  readonly load: (
    folderPath: string,
    currentNodeId?: string,
  ) => Promise<LearningNavigatorViewModel>;
  readonly openNode: (filePath: string) => Promise<void>;
  readonly askFromNode: (folderPath: string, nodeId: string) => Promise<void>;
  readonly askFromSelection: () => Promise<void>;
  readonly modifyNode: (folderPath: string, nodeId: string) => Promise<void>;
  readonly retryNode: (folderPath: string, nodeId: string) => Promise<void>;
  readonly organizeSession: (folderPath: string) => Promise<void>;
  readonly generateCanvas: (folderPath: string) => Promise<void>;
}

export class LearningNavigatorView extends ItemView {
  private folderPath?: string;
  private currentNodeId?: string;
  private renderSequence = 0;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly controller: LearningNavigatorController,
  ) {
    super(leaf);
  }

  getViewType(): string {
    return LEARNING_NAVIGATOR_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "学习导航";
  }

  async onOpen(): Promise<void> {
    await this.refresh();
  }

  onClose(): Promise<void> {
    this.renderSequence += 1;
    this.contentEl.empty();
    return Promise.resolve();
  }

  async setContext(folderPath: string, currentNodeId?: string): Promise<void> {
    this.folderPath = folderPath;
    this.currentNodeId = currentNodeId;
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const sequence = ++this.renderSequence;
    this.contentEl.empty();
    this.contentEl.addClass("learn-branch-navigator");
    if (this.folderPath === undefined) {
      this.contentEl.createDiv({
        cls: "learn-branch-empty-state",
        text: "打开一个 LearnBranch 节点后，这里会显示当前学习树。",
      });
      return;
    }

    this.contentEl.createDiv({
      cls: "learn-branch-loading-state",
      text: "正在加载学习树…",
    });
    try {
      const model = await this.controller.load(
        this.folderPath,
        this.currentNodeId,
      );
      if (sequence !== this.renderSequence) return;
      this.renderModel(model);
    } catch (error) {
      if (sequence !== this.renderSequence) return;
      this.contentEl.empty();
      this.contentEl.createDiv({
        cls: "learn-branch-error-state",
        text: toUiErrorMessage(error),
      });
    }
  }

  private renderModel(model: LearningNavigatorViewModel): void {
    this.contentEl.empty();
    this.contentEl.addClass("learn-branch-navigator");
    this.contentEl.createEl("h3", { text: model.sessionTitle });
    this.contentEl.createDiv({
      cls: "learn-branch-node-count",
      text: `${model.nodeCount} 个学习节点`,
    });

    const pathSection = this.contentEl.createDiv({
      cls: "learn-branch-current-path",
    });
    pathSection.createEl("h4", { text: "当前路径" });
    if (model.currentPath.length === 0) {
      pathSection.createDiv({ text: "尚未定位到节点。" });
    } else {
      const pathList = pathSection.createDiv({
        cls: "learn-branch-current-path-list",
      });
      for (const [index, node] of model.currentPath.entries()) {
        if (index > 0) pathList.createSpan({ text: "→" });
        const button = pathList.createEl("button", {
          cls: "learn-branch-link-button",
          text: node.title,
        });
        button.addEventListener("click", () => {
          void this.runAction(() => this.controller.openNode(node.filePath));
        });
      }
    }

    const treeSection = this.contentEl.createDiv({ cls: "learn-branch-tree" });
    treeSection.createEl("h4", { text: "分支树" });
    this.renderTreeNode(treeSection, model.root);
    this.renderActions(model);
  }

  private renderTreeNode(
    parent: HTMLElement,
    node: LearningNavigatorNodeViewModel,
  ): void {
    const container = parent.createEl("details", {
      cls: node.current
        ? "learn-branch-tree-node is-current"
        : "learn-branch-tree-node",
    });
    container.open = true;
    const summary = container.createEl("summary");
    const openButton = summary.createEl("button", {
      cls: "learn-branch-node-button",
      text: `${node.statusIcon} ${node.title}`,
    });
    openButton.addEventListener("click", (event) => {
      event.preventDefault();
      void this.runAction(() => this.controller.openNode(node.filePath));
    });
    if (node.generationLabel !== undefined) {
      summary.createSpan({
        cls: `learn-branch-generation-status is-${node.generationStatus}`,
        text: node.generationLabel,
      });
    }

    const metadata = container.createDiv({
      cls: "learn-branch-node-metadata",
      text: `${node.questionType} · ${node.learningStatus}`,
    });
    if (node.usageLabel !== undefined) {
      metadata.createDiv({
        cls: "learn-branch-usage",
        text: node.usageLabel,
      });
    }
    const nodeActions = metadata.createDiv({ cls: "learn-branch-node-actions" });
    const modifyButton = nodeActions.createEl("button", { text: "修改标记" });
    modifyButton.addEventListener("click", () => {
      if (this.folderPath === undefined) return;
      void this.runAction(() =>
        this.controller.modifyNode(this.folderPath!, node.id),
      );
    });
    const askButton = nodeActions.createEl("button", { text: "继续分支" });
    askButton.addEventListener("click", () => {
      if (this.folderPath === undefined) return;
      void this.runAction(() =>
        this.controller.askFromNode(this.folderPath!, node.id),
      );
    });
    if (node.generationStatus === "failed") {
      const retryButton = nodeActions.createEl("button", { text: "重试" });
      retryButton.addEventListener("click", () => {
        if (this.folderPath === undefined) return;
        void this.runAction(() =>
          this.controller.retryNode(this.folderPath!, node.id),
        );
      });
    }

    const children = container.createDiv({ cls: "learn-branch-tree-children" });
    for (const child of node.children) this.renderTreeNode(children, child);
  }

  private renderActions(model: LearningNavigatorViewModel): void {
    const actions = this.contentEl.createDiv({ cls: "learn-branch-navigator-actions" });
    const current = model.currentPath[model.currentPath.length - 1];
    if (current !== undefined && this.folderPath !== undefined) {
      const continueButton = actions.createEl("button", {
        cls: "mod-cta",
        text: "继续当前分支",
      });
      continueButton.addEventListener("click", () => {
        void this.runAction(() =>
          this.controller.askFromNode(this.folderPath!, current.id),
        );
      });
    }
    const selectionButton = actions.createEl("button", {
      text: "从选中文字创建分支",
    });
    selectionButton.addEventListener("click", () => {
      void this.runAction(() => this.controller.askFromSelection());
    });
    if (this.folderPath !== undefined) {
      const organizeButton = actions.createEl("button", {
        cls: "mod-cta",
        text: "整理本次学习",
      });
      organizeButton.addEventListener("click", () => {
        void this.runAction(() =>
          this.controller.organizeSession(this.folderPath!),
        );
      });
      const canvasButton = actions.createEl("button", {
        text: "生成 canvas 快照",
      });
      canvasButton.addEventListener("click", () => {
        void this.runAction(() =>
          this.controller.generateCanvas(this.folderPath!),
        );
      });
    }
    const refreshButton = actions.createEl("button", { text: "刷新" });
    refreshButton.addEventListener("click", () => {
      void this.refresh();
    });
  }

  private async runAction(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      new Notice(toUiErrorMessage(error));
    }
  }
}
