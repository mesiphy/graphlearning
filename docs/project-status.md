# LearnBranch 当前开发状态

> 更新日期：2026-08-23
> 状态口径：以当前代码、可重复自动门禁和已保存的人工证据为准。

## 结论

`learn-branch/` Tauri 桌面端是当前主要开发和产品体验轨道。根目录 Obsidian 插件保留为旧版维护轨道，只处理严重缺陷、数据安全和必要兼容性问题。

“Tauri 是主线”不表示已经完成用户验证。M1 真实 API 原生闭环、M2 数据/Obsidian 交付和 M3 Windows 当前用户安装技术链已经通过。近期目标已调整为公开源码，并通过 GitHub Releases 提供明确标注为未签名的 Windows Alpha 安装包；生产代码签名、自动更新和跨平台分发不再阻塞首轮 Alpha。

代码当前仍为 `UNLICENSED`。在仓库中公开源码不等同于获得开源许可证；首次对外宣称“开源”前必须由项目所有者选择并加入许可证。

## 自动验证基线

| 范围 | 2026-08-18 本地结果 |
| --- | --- |
| 根目录旧插件 | 31 个 Vitest 文件，154 项通过 |
| Tauri 前端 | 13 个 Vitest 文件，54 项通过 |
| Tauri Rust | 合计 122 项通过；1 项平台文件监听测试按设计忽略 |
| 桌面统一门禁 | ESLint、Prettier、TypeScript、Vitest、rustfmt、Clippy、Rust tests、无安装包原生构建 |
| Windows 分发 | 0.1.0 → 0.1.1 NSIS 安装/升级、降级阻断、卸载/重装、冷启动和强制终止恢复通过；签名为临时 QA 证书 |

测试数是时间点快照，后续以 [测试文档](testing.md) 中命令的实际输出为准。

## 已实现

### 会话和问答

- 选择并记住 Tauri 专用 Vault。
- 创建会话、根问题和分支问题。
- 分支上下文只继承祖先链，不读取兄弟分支。
- 请求带 `requestId`，同一会话操作串行化并限制最多 50 个节点。
- 失败问题保留在磁盘，可复用原节点重试。
- 最终写入前重新检查请求 ID 和文件版本，迟到响应不能覆盖新请求。

### AI 草稿、编辑和删除

- AI 初版回答保存在 Tauri 应用数据目录，不直接成为 Obsidian 节点正文。
- 用户可以在 Markdown/实时预览编辑器中修改草稿，确认后才写入 `node-*.md`。
- 已确认节点仍可修改 Markdown 回答和笔记文件名；节点问题标题保持不变。
- 分支创建已拆分为简短节点标题和提交给模型的完整问题描述。
- 节点保存支持可选的人类可读 Markdown 文件名；旧 `node-<id>.md` 无需迁移。
- 当前节点及全部后代可导出为 `outputs/branches/` 下的一份派生笔记。
- 保存时核对更新时间、问题、回答和文件版本；外部编辑冲突会停止覆盖。
- 非根分支可以连同后代删除，文件移动到 Vault 的 `.learnbranch-trash`。
- Rust 后端拒绝从分支面板删除根节点。

### 界面和图谱

- 新安装及未明确选择主题的旧配置默认使用水彩纸主题；设置中可切换并持久化深色主题。
- 水彩纸主题使用内置 WebP 纸纹理、左右低透明度冷暖晕染和高不透明度中央阅读纸面。
- 左侧会话列表支持搜索、选择和节点计数。
- 节点详情是中央主工作区，适合长回答、代码块和表格阅读。
- 右侧是紧凑 Cytoscape 图谱，支持选择、缩放、平移、重新布局和整理入口。
- 图谱可折叠成 48 px 导航栏；聚焦模式可只显示节点详情。
- 编辑器在宽屏使用 Markdown/预览双栏，在较窄窗口上下排列。
- 布局包含 1280×800 默认窗口和 960×640 最小窗口规则。
- 图谱、图例、焦点、危险操作和状态色均通过主题语义调色板更新，切换主题不重建图谱布局。

### Vault、整理与安全

- Markdown/YAML 解析和写入、实时文件监听、版本检测、文件锁和冲突提示。
- 会话整理生成学习顺序、核心洞察、未解决问题和带来源的版本化 Markdown。
- 无效整理输出不会写成正式总结，可进入 `outputs/_failed/` 供本地排查。
- 标准 JSON Canvas 1.0 导出使用确定性布局、Vault 相对 file node、父子有向边和可选总结节点；输出版本化保存到 `outputs/canvas/`。
- 旧插件导入支持只读扫描和预览、写前备份、批次回滚、导入 marker 与幂等重扫；未知 Schema、重复 ID、损坏树和目标冲突会阻断写入。
- 普通配置存入 Tauri Store；DeepSeek Key 存入操作系统凭据库。
- 配置 IPC 只返回 `apiKeyConfigured`，不回传 Key。
- Tauri CSP、产品标识、窗口尺寸和最小尺寸已配置。

## M1 原生闭环验收

2026-08-18 已在 Windows 原生 Tauri 窗口完成真实测试 Key 闭环：

- 根问题、一级分支和二级分支经过“AI 草稿 → 人工修改 → 确认入库”；
- 外部编辑冲突、生成失败原节点重试和迟到响应保护通过；
- 带后代分支进入 `.learnbranch-trash`，关闭应用后复制恢复并重新扫描通过；
- 真实会话整理输出的 3 个唯一来源目标全部存在；
- 验收中发现并修复中文整理 UTF-8 截断 panic 和重试 `requestId` 自冲突。

脱敏结果见 [M1 原生闭环验收记录](m1-native-acceptance-2026-08-18.md)。

## M2 数据与 Obsidian 验收

2026-08-18 已在 Windows 原生 Tauri 窗口和隔离 Obsidian 1.9.10 环境完成：

- 同一会话连续导出生成独立 Canvas 快照，不覆盖旧文件，Session 指向最新路径；
- 旧插件 fixture 经预览、显式确认和强制备份后导入当前平铺目录；
- 源文件与备份逐路径 SHA-256 一致，重复导入显示已导入且不重复写入；
- 导入后的节点、用户补充和旧总结均可加载，并可再次生成 Canvas；
- 生成的 Canvas 在 Obsidian 中显示实际 Markdown file node 和有向关系，无解析错误；
- 960×640 最小窗口中主界面和导入设置无整体横向溢出。

脱敏结果见 [M2 数据与 Obsidian 验收记录](m2-data-obsidian-acceptance-2026-08-18.md)。

## M3 Windows 分发验收

2026-08-19 已从 Windows NSIS 安装产物完成：

- 当前用户干净安装、已安装 exe 冷启动和静默卸载；
- 0.1.0 → 0.1.1 静默升级，以及 0.1.1 上阻止 0.1.0 降级；
- 升级、卸载和重装后配置、凭据配置状态与外部 Vault 保留；
- 强制结束进程后，合成待审核草稿和全部隔离 Vault 文件指纹保持不变；
- 构建、SHA-256 与 Authenticode 检查脚本可重复执行。

本次只用临时自签名 QA 证书验证签名技术链，不等同于 Windows 信任的生产签名。脱敏结果见 [M3 Windows 分发验收记录](m3-windows-distribution-acceptance-2026-08-19.md)。

## 尚未实现

- 选择并加入明确的开源许可证。
- 从 `desktop-v*` 标签自动生成 GitHub Windows Pre-release，并对下载回来的产物完成复验。
- 面向 Windows 11 x64 的 5～8 人、两周 Tauri Alpha。
- 生产受信任签名、自动更新和失败回滚；这些是公开 Beta/稳定版候选项，不阻塞首轮 Alpha。
- macOS、Linux 和 Windows ARM64 原生分发验收；这些平台不在首轮 Alpha 支持范围内。
- 可选 Obsidian Bridge/URL Protocol。

## 数据兼容性

旧插件与 Tauri 的目录布局不同：

- 旧插件：每会话目录下的 `session.md`、`nodes/`、`outputs/` 和 `canvases/`。
- Tauri：所选目录平铺 `session-*.md`、`node-*.md`，并共享 `outputs/`。

当前提供从旧插件目录到 Tauri Vault 的受支持单向导入，但不提供直接复用或双向同步。不要让两套应用同时写入同一会话，也不要手工改名冒充迁移。具体决策见 [ADR-0005](decisions/ADR-0005-tauri-primary.md)。

## 下一步

1. 选择开源许可证，并将许可证文件与包元数据统一。
2. 用 `desktop-v0.1.0` 标签验证 Windows GitHub Pre-release 工作流，发布 NSIS、构建 manifest 和 `SHA256SUMS.txt`。
3. 从 GitHub 下载发布产物，核对 SHA-256，并重新执行安装、升级、卸载和数据保留回归。
4. 启动仅限 Windows 11 x64 的 Tauri Alpha。
5. 根据 Alpha 结果再决定生产签名、自动更新和其他平台的投入顺序。

完整里程碑见 [Tauri 主线路线图](roadmap.md)。

## 可重复验证

```powershell
# Tauri 主线
npm run check:desktop

# 旧版 Obsidian 插件
npm run check

# 整个仓库
npm run check:all
```
