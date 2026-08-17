# LearnBranch 项目结构规范

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 目录结构

```
learn-branch/
├── src/                           # React 前端源码
│   ├── components/                # React 组件
│   │   ├── session/              # 会话相关组件
│   │   ├── graph/                # 图形可视化组件
│   │   ├── node/                 # 节点详情组件
│   │   └── common/               # 通用组件
│   ├── stores/                   # Zustand 状态管理
│   │   ├── sessionStore.ts
│   │   ├── nodeStore.ts
│   │   └── uiStore.ts
│   ├── services/                 # 前端服务层
│   │   └── tauri.ts             # Tauri IPC 封装
│   ├── types/                    # TypeScript 类型定义
│   │   ├── session.ts
│   │   ├── node.ts
│   │   └── config.ts
│   ├── utils/                    # 工具函数
│   ├── hooks/                    # React Hooks
│   ├── styles/                   # 全局样式
│   ├── App.tsx                   # 应用入口组件
│   └── main.tsx                  # React 入口
│
├── src-tauri/                    # Rust 后端源码
│   ├── src/
│   │   ├── main.rs              # 应用入口
│   │   ├── lib.rs               # 库入口
│   │   ├── commands/            # Tauri Commands
│   │   │   ├── mod.rs
│   │   │   ├── session.rs
│   │   │   ├── node.rs
│   │   │   ├── vault.rs
│   │   │   └── ai.rs
│   │   ├── models/              # 数据模型
│   │   │   ├── mod.rs
│   │   │   ├── session.rs
│   │   │   └── node.rs
│   │   ├── services/            # 业务逻辑层
│   │   │   ├── mod.rs
│   │   │   ├── vault_manager.rs
│   │   │   ├── deepseek_client.rs
│   │   │   ├── context_builder.rs
│   │   │   └── organizer.rs
│   │   ├── parsers/             # 文件解析器
│   │   │   ├── mod.rs
│   │   │   └── markdown.rs
│   │   ├── config/              # 配置管理
│   │   │   ├── mod.rs
│   │   │   └── store.rs
│   │   └── utils/               # 工具函数
│   │       └── mod.rs
│   ├── Cargo.toml               # Rust 依赖配置
│   └── tauri.conf.json          # Tauri 配置
│
├── tests/                        # 集成测试
│   ├── e2e/                     # 端到端测试
│   └── fixtures/                # 测试数据
│
├── docs/                         # 项目文档（在 graphlearning/docs）
│
├── .github/                      # GitHub 配置
│   └── workflows/               # CI/CD 工作流
│       └── ci.yml
│
├── package.json                  # Node.js 依赖
├── tsconfig.json                # TypeScript 配置
├── vite.config.ts               # Vite 配置
├── tailwind.config.js           # Tailwind CSS 配置
├── .eslintrc.json               # ESLint 配置
├── .prettierrc                  # Prettier 配置
└── README.md                    # 项目说明
```

## 命名规范

### 前端 (TypeScript/React)
- 组件文件：PascalCase，如 `SessionList.tsx`
- 非组件文件：camelCase，如 `sessionStore.ts`
- 类型定义：PascalCase，如 `type LearningSession = ...`
- 常量：UPPER_SNAKE_CASE，如 `const MAX_NODES = 50`

### 后端 (Rust)
- 文件名：snake_case，如 `vault_manager.rs`
- 结构体：PascalCase，如 `struct LearningSession`
- 函数：snake_case，如 `fn load_session()`
- 常量：UPPER_SNAKE_CASE，如 `const MAX_CONTEXT_LENGTH: usize = 40000`

## 代码组织原则

1. **单一职责**：每个模块专注于一个明确的功能域
2. **依赖方向**：上层依赖下层，避免循环依赖
3. **类型共享**：通过 Serde 在 Rust 和 TypeScript 间共享类型定义
4. **错误处理**：Rust 使用 `Result<T, E>`，前端使用 try-catch
5. **测试位置**：单元测试与源码同目录，集成测试在 `tests/` 目录

## 当前状态

✅ 基础 Tauri 项目已创建
🔄 正在规范化目录结构
⏳ 待添加开发工具配置
