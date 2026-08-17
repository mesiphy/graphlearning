---
document_type: phase-progress-record
phase: A0
scope:
  - A0-01
  - A0-02
  - A0-03
  - A0-04
status: ready-for-recruitment
prepared_at: 2026-07-24
observation_started: false
participant_count: 0
---

# A0 启动记录：两周内部 Alpha 与去留评审

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 当前结论

A0 的招募前准备已经完成，冻结门槛、隐私边界、首次使用流程、Day 7/14 访谈、会话级计数和严格聚合器均已就绪。真实观察尚未开始，当前参与人数为 0，因此不能填写产品去留结论，也不能把 A0 标记为完成。

本阶段保持 LearnBranch `0.1.0` Alpha 产品行为冻结，不改变 Markdown、Session、Canvas、SecretStorage 或匿名导出 Schema。

## 任务状态

| ID | 状态 | 当前证据 | 完成条件 |
| --- | --- | --- | --- |
| A0-01 | ready | `a0-protocol.md`、参与者记录模板、P5 冷安装包与 README 已就绪 | 每位纳入样本的用户完成一次有观察员首次使用 |
| A0-02 | not-started | 会话级计数定义和自愿匿名导出边界已冻结 | 5～8 名目标用户在真实学习任务中自由使用 14 天 |
| A0-03 | not-started | Day 7/14 问题、分类和去标识化规则已冻结 | 每位纳入样本的用户完成两次访谈或记录退出 |
| A0-04 | ready | `alpha:evaluate` 严格聚合器、4 项自动测试和结论模板已就绪 | 数据完整后聚合严重故障、漏斗和定性反馈，形成 go / iterate / stop |

## 招募前基线

| 项目 | 证据 |
| --- | --- |
| P5 状态 | P5-01～P5-08 已通过 |
| 测试基线 | P5 收尾时 30 个测试文件、150 项测试 |
| Alpha ZIP | `release/0.1.0/learn-branch-0.1.0.zip` |
| ZIP SHA-256 | `77E95CCD142760504A73061B717108117B4E54E470DFF82087B1ED64CCFB9CD7` |
| Secret 边界 | 不读取、显示、记录、导出或轮换 Key |
| 数据边界 | 不收集问题、回答、文件名、路径、Vault 名、UUID、安装 ID 或设备信息 |
| Git 状态 | 工作区在 `D:\` Git 根下为未跟踪目录；没有暂存、提交、建分支或推送 |

## 新增招募前工具

- `scripts/lib/alpha-study.mjs`：冻结输入 Schema、指标公式和 go 门槛。
- `scripts/aggregate-alpha-evaluation.mjs`：读取一个明确指定的只记数 JSON，向标准输出返回无参与者代号的聚合结果。
- `tests/alpha-study-evaluator.test.ts`：覆盖 go 门槛、证据不完整、门槛失败和隐私型验证错误。
- `alpha-study-data/`：加入 `.gitignore`，并从仓库 Secret 扫描的递归遍历中排除，防止质量门禁意外读取真实研究记录。

## 招募前验证

| 命令或检查 | 结果 |
| --- | --- |
| `npm run alpha:evaluate -- docs/quality/a0-study-input.example.json` | 通过；证据未完成时返回 `not_ready`，不输出参与者代号 |
| `npm run check` | 31 个测试文件、154 项测试通过；lint、typecheck、build 和安全审计全绿 |
| `npm run release:verify` | 通过；Alpha ZIP 仍只含三件，SHA-256 保持不变 |
| 已安装插件 `data.json` 安全审计 | 通过；未输出任何设置值 |
| 工作区与已安装三件产物比对 | SHA-256 逐项一致；A0 招募准备没有改变插件运行时 |
| P4/P5 同步前备份 | 均存在且未改写 |

## 尚需真实世界完成

1. 招募 5～8 名符合条件且自愿参与的用户。
2. 确定 Day 0 日期；Day 7 和 Day 14 由此计算，不能提前宣告完成。
3. 每位用户由自己控制 Obsidian；观察员只记录，不代操作。
4. Day 14 后运行严格聚合器，把结果和去标识化定性主题写入 `alpha-evaluation.md`。
5. 仅在全部证据完整后选择 `go | iterate | stop`。
