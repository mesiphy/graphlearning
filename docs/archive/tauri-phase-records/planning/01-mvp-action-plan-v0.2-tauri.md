---
document_type: action-plan
product: LearnBranch
version: v0.2-tauri
status: ready-for-execution
created: 2026-08-12
updated: 2026-08-12
baseline: ./00-product-mvp-blueprint-v0.2-tauri.md
architecture: Tauri + React + File System Sync
---

# LearnBranch MVP 具体行动计划（Tauri 架构）

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

本文件把 [v0.2 Tauri 架构蓝图](./00-product-mvp-blueprint-v0.2-tauri.md) 转换为可排期、可验收、可追踪的研发计划。

## 一、执行结论

LearnBranch 的 Tauri MVP 应按一条单向关键路径推进：

```mermaid
flowchart LR
    G0["G0 技术栈验证"] --> P0["P0 Tauri 基础架构"]
    P0 --> P1["P1 文件系统同步"]
    P1 --> P2["P2 图形化 UI 核心"]
    P2 --> P3["P3 分支问答闭环"]
    P3 --> P4["P4 学习会话整理"]
    P4 --> P5["P5 Canvas 快照"]
    P5 --> P6["P6 Obsidian 桥接插件"]
    P6 --> P7["P7 打包分发准备"]
    P7 --> A0["A0 两周内部 Alpha"]
    A0 --> D{达到验证门槛?}
    D -->|是| V03["进入 v0.3"]
    D -->|否| R["回到 P3/P4 修正"]
```

### 计划基准

| 项目 | 基准 |
|-----|------|
| 交付目标 | 可供 5～8 名目标用户连续使用的桌面 Alpha |
| 团队假设 | 1 名熟悉 TypeScript + React 的全职开发者；有 Rust 基础时取估算下限 |
| 研发估算 | **32～45 工程人日，约 6.5～9 个全职开发周** |
| 验证周期 | 研发完成后追加 2 周内部 Alpha |
| 首发平台 | Windows + macOS，Linux 可选 |
| 核心边界 | 单会话树结构、最多 50 个节点、DeepSeek 单 Provider、非流式请求 |
| MVP 完成条件 | 蓝图中的 10 项产品验收全部通过，并完成 Alpha 去留评审 |
| 估算不包含 | 品牌定名、视觉品牌设计、代码签名证书、v0.3 功能 |

**相比 v0.1 Obsidian 插件方案的额外开发量**：+7～12 人日（主要是 Rust 后端、文件同步、打包分发）

---

## 二、阶段计划与任务清单

### G0：技术栈验证与环境搭建

**目标**：验证 Tauri + Rust + React 工具链可用，建立开发环境。

**预计**：1～2 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| G0-01 | 安装 Rust 工具链、Tauri CLI、Node.js 24 LTS | 无 | `rustc --version` 和 `cargo --version` 输出正常 |
| G0-02 | 使用 `create-tauri-app` 创建最小可运行的 Tauri + React 项目 | G0-01 | `npm run tauri dev` 启动窗口 |
| G0-03 | 验证 Tauri IPC：前端调用 Rust 命令并接收返回值 | G0-02 | 前端按钮触发后端函数，控制台打印正确结果 |
| G0-04 | 验证文件系统访问：Rust 读写指定目录的 Markdown 文件 | G0-02 | 成功读写 test.md 文件 |
| G0-05 | 验证 HTTP 请求：Rust 调用 DeepSeek API 并解析响应 | G0-02 | 使用测试 Key 完成一次真实请求 |
| G0-06 | 创建 ADR-0001：Tauri 架构决策记录 | 蓝图 | 记录选择 Tauri 的理由和权衡 |

**退出门**：
- Tauri 开发环境完全可用
- 前后端通信验证通过
- 文件系统和网络访问无障碍
- 无阻塞性技术风险

---

### P0：Tauri 基础架构

**目标**：建立完整的 Tauri 应用骨架，配置开发工具链。

**预计**：3～4 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P0-01 | 初始化项目结构：`src/` (React)、`src-tauri/src/` (Rust) | G0 | 目录结构符合 Tauri 最佳实践 |
| P0-02 | 配置 TypeScript、ESLint、Prettier、Tailwind CSS | P0-01 | `npm run lint` 和 `npm run type-check` 通过 |
| P0-03 | 配置 Rust Clippy、rustfmt | P0-01 | `cargo clippy` 和 `cargo fmt --check` 通过 |
| P0-04 | 配置 Vite + React 开发环境（热重载） | P0-01 | 修改 React 组件即时刷新 |
| P0-05 | 配置 Vitest（前端）和 Rust test（后端） | P0-01～04 | 示例测试用例通过 |
| P0-06 | 设置 GitHub Actions CI：lint + test + build | P0-02～05 | CI 自动运行并通过 |
| P0-07 | 实现应用配置系统（Tauri Store API）| P0-01 | 保存和读取配置文件 |
| P0-08 | 实现加密的 API Key 存储 | P0-07 | Key 加密存储，不以明文出现 |

**退出门**：
- 完整的开发环境和工具链
- CI/CD 流程就绪
- 配置和密钥管理可用

---

### P1：文件系统同步

**目标**：实现 Vault 路径配置、Markdown 解析、文件监听和并发控制。

**预计**：5～6 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P1-01 | 定义 `LearningSession` 和 `LearningNode` Rust 结构体 + Zod Schema | P0 | 类型定义完整，序列化/反序列化测试通过 |
| P1-02 | 实现 Markdown + YAML Frontmatter 解析器（gray_matter） | P1-01 | 解析示例节点文件成功 |
| P1-03 | 实现 Markdown + YAML Frontmatter 写入器 | P1-01 | parse(render(value)) 保持数据等价 |
| P1-04 | 实现 `VaultManager`：路径配置、扫描会话、加载节点 | P1-02～03 | 加载测试 Vault 中的会话和节点 |
| P1-05 | 实现文件监听（notify crate）并推送事件到前端 | P1-04 | 修改文件后前端收到 `file-changed` 事件 |
| P1-06 | 实现文件写入并发控制（文件锁 + 版本检查） | P1-04 | 并发写入不丢失数据 |
| P1-07 | 实现冲突检测和用户提示 | P1-06 | 检测到冲突时弹出对话框 |
| P1-08 | 实现 Tauri Commands：`load_session`, `load_nodes`, `save_node` | P1-04～06 | 前端可以通过 IPC 读写节点 |
| P1-09 | 编写单元测试和集成测试 | P1-01～08 | 测试覆盖核心路径 |

**退出门**：
- 可以选择 Vault 路径并加载会话
- Markdown 解析和写入可靠
- 文件监听实时同步
- 并发控制无数据丢失

---

### P2：图形化 UI 核心

**目标**：实现 S1/S2/S3 三个核心界面，使用 Cytoscape.js 渲染交互式树形图。

**预计**：6～8 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P2-01 | 搭建应用路由和整体布局（三栏布局） | P0 | 基础布局显示正常 |
| P2-02 | 实现 S1：会话列表组件（SessionList） | P1, P2-01 | 显示会话卡片，点击可打开 |
| P2-03 | 实现 Zustand 状态管理：sessionStore, nodeStore, uiStore | P2-01 | 状态可跨组件共享 |
| P2-04 | 集成 Cytoscape.js，实现基础树形渲染 | P2-01 | 显示静态树形图 |
| P2-05 | 实现节点样式映射（状态 → 颜色，类型 → 形状） | P2-04 | 不同状态节点显示不同颜色 |
| P2-06 | 实现 S2：对话地图主界面（ConversationGraph） | P2-03～05 | 完整交互式树形图 |
| P2-07 | 实现节点点击、悬停、拖拽、缩放、平移交互 | P2-06 | 所有交互正常工作 |
| P2-08 | 实现 S3：节点详情面板（NodeDetailPanel） | P2-03 | 显示节点信息和操作按钮 |
| P2-09 | 实现祖先路径显示（Root → A → B → Current） | P2-08 | 路径显示正确 |
| P2-10 | 实现状态过滤器和搜索框（S6 的一部分） | P2-03, P2-06 | 过滤和搜索功能正常 |

**退出门**：
- 三栏布局完整
- 会话列表可浏览和打开
- 交互式树形图完全可用
- 节点详情面板显示正常

---

### P3：分支问答闭环

**目标**：完成 MVP 最核心的"创建会话 → 提问 → 创建分支 → 回答落盘"闭环。

**预计**：6～8 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P3-01 | 实现 DeepSeekClient（Rust）：chat、错误映射、重试 | P0, P1 | 可以成功调用 deepseek-v4-flash |
| P3-02 | 实现 `BranchContextBuilder`（Rust）：祖先链组装 | P1 | A-B-D 请求不含兄弟 C |
| P3-03 | 实现上下文预算控制和截断策略 | P3-02 | 40,000 字符边界前后结果稳定 |
| P3-04 | 实现 Tauri Command：`create_session`, `create_root_question` | P1, P3-01 | 可以创建会话和根节点 |
| P3-05 | 实现 Tauri Command：`create_branch` + 状态机（draft/generating/ready/failed） | P3-01～04 | API 调用前问题已落盘 |
| P3-06 | 实现 `requestId`、会话互斥、重复点击抑制 | P3-05 | 重试不创建重复节点 |
| P3-07 | 实现 S5：创建分支对话框（CreateBranchDialog） | P2, P3-05 | 输入问题并成功创建分支 |
| P3-08 | 实现从节点详情面板创建分支 | P2-08, P3-07 | 点击按钮弹出对话框 |
| P3-09 | 实现节点状态修改（问题类型、学习状态） | P1, P2-08 | 修改后重启保留 |
| P3-10 | 实现 token 使用量保存和显示 | P3-01, P2-08 | 显示输入/输出/缓存 token |
| P3-11 | 实现加载状态、错误提示、重试按钮 | P3-05～10 | 失败后可重试 |
| P3-12 | 完成 A/B/C/D 集成测试和人工闭环测试 | P3-01～11 | payload 断言通过，人工测试通过 |

**退出门**：
- 可以创建会话和根问题
- 可以从任意节点创建分支
- 只继承祖先上下文（兄弟隔离）
- 失败可恢复和重试
- 人工闭环测试通过

---

### P4：学习会话整理

**目标**：把完整会话树转换成可校验、可回链的学习总结。

**预计**：4～5 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P4-01 | 定义 `LearningMapDraft` Rust 结构体 + Zod Schema | P1 | 类型定义完整 |
| P4-02 | 实现 Organizer Prompt 和 JSON Output 请求 | P3-01, P4-01 | 请求返回 JSON |
| P4-03 | 实现 JSON Schema 校验和语义校验（未知 ID、空来源） | P4-01～02 | 无效输出被拒绝 |
| P4-04 | 实现空内容/截断/无效 JSON 的一次修复重试 | P4-02～03 | 失败重试一次 |
| P4-05 | 实现失败结果本地留存（outputs/_failed/） | P4-04 | 失败结果可查看 |
| P4-06 | 实现 Markdown 总结渲染器（Rust） | P4-03 | 生成标准格式总结 |
| P4-07 | 实现安全 Wiki Link 映射（ID → 文件路径） | P4-06 | 来源链接正确 |
| P4-08 | 实现时间戳版本输出和 session 引用更新 | P4-06～07 | 不覆盖旧总结 |
| P4-09 | 实现 Tauri Command：`organize_session` | P4-01～08 | 前端可触发整理 |
| P4-10 | 实现整理对话框和进度显示（前端） | P2, P4-09 | 显示整理进度 |
| P4-11 | 编写单元测试和人工整理测试 | P4-01～10 | 每条 insight 有真实来源 |

**退出门**：
- 可以整理会话并生成总结
- 所有来源可追溯
- 无效输出不污染结果
- 旧总结不被覆盖

---

### P5：Canvas 快照

**目标**：从已校验的领域数据生成标准 JSON Canvas 1.0 文件。

**预计**：2～3 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P5-01 | 定义 JSON Canvas 类型和运行时校验（Rust） | P1 | 类型符合 1.0 规范 |
| P5-02 | 实现深度 + preorder 确定性树布局算法 | P5-01 | 同一输入坐标一致 |
| P5-03 | 实现 CanvasWriter：文件节点、父子边、标签 | P5-01～02 | 生成合法 .canvas 文件 |
| P5-04 | 实现时间戳版本输出和 session 引用 | P5-03 | 不覆盖旧 Canvas |
| P5-05 | 实现 Tauri Command：`generate_canvas` | P5-01～04 | 前端可触发生成 |
| P5-06 | 在 Obsidian 中人工测试打开、点击、缩放 | P5-05 | Canvas 可正常使用 |

**退出门**：
- Canvas 可直接打开
- 节点位置不重叠
- 父子方向正确
- 文件节点可跳转

---

### P6：Obsidian 桥接插件（可选）

**目标**：实现轻量级 Obsidian 插件，提供右键菜单和快速启动。

**预计**：1～2 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P6-01 | 创建 Obsidian 插件项目（基于 sample plugin） | 无 | 插件可加载 |
| P6-02 | 实现 Ribbon 图标"打开 LearnBranch" | P6-01 | 点击启动主应用 |
| P6-03 | 实现右键菜单"在 LearnBranch 中创建分支" | P6-01 | 右键菜单显示 |
| P6-04 | 实现 URL Protocol 调用（learnbranch://open） | P6-02～03 | 传递上下文到主应用 |
| P6-05 | 在 Tauri 应用中实现 URL Protocol 接收 | P0 | 接收到上下文参数 |
| P6-06 | 测试跨平台启动（Windows/macOS） | P6-04～05 | 两个平台均可启动 |

**退出门**：
- 插件体积 < 50KB
- 可以从 Obsidian 快速启动主应用
- 可以传递选中文字上下文

---

### P7：打包分发准备

**目标**：完成应用打包、安装程序、文档和测试。

**预计**：4～6 人日

| ID | 任务与交付物 | 依赖 | 验收证据 |
|----|------------|-----|---------|
| P7-01 | 配置 Tauri 打包：图标、应用名、版本号 | P0～P6 | `npm run tauri build` 成功 |
| P7-02 | 配置 Windows 安装程序（NSIS） | P7-01 | 生成 .exe 安装包 |
| P7-03 | 配置 macOS 安装程序（DMG 或 PKG） | P7-01 | 生成 .dmg 安装包 |
| P7-04 | （可选）配置 Linux 打包（AppImage/deb） | P7-01 | 生成 Linux 安装包 |
| P7-05 | 配置自动更新（Tauri Updater） | P7-01～04 | 应用可检测更新 |
| P7-06 | 编写用户安装指南（Windows/macOS） | P7-02～03 | 文档清晰易懂 |
| P7-07 | 编写 API Key 配置指南 | P0-08 | 用户可自行配置 |
| P7-08 | 编写数据目录、隐私声明、网络披露 | P1, P3 | 披露完整 |
| P7-09 | 完成隐私与安全审查清单 | P0～P6 | 无高危项 |
| P7-10 | 编写 `manual-test-matrix.md` 并执行 | P0～P6 | 所有测试用例通过 |
| P7-11 | 建立 GitHub Release 工作流 | P7-01～05 | 可自动构建和发布 |
| P7-12 | 从发布包完成干净安装演练 | P7-01～11 | 全流程无阻塞 |

**退出门**：
- Windows 和 macOS 安装包可用
- 文档完整，用户可自行安装配置
- 隐私和安全审查通过
- 人工测试矩阵全部通过

---

### A0：两周内部 Alpha 与去留评审

**目标**：验证用户是否真的需要"探索后收敛"功能。

**建议样本**：5～8 名已经使用 Obsidian、会用大模型学习复杂主题的用户；观察期 14 天。

| ID | 行动 | 证据 |
|----|------|------|
| A0-01 | 每位用户完成一次有观察员的首次使用 | 是否能独立配置和使用 |
| A0-02 | 用户在真实学习任务中自由使用两周 | 导出的匿名统计 |
| A0-03 | 第 7 天与第 14 天访谈 | 使用痛点和改进建议 |
| A0-04 | 汇总反馈形成 go/iterate/stop 结论 | 评估报告 |

**暂定 go 门槛**：
1. 至少 5 名用户参与，累计至少 10 次"含 3 个及以上分支"的合格会话
2. 合格会话的"整理本次学习"使用率不低于 60%
3. 已整理会话的总结在 7 天内再次打开率不低于 40%
4. 至少 4 名用户能独立完成全流程
5. 无 Sev-1 数据安全事件

---

## 三、验收标准追踪矩阵

| MVP 产品验收 | 主责阶段 | 自动化证据 | 人工证据 |
|-------------|---------|-----------|---------|
| 1. 可从回答选中文字创建子问题 | P3 | 命令用例测试 | 真实创建分支 |
| 2. 子问题只继承祖先上下文 | P3 | A/B/C/D payload 断言 | 发送范围检查 |
| 3. 问答保存为可编辑 Markdown | P1/P3 | Codec 测试 | 卸载后直接编辑 |
| 4. 可手动标记问题类型和学习状态 | P3 | 更新测试 | 重启确认 |
| 5. 可生成学习顺序、核心认识、未解决问题 | P4 | Organizer fixture | 真实会话整理 |
| 6. 每条整理结论可回到原始节点 | P4 | 来源校验 | 点击链接 |
| 7. 可生成并打开 Canvas 学习地图 | P5 | Canvas Schema 测试 | Obsidian 打开 |
| 8. API Key 加密存储 | P0/P7 | 配置文件扫描 | Key 切换测试 |
| 9. API 失败不会丢失问题或会话 | P3/P7 | 错误测试 | 断网重试 |
| 10. 卸载后 Markdown 和 Canvas 可用 | P7 | 格式校验 | 禁用应用打开 |

---

## 四、技术栈清单

### Frontend (React)

```json
{
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "zustand": "^4.5.0",
    "cytoscape": "^3.28.0",
    "react-cytoscapejs": "^2.0.0",
    "@monaco-editor/react": "^4.6.0",
    "react-hook-form": "^7.51.0",
    "zod": "^3.22.0",
    "@tanstack/react-query": "^5.28.0",
    "@tanstack/react-router": "^1.20.0",
    "@tauri-apps/api": "^2.0.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.0",
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "tailwindcss": "^3.4.0",
    "vitest": "^1.4.0",
    "eslint": "^8.57.0",
    "prettier": "^3.2.0"
  }
}
```

### Backend (Rust)

```toml
[dependencies]
tauri = "2.0"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
serde_yaml = "0.9"
tokio = { version = "1", features = ["full"] }
reqwest = { version = "0.11", features = ["json"] }
notify = "6.0"
gray_matter = "0.2"
uuid = { version = "1.0", features = ["v4"] }
chrono = "0.4"
anyhow = "1.0"
thiserror = "1.0"
tracing = "0.1"
tracing-subscriber = "0.3"
fs2 = "0.4"
```

---

## 五、风险缓解措施

| 风险 | 概率 | 影响 | 缓解措施 |
|-----|------|-----|---------|
| Rust 学习曲线 | 高 | 高 | 先完成 G0 验证，使用 AI 辅助编码 |
| 文件并发冲突 | 中 | 高 | 文件锁 + 版本检查 + 充分测试 |
| macOS 代码签名 | 中 | 中 | Alpha 阶段可跳过，正式版再申请证书 |
| 安装复杂度 | 中 | 中 | 详细文档 + 视频教程 |
| 打包失败 | 低 | 高 | 提前在 P7 测试多平台打包 |
| Cytoscape 性能 | 低 | 中 | 50 节点限制，后续优化 |

---

## 六、里程碑与交付时间线

基于 **1 名全职开发者**的估算：

```
Week 1:   G0 + P0 (技术验证 + 基础架构)
Week 2-3: P1 + P2 (文件同步 + 图形化 UI)
Week 4-5: P3 (分支问答闭环)
Week 6:   P4 (学习会话整理)
Week 7:   P5 + P6 (Canvas + 桥接插件)
Week 8-9: P7 (打包分发准备)
Week 10-11: A0 (两周 Alpha 测试)
```

**总计**：约 11 周（含 2 周 Alpha）

---

## 七、成功标准

MVP 成功的标志：

1. ✅ **技术可行性**：Tauri + Rust + React 架构稳定运行
2. ✅ **UI 体验达标**：图形化树形可视化符合设计稿
3. ✅ **数据安全性**：Markdown 为单一数据源，无数据丢失
4. ✅ **产品价值验证**：用户整理率 ≥ 60%，回访率 ≥ 40%
5. ✅ **无 Sev-1 事件**：无 API Key 泄露、数据损坏、上下文污染

**下一步**：如果 A0 通过，进入 v0.3 概念图阶段；否则回到 P3/P4 优化核心闭环。

---

按此计划，可以直接进入 G0 阶段开始执行。
