# Vault 选择功能完整修复总结

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 问题现象

1. **欢迎页面显示**: "Vault selection will be implemented in next iteration"
2. **浏览器中报错**: `Cannot read properties of undefined (reading 'invoke')`
3. **Tauri 应用中报错**: "Failed to select vault folder"
4. **创建新仓库按钮**: 点击无反应

## 根本原因分析

### 问题 1 & 2: 功能未实现 + 错误的启动方式
- `WelcomePage.tsx` 中 vault 选择功能只是一个 TODO
- 用户在浏览器中打开 `http://127.0.0.1:5173/`，而 Tauri API 只在桌面应用中可用

### 问题 3 & 4: 缺少权限配置
- Tauri 2.x 使用严格的权限系统
- `capabilities/default.json` 中缺少 `dialog` 插件的权限
- 没有 `dialog:allow-open` 权限，文件选择对话框无法打开

## 完整修复步骤

### 1. 实现 Vault 选择功能

**文件**: `src/pages/WelcomePage.tsx`

```typescript
import { open } from '@tauri-apps/plugin-dialog';

async function handleSelectVault() {
  try {
    setError(null);
    
    // 打开文件夹选择对话框
    const selected = await open({
      directory: true,
      multiple: false,
      title: 'Select Vault Folder',
    });

    if (selected && typeof selected === 'string') {
      // 保存 vault 路径
      await invoke('set_session_vault_path', { path: selected });
      
      // 跳转到会话列表
      navigate('/sessions');
    }
  } catch (err) {
    console.error('Failed to select vault:', err);
    setError(err instanceof Error ? err.message : 'Failed to select vault folder');
  }
}
```

### 2. 安装依赖

**前端**:
```bash
npm install @tauri-apps/plugin-dialog
```

**后端** (`src-tauri/Cargo.toml`):
```toml
tauri-plugin-dialog = "2"
```

### 3. 注册插件

**文件**: `src-tauri/src/lib.rs`

```rust
.plugin(tauri_plugin_dialog::init())
```

### 4. 配置权限 ⚠️ 关键步骤

**文件**: `src-tauri/capabilities/default.json`

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Capability for the main window",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "opener:default",
    "dialog:default",         // 添加
    "dialog:allow-open"       // 添加
  ]
}
```

## 正确的使用方式

### ✅ 正确启动方式

```bash
cd D:\projects\graphlearning\learn-branch
npm run tauri dev
```

**这会**:
1. 启动 Vite 开发服务器
2. 编译 Rust 后端
3. 自动打开桌面应用窗口
4. 所有 Tauri API 可用

### ❌ 错误启动方式

```bash
npm run dev  # 只启动 Vite
# 然后在浏览器打开 http://127.0.0.1:5173/
```

**问题**:
- Tauri API 不可用（`invoke` 未定义）
- 文件系统访问不可用
- 系统对话框不可用

## 验证测试

### 测试步骤

1. **启动应用**:
   ```bash
   npm run tauri dev
   ```

2. **等待**: 首次编译约 1-2 分钟，后续增量编译 < 5 秒

3. **测试 Vault 选择**:
   - 应用打开显示欢迎页面
   - 点击 "Select Vault Folder"
   - 系统文件夹选择对话框弹出 ✅
   - 选择一个文件夹
   - 自动跳转到会话列表页面 ✅

4. **测试创建新 Vault**:
   - 点击 "Create New Vault"
   - 同样功能（选择空文件夹即可）

### 预期结果

✅ 文件选择对话框正常弹出  
✅ 可以浏览和选择文件夹  
✅ 选择后路径被保存  
✅ 自动跳转到 `/sessions` 页面  
✅ 不再显示错误消息  

## 文件变更清单

### 新增依赖
- `package.json`: `@tauri-apps/plugin-dialog`
- `src-tauri/Cargo.toml`: `tauri-plugin-dialog = "2"`

### 修改文件
1. `src/pages/WelcomePage.tsx` - 实现完整功能
2. `src-tauri/src/lib.rs` - 注册 dialog 插件
3. `src-tauri/capabilities/default.json` - 添加权限

## Tauri 2.x 权限系统说明

### 为什么需要显式权限？

Tauri 2.x 引入了细粒度权限系统，提高安全性：
- 默认情况下，所有插件 API 都被禁用
- 必须在 `capabilities/*.json` 中显式声明权限
- 不同窗口可以有不同权限

### 常见权限模式

```json
{
  "permissions": [
    "core:default",                    // 核心 API
    "dialog:default",                  // Dialog 基础权限
    "dialog:allow-open",               // 允许打开对话框
    "dialog:allow-save",               // 允许保存对话框
    "fs:default",                      // 文件系统基础
    "fs:allow-read-dir",               // 允许读目录
    "fs:allow-write-file"              // 允许写文件
  ]
}
```

### 如何查找需要的权限？

1. 查看插件文档: https://v2.tauri.app/plugin/
2. 查看 `gen/schemas/acl-manifests.json`
3. 运行时错误会提示缺少的权限

## 常见问题 FAQ

### Q: 为什么 "Create New Vault" 和 "Select Vault" 是同一个功能？

A: 在文件系统中，"创建新 Vault" 就是选择一个空文件夹。应用会在选中的文件夹中创建 Markdown 文件。可以提前创建一个空文件夹，然后选择它。

### Q: 能否添加"创建新文件夹"功能？

A: 可以，但需要额外的文件系统权限：
```json
"fs:allow-mkdir"
```
并调用 Tauri 的文件系统 API 创建文件夹。

### Q: 为什么浏览器中不能用？

A: LearnBranch 是 Tauri 桌面应用，依赖：
- 文件系统访问（浏览器中受限）
- 系统原生对话框
- Rust 后端处理
这些功能只在桌面应用中可用。

### Q: 首次启动为什么这么慢？

A: Rust 编译需要时间：
- 首次编译：1-2 分钟（下载并编译所有依赖）
- 后续启动：< 5 秒（增量编译）
- 生产构建：一次性编译，用户直接运行

## 关键经验教训

1. **Tauri 不是 Web 应用**: 必须理解桌面应用和 Web 应用的区别
2. **权限系统很严格**: 每个 API 调用都需要显式权限
3. **从错误消息学习**: Tauri 会明确告诉你缺少什么权限
4. **文档很重要**: 在 README 中清楚说明启动方式

## 后续改进建议

### 1. 添加环境检测

```typescript
// 在 WelcomePage 中
useEffect(() => {
  if (!window.__TAURI__) {
    alert('请使用 Tauri 应用启动，而不是在浏览器中打开');
  }
}, []);
```

### 2. 改进 UI 提示

```tsx
<button onClick={handleSelectVault}>
  📁 Select Existing Folder
</button>
<button onClick={handleSelectVault}>
  ➕ Create New Folder
</button>
<p className="hint">
  Both options let you choose a folder for your learning vault.
  You can create an empty folder beforehand or select an existing one.
</p>
```

### 3. 添加最近使用的 Vault

保存最近 5 个 Vault 路径，快速切换。

### 4. 验证 Vault 完整性

检查选择的文件夹是否可写、是否已经包含会话文件等。

## 状态

✅ **已完全修复并验证**

用户现在可以：
1. 启动 Tauri 桌面应用
2. 选择 Vault 文件夹
3. 开始使用应用

---

**修复时间**: 2026-08-15  
**问题类型**: 功能未实现 + 权限配置缺失  
**优先级**: P0（阻塞性问题）  
**影响范围**: 所有新用户的首次体验  
**测试状态**: ✅ 已验证
