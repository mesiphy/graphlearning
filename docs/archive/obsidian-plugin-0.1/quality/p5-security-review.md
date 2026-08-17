---
document_type: security-review
phase: P5
task: P5-02
status: passed
reviewed_at: 2026-07-24
severity_high_open: 0
severity_medium_open: 0
---

# P5 隐私与安全审查

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P5-02 审查通过，没有未解决的高危或中危项。审查覆盖出站 DTO、日志、SecretStorage、路径、Prompt Injection、模型输出写入、匿名统计、构建与发布产物。自动审计不会读取 SecretStorage；对已安装 `data.json` 的最终审计只验证字段名和 `apiSecretName` 引用格式，不输出任何值。

官方依据于 2026-07-24 重新核对：

- [Obsidian SecretStorage](https://docs.obsidian.md/plugins/guides/secret-storage)
- [Obsidian 插件自检清单](https://docs.obsidian.md/oo/plugin)
- [Obsidian 发布要求](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin)
- [DeepSeek Chat Completion](https://api-docs.deepseek.com/api/create-chat-completion)
- [DeepSeek 限速与隔离](https://api-docs.deepseek.com/quick_start/rate_limit)

## 审查清单

| 边界 | 结论 | 自动证据 | 剩余说明 |
| --- | --- | --- | --- |
| 普通问答发送范围 | 通过 | `branch-context-builder.test.ts`、`learning-conversation.integration.test.ts`、`privacy-boundaries.test.ts` | 只含系统提示、当前问题、严格祖先问题/回答和本次来源摘录；兄弟、路径、设置不进入 payload |
| 整理发送范围 | 通过 | `organizer-input-builder.test.ts`、`privacy-boundaries.test.ts` | DTO 白名单不含路径、来源摘录、用户补充、usage、request ID 或设置 |
| 日志 | 通过 | `deepseek-client.test.ts`、`deepseek-logger.ts` | 生产使用 `NOOP_DEEPSEEK_LOGGER`；诊断类型不接受正文、路径或 header |
| API Key | 通过 | `secret-provider.test.ts`、`settings-repository.test.ts`、`audit-security.mjs` | `data.json` 只保存 Secret 名称；Key 只在当前请求的 Authorization header 中短暂使用 |
| 路径 | 通过 | `path-sanitizer.test.ts`、`privacy-boundaries.test.ts`、构建审计 | 出站请求不含 Vault 路径；文件写入只用规范化 Vault 相对路径 |
| Prompt Injection | 通过 | `privacy-boundaries.test.ts`、`summary-markdown-renderer.test.ts` | 来源材料被明确标记为不可信；无 tools；模型文本写总结前被转义并执行来源集合校验 |
| 整理输出 | 通过 | `learning-map-draft.test.ts`、`organize-learning-session.integration.test.ts` | 未知来源、空来源、非法依赖、截断与非法 JSON 不生成正式总结 |
| Canvas 输出 | 通过 | P4 契约与 P5 构建审计 | 只消费本地已校验领域数据；不调用模型；不使用私有 Canvas API |
| 匿名统计 | 通过 | `anonymous-statistics.test.ts` | 严格 Schema 只允许数值聚合，不含正文、路径、文件名、UUID、Secret 名或安装 ID；不自动上传 |
| 文件覆盖 | 通过 | P3/P4 集成测试 | 总结、失败报告、Canvas 和匿名导出均采用版本化文件名 |
| API/重启失败 | 通过 | `api-failure-persistence.integration.test.ts`、`interrupted-generation-recovery.test.ts` | 问题先落盘；中断状态只在当前会话恢复，保留回答区和用户补充 |
| 并发写入 | 通过 | `learning-conversation.integration.test.ts`、`session-operation-concurrency.integration.test.ts` | 同会话问答、整理和 Canvas 共用 mutex；request ID 阻止迟到响应覆盖 |
| 运行时依赖 | 通过 | `verify-build-artifacts.mjs` | `src/` 与 `main.js` 均禁止 Node 内置模块、Electron、Adapter、私有 Canvas API、`fetch` 和 axios |
| 发布产物 | 通过 | `package-release.mjs`、`verify-release-package.mjs`、`audit-security.mjs` | ZIP 只含 `main.js`、`manifest.json`、`styles.css`，并逐字节复核与扫描 |

## Secret 边界

允许进入普通设置的字段只有：

```text
schemaVersion
installationId
apiSecretName
model
organizerModel
requestTimeoutMs
```

其中 `apiSecretName` 是 SecretStorage 引用名，不是 Key。`installationId` 是本地随机 UUID；当前版本不把它发送给 DeepSeek、不写入匿名导出，也不写入日志。测试中的合成敏感值均在运行时拼接，不进入 fixture 或构建产物。

最终审计命令：

```text
npm run audit:security
node scripts/audit-security.mjs --data <installed-plugin-data.json>
```

命令失败时只报告文件和字段名，抑制疑似值。

## 出站数据白名单

### 普通问答

- 固定系统提示；
- 当前问题；
- 从根到当前父节点的严格祖先问题和回答；
- 本次明确选中的来源摘录，最多按预算截断。

禁止：兄弟分支、无关笔记、Vault/文件路径、用户补充、插件设置、Secret、设备信息。

### 学习整理

- 当前会话标题和随机会话 ID；
- 每个当前会话节点的随机 ID、父 ID、稳定位置；
- 问题、回答、问题类型、学习状态、生成状态；
- 本地截断标记。

禁止：文件路径、来源摘录、用户补充、request ID、Token 明细、Secret、安装 ID、设备信息。

### 测试连接

只发送固定合成字符串和模型参数，不读取学习文件。

## 输出写入与恢复

- 模型不能直接调用 Vault；所有写入均由本地 use case 在校验后执行。
- 正式总结只接受 Zod 结构校验和真实 node ID 集合校验都通过的结果。
- 两次无效整理的原始输出仅写入当前会话 `outputs/_failed/`。该文件可能包含模型根据会话生成的敏感文本，因此 README 明确要求只在本地检查，不应直接分享。
- Markdown 受控边界损坏、未来 Schema 或树关系损坏会停止自动写入。
- 上一插件进程遗留的 `generating` 节点只在用户重新打开该会话时恢复；不会启动时扫描整个 Vault，也不会清除用户正文。

## 已关闭发现

| ID | 原风险 | 处置 | 状态 |
| --- | --- | --- | --- |
| SEC-P5-01 | 请求中关闭 Obsidian 后节点永久停留在 `generating` | 增加当前会话中断恢复，沿用 v1 的 `failed + unknown`，保留正文并提供重试 | 已关闭 |
| SEC-P5-02 | 匿名统计可能带出稳定 ID 或路径 | 使用严格、纯数值、无额外字段 Schema；序列化前再次校验 | 已关闭 |
| SEC-P5-03 | 构建审计只检查少量 `require()` 模式 | 同时扫描 `src/` 静态导入、动态导入、bundle、私有 API、Adapter 和浏览器网络调用 | 已关闭 |
| SEC-P5-04 | Release 可能混入源码、map、设置或 Key | 确定性 ZIP 白名单与逐字节校验；发布工作流只上传三项官方附件 | 已关闭 |

## 不在 P5 内改变的决策

- Alpha 继续保持 `isDesktopOnly: true`。
- 当前仓库仍为 `UNLICENSED`，不在 P5 中擅自选择开源许可证。
- 不自动上传匿名统计，不接入任何遥测 SDK。
- 不读取、导出、轮换或删除用户 SecretStorage 中的 Key。
