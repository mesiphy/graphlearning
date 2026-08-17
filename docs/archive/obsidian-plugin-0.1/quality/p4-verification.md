---
document_type: verification-record
phase: P4
scope:
  - P4-01
  - P4-02
  - P4-03
  - P4-04
  - P4-05
status: passed
verified_at: 2026-07-24
obsidian_version: 1.12.7
json_canvas_version: "1.0"
---

# P4 验收记录：Canvas 快照

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 结论

P4-01～P4-05 已完成。LearnBranch 现在可以从已持久化并重新校验的学习会话树生成标准 JSON Canvas 1.0 派生快照；快照采用 depth + preorder 的确定性布局，包含学习节点文件、父子有向边、问题类型标签和可选的最新总结文件节点。每次生成都会创建新的时间戳文件，并只把 `session.md` 的 `latest_canvas` 更新为新路径，不会覆盖用户移动过的旧 Canvas。

自动化验收覆盖 JSON Canvas 类型与运行时校验、50 节点布局、CanvasWriter、时间戳冲突、旧快照保护、session 引用更新、节点与总结正文保护，以及隔离 Fake Vault 集成路径。Obsidian 1.12.7 实机烟测确认命令可发现、Canvas 可直接打开、文件节点可加载对应 Markdown、缩放可用，且再次生成不会覆盖已移动节点的旧快照。

规范依据：[JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/)。

## 任务证据

| ID | 状态 | 实现与验收证据 |
| --- | --- | --- |
| P4-01 | 通过 | `json-canvas.ts` 定义 text、file、link、group 四类标准节点以及 edge、side、end、color；坐标和尺寸执行整数/正数校验，类型专属字段使用严格 Schema；额外拒绝重复 node/edge ID 和悬空边端点。顶层 `nodes`、`edges` 按 1.0 规范保持可选，LearnBranch Writer 始终输出两者。 |
| P4-02 | 通过 | `tree-layout.ts` 使用 `x = depth × 640`、`y = preorderIndex × 380`，节点尺寸为 400×280，横向间隔 240、纵向间隔 100。同一输入两次结果逐项相等；50 节点二叉树执行全部矩形两两比较，无重叠。 |
| P4-03 | 通过 | `CanvasWriter` 为每个学习节点生成指向真实 Vault 相对路径的 file node；父节点右侧指向子节点左侧，子端使用箭头；前置、澄清、深入、应用、挑战五类问题通过边标签和颜色表达。存在 `latest_summary` 时追加总结 file node 及“学习总结”边。 |
| P4-04 | 通过 | `CanvasOutputRepository` 生成 `outputs/learning-map-YYYYMMDD-HHmmss.canvas`；同秒冲突追加 `-2` 等后缀。生成成功后仅更新 `latest_canvas` 和 `updated_at`，保留 `latest_summary`、会话状态、节点和旧 Canvas。 |
| P4-05 | 通过 | 新增命令“LearnBranch: 生成当前学习会话 canvas 快照”和学习导航器按钮“生成 canvas 快照”；完成 fixture、单元测试、Fake Vault 集成测试和 Obsidian 1.12.7 隔离实机烟测。 |

## JSON Canvas 契约与布局

- 序列化前再次执行 `JsonCanvasSchema.parse`，使用稳定数组顺序、两空格 JSON 缩进和末尾换行。
- file node 的 `file` 均为规范化 Vault 相对路径，不使用操作系统绝对路径。
- node/edge ID 由会话及学习节点 UUID 确定性派生，不依赖运行时随机数。
- 学习节点顺序来自经过校验的树 preorder；横轴只由 depth 决定，纵轴只由 preorder 序号决定。
- 布局测试包含 50 个节点、最大深度 5、49×380 的最大 y 基线，并对 1,225 对矩形逐一断言不相交。
- CanvasWriter 会拒绝缺失、重复或不属于当前学习树的 node-file 映射。

## 版本保护与 Fake Vault 集成证据

集成测试在固定时间 `2026-07-23T10:15:30+08:00` 连续生成两次：

1. 首次创建 `learning-map-20260723-101530.canvas`。
2. 测试把旧快照首节点的 x 坐标改为 `12345`，模拟用户移动节点。
3. 再次生成 `learning-map-20260723-101530-2.canvas`。
4. 旧文件逐字节保持用户修改后的内容，新文件恢复确定性坐标。
5. `latest_canvas` 指向第二份文件，`latest_summary` 和 `status` 保持不变。
6. 三个学习节点与已有总结内容保持不变；Repository 只扫描当前会话的 `nodes/`。

同一组测试还直接载入 `tests/fixtures/obsidian/p4-smoke/`，验证实机 fixture 能经过正式 Repository、树重建、CanvasWriter、序列化和 session 更新全链路。

## Obsidian 实机烟测

实机环境：

| 项目 | 结果 |
| --- | --- |
| Vault | `D:\Git同步文件\Act-Track` |
| Obsidian | 1.12.7 |
| 隔离写入范围 | `AI Learning/Sessions/2099-12-31-learnbranch-p4-smoke/` |
| 初始测试数据 | `session.md`、3 个学习节点、1 个已有总结 |
| 运行时输出 | 2 个时间戳 Canvas |
| API 请求 | 0；Canvas 生成只读取本地会话文件 |

烟测结果：

- 命令面板能检索到“LearnBranch: 生成当前学习会话 canvas 快照”。
- 第一份 `learning-map-20260724-070756.canvas` 可直接打开，无 JSON/Canvas 解析提示；界面显示 4 个 file node 和 3 条有向边，边标签为“澄清”“应用”“学习总结”。
- 内置 Canvas 缩放按钮可用。
- “02-clarification”文件卡片能够加载并进入对应 Markdown 的 Canvas 内联编辑视图，证明文件路径可解析。进入编辑视图时 Obsidian 只在该隔离测试文件中插入了一个空行；没有触碰任何既有用户笔记。
- 手动把第一份快照的澄清节点从确定性坐标 `(640, 380)` 移到 `(480, 200)` 后，再次执行命令生成 `learning-map-20260724-071240.canvas`。
- 两份文件同时存在，均为 4 节点、3 边、ID 唯一且无节点重叠；第一份保留 `(480, 200)`，第二份恢复 `(640, 380)`。
- `session.md` 的 `latest_canvas` 指向第二份 Canvas，`latest_summary` 仍指向原总结。
- 烟测结束后回到原工作页 `2026-07-22` 并关闭 Obsidian。已把上述精确隔离目录送入 Windows 回收站，并移除本次创建且确认为空的 `AI Learning/Sessions` 与 `AI Learning` 父目录；既有用户笔记未被创建、改写或删除。

## 构建、备份与安装

同步前已备份安装目录原有三项发布产物：

`D:\Git同步文件\Act-Track\.obsidian\plugins\learn-branch\backup-before-p4-20260724-150446`

| 备份文件 | SHA-256 |
| --- | --- |
| `main.js` | `150A1A99F665F01EE33F4DB4CC1FA597CAF92FA34201579C3A5DFDEC6B9317EF` |
| `manifest.json` | `C2510BF2ADA2ABB7EDAF5E2A0F1D43D0E0CD38EC660B0C453A4E87D2B06228BC` |
| `styles.css` | `095BF0AD1BB1A106268142FD2F6368CA200D2575156701B1175D4E08F9DA1A17` |

仅同步 `main.js`、`manifest.json`、`styles.css`；安装目录与工作区最终 SHA-256 一致：

| 产物 | SHA-256 |
| --- | --- |
| `main.js` | `6BDF7662170FAADE069EF374777BFAD8E5BE5308ED09DC9BAFAA36B4CE59381A` |
| `manifest.json` | `C2510BF2ADA2ABB7EDAF5E2A0F1D43D0E0CD38EC660B0C453A4E87D2B06228BC` |
| `styles.css` | `095BF0AD1BB1A106268142FD2F6368CA200D2575156701B1175D4E08F9DA1A17` |

`data.json` 未复制、未读取内容且同步前后哈希一致。P4 实现和烟测均未读取、显示或改写 SecretStorage 中的 Key。

## 运行时边界审计

- 插件运行时代码没有导入 Node `fs`、`path` 或 `electron`。
- 插件运行时代码和构建产物没有引用 `CanvasView`、`FileSystemAdapter` 等私有 Canvas/适配器 API。
- 打开生成结果只使用公开的 `vault.getFileByPath` 与 `workspace.getLeaf(...).openFile(...)`。
- `verify-build-artifacts.mjs` 会检查构建 banner、插件身份、CSS 内容，以及上述禁止依赖/私有 API；发现违规时构建失败。
- `main.js`、`manifest.json`、`styles.css` 均通过最终构建校验。

## 自动验证

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | 通过；0 error / 0 warning |
| `npm run typecheck` | 通过 |
| `npm test` | 24 个测试文件、121 项测试通过 |
| `npm run build:bundle` | 通过；构建并校验 `main.js`、`manifest.json`、`styles.css` |
| `npm run check` | 通过 |

P4 新增 4 个测试文件和 12 项测试；总量由 P3 的 20/109 增至 24/121。

## P4 退出门映射

- Canvas 可在 Obsidian 中直接打开，无解析错误。
- 50 节点自动测试与实机快照均无节点重叠。
- 父子边从父节点右侧指向子节点左侧，子端为箭头。
- file node 能解析并加载对应 Markdown；总结节点能加载已有总结。
- 再次生成创建新文件，用户移动过的旧 Canvas 不被覆盖。
- session 只记录最新 Canvas 路径，旧快照仍是独立、可编辑的派生文件。
- 不使用私有 Canvas API，不在插件运行时代码中使用 Node `fs`/`path`。
- 未暂存、提交或推送任何文件；工作区与已安装插件路径的 staged path 均为空。
