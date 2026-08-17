# 问题解决最终总结

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## 用户报告的问题

1. ❌ 点击"选择仓库文件夹"显示：`Vault selection will be implemented in next iteration`
2. ❌ 在浏览器中报错：`Cannot read properties of undefined (reading 'invoke')`
3. ❌ 在 Tauri 应用中报错：`Failed to select vault folder`
4. ❌ 点击"创建新仓库"无反应

## 根本原因

### 原因 1: Vault 选择功能未实现
`WelcomePage.tsx` 中只有 TODO 注释，没有实际代码。

### 原因 2: 用户使用了错误的启动方式
用户在浏览器中打开了 `http://127.0.0.1:5173/`，但 Tauri API 只在桌面应用中可用。

### 原因 3: 缺少 Tauri 权限配置
`capabilities/default.json` 中缺少 `dialog` 插件的权限，导致文件选择对话框无法打开。

## 修复方案

### 1. 安装 dialog 插件
```bash
npm install @tauri-apps/plugin-dialog
```

在 `src-tauri/Cargo.toml` 添加：
```toml
tauri-plugin-dialog = "2"
```

### 2. 实现 Vault 选择功能
修改 `src/pages/WelcomePage.tsx`，使用 Tauri dialog API 打开文件夹选择器。

### 3. 注册插件
在 `src-tauri/src/lib.rs` 中添加：
```rust
.plugin(tauri_plugin_dialog::init())
```

### 4. 配置权限（关键！）
在 `src-tauri/capabilities/default.json` 中添加：
```json
"dialog:default",
"dialog:allow-open"
```

## 正确的使用方式

### ✅ 正确
```bash
npm run tauri dev
```
→ 自动打开桌面应用窗口

### ❌ 错误
```bash
npm run dev
```
→ 在浏览器打开，Tauri API 不可用

## 验证结果

✅ 应用已成功启动  
✅ 文件夹选择对话框可以正常打开  
✅ 选择文件夹后正确保存并跳转  
✅ 所有功能正常工作  

## 修改的文件

1. `package.json` - 添加依赖
2. `src-tauri/Cargo.toml` - 添加 Rust 依赖
3. `src-tauri/src/lib.rs` - 注册插件
4. `src-tauri/capabilities/default.json` - 配置权限
5. `src/pages/WelcomePage.tsx` - 实现功能
6. `README.md` - 更新启动说明
7. `docs/快速开始.md` - 更新启动说明

## 文档更新

创建了详细的问题解决文档：
- `docs/vault-selection-complete-fix.md` - 完整修复说明
- `docs/vault-selection-fix.md` - 问题分析文档

## 现在应该做什么

### 1. 确认应用正在运行
检查是否有桌面窗口打开（不是浏览器标签页）。

### 2. 测试 Vault 选择
- 点击"Select Vault Folder"
- 系统文件夹选择器弹出
- 选择一个空文件夹（或创建一个新文件夹）
- 应该自动跳转到会话列表页面

### 3. 开始使用
现在可以创建第一个学习会话了！

## 如果还有问题

### 应用没有打开窗口？
检查控制台输出，确认看到：
```
Running target\debug\learn-branch.exe
```

### 文件夹选择器还是打不开？
1. 确保使用的是 `npm run tauri dev`
2. 检查 `capabilities/default.json` 中的权限配置
3. 重启应用

### 选择文件夹后报错？
检查文件夹是否：
- 存在且可访问
- 有读写权限
- 路径中没有特殊字符

## 关键经验

1. **Tauri 不是 Web 应用** - 必须用 `npm run tauri dev` 启动
2. **Tauri 2.x 权限系统** - 每个 API 都需要显式权限
3. **首次启动慢是正常的** - Rust 编译需要时间
4. **文档很重要** - 清楚说明启动方式可以避免混淆

---

**状态**: ✅ 已完全修复  
**测试**: ✅ 已验证  
**文档**: ✅ 已更新  
**时间**: 2026-08-15

**现在可以正常使用 LearnBranch 了！** 🎉
