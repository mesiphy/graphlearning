# LearnBranch Windows Alpha 发布

> 更新日期：2026-08-23
> 当前目标：公开源码准备 + GitHub Releases 提供未签名 Windows 11 x64 Alpha。

## 发布边界

首轮桌面发布采用当前用户 NSIS 安装器，目标用户是愿意参与早期测试并能理解未签名软件风险的 Windows 11 x64 用户。

本阶段不要求：

- 生产受信任代码签名；
- 自动更新；
- macOS、Linux、Windows 10 或 Windows ARM64 支持；
- Microsoft Store 分发。

生产签名可以改善发布者身份验证，但申请和维护成本不应阻塞 5～8 人的首轮 Alpha。未签名不等于不做安全门禁：发布产物必须来自标签对应的源码提交，通过完整自动检查，并提供可独立核对的 SHA-256。

## 开源许可证前置条件

项目当前仍为 `UNLICENSED`。将仓库设为 public 只会公开阅读源码，不会自动授予复制、修改和分发权。项目所有者必须在首次宣称“开源”前选择许可证、添加根目录 `LICENSE`，并同步根目录与 `learn-branch/package.json` 的 `license` 字段。

许可证选择是法律和社区治理决策，不由构建流程自动决定。

## 标签与产物

- `plugin-v<version>`：旧版 Obsidian 插件。
- `desktop-v<version>`：Windows 桌面应用。

桌面标签版本必须与以下文件一致：

- `learn-branch/package.json`
- `learn-branch/package-lock.json`
- `learn-branch/src-tauri/tauri.conf.json`
- `learn-branch/src-tauri/Cargo.toml`
- `learn-branch/src-tauri/Cargo.lock` 中的应用包

例如当前版本的首个标签为：

```text
desktop-v0.1.0
```

Windows Release 至少包含：

1. 唯一的 `*-setup.exe` NSIS 安装器；
2. `artifact-manifest-<version>.json`；
3. `SHA256SUMS.txt`。

Release 必须使用 Pre-release 状态，并在标题与正文标注 `unsigned Alpha`。

## 自动发布流程

`.github/workflows/release-windows.yml` 在推送 `desktop-v*` 标签后执行：

1. 从标签提交干净检出；
2. 安装根目录和 `learn-branch/` 的锁定依赖；
3. 验证标签与桌面版本一致；
4. 执行 `npm run check:all`；
5. 生成严格未签名的 Windows NSIS；
6. 生成 manifest 和 SHA-256；
7. 创建 GitHub Pre-release，并附上范围和 SmartScreen 提示。

发布后还需从 GitHub 下载三份产物，重新核对 SHA-256，并在隔离 Windows 11 x64 环境回归安装、启动、升级、卸载和外部 Vault 数据保留。GitHub 工作流成功不替代这次下载后验收。

## 用户校验

在安装器与 `SHA256SUMS.txt` 所在目录执行：

```powershell
$installer = Get-ChildItem -Filter 'LearnBranch_*_x64-setup.exe' -File
Get-FileHash -LiteralPath $installer.FullName -Algorithm SHA256
Get-Content -LiteralPath .\SHA256SUMS.txt
```

只有两个值一致，并确认浏览器地址属于 `github.com/mesiphy/graphlearning/releases` 时才继续。

Windows Defender SmartScreen 可能显示“未知发布者”或“Windows 已保护你的电脑”。Release 不承诺消除该提示，也不要求用户绕过组织设备的安全策略。用户不理解或不接受该风险时，应改为从源码运行或等待未来签名版本。

## 回退

安装器禁止旧版本覆盖新版本，因此发现坏版本时不能重新发布相同版本，也不能把更新通道直接指向更低版本。应撤下有问题的 Release，并发布版本号更高、代码回退到稳定实现的新版本。首轮没有自动更新，参与者通过新的 GitHub Release 手动升级。
