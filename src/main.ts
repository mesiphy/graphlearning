import {
  MarkdownView,
  Notice,
  Plugin,
  normalizePath,
  requestUrl,
} from "obsidian";

import type { DeepSeekChatResult } from "./application/ports/deepseek-client";
import { ApplicationError } from "./application/application-errors";
import { AnonymousStatisticsCollector } from "./application/services/anonymous-statistics";
import { BranchContextBuilder } from "./application/services/branch-context-builder";
import { InterruptedGenerationRecoveryService } from "./application/services/interrupted-generation-recovery";
import { LearningFileContextService } from "./application/services/learning-file-context";
import { loadLearningSessionTree } from "./application/services/load-learning-session-tree";
import { QuestionGenerationService } from "./application/services/question-generation-service";
import { OrganizerInputBuilder } from "./application/services/organizer-input-builder";
import { LearningOrganizerService } from "./application/services/learning-organizer-service";
import { SessionMutex } from "./application/services/session-mutex";
import { AskLearningQuestionUseCase } from "./application/use-cases/ask-learning-question";
import { CreateLearningSessionUseCase } from "./application/use-cases/create-learning-session";
import { RetryLearningNodeUseCase } from "./application/use-cases/retry-learning-node";
import { UpdateNodeClassificationUseCase } from "./application/use-cases/update-node-classification";
import { OrganizeLearningSessionUseCase } from "./application/use-cases/organize-learning-session";
import { GenerateLearningCanvasUseCase } from "./application/use-cases/generate-learning-canvas";
import { ExportAnonymousStatisticsUseCase } from "./application/use-cases/export-anonymous-statistics";
import { RequestUrlDeepSeekClient } from "./infrastructure/deepseek/deepseek-client";
import { toUserMessageForCode } from "./infrastructure/deepseek/deepseek-errors";
import { CanvasWriter } from "./infrastructure/canvas/canvas-writer";
import { ObsidianTextVault } from "./infrastructure/obsidian/obsidian-text-vault";
import { ObsidianSecretProvider } from "./infrastructure/obsidian/secret-provider";
import {
  SettingsRepository,
  type PluginDataStore,
} from "./infrastructure/obsidian/settings-repository";
import { AnonymousStatisticsOutputRepository } from "./repositories/anonymous-statistics-output-repository";
import { NodeRepository } from "./repositories/node-repository";
import { CanvasOutputRepository } from "./repositories/canvas-output-repository";
import { OrganizerOutputRepository } from "./repositories/organizer-output-repository";
import { SessionRepository } from "./repositories/session-repository";
import type { LearnBranchSettings } from "./settings/plugin-settings";
import { resolveLearningFilePath } from "./application/services/learning-file-context";
import { BranchQuestionModal } from "./ui/branch-question-modal";
import { CreateLearningSessionModal } from "./ui/create-learning-session-modal";
import {
  LEARNING_NAVIGATOR_VIEW_TYPE,
  LearningNavigatorView,
  type LearningNavigatorController,
} from "./ui/learning-navigator-view";
import { buildLearningNavigatorViewModel } from "./ui/learning-navigator-view-model";
import { NodeClassificationModal } from "./ui/node-classification-modal";
import { OrganizeLearningSessionModal } from "./ui/organize-learning-session-modal";
import { LearnBranchSettingsTab } from "./ui/settings-tab";
import { toUiErrorMessage } from "./ui/ui-errors";

export default class LearnBranchPlugin extends Plugin {
  settings!: LearnBranchSettings;
  private settingsRepository!: SettingsRepository;
  private sessionRepository!: SessionRepository;
  private nodeRepository!: NodeRepository;
  private deepSeekClient!: RequestUrlDeepSeekClient;
  private createLearningSession!: CreateLearningSessionUseCase;
  private askLearningQuestion!: AskLearningQuestionUseCase;
  private retryLearningNode!: RetryLearningNodeUseCase;
  private updateNodeClassification!: UpdateNodeClassificationUseCase;
  private organizeLearningSession!: OrganizeLearningSessionUseCase;
  private generateLearningCanvas!: GenerateLearningCanvasUseCase;
  private exportAnonymousStatistics!: ExportAnonymousStatisticsUseCase;
  private interruptedGenerationRecovery!: InterruptedGenerationRecoveryService;
  private sessionMutex!: SessionMutex;
  private learningFileContext!: LearningFileContextService;

  async onload(): Promise<void> {
    const dataStore: PluginDataStore = {
      loadData: () => this.loadData(),
      saveData: (data) => this.saveData(data),
    };
    this.settingsRepository = new SettingsRepository(dataStore);
    this.settings = await this.settingsRepository.load();
    this.addSettingTab(new LearnBranchSettingsTab(this.app, this));
    this.initializeApplication();
    this.registerLearningNavigator();
    this.registerLearningCommands();
    this.addRibbonIcon("network", "打开学习导航", () => {
      void this.openNavigatorForActiveFile().catch((error: unknown) => {
        new Notice(toUiErrorMessage(error));
      });
    });
    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        if (file !== null) void this.synchronizeOpenNavigators(file.path);
      }),
    );
  }

  async updateSettings(
    patch: Partial<LearnBranchSettings>,
  ): Promise<LearnBranchSettings> {
    const nextSettings = {
      ...this.settings,
      ...patch,
    };
    this.settings = await this.settingsRepository.save(nextSettings);
    return this.settings;
  }

  async testDeepSeekConnection(): Promise<DeepSeekChatResult> {
    return this.deepSeekClient.chat({
      model: this.settings.model,
      messages: [
        {
          role: "user",
          content: "Connectivity check. Reply with exactly: OK",
        },
      ],
      thinkingMode: "disabled",
      maxTokens: 16,
      responseFormat: "text",
    });
  }

  private initializeApplication(): void {
    const textVault = new ObsidianTextVault(this.app.vault);
    this.sessionRepository = new SessionRepository(textVault);
    this.nodeRepository = new NodeRepository(textVault);
    this.deepSeekClient = new RequestUrlDeepSeekClient({
      requestExecutor: requestUrl,
      secretProvider: new ObsidianSecretProvider(
        this.app.secretStorage,
        () => this.settings.apiSecretName,
      ),
      timeoutMs: this.settings.requestTimeoutMs,
    });
    const contextBuilder = new BranchContextBuilder();
    this.sessionMutex = new SessionMutex();
    const generationService = new QuestionGenerationService(
      this.nodeRepository,
      this.deepSeekClient,
    );
    this.createLearningSession = new CreateLearningSessionUseCase(
      this.sessionRepository,
      this.nodeRepository,
      contextBuilder,
      generationService,
      () => this.settings.model,
    );
    this.askLearningQuestion = new AskLearningQuestionUseCase(
      this.sessionRepository,
      this.nodeRepository,
      contextBuilder,
      generationService,
      this.sessionMutex,
      () => this.settings.model,
    );
    this.retryLearningNode = new RetryLearningNodeUseCase(
      this.sessionRepository,
      this.nodeRepository,
      contextBuilder,
      generationService,
      this.sessionMutex,
      () => this.settings.model,
    );
    this.organizeLearningSession = new OrganizeLearningSessionUseCase(
      this.sessionRepository,
      this.nodeRepository,
      new OrganizerOutputRepository(textVault),
      new OrganizerInputBuilder(),
      new LearningOrganizerService(this.deepSeekClient),
      this.sessionMutex,
      () => this.settings.organizerModel,
    );
    this.generateLearningCanvas = new GenerateLearningCanvasUseCase(
      this.sessionRepository,
      this.nodeRepository,
      new CanvasOutputRepository(textVault),
      new CanvasWriter(),
      this.sessionMutex,
    );
    this.interruptedGenerationRecovery =
      new InterruptedGenerationRecoveryService(
        this.sessionRepository,
        this.nodeRepository,
        this.sessionMutex,
      );
    this.exportAnonymousStatistics = new ExportAnonymousStatisticsUseCase(
      new AnonymousStatisticsCollector(
        textVault,
        this.sessionRepository,
        this.nodeRepository,
      ),
      new AnonymousStatisticsOutputRepository(textVault),
    );
    this.updateNodeClassification = new UpdateNodeClassificationUseCase(
      this.sessionRepository,
      this.nodeRepository,
    );
    this.learningFileContext = new LearningFileContextService(
      this.sessionRepository,
      this.nodeRepository,
      async (folderPath) => {
        await this.recoverInterruptedGeneration(folderPath);
      },
    );
  }

  private registerLearningNavigator(): void {
    this.registerView(
      LEARNING_NAVIGATOR_VIEW_TYPE,
      (leaf) => new LearningNavigatorView(leaf, this.createNavigatorController()),
    );
  }

  private registerLearningCommands(): void {
    this.addCommand({
      id: "create-learning-session",
      name: "创建学习会话",
      callback: () => this.openCreateSessionModal(),
    });
    this.addCommand({
      id: "open-learning-navigator",
      name: "打开学习导航",
      callback: () => {
        void this.openNavigatorForActiveFile().catch((error: unknown) => {
          new Notice(toUiErrorMessage(error));
        });
      },
    });
    this.addCommand({
      id: "ask-current-learning-node",
      name: "向当前学习节点提问",
      editorCheckCallback: (checking, _editor, context) => {
        const isLearningNode =
          context.file !== null &&
          resolveLearningFilePath(context.file.path)?.kind === "node";
        if (isLearningNode && !checking && context.file !== null) {
          void this.openBranchFromFile(context.file.path).catch((error: unknown) => {
            new Notice(toUiErrorMessage(error));
          });
        }
        return isLearningNode;
      },
    });
    this.addCommand({
      id: "branch-from-selection",
      name: "从选中文字创建学习分支",
      editorCheckCallback: (checking, editor, context) => {
        const selection = editor.getSelection().trim();
        const isAvailable =
          selection !== "" &&
          context.file !== null &&
          resolveLearningFilePath(context.file.path)?.kind === "node";
        if (isAvailable && !checking && context.file !== null) {
          void this.openBranchFromFile(
            context.file.path,
            selection,
          ).catch((error: unknown) => {
            new Notice(toUiErrorMessage(error));
          });
        }
        return isAvailable;
      },
    });
    this.addCommand({
      id: "modify-current-node-classification",
      name: "修改当前节点标记",
      callback: () => {
        void this.openClassificationForActiveFile().catch((error: unknown) => {
          new Notice(toUiErrorMessage(error));
        });
      },
    });
    this.addCommand({
      id: "retry-current-learning-node",
      name: "重试当前失败节点",
      callback: () => {
        void this.retryActiveNode().catch((error: unknown) => {
          new Notice(toUiErrorMessage(error));
        });
      },
    });
    this.addCommand({
      id: "organize-current-learning-session",
      name: "整理当前学习会话",
      callback: () => {
        void this.organizeActiveSession().catch((error: unknown) => {
          new Notice(toUiErrorMessage(error));
        });
      },
    });
    this.addCommand({
      id: "generate-current-learning-canvas",
      name: "生成当前学习会话 canvas 快照",
      callback: () => {
        void this.generateActiveCanvas().catch((error: unknown) => {
          new Notice(toUiErrorMessage(error));
        });
      },
    });
    this.addCommand({
      id: "export-anonymous-statistics",
      name: "导出匿名使用统计（仅保存到本地）",
      callback: () => {
        void this.exportLocalAnonymousStatistics().catch((error: unknown) => {
          new Notice(toUiErrorMessage(error));
        });
      },
    });
  }

  private openCreateSessionModal(): void {
    const sourceNotePath = this.app.workspace.getActiveFile()?.path;
    new CreateLearningSessionModal(this.app, {
      sourceNotePath,
      execute: (input) => this.createLearningSession.execute(input),
      onComplete: async (result) => {
        await this.openNodeFile(result.generation.record.filePath);
        await this.activateNavigator(
          result.storedSession.location.folderPath,
          result.generation.record.node.id,
        );
      },
    }).open();
  }

  private async openNavigatorForActiveFile(): Promise<void> {
    const context = await this.resolveActiveLearningContext();
    await this.activateNavigator(
      context.folderPath,
      context.currentNode?.node.id,
    );
  }

  private async openBranchFromFile(
    filePath: string,
    sourceExcerpt?: string,
  ): Promise<void> {
    const context = await this.learningFileContext.resolve(filePath);
    if (context.currentNode === undefined) {
      throw new ApplicationError(
        "not_learning_node",
        "A branch requires an active learning node.",
      );
    }
    this.openBranchModal(
      context.folderPath,
      context.currentNode.node.id,
      sourceExcerpt,
      sourceExcerpt === undefined ? undefined : filePath,
    );
  }

  private openBranchModal(
    folderPath: string,
    parentNodeId: string,
    sourceExcerpt?: string,
    sourceNotePath?: string,
  ): void {
    new BranchQuestionModal(this.app, {
      folderPath,
      parentNodeId,
      sourceExcerpt,
      sourceNotePath,
      preview: (input) => this.askLearningQuestion.preview(input),
      execute: (input) => this.askLearningQuestion.execute(input),
      onComplete: async (result) => {
        await this.openNodeFile(result.generation.record.filePath);
        await this.activateNavigator(
          folderPath,
          result.generation.record.node.id,
        );
      },
    }).open();
  }

  private async openClassificationForActiveFile(): Promise<void> {
    const context = await this.resolveActiveLearningContext();
    if (context.currentNode === undefined) {
      throw new ApplicationError(
        "not_learning_node",
        "Node classification requires an active learning node.",
      );
    }
    await this.openClassificationModal(
      context.folderPath,
      context.currentNode.node.id,
    );
  }

  private async openClassificationModal(
    folderPath: string,
    nodeId: string,
  ): Promise<void> {
    const loaded = await loadLearningSessionTree(
      this.sessionRepository,
      this.nodeRepository,
      folderPath,
    );
    const node = loaded.tree.nodesById.get(nodeId);
    if (node === undefined) {
      throw new ApplicationError("node_not_found", "The learning node was not found.");
    }
    new NodeClassificationModal(this.app, {
      folderPath,
      node,
      execute: (input) => this.updateNodeClassification.execute(input),
      onComplete: async (record) => {
        await this.activateNavigator(folderPath, record.node.id);
      },
    }).open();
  }

  private async retryActiveNode(): Promise<void> {
    const context = await this.resolveActiveLearningContext();
    if (context.currentNode === undefined) {
      throw new ApplicationError(
        "not_learning_node",
        "Retry requires an active learning node.",
      );
    }
    await this.retryNode(context.folderPath, context.currentNode.node.id);
  }

  private async retryNode(folderPath: string, nodeId: string): Promise<void> {
    const result = await this.retryLearningNode.execute({ folderPath, nodeId });
    await this.openNodeFile(result.record.filePath);
    await this.activateNavigator(folderPath, result.record.node.id);
    new Notice(
      result.outcome === "ready"
        ? "节点重试成功。"
        : toUserMessageForCode(result.errorCode),
    );
  }

  private async organizeActiveSession(): Promise<void> {
    const context = await this.resolveActiveLearningContext();
    this.openOrganizeSessionModal(context.folderPath);
  }

  private openOrganizeSessionModal(folderPath: string): void {
    new OrganizeLearningSessionModal(this.app, {
      preview: () =>
        this.organizeLearningSession.preview({ folderPath }),
      execute: () =>
        this.organizeLearningSession.execute({ folderPath }),
      onComplete: async (result) => {
        await this.openVaultFile(
          result.outcome === "ready"
            ? result.summaryPath
            : result.failurePath,
        );
      },
    }).open();
  }

  private async generateActiveCanvas(): Promise<void> {
    const context = await this.resolveActiveLearningContext();
    await this.generateCanvas(context.folderPath);
  }

  private async generateCanvas(folderPath: string): Promise<void> {
    const result = await this.generateLearningCanvas.execute({ folderPath });
    await this.openVaultFile(result.canvasPath);
    new Notice(
      `Canvas 快照已生成：${result.canvasNodeCount} 个节点，${result.edgeCount} 条边。`,
    );
  }

  private async exportLocalAnonymousStatistics(): Promise<void> {
    const result = await this.exportAnonymousStatistics.execute();
    await this.openVaultFile(result.filePath);
    new Notice(
      `匿名统计已保存到本地：${result.statistics.sessionCount} 个有效会话；不会自动上传。`,
    );
  }

  private async recoverInterruptedGeneration(
    folderPath: string,
  ): Promise<void> {
    const result = await this.interruptedGenerationRecovery.recover(folderPath);
    if (result.recoveredCount > 0) {
      new Notice(
        `已恢复 ${result.recoveredCount} 个上次中断的节点，可在学习导航中重试。`,
      );
    }
  }

  private async resolveActiveLearningContext() {
    const file = this.app.workspace.getActiveFile();
    if (file === null) {
      throw new ApplicationError(
        "not_learning_node",
        "No active learning file is available.",
      );
    }
    return this.learningFileContext.resolve(file.path);
  }

  private async openNodeFile(filePath: string): Promise<void> {
    await this.openVaultFile(filePath);
  }

  private async openVaultFile(filePath: string): Promise<void> {
    const file = this.app.vault.getFileByPath(normalizePath(filePath));
    if (file === null) {
      throw new ApplicationError(
        "node_not_found",
        "The learning node Markdown file does not exist.",
      );
    }
    await this.app.workspace.getLeaf(false).openFile(file);
  }

  private async activateNavigator(
    folderPath: string,
    currentNodeId?: string,
  ): Promise<void> {
    const leaf = await this.app.workspace.ensureSideLeaf(
      LEARNING_NAVIGATOR_VIEW_TYPE,
      "right",
      { active: true, reveal: true },
    );
    await leaf.loadIfDeferred();
    if (!(leaf.view instanceof LearningNavigatorView)) {
      throw new Error("The Learning Navigator view could not be activated.");
    }
    await leaf.view.setContext(folderPath, currentNodeId);
  }

  private async synchronizeOpenNavigators(filePath: string): Promise<void> {
    const resolvedPath = resolveLearningFilePath(filePath);
    if (resolvedPath === null) return;
    try {
      const context = await this.learningFileContext.resolve(filePath);
      await Promise.all(
        this.app.workspace
          .getLeavesOfType(LEARNING_NAVIGATOR_VIEW_TYPE)
          .map(async (leaf) => {
            await leaf.loadIfDeferred();
            if (leaf.view instanceof LearningNavigatorView) {
              await leaf.view.setContext(
                context.folderPath,
                context.currentNode?.node.id,
              );
            }
          }),
      );
    } catch {
      // An open Navigator renders its own safe loading error on explicit refresh.
    }
  }

  private createNavigatorController(): LearningNavigatorController {
    return {
      load: async (folderPath, currentNodeId) => {
        await this.recoverInterruptedGeneration(folderPath);
        const loaded = await loadLearningSessionTree(
          this.sessionRepository,
          this.nodeRepository,
          folderPath,
        );
        return buildLearningNavigatorViewModel(
          loaded.tree,
          loaded.nodeFiles,
          currentNodeId,
        );
      },
      openNode: (filePath) => this.openNodeFile(filePath),
      askFromNode: (folderPath, nodeId) => {
        this.openBranchModal(folderPath, nodeId);
        return Promise.resolve();
      },
      askFromSelection: async () => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        const selection = view?.editor.getSelection().trim() ?? "";
        if (view?.file === null || view?.file === undefined || selection === "") {
          throw new ApplicationError(
            "invalid_source_selection",
            "A non-empty editor selection is required.",
          );
        }
        await this.openBranchFromFile(view.file.path, selection);
      },
      modifyNode: (folderPath, nodeId) =>
        this.openClassificationModal(folderPath, nodeId),
      retryNode: (folderPath, nodeId) => this.retryNode(folderPath, nodeId),
      organizeSession: async (folderPath) => {
        this.openOrganizeSessionModal(folderPath);
      },
      generateCanvas: (folderPath) => this.generateCanvas(folderPath),
    };
  }
}
