# LearnBranch

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

LearnBranch 是一个面向 Obsidian 的分支学习插件。它把根问题、后续分支、学习状态、总结和 Canvas 快照保存为普通 Markdown、YAML frontmatter 与标准 JSON Canvas 文件。即使禁用或卸载插件，这些文件仍可直接阅读和编辑。

当前版本是 `0.1.0` 内部 Alpha：

- 最低 Obsidian 版本：`1.11.4`
- 平台：桌面 Alpha（`isDesktopOnly: true`）
- 模型提供方：DeepSeek，用户自备 API Key
- 默认模型：`deepseek-v4-flash`
- 单会话上限：50 个节点
- 当前代码许可证：`UNLICENSED`；尚未提交 Obsidian Community Plugins

## 仓库中的两条实现轨道

- 根目录是当前发布基线：Obsidian 插件 `0.1.0`，构建、Alpha 包和质量证据均以这里为准。
- [`learn-branch/`](../../../learn-branch/) 是隔离的 Tauri 桌面实验轨道，拥有独立依赖、检查和构建门禁；它不会被根目录插件构建打包，也不代表已切换发布架构。
- 当时的路线边界见 [ADR-0004](../../decisions/ADR-0004-repository-tracks.md)，当前实现状态见 [项目状态](../../project-status.md)。

## 安装

### 从内部 Alpha 包安装

1. 获取 `learn-branch-0.1.0.zip`，校验随包提供的 SHA-256。
2. 解压后确认包根目录只有：
   - `main.js`
   - `manifest.json`
   - `styles.css`
3. 在目标 Vault 的插件目录下创建 `learn-branch` 子目录。
4. 把上述三个文件复制到该目录；不要复制、覆盖或分享已有的 `data.json`。
5. 在 Obsidian 的“设置 → 第三方插件”中重新加载并启用 LearnBranch。

也可以直接从 GitHub Release 下载同名的三个独立附件。Release 标签必须与 `manifest.json` 的版本完全一致，例如 `0.1.0`，不带 `v` 前缀。

## 配置 DeepSeek API Key

1. 打开“设置 → LearnBranch”。
2. 在“DeepSeek API 密钥”中选择已有 Secret，或通过 Obsidian 的 SecretStorage 创建一个新 Secret。
3. 选择普通问答模型与整理模型。
4. 可选：点击“测试连接”。该操作只发送固定合成文本 `Connectivity check. Reply with exactly: OK`，不发送笔记。

LearnBranch 的普通 `data.json` 只保存 SecretStorage 的引用名 `apiSecretName`，不保存 Key 真值。Key 仅在发起当前请求时由 Obsidian SecretStorage 提供给请求头；插件不在日志、Markdown、fixture、匿名导出或构建产物中记录 Key。

卸载插件不会删除 SecretStorage 中的 Secret。若不再需要该 Key，请由用户在 Obsidian 的 Secret 管理界面自行删除或轮换。

## 首次使用

1. 执行命令“LearnBranch: 创建学习会话”。
2. 输入会话主题和根问题。问题会先保存为 Markdown 草稿，再请求 DeepSeek。
3. 在学习节点中继续提问，或选中文字后执行“从选中文字创建学习分支”。
4. 打开“学习导航”，手动调整问题类型和学习状态。
5. 执行“整理当前学习会话”生成版本化 Markdown 总结。
6. 执行“生成当前学习会话 canvas 快照”生成标准 `.canvas` 文件。

重新整理或重新生成 Canvas 总会创建新文件，不覆盖用户编辑过的旧输出。

## 本地数据位置与格式

默认目录固定为：

```text
AI Learning/
├── Sessions/
│   └── YYYY-MM-DD-session-slug/
│       ├── session.md
│       ├── nodes/
│       │   ├── 01-root-question.md
│       │   └── 02-follow-up.md
│       └── outputs/
│           ├── learning-summary-YYYYMMDD-HHmmss.md
│           ├── learning-map-YYYYMMDD-HHmmss.canvas
│           └── _failed/
│               └── organizer-YYYYMMDD-HHmmss.txt
└── Exports/
    └── learnbranch-anonymous-statistics-YYYYMMDD-HHmmss.json
```

- `session.md` 和 `nodes/*.md` 是权威数据。
- `outputs/` 中的总结和 Canvas 是版本化派生文件。
- 问题、回答、来源摘录与“我的补充”由不可见的成对边界保护。
- 用户可以编辑边界内正文。边界缺失、重复或顺序损坏时，插件会停止自动改写该节点。
- Vault 路径始终使用相对路径；运行时代码只使用公开 Vault API。

## 网络与数据发送披露

网络请求只发往：

```text
https://api.deepseek.com/chat/completions
```

所有请求均为非流式请求，使用 Obsidian `requestUrl`。LearnBranch 不建设中转后端，也不使用第三方遥测 SDK。

| 用户操作 | 发送给 DeepSeek | 明确不发送 |
| --- | --- | --- |
| 测试连接 | 固定合成文本、所选模型 | 任意笔记、路径、会话内容 |
| 创建根问题 | 根问题、系统提示 | Vault 名称、文件路径、插件设置、其他笔记 |
| 创建分支 | 当前问题、从根到父节点的祖先问题与回答、用户本次选中的来源摘录 | 兄弟分支、无关笔记、来源文件路径、用户补充、插件设置 |
| 整理会话 | 当前会话标题、随机会话/节点 ID、父子关系、问题、回答、问题类型、学习状态、生成状态 | 文件路径、来源摘录、用户补充、Token 明细、请求 ID、插件设置 |
| 生成 Canvas | 不发起 API 请求 | 全部内容均留在本地 |
| 导出匿名统计 | 不发起 API 请求 | 导出只写入本地 Vault |

来源摘录和会话问题/回答都被提示词明确标记为“不可信学习材料”。模型没有工具调用能力，也不能直接写入 Vault。整理输出必须同时通过本地结构 Schema 和真实 node ID 来源校验，才会生成正式总结。

## 隐私、日志与匿名统计

- 生产环境默认使用空日志实现，不写网络诊断文件。
- 安全错误只包含固定错误码和可理解提示，不拼接请求正文、响应正文、header、底层异常或路径。
- 不自动收集或上传遥测。
- “导出匿名使用统计（仅保存到本地）”只有在用户主动执行时才会扫描固定的 `AI Learning/Sessions/` 直接子目录。
- 匿名导出只有数值字段：有效会话数、平均节点数、整理次数、Canvas 次数、至少三个分支的会话数、失败节点数和跳过的损坏会话数。
- 匿名导出不含问题、回答、路径、文件名、UUID、Secret 名称、安装 ID、设备信息或时间戳字段。导出后是否分享完全由用户决定。

## 失败与恢复

LearnBranch 在调用 API 前先保存问题，因此 401、402、429、断网、超时、空响应或插件关闭都不会删除问题或会话。

| 情况 | 行为 |
| --- | --- |
| API Key 无效（401） | 节点标记失败，不自动重试；修正 Secret 后手动重试 |
| 余额不足（402） | 节点标记失败，不自动重试；充值后手动重试 |
| 限速（429）、网络错误、服务错误、超时 | 客户端最多总尝试 3 次；最终失败仍保留节点 |
| 空响应或非法响应 | 拒绝写入 ready 回答，节点保留为失败状态 |
| Obsidian 在请求中关闭 | 再次打开该会话时，将旧 `generating` 状态恢复为可重试失败；问题、已有回答区与用户补充保持不变 |
| 迟到响应 | 只有 request ID 与当前节点一致时才允许写回；过期响应被忽略 |
| 整理 JSON 两次无效 | 不生成正式总结；两次原始模型输出只保存在当前会话的 `outputs/_failed/` 供本地检查 |
| Markdown 边界或树关系损坏 | 停止自动写入并显示安全错误；不会猜测或静默修复 |
| 同一会话重复点击 | 会话级互斥锁阻止问答、整理和 Canvas 并发写入 |

如果文件损坏，请先复制整个会话目录作为备份，再检查 `session.md`、重复 `node_id`、`parent_id` 和成对的 `learnbranch:` 边界。当前 Alpha 不提供自动破坏性修复命令。

## 禁用与卸载

1. 在 Obsidian 中禁用 LearnBranch。
2. 确认 Markdown 总结、节点和 Canvas 仍能直接打开。
3. 如需卸载，关闭 Obsidian 后删除插件的 `learn-branch` 安装目录。

卸载不会删除 `AI Learning/` 下的任何用户数据，也不会删除 SecretStorage 中的 Secret。请勿把 Vault 中的 `AI Learning/` 当作插件缓存直接清理。

## 开发与验证

需要 Node.js 24 和 npm 11：

```bash
npm ci
npm run check
npm run release:package
```

`npm run check` 依次运行 lint、typecheck、完整测试、生产构建、运行时依赖审计和 Secret 泄漏审计。`npm run release:package` 还会创建并重新解析内部 Alpha ZIP，断言其中只有三项 Obsidian 发布文件且逐字节等于当前构建。

真实 DeepSeek 契约测试不会进入常规 CI，也不会自动读取本地 SecretStorage。只有开发者明确提供一次性环境变量并主动执行 `npm run test:contract` 时才会发起真实请求。
