# LearnBranch Tauri 主线路线图

> 更新日期：2026-08-23

路线按风险和依赖排序，不再沿用旧文档中“每个阶段已完成百分比”的口径。只有代码、自动门禁和相应人工证据同时满足时，里程碑才能关闭。

## M1：核心闭环原生验收

状态：已完成。原生验收证据见 [M1 原生闭环验收记录](m1-native-acceptance-2026-08-18.md)。

已完成代码：

- 会话、根问题和分支问题生成。
- 祖先链上下文和 50 节点上限。
- AI 初版回答进入应用数据目录草稿。
- Markdown/实时预览编辑并确认写入 Vault。
- 已保存节点编辑、外部修改冲突保护。
- 非根分支及后代恢复式删除。
- 中央节点详情、右侧图谱、图谱折叠和聚焦模式。
- 会话整理和版本化 Markdown 输出。

关闭条件：

1. Windows 原生窗口使用测试 Key 完成真实 DeepSeek 请求。
2. 根问题和分支都经过“AI 草稿 → 人工修改 → 确认入库”。
3. 编辑冲突、生成失败重试和迟到响应保护经人工验证。
4. 删除带后代的分支并从 `.learnbranch-trash` 验证可恢复文件。
5. 真实会话整理输出通过来源引用检查。
6. 验收证据经过脱敏，不包含 Key、完整笔记正文或完整响应。

## M2：数据与 Obsidian 交付完整性

状态：已完成。实现与原生验收证据见 [M2 数据与 Obsidian 验收记录](m2-data-obsidian-acceptance-2026-08-18.md)。

任务：

- 在 Rust 主线实现标准 JSON Canvas 1.0 导出。
- 生成确定性节点布局、父子边和指向 Markdown 的文件节点。
- 版本化输出 Canvas，不覆盖用户修改过的旧快照。
- 设计并实现旧插件目录到 Tauri 平铺目录的只读扫描、预览和导入。
- 导入前强制备份，遇到未知 Schema、重复 ID 或损坏树时停止，不猜测写入。
- 为导入建立 fixture、回滚和幂等测试。

关闭条件已满足：Canvas 已在隔离 Vault 的 Obsidian 1.9.10 中打开；旧插件 fixture 经预览、备份后成功导入；重复导入保持幂等，未知 Schema、重复 ID、损坏树和中途失败均不会改写源数据。

## M3：Windows GitHub Alpha 分发准备

状态：进行中。Windows 当前用户 NSIS 技术链路已通过，证据见 [M3 Windows 分发验收记录](m3-windows-distribution-acceptance-2026-08-19.md)。近期交付目标改为 GitHub 上的 unsigned Windows Pre-release；生产受信任签名不再是 M3 关闭条件。

优先顺序：

1. Windows 安装包、QA 签名技术链、干净安装和卸载。已完成。
2. 配置迁移、凭据库行为、冷启动、升级和降级阻断验证。已完成。
3. 强制终止后的 Vault/草稿恢复演练。已完成。
4. 将 M1～M3 实现、Windows 脚本、验收证据和两个原型纳入版本控制。
5. 为旧插件和桌面应用拆分 `plugin-v*`、`desktop-v*` 标签及发布工作流。
6. 从桌面标签生成未签名 NSIS、构建 manifest 和 SHA-256 文件，并创建 GitHub Pre-release。
7. 从 GitHub 下载后复验哈希、安装、升级、卸载和外部 Vault 数据保留。
8. 选择并加入开源许可证；在此之前只能称为“源码公开准备”，不能称为已开源。

未签名安装包必须在文件名、Release 标题和说明中明确标注 Alpha/unsigned，并告知用户 Windows Defender SmartScreen 可能显示未知发布者。用户应先核对随 Release 提供的 SHA-256，再自行决定是否安装。

关闭条件：`desktop-v*` 标签能从干净检出生成 GitHub Windows Pre-release；Release 同时包含唯一 NSIS、manifest 和 SHA-256；下载后的产物通过实际安装与数据保留回归；许可证已经明确。

生产代码签名、自动更新、macOS、Linux 和 Windows ARM64 后移，不阻塞 M4。

## 设计探索原型

以下两个原型都保留并纳入版本控制：

- `learn-branch/prototype/`：较完整的英文交互线框探索。
- `learn-branch/prototype-s1-s6/`：S1～S6 中文交互流程探索。

它们是静态设计资产，不进入 Tauri 生产构建、不读取用户数据，也不计为已经交付的产品功能。后续界面改版应先明确采用哪个原型中的具体设计决策，不能把两套原型同时当作实现规范。

## M4：Tauri Windows Alpha

状态：未开始。

- 重新制定 Tauri 首次使用、可用性和数据安全协议。
- 招募 5～8 名目标用户进行两周使用。
- 验证用户能否独立配置 Vault、创建分支、审核 AI 草稿、整理并回到 Obsidian 阅读。
- 首轮支持范围固定为 Windows 11 x64 和当前用户 NSIS；macOS、Linux、Windows ARM64 不纳入本轮结论。
- 记录未签名安装包的 SmartScreen 阻力，但不把“没有任何提示”作为 Alpha 成功条件。
- 汇总去标识化结果后决定公开发布或继续修正。

旧插件的 A0 模板和历史 Alpha 准备记录不能替代该阶段。

## M5：可选集成与后续能力

只有 M1～M4 的结果证明有必要时再排期：

- Windows 生产代码签名与 RFC 3161 时间戳。
- 自动更新、发布通道和坏版本回滚。
- macOS、Linux 和 Windows ARM64 原生分发。
- 轻量 Obsidian Bridge 或 URL Protocol。
- 多 AI Provider。
- 流式输出。
- 更大图谱的性能优化。
- 移动端或协作能力。

## 旧插件维护策略

根目录插件只接受：

- 可能导致用户笔记损坏或丢失的问题；
- Secret 泄漏、路径穿越等安全问题；
- Obsidian 必要兼容性修复；
- 为读取既有数据必须修复的严重缺陷。

普通体验改进和新产品功能进入 Tauri，不再双线实现。
