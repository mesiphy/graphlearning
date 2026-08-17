---
document_type: design-handoff-guide
product: LearnBranch
tool: Figma
status: ready-for-use
created: 2026-07-30
updated: 2026-07-30
owner: product-and-design
---

# LearnBranch Figma 原型与开发交付规范

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 1. 结论

Figma 适合当前项目，且建议在下一轮产品代码开发前使用。它能弥补纯语言沟通难以表达的布局、点击目标、状态切换、视觉层级和窄窗口行为。

但 Figma 不是“一键生成可维护插件”的替代品。对 LearnBranch 而言，可靠交付需要四类材料一起存在：

1. Figma 画面与可点击流程；
2. 组件、变量和响应式规则；
3. 状态、数据、错误恢复和键盘说明；
4. 可自动化验证的验收条件。

Codex 可以根据这些材料实现界面，也可以在配置 Figma MCP 后读取设计上下文；最终代码仍需适配当前 Obsidian `ItemView`、命令式 DOM、领域模型和测试约定。

## 2. Figma 能解决与不能单独解决的问题

### 能有效解决

- 地图、工具栏和详情面板的空间关系；
- 单击、双击、菜单、抽屉、覆盖层和页面跳转；
- 节点选中、当前、生成中、失败、只读和文件缺失的视觉差异；
- 1、10、50 节点和窄窗口下的信息密度；
- 浅色/深色主题、间距、字体和组件复用；
- 可用性测试时的统一任务环境；
- 开发者检查尺寸、变量、组件状态和资源。

### 不能仅靠画面解决

- Markdown/schema 的读写语义和迁移；
- 单击节点是否会写入当前节点等业务规则；
- 网络失败、重复提交和中断后的幂等性；
- Obsidian API 兼容性和真实插件性能；
- 50 节点布局算法的运行时成本；
- 隐私、发送范围和文件缺失时的安全策略；
- 自动生成代码是否符合仓库架构。

因此，设计稿旁必须有本仓库的 [Conversation Map 交互规格](./learnbranch-conversation-map-prototype-spec.md) 与 [A1 测试和门禁](../a1-prototype-usability-and-development-gates.md)。

## 3. Figma 文件结构

建议新建一个文件：`LearnBranch — Conversation Map v0.1`，按以下页面组织：

```text
00 Product brief
01 IA & user flows
02 Low-fi wireframes
03 Components & variables
04 Clickable prototype
05 States & dev handoff
99 Archive
```

### 00 Product brief

只放团队需要反复参照的内容：目标用户、核心任务、Must/Should/Later/Out、数据原则、成功指标和不做事项。链接回仓库中的原型优先总纲，避免在 Figma 和 Markdown 各维护一套不同范围。

### 01 IA & user flows

用流程图表达会话首页、地图、节点面板、节点笔记、来源笔记、分支生成和错误恢复。每条流用稳定编号，例如 `F1 Open node note`、`F4 Retry generation`，与交互规格保持一致。

### 02 Low-fi wireframes

使用灰阶和真实长度的示例文本，先验证流程及密度。不要在此阶段投入品牌插图、复杂阴影或精细动效。

### 03 Components & variables

集中管理节点、笔记链接、详情面板、输入区、状态提示、菜单，以及颜色、间距和排版变量。

### 04 Clickable prototype

只放参与测试的干净流程副本。每个测试任务有固定起点，避免主持人临时在设计页面中寻找画面。

### 05 States & dev handoff

放高保真画面、响应式规则、状态矩阵、键盘、焦点、错误恢复、数据字段映射和验收链接。

### 99 Archive

保存废弃探索并注明日期/原因。不要删除曾参与测试的重要版本，否则无法解释设计决策。

## 4. Frame 清单和命名

建议使用 `[Flow]-[Step]-[Viewport]-[State]`：

```text
F1-01-Desktop-MapSearch
F1-02-Desktop-NodeSelected
F1-03-Desktop-NodeNoteOpened
F2-02-Desktop-ContextPreview
F4-03-Desktop-GenerationFailed
F5-02-Desktop-SourceMissing
F6-01-Desktop-Dense50
F6-02-Narrow-FocusedBranch
```

最低画面集：

- 会话首页、无会话、根节点空态；
- 10 节点普通会话和当前路径；
- 所选历史节点详情；
- 节点笔记、来源笔记可用/未关联/缺失；
- 创建分支与本次发送范围；
- 生成中、失败、重试、中断；
- 综合节点与引用链接；
- 50 节点、搜索、折叠、聚焦；
- 节点文件缺失、旧格式只读、未来 schema、结构损坏；
- 窄窗口和深色主题；
- 键盘焦点与减少动态效果。

## 5. 组件清单

### 5.1 `LearningNode`

建议属性：

```text
status = ready | draft | generating | failed | interrupted | readOnly
selection = none | hover | focused | selected
position = normal | current
file = available | missing
density = compact | normal
collapsed = true | false
```

Figma 变体不必机械穷举所有笛卡尔积；优先建立实际会同时出现、需要测试和开发的组合。

### 5.2 `NoteLink`

```text
kind = node | source
state = available | unlinked | missing
emphasis = primary | secondary
```

包含可替换的标题、相对路径、图标、主操作和溢出菜单。组件文案要显示“节点笔记”或“来源笔记”，不能只依赖不同图标。

### 5.3 其他组件

- `NodeDetailPanel`
- `ContextPath`
- `SendScopeDisclosure`
- `BranchComposer`
- `StatusBadge`
- `ErrorNotice`
- `SessionCard`
- `MapToolbar`
- `SearchResults`
- `HiddenDescendantCount`

所有组件使用 Auto Layout，并给文本设定合理的最小/最大宽度及换行规则。

## 6. 变量与 Obsidian 主题映射

Figma 变量建议使用语义名，不使用 `gray-700` 直接表达业务意义：

```text
color/bg/canvas
color/bg/panel
color/bg/node
color/text/primary
color/text/muted
color/border/default
color/border/selected
color/status/generating
color/status/failed
color/status/warning
space/1 ... space/8
radius/node
radius/panel
type/body
type/label
type/title
```

在开发交付页注明每个语义变量优先映射的 Obsidian CSS 变量。不要在 Figma 建立一套无法跟随用户主题的独立固定配色。需要产品自定义色时，也必须在浅色、深色和高对比背景验证。

## 7. 原型交互连接

Figma 支持多种 [Prototype triggers](https://help.figma.com/hc/en-us/articles/360040035834-Prototype-triggers)，但测试原型只模拟产品确实计划支持的操作：

- `On click`：选择节点、打开按钮、菜单和折叠；
- `Double click`：打开节点笔记的快捷方式；
- `Key/Gamepad`：至少模拟 Enter、Space、Escape 和关键方向键；
- Overlay：窄窗口详情抽屉、菜单和文件选择占位；
- Smart Animate：只用于帮助理解位置变化，不替代加载/生成状态。

可用 [variables in prototypes](https://help.figma.com/hc/en-us/articles/14506587589399-Use-variables-in-prototypes) 记录 `selectedNode`、面板开关、来源状态和生成状态，减少大量重复 frame。但如果变量逻辑使测试难以复位，应为每个任务保留独立起点。

Figma 无法真正打开本地 Obsidian 文件时，使用中间确认画面模拟：明确显示“已打开：路径”，供参与者判断是否选对目标。技术尖峰再测试真实 API 行为。

## 8. 每个关键画面的标注模板

在画面旁使用统一 annotation：

```text
ID:
用户目标:
进入条件:
默认焦点:
单击:
双击:
键盘:
可见结果:
数据读取:
数据写入:
加载/空态:
失败与恢复:
窄窗口:
隐私/网络:
埋点或测试指标:
超出范围:
验收条件链接:
```

任何会写 Markdown、更新 `sourceNotePath`、改变当前节点或发起模型请求的操作，都必须填写“数据写入”和“隐私/网络”。

## 9. 交给 Codex 的最小任务包

不要只发送一张截图或一句“照这个实现”。每个开发任务提供：

```text
目标:
Figma 文件与具体 frame/link:
对应用户流:
需要实现的状态:
单击/双击/键盘规则:
桌面和窄窗口尺寸:
读取与写入的数据:
错误与恢复:
明确不做:
验收条件:
相关现有代码:
```

示例：

```text
目标: 用户从地图打开所选节点的 LearnBranch Markdown。
Frame: F1-02-Desktop-NodeSelected。
用户流: F1 Open node note。
状态: file available / node file missing。
交互: 单击节点仅选择；按钮和 Enter 打开；双击为快捷方式。
数据: 读取 StoredLearningNode.filePath；不写入。
错误: 文件缺失时禁止自动创建，显示重新扫描和诊断。
验收: 打开唯一正确文件，默认新标签页，地图视口保留，无网络请求。
相关代码: learning-navigator-view-model.ts、learning-navigator-view.ts、main.ts。
```

## 10. Figma Dev Mode 与 MCP 的使用边界

[Dev Mode](https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode) 可用于检查布局、变量、组件属性和资源。配置后，[Figma MCP Server](https://developers.figma.com/docs/figma-mcp-server/) 可让支持的编码工具取得设计上下文。为提高结果质量，应按 Figma 的 [文件结构建议](https://developers.figma.com/docs/figma-mcp-server/structure-figma-file/) 使用清晰组件、语义命名和 Auto Layout。

需要遵守以下边界：

- MCP 提供设计上下文，编码 agent 负责解释和实现；二者角色不同，见 [MCP 与 agent 的职责说明](https://developers.figma.com/docs/figma-mcp-server/mcp-vs-agent/)。
- 工具产生的 React/CSS 示例不是 LearnBranch 的目标架构。项目当前是 Obsidian ItemView + 命令式 DOM，需要翻译到现有组件和样式组织方式。
- 自动生成的固定像素、颜色或绝对定位必须重新映射成项目 token、响应式规则和可访问状态。
- 任何文件写入、领域更新和模型请求仍由仓库的用例/服务边界负责。
- [Code to Canvas](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/) 可帮助把已有界面带回 Figma 做比较，但不替代源代码或视觉回归测试。
- 团队可按 [custom rules](https://developers.figma.com/docs/figma-mcp-server/add-custom-rules/) 固化 Obsidian token、非 React 架构和安全写入规则。

即使暂未连接 Figma，也可以先提供具体 frame 的 PNG/PDF 导出、交互说明和组件表；连接后再让 Codex直接读取文件上下文。

## 11. 版本与变更管理

- 每轮用户测试前创建命名版本，例如 `A1-R1-Test`、`A1-R2-Test`。
- 测试中不修改对应版本；问题记录指向准确 frame ID。
- 设计决定写入仓库文档，Figma 评论用于讨论，不作为唯一决策记录。
- 开发开始后，任何改变数据语义、写入行为或核心点击规则的设计变更都需要同步更新规格与验收条件。
- 视觉微调可以批量交付；行为和安全变化需单独标注。

## 12. 从 Figma 到开发的完成条件

设计交付只有在以下条件同时满足时才算完成：

- Must 流程都可从固定起点点击完成；
- 关键状态矩阵没有空缺；
- 组件、变量和响应式规则可检查；
- 节点笔记与来源笔记在文案和视觉上可区分；
- 每个写操作、网络操作和失败恢复都有标注；
- A1 第二轮测试达到门禁；
- 开发故事能指向具体 frame、规格段落和验收条件。
