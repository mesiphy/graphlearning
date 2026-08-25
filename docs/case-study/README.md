# LearnBranch AI 产品工程案例

> 文档状态：公开案例基线
> 产品基线：[`8fc09d7`](https://github.com/mesiphy/graphlearning/commit/8fc09d71c726c5dd300bd9e5d50759288424da86)
> 核验日期：2026-08-25
> 面向岗位：AI 产品工程、AI 产品经理与产品工程复合型岗位

LearnBranch 是一个 Windows 桌面学习工具：用户可以从任意回答继续提问，每个问题成为树上的节点；新问题只继承当前节点的祖先链上下文。探索结束后，产品把分支整理为 Markdown 总结与 JSON Canvas，帮助用户从发散回到一条可复盘的学习主线。

![LearnBranch 当前详情优先工作区：会话列表、节点详情和右侧学习图谱](assets/learnbranch-workspace.png)

> **仓库事实：** 截图来自 2026-08-25 的 Windows 11 x64 脱敏测试 Vault，产品基线为 `8fc09d7`。

这组文档不是一篇“事后包装成完美流程”的项目介绍。它保留了 Obsidian 插件 MVP、体验分散、竞品与原型研究、转向 Tauri、原生验收等真实变化，也明确记录：代码主要由 AI 生成，我负责问题定义、取舍、阅读代码和实际验收。

## 阅读口径

文中结论使用以下标记，避免把回忆、推断和事实混在一起：

| 标记 | 含义 |
| --- | --- |
| **亲历** | 我实际经历、决定或执行的事项 |
| **仓库事实** | 可以由代码、提交、文档、测试或产物复验 |
| **回溯重建** | 原始对话未保存，根据现有产物和时间线还原 |
| **产品假设** | 尚未通过真实用户验证的判断 |
| **外部资料** | 来自公开官方资料，并标注核验日期 |

没有保存的 ChatGPT/Codex 原始开发对话不会被补写成逐字聊天记录。文中出现的提示词均称为“重建任务说明”，并链接到对应产物或仓库中真实保留的阶段交接材料。

## 案例摘要

| 项目 | 内容 |
| --- | --- |
| 问题 | 陌生领域学习会不断产生追问；线性对话难以隔离分支、回到原位置和复盘知识结构 |
| 产品判断 | 对话分支不应只是“另开一个聊天”，而应成为可查看、可审核、可整理的学习节点 |
| 当前解法 | Tauri + React + Rust 桌面应用；右侧紧凑图谱、中央详情、祖先链上下文、本地 Markdown、AI 草稿审核与总结/Canvas 导出 |
| 我的角色 | 产品定义、AI 协作编排、方案取舍、代码阅读、真实场景测试、Windows 安装验收 |
| AI 分工 | ChatGPT 参与产品与文档、原型图；Codex 实现 HTML 原型、技术方案、代码和验证；产品内 DeepSeek 负责学习问答 |
| 当前成果 | 完成 Obsidian 插件到 Tauri 的产品转向；M1～M3 技术验收；建立可重复自动门禁 |
| 当前边界 | 未完成真实用户 Alpha；未验证长期使用价值；仅验收 Windows 11 x64；代码仍为 `UNLICENSED` |

## 真实时间线

| 时间 | 发生了什么 | 证据类型 |
| --- | --- | --- |
| 2026-07-22 | 冻结 Obsidian 插件 MVP 蓝图：Markdown 为事实来源、祖先链上下文、整理与 Canvas | 仓库文档元数据 |
| 2026-07-27～07-30 | 调研可视化对话产品，制定原型优先计划 | 仓库文档元数据 |
| 2026-08-10 | 用 ChatGPT 生成界面草图，随后由 Codex 制作 HTML 原型 | 归档图片与 HTML |
| 2026-08-12 | 基于原型体验决定从 Obsidian 插件转向 Tauri 桌面应用 | ADR 与 Tauri 蓝图 |
| 2026-08-16 | 建立可重复验证的 Git 基线 | 提交 `cb0318c` |
| 2026-08-17～08-18 | 完成详情优先工作区、AI 草稿审核、导出、主题和图谱改进 | 提交与测试 |
| 2026-08-18～08-19 | 完成 M1 原生闭环、M2 数据/Obsidian、M3 Windows 分发验收 | 脱敏验收文档 |
| 2026-08-23 | 把验收改进、分发与安全修复整理成可追踪提交 | 提交记录 |
| 2026-08-25 | 独立提交图谱方向、字体、标签与图例改进，形成案例产品基线 | 提交 `8fc09d7` |

这里需要特别说明：仓库在 2026-08-16 才建立首个 Git 基线，因此 7 月到 8 月 12 日的日期来自文档自身元数据，不冒充提交时间。

## 专题导航

1. [产品缘起与问题定义](01-product-origin.md)
2. [竞品调研与产品定位](02-competitive-positioning.md)
3. [实现后校准的 PRD](03-prd.md)
4. [原型与交互设计](04-prototype-design.md)
5. [AI 协作方法](05-ai-collaboration.md)
6. [技术方案与 UML](06-technical-design.md)
7. [开发与验证记录](07-development-validation.md)
8. [成果与复盘](08-outcome-retrospective.md)
9. [证据索引](09-evidence-index.md)

展示素材见 [`assets/`](assets/README.md)；网页视觉概念只作为过程参考保存在 [`design-reference/`](design-reference/README.md)，不作为产品证据，也不会部署到个人站。

## 现有材料如何使用

现有历史文档不移动、不删除。它们是过程证据，但不全部代表当前事实：

| 材料 | 当前口径 |
| --- | --- |
| [Obsidian 插件 v0.1 蓝图](../archive/obsidian-plugin-0.1/planning/00-product-mvp-blueprint-v0.1.md) | 产品原则仍有参考价值；界面、架构和发布范围已过时 |
| [2026-07 竞品调研](../archive/prototype-design/research/visual-conversation-market-review-2026-07.md) | 是当时决策输入；市场能力已变化，以本案例的重新核验为准 |
| [Tauri v0.2 蓝图](../archive/tauri-phase-records/planning/00-product-mvp-blueprint-v0.2-tauri.md) | 是架构转向的过程证据；版本与部分规划以当前代码为准 |
| [当前架构](../architecture.md) | 当前代码事实入口 |
| [当前项目状态](../project-status.md) | 里程碑状态入口；测试数量是历史快照 |

## 快速验证

在仓库根目录运行：

```powershell
npm run check:all
```

该命令同时验证旧版 Obsidian 插件和当前 Tauri 主线。2026-08-25 的案例基线结果记录在[开发与验证记录](07-development-validation.md)。
