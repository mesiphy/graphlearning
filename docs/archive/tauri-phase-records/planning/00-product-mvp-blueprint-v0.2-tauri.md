---
document_type: overall-plan
product: LearnBranch
source_version: v0.2-tauri
status: baseline
created: 2026-08-12
updated: 2026-08-12
based_on: v0.1 (Obsidian Plugin)
architecture: Tauri + React + File System Sync
---

> [!NOTE] 架构变更说明
> 本文件基于 [v0.1 产品蓝图](../../obsidian-plugin-0.1/planning/00-product-mvp-blueprint-v0.1.md) 进行架构重构，从 **Obsidian 插件** 转向 **Tauri 独立应用 + 可选 Obsidian 桥接插件** 方案。
> 
> **核心产品定位、MVP 边界和三项核心原则保持不变**，技术架构调整为：
> - Tauri 2.x 桌面应用（Rust 后端 + React 前端）
> - 直接读写 Markdown 文件（文件系统同步）
> - 图形化交互式 UI（Cytoscape.js 树形可视化）
> - 可选的轻量级 Obsidian 桥接插件

> [!IMPORTANT] 时效性复核（2026-08-12）
> DeepSeek 模型与价格、Tauri 2.0 稳定性、Cytoscape.js 版本、React 18 生态已按官方资料复核。技术栈仍可能变化，P0 必须执行真实连接与契约冒烟测试。

# LearnBranch：Tauri 架构产品与 MVP 技术蓝图 v0.2

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 一、核心结论

这款产品的定位保持不变：

> **一个将发散的 AI 学习问答，收敛为可追溯学习主线的桌面应用。**

产品代号仍为 **LearnBranch**，中文可称"学习分支"或"学习脉络"。

### 架构决策变更

从 v0.1 的三项技术决策调整为：

1. **Markdown 是唯一事实来源**（保持不变）：问题、回答、状态和父子关系都保存为普通 Markdown。
2. **独立 Tauri 应用替代 Obsidian 插件**（架构变更）：
   - Rust 后端处理文件 I/O、DeepSeek API、Canvas 生成
   - React 前端实现图形化交互式 UI
   - 直接读写 Obsidian Vault 的 Markdown 文件
3. **可选的 Obsidian 桥接插件**（新增）：提供右键菜单和快速启动，不处理业务逻辑。

### 架构变更理由

| 决策点 | Obsidian 插件 | Tauri 独立应用 | 选择理由 |
|-------|--------------|---------------|---------|
| UI 灵活性 | 受限于 Obsidian CSS 变量和 DOM 结构 | 完全自由，可实现设计稿的图形化 UI | **设计稿要求交互式树形可视化** |
| 性能 | 受 Obsidian 插件沙箱限制 | Rust 原生性能 + Web Worker | 大规模节点渲染更流畅 |
| 开发体验 | Obsidian API 学习曲线 | 标准 React + Vite 工具链 | 更成熟的生态和工具 |
| 迭代速度 | 依赖社区插件审核（1-4周） | 独立发布，即时更新 | 快速修复和功能迭代 |
| 安装复杂度 | 低（Obsidian 内一键安装） | 中（需要下载独立应用） | **可接受的权衡** |
| 维护成本 | 低（单一项目） | 高（主应用 + 桥接插件） | **需要评估** |

**最终选择**：Tauri 独立应用方案，因为图形化 UI 是产品核心竞争力。

---

## 二、产品定位（保持不变）

### 2.1 一句话定位

> **从任何 AI 回答继续深挖，并在探索结束后自动生成学习顺序、核心认识、未解决问题和原始问答回链。**

### 2.2 目标用户

第一版只服务一类明确用户：

> 已经使用 Obsidian，并经常使用大模型学习编程、数学、人工智能、经济学、技术原理等复杂主题的个人学习者。

典型特征：
- 一次学习会连续追问多个派生问题；
- 经常在多个聊天窗口之间切换；
- 已经有 Obsidian 笔记习惯；
- 希望保留 AI 回答，但不愿把所有回答手工重新整理；
- 在意笔记可迁移、可编辑和本地保存；
- 可以接受自己配置 DeepSeek API Key；
- **能够安装和配置独立桌面应用**（新增）。

### 2.3 用户要完成的核心任务（保持不变）

用户完成一次学习后，需要快速回答四个问题：

1. 我这次到底学了什么？
2. 这些知识应该按什么顺序理解？
3. 哪些问题仍然没有解决？
4. 每条结论最初来自哪一次问答？

这四个问题就是 MVP 的产品边界。

---

## 三、最小 MVP 的核心承诺（保持不变）

### 3.1 MVP 核心场景

一次学习会话包含：
- 一个根问题；
- 5～30 个派生问题；
- 一个严格的父子分支树；
- 用户手动标记的问题类型与理解状态；
- 一次"整理本次学习"操作；
- 一份总结 Markdown；
- 一张 Canvas 学习地图。

第一版暂时限制单次会话最多约 50 个学习节点。

### 3.2 必须实现的七项能力

| 能力 | 用户行为 | MVP 验收结果 |
|------|---------|-------------|
| 创建学习会话 | 从当前笔记或空白状态创建主题 | 生成会话目录和根节点 |
| 向 DeepSeek 提问 | 输入根问题或后续问题 | 回答保存为 Markdown |
| 从选中文字创建分支 | 选中回答中的概念并继续提问 | 新节点正确指向父节点 |
| 祖先上下文继承 | 在分支中继续追问 | 只读取根节点到当前节点的路径 |
| 手动学习标记 | 设置问题类型与理解状态 | 状态保存到 frontmatter |
| 整理本次学习 | 点击一次整理按钮 | 生成结构化学习总结 |
| 生成 Canvas 快照 | 在整理完成后生成地图 | `.canvas` 文件可直接打开 |

### 3.3 第一版明确不做（保持不变）

为了验证核心价值，第一版不实现：
- 全 Vault 向量检索；
- Embedding；
- Neo4j 或图数据库；
- 自动同义概念合并；
- 跨会话知识图谱；
- 多 Agent；
- 多模型对比；
- 联网搜索；
- 自动判断"已掌握"；
- 自动生成完整课程；
- 间隔复习；
- 多人协作；
- **实时同步编辑 Canvas**（架构调整后仍不做）；
- DeepSeek 流式输出；
- 独立云端账户体系。

---

## 四、MVP 用户流程

### 4.1 首次使用流程（新增）

```text
用户下载 LearnBranch 安装包
        ↓
安装到系统（Windows/macOS/Linux）
        ↓
首次启动 → 选择 Obsidian Vault 路径
        ↓
配置 DeepSeek API Key
        ↓
（可选）在 Obsidian 中安装桥接插件
        ↓
准备完成，可以开始学习
```

### 4.2 核心学习流程（保持不变，UI 为图形化）

```text
用户打开 LearnBranch 应用
        ↓
点击"创建学习会话"
        ↓
提出根问题
        ↓
DeepSeek 返回回答并保存为节点笔记
        ↓
在图形化树视图中选中一个节点
        ↓
点击"从当前节点创建分支"
        ↓
输入派生问题
        ↓
插件只读取当前节点的祖先路径
        ↓
DeepSeek 回答并创建子节点
        ↓
在节点详情面板标记：问题类型、理解状态
        ↓
重复若干次
        ↓
点击"整理本次学习"
        ↓
生成：
学习顺序
核心认识
未解决问题
偏离主线的分支
来源回链
        ↓
输出 Markdown 总结和 Canvas 快照
        ↓
可在 Obsidian 或 LearnBranch 中打开查看
```

---

## 五、产品界面设计（架构调整）

### 5.1 整体布局

```
┌────────────────────────────────────────────────────────────────┐
│  LearnBranch                                    [-] [□] [×]     │
├────────────┬───────────────────────────────────┬────────────────┤
│            │                                   │                │
│  S1:       │  S2: 对话地图主界面                │  S3: 节点详情   │
│  会话列表   │  (Conversation Map)              │  面板          │
│            │                                   │  (Detail)      │
│  • 12nodes │  ┌─────────────────────────────┐  │                │
│  2hrs ago  │  │   [🔍] [🎯] [👁] [⋮]        │  │  ● Current Node│
│            │  ├─────────────────────────────┤  │  Scaled Dot-  │
│  • 8 nodes │  │                             │  │  Product Attn  │
│  1d ago    │  │     ●─────●─────●           │  │                │
│            │  │     │     │                 │  │  1. Node Note  │
│            │  │     ●     ●─────●           │  │  [Open Note]   │
│            │  │           │                 │  │                │
│  [+ Create]│  │           ●                 │  │  2. Source     │
│            │  │                             │  │  [Open Source] │
│            │  │   交互式树形图（Cytoscape）  │  │                │
│            │  │                             │  │  3. Ancestor   │
│            │  └─────────────────────────────┘  │  Root → A → B  │
│            │                                   │                │
│            │  ● Ready ◐ Exploring ○ Todo     │  4. Create     │
│            │                                   │  Branch        │
│            │                                   │  [New branch]  │
│            │                                   │                │
│            │                                   │  5. Actions    │
│            │                                   │  [Focus] [Add] │
│            │                                   │  [Delete]      │
└────────────┴───────────────────────────────────┴────────────────┘
```

### 5.2 核心界面组件

**S1: 会话首页（Session Home）**
- 会话列表卡片（节点数、更新时间）
- 快速搜索
- 创建新会话按钮
- 设置入口

**S2: 对话地图主界面（Conversation Map Main Interface）**
- **交互式树形可视化**（Cytoscape.js）
  - 节点用圆圈表示，大小根据内容量
  - 连线表示父子关系，箭头指向子节点
  - 节点颜色表示学习状态
  - 鼠标悬停显示问题摘要
  - 点击节点显示详情面板
  - 支持缩放、拖拽、平移
- 工具栏：搜索、过滤、聚焦、布局切换
- 底部状态栏：节点统计、筛选器

**S3: 节点详情面板（Node Detail Panel）**
- 当前节点标题和状态
- 快速操作：
  - 打开节点笔记（跳转到编辑器）
  - 打开来源笔记
  - 查看祖先路径
  - 创建分支
  - 修改状态
  - 删除节点
- 元信息：类型、token 使用量、时间

**S4: 节点笔记编辑器（Node Note Editor）**
- Monaco Editor 或 Quill 富文本编辑器
- Markdown 实时预览
- 自动保存
- 支持图片、公式、代码块

**S5: 创建新分支对话框（Create New Branch Dialog）**
- 分支名称（必填）
- 描述（可选）
- 创建为子节点 / 兄弟节点（单选）
- 确认 / 取消

**S6: 搜索和过滤面板（Search and Filter Panel）**
- 快速搜索节点标题和内容
- 按状态过滤（Ready / Exploring / Todo）
- 按深度过滤（Depth 0-1 / 2-3 / 4+）
- 按日期过滤
- 显示结果数量

### 5.3 命令设计

应用提供以下核心操作：

```text
文件菜单：
- 创建学习会话
- 打开会话
- 选择 Vault 路径
- 导出统计数据
- 退出

编辑菜单：
- 撤销 / 重做
- 复制节点
- 删除节点

视图菜单：
- 显示/隐藏侧边栏
- 全屏模式
- 缩放重置

会话菜单：
- 向当前会话提问
- 从选中节点创建分支
- 修改当前节点状态
- 整理当前学习会话
- 生成 Canvas 快照
- 在 Obsidian 中打开

帮助菜单：
- 使用文档
- 快捷键参考
- 检查更新
- 关于
```

### 5.4 Canvas 的角色（保持不变）

第一版不要让 Canvas 成为实时数据源。

采用：

> **按需生成、只读快照、版本化保存。**

每次整理后生成一个新文件，例如：

```text
learning-map-20260812-153000.canvas
```

---

## 六、总体技术架构

### 6.1 整体架构图

```mermaid
flowchart TB
    subgraph "LearnBranch Desktop App (Tauri)"
        subgraph "Frontend (React)"
            UI["React Components<br/>Sessions / Graph / Detail / Editor"]
            Store["State Management<br/>Zustand Stores"]
            Hooks["Custom Hooks<br/>useVault / useDeepSeek"]
        end
        
        subgraph "Backend (Rust)"
            Commands["Tauri Command Handlers<br/>session / node / deepseek / canvas"]
            Domain["Domain Model<br/>Session / Node / LearningMap"]
            Vault["VaultManager<br/>Load / Save / Watch / Parse"]
            DeepSeek["DeepSeekClient<br/>Chat / Organize / Retry"]
            Canvas["CanvasWriter<br/>Generate JSON Canvas"]
        end
        
        UI --> Store
        Store --> Hooks
        Hooks -->|Tauri IPC| Commands
        Commands --> Domain
        Commands --> Vault
        Commands --> DeepSeek
        Commands --> Canvas
    end
    
    Vault -->|Read/Write| FS["Obsidian Vault<br/>Markdown Files"]
    DeepSeek -->|HTTP| API["DeepSeek API"]
    
    subgraph "Optional: Obsidian"
        Plugin["LearnBranch Bridge Plugin<br/>Right-click Menu / Launch App"]
        OBS["Obsidian App"]
    end
    
    Plugin -.->|URL Protocol| UI
    FS <-.->|Open in Obsidian| OBS
```

### 6.2 技术栈

#### Frontend (React)

| 层级 | 技术选择 | 说明 |
|------|---------|------|
| 框架 | React 18 | 成熟的组件化开发 |
| 语言 | TypeScript 5.x | 类型安全 |
| 构建 | Vite | 快速热重载 |
| 状态管理 | Zustand | 轻量级状态管理 |
| 可视化 | Cytoscape.js | 图形化树形渲染 |
| 编辑器 | Monaco Editor | VS Code 内核 |
| 样式 | Tailwind CSS | 快速开发UI |
| 表单 | React Hook Form + Zod | 类型安全的表单验证 |
| 路由 | TanStack Router | 类型安全路由 |
| 数据获取 | @tanstack/react-query | 异步状态管理 |

#### Backend (Rust)

| 层级 | 技术选择 | 说明 |
|------|---------|------|
| 框架 | Tauri 2.0 | 轻量级桌面应用框架 |
| 运行时 | Tokio | 异步运行时 |
| 序列化 | serde + serde_json + serde_yaml | JSON/YAML 处理 |
| HTTP 客户端 | reqwest | DeepSeek API 调用 |
| 文件监听 | notify | 文件系统变化监听 |
| Markdown | gray_matter | Frontmatter 解析 |
| ID 生成 | uuid | UUID v4 |
| 时间处理 | chrono | 时间戳生成 |
| 错误处理 | anyhow + thiserror | 结构化错误处理 |
| 日志 | tracing + tracing-subscriber | 结构化日志 |

#### Optional: Obsidian Bridge Plugin

| 层级 | 技术选择 | 说明 |
|------|---------|------|
| 语言 | TypeScript | Obsidian API |
| 构建 | esbuild | 快速构建 |
| 体积目标 | < 50KB | 轻量级插件 |

---

## 七、数据存储设计（保持不变）

### 7.1 目录结构

```text
Obsidian Vault/
└── AI Learning/
    └── Sessions/
        └── 2026-08-12-transformer/
            ├── session.md
            ├── nodes/
            │   ├── 01-root-transformer.md
            │   ├── 02-self-attention.md
            │   ├── 03-scaled-dot-product.md
            │   └── 04-positional-encoding.md
            └── outputs/
                ├── learning-summary-20260812-153000.md
                └── learning-map-20260812-153000.canvas
```

**Tauri 应用通过文件系统直接读写这些文件**。

### 7.2 会话数据结构（保持不变）

```ts
export interface LearningSession {
  schemaVersion: 1;
  id: string;
  title: string;
  rootNodeId: string;
  createdAt: string;
  updatedAt: string;
  status: "active" | "organized" | "archived";
  sourceNotePath?: string;
  summaryPath?: string;
  latestCanvasPath?: string;
}
```

### 7.3 学习节点数据结构（保持不变）

```ts
export type QuestionType =
  | "root"
  | "prerequisite"
  | "clarification"
  | "deepening"
  | "application"
  | "challenge";

export type LearningStatus =
  | "todo"
  | "exploring"
  | "understood"
  | "uncertain";

export type GenerationStatus = "draft" | "generating" | "ready" | "failed";

export interface LearningNode {
  schemaVersion: 1;
  id: string;
  sessionId: string;
  parentId: string | null;

  question: string;
  answerMarkdown: string;

  questionType: QuestionType;
  learningStatus: LearningStatus;
  generationStatus: GenerationStatus;

  sourceNotePath?: string;
  sourceExcerpt?: string;

  createdAt: string;
  updatedAt: string;

  model: string;
  thinkingEnabled: boolean;

  requestId?: string;
  lastError?: string;
  attemptCount: number;

  usage?: {
    promptTokens: number;
    completionTokens: number;
    cacheHitTokens?: number;
    cacheMissTokens?: number;
    reasoningTokens?: number;
  };
}
```

### 7.4 数据来源原则（调整）

```text
Markdown + frontmatter = 权威数据（保持不变）
Tauri State (Rust)     = 运行时缓存（新增）
App Config (Tauri)     = 应用设置和 API Key（新增）
Canvas                 = 派生输出（保持不变）
```

**Tauri 应用的配置文件位置**：
- Windows: `%APPDATA%\com.learnbranch.app\config.json`
- macOS: `~/Library/Application Support/com.learnbranch.app/config.json`
- Linux: `~/.config/learnbranch/config.json`

配置内容：
```json
{
  "vaultPath": "/path/to/obsidian/vault",
  "deepseekApiKey": "encrypted-key",
  "defaultModel": "deepseek-v4-flash",
  "lastOpenedSession": "session-id",
  "uiPreferences": {
    "theme": "dark",
    "sidebarVisible": true
  }
}
```

---

## 八、DeepSeek API 集成方案（保持不变）

完全采用 v0.1 的设计：

- 模型选择：`deepseek-v4-flash` 和 `deepseek-v4-pro`
- 普通问答：关闭思考模式
- 整理学习：开启思考模式 + JSON Output
- 请求方式：非流式（MVP 阶段）
- API Key 存储：加密存储在 Tauri 配置文件
- Token 记录：保存到节点元数据
- 超时和重试：与 v0.1 策略一致

**实现差异**：使用 Rust 的 `reqwest` 替代 Obsidian 的 `requestUrl`。

---

## 九、文件系统同步策略（新增）

### 9.1 同步架构

```
Tauri App (Rust)  ←→  File System  ←→  Obsidian (Optional)
     ↓                     ↓                  ↓
  In-Memory Cache    Markdown Files      Live Editing
```

### 9.2 文件监听机制

使用 `notify` crate 监听 Vault 变化：

```rust
use notify::{Watcher, RecommendedWatcher, Event};

// 监听 AI Learning/Sessions 目录
let session_path = vault_path.join("AI Learning/Sessions");

watcher.watch(&session_path, RecursiveMode::Recursive)?;

// 文件变化时推送事件到前端
watcher.on_event(|event| {
    app_handle.emit_all("file-changed", event).ok();
});
```

### 9.3 并发控制策略

**问题**：Tauri App 和 Obsidian 可能同时编辑同一文件。

**解决方案**：
1. **文件锁**：写入时获取独占锁（Windows 必需）
2. **版本检查**：写入前检查文件最后修改时间
3. **冲突提示**：检测到冲突时提示用户选择保留哪个版本
4. **只读模式**：正在编辑时禁止其他应用写入

```rust
use fs2::FileExt;

async fn save_node_with_lock(path: &Path, content: &str) -> Result<()> {
    let file = File::create(path)?;
    file.lock_exclusive()?;  // 获取独占锁
    
    file.write_all(content.as_bytes())?;
    
    file.unlock()?;
    Ok(())
}
```

### 9.4 缓存策略

**内存缓存**：
- 当前会话的所有节点
- 最近访问的 3 个会话
- 文件元数据（路径、修改时间）

**缓存失效**：
- 文件监听到变化
- 用户手动刷新
- 超过 5 分钟未访问

---

## 十、Obsidian 桥接插件设计（新增）

### 10.1 插件职责

轻量级插件（< 50KB），**只负责启动和集成**，不处理任何业务逻辑：

1. 添加右键菜单"在 LearnBranch 中创建分支"
2. 添加 Ribbon 图标快速打开 LearnBranch
3. 注册命令"打开 LearnBranch"
4. 通过 URL Protocol 启动主应用并传递上下文

### 10.2 URL Protocol 设计

```
learnbranch://open?vault=/path/to/vault&context=<base64-encoded-json>
```

上下文示例：
```json
{
  "action": "create-branch",
  "selection": "Scaled Dot-Product Attention",
  "file": "notes/transformer.md"
}
```

### 10.3 插件代码结构

```typescript
export default class LearnBranchBridgePlugin extends Plugin {
  async onload() {
    // 1. Ribbon 图标
    this.addRibbonIcon('brain', '打开 LearnBranch', () => {
      this.launchApp();
    });
    
    // 2. 右键菜单
    this.registerEvent(
      this.app.workspace.on('editor-menu', (menu, editor) => {
        const selection = editor.getSelection();
        if (selection) {
          menu.addItem((item) => {
            item
              .setTitle('在 LearnBranch 中创建分支')
              .setIcon('branch')
              .onClick(() => {
                this.launchApp({
                  action: 'create-branch',
                  selection,
                  file: editor.getFile()?.path
                });
              });
          });
        }
      })
    );
    
    // 3. 命令
    this.addCommand({
      id: 'open-learnbranch',
      name: '打开 LearnBranch',
      callback: () => this.launchApp()
    });
  }
  
  private launchApp(context?: any) {
    const vaultPath = (this.app.vault.adapter as any).basePath;
    const contextParam = context 
      ? `&context=${btoa(JSON.stringify(context))}` 
      : '';
    
    const url = `learnbranch://open?vault=${encodeURIComponent(vaultPath)}${contextParam}`;
    
    // 跨平台启动
    if (process.platform === 'win32') {
      exec(`start ${url}`);
    } else if (process.platform === 'darwin') {
      exec(`open ${url}`);
    } else {
      exec(`xdg-open ${url}`);
    }
  }
}
```

---

## 十一、主要风险与应对（调整）

| 风险 | v0.1 应对 | v0.2 (Tauri) 应对 |
|-----|----------|------------------|
| 整理结果幻觉 | Zod + 集合校验 | **保持不变** |
| 图越来越乱 | 单会话限制、树结构 | **保持不变** + Cytoscape 自动布局 |
| 用户误以为"已掌握" | 理解状态只允许用户修改 | **保持不变** |
| API 成本失控 | 祖先链、字符预算、Flash 默认 | **保持不变** |
| API 延迟 | 关闭普通问答思考模式 | **保持不变** |
| 笔记目录杂乱 | 每个会话独立目录 | **保持不变** |
| Canvas 覆盖用户修改 | 版本化快照 | **保持不变** |
| **文件并发冲突** | N/A（Obsidian API 处理） | **文件锁 + 版本检查 + 冲突提示** |
| **安装复杂度** | N/A（插件一键安装） | **详细安装指南 + 自动检测 Vault** |
| **双平台维护** | N/A（单一插件） | **Monorepo + 共享类型 + 集成测试** |
| Prompt Injection | 材料边界、不启用工具调用 | **保持不变** |
| 数据迁移困难 | schema_version + migration | **保持不变** |

---

## 十二、MVP 之后的技术路线（调整）

### v0.2：提升交互体验

在核心闭环成立后加入：
- DeepSeek 流式输出；
- 自动生成三类候选子问题；
- 节点全文搜索；
- 重新生成回答；
- 分支折叠与展开动画；
- **移动端支持**（Tauri 支持 iOS/Android）；
- 整理前内容预览；
- 单会话 token 统计与成本估算；
- **应用内更新**（Tauri 自动更新）。

### v0.3：从分支树走向概念图

加入：
- 概念抽取；
- 同义概念候选；
- 前置知识关系；
- 本地 Embedding（Rust 高性能）；
- 跨会话相关节点；
- 已有笔记引用；
- 学习地图局部更新；
- **3D 图形可视化**（Three.js）。

### v1.0：形成完整学习系统

加入：
- 跨会话 RAG；
- 概念掌握记录；
- 自我解释测验；
- 练习生成；
- 错误理解记录；
- 间隔复习；
- 长期学习路线；
- DeepSeek Tool Calls；
- 可选多模型 Provider；
- **协作功能**（多人共享学习地图）。

---

## 十三、MVP 验收标准（保持不变）

产品层面满足以下条件，才算完成 MVP：

1. 用户可以从一条 AI 回答中的选中文字创建子问题。
2. 子问题只继承其祖先上下文，不受兄弟分支干扰。
3. 每个问题和回答都保存为可编辑 Markdown。
4. 用户可以手动标记问题类型和学习状态。
5. 一次学习会话可以生成学习顺序、核心认识和未解决问题。
6. 每条模型整理出的结论都能回到一个或多个原始节点。
7. 可以生成可打开的 Canvas 学习地图。
8. API Key 加密存储，不以明文写入配置。
9. API 调用失败不会导致问题或会话丢失。
10. **应用卸载后，所有 Markdown 和 Canvas 仍然可用**（保持数据独立性）。

最重要的核心指标不是回答次数，而是：

> **创建过至少三个分支的用户，有多少会点击"整理本次学习"，并在之后重新打开整理结果。**

---

## 十四、架构优势与劣势

### ✅ 优势

1. **UI 完全符合设计稿**
   - 图形化交互式树形可视化
   - 不受 Obsidian CSS 限制
   - 可以使用成熟的 Cytoscape.js 库

2. **性能优异**
   - Rust 后端处理文件 I/O
   - 大规模节点渲染更流畅
   - 可以使用 Web Worker 优化计算

3. **独立迭代**
   - 不依赖 Obsidian 社区插件审核
   - 可以快速发布 bugfix
   - 用户可以自动更新

4. **数据安全**
   - Markdown 为单一数据源
   - 用户数据完全本地化
   - 即使应用卸载，数据仍然可用

5. **跨平台**
   - Windows/macOS/Linux 一套代码
   - Tauri 打包体积小（~10MB）
   - 内存占用低（~50MB）

### ⚠️ 劣势

1. **安装复杂度增加**
   - 用户需要下载独立应用
   - 首次启动需要配置 Vault 路径
   - macOS 需要授予文件访问权限

2. **双平台维护成本**
   - 需要维护主应用 + 桥接插件
   - 数据格式变化需要两边适配
   - Bug 可能出现在同步层

3. **文件系统并发问题**
   - Tauri App 和 Obsidian 可能同时编辑
   - 需要处理文件锁和冲突
   - Windows 文件锁更容易出现

4. **打包分发复杂**
   - 需要为 3 个平台分别打包
   - macOS 需要代码签名（$99/年）
   - 自动更新需要配置

5. **学习曲线**
   - 团队需要学习 Rust（如果没有经验）
   - Tauri IPC 机制需要理解
   - 文件系统编程更复杂

---

## 十五、最终建议

基于 Tauri 架构的 LearnBranch MVP 应按以下策略执行：

1. **P0-P2**：快速搭建 Tauri 应用骨架 + 文件系统同步 + 核心问答闭环
2. **P3-P4**：实现学习整理和 Canvas 生成
3. **P5**：完成安装包、测试和文档
4. **A0**：两周内部 Alpha 验证

**关键成功因素**：
- Rust 后端的文件同步可靠性
- 图形化 UI 的交互体验
- 安装和配置的用户友好性
- 与 Obsidian 的无缝集成

**核心不可动摇的原则**：

> **Markdown 是事实来源，DeepSeek 只生成受约束的数据，Canvas 只是可再生的展示结果。**

按此架构，可以直接进入 P0 实施阶段。
