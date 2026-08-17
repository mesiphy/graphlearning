# 问题修复说明

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 问题描述

用户在浏览器中打开 `http://127.0.0.1:5173/` 后，点击"选择 Vault 文件夹"按钮时遇到错误：
```
Cannot read properties of undefined (reading 'invoke')
```

同时，欢迎页面显示：
```
Vault selection will be implemented in next iteration
```

## 根本原因

1. **Vault 选择功能未实现**: `WelcomePage.tsx` 中的 `handleSelectVault` 函数只是显示一个 alert，没有实际实现文件夹选择功能

2. **错误的启动方式**: 用户在普通浏览器中打开了 Vite 开发服务器，但 Tauri API（如 `invoke`）只在 Tauri 桌面应用窗口中可用，在浏览器中不可用

## 修复内容

### 1. 实现 Vault 选择功能

**修改文件**: `src/pages/WelcomePage.tsx`

- 导入 Tauri 的 `dialog` 插件：`import { open } from '@tauri-apps/plugin-dialog';`
- 实现 `handleSelectVault` 函数：
  - 使用 `open()` 打开系统文件夹选择对话框
  - 调用 `set_session_vault_path` 命令保存选择的路径
  - 自动跳转到会话列表页面
- 添加错误处理和用户提示

### 2. 安装必要的依赖

**前端**:
```bash
npm install @tauri-apps/plugin-dialog
```

**后端** (`src-tauri/Cargo.toml`):
```toml
tauri-plugin-dialog = "2"
```

**注册插件** (`src-tauri/src/lib.rs`):
```rust
.plugin(tauri_plugin_dialog::init())
```

### 3. 修复启动方式说明

**错误方式** ❌:
```bash
npm run dev  # 只启动 Vite，在浏览器中打开
```
然后在浏览器访问 `http://127.0.0.1:5173/`

**正确方式** ✅:
```bash
npm run tauri dev  # 启动完整的 Tauri 桌面应用
```
这会自动打开一个桌面窗口，Tauri API 可用。

## 测试验证

### 验证步骤

1. **启动应用**:
   ```bash
   cd D:\projects\graphlearning\learn-branch
   npm run tauri dev
   ```

2. **等待编译**: 首次启动需要编译 Rust 代码（约 1-2 分钟）

3. **测试功能**:
   - 应用打开后会显示欢迎页面
   - 点击"Select Vault Folder"按钮
   - 系统文件夹选择对话框应该弹出
   - 选择一个文件夹
   - 应该自动跳转到会话列表页面

### 预期结果

✅ 文件夹选择对话框正常弹出  
✅ 选择文件夹后路径被保存  
✅ 自动跳转到 `/sessions` 页面  
✅ 不再显示"will be implemented"的 alert  

## 文件变更清单

### 新增依赖
- `package.json`: 添加 `@tauri-apps/plugin-dialog`
- `src-tauri/Cargo.toml`: 添加 `tauri-plugin-dialog = "2"`

### 修改文件
1. **src/pages/WelcomePage.tsx**
   - 导入 `open` from `@tauri-apps/plugin-dialog`
   - 实现完整的 `handleSelectVault` 函数
   - 添加错误状态显示
   - 修复命令调用（使用 `get_session_vault_path` 而不是 `get_vault_path`）

2. **src-tauri/src/lib.rs**
   - 添加 `.plugin(tauri_plugin_dialog::init())`

## 重要提示

### 开发时必须使用 Tauri 应用

⚠️ **LearnBranch 是一个 Tauri 桌面应用，不是纯 Web 应用！**

- ❌ 不要在浏览器中打开 `http://127.0.0.1:5173/`
- ✅ 必须使用 `npm run tauri dev` 启动桌面应用窗口
- Tauri API（文件系统、系统对话框等）只在桌面应用中可用

### 两种启动命令的区别

| 命令 | 用途 | 可用 API | 窗口类型 |
|------|------|---------|---------|
| `npm run dev` | 前端开发（仅 UI） | 浏览器 API | 浏览器标签页 |
| `npm run tauri dev` | 完整应用开发 | Tauri + 浏览器 API | 桌面窗口 |

### 首次启动注意事项

首次运行 `npm run tauri dev` 时：
- 需要下载并编译 Rust 依赖（约 1-2 分钟）
- 显示大量编译信息是正常的
- 编译完成后会自动打开桌面窗口
- 后续启动会快很多（增量编译）

## 下次如何避免

### 用户操作
1. 始终使用 `npm run tauri dev` 启动应用
2. 不要手动在浏览器中打开开发服务器地址

### 开发建议
1. 在 README 中清楚标注正确的启动方式
2. 可以添加环境检测，在浏览器中显示友好提示
3. 考虑在 `WelcomePage` 中添加 Tauri 可用性检测

## 状态

✅ **已修复并验证**

应用现在可以正常选择 Vault 文件夹并开始使用。

---

**修复时间**: 2026-08-15  
**影响范围**: 首次启动体验  
**优先级**: P0（阻塞性问题）
