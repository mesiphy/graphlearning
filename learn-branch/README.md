# LearnBranch - AI 驱动的知识树学习工具

**当前版本:** MVP Alpha v0.2  
**架构:** Tauri 2.x + React 19 + Rust  
**状态:** 🟡 核心代码可用，真实原生 API 闭环验收中

一个基于问题驱动的学习工具，帮助你通过 AI 对话构建结构化的知识树，并自动整理学习成果。

---

## 🎯 项目进度

```
✅ P0: Tauri 基础架构        完成
✅ P1: 文件系统同步          完成
✅ P2: 图形化 UI 核心        完成
🟡 P3: 分支问答闭环          代码与隔离渲染闭环通过，待真实 API 人工验收
🟡 P4: 学习会话整理          代码完成，待真实会话人工验收
⬜ P5: Canvas 快照           待开发
⬜ P6: Obsidian 桥接插件     待开发
⬜ P7: 打包分发准备          待开发
```

---

## ✨ 核心功能

### 已实现 ✅

1. **智能问答树构建**
   - 从一个问题开始，逐步扩展知识树
   - 5 种问题类型：前置知识、澄清、深化、对比、应用
   - 支持 DeepSeek Chat 和 DeepSeek Reasoner 模型
   - 上下文感知：每个分支只继承祖先节点上下文

2. **交互式知识图谱**
   - 基于 Cytoscape.js 的树形可视化
   - 节点拖拽、缩放、平移
   - 状态着色：完成/进行中/未开始/失败
   - 祖先路径面包屑导航

3. **AI 会话整理** 🆕
   - 分析整个知识树
   - 生成推荐学习顺序
   - 提取核心洞察
   - 识别未解决问题
   - 导出 Markdown 总结（带 Wiki 链接）

4. **文件系统同步**
   - 基于 Markdown + YAML Frontmatter
   - 实时文件监听
   - 并发写入保护
   - 与 Obsidian 完全兼容

5. **Token 使用追踪**
   - 显示输入/输出/缓存 Token
   - 成本估算
   - 节点级别统计

---

## 🚀 快速开始

### 前置要求

- Node.js 18+
- Rust 1.70+
- npm 或 pnpm

### 安装

```bash
# 克隆项目
cd D:\projects\graphlearning\learn-branch

# 安装依赖
npm install
```

### ⚠️ 重要：正确的启动方式

**LearnBranch 是 Tauri 桌面应用，不是 Web 应用！**

#### ✅ 正确启动
```bash
npm run tauri dev
```
这会自动打开一个桌面应用窗口。

#### ❌ 错误启动
```bash
npm run dev  # 只启动前端，会报错！
```
然后在浏览器打开 http://127.0.0.1:5173/ ❌

**为什么？** 
- Tauri API（如文件系统、系统对话框）只在桌面应用中可用
- 在浏览器中会报错：`Cannot read properties of undefined (reading 'invoke')`

#### 首次启动说明
- 首次编译 Rust 代码需要 1-2 分钟
- 会显示很多编译日志，这是正常的
- 编译完成后会自动打开桌面窗口
- 后续启动只需 < 5 秒（增量编译）

### 首次配置

1. **获取 DeepSeek API Key**
   - 访问 https://platform.deepseek.com/
   - 注册并获取 API Key（有免费额度）

2. **配置应用**
   - 点击右上角 ⚙️ 设置
   - 输入 API Key
   - 选择 Vault 文件夹（用于存储 Markdown 文件）

3. **创建第一个会话**
   - 点击左侧 ➕ 新建会话
   - 输入根问题
   - 开始探索！

---

## 📚 使用示例

### 示例 1：学习 React Hooks

```
根问题: "什么是 React Hooks？"
   ├─ 前置: "学习 Hooks 需要什么 JavaScript 基础？"
   ├─ 澄清: "useState 和 useEffect 有什么区别？"
   │    └─ 深化: "useEffect 的依赖数组是如何工作的？"
   ├─ 对比: "Hooks 和类组件相比有什么优势？"
   └─ 应用: "如何用 Hooks 实现一个自定义防抖 Hook？"
```

**整理后自动生成：**
- 📚 学习顺序：JavaScript 基础 → Hooks 概念 → useState → useEffect → 对比 → 实践
- 💡 核心洞察："Hooks 让函数组件也能使用状态和生命周期"
- ❓ 未解决："如何测试使用 Hooks 的组件？"

### 示例 2：理解 Git 分支

```
根问题: "Git 分支是如何工作的？"
   ├─ 前置: "Git 的底层数据结构是什么？"
   ├─ 澄清: "HEAD 指针指向什么？"
   ├─ 深化: "merge 和 rebase 的区别？"
   └─ 应用: "如何设计一个适合团队的分支策略？"
```

---

## 🎨 界面截图

### 主界面
```
┌──────────────────────────────────────────────────────────────┐
│  LearnBranch          📁 my-vault               ⚙️          │
├──────────┬──────────────────────────────────┬────────────────┤
│          │                                  │                │
│ 会话列表  │        知识树图形画布              │  节点详情面板   │
│          │                                  │                │
│ ➕ 新建   │         🟢─────🟡               │  问题：...     │
│          │          │      │               │  回答：...     │
│ 📚 学习   │         🟡    🟢               │                │
│   React  │          │                      │  [创建分支]     │
│          │         ⚪                       │  [修改状态]     │
│ 📊 图论   │                                  │                │
│   基础    │    [+ − ⊡ ↻ 📋]                 │                │
│          │                                  │                │
└──────────┴──────────────────────────────────┴────────────────┘
```

---

## 📂 项目结构

```
learn-branch/
├── src/                          # React 前端
│   ├── components/               # UI 组件
│   │   ├── GraphCanvas.tsx       # 图形画布
│   │   ├── NodeDetailPanel.tsx   # 节点详情
│   │   ├── SessionList.tsx       # 会话列表
│   │   ├── CreateBranchDialog.tsx
│   │   └── OrganizeSessionDialog.tsx  # 🆕 整理对话框
│   ├── stores/                   # Zustand 状态管理
│   │   ├── sessionStore.ts
│   │   ├── nodeStore.ts
│   │   └── uiStore.ts
│   ├── services/                 # API 服务层
│   │   ├── ai.ts
│   │   ├── session.ts
│   │   └── organizer.ts          # 🆕 整理服务
│   └── types/                    # TypeScript 类型
│
├── src-tauri/                    # Rust 后端
│   ├── src/
│   │   ├── models/               # 数据模型
│   │   │   ├── node.rs
│   │   │   └── session.rs
│   │   ├── services/             # 业务逻辑
│   │   │   ├── vault_manager.rs  # 文件管理
│   │   │   ├── deepseek_client.rs # AI 客户端
│   │   │   ├── organizer.rs      # 🆕 会话整理
│   │   │   └── summary_renderer.rs # 🆕 Markdown 渲染
│   │   └── commands/             # Tauri 命令
│   │       ├── session.rs
│   │       ├── ai.rs
│   │       └── organizer.rs      # 🆕 整理命令
│   └── Cargo.toml
│
├── docs/                         # 文档
│   ├── project-status.md         # 项目状态（详细）
│   ├── 快速开始.md                 # 中文快速指南
│   ├── p4-completion-summary.md  # P4 技术文档
│   ├── p4-execution-summary.md   # P4 执行总结
│   └── organize-guide.md         # 整理功能指南
│
├── package.json
├── vite.config.ts
└── README.md                     # 本文件
```

---

## 🧪 测试

```bash
# 运行 Rust 单元测试
cd src-tauri
cargo test

# 运行前端测试
npm test

# TypeScript 类型检查
npm run type-check

# Lint 检查
npm run lint
```

**测试覆盖率:**
- 前端：25 个测试，100% 通过
- Rust 后端：96 个测试通过，1 个平台文件监听测试按设计忽略
- 创建分支核心路径：隔离 IPC 渲染测试通过，真实 DeepSeek 请求待人工验证
- TypeScript：无类型错误

---

## 🛠️ 技术栈

### 前端
- **React 18** - UI 框架
- **TypeScript** - 类型安全
- **Zustand** - 状态管理
- **Cytoscape.js** - 图形渲染
- **Vite** - 构建工具
- **Vitest** - 测试框架

### 后端
- **Rust** - 系统语言
- **Tauri 2.x** - 桌面应用框架
- **tokio** - 异步运行时
- **serde** - 序列化
- **reqwest** - HTTP 客户端
- **notify** - 文件监听

### AI
- **DeepSeek API** - AI 模型提供商
  - `deepseek-chat` - 快速对话模型
  - `deepseek-reasoner` - 深度推理模型

---

## 📖 文档

- [项目整体状态](docs/project-status.md) - 详细进度和使用说明
- [快速开始指南](docs/快速开始.md) - 中文快速上手
- [P4 完成总结](docs/p4-completion-summary.md) - 最新功能技术文档
- [整理功能指南](docs/organize-guide.md) - 会话整理使用指南
- [MVP 行动计划](docs/planning/01-mvp-action-plan-v0.2-tauri.md) - 完整开发计划

---

## 🔜 路线图

### 短期 (P5 - 1 周内)
- [ ] Canvas 导出功能
- [ ] 支持 Obsidian Canvas 格式
- [ ] 可视化编辑导出的知识图

### 中期 (P6-P7 - 2 周内)
- [ ] Obsidian 桥接插件
- [ ] 打包为独立安装程序
- [ ] Windows + macOS 分发包

### 长期 (v0.3+)
- [ ] 多 AI Provider 支持（OpenAI、Claude、Gemini）
- [ ] 流式输出
- [ ] 导出为 PDF
- [ ] 协作功能
- [ ] 移动端适配

---

## ⚠️ 已知限制

- 目前只支持 DeepSeek API
- 建议单会话节点数 < 50（性能考虑）
- 不支持流式输出
- 没有独立安装包（需要开发环境）
- 主要在 Windows 测试，macOS/Linux 兼容性待验证

---

## 🤝 贡献

欢迎贡献代码、报告 Bug 或提出建议！

### 开发流程

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/amazing-feature`)
3. 提交更改 (`git commit -m 'Add amazing feature'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 创建 Pull Request

### 代码规范

- Rust: 使用 `cargo fmt` 和 `cargo clippy`
- TypeScript: 使用 `npm run lint` 和 `npm run type-check`
- 提交前确保所有测试通过

---

## 📄 许可证

[待定]

---

## 👨‍💻 作者

开发者：[Your Name]

---

## 🙏 致谢

- [Tauri](https://tauri.app/) - 优秀的桌面应用框架
- [DeepSeek](https://platform.deepseek.com/) - AI 模型提供
- [Cytoscape.js](https://js.cytoscape.org/) - 图形可视化库
- [Obsidian](https://obsidian.md/) - 启发了文件格式设计

---

## 📞 支持

- 📖 查看文档：[docs/](docs/)
- 🐛 报告 Bug：创建 Issue
- 💬 讨论：[待添加]

---

**开始你的学习之旅！** 🚀

```bash
npm run dev
```
