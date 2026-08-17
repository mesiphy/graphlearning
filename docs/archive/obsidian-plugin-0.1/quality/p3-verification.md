---
document_type: verification-record
phase: P3
scope:
  - P3-01
  - P3-02
  - P3-03
  - P3-04
  - P3-05
  - P3-06
  - P3-07
status: passed
verified_at: 2026-07-23
obsidian_version: 1.12.7
---

# P3 验收记录：整理学习会话

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P3-01～P3-07 已完成。插件现在可以把当前学习会话构造成稳定、紧凑且不含 Vault 路径的 Organizer 输入，请求 DeepSeek JSON Output，对结构和来源进行双层校验，最多执行一次修复请求，并把通过校验的结果渲染为可回链、带时间戳且永不覆盖旧文件的 Markdown 总结。

自动化验收覆盖合法结果、未知节点、空来源、重复顺序、非法依赖、空响应、截断响应、无效 JSON、修复成功、连续两次失败、用户修改旧总结、会话状态不被模型改写，以及只扫描当前会话目录等高风险路径。Obsidian 1.12.7 实机烟测确认 P3 构建可以加载、独立整理模型设置可以显示、新命令可以发现并正确执行上下文保护。

## 任务证据

| ID | 状态 | 实现与验收证据 |
| --- | --- | --- |
| P3-01 | 通过 | `OrganizerInputBuilder` 只接收已重建的当前会话树；按 preorder 稳定输出真实 `node_id`、`parent_id`、问题、回答、问题类型、学习状态和生成状态，不发送文件路径；字符预算内采用确定性截断 |
| P3-02 | 通过 | Organizer system prompt 包含严格 JSON 示例与不可信输入边界；请求使用独立 `organizerModel`，设置 `response_format: json_object`、thinking enabled、`reasoning_effort: high` 和显式 token 上限 |
| P3-03 | 通过 | `LearningMapDraft` 使用严格 Zod Schema，并执行集合与图语义校验；未知 ID、空来源、重复引用、重复/不连续顺序、重复路径节点和非法依赖均被拒绝 |
| P3-04 | 通过 | 空内容、`length` 截断、JSON 解析失败或语义失败最多修复一次；修复请求不回传第一次原始输出；第二次失败只写入 `outputs/_failed/organizer-<timestamp>.txt`，不创建正式总结、不更新会话状态 |
| P3-05 | 通过 | `SummaryMarkdownRenderer` 在落盘前再次校验语义；模型只能返回 node ID，插件依据 Repository 中的真实路径生成 Wiki Link；模型文本、别名和目标路径均经过安全处理 |
| P3-06 | 通过 | 正式输出使用 `learning-summary-YYYYMMDD-HHmmss.md`；同名冲突追加后缀而非覆盖；成功后只更新 `session.md` 的 `status`、`latest_summary` 和更新时间，旧总结及节点正文保持不变 |
| P3-07 | 通过 | fixture、属性式来源位置校验、服务测试、Renderer 测试和 Fake Vault/Fake DeepSeekClient 集成测试均通过；实机完成插件重载、设置发现、命令发现和普通笔记上下文保护烟测 |

## 请求契约复核

2026-07-23 重新核对 DeepSeek 官方契约：

- JSON Output 请求使用 `response_format: {"type":"json_object"}`，prompt 明确提及 JSON 并提供结构示例；客户端仍将空内容视为可修复失败。
- Organizer 使用 thinking enabled，并显式设置 `reasoning_effort: high`。
- Flash 与 Pro 保持为可选整理模型，普通问答模型和整理模型分别配置。

参考：

- <https://api-docs.deepseek.com/guides/json_mode/>
- <https://api-docs.deepseek.com/guides/thinking_mode>
- <https://api-docs.deepseek.com/api/create-chat-completion/>

详细决策记录见 `docs/decisions/ADR-0003-deepseek-contract.md`。

## 失败隔离与版本保护证据

- 第一次无效 JSON 后只执行一次受控修复；修复成功才进入 Markdown Renderer。
- 两次无效结果只产生 `_failed` 原始结果文件，正式输出目录和 `latest_summary` 不受污染。
- 原始失败文件记录模型、时间、尝试次数、问题代码和两次原始内容，用户可以直接打开排查。
- 再次整理同一会话会创建新总结；集成测试先修改旧总结，再次执行后断言旧内容完整保留。
- 模型返回的学习状态无法写回节点；集成测试逐项比较整理前后的 node ID、问题、回答、类型、学习状态和生成状态。
- 每条学习顺序、核心认识、未解决问题、旁支和下一步均必须引用当前会话中的至少一个真实节点。

## Obsidian 实机烟测

| 项目 | 结果 |
| --- | --- |
| Obsidian 版本 | 1.12.7 |
| 构建同步 | `main.js`、`manifest.json`、`styles.css` 与工作区 SHA-256 一致 |
| 插件重载 | 通过；在第三方插件管理器停用并重新启用 LearnBranch 后加载 P3 构建 |
| 独立整理模型设置 | 通过；设置页显示“整理模型”，默认值为 DeepSeek V4 Flash |
| 命令发现 | 通过；命令面板显示“LearnBranch: 整理当前学习会话” |
| 上下文保护 | 通过；在普通日记上调用命令后提示“当前文件不是 LearnBranch 学习节点” |
| API 与 Vault 写入 | 本轮烟测未提交整理请求，因此没有额外 API 调用，也没有创建或修改学习会话笔记 |

实机烟测刻意停在 Organizer 提交前，避免为 UI 验证发送真实笔记内容、产生额外费用或污染用户 Vault。完整成功、修复成功、两次失败、版本化再次整理和重启可加载结果由可重复的 Fake Vault/Fake DeepSeekClient 集成测试覆盖；真实 SecretStorage 与 DeepSeek 连通性沿用 P0 已完成的人工连接测试。

## 自动验证

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | 通过，0 error / 0 warning |
| `npm run typecheck` | 通过 |
| `npm test` | 20 个测试文件、109 项测试通过 |
| `npm run build:bundle` | 通过；`main.js`、`manifest.json`、`styles.css` 已校验 |
| `npm run check` | 通过 |

## P3 退出门映射

- 输出固定包含建议学习顺序、核心认识、尚未解决的问题、值得保留的旁支和建议下一步。
- `todo`/`uncertain` 状态进入 Organizer 输入，可作为未解决问题线索；模型输出没有修改节点状态的字段或写入路径。
- 正式总结的所有来源由插件把已校验 node ID 映射为当前会话真实 Markdown 节点。
- 无效模型输出不能进入 Renderer 或正式输出目录，只能进入 `_failed`。
- 每次成功整理都创建新文件，已有总结即使被用户修改也不会被静默覆盖。

## 后续边界

P3 只生成版本化 Markdown 学习总结，不生成 Canvas。基于已校验会话树和最新总结生成确定性 JSON Canvas 快照属于 P4。
