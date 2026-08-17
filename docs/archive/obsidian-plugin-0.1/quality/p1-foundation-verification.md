---
document_type: verification-record
phase: P1
scope:
  - P1-01
  - P1-02
  - P1-03
  - P1-04
status: passed
verified_at: 2026-07-23
---

# P1 基础验证记录：P1-01～P1-04

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

ADR-0002 与 P1-01～P1-04 已完成。Session/Node v1 领域格式、ID 与 Vault 路径规则、Markdown Codec、受控边界和旧标题只读回退均已实现；完整本地质量门禁通过。

## 任务证据

| ID | 状态 | 验收证据 |
| --- | --- | --- |
| ADR-0002 | 通过 | 已冻结 Session/Node frontmatter、四组正文边界、版本规则、路径与冲突策略、损坏文件行为 |
| P1-01 | 通过 | `LearningSessionV1`、`LearningNodeV1`、枚举、生成状态与 Zod Schema 已实现；合法/非法 JSON fixture 测试通过 |
| P1-02 | 通过 | UUID、显示序号、Unicode slug、Vault 相对路径、节点/会话命名与 `-2`/`-3` 冲突处理测试通过 |
| P1-03 | 通过 | Session Markdown render/parse 往返保持领域数据等价；中文、引号、冒号和未知用户标量 frontmatter 测试通过 |
| P1-04 | 通过 | Node 四区域 Codec、回答手工编辑读取、来源摘录正文存储、损坏边界拒写、旧标题只读回退测试通过 |

## 冻结格式摘要

- Session frontmatter 使用 `type: learning-session` 和 `schema_version: 1`。
- Node frontmatter 使用 `type: learning-node` 和 `schema_version: 1`。
- `source_excerpt` 不进入 v1 frontmatter。
- 问题、回答、来源摘录、我的补充均使用成对的 `learnbranch:` HTML 注释边界。
- 旧标题格式返回 `writable: false` 与修复警告；部分、重复、乱序或未知边界返回 `damaged_boundaries`。
- 领域 ID 是 UUID；显示序号和 slug 不参与引用。

## 自动验证

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | 通过，0 error / 0 warning |
| `npm run typecheck` | 通过 |
| `npm test` | 7 个文件、60 个测试通过 |
| `npm run build:bundle` | 通过；`main.js`、`manifest.json`、`styles.css` 存在 |
| `npm run check` | 通过 |

## 后续边界

以下内容不属于本次范围，保留给 P1-05～P1-08：

- 基于 Obsidian Vault API 的 Session/Node Repository；
- 只扫描当前会话 `nodes/`；
- 重复 ID、缺失父节点和跨节点循环检测；
- 显式 schema migration 入口；
- 创建会话、根节点、子节点和进程重建集成测试。

Repository 更新已有文件时必须保留未知用户 frontmatter，并使用 `Vault.process` 或 `processFrontMatter`；不得把只读旧格式或损坏边界文件自动整文件重写。
