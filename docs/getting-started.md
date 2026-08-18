# LearnBranch 快速开始

本文面向当前 Tauri 桌面主线。应用仍处于开发阶段，需要从源码启动。

## 1. 环境要求

- Windows 10/11；当前原生人工验收以 Windows 为主。
- Node.js 24 和 npm 11；仓库根目录的 `.nvmrc` 固定为 Node 24。
- 稳定版 Rust 工具链。
- Tauri 2 在当前操作系统要求的原生编译依赖。Windows 需要 WebView2 和 Microsoft C++ Build Tools。
- 一个单独用于 Tauri 的空目录或测试 Obsidian Vault。
- DeepSeek API Key。

macOS 和 Linux 当前有 CI 编译门禁，但尚未完成安装包、签名和完整原生交互验收。

## 2. 安装依赖

在 PowerShell 中执行：

```powershell
cd D:\projects\graphlearning\learn-branch
npm install
```

如果是干净检出且需要完全按锁文件安装，可以使用 `npm ci`。

## 3. 启动

```powershell
npm run tauri dev
```

该命令先启动 Vite，再编译 Rust 并打开 LearnBranch 原生窗口。首次编译通常明显慢于后续增量编译；应以终端是否仍在编译为准，不依赖固定耗时判断。

不要把下面的命令作为应用启动方式：

```powershell
npm run dev
```

它只启动前端页面。浏览器没有 Tauri IPC 环境，选择目录、读取 Vault 和凭据库操作会失败。

## 4. 处理 5173 端口占用

若终端显示 `Port 5173 is already in use`，通常是上一次 Vite 或 Tauri 开发进程仍在运行。

```powershell
$processIds = Get-NetTCPConnection -LocalPort 5173 -State Listen |
  Select-Object -ExpandProperty OwningProcess -Unique

Get-Process -Id $processIds
```

确认进程属于遗留的 Node/Vite 开发服务后再结束：

```powershell
Stop-Process -Id $processIds
npm run tauri dev
```

如果显示的进程不是当前项目，请不要结束它；应先关闭对应应用或调整其配置。重新执行 `npm install` 不会解决端口占用。

## 5. 首次配置

1. 在欢迎页选择一个专供 Tauri 使用的文件夹。
2. 打开右上角设置，选择“水彩纸”或“深色”外观，并保存 DeepSeek API Key。
3. 返回会话列表并创建会话，填写标题和根问题。
4. 等待 AI 生成回答草稿。

普通配置保存在 Tauri Store；API Key 存入操作系统凭据库，配置 IPC 只返回“是否已配置”，不会回传 Key。

水彩纸是新默认主题。主题在设置中即时切换并持久化；用户明确选择深色后，后续启动仍会使用深色。

旧 Obsidian 插件的数据布局与当前 Tauri 不兼容。不要直接选择旧插件会话目录，也不要让两套应用同时写入同一批会话文件。

## 6. 核心使用流程

### 创建和确认回答

1. 创建根问题，或选中节点后填写简短“问题”和完整“问题描述”创建分支；只有问题描述会发送给 AI。
2. AI 回答先保存在应用数据目录中的草稿文件，不直接写进所选 Obsidian 目录。
3. 在中央节点详情区打开编辑器，修改 Markdown、检查实时预览，并可填写便于识别的笔记文件名。
4. 确认保存后，回答才写入对应节点 Markdown。

### 导出整个分支

选中分支起点后点击“导出整支”，可指定文件名或使用自动名称。应用会把当前节点及全部后代合并保存到 `outputs/branches/`；这份派生笔记不会删除或替换图谱节点文件。

### 编辑已保存节点

已保存节点可以继续修改问题和回答。编辑器打开后若文件被外部工具修改，保存会因版本冲突停止，需重新加载后再编辑。

### 删除分支

只有非根节点可以删除。删除会包含该节点的全部后代，并把对应 Markdown 移到：

```text
.learnbranch-trash/<时间戳>-<分支根节点 ID>/
```

这是恢复式删除，不会立即永久销毁文件。根节点不能从分支详情中删除。

### 阅读长回答与图谱导航

- 中央区域是节点详情和长回答阅读主工作区。
- 右侧是紧凑知识图谱，可缩放、平移、重新布局或折叠成窄栏。
- 聚焦模式会暂时隐藏左侧会话列表和右侧图谱。
- 小窗口会压缩或隐藏辅助栏，节点正文仍保持独立滚动。

### 整理会话

在右侧图谱工具栏打开“整理”，选择模型后生成学习顺序、核心洞察和未解决问题。通过校验的结果保存在：

```text
outputs/summary-<sessionId>-<timestamp>.md
```

生成失败时，诊断输出可能保存在 `outputs/_failed/`。这些文件可能包含学习内容，不应提交到公共仓库。

## 7. 停止应用

关闭桌面窗口后，在启动它的终端按 `Ctrl+C`，确认 Vite 和 Tauri 开发进程都已退出。这样可以避免下次启动再次占用 5173 端口。

## 8. 下一步

- 当前功能与限制：[当前开发状态](project-status.md)
- 自动检查和人工验收：[测试与人工验收](testing.md)
- 后续里程碑：[开发路线图](roadmap.md)
