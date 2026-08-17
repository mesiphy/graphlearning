# LearnBranch 项目快速启动指南

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

欢迎加入 LearnBranch 项目！本指南帮助你快速了解项目并开始开发。

---

## 📖 项目概述

**LearnBranch** 是一个将发散的 AI 学习问答，收敛为可追溯学习主线的桌面应用。

### 核心价值

> 从任何 AI 回答继续深挖，并在探索结束后自动生成学习顺序、核心认识、未解决问题和原始问答回链。

### 技术架构

- **前端**: React 18 + TypeScript + Cytoscape.js + Monaco Editor
- **后端**: Rust + Tauri 2.x + Tokio
- **数据**: Markdown 文件（Obsidian Vault）
- **状态**: Zustand
- **样式**: Tailwind CSS

---

## 🚀 快速开始（5 分钟）

### 第一步：阅读核心文档（3 分钟）

按顺序阅读以下文档，快速了解项目：

1. **[文档索引](../README.md)** - 了解文档结构和项目状态
2. **[产品蓝图 v0.2](./planning/00-product-mvp-blueprint-v0.2-tauri.md)** - 浏览产品定位和核心功能
3. **[ADR-0001](../../decisions/ADR-0001-tauri-architecture.md)** - 理解为什么选择 Tauri

### 第二步：查看设计草图（2 分钟）

打开 [历史设计草图目录](../prototype-design/design/sketches/)，了解当时的 UI 设计：

- **S1**: 会话列表首页
- **S2**: 图形化对话地图（Cytoscape.js）
- **S3**: 节点详情面板
- **S4**: 节点笔记编辑器
- **S5**: 创建分支对话框
- **S6**: 搜索和过滤面板

---

## 👥 我是谁？我该看什么？

### 产品经理 / 产品负责人

**你的职责**：
- 定义产品功能和优先级
- 与用户沟通需求
- 评估 MVP 是否达标

**推荐阅读**：
1. [产品蓝图 v0.2](./planning/00-product-mvp-blueprint-v0.2-tauri.md) - 完整阅读
2. [设计草图](../prototype-design/design/sketches/) - 了解 UI
3. [行动计划 v0.2](./planning/01-mvp-action-plan-v0.2-tauri.md) - 关注里程碑和验收标准
4. [MVP 验收标准](./planning/00-product-mvp-blueprint-v0.2-tauri.md#十三mvp-验收标准保持不变) - 10 项验收条件

**关键关注点**：
- MVP 核心场景（第三章）
- 用户流程（第四章）
- 界面设计（第五章）
- 验收标准（第十三章）

---

### 技术负责人 / 架构师

**你的职责**：
- 架构设计和技术选型
- 代码审查和质量把控
- 技术难点攻关

**推荐阅读**：
1. [ADR-0001: Tauri 架构决策](../../decisions/ADR-0001-tauri-architecture.md) - 理解架构选择
2. [技术栈对比](../prototype-design/TECH-STACK-COMPARISON.md) - 了解为什么不选其他方案
3. [产品蓝图 v0.2](./planning/00-product-mvp-blueprint-v0.2-tauri.md) - 关注第六、九、十章（架构、同步、安全）
4. [行动计划 v0.2](./planning/01-mvp-action-plan-v0.2-tauri.md) - 关注技术栈和风险缓解

**关键关注点**：
- 总体技术架构（第六章）
- 文件系统同步策略（第九章）
- 主要风险与应对（第十一章）
- 技术栈清单（行动计划第四章）

---

### 前端开发者

**你的职责**：
- 实现 React 组件和 UI
- 集成 Cytoscape.js 图形可视化
- 状态管理和路由

**推荐阅读**：
1. [界面设计](./planning/00-product-mvp-blueprint-v0.2-tauri.md#五产品界面设计架构调整) - 了解 UI 组件
2. [设计草图](../prototype-design/design/sketches/) - 参考设计
3. [行动计划 P2](./planning/01-mvp-action-plan-v0.2-tauri.md#p2图形化-ui-核心) - 前端开发任务
4. [技术栈对比 - Tauri 示例代码](../prototype-design/TECH-STACK-COMPARISON.md#示例代码-1) - 参考实现

**技术栈**：
```json
{
  "framework": "React 18",
  "language": "TypeScript 5",
  "visualization": "Cytoscape.js",
  "editor": "Monaco Editor",
  "state": "Zustand",
  "styling": "Tailwind CSS",
  "forms": "React Hook Form + Zod",
  "routing": "TanStack Router",
  "dataFetching": "@tanstack/react-query"
}
```

**关键任务**：
- P2-01: 搭建应用路由和整体布局
- P2-04: 集成 Cytoscape.js
- P2-06: 实现对话地图主界面
- P2-08: 实现节点详情面板

---

### 后端开发者 / Rust 开发者

**你的职责**：
- 实现 Rust 后端逻辑
- 文件系统同步和监听
- DeepSeek API 集成

**推荐阅读**：
1. [数据存储设计](./planning/00-product-mvp-blueprint-v0.2-tauri.md#七数据存储设计保持不变) - 了解数据结构
2. [文件系统同步策略](./planning/00-product-mvp-blueprint-v0.2-tauri.md#九文件系统同步策略新增) - 同步机制
3. [行动计划 P1](./planning/01-mvp-action-plan-v0.2-tauri.md#p1文件系统同步) - 后端开发任务
4. [技术栈对比 - Rust 示例代码](../prototype-design/TECH-STACK-COMPARISON.md#示例代码-1) - 参考实现

**技术栈**：
```toml
[dependencies]
tauri = "2.0"
tokio = { version = "1", features = ["full"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
serde_yaml = "0.9"
reqwest = { version = "0.11", features = ["json"] }
notify = "6.0"
gray_matter = "0.2"
uuid = { version = "1.0", features = ["v4"] }
chrono = "0.4"
anyhow = "1.0"
thiserror = "1.0"
fs2 = "0.4"
```

**关键任务**：
- P1-04: 实现 VaultManager
- P1-05: 实现文件监听
- P1-06: 实现并发控制
- P3-01: 实现 DeepSeekClient

---

### 全栈开发者

**你的职责**：
- 前后端全面开发
- Tauri IPC 通信
- 端到端集成

**推荐阅读**：
1. [产品蓝图 v0.2](./planning/00-product-mvp-blueprint-v0.2-tauri.md) - 完整阅读
2. [行动计划 v0.2](./planning/01-mvp-action-plan-v0.2-tauri.md) - 完整阅读
3. [技术栈对比](../prototype-design/TECH-STACK-COMPARISON.md) - 了解技术选型
4. 所有示例代码

**开发路径**：
- **第 1 周**: G0 + P0（环境搭建 + 基础架构）
- **第 2-3 周**: P1 + P2（文件同步 + UI）
- **第 4-5 周**: P3（分支问答闭环）
- **第 6 周**: P4（学习整理）
- **第 7 周**: P5 + P6（Canvas + 桥接插件）
- **第 8-9 周**: P7（打包分发）

---

### QA / 测试工程师

**你的职责**：
- 编写测试用例
- 执行人工测试
- 质量保证

**推荐阅读**：
1. [MVP 验收标准](./planning/00-product-mvp-blueprint-v0.2-tauri.md#十三mvp-验收标准保持不变) - 10 项验收条件
2. [验收清单](../obsidian-plugin-0.1/quality/) - 当时的各阶段测试清单
3. [行动计划 - 验收标准追踪矩阵](./planning/01-mvp-action-plan-v0.2-tauri.md#三验收标准追踪矩阵) - 测试矩阵

**关键任务**：
- 编写各阶段验收清单
- 执行人工测试矩阵
- Alpha 测试协议制定

---

## 🛠 开发环境搭建

### 前置要求

- **操作系统**: Windows 10+, macOS 12+, 或 Linux
- **Node.js**: 24 LTS
- **Rust**: 1.75+
- **IDE**: VS Code（推荐）

### 安装步骤

#### 1. 安装 Rust

**Windows**:
```bash
# 下载并运行 rustup-init.exe
# https://rustup.rs/

# 验证安装
rustc --version
cargo --version
```

**macOS/Linux**:
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# 验证安装
rustc --version
cargo --version
```

#### 2. 安装 Node.js 24 LTS

```bash
# 使用 nvm（推荐）
nvm install 24
nvm use 24

# 验证安装
node --version  # 应显示 v24.x.x
npm --version
```

#### 3. 安装 Tauri CLI

```bash
cargo install tauri-cli
```

#### 4. 克隆项目（目前是本地项目）

```bash
cd D:\projects\graphlearning
```

#### 5. 安装依赖

```bash
# 前端依赖
npm install

# Rust 依赖会在构建时自动安装
```

#### 6. 启动开发环境

```bash
# 启动 Tauri 开发模式
npm run tauri dev
```

---

## 📁 项目结构

```
graphlearning/
├── docs/                          # 📚 项目文档
│   ├── planning/                  # 规划文档
│   │   ├── 00-product-mvp-blueprint-v0.2-tauri.md  ⭐ 产品蓝图
│   │   └── 01-mvp-action-plan-v0.2-tauri.md        ⭐ 行动计划
│   ├── decisions/                 # 架构决策
│   │   └── ADR-0001-tauri-architecture.md          ⭐ Tauri 架构决策
│   ├── design/                    # 设计文档
│   │   └── sketches/              # 设计草图
│   ├── quality/                   # 测试文档
│   ├── README.md                  # 文档索引
│   ├── TECH-STACK-COMPARISON.md   # 技术栈对比
│   └── QUICK-START.md             # 本文件
│
├── src/                           # 🎨 前端代码（React）
│   ├── components/                # React 组件
│   │   ├── sessions/              # S1: 会话列表
│   │   ├── graph/                 # S2: 图形化地图
│   │   ├── detail/                # S3: 详情面板
│   │   ├── editor/                # S4: 编辑器
│   │   ├── dialogs/               # S5: 对话框
│   │   └── search/                # S6: 搜索过滤
│   ├── stores/                    # Zustand 状态管理
│   ├── hooks/                     # React Hooks
│   ├── services/                  # 服务层
│   └── App.tsx                    # 应用入口
│
├── src-tauri/                     # 🦀 后端代码（Rust）
│   ├── src/
│   │   ├── main.rs                # Tauri 入口
│   │   ├── commands/              # Tauri 命令处理器
│   │   ├── domain/                # 领域模型
│   │   ├── infrastructure/        # 基础设施层
│   │   │   ├── vault/             # 文件系统管理
│   │   │   ├── deepseek/          # DeepSeek API
│   │   │   └── canvas/            # Canvas 生成
│   │   └── services/              # 业务服务
│   └── Cargo.toml                 # Rust 依赖
│
├── package.json                   # 前端依赖
├── tsconfig.json                  # TypeScript 配置
├── tailwind.config.js             # Tailwind 配置
└── README.md                      # 项目 README
```

---

## 🎯 核心概念速查

### 三项核心原则（不可动摇）

1. **Markdown 是唯一事实来源**
   - 所有数据保存为 Markdown + YAML frontmatter
   - 用户可以直接编辑
   - 即使应用卸载也能使用

2. **DeepSeek 只生成受约束的数据**
   - 模型不直接写文件
   - 所有输出经过 Schema 校验
   - 来源 ID 必须真实存在

3. **Canvas 只是可再生的展示结果**
   - 按需生成，只读快照
   - 版本化保存，不覆盖旧版
   - 不是实时编辑数据源

### 数据结构

```typescript
// 学习会话
interface LearningSession {
  id: string;
  title: string;
  rootNodeId: string;
  status: "active" | "organized" | "archived";
}

// 学习节点
interface LearningNode {
  id: string;
  sessionId: string;
  parentId: string | null;  // 树结构，单父节点
  
  question: string;
  answerMarkdown: string;
  
  questionType: "root" | "prerequisite" | "clarification" | "deepening" | "application" | "challenge";
  learningStatus: "todo" | "exploring" | "understood" | "uncertain";
  generationStatus: "draft" | "generating" | "ready" | "failed";
}
```

### 核心流程

```
用户提问
  ↓
创建草稿节点（draft）
  ↓
构建祖先上下文（只继承父链，不含兄弟）
  ↓
调用 DeepSeek API（generating）
  ↓
保存回答到 Markdown（ready）
  ↓
用户可继续从任意节点创建分支
  ↓
整理学习：生成学习顺序、核心认识、未解决问题
  ↓
生成 Canvas 快照
```

---

## 🔥 开始第一个任务

### 新人首选：G0-02 创建 Tauri + React 最小项目

**任务描述**：使用 `create-tauri-app` 创建最小可运行的项目

**步骤**：

1. **创建项目**
```bash
npm create tauri-app@latest
# 选择：
# - Framework: React
# - Language: TypeScript
# - Package manager: npm
```

2. **启动开发模式**
```bash
npm run tauri dev
```

3. **验证通过标准**
   - 窗口成功打开
   - 前端显示 React 内容
   - 可以关闭窗口

### 进阶任务：G0-03 验证 Tauri IPC

**任务描述**：验证前端可以调用后端 Rust 函数

**步骤**：

1. **添加 Rust 命令** (`src-tauri/src/main.rs`)
```rust
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}!", name)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

2. **前端调用** (`src/App.tsx`)
```typescript
import { invoke } from '@tauri-apps/api/tauri';

function App() {
  const [greeting, setGreeting] = useState('');
  
  const handleGreet = async () => {
    const result = await invoke<string>('greet', { name: 'Tauri' });
    setGreeting(result);
  };
  
  return (
    <div>
      <button onClick={handleGreet}>Greet</button>
      <p>{greeting}</p>
    </div>
  );
}
```

3. **验证通过标准**
   - 点击按钮后显示 "Hello, Tauri!"
   - 控制台无错误

---

## 📚 学习资源

### 官方文档

- [Tauri 官方文档](https://tauri.app/v1/guides/)
- [Rust 官方教程](https://www.rust-lang.org/learn)
- [React 官方文档](https://react.dev/)
- [Cytoscape.js 文档](https://js.cytoscape.org/)
- [DeepSeek API 文档](https://api-docs.deepseek.com/)

### 推荐视频教程

- [Tauri 入门教程](https://www.youtube.com/results?search_query=tauri+tutorial)
- [Rust 零基础入门](https://www.youtube.com/results?search_query=rust+tutorial+for+beginners)
- [React + TypeScript 进阶](https://www.youtube.com/results?search_query=react+typescript)

### 推荐书籍

- 《Rust 程序设计语言》（官方书籍，免费在线）
- 《React 进阶之路》
- 《深入浅出 TypeScript》

---

## 💬 常见问题

### Q: 我没有 Rust 经验，能参与开发吗？

**A**: 可以！建议：
1. 先学习 Rust 基础语法（1-2 周）
2. 从简单的 Tauri 命令开始（如文件读写）
3. 使用 AI（如 Claude、ChatGPT）辅助编写 Rust 代码
4. 前端开发者可以先专注 React 部分

### Q: 如何快速理解项目架构？

**A**: 按以下顺序：
1. 查看[设计草图](../prototype-design/design/sketches/)，理解 UI
2. 阅读[产品蓝图第六章](./planning/00-product-mvp-blueprint-v0.2-tauri.md#六总体技术架构)，理解架构图
3. 查看[技术栈对比的示例代码](../prototype-design/TECH-STACK-COMPARISON.md#示例代码-1)
4. 运行 G0-02 最小项目，体验 Tauri

### Q: 开发环境配置失败怎么办？

**A**: 常见问题：
1. **Rust 安装失败**：检查网络，使用国内镜像
2. **Tauri dev 启动失败**：检查 Rust 版本（需 1.75+）
3. **npm install 失败**：检查 Node.js 版本（需 24 LTS）

### Q: 如何参与代码贡献？

**A**: 流程：
1. 从 [行动计划](./planning/01-mvp-action-plan-v0.2-tauri.md) 选择一个任务
2. 创建功能分支 (`git checkout -b feature/task-id`)
3. 开发并自测
4. 提交 PR 并请求 review
5. 合并到主分支

### Q: 遇到技术问题找谁？

**A**: 
- **前端问题**：前端负责人（待确认）
- **后端问题**：后端负责人（待确认）
- **架构问题**：技术负责人（待确认）
- **产品问题**：产品负责人（待确认）

---

## 🎉 下一步

完成快速启动后，建议：

1. **加入团队沟通群**（待建立）
2. **完成 G0 阶段任务**
3. **领取第一个开发任务**
4. **参加周例会**（待确定）

---

## 📞 联系方式

- **项目负责人**：待确认
- **技术负责人**：待确认
- **项目仓库**：`D:\projects\graphlearning`
- **文档路径**：`D:\projects\graphlearning\docs`

---

**祝你在 LearnBranch 项目中编码愉快！** 🚀

---

**最后更新**：2026-08-12
**文档版本**：v1.0
**作者**：LearnBranch 开发团队
