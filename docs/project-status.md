# LearnBranch 当前开发状态

> 更新日期：2026-08-16  
> 状态口径：以当前仓库代码和可重复质量门禁为准；历史完成报告仅作证据索引。

## 结论

仓库包含两条隔离轨道，不能再用单一“P0～P4 100%”概括：

| 轨道 | 当前定位 | 已实现 | 尚未完成 |
| --- | --- | --- | --- |
| 根目录 Obsidian 插件 | `0.1.0` 内部 Alpha 发布基线 | P0～P5 工程实现、154 项自动测试、构建/安全审计、可验证 Alpha 包 | A0 真实用户两周使用、结果评估、社区发布决策 |
| `learn-branch/` Tauri 桌面端 | 隔离的桌面实验轨道 | React 图谱 UI、Rust Markdown/Vault、DeepSeek 问答、整理输出、文件监听、安全密钥、IPC 闭环、并发/幂等/冲突保护 | 真实 API 与原生窗口人工闭环、安装包签名分发、与 Obsidian 发布线的数据迁移决策 |

路线边界由 [ADR-0004](decisions/ADR-0004-repository-tracks.md) 冻结。

## 第一优先级：仓库治理与质量入口

状态：已实现。

- 当前目录已初始化为独立 Git 根目录，默认分支为 `main`；不再误用父目录仓库。
- 根 ESLint 明确排除桌面子项目，避免两套工具链互相扫描。
- 根命令区分 `check`、`check:desktop`、`check:all`。
- GitHub Actions 拆分 `obsidian-plugin` 和 Windows/macOS/Linux 的 `tauri-desktop` 作业。
- 两条架构路线、发布基线和文档优先级已经通过 ADR 固定。

## 第二优先级：桌面端阻塞项

状态：代码实现与隔离渲染闭环通过，等待真实原生 API 人工闭环。

### 已完成

- 质量门禁：ESLint、Prettier、TypeScript、Vitest、rustfmt、Clippy `-D warnings`、Rust tests 和 `tauri build --no-bundle` 纳入统一 `npm run check`。
- 安全配置：普通配置保存在 Tauri Store；DeepSeek Key 改存操作系统凭据库。IPC 只返回 `apiKeyConfigured`，不回传 Key。
- Vault 契约：欢迎页、设置页、会话页统一使用 `get_config` / `set_vault_path`，设置路径会同步 Rust `VaultManager`。
- 会话创建：单一 `create_learning_session` 命令先写 Session 和根节点草稿，再请求模型；模型失败仍保留可重试记录。
- 节点加载：前端调用实际存在的 `load_nodes`，把 Rust `HashMap` 转为数组并用 Zod 校验。
- 分支生成：请求携带 `requestId`，后端按会话互斥、抑制重复请求并限制单会话 50 个节点。
- 分支交互回归：生成锁改为不可变 `Set` 替换，避免 Vite 预构建下的 Immer Map/Set 运行时异常；弹窗改用项目统一 Dialog CSS，提交失败会直接显示错误。
- 分支渲染验收：隔离 IPC 场景已验证“选中根节点 → 打开弹窗 → `create_branch` → `load_nodes` → 图谱出现子节点 → 会话计数刷新”，控制台无错误，960×640 最小窗口无页面溢出。
- 失败恢复：重试复用原节点并生成新 `requestId`；最终写入前再次校验请求 ID，迟到响应不能覆盖新请求。
- 外部修改：文件版本使用亚秒精度；最终写入前验证版本，冲突时停止覆盖并提示用户重新加载。
- 实时同步：前端订阅 `file-changed`，200ms 合并刷新 Session/Node，并在页面离开时停止监听。
- 整理闭环：工具栏已接入整理弹窗；后端从凭据库取 Key，写出版本化总结，并在保留 Session 正文的前提下更新 `summaryPath`、状态和时间。
- Tauri 配置：移除开发机绝对路径资产白名单和空 CSP，设置正式产品标识、窗口尺寸与最小尺寸。

### 尚未完成

- 尚未在修复后的分支创建流程中使用真实 DeepSeek Key 执行收费请求；当前证据覆盖真实前端渲染、隔离 IPC、持久化契约和失败路径，不覆盖本次真实计费响应。
- 尚未完成 Windows/macOS/Linux 三平台安装包签名、升级和冷启动验证；当前门禁构建的是不打包的原生可执行文件。
- 桌面轨道与 Obsidian 发布基线的数据目录不同；是否迁移、双向兼容或仅保留实验，需要新的 ADR。

## 下一步

1. 在 Windows 原生窗口完成一次真实 API 人工闭环：选择测试 Vault、确认测试 Key、创建根问题、创建分支、触发外部编辑同步、整理会话。
2. 为人工闭环保存脱敏证据，禁止记录 Key、用户笔记正文和完整 API 响应。
3. 启动根目录 A0：5～8 名目标用户自由使用 14 天，按 `docs/quality/a0-protocol.md` 汇总结果。
4. 人工闭环和 A0 结果出来后，再决定继续插件发布、推进桌面安装包，还是发起架构迁移 ADR。

## 可重复验证

```powershell
# 根目录发布基线
npm run check

# 桌面实验轨道
npm run check:desktop

# 整个仓库
npm run check:all
```
