# LearnBranch 项目 - P2 阶段任务提示词

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 项目背景
LearnBranch 项目（Tauri + React + Rust 桌面应用）的 P1 阶段（文件系统同步）已完成，包括 57 个测试全部通过。

**项目路径**：
- 主项目：`D:\projects\graphlearning\learn-branch`
- 文档：`D:\projects\graphlearning\docs`
- 规划文档：`D:\projects\graphlearning\docs\planning\01-mvp-action-plan-v0.2-tauri.md`

## 已完成进度

### ✅ P1 阶段：文件系统同步（已完成）
- ✅ 数据模型定义（LearningSession, LearningNode）
- ✅ Markdown + YAML Frontmatter 解析/写入
- ✅ VaultManager 文件系统抽象层
- ✅ 文件监听（notify crate）
- ✅ 文件锁和版本控制（VaultLockManager）
- ✅ 冲突检测和解决（ConflictDetector）
- ✅ 21 个 Tauri Commands（Config, Vault, Session, Node）
- ✅ TypeScript 类型定义（`src/types/index.ts`）
- ✅ 57 个测试全部通过

## 当前任务：P2 阶段 - React UI 核心界面

实现 S1/S2/S3 三个核心界面，使用 Cytoscape.js 渲染交互式树形图。

### P2 任务清单（预计 6-8 人日）

#### P2-01: 搭建应用路由和整体布局
**目标**：建立三栏布局和路由系统

**任务**：
1. 安装依赖：`react-router-dom`, `@tanstack/react-router`（选其一）
2. 创建路由配置：
   - `/` - 欢迎页（未配置 Vault 时）
   - `/sessions` - 会话列表
   - `/session/:id` - 会话详情（对话地图 + 节点详情）
3. 创建布局组件 `MainLayout.tsx`：
   - 左侧边栏（200-250px）：会话列表
   - 中间区域（flex-1）：对话地图
   - 右侧边栏（300-350px）：节点详情面板
4. 创建顶部导航栏 `TopBar.tsx`：
   - 应用标题
   - Vault 路径显示/切换
   - 设置按钮

**验收标准**：
- 三栏布局显示正常，响应式调整
- 路由切换正常
- 基础导航栏显示

**相关文件**：
- `src/App.tsx`
- `src/routes/` - 新建
- `src/layouts/MainLayout.tsx` - 新建
- `src/components/TopBar.tsx` - 新建

---

#### P2-02: 实现 S1 - 会话列表组件
**目标**：显示会话卡片，支持点击打开

**任务**：
1. 创建 `SessionList.tsx` 组件
2. 调用 `invoke('list_sessions')` 加载会话列表
3. 显示会话卡片：
   - 标题
   - 状态徽章（active/organized/archived）
   - 创建时间
   - 节点数量（调用 `invoke('count_nodes', {sessionId})`）
4. 实现点击跳转到会话详情
5. 添加"新建会话"按钮（暂时占位）

**验收标准**：
- 会话列表正确加载并显示
- 点击会话卡片跳转到对话地图
- 状态徽章颜色区分清晰

**相关文件**：
- `src/components/SessionList.tsx` - 新建
- `src/components/SessionCard.tsx` - 新建

---

#### P2-03: 实现 Zustand 状态管理
**目标**：建立全局状态管理

**任务**：
1. 安装依赖：`zustand`, `immer`
2. 创建 `sessionStore.ts`：
   - `sessions: LearningSession[]`
   - `currentSessionId: string | null`
   - `loadSessions()`, `selectSession(id)`
3. 创建 `nodeStore.ts`：
   - `nodes: LearningNode[]`
   - `selectedNodeId: string | null`
   - `loadNodes(sessionId)`, `selectNode(id)`, `updateNode()`
4. 创建 `uiStore.ts`：
   - `sidebarCollapsed: boolean`
   - `filterStatus: LearningStatus[]`
   - `searchQuery: string`

**验收标准**：
- 状态可在组件间共享
- 状态更新触发组件重新渲染
- 使用 immer 简化嵌套更新

**相关文件**：
- `src/stores/sessionStore.ts` - 新建
- `src/stores/nodeStore.ts` - 新建
- `src/stores/uiStore.ts` - 新建

---

#### P2-04: 集成 Cytoscape.js 并实现基础树形渲染
**目标**：显示静态树形图

**任务**：
1. 安装依赖：`cytoscape`, `@types/cytoscape`
2. 创建 `GraphCanvas.tsx` 组件
3. 初始化 Cytoscape 实例：
   ```typescript
   const cy = cytoscape({
     container: containerRef.current,
     layout: { name: 'dagre', rankDir: 'TB' },
     style: [...] // 基础样式
   });
   ```
4. 将 `LearningNode[]` 转换为 Cytoscape 元素格式
5. 实现自动布局（使用 `dagre` 或 `breadthfirst` 布局）

**验收标准**：
- 树形图正确显示节点和边
- 自动布局不重叠
- 根节点在顶部，子节点向下展开

**相关文件**：
- `src/components/GraphCanvas.tsx` - 新建
- `src/utils/cytoscapeUtils.ts` - 新建

---

#### P2-05: 实现节点样式映射
**目标**：不同状态节点显示不同颜色

**任务**：
1. 定义样式映射规则：
   - `learningStatus` → 边框颜色
     - `todo`: 灰色
     - `exploring`: 蓝色
     - `understood`: 绿色
     - `uncertain`: 黄色
   - `questionType` → 节点形状
     - `root`: 圆角矩形
     - `prerequisite`: 菱形
     - `clarification/deepening`: 椭圆
     - `application/challenge`: 六边形
   - `generationStatus` → 填充样式
     - `draft`: 虚线边框
     - `generating`: 动画边框
     - `ready`: 实线边框
     - `failed`: 红色边框
2. 实现动态样式更新
3. 添加节点标签（显示问题摘要，最多 30 字符）

**验收标准**：
- 不同状态节点视觉区分明显
- 样式符合设计规范
- 节点标签清晰可读

**相关文件**：
- `src/utils/cytoscapeStyles.ts` - 新建
- `src/components/GraphCanvas.tsx` - 更新

---

#### P2-06: 实现 S2 - 对话地图主界面
**目标**：完整的交互式树形图

**任务**：
1. 创建 `ConversationGraph.tsx` 组件
2. 集成 `GraphCanvas` 和 `nodeStore`
3. 实现数据加载流程：
   - 从路由参数获取 `sessionId`
   - 调用 `nodeStore.loadNodes(sessionId)`
   - 将节点数据传递给 `GraphCanvas`
4. 实现自动居中和缩放到合适大小
5. 添加工具栏：
   - 缩放控制（+/-）
   - 重置视图
   - 全屏切换

**验收标准**：
- 打开会话后自动加载并显示树形图
- 工具栏按钮功能正常
- 首次加载自动居中

**相关文件**：
- `src/components/ConversationGraph.tsx` - 新建
- `src/components/GraphToolbar.tsx` - 新建

---

#### P2-07: 实现节点交互
**目标**：点击、悬停、拖拽、缩放、平移

**任务**：
1. 实现节点点击：
   - 高亮选中节点
   - 调用 `nodeStore.selectNode(id)`
   - 触发右侧详情面板更新
2. 实现节点悬停：
   - 显示完整问题文本（tooltip）
   - 高亮祖先路径
3. 实现节点拖拽：
   - 拖拽改变节点位置（不改变布局）
4. 实现画布交互：
   - 鼠标滚轮缩放
   - 右键/中键拖拽平移
   - 空白区域点击取消选中
5. 添加键盘快捷键：
   - `Ctrl+0`: 重置视图
   - `Ctrl++/-`: 缩放

**验收标准**：
- 所有交互响应灵敏
- 选中状态视觉反馈明确
- 键盘快捷键正常工作

**相关文件**：
- `src/components/GraphCanvas.tsx` - 更新
- `src/hooks/useGraphInteractions.ts` - 新建

---

#### P2-08: 实现 S3 - 节点详情面板
**目标**：显示节点完整信息和操作按钮

**任务**：
1. 创建 `NodeDetailPanel.tsx` 组件
2. 显示节点信息：
   - 问题文本
   - 回答内容（Markdown 渲染）
   - 元数据：创建时间、更新时间、模型
   - Token 使用量
   - 状态标签
3. 添加操作按钮：
   - 创建分支（暂时占位）
   - 修改状态
   - 编辑问题/回答
   - 删除节点
4. 集成 Markdown 渲染：
   - 安装 `react-markdown`
   - 支持代码高亮
5. 实现空状态（未选中节点时）

**验收标准**：
- 选中节点后详情正确显示
- Markdown 渲染正确
- 操作按钮布局合理

**相关文件**：
- `src/components/NodeDetailPanel.tsx` - 新建
- `src/components/NodeActions.tsx` - 新建
- `src/components/MarkdownRenderer.tsx` - 新建

---

#### P2-09: 实现祖先路径显示
**目标**：显示 Root → A → B → Current

**任务**：
1. 在 `nodeStore` 中添加 `getAncestorPath(nodeId)` 函数
2. 在 `NodeDetailPanel` 顶部显示面包屑导航
3. 实现点击祖先节点跳转选中
4. 添加路径高亮效果（在图中）

**验收标准**：
- 路径显示正确完整
- 点击路径中节点可跳转
- 图中高亮祖先路径

**相关文件**：
- `src/stores/nodeStore.ts` - 更新
- `src/components/AncestorBreadcrumb.tsx` - 新建
- `src/components/NodeDetailPanel.tsx` - 更新

---

#### P2-10: 实现过滤器和搜索
**目标**：按状态过滤和文本搜索

**任务**：
1. 创建 `FilterBar.tsx` 组件（在左侧边栏顶部）
2. 实现状态过滤器：
   - 多选复选框（todo/exploring/understood/uncertain）
   - 实时更新图中显示的节点
3. 实现搜索框：
   - 搜索问题和回答内容
   - 高亮匹配节点
4. 集成 `uiStore` 状态
5. 实现"清除过滤"按钮

**验收标准**：
- 过滤和搜索实时生效
- 过滤后自动重新布局
- 清除过滤恢复全部显示

**相关文件**：
- `src/components/FilterBar.tsx` - 新建
- `src/components/SearchBox.tsx` - 新建
- `src/stores/uiStore.ts` - 更新

---

## 技术要求

### 代码规范
- 遵循 P0/P1 阶段建立的代码规范
- 所有 TypeScript 代码通过 `npm run lint` 和 `npm run type-check`
- 组件使用函数式组件 + Hooks
- 使用 Tailwind CSS 样式（遵循设计系统）
- 适当添加 JSDoc 注释

### 测试要求
- 关键工具函数编写单元测试（Vitest）
- 状态管理逻辑编写测试
- 手动测试所有交互功能

### 性能要求
- 节点数 < 50 时流畅渲染
- 使用 `useMemo`/`useCallback` 优化重渲染
- Cytoscape 样式更新使用批量操作

---

## 退出门（Exit Criteria）

P2 阶段完成标准：
- ✓ 三栏布局完整且响应式
- ✓ 会话列表可浏览和打开
- ✓ 交互式树形图完全可用（点击、悬停、拖拽、缩放）
- ✓ 节点详情面板显示完整信息
- ✓ 祖先路径正确显示
- ✓ 过滤和搜索功能正常
- ✓ 所有 lint 和 type-check 通过
- ✓ 手动测试矩阵通过

---

## 参考资料

### 已实现的 Tauri Commands（可直接调用）
```typescript
// Config
invoke('get_config')
invoke('set_config', { key, value })
invoke('get_vault_path')
invoke('set_vault_path', { path })

// Vault
invoke('init_vault', { path })
invoke('scan_vault')

// Session
invoke('list_sessions')
invoke('get_session', { sessionId })
invoke('create_session', { title })
invoke('update_session', { sessionId, updates })

// Node
invoke('list_nodes', { sessionId })
invoke('get_node', { sessionId, nodeId })
invoke('count_nodes', { sessionId })
invoke('save_node', { sessionId, node })
invoke('delete_node', { sessionId, nodeId })
```

### 类型定义
所有类型定义在 `src/types/index.ts`，包括：
- `LearningSession`
- `LearningNode`
- `SessionStatus`
- `QuestionType`
- `LearningStatus`
- `GenerationStatus`

### 样式指南
遵循 design_sense 中的设计原则：
- 深色主题（#05070C → #1E2636 渐变）
- 流式字体大小（clamp()）
- Grid-first 布局
- 999px 圆角按钮
- CSS 自定义属性（--spacing-*, --color-*）

---

## 执行方式

请从 P2-01 开始，逐步执行所有任务。每完成一个任务：
1. 告诉我验收结果和测试通过情况
2. 提供关键代码片段和文件路径
3. 使用 TodoWrite 工具跟踪进度

如果遇到依赖问题或设计决策，及时提问。
