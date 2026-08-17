---
document_type: manual-test-matrix
phase: P5
task: P5-05
status: passed
tested_at: 2026-07-24
plugin_version: 0.1.0
obsidian_version: 1.12.7
---

# P5 人工与故障注入测试矩阵

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 环境与边界

| 项目 | 值 |
| --- | --- |
| 插件 | LearnBranch `0.1.0`，内部 Alpha |
| Obsidian | `1.12.7` |
| 平台 | Windows 11 专业版 `10.0.26200`，64 位 |
| 构建环境 | Node.js `24.14.0`、npm `11.9.0` |
| 实机测试 Vault | `D:\projects\graphlearning\.p5-alpha-vault-20260724` |
| 写入边界 | 只允许上述隔离 Vault 中的 `.obsidian/`、`AI Learning/` 和 `P5 Alpha Smoke Test.md` |
| 真实用户 Vault | `D:\Git同步文件\Act-Track`，不得写入测试笔记 |
| API Key | 不创建、不读取、不显示、不记录、不轮换；API 失败使用确定性本地替身 |
| 测试包 | `release/0.1.0/learn-branch-0.1.0.zip`，根目录仅三项插件文件 |

人工步骤使用从发布 ZIP 解压的插件，不直接引用 `src/`。网络失败项刻意使用本地 `FakeDeepSeekClient` 或 `requestUrl` 替身；这样能稳定覆盖 401、402、429、断网、超时和空响应，又不会调用真实服务或接触 SecretStorage。每个替身仍经过与生产用例相同的状态机、Markdown Codec 和 Repository。

## 矩阵

| ID | 场景 | 执行方式 | 版本 / 平台 | 结果 | 证据 |
| --- | --- | --- | --- | --- | --- |
| MT-01 | 1/10/50 节点 Markdown 往返与重启加载 | 自动回归 | `0.1.0` / Node 24 / Windows 11 | 通过 | `p5-reliability-fixtures.test.ts`；50 节点加载小于 1 秒 |
| MT-02 | 中文问题、英文问题及中英混合目录 | 冷安装实机 | `0.1.0` / Obsidian 1.12.7 / Windows 11 | 通过 | 隔离 Vault 的 `2099-12-31-p5-中文-english-50` 可打开；Navigator 准确显示 50 个节点 |
| MT-03 | 50 节点导航与 Canvas 快照 | 冷安装实机 | `0.1.0` / Obsidian 1.12.7 / Windows 11 | 通过 | `learning-map-20260724-122340.canvas`：50 个 file node、49 条父子边，路径全部为 Vault-relative |
| MT-04 | 上一进程遗留 `generating` 的重启恢复 | 自动回归 + 冷安装实机 | `0.1.0` / Obsidian 1.12.7 / Windows 11 | 通过 | `interrupted-generation-recovery.test.ts`；实机将 node 50 恢复为 `failed/unknown`，局部回答和用户补充均保留 |
| MT-05 | 损坏受控边界停止读取且原文件不变 | 自动回归 + 冷安装实机 | `0.1.0` / Obsidian 1.12.7 / Windows 11 | 通过 | UI 给出可理解错误；夹具前后 SHA-256 均为 `9952828AC10CCCE465D07ADE72416EBD5EBACF176A6E1599468EC7AC5F39D670` |
| MT-06 | 无 API Key 创建会话 | 冷安装实机 | `0.1.0` / Obsidian 1.12.7 / Windows 11 | 通过 | 问题先落盘，节点变为 `failed/missing_api_key` 并显示重试；关闭并重开 Obsidian 后状态仍在 |
| MT-07 | API Key 无效 / HTTP 401 | 确定性故障注入 | `0.1.0` / Vitest / Windows 11 | 通过 | `deepseek-client.test.ts`、`api-failure-persistence.integration.test.ts`；`invalid_api_key` |
| MT-08 | 余额不足 / HTTP 402 | 确定性故障注入 | `0.1.0` / Vitest / Windows 11 | 通过 | 同上；`insufficient_balance`，问题重启后仍存在 |
| MT-09 | 限速 / HTTP 429 | 确定性故障注入 | `0.1.0` / Vitest / Windows 11 | 通过 | 同上；`rate_limited` |
| MT-10 | 断网 / 请求异常 | 确定性故障注入 | `0.1.0` / Vitest / Windows 11 | 通过 | 同上；`network_error` |
| MT-11 | 逻辑超时与迟到响应 | 确定性 fake timer | `0.1.0` / Vitest / Windows 11 | 通过 | `deepseek-client.test.ts`、`learning-conversation.integration.test.ts`；`timeout` 且迟到响应不覆盖 |
| MT-12 | 空正文、空 JSON、非法 JSON | 确定性故障注入 | `0.1.0` / Vitest / Windows 11 | 通过 | `deepseek-client.test.ts`、`learning-organizer-service.test.ts`、`organize-learning-session.integration.test.ts` |
| MT-13 | 整理结果空来源、未知来源和非法依赖 | 属性与集成回归 | `0.1.0` / Vitest / Windows 11 | 通过 | `learning-map-draft.test.ts`、`organize-learning-session.integration.test.ts`；不生成正式总结 |
| MT-14 | 同会话并发问答、整理和 Canvas | 确定性并发门闩 | `0.1.0` / Vitest / Windows 11 | 通过 | `session-operation-concurrency.integration.test.ts`；busy 时不发请求、不写输出 |
| MT-15 | Prompt Injection、兄弟分支、路径与设置隔离 | DTO 白名单回归 | `0.1.0` / Vitest / Windows 11 | 通过 | `privacy-boundaries.test.ts`；不可信材料有明确边界 |
| MT-16 | 用户主动匿名统计导出 | 自动回归 + 冷安装实机 | `0.1.0` / Obsidian 1.12.7 / Windows 11 | 通过 | `anonymous-statistics.test.ts`；实机导出 `learnbranch-anonymous-statistics-20260724-122356.json` 只有 8 个规定的数值字段，未自动上传 |
| MT-17 | 发布 ZIP 仅三件、逐字节一致、SHA-256 一致 | 构建验证 | `0.1.0` / Node 24 / Windows 11 | 通过 | `release:package-only`、`release:verify` |
| MT-18 | `main.js`、源码和 manifest 发布兼容性 | 静态门禁 | `0.1.0` / Node 24 / Windows 11 | 通过 | 无 Node 内置模块、Electron、Adapter、私有 API、`fetch`/axios；保持 desktop-only |
| MT-19 | 全量质量门 | 自动回归 | `0.1.0` / Node 24 / Windows 11 | 通过 | 30 个测试文件、150 项测试；lint/typecheck/build/security audit 全绿 |
| MT-20 | 从发布包冷安装、启用、退出并重开 | 冷安装实机 | `0.1.0` / Obsidian 1.12.7 / Windows 11 | 通过 | 从仅含三件的 Alpha ZIP 冷安装；7 个命令可用；关闭并重开后恢复失败节点和 Navigator 状态 |

## 实机操作记录

2026-07-24 在隔离 Vault 完成冷安装和跨重启烟测。实机只使用公开 Obsidian UI、Vault API 和标准 JSON Canvas 文件；未使用开发者控制台、私有 Canvas 对象或真实 API Key。

1. 从内部 Alpha ZIP 安装后，LearnBranch 的 7 个命令均可见。
2. 打开 50 节点双语会话时，插件报告恢复 1 个中断节点；Navigator 准确加载 50 个节点，node 50 为 `failed/unknown` 且可重试。
3. node 50 的局部回答 `请求中断前已存在的局部回答 Partial answer before interruption` 和用户补充 `用户补充 must survive restart recovery` 在恢复及重启后都保持不变。
4. 生成并打开 `learning-map-20260724-122340.canvas`；磁盘复核为 50 个节点、49 条边、50 个 file node，所有文件路径均为 Vault-relative。
5. 用户命令生成 `learnbranch-anonymous-statistics-20260724-122356.json`；8 个允许字段全部为数值，没有额外字段，界面明确提示不会自动上传。
6. 新建 `P5 Missing Key Restart Test` 会话并提交测试问题；问题先落盘，节点随后为 `failed/missing_api_key`。测试过程中未打开 SecretStorage 选择器，也未读取、显示或记录 Key。
7. 对损坏边界夹具执行 Navigator 命令时，界面提示操作失败，原文件 SHA-256 前后保持 `9952828AC10CCCE465D07ADE72416EBD5EBACF176A6E1599468EC7AC5F39D670`。
8. 关闭并重新打开隔离 Vault 后，`failed/missing_api_key` 状态、问题和重试入口仍可恢复。

## 清理要求

清理已完成。删除前确认所有 Obsidian 进程已退出，并再次核对目标的规范化绝对路径为 `D:\projects\graphlearning\.p5-alpha-vault-20260724`。删除后 `Test-Path = False`。该目录只含 P5 合成数据，不含用户笔记；真实 `Act-Track` Vault 未写入测试笔记，也未参与清理。
