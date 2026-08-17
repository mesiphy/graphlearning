# ADR-0004：冻结仓库实现轨道与发布基线

- 状态：Superseded
- 日期：2026-08-16
- 被取代于：2026-08-17
- 后续决策：[ADR-0005：Tauri 主线与旧插件维护边界](ADR-0005-tauri-primary.md)

> 历史决策：本文保留 2026-08-16 的双轨冻结背景。当前优先级和兼容口径以 ADR-0005 为准。
- 决策范围：仓库根目录、`learn-branch/`、CI、规划与进度口径

## 背景

仓库同时存在一套已形成发布包和 Alpha 证据的 Obsidian 插件，以及一套 Tauri + React + Rust 桌面实现。旧文档曾把两者分别写成“当前架构”，导致任务完成度、发布目标和 CI 口径互相矛盾。

## 决策

1. 根目录 Obsidian 插件是当前 `0.1.x` 发布基线，也是 Alpha 验证对象。
2. `learn-branch/` 是隔离的桌面实验轨道。它必须独立通过前端、Rust 和 Tauri 可执行文件构建门禁，但不进入 Obsidian 插件发布包。
3. 根目录 `npm run check` 只验证发布基线；`npm run check:desktop` 验证桌面轨道；`npm run check:all` 验证整个仓库。
4. GitHub Actions 分别运行 `obsidian-plugin` 与跨平台 `tauri-desktop` 作业，任何一条轨道失败都不能被另一条的结果掩盖。
5. 只有在另一个 ADR 明确记录迁移范围、数据兼容、分发方案和 Alpha 重新验收后，桌面轨道才能替代发布基线。

## 文档优先级

- 根目录插件：`README.md`、`docs/planning/01-mvp-action-plan.md`、`docs/quality/`。
- 桌面实验：`docs/planning/*-v0.2-tauri.md`、`docs/handoff-prompts/`、`learn-branch/` 内实际代码。
- 跨轨道实时状态：`docs/project-status.md`。

历史 ADR 和蓝图继续保留，但不得单独用来证明当前实现已完成。

## 后果

- 不再把两个代码库的阶段百分比相加。
- 任何“已实现”结论必须注明轨道，并由当前代码与可重复门禁支持。
- 桌面实验可以继续吸收交互设计成果，但不会无意改变现有插件的安装和数据契约。
