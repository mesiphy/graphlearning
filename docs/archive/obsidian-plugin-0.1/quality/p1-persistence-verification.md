---
document_type: verification-record
phase: P1
scope:
  - P1-05
  - P1-06
  - P1-07
  - P1-08
status: passed
verified_at: 2026-07-23
---

# P1 持久化验收记录：P1-05～P1-08

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P1-05～P1-08 已完成。当前实现可以通过 Obsidian Vault API 创建会话目录和 Markdown 文件，仅枚举当前会话的 `nodes/` 直接子文件，并在全量校验成功后重建学习树。重复 ID、缺失父节点、自指、循环关系和未来 schema 均会返回稳定、可读的错误，不会改写原文件。

Fake Vault 的磁盘快照由全新的 Vault、SessionRepository 和 NodeRepository 实例重新加载后，三节点树、会话状态、节点状态、用户编辑后的回答以及未知用户 frontmatter 均保持一致。

## 任务证据

| ID | 状态 | 实现与验收证据 |
| --- | --- | --- |
| P1-05 | 通过 | `TextVault` 最小端口、`ObsidianTextVault`、`SessionRepository`、`NodeRepository` 已实现；目录枚举仅使用 `TFolder.children`，Repository 只调用当前会话的 `nodes/`；Fake Vault 调用轨迹断言通过 |
| P1-06 | 通过 | `rebuildLearningTree` 在生成任何返回树之前统一检测重复 ID、会话错配、根节点异常、缺失父节点、自指和循环；损坏图 fixture 与持久化循环图测试均通过，失败前后 Vault 快照一致 |
| P1-07 | 通过 | `MarkdownSchemaMigrator` 提供统一读取入口；v1 明确返回空迁移列表，未知高版本拒绝，低版本无注册步骤时返回 `migration_required`，注册步骤后逐版本执行并校验输出版本 |
| P1-08 | 通过 | 集成测试创建 `session.md`、`nodes/`、`outputs/`、根节点、子节点和孙节点；序列化 Fake Vault 后以全新实例恢复相同树、状态与正文 |

## P1 退出门映射

- 创建会话会生成 `session.md`、`nodes/` 和 `outputs/`。
- 三节点树在 Repository 和 Vault 实例重建后完整恢复。
- Node Markdown 的问题、回答、来源摘录和用户补充仍是普通、可编辑正文。
- 已有文件更新只走 `Vault.process`；创建只走 `Vault.create` / `Vault.createFolder`。
- 更新已有文件会保留未知标量 frontmatter 和受控区之外的用户正文。
- 旧标题格式和损坏的受控边界拒绝自动写入；失败后文件内容逐字节不变。
- 缺失 parentId、重复 ID、自指和循环关系均有自动测试。
- 源码未调用 `getFiles`、`getMarkdownFiles` 或 `getAllLoadedFiles` 等全 Vault 枚举 API。

## 自动验证

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | 通过，0 error / 0 warning |
| `npm run typecheck` | 通过 |
| `npm test` | 10 个测试文件、75 项测试通过 |
| `npm run build:bundle` | 通过；`main.js`、`manifest.json`、`styles.css` 已校验 |
| `npm run check` | 通过 |

## 后续边界

P1 数据层不引入 UI 或网络调用。创建会话命令、根问题 Modal、祖先上下文构建、提问状态机和 Learning Navigator 属于 P2；这些用例可以直接复用本阶段的 Repository、迁移入口和树重建结果。
