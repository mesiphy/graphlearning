---
document_type: verification-record
phase: P5
scope:
  - P5-01
  - P5-02
  - P5-03
  - P5-04
  - P5-05
  - P5-06
  - P5-07
  - P5-08
status: passed
verified_at: 2026-07-24
obsidian_version: 1.12.7
---

# P5 验收记录：可靠性与发布准备

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P5-01～P5-08 已全部完成，行动计划中的 P5 退出门已关闭。最终质量门为 30 个测试文件、150 项测试通过；内部 Alpha ZIP 已完成冷安装、跨重启恢复和发布产物审计；经过验证的三件产物已经同步到真实插件目录。没有修改真实用户笔记，没有访问 SecretStorage 中的 Key，也没有暂存、提交、创建分支或推送。

P5 没有改变 Markdown、Session 或 JSON Canvas 的 v1 格式。新增行为只包括：把上一插件进程遗留的 `generating` 节点安全恢复为可重试失败、用户主动触发的纯数值匿名统计本地导出，以及发布/安全门禁。恢复沿用既有 `generation_status`、`last_error`、`request_id` 和 `attempt_count` 字段；未知 frontmatter、受控正文、用户补充和受控区外正文保持兼容。

## 任务证据

| ID | 状态 | 实现与验收证据 |
| --- | --- | --- |
| P5-01 | 通过 | 新增 1/10/50 节点双语 fixture、损坏 session/边界/树、完整 API 错误码持久化、重启恢复、只读旧格式和同会话并发测试；自动回归与实机恢复均通过。 |
| P5-02 | 通过 | `p5-security-review.md` 完成发送范围、日志、Secret、路径、Prompt Injection、模型输出、匿名导出和构建/发布审查；高危与中危未关闭项均为 0。 |
| P5-03 | 通过 | `p5-mobile-compatibility-audit.md` 与构建门禁同时扫描 `src/` 和 `main.js`；无 Node 内置模块、Electron、FileSystemAdapter、Vault adapter、私有 Canvas API、`fetch` 或 axios；Alpha 仍为 desktop-only。 |
| P5-04 | 通过 | `README.md` 覆盖内部安装、SecretStorage 引用、首次使用、数据目录、网络发送白名单、隐私、失败恢复、损坏文件处理、禁用和卸载。 |
| P5-05 | 通过 | `manual-test-matrix.md` 记录版本、平台、方式、结果与证据；中文/英文路径、50 节点、断网、余额不足、损坏文件、无 Key、重启与冷安装矩阵全部通过。 |
| P5-06 | 通过 | CI/Release 使用 Node 24；标签必须为与 manifest 完全一致的 `x.y.z`；内部 ZIP 只含三件；发布工作流只附加 `main.js`、`manifest.json`、`styles.css`。 |
| P5-07 | 通过 | 匿名统计严格 Schema 只有数值字段，由用户命令主动触发，只扫描固定会话根的直接子目录，写入本地版本化 JSON，不自动上传；自动测试和实机 JSON 复核均通过。 |
| P5-08 | 通过 | 内部 Alpha ZIP、SHA-256、README、矩阵和 `alpha-evaluation.md` 已就绪；全新隔离 Vault 完成从 ZIP 冷安装、错误恢复、跨重启恢复、Canvas 和匿名导出烟测。 |

## P5-01：可靠性、失败与恢复

### 高风险 fixture

- `tests/support/p5-reliability-fixtures.ts` 程序化生成 1、10、50 节点双语树，避免复制大段脆弱 fixture。
- 50 节点覆盖最大产品上限、树重建、文件枚举范围、用户补充和重启后的 Markdown 重新解析。
- 损坏边界、缺失 session 字段、重复 node ID 和缺失 parent 都必须拒绝，且输入文件逐字节不被“修复”。
- 整理结果的空来源、未知来源和非法依赖继续由 P3 的 Zod + 真实 ID 集合双门禁覆盖。

### API 失败

`api-failure-persistence.integration.test.ts` 逐一覆盖领域定义的全部错误码：

```text
missing_api_key
invalid_request
invalid_api_key
insufficient_balance
rate_limited
invalid_parameters
server_unavailable
empty_response
invalid_json
content_filtered
network_error
timeout
unknown
```

每个场景都先保存 session 和问题，再标记为可解释的失败；用新的 Repository 实例模拟重启后，问题、node ID、request ID、错误码和会话仍可重新加载。401、402、429、异常、超时、空正文和非法 JSON 的 HTTP/响应映射仍由 `deepseek-client.test.ts` 覆盖。

### 重启恢复

`InterruptedGenerationRecoveryService` 只处理用户明确打开的当前会话，不在启动时扫描 Vault。它：

- 不接管当前插件进程 mutex 正持有的请求；
- 只把上一进程的 `generating` 改为 `failed + unknown`；
- 保留 request ID、attempt count、局部回答、用户补充、未知 frontmatter 和受控区外正文；
- 对只读旧格式只报告跳过，不改写；
- 恢复后允许沿用既有重试用例重新请求；
- 与 request ID 门禁共同阻止迟到响应覆盖新状态。

### 并发

同一个 `SessionMutex` 由问答、重试、整理、Canvas 和恢复共享。确定性门闩测试证明问答尚未完成时：

- 整理返回 `session_busy`，不调用模型；
- Canvas 返回 `session_busy`，不创建输出；
- 当前问题完成后只存在一个新节点；
- mutex 必定释放。

## P5-02～03：安全、隐私与运行时边界

详细证据：

- `docs/quality/p5-security-review.md`
- `docs/quality/p5-mobile-compatibility-audit.md`

自动门禁：

- `scripts/verify-build-artifacts.mjs` 检查源代码与 bundle 的导入和高风险 token；
- `scripts/audit-security.mjs` 扫描源码、测试、fixture、文档、构建和 ZIP 的 credential pattern；
- 对已安装 `data.json` 只校验字段白名单与 SecretStorage 引用格式，疑似值永不输出；
- 审计脚本不访问 SecretStorage。

官方依据于验收日重新核对：

- [Obsidian SecretStorage](https://docs.obsidian.md/plugins/guides/secret-storage)
- [Obsidian 插件自检清单](https://docs.obsidian.md/oo/plugin)
- [Obsidian 插件发布要求](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin)
- [DeepSeek Chat Completion](https://api-docs.deepseek.com/api/create-chat-completion)

## P5-04：README 与自助恢复

README 可以独立回答：

1. 如何从内部 ZIP 或 GitHub Release 的三件安装产物安装；
2. 如何只保存 SecretStorage 引用而不是 Key；
3. 每类用户操作向 DeepSeek 发送和明确不发送什么；
4. Markdown、Session、输出、Canvas 和匿名导出的本地位置；
5. 401、402、429、断网、超时、空响应、重启中断和损坏边界如何恢复；
6. 如何禁用/卸载而不删除学习数据或 Secret。

## P5-06：发布准备

发布链路包含：

- `scripts/package-release.mjs`：创建确定性 stored ZIP；
- `scripts/verify-release-package.mjs`：重新解析 ZIP，断言条目白名单、路径安全、逐字节一致和 SHA-256 记录；
- `scripts/verify-release-tag.mjs`：拒绝 `v` 前缀、非三段版本和与 manifest 不一致的标签；
- `.github/workflows/release.yml`：标签触发、`npm ci`、标签校验、全量门禁、内部包验证、GitHub prerelease 三件附件；
- `.github/workflows/ci.yml`：Node 24 下执行 `npm run check`。

## P5-07：用户主动匿名导出

导出 Schema 只允许：

```text
schemaVersion
sessionCount
averageNodeCount
organizeCount
canvasCount
sessionsWithAtLeastThreeBranches
failedNodeCount
skippedCorruptSessionCount
```

所有字段都是非负数值。导出不含问题、回答、来源、用户补充、路径、文件名、UUID、Secret 名、安装 ID、设备信息或导出时间字段。时间只出现在本地输出文件名中；命令完成后打开本地 JSON 并明确提示“不会自动上传”。

## 自动验证

最终门禁：

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | 通过；0 error / 0 warning |
| `npm run typecheck` | 通过 |
| `npm test` | 30 个测试文件、150 项测试通过 |
| `npm run build:bundle` | 通过；三件产物与运行时边界校验通过 |
| `npm run audit:security` | 发布 ZIP 生成后再次通过；源码、fixture、日志、构建和发布产物未发现 credential pattern |
| `node scripts/audit-security.mjs --data <installed-data.json>` | 通过；未输出任何设置值 |
| `npm run check` | 通过；lint、typecheck、150 项测试、构建校验和安全审计全绿 |
| `npm run release:package` | 通过；重新执行全量门禁并生成、校验三件 Alpha ZIP |
| `node scripts/verify-release-tag.mjs 0.1.0` | 通过；标签与 manifest 完全一致 |
| `npm audit --audit-level=high` | 通过；0 vulnerabilities |

P4 基线为 24 个测试文件、121 项测试。P5 新增 6 个测试文件和 29 项测试，最终为 30 个测试文件、150 项测试。

最终构建与发布产物：

| 产物 | SHA-256 |
| --- | --- |
| `main.js` | `694B0F770EE4928519D37E24D7BDF76E7A1055DA6E95132FCDFAA29B127DD7E7` |
| `manifest.json` | `C2510BF2ADA2ABB7EDAF5E2A0F1D43D0E0CD38EC660B0C453A4E87D2B06228BC` |
| `styles.css` | `095BF0AD1BB1A106268142FD2F6368CA200D2575156701B1175D4E08F9DA1A17` |
| `release/0.1.0/learn-branch-0.1.0.zip` | `77E95CCD142760504A73061B717108117B4E54E470DFF82087B1ED64CCFB9CD7` |

ZIP 只包含根目录下的 `main.js`、`manifest.json` 和 `styles.css`，与工作区三件产物逐字节一致。`manifest.json` 为 `0.1.0`、`minAppVersion: 1.11.4`、`isDesktopOnly: true`。

## 隔离 Vault 实机烟测

测试范围严格限制为：

`D:\projects\graphlearning\.p5-alpha-vault-20260724`

2026-07-24 使用 Obsidian 1.12.7 从内部 Alpha ZIP 完成冷安装与跨重启烟测：

1. 冷启动后 LearnBranch 的 7 个命令全部可用。
2. 50 节点双语会话可打开；Navigator 精确加载 50 个节点。
3. 打开会话时自动恢复 1 个上一进程遗留的 `generating` 节点。node 50 变为 `failed/unknown`，且 `请求中断前已存在的局部回答 Partial answer before interruption` 与 `用户补充 must survive restart recovery` 都保留。
4. `learning-map-20260724-122340.canvas` 可直接打开；磁盘复核为 50 个节点、49 条边、50 个 file node，所有路径都是 Vault-relative。
5. `learnbranch-anonymous-statistics-20260724-122356.json` 由用户命令生成；只含 8 个允许字段且全部为数值，没有额外字段或自动上传。
6. `P5 Missing Key Restart Test` 会话的问题在 API 失败前先落盘，随后节点为 `failed/missing_api_key` 并可重试。关闭并重开 Obsidian 后问题与失败状态仍可恢复。
7. 损坏受控边界触发可理解错误，原文件 SHA-256 前后均为 `9952828AC10CCCE465D07ADE72416EBD5EBACF176A6E1599468EC7AC5F39D670`，没有部分覆盖。
8. 整个烟测没有打开 SecretStorage 选择器，没有读取、显示、记录或轮换 Key。

烟测完成后已关闭全部 Obsidian 进程，复核规范化绝对路径后删除整个隔离 Vault；`Test-Path = False`。没有向 `D:\Git同步文件\Act-Track` 写入测试笔记。

## 安装目录备份与同步

Obsidian 进程数为 0 后，先创建新的同步前备份：

`D:\Git同步文件\Act-Track\.obsidian\plugins\learn-branch\backup-before-p5-20260724-202957`

备份只含同步前的三件产物：

| 产物 | SHA-256 |
| --- | --- |
| `main.js` | `6BDF7662170FAADE069EF374777BFAD8E5BE5308ED09DC9BAFAA36B4CE59381A` |
| `manifest.json` | `C2510BF2ADA2ABB7EDAF5E2A0F1D43D0E0CD38EC660B0C453A4E87D2B06228BC` |
| `styles.css` | `095BF0AD1BB1A106268142FD2F6368CA200D2575156701B1175D4E08F9DA1A17` |

P4 备份保持原位且哈希未变：

`D:\Git同步文件\Act-Track\.obsidian\plugins\learn-branch\backup-before-p4-20260724-150446`

最终只同步 `main.js`、`manifest.json`、`styles.css`。同步后安装目录三件产物与工作区 SHA-256 逐项一致。安装目录 `data.json` 的同步前后 SHA-256 均为 `7AA3DCBC631ABD5D90B841209FA9E58B956B3AFA15D683BE563A3D0B4DA849DB`，证明同步未改写普通设置；后置安全审计只校验其字段结构和 SecretStorage 引用格式，没有输出任何值。整个过程未访问 SecretStorage。

## P5 退出门

- [x] CI 等价本地门禁全部通过；
- [x] 人工矩阵全部通过；
- [x] 无已知数据丢失；
- [x] 无 Secret 泄漏；
- [x] 无跨分支上下文污染；
- [x] 内部 Alpha 包可冷安装；
- [x] README、矩阵和 Alpha 反馈材料就绪；
- [x] 工作区在 `D:\` Git 根下仍显示为未跟踪目录，暂存区为空；未暂存、提交、创建分支或推送。
