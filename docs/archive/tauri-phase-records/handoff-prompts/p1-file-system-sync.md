# LearnBranch 项目 - P1 阶段任务提示词

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 项目背景
我正在开发 LearnBranch 项目（Tauri + React + Rust 桌面应用），这是一个"对话分支 + 知识收敛"的学习工具。

**项目路径**：
- 主项目：`D:\projects\graphlearning\learn-branch`
- 文档：`D:\projects\graphlearning\docs`
- 规划文档：`D:\projects\graphlearning\docs\planning\01-mvp-action-plan-v0.2-tauri.md`

## 已完成进度

### ✅ G0 阶段：技术栈验证（已完成）
- Tauri IPC 通信验证
- 文件系统读写测试
- DeepSeek API 调用验证

### ✅ P0 阶段：Tauri 基础架构（已完成）
- P0-01: 规范项目结构 ✓
- P0-02: 配置 TypeScript、ESLint、Prettier、Tailwind CSS ✓
- P0-03: 配置 Rust Clippy、rustfmt ✓
- P0-04: 配置 Vite + React 热重载 ✓
- P0-05: 配置 Vitest 和 Rust test ✓
- P0-06: 设置 GitHub Actions CI ✓
- P0-07: 实现应用配置系统（Tauri Store API）✓
- P0-08: 实现加密的 API Key 存储 ✓

**验证命令全部通过**：
```bash
npm run type-check  # TypeScript ✓
npm run lint        # ESLint ✓
npm run test:run    # Vitest ✓
cargo fmt --check   # rustfmt ✓
cargo clippy        # Clippy ✓
cargo test          # 4 tests passed ✓
```

## 当前任务：P1 阶段 - 文件系统同步

请执行 P1 阶段的所有任务，实现 Vault 路径配置、Markdown 解析、文件监听和并发控制。

### P1 任务清单（预计 5-6 人日）

#### P1-01: 定义数据结构
- 定义 `LearningSession` 和 `LearningNode` Rust 结构体
- 添加 Zod Schema 用于前端验证
- 实现序列化/反序列化
- 编写单元测试

#### P1-02: Markdown + YAML Frontmatter 解析器
- 使用 `gray_matter` 或类似 crate 解析 Markdown
- 支持 YAML Frontmatter
- 解析示例节点文件成功

#### P1-03: Markdown + YAML Frontmatter 写入器
- 实现 Markdown 写入功能
- 验证 `parse(render(value))` 保持数据等价

#### P1-04: 实现 VaultManager
- 路径配置功能
- 扫描会话目录
- 加载节点数据
- 测试加载 test-vault 中的会话和节点

#### P1-05: 文件监听
- 使用 `notify` crate 实现文件监听
- 推送 `file-changed` 事件到前端
- 测试文件修改后前端接收事件

#### P1-06: 文件写入并发控制
- 实现文件锁机制
- 版本检查防止覆盖
- 并发写入测试

#### P1-07: 冲突检测和用户提示
- 检测文件冲突
- 弹出对话框提示用户

#### P1-08: 实现 Tauri Commands
- `load_session`：加载会话
- `load_nodes`：加载节点列表
- `save_node`：保存节点
- 前端通过 IPC 读写节点

#### P1-09: 编写测试
- 单元测试覆盖核心路径
- 集成测试验证完整流程

### 退出门（Exit Criteria）
- ✓ 可以选择 Vault 路径并加载会话
- ✓ Markdown 解析和写入可靠
- ✓ 文件监听实时同步
- ✓ 并发控制无数据丢失

### 技术要求
- 遵循 P0 阶段建立的代码规范
- 所有 Rust 代码通过 `cargo clippy` 和 `cargo fmt --check`
- 所有 TypeScript 代码通过 `npm run lint` 和 `npm run type-check`
- 所有测试通过（`cargo test` 和 `npm run test:run`）
- 提交前验证 CI 配置能通过

### 参考资料
- 项目规划：`D:\projects\graphlearning\docs\planning\01-mvp-action-plan-v0.2-tauri.md`（P1 部分）
- 已有配置系统示例：`src-tauri\src\config\store.rs`
- 已有加密工具示例：`src-tauri\src\utils\encryption.rs`

### 执行方式
请从 P1-01 开始，逐步执行所有任务。每完成一个任务，告诉我验收结果和测试通过情况。使用 TodoWrite 工具跟踪进度。
