# LearnBranch

LearnBranch 是一个用 AI 分支问答构建学习知识树的桌面应用。当前主线位于 [learn-branch/](learn-branch/)，采用 Tauri 2、React 19 和 Rust，并把确认后的问答保存为 Obsidian 可直接阅读的 Markdown。

当前版本仍是开发版。项目现在以“公开源码 + GitHub Releases 提供 Windows Alpha 安装包”为近期发布目标；Windows 当前用户安装技术链已跑通，首轮安装包允许暂不使用生产证书签名，但必须明确标注未签名并同时提供 SHA-256 校验值。

## 当前状态

- 已实现：会话和根问题、分支问题、祖先上下文、AI 回答草稿审核、节点编辑、分支恢复式删除、中央详情工作区、右侧图谱导航、Markdown/Vault 同步、会话整理、JSON Canvas 导出和旧插件单向导入。
- 已验收：Windows 原生窗口真实 DeepSeek 闭环；Canvas 与旧数据导入；Windows NSIS 安装、升级、降级阻断、卸载、重装和强制终止恢复。
- 当前发布范围：Windows 11 x64、当前用户 NSIS、GitHub Pre-release；生产签名、自动更新、macOS/Linux 和 Windows ARM64 后置。
- 尚未完成：选择并加入开源许可证、创建首个 Windows GitHub Release、开展 Tauri Windows Alpha。
- 根目录中的 Obsidian 插件代码已转为旧版维护轨道，只接受严重缺陷和数据安全修复。

详细进度见 [当前开发状态](docs/project-status.md)，后续顺序见 [路线图](docs/roadmap.md)。

## 启动桌面应用

要求 Node.js 24、npm 11 和稳定版 Rust。Windows 还需要 Tauri 2 所需的 WebView2 与 C++ 构建环境。

```powershell
cd D:\projects\graphlearning\learn-branch
npm install
npm run tauri dev
```

必须使用 `npm run tauri dev`。单独运行 `npm run dev` 只会启动 Vite 页面，浏览器中无法使用 Tauri 的文件系统、凭据库和系统对话框 API。

如果提示 `Port 5173 is already in use`，先查出并结束占用进程：

```powershell
Get-NetTCPConnection -LocalPort 5173 -State Listen |
  Select-Object -ExpandProperty OwningProcess -Unique

Get-Process -Id <上一步输出的进程号>
Stop-Process -Id <确认后的进程号>

npm run tauri dev
```

`npm install` 不会释放端口。结束进程前应先用 `Get-Process` 确认它确实是遗留的 Vite 或 Node 开发进程。

完整安装和首次使用说明见 [快速开始](docs/getting-started.md)。

## 文档入口

- [文档索引](docs/README.md)
- [快速开始](docs/getting-started.md)
- [当前开发状态](docs/project-status.md)
- [当前架构](docs/architecture.md)
- [开发路线图](docs/roadmap.md)
- [测试与人工验收](docs/testing.md)
- [Windows Alpha 发布](docs/windows-alpha-release.md)
- [架构决策](docs/decisions/README.md)
- [历史文档归档](docs/archive/README.md)

## 开发与验证

```powershell
# Tauri 主线
npm run check:desktop

# 旧版 Obsidian 插件
npm run check

# 整个仓库
npm run check:all
```

根目录插件仍保留构建和测试，目的是防止关键修复破坏既有数据，并不表示两条产品轨道仍具有相同优先级。

## 数据兼容性

不要把旧插件创建的会话目录直接作为 Tauri 数据目录。旧插件使用每会话独立的 `session.md`、`nodes/` 和 `outputs/`；当前 Tauri 在所选目录平铺 `session-*.md` 与节点 Markdown（默认 `node-*.md`，也支持可读文件名），并共享一个 `outputs/`。

设置页现在提供受支持的单向导入：先只读扫描并预览，再备份到当前 Tauri Vault 后写入平铺格式。相同源重复导入会被识别并跳过；未知 Schema、重复 ID、损坏树或目标冲突会阻断写入。该工具不是双向同步，两套应用仍应使用不同目录，且不要手工覆盖原文件。

## 许可证

当前代码仍为 `UNLICENSED`。公开 GitHub 仓库不自动等于开源软件；首次对外宣称“开源”前必须选择并加入明确的开源许可证。
