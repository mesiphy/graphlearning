# LearnBranch 当前架构

> 更新日期：2026-08-18
> 适用范围：`learn-branch/` Tauri 桌面主线

本文描述当前代码，而不是归档蓝图中的目标架构。

## 1. 总体结构

```text
React 19 + TypeScript + Zustand + Cytoscape.js
                    │
                    │ Tauri invoke / event
                    ▼
          Tauri 2 + Rust commands
                    │
        ┌───────────┼───────────────┐
        ▼           ▼               ▼
  Markdown Vault  DeepSeek API  操作系统凭据库
```

- React 负责路由、会话列表、节点详情、图谱、编辑和对话框。
- Zustand 保存会话、节点和 UI 选择状态。
- 前端服务层封装 Tauri Command 参数，并用 Zod 校验后端响应。
- Rust 负责配置、Vault 读写、Markdown/YAML 编解码、DeepSeek 请求、文件监听、并发锁、冲突保护、总结与 Canvas 渲染，以及旧插件数据导入。
- AI 请求由桌面后端直接发往 DeepSeek；项目没有中转服务或遥测后端。

## 2. 代码入口

```text
learn-branch/
├─ src/
│  ├─ components/       页面内组件、图谱、编辑与确认对话框
│  ├─ hooks/            Vault 文件监听
│  ├─ layouts/          三区域和聚焦模式布局
│  ├─ pages/            欢迎页、会话列表、会话详情
│  ├─ routes/           React Router
│  ├─ services/         Tauri IPC 封装
│  ├─ stores/           Zustand 状态
│  ├─ test/             Vitest 组件与契约测试
│  └─ types/            Zod Schema 与 TypeScript 类型
└─ src-tauri/
   └─ src/
      ├─ commands/      Tauri Command 边界
      ├─ config/        Tauri Store 和系统凭据库
      ├─ markdown/      Markdown/YAML 解析与写入
      ├─ models/        Rust Session、Node、LearningMap
      ├─ services/      DeepSeek、草稿、上下文、整理、Canvas、旧数据导入
      └─ vault/         路径、监听、锁和冲突检测
```

旧版 Obsidian 插件代码仍位于仓库根目录。当前不移动源码目录，以避免把文档治理与代码迁移混在一起。

## 3. IPC 边界

主要命令分为六组：

- 配置：读取普通配置、选择 Vault、设置或清除 API Key。
- 会话和节点：扫描、加载、计数、保存、可读文件名、状态更新、内容编辑、整支导出与删除。
- AI：创建会话和根问题、创建分支、重试。
- Vault：文件监听、版本检查、锁和冲突处理。
- 整理：生成结构化学习地图并写出 Markdown 总结。
- 数据交付：导出 JSON Canvas，扫描、预览和导入旧插件会话。

前端不应直接猜测 Rust 返回结构。所有核心响应都经 `src/types/index.ts` 的 Zod Schema 解析。

## 4. Tauri 磁盘布局

用户选择的目录是当前 Tauri 数据根目录：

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
   └─ <timestamp>-<branchRootId>/
      └─ <原节点文件名>.md
```

Session 和 Node 使用 YAML frontmatter 保存结构化字段，节点 Markdown 正文保存已确认回答。当前 Schema 版本为 1；新增的 `questionDescription` 与 `noteFileName` 都是可选字段，旧节点无需迁移。`question` 是图谱中的简短标题，`questionDescription` 是实际提交给模型的完整问题。

### AI 回答草稿

节点的问题和生成状态会进入 Vault，但 AI 初版回答不会在生成成功后直接成为节点正文。回答草稿保存在 Tauri 应用数据目录下的 `answer-drafts/` JSON 文件中：

```text
<app-data>/answer-drafts/node-<nodeId>.json
```

用户在编辑器中确认后，Rust 才把回答写入节点 Markdown，随后删除应用数据目录中的草稿。用户填写文件名时，Rust 会清理 Windows 非法字符并安全重命名节点文件；留空则保留现有文件名。Vault 根目录扫描同时兼容旧 `node-<id>.md` 和人类可读文件名。

### 整支导出

`export_branch_note` 将当前节点和全部后代按层级合并为 `outputs/branches/` 下的一份派生 Markdown。导出文件不替代节点源文件，也不会改变图谱数据；重名时自动追加编号。

### Canvas 导出

`export_session_canvas` 会重新读取并校验当前会话树，再以稳定 preorder 与 depth 坐标生成标准 JSON Canvas 1.0。学习节点和可选的最新总结都是指向实际 Vault 相对路径的 file node；父子关系与总结关系写为有向边。输出保存到 `outputs/canvas/`，同秒重名追加编号，并只在成功后更新 Session 的 `latestCanvasPath`。

### 删除与恢复

删除非根分支时，Rust 先计算整棵子树并检查文件版本，再把节点文件移动到 `.learnbranch-trash/`。发生部分失败时会尝试回滚已经移动的文件。根节点删除被后端拒绝。

## 5. 与旧插件的兼容边界

旧版 Obsidian 插件采用每会话独立目录：

```text
<obsidian-vault>/<session-folder>/
├─ session.md
├─ nodes/
├─ outputs/
└─ canvases/
```

两套实现虽然都使用 Markdown 和相近字段，但目录规则、部分字段及更新策略不同。当前提供受支持的单向导入，不提供直接复用或双向同步：

- 不要让两套应用写入同一个会话目录。
- 不要靠移动文件名把旧插件数据伪装成 Tauri 数据。
- 在设置页选择旧 Vault、`AI Learning`、`Sessions`、单会话目录或会话父目录，先检查预览，再显式确认导入。
- Rust 只读扫描源目录，并在任何目标写入前复制和校验 `.learnbranch-import-backups/` 备份。
- 未知 Schema、重复 ID、损坏树、超过 50 个节点、目标冲突或源指纹变化会阻断导入。
- 成功导入通过 `.learnbranch-imports/` marker 保持幂等；旧输出复制到 `outputs/imported/<sessionId>/`。
- 批次中途失败会删除本批次创建的目标文件，保留备份供恢复；源文件不会改写。

## 6. 配置与安全

- `vault_path`、主题和最近会话等普通配置保存在 Tauri Store 的 `config.json`。
- 对外主题枚举只有 `watercolor` 与 `dark`。内部 `theme_explicit` 只用于识别旧版自动写入的深色默认值；它不会通过 `AppConfig` 暴露给前端。
- `set_theme` 会同时保存主题与明确选择标记；非法历史值回退为 `watercolor`。
- DeepSeek API Key 存在操作系统凭据库，服务标识为 `com.learnbranch.desktop`。
- `get_config` 只返回 `apiKeyConfigured`，不返回 API Key。
- 历史可逆编码 Key 若仍存在于普通配置中，会被删除而不是迁移。
- 草稿、失败整理输出和 Vault 正文可能包含用户学习内容，不能作为普通日志或公共测试证据。

## 7. 并发与冲突保护

- 同一会话的生成和整理操作串行化，不同会话可以并行。
- 分支请求带 `requestId`；迟到响应不得覆盖更新的请求。
- 单会话最多 50 个节点。
- 文件写入前同时检查文件版本和节点快照。
- 编辑器保存会核对 `updatedAt`、问题和回答；外部修改后停止覆盖并要求重新加载。
- Vault 监听事件在前端合并刷新，组件卸载时停止监听。

## 8. 当前界面布局

```text
┌──────────────────────────────────────────────────────────────┐
│ 顶栏：应用 / 当前 Vault / 设置                               │
├──────────────┬──────────────────────────────┬────────────────┤
│ 会话列表      │ 节点详情主工作区              │ 紧凑图谱导航    │
│ 210–250 px   │ 自适应宽度                    │ 270–330 px     │
│ 搜索、过滤    │ 问题、回答、元数据、操作       │ 缩放、布局、整理 │
└──────────────┴──────────────────────────────┴────────────────┘
```

水彩主题的应用背景使用 `public/textures/watercolor-paper.webp`，左右区域再叠加低透明度径向晕染。中央详情、编辑器和弹窗使用接近实色的暖象牙表面，确保长 Markdown 不受纹理干扰；深色主题继续使用原有暗色层级。

- 图谱折叠后保留 48 px 导航栏。
- 聚焦模式只显示节点详情。
- 回答正文最大阅读宽度受控，长 Markdown、代码块和表格在中央区域滚动。
- 编辑器在宽屏使用 Markdown/预览双栏，较窄窗口改为上下排列。
- 840 px 以下压缩会话栏和图谱；680 px 以下隐藏辅助栏，只保留详情主区。
- Tauri 窗口默认 1280×800，最小 960×640。

## 9. 当前技术基线

| 层 | 当前实现 |
| --- | --- |
| 桌面框架 | Tauri 2 |
| UI | React 19、React Router 7 |
| 构建 | Vite 7、TypeScript 5.8 |
| 状态与校验 | Zustand 5、Zod 4 |
| 图谱 | Cytoscape.js 3 |
| 后端 | Rust、serde、reqwest、notify |
| 测试 | Vitest、Rust test、Clippy、rustfmt |

依赖版本以 `learn-branch/package.json` 和 `src-tauri/Cargo.toml` 为准。

## 10. 设计探索资产

`learn-branch/prototype/` 与 `learn-branch/prototype-s1-s6/` 都作为静态交互原型保留。它们不进入 Vite/Tauri 构建、不调用真实 IPC、不读取用户 Vault，也不代表对应界面已经交付。前者保留较完整的英文线框探索，后者保留 S1～S6 中文流程探索；生产界面仍以 `learn-branch/src/` 的实际代码为准。
