# LearnBranch 开发继续提示词

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 项目背景

我正在开发 LearnBranch 项目，这是一个基于 Tauri + React + Rust 的桌面应用，用于管理学习对话分支（问答树）。

**项目路径**：`D:\projects\graphlearning\learn-branch`  
**文档路径**：`D:\projects\graphlearning\docs`

## 当前进度

✅ **G0 阶段已完成**（技术栈验证与环境搭建）
- G0-01: Rust 工具链、Tauri CLI、Node.js 24 LTS ✅
- G0-02: Tauri + React 项目创建并运行 ✅
- G0-03: Tauri IPC 验证通过 ✅
- G0-04: 文件系统读写验证通过 ✅
- G0-05: DeepSeek API HTTP 请求验证通过 ✅
- G0-06: ADR-0001 已创建 ✅

## 下一步任务：P0 阶段

**目标**：Tauri 基础架构（预计 3～4 人日）

### P0 任务清单

| ID | 任务 | 验收标准 |
|----|------|---------|
| P0-01 | 规范项目结构：`src/` (React)、`src-tauri/src/` (Rust) | 目录结构符合 Tauri 最佳实践 |
| P0-02 | 配置 TypeScript、ESLint、Prettier、Tailwind CSS | `npm run lint` 和 `npm run type-check` 通过 |
| P0-03 | 配置 Rust Clippy、rustfmt | `cargo clippy` 和 `cargo fmt --check` 通过 |
| P0-04 | 配置 Vite + React 开发环境（热重载） | 修改 React 组件即时刷新 |
| P0-05 | 配置 Vitest（前端）和 Rust test（后端） | 示例测试用例通过 |
| P0-06 | 设置 GitHub Actions CI：lint + test + build | CI 自动运行并通过 |
| P0-07 | 实现应用配置系统（Tauri Store API）| 保存和读取配置文件 |
| P0-08 | 实现加密的 API Key 存储 | Key 加密存储，不以明文出现 |

### P0 退出门

- ✅ 完整的开发环境和工具链
- ✅ CI/CD 流程就绪
- ✅ 配置和密钥管理可用

## 参考文档

- **开发计划**：`D:\projects\graphlearning\docs\planning\01-mvp-action-plan-v0.2-tauri.md`（P0 部分）
- **产品蓝图**：`D:\projects\graphlearning\docs\planning\00-product-mvp-blueprint-v0.2-tauri.md`
- **快速开始**：`D:\projects\graphlearning\docs\QUICK-START.md`

## 执行要求

1. **按任务顺序执行**：P0-01 → P0-02 → ... → P0-08
2. **每完成一个任务**：告诉我验收结果和是否通过
3. **遇到问题**：先尝试解决，如果卡住超过 10 分钟告诉我
4. **配置文件**：所有配置应符合现代最佳实践
5. **代码风格**：保持与现有代码一致

## 开始命令

请从 **P0-01** 开始，逐步执行 P0 阶段所有任务。
