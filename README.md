# LearnBranch

LearnBranch 是一个用 AI 分支问答构建学习知识树的桌面应用。当前主线位于 [learn-branch/](learn-branch/)，采用 Tauri 2、React 19 和 Rust，并把确认后的问答保存为 Obsidian 可直接阅读的 Markdown。

当前版本仍是开发版，不提供已签名安装包。使用前需要本地 Node.js、Rust 工具链和 DeepSeek API Key。

## 当前状态

- 已实现：会话和根问题、分支问题、祖先上下文、AI 回答草稿审核、节点编辑、分支恢复式删除、中央详情工作区、右侧图谱导航、Markdown/Vault 同步和会话整理。
- 待人工验收：使用真实 DeepSeek Key 在原生窗口完成完整付费请求闭环。
- 尚未完成：Canvas 导出、旧插件数据导入、安装包签名与更新、Tauri 用户 Alpha。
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

自动导入工具尚未实现。需要保留旧数据时，请让两套应用使用不同目录，且不要手工覆盖原文件。

## 许可证

当前代码许可证为 `UNLICENSED`，尚未面向公开发行。
