---
document_type: verification-record
phase: P0
status: passed
verified_at: 2026-07-22
live_smoke_verified_at: 2026-07-22
obsidian_version: 1.12.7
model: deepseek-v4-flash
---

# P0 验证记录：插件基础与 DeepSeek 连通

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P0-01～P0-08 全部通过。用户已在 Obsidian 1.12.7 的 LearnBranch 设置页通过 SecretStorage 选择真实 API Key，并使用 `deepseek-v4-flash` 完成非流式连接测试。随后对实际插件 `data.json` 做了只读核验：文件仅包含允许的五个设置字段，没有未知字段，也没有发现 API Key 形态字符串。

## 任务证据

| ID | 状态 | 证据 |
| --- | --- | --- |
| P0-01 | 通过 | Node 24、TypeScript 5.x、esbuild、manifest 与构建脚本已配置；`npm run build` 验证 `main.js`、`manifest.json`、`styles.css` |
| P0-02 | 通过 | ESLint、Vitest、typecheck、GitHub Actions 已配置；本地门禁通过 |
| P0-03 | 通过 | Zod 严格设置 Schema、UUID 安装 ID、`loadData/saveData` repository；损坏设置回退测试通过 |
| P0-04 | 通过 | `SecretComponent` 与 `ObsidianSecretProvider` 已实现；自动化测试及实际 `data.json` 核验均证明普通设置只保存 Secret 引用名 |
| P0-05 | 通过 | `DeepSeekClient` port、非流式请求、Zod 响应解析、content/finish reason/usage/reasoning token 映射完成 |
| P0-06 | 通过 | 400/401/402/422/429/5xx、网络、超时、空响应、无效 JSON、内容过滤；三次退避和结构化脱敏日志测试通过 |
| P0-07 | 通过 | 用户通过设置页使用真实 Key 和 `deepseek-v4-flash` 完成连接测试；请求显式 `thinking.disabled` |
| P0-08 | 通过 | 脱敏 fixture 已保存，含 2026-07-22 复核日期，不含 Key 和用户内容；离线测试通过 |

## 已运行命令

| 命令 | 结果 |
| --- | --- |
| `node --version` | `v24.14.0` |
| `npm --version` | `11.9.0` |
| `npm run lint` | 通过，0 error / 0 warning |
| `npm run typecheck` | 通过 |
| `npm test` | 3 个文件、22 个测试通过 |
| `npm run build` | 通过，三个发布产物存在 |
| `npm run test:contract` | 1 个真实契约测试跳过：环境中没有 `DEEPSEEK_API_KEY` |
| Obsidian 设置页“测试连接” | 通过；Obsidian 1.12.7，`deepseek-v4-flash` |
| 实际插件 `data.json` 只读审计 | 通过；仅含 `apiSecretName`、`installationId`、`model`、`requestTimeoutMs`、`schemaVersion` |

## P0 退出门

| 退出门 | 状态 |
| --- | --- |
| 最低 Obsidian 版本为 1.11.4 | 通过 |
| API Key 不进入普通设置 | 通过；自动化测试与实际 Vault 核验均通过 |
| Flash 返回最终 `content` | 通过；离线契约与真实设置页烟测均通过 |
| 普通问答显式关闭思考 | 通过 |
| 所有 CI 门禁通过 | 本地等价门禁通过；远端 Actions 待仓库推送后运行 |
| 契约与官方文档一致 | 通过，见 ADR-0003 |

## 真实烟测记录

| 项目 | 结果 |
| --- | --- |
| 执行日期 | 2026-07-22 |
| Obsidian 版本 | 1.12.7 |
| 模型 | `deepseek-v4-flash` |
| Secret 来源 | Obsidian SecretStorage |
| 非流式最终内容 | 成功返回；未在本文保存正文 |
| 实际 `data.json` 未知字段 | 无 |
| 实际 `data.json` API Key 形态字符串 | 未发现 |

P0 正式关闭。验证记录不保存 Key、请求正文或完整响应正文。
