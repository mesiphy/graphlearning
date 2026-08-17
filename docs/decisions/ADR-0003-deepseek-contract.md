---
document_type: adr
id: ADR-0003
title: DeepSeek API contract
status: accepted
date: 2026-07-22
last_reviewed: 2026-07-23
scope: legacy-obsidian-plugin
---

# ADR-0003：DeepSeek API 契约

> 当前适用范围：根目录旧版 Obsidian 插件。Tauri 当前模型名、Rust HTTP 客户端和操作系统凭据库行为以 [当前架构](../architecture.md) 及实际代码为准。

## 背景

LearnBranch MVP 只支持 DeepSeek Provider。P0 必须冻结一个可以离线测试、能安全失败、且不会把 API Key 或学习正文写入普通设置和日志的最小契约。

本 ADR 于 2026-07-22 对照以下官方资料复核：

- [DeepSeek Chat Completion](https://api-docs.deepseek.com/api/create-chat-completion/)
- [DeepSeek Thinking Mode](https://api-docs.deepseek.com/guides/thinking_mode/)
- [DeepSeek Error Codes](https://api-docs.deepseek.com/quick_start/error_codes/)
- [Obsidian SecretStorage](https://docs.obsidian.md/plugins/guides/secret-storage)
- [Obsidian requestUrl](https://docs.obsidian.md/Reference/TypeScript+API/requestUrl)

## 决策

### 模型与端点

- OpenAI 格式基础地址：`https://api.deepseek.com`。
- Chat Completion：`POST /chat/completions`。
- 默认模型：`deepseek-v4-flash`。
- 可选模型：`deepseek-v4-pro`。
- 不使用即将于 2026-07-24 停用的 `deepseek-chat` 与 `deepseek-reasoner` 别名。
- Obsidian 运行时只使用 `requestUrl`，不引入 OpenAI SDK，也不使用浏览器 `fetch`。

### 普通问答请求

P0 连通测试和后续普通问答固定为非流式，并显式关闭思考：

```json
{
  "model": "deepseek-v4-flash",
  "messages": [
    {
      "role": "user",
      "content": "<runtime content>"
    }
  ],
  "thinking": {
    "type": "disabled"
  },
  "response_format": {
    "type": "text"
  },
  "stream": false
}
```

思考模式只为后续整理任务预留；启用时才允许 `reasoning_effort: "high" | "max"`。

### 学习整理请求

P3 的学习整理请求使用用户单独配置的整理模型，仍为非流式请求，并固定采用：

```json
{
  "model": "deepseek-v4-flash",
  "messages": [
    {
      "role": "system",
      "content": "<明确要求 JSON 并包含目标结构示例>"
    },
    {
      "role": "user",
      "content": "<当前会话的紧凑输入>"
    }
  ],
  "thinking": {
    "type": "enabled"
  },
  "reasoning_effort": "high",
  "response_format": {
    "type": "json_object"
  },
  "max_tokens": 32768,
  "stream": false
}
```

整理请求的系统提示词必须明确包含 “JSON”、完整字段示例、真实 nodeId 约束和不可信材料边界。请求消息总字符预算为 120,000；构建紧凑输入时为系统提示、包装和修复提示预留空间。

`finish_reason=length`、空内容、JSON 解析失败、Zod 失败或来源/依赖语义失败均视为无效整理结果。第一次无效时只携带安全错误码和原始会话输入重新生成一次，不把首轮原始输出再次发送给 API。第二次仍无效时，不创建正式总结；两次原始输出仅保存到当前会话的 `outputs/_failed/organizer-<timestamp>.txt`，供用户本地检查。

### 响应

本地 Zod Schema 至少校验并解析：

- `id`、`model`、`object`；
- `choices[0].message.content`；
- `choices[0].message.reasoning_content`（可空）；
- `choices[0].finish_reason`；
- `usage.prompt_tokens`、`completion_tokens`、`total_tokens`；
- 可选缓存 token；
- `usage.completion_tokens_details.reasoning_tokens`（可选）。

`content` 为 `null`、空白或不存在 choice 时返回 `empty_response`，不把原始响应正文写入日志或异常。

### 错误映射

| 条件 | 领域错误 | 自动重试 |
| --- | --- | --- |
| 本地缺少 SecretStorage 引用或值 | `missing_api_key` | 否 |
| HTTP 400 | `invalid_request` | 否 |
| HTTP 401 | `invalid_api_key` | 否 |
| HTTP 402 | `insufficient_balance` | 否 |
| HTTP 422 | `invalid_parameters` | 否 |
| HTTP 429 | `rate_limited` | 是 |
| HTTP 5xx | `server_unavailable` | 是 |
| `finish_reason=insufficient_system_resource` | `server_unavailable` | 是 |
| 网络失败 | `network_error` | 是 |
| 逻辑超时 | `timeout` | 是 |
| Zod 响应校验失败 | `invalid_json` | 否 |
| 内容过滤 | `content_filtered` | 否 |

重试最多总计 3 次：第一次立即调用，第二次前等待 1 秒，第三次前等待 2 秒。默认逻辑超时为 45 秒；`requestUrl` 无法真正取消时，超时后的迟到响应不再参与本次调用结果。

### Secret 与日志边界

- `data.json` 只保存 SecretStorage 的引用名 `apiSecretName`，不保存 API Key 真值。
- API Key 只在构造当前请求的 `Authorization` header 时进入内存。
- 领域异常使用固定安全文本，不拼接底层异常、响应正文、请求正文或 header。
- 结构化诊断事件只允许记录 `requestId`、尝试次数、HTTP 状态、错误码、耗时分桶与 token 数。
- P0 不启用生产遥测。

## 结果

- 普通设置可以备份和迁移，但不会携带 API Key 真值。
- DeepSeek 响应契约可由脱敏 fixture 离线回归。
- P2 可直接复用本客户端；写回节点前仍需使用节点 `requestId` 防止迟到响应覆盖。
- 官方契约或模型目录变化时，必须先复核本 ADR、fixture 与模型枚举，再发布插件。
