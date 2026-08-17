# ADR-0001: 采用 Tauri 独立应用架构替代 Obsidian 插件

> 当前适用范围：本文保留选择 Tauri 的架构方向。React 版本、编辑器选型、数据路径和阶段安排属于当时方案，当前实现以 [架构文档](../architecture.md) 和 [ADR-0005](ADR-0005-tauri-primary.md) 为准。

## 状态

**已接受** - 2026-08-12

## 背景

LearnBranch v0.1 计划采用 Obsidian 插件架构，但在查看设计草图后发现：

1. **设计稿要求交互式图形化树形可视化**（Cytoscape.js 风格）
2. Obsidian 插件受限于其 CSS 变量、DOM 结构和沙箱环境
3. 实现图形化 UI 需要引入大型可视化库，增加插件复杂度
4. 产品核心竞争力在于"探索后收敛"的可视化体验

需要决策：是否从 Obsidian 插件转向独立应用架构。

## 决策

**选择 Tauri 2.x 独立应用架构**，理由如下：

### 架构方案

```
Tauri Desktop App (Rust + React)
    ↓ 文件系统读写
Obsidian Vault (Markdown 文件)
    ↑ 可选集成
Lightweight Obsidian Bridge Plugin
```

### 核心技术栈

- **Frontend**: React 18 + TypeScript + Cytoscape.js + Monaco Editor
- **Backend**: Rust + Tokio + serde + reqwest + notify
- **Framework**: Tauri 2.0
- **State**: Zustand
- **Styling**: Tailwind CSS

## 理由

### ✅ 选择 Tauri 的原因

#### 1. UI 完全自由

| 需求 | Obsidian 插件 | Tauri 应用 |
|-----|--------------|-----------|
| 图形化树形可视化 | 需要在受限 DOM 中实现 | ✅ 完全自由使用 Cytoscape.js |
| 自定义样式 | 受限于 Obsidian CSS 变量 | ✅ 完全控制样式 |
| 复杂交互（拖拽/缩放） | 需要适配 Obsidian 事件系统 | ✅ 标准 Web 事件 |
| 动画效果 | 性能受限 | ✅ 可使用 GPU 加速 |

#### 2. 性能优势

- **Rust 后端**：文件 I/O 性能是 Node.js 的 10 倍+
- **无沙箱限制**：可以使用 Web Worker、SharedArrayBuffer
- **原生集成**：系统 API 调用更快
- **内存占用**：Tauri ~50MB vs Electron ~200MB

#### 3. 开发体验

- **标准工具链**：React + Vite，无需学习 Obsidian API
- **热重载**：前端即时刷新，后端快速重编译
- **丰富生态**：完整的 npm 生态和 Rust crates
- **类型安全**：通过 `tauri-specta` 自动生成前后端类型

#### 4. 独立迭代

- **无审核等待**：不依赖 Obsidian 社区插件审核（1-4周）
- **快速修复**：可以即时发布 bugfix
- **自动更新**：Tauri 内置 updater
- **独立品牌**：可以独立推广和营销

#### 5. 数据安全

- **Markdown 为单一数据源**（保持 v0.1 原则）
- **本地优先**：无云端依赖
- **用户控制**：数据完全在用户本地
- **可迁移性**：即使应用卸载，Markdown 仍可用

### ⚠️ Tauri 的权衡

#### 1. 安装复杂度增加

**Obsidian 插件**：
```
Obsidian 设置 → 第三方插件 → 搜索 → 安装 → 启用
```

**Tauri 应用**：
```
下载安装包 (10MB)
    ↓
运行安装程序
    ↓
首次启动选择 Vault 路径
    ↓
配置 API Key
    ↓
（可选）安装 Obsidian 桥接插件
```

**缓解措施**：
- 提供详细图文安装指南
- 自动检测常见 Vault 路径
- Obsidian 桥接插件引导安装主应用

#### 2. 双平台维护成本

需要维护：
1. Tauri 主应用（Rust + React）
2. Obsidian 桥接插件（TypeScript，可选）

**缓解措施**：
- 使用 Monorepo 管理
- 共享类型定义（通过 `tauri-specta`）
- 桥接插件极简（< 50KB）

#### 3. 文件系统并发

**问题**：Tauri App 和 Obsidian 可能同时编辑同一文件。

**缓解措施**：
- 使用文件锁（`fs2` crate）
- 写入前检查文件修改时间
- 检测冲突时提示用户
- 充分测试并发场景

#### 4. 打包分发复杂

需要为 Windows/macOS/Linux 分别打包，且：
- macOS 需要代码签名（$99/年）
- Windows 可能触发 SmartScreen 警告
- 需要配置自动更新服务

**缓解措施**：
- 使用 GitHub Actions 自动构建
- Alpha 阶段跳过代码签名
- 使用 Tauri Updater + GitHub Releases

#### 5. 学习曲线

**如果团队没有 Rust 经验**：
- 需要 +3-4 周学习 Rust 基础
- 需要理解 Tauri IPC 机制
- 需要学习文件系统编程

**缓解措施**：
- 先完成 G0 技术验证
- 使用 AI 辅助编写 Rust 代码
- 在关键路径使用 Rust，非关键部分可用 TypeScript

## 拒绝的备选方案

### 备选方案 1：纯 Obsidian 插件 + Canvas 快照

**描述**：按照 v0.1 原计划，使用文本树形侧栏 + Canvas 快照。

**优点**：
- 开发周期短（5-7周）
- 安装简单（一键安装）
- 无文件并发问题
- 单一维护项目

**拒绝原因**：
- **无法实现设计稿的图形化 UI**（核心需求）
- 文本树形展示用户体验差
- Canvas 快照无法实时交互
- 难以实现拖拽、缩放等交互

### 备选方案 2：Electron + React

**描述**：使用 Electron 代替 Tauri。

**优点**：
- 成熟的生态
- 全 JavaScript/TypeScript
- 无需学习 Rust

**拒绝原因**：
- **打包体积大**（~150MB vs Tauri ~10MB）
- **内存占用高**（~200MB vs Tauri ~50MB）
- 性能不如 Tauri（文件 I/O 慢）
- 启动速度慢

### 备选方案 3：Web 应用 + 本地服务器

**描述**：纯 Web SPA + Node.js 本地服务器。

**优点**：
- 标准 Web 开发
- 无需打包桌面应用

**拒绝原因**：
- 需要后台进程（用户体验差）
- 端口占用问题
- 无法使用系统 API
- 启动流程复杂

## 影响

### 对开发计划的影响

| 项目 | Obsidian 插件 | Tauri 应用 | 差异 |
|-----|--------------|-----------|------|
| 开发周期 | 5-7 周 | 6.5-9 周 | +1.5-2 周 |
| 技术栈 | TypeScript | TypeScript + Rust | 新增 Rust |
| 安装包大小 | N/A | ~10MB | 新增 |
| 维护项目数 | 1 | 2（主应用+桥接插件） | +1 |
| 迭代速度 | 慢（审核） | 快（独立发布） | 提升 |

### 对产品的影响

| 方面 | 影响 |
|-----|------|
| UI/UX | ✅ 显著提升（图形化交互） |
| 性能 | ✅ 显著提升（Rust 后端） |
| 安装体验 | ⚠️ 稍差（需要下载安装） |
| 迭代速度 | ✅ 显著提升（无审核等待） |
| 品牌独立性 | ✅ 显著提升（独立应用） |

### 对团队的影响

**需要新增的技能**：
- Rust 基础语法
- Tauri 框架
- 文件系统编程
- 跨平台打包

**可复用的技能**：
- React + TypeScript
- 状态管理（Zustand）
- API 集成
- 测试框架

## 决策依据

基于以下判断做出此决策：

1. **设计稿是产品核心竞争力**
   - 图形化 UI 是用户的主要交互界面
   - 文本树无法满足"探索后收敛"的可视化需求

2. **Tauri 技术成熟度达标**
   - Tauri 2.0 已稳定发布
   - 社区活跃，文档完善
   - 大量成功案例（VS Code alternatives）

3. **团队可以接受学习成本**
   - AI 辅助可以降低 Rust 学习曲线
   - 6.5-9 周的开发周期可接受
   - 长期收益（性能、迭代速度）大于短期成本

4. **目标用户可以接受独立应用**
   - 技术水平较高（使用 Obsidian + AI）
   - 习惯安装桌面应用
   - 重视产品体验

## 实施路径

### 阶段 1：技术验证（G0）

- 验证 Tauri + Rust + React 工具链
- 验证文件系统读写
- 验证 DeepSeek API 调用
- 验证 Cytoscape.js 集成

### 阶段 2：核心开发（P0-P5）

- P0: Tauri 基础架构
- P1: 文件系统同步
- P2: 图形化 UI 核心
- P3: 分支问答闭环
- P4: 学习会话整理
- P5: Canvas 快照

### 阶段 3：集成与打包（P6-P7）

- P6: Obsidian 桥接插件
- P7: 打包分发准备

### 阶段 4：验证（A0）

- 两周内部 Alpha 测试
- 收集用户反馈
- 评估 go/iterate/stop

## 回顾计划

- **G0 结束**：评估 Rust 学习曲线是否超出预期
- **P2 结束**：评估图形化 UI 是否达到设计稿要求
- **P7 结束**：评估打包和分发是否顺利
- **A0 结束**：评估用户是否接受独立应用模式

如果任一阶段发现重大阻塞问题，需重新评估架构选择。

## 参考资料

- [Tauri 官方文档](https://tauri.app/)
- [Cytoscape.js 官方文档](https://js.cytoscape.org/)
- [v0.1 产品蓝图](../archive/obsidian-plugin-0.1/planning/00-product-mvp-blueprint-v0.1.md)
- [v0.2 Tauri 架构蓝图](../archive/tauri-phase-records/planning/00-product-mvp-blueprint-v0.2-tauri.md)
- [历史设计草图](../archive/prototype-design/design/sketches/)

## 作者

LearnBranch 开发团队

## 批准人

产品负责人（待确认）
