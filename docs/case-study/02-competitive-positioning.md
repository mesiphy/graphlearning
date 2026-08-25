# 竞品调研与产品定位

> 资料核验日期：2026-08-25
> 方法：只把官方页面明确描述的能力列为事实；“对 LearnBranch 的判断”是产品分析，不是客观评分。

## 1. 为什么重新调研

2026 年 7 月的[历史竞品调研](../archive/prototype-design/research/visual-conversation-market-review-2026-07.md)影响了原型设计，但市场能力变化很快。两个变化直接推翻了早期的弱差异化表述：

- ChatGPT 已支持从指定消息创建新聊天分支；
- Xmind AI 已进入思维导图工作区，可以在地图中对话、扩展选中节点并大范围编辑结构。

因此 LearnBranch 不能再把“AI 对话可以分支”或“AI 可以生成脑图”当作核心定位。

## 2. 官方能力核验

### ChatGPT

**外部资料。** OpenAI 官方发布记录说明，用户可以从一条消息选择“Branch in new chat”，在不丢失原线程的情况下探索另一个方向。它解决了轻量分叉，但官方说明中的结果仍是另一个聊天；没有承诺把多个分支持续呈现在同一张可整理学习图中。[官方发布记录](https://help.openai.com/en/articles/6825453-chatgpt-release-notes)

### NotebookLM

**外部资料。** NotebookLM 围绕用户导入的来源回答问题，提供内联引用，并可以把来源转换为学习指南、简报和 Mind Maps。官方 Mind Maps 说明还支持点击节点后围绕该主题提问。[产品说明](https://support.google.com/notebooklm/answer/16164461?hl=en) · [Mind Maps 说明](https://support.google.com/notebooklm/answer/16212283?hl=en)

### Xmind AI

**外部资料。** Xmind AI 可以从文本、文件、链接或视频创建地图，并在地图旁的 AI 面板中探索、生成、编辑和重组内容；官方也描述了从选中主题继续扩展与解释的能力。[Xmind AI](https://xmind.com/ai) · [官方用户指南](https://xmind.com/user-guide/xmind-ai-chatbot)

### Heptabase

**外部资料。** Heptabase 把自己定位为面向学生、研究者和终身学习者的可视化知识库，以白板、卡片、双向链接和 AI 研究为主要对象。其官方 MCP 能读取、搜索和写入卡片/白板，并把 AI 结果保存为长期知识。[产品页](https://heptabase.com/) · [MCP 说明](https://support.heptabase.com/en/articles/12679581-how-to-use-heptabase-mcp)

### Obsidian Canvas

**外部资料。** Obsidian Canvas 是本地、开放 JSON Canvas 格式的无限画布，用户可放置笔记、媒体和网页，手动连接、分组和布局。官方 Canvas 本身解决视觉组织和可迁移性，不把 AI 分支问答作为核心内建流程。[Canvas 帮助](https://obsidian.md/help/Plugins/Canvas) · [产品页](https://obsidian.md/canvas)

## 3. 按任务对象比较

“明确/部分/不以此为主”表示基于官方能力的结构化解读，不是综合评分。

| 维度 | ChatGPT | NotebookLM | Xmind AI | Heptabase | Obsidian Canvas | LearnBranch 0.1 |
| --- | --- | --- | --- | --- | --- | --- |
| 核心对象 | 对话 | 来源笔记本 | 思维导图 | 卡片与白板知识库 | 画布与本地文件 | 学习会话与问题节点 |
| 从一点继续分支 | 明确：新聊天 | 部分：从 Mind Map 主题提问 | 明确：选中主题扩展 | 部分：AI 读取/写入知识对象 | 手动创建连接 | 明确：当前节点创建子问题 |
| 上下文规则可解释 | 会话分支继承历史，细节由产品管理 | 以选中来源为基础 | AI 理解当前地图 | 搜索并读取相关对象 | 由用户手动组织 | 明确构造祖先链，隔离兄弟分支 |
| 分支谱系持续可见 | 不以同图谱为主 | 地图偏来源摘要 | 地图是主界面 | 白板可见关系 | 画布可见关系 | 右侧实时树图谱 |
| AI 输出入库前人工审核 | 对话中可修改后续指令 | 可将结果转为笔记/制品 | 人机共同编辑地图 | 可保存为卡片再组织 | 全手动 | 草稿必须人工确认后写入 Markdown |
| 探索后收敛 | 可请求总结 | 强：来源型制品 | 强：重组/输出地图 | 强：长期知识整理 | 手动整理 | 学习顺序、洞察、未决问题、总结和 Canvas |
| 本地文件可读 | 不以本地 Markdown 为主 | 不以本地 Markdown 为主 | 可导出，具体依方案 | 知识库应用数据 | 明确：本地开放格式 | 明确：Markdown + JSON Canvas |

## 4. 产品定位

### 一句话定位

> LearnBranch 是一个把发散的 AI 学习问答收敛为可追溯学习主线的本地桌面工具。

### 不争夺什么

- 不与 ChatGPT 争夺通用助手入口；
- 不与 NotebookLM 争夺多来源研究和制品生成广度；
- 不与 Xmind 争夺通用思维导图编辑能力；
- 不与 Heptabase 争夺完整长期知识库；
- 不取代 Obsidian 的通用笔记和画布编辑。

### 选择的窄定位

LearnBranch 把五件事收束成一条默认工作流：

1. 以一个真实学习问题开始；
2. 从任意回答创建子问题；
3. 只把当前祖先链发送给模型；
4. 人工审核后写入本地 Markdown；
5. 结束时整理为学习主线与 Canvas。

单项能力并不独占，差异来自默认流程、数据边界和责任分配。

## 5. 风险与定位压力

- **平台吸收风险**：ChatGPT、Xmind 和 Heptabase 都在快速加强分支、地图或 AI 能力。
- **工作流摩擦**：人工审核每个回答可能比普通聊天慢。
- **图谱规模风险**：节点增多后，可视化可能从帮助变成负担。
- **替代成本风险**：目标用户可能通过“聊天 + 手工笔记”满足需求。

因此下一轮 Alpha 不应只问“功能是否好用”，还要验证这条完整闭环是否比通用工具组合更省认知成本。
