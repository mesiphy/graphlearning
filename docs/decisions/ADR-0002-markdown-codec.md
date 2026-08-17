---
document_type: adr
id: ADR-0002
title: Markdown codec and on-disk schema
status: accepted
date: 2026-07-23
last_reviewed: 2026-07-23
scope: legacy-obsidian-plugin
---

# ADR-0002：Markdown Codec 与磁盘格式

> 当前适用范围：根目录旧版 Obsidian 插件。Tauri 的平铺目录、草稿和恢复路径以 [当前架构](../architecture.md) 及实际 Rust 模型为准。

## 背景

LearnBranch 把 Markdown 与 YAML frontmatter 作为学习数据的唯一事实来源。P1 必须先冻结 Session/Node v1 格式，才能实现 Repository、迁移和树重建，同时满足以下约束：

- 用户可以在没有插件时阅读和编辑文件；
- 领域 ID 与文件名解耦；
- 问题、回答和来源摘录不能依赖可被改名的 Markdown 标题解析；
- 多行来源摘录不进入 frontmatter；
- 边界损坏时不得猜测内容并静默覆盖；
- 总结和 Canvas 使用版本化文件名，不覆盖旧输出。

## 决策

### 通用规则

- 当前磁盘版本为 `schema_version: 1`。
- 领域 ID 使用 UUID；显示序号和 slug 只服务文件可读性，不参与引用。
- Codec 输出统一使用 UTF-8、LF 换行和结尾换行。
- frontmatter 只使用扁平标量。字符串按 JSON 双引号形式输出，该形式是合法 YAML，能稳定承载中文、冒号、引号和路径。
- 可选 frontmatter 字段在无值时省略；根节点的 `parent_id` 明确写为 `null`。
- 未知附加 frontmatter 字段读取时容忍，但不进入领域对象。Repository 后续更新已有文件时必须使用 `Vault.process` 或 `processFrontMatter`，不能通过整文件重渲染删除用户字段。
- `render` 仅用于创建新文件或用户明确触发的修复流程。

### Session v1

领域字段：

```ts
interface LearningSessionV1 {
  schemaVersion: 1;
  id: string;
  title: string;
  rootNodeId: string;
  status: "active" | "organized" | "archived";
  sourceNotePath?: string;
  latestSummaryPath?: string;
  latestCanvasPath?: string;
  createdAt: string;
  updatedAt: string;
}
```

磁盘格式：

```markdown
---
type: "learning-session"
schema_version: 1
session_id: "11111111-1111-4111-8111-111111111111"
title: "Transformer 学习"
root_node_id: "22222222-2222-4222-8222-222222222222"
status: "active"
source_note: "课程/Transformer.md"
created_at: "2026-07-23T09:00:00+08:00"
updated_at: "2026-07-23T09:00:00+08:00"
---

# Transformer 学习

本文件记录 LearnBranch 会话元数据。问题与回答保存在 `nodes/` 中。
```

`latest_summary` 与 `latest_canvas` 只记录最近一次派生输出路径。输出文件分别使用：

- `learning-summary-YYYYMMDD-HHmmss.md`
- `learning-map-YYYYMMDD-HHmmss.canvas`

### Node v1

领域字段：

```ts
interface LearningNodeV1 {
  schemaVersion: 1;
  id: string;
  sessionId: string;
  parentId: string | null;
  question: string;
  answerMarkdown: string;
  sourceExcerpt?: string;
  userNotesMarkdown: string;
  questionType: QuestionType;
  learningStatus: LearningStatus;
  generationStatus: GenerationStatus;
  requestId?: string;
  lastError?: NodeGenerationErrorCode;
  attemptCount: number;
  sourceNotePath?: string;
  createdAt: string;
  updatedAt: string;
  model: string;
  thinkingEnabled: boolean;
  usage?: NodeTokenUsage;
}
```

`userNotesMarkdown` 显式进入领域对象，避免未来创建或修复文件时丢失“我的补充”。节点 frontmatter 为：

```markdown
---
type: "learning-node"
schema_version: 1
learning_session: "11111111-1111-4111-8111-111111111111"
node_id: "22222222-2222-4222-8222-222222222222"
parent_id: null
question_type: "root"
learning_status: "exploring"
generation_status: "ready"
attempt_count: 1
source_note: "课程/Transformer.md"
model: "deepseek-v4-flash"
thinking_enabled: false
prompt_tokens: 120
completion_tokens: 30
created_at: "2026-07-23T09:00:00+08:00"
updated_at: "2026-07-23T09:00:05+08:00"
---
```

`source_excerpt` 禁止出现在 v1 frontmatter。问题、回答、来源摘录和用户补充使用成对的不可见边界：

```markdown
# 为什么注意力分数需要缩放？

## 问题

<!-- learnbranch:question:start -->
为什么注意力分数需要缩放？
<!-- learnbranch:question:end -->

## 回答

<!-- learnbranch:answer:start -->
这里是可以由用户继续编辑的 Markdown 回答。
<!-- learnbranch:answer:end -->

## 来源摘录

<!-- learnbranch:source-excerpt:start -->
这里是可选的多行来源材料。
<!-- learnbranch:source-excerpt:end -->

## 我的补充

<!-- learnbranch:user-notes:start -->
这里是用户自己的理解和疑问。
<!-- learnbranch:user-notes:end -->
```

一级标题只用于阅读，不是解析来源。四个区域的边界内文本是权威内容，Codec 解析时只移除模板为边界增加的一次换行，保留区域内其余 Markdown 和空白。

### 领域约束

- `questionType: "root"` 必须对应 `parentId: null`；其他问题类型必须有父 ID。
- `createdAt` 不得晚于 `updatedAt`。
- `generating` 必须有 `requestId` 且不能有 `lastError`。
- `failed` 必须有 `requestId`、`lastError`，且 `attemptCount >= 1`。
- `ready` 必须有非空回答且不能有 `lastError`。
- `draft`、`generating`、`failed` 允许回答为空，确保问题先落盘再发起网络请求。
- usage 一旦存在，`promptTokens` 和 `completionTokens` 必须存在且均为非负整数。

### 受控边界与旧标题回退

Codec 按以下顺序处理节点正文：

1. 四组边界完整、唯一且顺序正确：按 v1 受控格式解析，结果 `writable: true`。
2. 文档完全不含任何 `learnbranch:` 边界：尝试按精确的二级标题“问题”“回答”“来源摘录”“我的补充”只读解析，结果标记 `format: "legacy-headings"`、`writable: false` 并返回修复警告。
3. 只出现部分边界、边界重复或顺序损坏：返回 `damaged_boundaries`，停止自动写入，不回退猜测。

旧标题回退只兼容正文布局，不隐式迁移 Schema。旧 `source_excerpt` frontmatter 仅在只读回退中作为来源摘录的兼容输入；修复必须由后续显式命令创建备份后执行。

正文中若包含与保留边界完全相同的标记，`render` 必须拒绝，避免生成不可逆的歧义文件。

### ID、文件名与 Vault 路径

- 节点文件名：`<两位或更多显示序号>-<slug>.md`，例如 `03-scaled-dot-product.md`。
- 会话目录名：`YYYY-MM-DD-<slug>`。
- slug 保留 Unicode 字母和数字，执行 NFKC 规范化和小写化，其余连续字符折叠为 `-`；空结果使用 `untitled`。
- Windows 保留名增加 `note-` 前缀。
- Vault 路径必须是相对路径、统一 `/`、禁止 `..`、盘符、NUL 和控制字符。
- 纯领域工具先做上述清洗与校验；P1-05 的 Obsidian Repository 在实际写入前仍须调用公开的 `normalizePath`。
- 路径冲突按 `name-2`、`name-3` 顺序追加后缀；领域 ID 不变。

### Schema 版本

- P1-03/P1-04 的 Codec 只接受 v1。
- 未知更高版本返回 `unsupported_schema_version`，不得尝试降级写回。
- 更低版本的显式迁移入口在 P1-07 实现；在此之前同样拒绝自动改写。

## 结果

- Session/Node 可以脱离插件阅读和编辑。
- 问题、回答、来源摘录和用户补充不再依赖可变标题。
- 用户编辑后的回答会由下一次解析直接读取。
- Repository 可以在 P1-05 基于稳定 Codec 实现，并保留未知用户 frontmatter。
- 损坏边界不会触发静默重写；修复流程必须显式、可备份。
