import {
  App,
  Notice,
  PluginSettingTab,
  SecretComponent,
  Setting,
} from "obsidian";

import type { DeepSeekModel } from "../application/ports/deepseek-client";
import { DeepSeekError, toUserMessage } from "../infrastructure/deepseek/deepseek-errors";
import type LearnBranchPlugin from "../main";

export class LearnBranchSettingsTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: LearnBranchPlugin,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("DeepSeek API 密钥")
      .setDesc("从 Obsidian SecretStorage 选择或创建密钥；普通插件设置只保存引用名。")
      .addComponent((element) =>
        new SecretComponent(this.app, element)
          .setValue(this.plugin.settings.apiSecretName)
          .onChange(async (value) => {
            await this.plugin.updateSettings({ apiSecretName: value });
          }),
      );

    new Setting(containerEl)
      .setName("DeepSeek 模型")
      .setDesc("用于根问题和普通分支问答。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("deepseek-v4-flash", "DeepSeek V4 Flash")
          .addOption("deepseek-v4-pro", "DeepSeek V4 Pro")
          .setValue(this.plugin.settings.model)
          .onChange(async (value) => {
            await this.plugin.updateSettings({ model: value as DeepSeekModel });
          }),
      );

    new Setting(containerEl)
      .setName("整理模型")
      .setDesc("用于生成结构化学习总结；可按质量和成本选择 Flash 或 Pro。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("deepseek-v4-flash", "DeepSeek V4 Flash")
          .addOption("deepseek-v4-pro", "DeepSeek V4 Pro")
          .setValue(this.plugin.settings.organizerModel)
          .onChange(async (value) => {
            await this.plugin.updateSettings({
              organizerModel: value as DeepSeekModel,
            });
          }),
      );

    const resultElement = containerEl.createDiv({
      cls: "learn-branch-connection-result",
      text: "测试连接只发送固定的合成文本，不发送任何笔记内容。",
    });

    new Setting(containerEl)
      .setName("测试连接")
      .setDesc("发起一次非流式请求，并显式关闭思考模式。")
      .addButton((button) =>
        button.setButtonText("测试连接").setCta().onClick(async () => {
          button.setDisabled(true).setButtonText("测试中…");
          resultElement.removeClass("is-success", "is-error");
          resultElement.setText("正在连接 DeepSeek…");

          try {
            const result = await this.plugin.testDeepSeekConnection();
            resultElement.addClass("is-success");
            resultElement.setText(
              `连接成功\n模型：${result.model}\n最终内容：${result.content}\nToken：${result.usage.totalTokens}`,
            );
            new Notice("DeepSeek 连接成功");
          } catch (error) {
            resultElement.addClass("is-error");
            const message =
              error instanceof DeepSeekError
                ? toUserMessage(error)
                : "连接测试失败，请稍后重试。";
            resultElement.setText(message);
            new Notice(message);
          } finally {
            button.setDisabled(false).setButtonText("测试连接");
          }
        }),
      );
  }
}
