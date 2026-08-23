# LearnBranch 文档

本目录只把当前 Tauri 主线文档放在顶层。阶段报告、旧插件发布材料、过时设计稿和一次性修复记录已集中到 [历史归档](archive/README.md)，不能用来判断当前实现状态。

## 当前文档

| 文档 | 用途 |
| --- | --- |
| [快速开始](getting-started.md) | 安装、启动、首次配置、常见启动错误和基本操作 |
| [当前开发状态](project-status.md) | 已实现、待验收和未实现功能的事实清单 |
| [当前架构](architecture.md) | 实际代码结构、数据流、磁盘布局、安全边界和界面布局 |
| [开发路线图](roadmap.md) | Tauri 主线后续里程碑和退出条件 |
| [测试与人工验收](testing.md) | 自动质量门禁和原生窗口人工验收清单 |
| [Windows Alpha 发布](windows-alpha-release.md) | GitHub unsigned prerelease 的范围、版本、校验、发布步骤和用户提示 |
| [M1 原生闭环验收记录](m1-native-acceptance-2026-08-18.md) | Windows 原生真实 API、冲突、重试、恢复和整理的脱敏关闭证据 |
| [M2 数据与 Obsidian 验收记录](m2-data-obsidian-acceptance-2026-08-18.md) | Canvas、旧插件导入、备份、幂等、回滚和 Obsidian 打开的脱敏关闭证据 |
| [M3 Windows 分发验收记录](m3-windows-distribution-acceptance-2026-08-19.md) | NSIS 构建、QA 签名、安装、升级、降级阻断、卸载和恢复的脱敏证据 |
| [架构决策](decisions/README.md) | 当前有效 ADR、适用范围和被取代关系 |
| [历史文档归档](archive/README.md) | 旧插件、阶段记录和原型设计快照 |

## 文档优先级

发生冲突时按以下顺序判断：

1. 当前代码、自动化测试和实际磁盘行为；
2. [当前开发状态](project-status.md)；
3. 当前架构、路线图和测试文档；
4. 已接受且未被取代的 ADR；
5. 归档材料。

历史文档中的“完成”只表示当时阶段结论，不自动证明当前主线已完成发布验收。

## 常用命令

```powershell
# 从仓库根目录执行
npm run check:desktop
npm run check
npm run check:all
```

桌面应用的开发命令应从 `learn-branch/` 执行：

```powershell
cd learn-branch
npm run tauri dev
```
