# LearnBranch 技术栈对比与选择指南

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

本文档详细对比了三种可行的技术方案，帮助理解为什么选择 Tauri 架构。

## 方案总览

| 维度 | Obsidian 插件 | Tauri 应用 | Electron 应用 |
|-----|--------------|-----------|--------------|
| **开发语言** | TypeScript | TypeScript + Rust | TypeScript |
| **UI 框架** | Obsidian Components | React | React |
| **后端** | Obsidian API | Rust | Node.js |
| **打包体积** | N/A | ~10MB | ~150MB |
| **内存占用** | 依赖 Obsidian | ~50MB | ~200MB |
| **启动速度** | 即时 | <1s | 2-3s |
| **安装方式** | Obsidian 内一键安装 | 独立安装程序 | 独立安装程序 |
| **开发周期** | 5-7 周 | 6.5-9 周 | 6-8 周 |
| **学习曲线** | 中（Obsidian API） | 高（Rust + Tauri） | 低（纯 JS） |
| **性能** | 中 | 高 | 中 |
| **UI 自由度** | 低 | 高 | 高 |
| **迭代速度** | 慢（需审核） | 快（独立发布） | 快（独立发布） |

---

## 方案一：Obsidian 插件（已弃用）

### 技术栈

```typescript
// 前端
- TypeScript 5.x
- Obsidian API (Plugin, ItemView, Modal)
- 原生 DOM 操作
- Obsidian CSS 变量

// 后端
- Obsidian Vault API
- requestUrl (HTTP)
- SecretStorage

// 构建
- esbuild
- npm
```

### 架构图

```
┌─────────────────────────────────┐
│     Obsidian Application        │
│  ┌───────────────────────────┐  │
│  │  LearnBranch Plugin       │  │
│  │  ├─ Learning Navigator    │  │
│  │  ├─ Command Handlers      │  │
│  │  ├─ DeepSeek Client       │  │
│  │  ├─ Session Repository    │  │
│  │  └─ Canvas Writer         │  │
│  └───────────────────────────┘  │
│               ↓                 │
│  ┌───────────────────────────┐  │
│  │     Obsidian Vault API    │  │
│  └───────────────────────────┘  │
└─────────────────────────────────┘
             ↓
    Markdown Files in Vault
```

### 优点

✅ **安装简单**
- 用户只需在 Obsidian 插件市场搜索安装
- 一键启用，无需额外配置
- 与 Obsidian 完美集成

✅ **开发成熟**
- Obsidian API 文档完善
- 大量插件可参考
- 社区支持活跃

✅ **低维护成本**
- 单一项目
- 无打包分发问题
- 无跨平台兼容性问题

✅ **用户熟悉度高**
- 目标用户都是 Obsidian 用户
- 符合 Obsidian 使用习惯
- 无需学习新应用

### 缺点

❌ **UI 受限严重**
- 必须使用 Obsidian 的 CSS 变量
- 无法实现自定义图形化 UI
- 文本树形展示体验差
- 无法使用 Cytoscape.js 等大型可视化库

❌ **性能瓶颈**
- 受 Obsidian 插件沙箱限制
- 无法使用 Web Worker
- 大量节点渲染卡顿
- Canvas 操作依赖 Obsidian API

❌ **迭代速度慢**
- 每次更新需等待社区审核（1-4周）
- 无法快速修复紧急 bug
- 无法进行 A/B 测试
- 版本更新依赖 Obsidian 更新机制

### 示例代码

```typescript
// Learning Navigator 侧栏（文本树形）
export class LearningNavigatorView extends ItemView {
  getViewType() {
    return 'learning-navigator';
  }

  async onOpen() {
    const container = this.containerEl.children[1];
    container.empty();
    
    // 只能用文本和 ASCII 字符表示树
    container.createEl('div', { text: '● Root Question' });
    container.createEl('div', { text: '  ├─ ● Branch 1' });
    container.createEl('div', { text: '  │   └─ ○ Sub-branch' });
    container.createEl('div', { text: '  └─ ? Branch 2' });
  }
}
```

### 为什么弃用

**核心原因**：设计稿要求图形化交互式树形可视化，插件架构无法实现。

具体问题：
1. 无法使用 Cytoscape.js（bundle 太大，性能差）
2. 文本树形展示无法满足"探索后收敛"的可视化需求
3. 无法实现节点拖拽、缩放、平移等交互
4. Canvas 快照无法实时交互

---

## 方案二：Tauri 应用（当前选择）⭐

### 技术栈

```typescript
// 前端
- React 18
- TypeScript 5.x
- Cytoscape.js (图形可视化)
- Monaco Editor (代码编辑)
- Zustand (状态管理)
- Tailwind CSS
- @tanstack/react-query

// 后端
- Rust
- Tauri 2.x
- Tokio (异步运行时)
- serde (序列化)
- reqwest (HTTP)
- notify (文件监听)
- gray_matter (Markdown 解析)

// 构建
- Vite
- Cargo
```

### 架构图

```
┌──────────────────────────────────────────────────────┐
│           LearnBranch Desktop App (Tauri)            │
│  ┌────────────────────────────────────────────────┐  │
│  │          React Frontend Layer                  │  │
│  │  ┌──────────────┐  ┌──────────────┐           │  │
│  │  │ S1: Sessions │  │ S2: Graph    │           │  │
│  │  │ List View    │  │ (Cytoscape)  │           │  │
│  │  └──────────────┘  └──────────────┘           │  │
│  │  ┌──────────────┐  ┌──────────────┐           │  │
│  │  │ S3: Detail   │  │ S4: Editor   │           │  │
│  │  │ Panel        │  │ (Monaco)     │           │  │
│  │  └──────────────┘  └──────────────┘           │  │
│  │                                                │  │
│  │  State: Zustand Stores                        │  │
│  └────────────────┬───────────────────────────────┘  │
│                   │ Tauri IPC                        │
│  ┌────────────────┴───────────────────────────────┐  │
│  │          Rust Backend Layer                    │  │
│  │  ┌──────────────────────────────────────────┐ │  │
│  │  │ Tauri Command Handlers                   │ │  │
│  │  ├──────────────────────────────────────────┤ │  │
│  │  │ • VaultManager (file I/O)                │ │  │
│  │  │ • DeepSeekClient (HTTP)                  │ │  │
│  │  │ • SessionRepository                      │ │  │
│  │  │ • CanvasWriter                           │ │  │
│  │  └──────────────────────────────────────────┘ │  │
│  └────────────────────────────────────────────────┘  │
└───────────────────┬──────────────────────────────────┘
                    │ File System I/O
           ┌────────┴────────┐
           ↓                 ↓
    Obsidian Vault    Optional: Obsidian
    (Markdown)        Bridge Plugin
```

### 优点

✅ **UI 完全自由**
- 完整实现设计稿的图形化 UI
- Cytoscape.js 专业级图形可视化
- 支持节点拖拽、缩放、平移、动画
- 不受任何框架限制

✅ **性能卓越**
- Rust 后端文件 I/O 速度 10 倍+
- 无沙箱限制，可用 Web Worker
- 大规模节点渲染流畅
- 内存占用仅 ~50MB

✅ **独立迭代**
- 无需等待社区审核
- 可即时发布 bugfix
- 支持自动更新
- 独立品牌推广

✅ **跨平台**
- Windows/macOS/Linux 一套代码
- 打包体积小（~10MB）
- 原生系统集成

✅ **数据安全**
- Markdown 为单一数据源
- 完全本地化
- 即使卸载仍可用

### 缺点

⚠️ **安装复杂度高**
```
下载安装包 (10MB)
  ↓
运行安装程序
  ↓
首次启动配置 Vault 路径
  ↓
配置 API Key
```

**缓解**：详细安装指南 + 自动检测 Vault

⚠️ **学习曲线陡峭**
- 需要学习 Rust（如果没有经验）
- 需要理解 Tauri IPC 机制
- 文件系统编程复杂

**缓解**：
- G0 阶段技术验证
- AI 辅助编写 Rust 代码
- 关键路径才用 Rust

⚠️ **双平台维护**
- 主应用（Tauri）
- 桥接插件（Obsidian，可选）

**缓解**：
- Monorepo 管理
- 桥接插件极简（< 50KB）

⚠️ **文件并发问题**
- Tauri App 和 Obsidian 可能同时编辑文件

**缓解**：
- 文件锁（fs2 crate）
- 版本检查
- 冲突提示

⚠️ **打包分发复杂**
- 需为 Windows/macOS/Linux 分别打包
- macOS 需要代码签名（$99/年）
- Windows 可能触发 SmartScreen

**缓解**：
- GitHub Actions 自动构建
- Alpha 阶段跳过签名

### 示例代码

**前端 - 图形化树形可视化**

```typescript
// ConversationGraph.tsx
import CytoscapeComponent from 'react-cytoscapejs';

export function ConversationGraph({ nodes }: Props) {
  const elements = useMemo(() => {
    const cyNodes = nodes.map(node => ({
      data: {
        id: node.id,
        label: node.question.slice(0, 30),
        status: node.learningStatus
      }
    }));
    
    const cyEdges = nodes
      .filter(n => n.parentId)
      .map(n => ({
        data: { source: n.parentId, target: n.id }
      }));
    
    return [...cyNodes, ...cyEdges];
  }, [nodes]);
  
  return (
    <CytoscapeComponent
      elements={elements}
      layout={{ name: 'breadthfirst', directed: true }}
      style={{ width: '100%', height: '100%' }}
      stylesheet={[
        {
          selector: 'node',
          style: {
            'background-color': (ele) => getNodeColor(ele.data('status')),
            'label': 'data(label)',
            'shape': 'ellipse'
          }
        }
      ]}
    />
  );
}
```

**后端 - 文件系统管理**

```rust
// vault_manager.rs
use notify::{Watcher, RecommendedWatcher};
use tokio::fs;

pub struct VaultManager {
    vault_path: PathBuf,
    watcher: Option<RecommendedWatcher>,
}

impl VaultManager {
    pub async fn load_session(&self, session_id: &str) -> Result<LearningSession> {
        let session_file = self.vault_path
            .join("AI Learning/Sessions")
            .join(session_id)
            .join("session.md");
        
        let content = fs::read_to_string(&session_file).await?;
        let session = self.parse_markdown(&content)?;
        
        Ok(session)
    }
    
    pub async fn save_node(&self, node: &LearningNode) -> Result<()> {
        let node_path = self.get_node_path(&node.session_id, &node.id);
        let markdown = self.serialize_node(node)?;
        
        // 使用文件锁避免并发写入
        let file = File::create(&node_path)?;
        file.lock_exclusive()?;
        file.write_all(markdown.as_bytes())?;
        file.unlock()?;
        
        Ok(())
    }
}
```

**Tauri IPC - 前后端通信**

```typescript
// Frontend: hooks/useSession.ts
import { invoke } from '@tauri-apps/api/tauri';

export function useSession(sessionId: string) {
  const { data: session } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => invoke<LearningSession>('load_session', { sessionId })
  });
  
  const createBranch = useMutation({
    mutationFn: (params: CreateBranchParams) =>
      invoke('create_branch', params)
  });
  
  return { session, createBranch };
}
```

```rust
// Backend: commands/session.rs
#[tauri::command]
pub async fn load_session(
    session_id: String,
    vault: State<'_, Mutex<VaultManager>>,
) -> Result<LearningSession, String> {
    let manager = vault.lock().unwrap();
    
    manager.load_session(&session_id)
        .await
        .map_err(|e| e.to_string())
}
```

### 为什么选择

**核心理由**：图形化 UI 是产品核心竞争力，Tauri 是唯一能同时满足性能和 UI 需求的方案。

具体优势：
1. ✅ 完整实现设计稿（Cytoscape.js）
2. ✅ Rust 后端性能卓越
3. ✅ 独立迭代，无审核等待
4. ✅ 打包体积小（~10MB）
5. ✅ 数据安全（Markdown 单一数据源）

可接受的权衡：
1. ⚠️ 安装稍复杂（可接受）
2. ⚠️ 学习 Rust（可通过 AI 辅助）
3. ⚠️ 开发周期 +1.5-2 周（可接受）

---

## 方案三：Electron 应用（已拒绝）

### 技术栈

```typescript
// 前端
- React 18
- TypeScript 5.x
- Cytoscape.js
- Monaco Editor

// 后端
- Node.js
- Electron
- fs-extra
- chokidar

// 构建
- Webpack/Vite
- electron-builder
```

### 架构图

```
┌──────────────────────────────────────────┐
│     Electron Application                 │
│  ┌────────────────────────────────────┐  │
│  │     Renderer Process (React)       │  │
│  │  • UI Components                   │  │
│  │  • Cytoscape.js                    │  │
│  └────────────────────────────────────┘  │
│               ↕ IPC                      │
│  ┌────────────────────────────────────┐  │
│  │     Main Process (Node.js)         │  │
│  │  • File System                     │  │
│  │  • DeepSeek API                    │  │
│  │  • Canvas Writer                   │  │
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

### 优点

✅ **技术成熟**
- Electron 生态完善
- 大量成功案例（VS Code, Slack）
- 文档丰富

✅ **开发效率高**
- 全 JavaScript/TypeScript
- 无需学习 Rust
- 前后端共享代码

✅ **UI 自由**
- 完整实现图形化 UI
- 支持所有 Web 技术

### 缺点

❌ **打包体积大**
- 基础包 ~150MB
- 包含完整 Chromium + Node.js

❌ **内存占用高**
- 运行时 ~200MB+
- 多个 Electron 应用更耗资源

❌ **启动速度慢**
- 冷启动 2-3 秒
- 热启动 1-2 秒

❌ **性能不如 Tauri**
- Node.js 文件 I/O 慢
- 内存管理不如 Rust

### 对比 Tauri

| 维度 | Electron | Tauri | 差异 |
|-----|---------|-------|------|
| 打包体积 | ~150MB | ~10MB | **15倍** |
| 内存占用 | ~200MB | ~50MB | **4倍** |
| 启动速度 | 2-3s | <1s | **2-3倍** |
| 文件 I/O | Node.js | Rust | **10倍** |

### 为什么拒绝

**核心原因**：Tauri 在所有方面都优于 Electron，且无显著劣势。

具体对比：
1. ❌ 打包体积大 15 倍
2. ❌ 内存占用高 4 倍
3. ❌ 启动速度慢 2-3 倍
4. ❌ 文件 I/O 性能差 10 倍
5. ✅ 唯一优势是全 JS/TS（学习曲线低）

**结论**：Rust 学习成本远小于 Electron 的性能劣势，Tauri 是明显更优选择。

---

## 技术选型决策矩阵

### 权重设定

| 维度 | 权重 | 理由 |
|-----|------|------|
| UI 自由度 | 30% | 设计稿是产品核心竞争力 |
| 性能 | 25% | 大规模节点渲染必需 |
| 开发效率 | 20% | 影响上市时间 |
| 用户体验 | 15% | 安装和使用流畅度 |
| 维护成本 | 10% | 长期可持续性 |

### 评分对比（满分 10 分）

| 维度 | Obsidian 插件 | Tauri | Electron |
|-----|--------------|-------|----------|
| **UI 自由度** | 3 | 10 | 10 |
| **性能** | 6 | 10 | 7 |
| **开发效率** | 8 | 6 | 9 |
| **用户体验** | 9 | 7 | 7 |
| **维护成本** | 10 | 7 | 8 |
| **加权总分** | **6.5** | **8.3** ⭐ | **8.3** |

### 最终决策

**Tauri 胜出**，原因：
1. 加权总分与 Electron 相同（8.3）
2. 但在关键维度（性能）显著领先
3. 打包体积和内存占用远优于 Electron
4. 长期来看，Rust 技能投资价值更高

---

## 实施路径建议

### 阶段 1：技术验证（G0）1-2 天

**目标**：验证 Tauri + Rust 可行性

**任务**：
- [ ] 安装 Rust 工具链
- [ ] 创建 Tauri + React 最小项目
- [ ] 验证前后端 IPC 通信
- [ ] 验证文件系统读写
- [ ] 验证 DeepSeek API 调用
- [ ] 验证 Cytoscape.js 集成

**退出标准**：所有验证通过，无阻塞性风险

### 阶段 2：核心开发（P0-P5）6-7 周

- P0: Tauri 基础架构（3-4 天）
- P1: 文件系统同步（5-6 天）
- P2: 图形化 UI 核心（6-8 天）
- P3: 分支问答闭环（6-8 天）
- P4: 学习会话整理（4-5 天）
- P5: Canvas 快照（2-3 天）

### 阶段 3：集成与打包（P6-P7）1-1.5 周

- P6: Obsidian 桥接插件（1-2 天）
- P7: 打包分发准备（4-6 天）

### 阶段 4：验证（A0）2 周

- 内部 Alpha 测试
- 收集用户反馈
- 评估 go/iterate/stop

---

## 常见问题 FAQ

### Q1: 为什么不选 Obsidian 插件？

**A**: 设计稿要求图形化交互式树形可视化，插件架构无法实现。文本树形展示无法满足"探索后收敛"的核心体验。

### Q2: Rust 学习成本高，为什么不选 Electron？

**A**: 
1. Tauri 性能远超 Electron（文件 I/O 快 10 倍）
2. 打包体积小 15 倍（10MB vs 150MB）
3. 内存占用低 4 倍（50MB vs 200MB）
4. AI 辅助可以降低 Rust 学习曲线
5. Rust 技能长期价值高

### Q3: 安装复杂度会不会影响用户增长？

**A**: 
1. 目标用户技术水平高（使用 Obsidian + AI）
2. 提供详细安装指南和视频教程
3. 图形化 UI 体验远超安装成本
4. Alpha 测试会验证真实用户反馈

### Q4: 如果 Rust 开发遇到困难怎么办？

**A**: 
1. G0 阶段提前验证技术可行性
2. AI 辅助编写 Rust 代码
3. 关键路径才用 Rust，其他可用 TypeScript
4. 必要时可降级为 Electron（代码大部分可复用）

### Q5: 为什么要开发 Obsidian 桥接插件？

**A**: 
1. 提供右键菜单快速创建分支
2. 一键从 Obsidian 启动主应用
3. 传递选中文字上下文
4. 增强与 Obsidian 的集成体验
5. 可选，不影响核心功能

---

## 总结

**最终选择**：Tauri + Rust + React

**核心理由**：
1. ✅ 唯一能实现设计稿图形化 UI 的高性能方案
2. ✅ Rust 后端性能卓越（10 倍 I/O 速度）
3. ✅ 独立迭代，无审核等待
4. ✅ 打包体积小，内存占用低
5. ⚠️ 学习曲线可通过 AI 辅助缓解
6. ⚠️ 安装复杂度可接受（目标用户技术水平高）

**关键成功因素**：
- G0 阶段验证 Rust 可行性
- P2 阶段验证图形化 UI 达到设计稿要求
- A0 阶段验证用户接受独立应用模式

**风险缓解**：
- 提前技术验证
- 充分文档和测试
- 保持数据格式独立（Markdown）
- 必要时可降级为 Electron

---

**文档版本**：v1.0
**最后更新**：2026-08-12
**作者**：LearnBranch 开发团队
