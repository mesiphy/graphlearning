# LearnBranch 桌面应用

LearnBranch 当前主线是 Tauri 2 + React 19 + Rust 桌面应用。它从根问题开始扩展分支问答树，让用户审核并修改 AI 初版回答，再把确认内容保存为 Obsidian 可直接阅读的 Markdown。

当前版本为 `0.1.0` 开发版。Windows 当前用户 NSIS 安装技术链已跑通，近期目标是在 GitHub Releases 提供明确标注为未签名的 Windows 11 x64 Alpha；生产代码签名不再阻塞首轮用户验证。

## 当前能力

已实现：

- 创建会话、根问题和五类分支问题；
- 分支只继承根到父节点的祖先上下文；
- DeepSeek Chat 和 Reasoner 模型选择；
- AI 回答进入应用数据目录草稿，人工确认后才写入 Vault；
- Markdown 编辑与实时预览，已保存节点可继续修改；
- 分支使用简短节点标题和独立问题描述，只有问题描述提交给 AI；
- 节点笔记可选人类可读文件名，并可把当前整支导出为单一 Obsidian 笔记；
- 外部文件修改和迟到 AI 响应的冲突保护；
- 非根分支及后代恢复式删除；
- 默认水彩纸主题与可切换的深色主题，选择会持久化；
- 中央节点详情主工作区和右侧紧凑知识图谱；
- 图谱缩放、平移、重排、折叠和详情聚焦模式；
- Vault 实时监听、文件锁、版本检查；
- 学习顺序、核心洞察和未解决问题整理输出；
- 标准 JSON Canvas 1.0 确定性、版本化导出；
- 旧插件会话只读扫描、预览、强制备份和单向导入；
- Token 使用信息显示。

M1 Windows 原生窗口真实 Key 闭环、M2 数据交付和 M3 Windows 分发技术链均已通过，证据见 [M1 原生闭环验收记录](../docs/m1-native-acceptance-2026-08-18.md)、[M2 数据与 Obsidian 验收记录](../docs/m2-data-obsidian-acceptance-2026-08-18.md) 和 [M3 Windows 分发验收记录](../docs/m3-windows-distribution-acceptance-2026-08-19.md)。仍需完成：

- 选择并加入开源许可证；
- 生成首个 Windows GitHub Pre-release 并复验下载产物；
- 开展仅限 Windows 11 x64 的 Tauri Alpha。

生产签名、自动更新、macOS/Linux 和 Windows ARM64 分发根据 Alpha 结果后置。

以 [当前开发状态](../docs/project-status.md) 为完成度事实来源。

## 启动

### 环境

- Node.js 24、npm 11；
- 稳定版 Rust；
- 当前操作系统要求的 Tauri 2 原生依赖；
- Windows 开发环境需要 WebView2 和 C++ Build Tools。

### 安装和运行

```powershell
cd D:\projects\graphlearning\learn-branch
npm install
npm run tauri dev
```

必须通过 `npm run tauri dev` 打开桌面窗口。不要只运行 `npm run dev` 后在浏览器访问 Vite；浏览器没有 Tauri IPC，文件选择、Vault 和凭据库功能无法工作。

### Windows 安装包

默认生成无需管理员权限的当前用户 NSIS 安装包：

```powershell
npm run windows:bundle
npm run windows:verify
```

产物位于 `src-tauri/target/release/bundle/nsis/`。项目允许把未签名构建作为 GitHub Windows Alpha Pre-release，但 Release 必须明确提示未知发布者/SmartScreen 风险，并同时提供 SHA-256。生产签名构建仍可设置 `WINDOWS_CERTIFICATE_THUMBPRINT`、时间戳环境变量并执行 `npm run windows:bundle -- -RequireSignature`，但它不是首轮 Alpha 的门槛。

发布约定、标签和校验方式见 [Windows Alpha 发布](../docs/windows-alpha-release.md)。

若 5173 端口被占用：

```powershell
$processIds = Get-NetTCPConnection -LocalPort 5173 -State Listen |
  Select-Object -ExpandProperty OwningProcess -Unique
Get-Process -Id $processIds
Stop-Process -Id $processIds
npm run tauri dev
```

只有确认占用者是遗留 Node/Vite 进程后才能执行 `Stop-Process`。更多说明见 [快速开始](../docs/getting-started.md)。

## 首次使用

1. 在欢迎页选择一个专供 Tauri 使用的测试目录或 Obsidian Vault。
2. 在设置中选择“水彩纸”或“深色”外观，并保存 DeepSeek API Key。
3. 创建会话并输入根问题。
4. AI 生成后，在中央详情区审核草稿。
5. 修改 Markdown、按需设置笔记文件名并确认，回答才进入节点 Markdown。
6. 选中节点创建分支、导出整支笔记，或从右侧图谱工具栏整理会话和导出 Canvas。
7. 如需迁移旧插件数据，在设置页选择旧目录，检查预览后执行“备份并导入”。

不要把旧插件会话目录直接设置为当前 Tauri Vault，也不要手工改名覆盖文件。两套磁盘布局通过设置页的单向导入衔接，详见 [当前架构](../docs/architecture.md#5-与旧插件的兼容边界)。

## 当前界面

```text
┌──────────────────────────────────────────────────────────────┐
│ LearnBranch / 当前 Vault / 设置                              │
├──────────────┬──────────────────────────────┬────────────────┤
│ 会话列表      │ 节点详情主工作区              │ 紧凑图谱导航    │
│ 搜索、过滤    │ 问题、长回答、元数据、操作     │ 缩放、布局、整理 │
└──────────────┴──────────────────────────────┴────────────────┘
```

- 详情区占据主要可用宽度，正文拥有独立滚动。
- 右侧图谱可折叠；聚焦模式会隐藏两侧区域。
- 默认窗口为 1280×800，最小窗口为 960×640。
- 680 px 以下的 CSS 布局只保留详情主区，但 Tauri 当前最小窗口不会进入该宽度。

## 数据布局

```text
<tauri-vault>/
├─ session-<sessionId>.md
├─ node-<nodeId>.md
├─ <可选的人类可读节点文件名>.md
├─ outputs/
│  ├─ summary-<sessionId>-<timestamp>.md
│  ├─ branches/<分支笔记名>.md
│  ├─ canvas/learning-map-<timestamp>[-N].canvas
│  ├─ imported/<sessionId>/<旧输出文件>
│  └─ _failed/
├─ .learnbranch-imports/<sessionId>.json
├─ .learnbranch-import-backups/<timestamp>-<id>/
└─ .learnbranch-trash/
```

AI 回答草稿保存在 Tauri 应用数据目录的 `answer-drafts/`，不在确认前写入节点 Markdown 正文。API Key 存入操作系统凭据库，普通配置只记录是否已配置。

主题偏好保存在 Tauri Store 的 `config.json`。水彩纸是新默认主题；用户明确选择深色后会持续保留该选择。

## 代码结构

```text
learn-branch/
├─ public/textures/   内置水彩纸 WebP 纹理
├─ src/
│  ├─ components/       React 组件、图谱、编辑和删除对话框
│  ├─ hooks/            Vault 同步 Hook
│  ├─ layouts/          主布局
│  ├─ pages/            页面
│  ├─ routes/           路由
│  ├─ services/         Tauri IPC 封装
│  ├─ stores/           Zustand 状态
│  ├─ test/             前端测试
│  ├─ theme/            主题类型与应用级 Provider
│  └─ types/            Zod Schema 和类型
└─ src-tauri/
   └─ src/
      ├─ commands/      Tauri Commands
      ├─ config/        普通配置和凭据库
      ├─ markdown/      Markdown/YAML
      ├─ models/        Rust 数据模型
      ├─ services/      AI、草稿、整理、Canvas、旧数据导入
      └─ vault/         Vault、锁、监听和冲突
```

更完整的数据流和安全边界见 [当前架构](../docs/architecture.md)。

## 测试与质量门禁

从本目录执行：

```powershell
npm run check
```

该命令覆盖：

- ESLint 和 Prettier 检查；
- TypeScript 类型检查；
- 前端 Vitest；
- Rust rustfmt、Clippy 和测试；
- `tauri build --no-bundle`。

2026-08-18 验证快照：

- 前端 13 个测试文件、53 项测试通过；
- Rust 合计 120 项通过；
- 1 项依赖平台文件事件时序的 watcher 测试按设计忽略。

分项命令：

```powershell
npm run test:run
npm run type-check
npm run lint
npm run format:check
npm run rust:test
npm run rust:clippy
npm run desktop:build
```

人工测试范围见 [测试与人工验收](../docs/testing.md)。

## 技术栈

- React 19、React Router 7、TypeScript 5.8、Vite 7；
- Zustand 5、Zod 4、Cytoscape.js 3；
- Tauri 2、Rust、serde、reqwest、notify；
- Vitest、Testing Library、rustfmt、Clippy。

具体版本以 [package.json](package.json) 和 [Cargo.toml](src-tauri/Cargo.toml) 为准。

## 文档

- [快速开始](../docs/getting-started.md)
- [当前开发状态](../docs/project-status.md)
- [当前架构](../docs/architecture.md)
- [开发路线图](../docs/roadmap.md)
- [测试与人工验收](../docs/testing.md)
- [架构决策](../docs/decisions/README.md)

## 许可证

当前代码许可证为 `UNLICENSED`。仓库公开可读不等同于开源授权；首次对外宣称“开源”前必须选择并加入明确的开源许可证。
