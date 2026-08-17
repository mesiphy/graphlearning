---
document_type: alpha-participant-record-template
phase: A0
status: template-only
contains_real_participant_data: false
---

# A0 参与者记录模板

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

本文件只是空白模板，不得直接在仓库中填写真实参与者记录。复制到访问受控位置后使用 `P01`～`P99` 临时代号；不要记录姓名、邮箱、聊天账号、设备名、Vault 名称、文件路径、问题、回答、API Key、Secret 名称或 SecretStorage 截图。

## 同意与边界

| 字段 | 记录 |
| --- | --- |
| 参与者临时代号 | `P__` |
| 已说明 DeepSeek 发送范围 | `true / false` |
| 已说明匿名统计只在本地主动导出 | `true / false` |
| 已说明可拒绝导出、跳过访谈或退出 | `true / false` |
| 允许保留去标识化归纳摘要 | `true / false` |

## A0-01 首次使用

| 字段 | 记录 |
| --- | --- |
| `firstUseObserved` | `true` |
| `usedRealLearningTask` | `true / false` |
| `configuredSecretReferenceIndependently` | `true / false` |
| `createdRootQuestion` | `true / false` |
| `createdAtLeastThreeBranches` | `true / false` |
| `understoodSendingScope` | `true / false` |
| `organizedSession` | `true / false` |
| `openedSummarySourceLink` | `true / false` |
| `generatedAndOpenedCanvas` | `true / false` |
| `completedEndToEndWithoutDeveloperControl` | `true / false` |
| 首个阻塞类别 | `none / install / secret-reference / create / branch / scope / organize / source-link / canvas / recovery / other` |
| 是否出现疑似 Sev-1/Sev-2 | `none / sev-1 / sev-2` |

“独立完成”允许参与者阅读 README，也允许观察员在阻塞已经记录后解释概念；观察员一旦代替点击或输入，就必须记录为 `false`。

## A0-02 会话级只记数结果

以下数字在 Day 14 固定。每个会话在每一项最多计一次。

| 字段 | 记录 |
| --- | --- |
| `qualifyingSessionCount` | 非负整数 |
| `organizedQualifyingSessionCount` | 非负整数且不大于上一项 |
| `organizedSessionsReopenedWithin7DaysCount` | 非负整数且不大于上一项 |
| `voluntaryAnonymousExportProvided` | `true / false` |

不要把匿名导出的 `organizeCount` 直接填入 `organizedQualifyingSessionCount`。前者是总结文件数，同一会话多次整理会重复计数。

## A0-03 第 7 天访谈

| 字段 | 记录 |
| --- | --- |
| `day7InterviewCompleted` | `true / false` |
| 分支结构价值 | `helpful / mixed / cumbersome / not-used` |
| 整理选择 | `organized-useful / organized-disappointing / no-need / cost-or-time / error-or-blocker / not-used` |
| 是否已再次打开总结 | `yes / no / not-applicable` |
| 最痛失败类别 | `none / install / api / persistence / branch-context / organize / canvas / recovery / wording / other` |

去标识化归纳摘要（最多三句，不粘贴逐字原话，不包含学习题目、正文或路径）：

```text

```

## A0-03 第 14 天访谈

| 字段 | 记录 |
| --- | --- |
| `day14InterviewCompleted` | `true / false` |
| 分支结构总体价值 | `helpful / mixed / cumbersome / not-used` |
| 为什么整理/不整理 | `useful-convergence / quality / cost-or-time / no-need / error-or-blocker / forgot / other` |
| 为什么重开/不重开 | `continued-learning / reference / export / not-useful / forgot / no-summary / other` |
| 只修一个问题的主题 | `install / scope / branch / organize-quality / source-links / canvas / recovery / performance / wording / other` |
| 是否出现疑似 Sev-1/Sev-2 | `none / sev-1 / sev-2` |

去标识化归纳摘要（最多三句，不粘贴逐字原话，不包含学习题目、正文或路径）：

```text

```

## 聚合输入检查

复制到聚合 JSON 前确认：

- 只有协议定义的布尔值、非负计数和 `Pxx` 代号；
- 没有自由文本或阻塞原因详情；
- 参与者代号唯一；
- 再次打开数不大于已整理合格会话数；
- 已整理合格会话数不大于合格会话数；
- 参与者拒绝提供匿名导出时记录 `false`，不追问文件。
