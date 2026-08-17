---
document_type: compatibility-audit
phase: P5
task: P5-03
status: passed
reviewed_at: 2026-07-24
alpha_platform: desktop
---

# P5 移动兼容代码审计

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P5-03 通过。内部 Alpha 继续保持 `manifest.json` 的 `isDesktopOnly: true`，但插件运行时代码没有桌面专属依赖。源代码与生产 bundle 的自动门禁均通过。

依据：[Obsidian 插件自检清单的 Mobile support 与 API usage](https://docs.obsidian.md/oo/plugin)。

## 审计结果

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| Node `fs` / `path` /其他内置模块 | 未使用 | `verify-build-artifacts.mjs` 解析 `src/` import、动态 import、require 和 `main.js` require |
| Electron | 未使用 | 同上 |
| `FileSystemAdapter` / `Vault.adapter` | 未使用 | 源码与 bundle token 门禁 |
| 私有 Canvas API / `CanvasView` | 未使用 | 源码与 bundle token 门禁；Canvas 只写 JSON Canvas 1.0 |
| `process.platform` | 未使用 | 源码与 bundle token 门禁 |
| 浏览器 `fetch` / axios | 未使用 | 源码与 bundle token 门禁 |
| 网络调用 | 公开 `requestUrl` | `src/main.ts`、`deepseek-client.ts` |
| 文件操作 | 公开 `Vault`、`TFile`、`TFolder`、`normalizePath` | `obsidian-text-vault.ts` |
| 文件更新 | 公开 `Vault.process` | `obsidian-text-vault.ts` |
| Secret | 公开 `SecretStorage` 与 `SecretComponent` | `secret-provider.ts`、`settings-tab.ts` |
| 打开文件 | 公开 `getFileByPath` 与 `WorkspaceLeaf.openFile` | `src/main.ts` |
| 正则 lookbehind | 未使用 | 源码审计 |
| 硬编码配置目录 | 运行时代码未使用 | 源码审计 |
| 启动全 Vault 扫描 | 未使用 | 初始化只装配服务；恢复只处理当前会话；统计只在用户命令触发后扫描固定会话根目录 |

## Alpha 口径

- 不把 `isDesktopOnly` 改为 `false`，因为 P5 只完成代码级审计，没有完成 iOS/Android 真实设备 UI、SecretStorage 与大树交互测试。
- 将来解除 desktop-only 前，必须在移动端重新执行新 Vault、Secret 选择、问答、重启恢复、50 节点导航、整理、Canvas 打开和匿名导出矩阵。
- 发布脚本断言 `isDesktopOnly: true`，避免在没有移动实机证据时误发布为全平台版本。
