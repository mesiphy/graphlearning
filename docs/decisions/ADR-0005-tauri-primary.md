---
document_type: adr
id: ADR-0005
title: Tauri 主线与旧插件维护边界
status: accepted
date: 2026-08-17
supersedes:
  - ADR-0004
---

# ADR-0005：Tauri 主线与旧插件维护边界

## 背景

仓库同时包含：

1. 根目录中已经形成内部 Alpha 包和完整验证记录的 Obsidian 插件；
2. `learn-branch/` 中持续实现图谱、中央节点详情、AI 草稿审核、编辑和恢复式删除的 Tauri 应用。

ADR-0004 为防止两条轨道状态混淆，曾把根插件定义为 `0.1.x` 发布基线、Tauri 定义为隔离实验。随着主要产品体验和后续功能都转向 Tauri，这一优先级已经不再符合当前开发方向。

同时，两套实现的磁盘布局和部分字段并不完全一致。改变主线不能被误解为已经完成数据迁移、安装分发或用户验收。

## 决策

### 1. 主线

`learn-branch/` Tauri 桌面应用是 LearnBranch 的主要开发和产品体验轨道。新功能、普通体验改进和产品验证优先进入 Tauri。

“主要开发轨道”不等于“稳定发布基线”。真实 API 原生闭环和单向数据导入已经完成；首轮允许通过 GitHub Releases 发布明确标注为未签名的 Windows Alpha，但在许可证、下载后产物验收和 Tauri Alpha 完成前，文档必须继续把它描述为开发版。

### 2. 旧版 Obsidian 插件

根目录插件保留源码、自动测试和构建门禁，只接受：

- 会导致用户数据损坏或丢失的严重缺陷；
- Secret 泄漏、路径穿越等安全问题；
- Obsidian 必要兼容性修复；
- 读取既有插件数据所必需的严重修复。

旧插件不再接受普通体验改进，也不要求与 Tauri 双线实现新功能。

### 3. 仓库结构

本决策不移动业务源码：

- 根目录继续承载旧插件包和 `npm run check`；
- `learn-branch/` 继续承载 Tauri 包和独立 `npm run check`；
- 根目录的 `npm run check:desktop` 验证 Tauri；
- `npm run check:all` 同时验证两套代码，防止关键维护回归。

源码目录是否重组必须另行决策，不能在文档清理中顺带完成。

### 4. 数据兼容

旧插件使用每会话目录中的 `session.md`、`nodes/`、`outputs/` 和 `canvases/`。当前 Tauri 在选定目录平铺 `session-*.md` 与节点 Markdown（默认 `node-*.md`，也支持可读文件名），共享 `outputs/`，并使用 `.learnbranch-trash/`。

因此：

- 当前没有受支持的直接复用或双向同步；M2 已提供带预览和备份的单向导入；
- 两套实现必须使用隔离目录；
- 用户不得靠改名或覆盖文件进行手工迁移；
- 导入必须只读扫描源目录、提供预览、要求备份，并在未知 Schema 或损坏树时停止。

### 5. 发布和验收

- 旧插件历史 Alpha 证据继续保留，但不能证明 Tauri 已完成验收。
- Tauri 必须使用自己的发布产物重新执行原生人工测试和用户 Alpha。
- 首轮支持范围限定为 Windows 11 x64；其他平台的 CI 构建不构成支持声明。
- GitHub unsigned Alpha 必须提供 SHA-256、明确的 SmartScreen 风险说明，并从 Release 下载后重新验证安装、升级和数据保留。
- 生产代码签名与自动更新后置，不阻塞首轮 Alpha。

## 后果

- 根 README、项目状态、路线图和文档索引以 Tauri 为默认入口。
- 旧插件规划、质量记录和原 README 进入历史归档。
- 新工作不得再用两条轨道的阶段百分比相加描述进度。
- 单向导入不会删除或改写旧目录；旧插件用户仍应保留原目录，直到核对导入后的 Session、Node、旧输出和 Canvas。
- Bridge/URL Protocol 降为可选能力，不阻塞核心 Tauri 原生验收。
