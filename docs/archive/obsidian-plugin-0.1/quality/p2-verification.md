---
document_type: verification-record
phase: P2
scope:
  - P2-01
  - P2-02
  - P2-03
  - P2-04
  - P2-05
  - P2-06
  - P2-07
  - P2-08
  - P2-09
  - P2-10
status: passed
verified_at: 2026-07-23
obsidian_version: 1.12.7
---

# P2 验收记录：分支问答闭环

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P2-01～P2-10 已完成。插件已具备创建学习会话、根问题生成、基于当前节点或编辑器选区创建分支、严格祖先上下文隔离、失败原位重试、会话级互斥、节点分类修改和 Learning Navigator 导航能力。

自动化验收覆盖完整 A/B/C/D 树、兄弟分支隔离、用户编辑后正文、断网失败、原节点重试、迟到响应、重复点击、50 节点上限和重启恢复。Obsidian 1.12.7 实机烟测确认插件可以加载、命令可以发现、创建会话弹窗可以输入，并会实时更新发送范围估算。

## 任务证据

| ID | 状态 | 实现与验收证据 |
| --- | --- | --- |
| P2-01 | 通过 | `CreateLearningSessionUseCase`、创建会话 Modal 和命令已接入；用例先创建 `session.md`、目录和根节点草稿，再发起生成；Fake Vault 集成测试从空状态得到完整根节点 |
| P2-02 | 通过 | `BranchContextBuilder` 只沿 `parentId` 构建根到当前父节点的稳定链，检测重复 ID、缺失父节点和循环；A-B-D payload 明确排除兄弟 C |
| P2-03 | 通过 | 交互预算固定为 40,000 字符；根节点和最近 6 个祖先保留全文，更早回答使用稳定摘要；边界测试断言结果恰为 40,000 字符且重复构建完全一致，当前问题始终保留 |
| P2-04 | 通过 | `QuestionGenerationService` 实现 `draft → generating → ready/failed`；API 调用前已持久化问题和 generating 状态，失败时保留原问题并记录可恢复错误 |
| P2-05 | 通过 | 每次尝试生成新的 `requestId`；`SessionMutex` 抑制同会话重复提交；重试复用原节点和文件；更新前再次校验 `requestId`，迟到响应不能覆盖新请求 |
| P2-06 | 通过 | 编辑器选区可作为分支来源；摘录按不可信材料边界包装并限制长度；发送范围 DTO/弹窗显示祖先数、摘录数和估算字符数；payload 测试证明不发送来源文件路径 |
| P2-07 | 通过 | Learning Navigator 右侧视图展示树、当前路径、生成状态、失败重试入口、token 用量和节点打开动作；50 节点 fixture 可完整构建、展开和定位 |
| P2-08 | 通过 | 问题类型和学习状态由独立本地用例修改；修改过程不调用模型，并在新的 Vault/Repository 实例加载后保持 |
| P2-09 | 通过 | 节点保存实际模型、思考模式以及输入、缓存命中、缓存未命中、输出和推理 token；Navigator 生成对应显示文本 |
| P2-10 | 通过 | A/B/C/D、断网、原位重试、重复点击、迟到响应和重启恢复集成测试通过；Obsidian 实机完成插件加载、命令发现、Modal 输入与动态发送范围烟测 |

## A/B/C/D 上下文隔离证据

测试树为：

```text
A 根问题
├── B 分支一
│   └── D 当前问题
└── C 分支二
```

创建 D 时，测试对实际传给 Fake DeepSeekClient 的 messages 做逐项断言：

- 包含 A 的问题与回答、B 的问题与用户编辑后回答、D 的当前问题；
- 包含受控的 `<source_material>` 摘录边界；
- 不包含 C 的问题或回答；
- 不包含来源笔记路径；
- `includedNodeIds` 只包含 A、B。

## 失败恢复与并发证据

- 合成断网后，新节点保持 `failed`，原问题和文件路径均保留。
- 重试成功后沿用相同 nodeId 和文件，节点总数不变，`attemptCount` 从 1 增至 2。
- 同一会话请求进行中再次提交会得到 `session_busy`，不会创建重复草稿。
- 请求进行中若节点的 `requestId` 已改变，旧响应得到 `stale_response`，不能写入回答。
- 达到 50 个节点后，第 51 个问题在创建草稿或调用 DeepSeek 之前被拒绝。

## Obsidian 实机烟测

| 项目 | 结果 |
| --- | --- |
| Obsidian 版本 | 1.12.7 |
| 插件加载 | 通过；命令面板可以发现 LearnBranch 命令 |
| 创建会话 Modal | 通过；主题、根问题输入可用 |
| 发送范围提示 | 通过；输入根问题后估算字符数从 234 实时更新为 252 |
| 测试数据处理 | 未提交；关闭 Modal 后没有创建学习会话或测试笔记 |
| 真实 API | 本轮未重复调用；P0 已通过同一 SecretStorage 与 DeepSeekClient 完成真实连接测试 |

实机烟测刻意停在提交前，避免为 UI 验证产生额外 API 费用和污染用户 Vault。完整生成、分支、失败、重试和重启闭环由可重复的 Fake Vault/Fake DeepSeekClient 集成测试覆盖；真实 SecretStorage 与模型连通性沿用 P0 已记录的实测证据。

## 自动验证

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | 通过，0 error / 0 warning |
| `npm run typecheck` | 通过 |
| `npm test` | 15 个测试文件、91 项测试通过 |
| `npm run build:bundle` | 通过；`main.js`、`manifest.json`、`styles.css` 已校验 |
| `npm run check` | 通过 |

## P2 退出门映射

- 根问题、兄弟分支和孙分支的创建、回答落盘与树恢复均有端到端集成证据。
- 普通提问只继承严格祖先链，不读取或发送兄弟分支。
- 失败节点可以原位重试，重复提交和迟到响应不会制造重复节点或覆盖较新状态。
- 问题类型与学习状态由用户本地修改，模型无法调用该用例。
- 退出并以全新的 Vault、Repository 和用例实例加载后，树、正文、分类、生成状态和用量元数据保持一致。
- UI 提供发送前范围提示，来源摘录按不可信材料处理，日志和 payload 不包含 Vault 文件路径。

## 后续边界

P2 只负责学习对话树和交互闭环，不生成跨节点学习总结或 Canvas。紧凑 Organizer 输入、结构化整理、来源 ID 校验和版本化总结输出属于 P3。
