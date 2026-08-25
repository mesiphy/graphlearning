# 证据索引

> 索引日期：2026-08-25
> 原则：关键结论至少链接到一个可复验来源；“亲历”和“产品假设”不能伪装成代码证明。

## 1. 关键结论

| 结论 | 类型 | 证据 |
| --- | --- | --- |
| 产品从线性 AI 学习痛点出发 | 亲历 | [问题定义](01-product-origin.md)；没有原始对话记录，按本人陈述保存 |
| 早期形态是 Obsidian 插件 | 仓库事实 | [v0.1 蓝图](../archive/obsidian-plugin-0.1/planning/00-product-mvp-blueprint-v0.1.md)、根目录源码 |
| 项目先做竞品与原型研究再转向 Tauri | 仓库事实 + 回溯 | [调研](../archive/prototype-design/research/visual-conversation-market-review-2026-07.md)、[原型计划](../archive/prototype-design/planning/02-prototype-first-product-design-plan.md)、[ADR-0001](../decisions/ADR-0001-tauri-architecture.md) |
| ChatGPT 负责文档/草图，Codex 负责原型/实现 | 亲历 + 产物佐证 | [草图](../archive/prototype-design/design/sketches/README.md)、[HTML 原型](../archive/prototype-design/design/prototypes/)、[AI 协作方法](05-ai-collaboration.md) |
| 代码主要由 AI 生成，我阅读并测试 | 亲历 | [AI 协作披露](05-ai-collaboration.md#3-诚实披露) |
| 当前主线是 Tauri | 仓库事实 | [ADR-0005](../decisions/ADR-0005-tauri-primary.md)、[`learn-branch/`](../../learn-branch/) |
| 当前采用详情优先、右侧紧凑图谱 | 仓库事实 | [架构第 8 节](../architecture.md#8-当前界面布局)、[`SessionDetailPage.tsx`](../../learn-branch/src/pages/SessionDetailPage.tsx)、[`GraphCanvas.tsx`](../../learn-branch/src/components/GraphCanvas.tsx) |
| 图谱父到子方向和可读性已单独校准 | 提交事实 | [`8fc09d7`](https://github.com/mesiphy/graphlearning/commit/8fc09d71c726c5dd300bd9e5d50759288424da86)、[箭头测试](../../learn-branch/src/test/graph-canvas-arrow-styles.test.ts)、[排版测试](../../learn-branch/src/test/graph-canvas-typography.test.ts) |
| 上下文只继承祖先链 | 代码事实 | [`context_builder.rs`](../../learn-branch/src-tauri/src/services/context_builder.rs)及其测试 |
| AI 回答先审核再写入 Vault | 代码事实 | [当前架构：AI 回答草稿](../architecture.md#ai-回答草稿)、[`draft_store.rs`](../../learn-branch/src-tauri/src/services/draft_store.rs) |
| Key 不通过普通配置回传 | 代码与安全事实 | [当前架构：配置与安全](../architecture.md#6-配置与安全)、提交 `5f63e6f` |
| M1 原生闭环通过 | 人工验收 | [M1 验收](../m1-native-acceptance-2026-08-18.md) |
| M2 数据/Obsidian 交付通过 | 人工验收 | [M2 验收](../m2-data-obsidian-acceptance-2026-08-18.md) |
| M3 Windows 技术分发链通过 | 人工验收 | [M3 验收](../m3-windows-distribution-acceptance-2026-08-19.md) |
| 2026-08-25 完整自动门禁通过 | 命令事实 | [本轮输出摘要](07-development-validation.md#4-2026-08-25-自动门禁) |
| 尚未完成真实用户 Alpha | 边界事实 | [项目状态](../project-status.md#尚未实现)、[复盘](08-outcome-retrospective.md#6-当前限制) |
| 仅支持 Windows 11 x64 Alpha 范围 | 发布边界 | [Windows Alpha 发布](../windows-alpha-release.md) |
| 当前没有开源许可证 | 仓库事实 | 根目录 `package.json` 与 [发布边界](../windows-alpha-release.md#开源许可证前置条件) |

## 2. 脱敏展示素材

| 素材 | 证据口径 | 文件 |
| --- | --- | --- |
| ChatGPT 早期草图 | 历史产物，不代表当前实现 | [`chatgpt-sketch.png`](assets/chatgpt-sketch.png) |
| Codex HTML 原型 | 从 `learn-branch/prototype-s1-s6/` 真实交互页面重新渲染 | [`html-prototype.png`](assets/html-prototype.png)、[公开原型](https://mesiphy.github.io/projects/learnbranch/prototype/) |
| 当前工作区 | 2026-08-25 脱敏测试 Vault | [`learnbranch-workspace.png`](assets/learnbranch-workspace.png) |
| 创建分支 | 当前实现真实界面 | [`learnbranch-create-branch.png`](assets/learnbranch-create-branch.png) |
| Markdown 编辑/预览 | 已确认节点界面，不是等待确认草稿 | [`learnbranch-markdown-review.png`](assets/learnbranch-markdown-review.png) |
| 图谱与图例 | `8fc09d7` 产品基线 | [`learnbranch-graph-legend.png`](assets/learnbranch-graph-legend.png) |

素材的脱敏原则、来源与限制见 [`assets/README.md`](assets/README.md)。

## 3. 竞品官方来源

| 产品 | 官方来源 | 本次使用范围 |
| --- | --- | --- |
| ChatGPT | [Release Notes](https://help.openai.com/en/articles/6825453-chatgpt-release-notes) | 从消息创建新聊天分支 |
| NotebookLM | [产品说明](https://support.google.com/notebooklm/answer/16164461?hl=en)、[Mind Maps](https://support.google.com/notebooklm/answer/16212283?hl=en) | 来源型回答、引用、Mind Maps 与节点提问 |
| Xmind AI | [产品页](https://xmind.com/ai)、[用户指南](https://xmind.com/user-guide/xmind-ai-chatbot) | 地图内 AI、选中主题扩展和结构编辑 |
| Heptabase | [产品页](https://heptabase.com/)、[MCP](https://support.heptabase.com/en/articles/12679581-how-to-use-heptabase-mcp) | 卡片/白板知识库与 AI 读写 |
| Obsidian Canvas | [帮助](https://obsidian.md/help/Plugins/Canvas)、[产品页](https://obsidian.md/canvas) | 本地开放 Canvas、卡片与连接 |

## 4. 历史材料时效

| 文档 | 状态 | 使用注意 |
| --- | --- | --- |
| Obsidian v0.1 蓝图 | 历史 | 只用于说明起点和不变产品原则 |
| 2026-07 市场调研 | 历史 | 不用于声称 2026-08 的最新竞品能力 |
| 原型规格与 S1～S6 | 历史设计资产 | 不代表对应功能全部按原样实现 |
| Tauri v0.2 蓝图 | 历史规划 | 技术版本、目录和阶段以当前代码/文档为准 |
| M1～M3 验收 | 时间点证据 | 证明对应日期的环境和范围，不外推真实用户价值 |

## 5. 不能由现有证据支持的说法

以下内容不得出现在案例宣传中，除非未来补充真实研究：

- “用户效率提升了某个百分比”；
- “用户都更喜欢树形学习”；
- “产品已经验证 PMF 或长期留存”；
- “我系统试用过所有竞品并确认它们无法解决问题”；
- “所有代码都是我手写的”；
- “完整开发过程都有聊天记录”；
- “已开源”或“支持全平台”；
- “临时 QA 签名等同于可信生产签名”。
