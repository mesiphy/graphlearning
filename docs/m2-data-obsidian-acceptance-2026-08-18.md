# M2 数据与 Obsidian 验收记录

> 执行日期：2026-08-18
> 环境：Windows、Tauri 原生开发窗口、Obsidian 1.9.10、隔离源目录与测试 Vault
> 结论：M2 关闭条件通过，可以进入 M3。

本记录只保存行为、计数和文件结构证据，不包含用户原始 Vault 路径、API Key 或完整私人笔记。测试数据保存在已忽略的 `.codex_review/` 下，验收结束后已恢复原 Vault 与主题配置并关闭测试进程。

## 交付范围

- Rust 后端从重新校验的 Session/Node Markdown 生成符合 [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/) 的 `nodes`、`edges`、file node、方向和标签字段。
- Canvas 使用稳定 preorder 与 depth 布局；支持最多 50 个节点及可选总结节点；同秒重名追加编号，不覆盖旧快照。
- 导出成功后更新 Session 的 `latestCanvasPath`，元数据写入失败时回滚本次 Canvas。
- 设置页提供旧插件目录选择、只读扫描、导入预览、问题阻断和显式“备份并导入”。
- 导入支持 Vault 根、`AI Learning`、`Sessions`、单会话目录和直接包含会话目录的父目录；导入后写为当前平铺格式。
- 导入前复制并校验源文件备份；目标批次写入失败时回滚新建文件，备份保留；相同源重复导入只返回已导入状态。

## 自动门禁

执行 `learn-branch/` 下的 `npm run check`：

- ESLint、Prettier、TypeScript 全部通过；
- Tauri 前端 13 个测试文件、53 项测试通过；
- Rust 合计 120 项通过，1 项平台 watcher 测试按设计忽略；
- rustfmt、Clippy `-D warnings` 和 `tauri build --no-bundle` 通过；
- release 可执行文件构建成功。

M2 专项自动化覆盖：

- Canvas 确定性内容、版本化文件名、Session 引用、50 节点无重叠和损坏树写前拒绝；
- 导入 IPC camelCase 契约、预览确认交互、问题阻断和导入完成刷新；
- 旧插件 fixture 转换、用户补充与输出保留、源文件不变、重复导入幂等；
- 未知 Schema、重复节点 ID、损坏父子树无目标写入；
- 注入批次中途失败后目标回滚且备份保留。

## 原生 Tauri 验收

| 场景 | 结果 | 脱敏证据 |
| --- | --- | --- |
| 会话 Canvas 导出 | 通过 | 3 个学习节点及最新总结生成 4 个 file node、3 条边；连续两次导出创建独立文件，第二份同秒文件追加 `-2`，Session 指向最新文件。 |
| 旧插件预览 | 通过 | 隔离 fixture 显示 1 个待导入会话、2 个节点、1 个旧输出；未确认前目标目录无导入文件。 |
| 强制备份与导入 | 通过 | 确认后生成 Session、2 个 Node、旧总结副本、导入 marker、备份目录与 manifest；旧用户补充保存在 `## 我的补充`。 |
| 源目录只读 | 通过 | 源目录与备份各 4 个文件，逐路径 SHA-256 完全一致。 |
| 幂等 | 通过 | 导入后重新扫描显示 1 个已导入、0 个待导入，不重复创建 Session、Node 或备份。 |
| 导入会话再次导出 | 通过 | 2 个学习节点及导入总结生成 3 个 file node、2 条边，文件路径均指向实际 Vault 相对路径。 |
| 最小窗口 | 通过 | 960×640 原生窗口的 WebView 为 944×601；页面和设置对话框均 `scrollWidth == clientWidth`，导入入口保持可见。 |

## Obsidian 打开验收

- 使用隔离 Obsidian 用户数据目录打开测试 Vault，没有切换或修改个人 Vault。
- Obsidian 1.9.10 将导入会话的 `.canvas` 识别为 Canvas，活动文件路径与目标文件一致，无解析错误。
- 画布显示 3 个 file node：根节点、子节点和导入总结；显示“应用”和“学习总结”两条有向关系。
- 节点卡片成功加载对应 Markdown 属性与正文，证明 Vault 相对路径可解析。
- 验收后关闭隔离 Obsidian 进程；调试端口和 Tauri/Vite 端口均已释放。

## 数据安全结论

- 导入源目录只读；备份在任何目标写入前完成并经过指纹校验。
- 输入 Schema、ID、时间、树结构、节点上限和目标冲突全部在写入前验证。
- 目标使用 create-new 语义，旧 Canvas 和既有 Session/Node 不会被静默覆盖。
- 导入事务只回滚本批次创建的目标，失败证据备份保留，方便人工恢复和排查。
- 当前工具是单向导入，不提供旧插件与 Tauri 的双向同步；两套应用仍不应并发写同一会话。

下一阶段按 [路线图](roadmap.md) 进入 M3：Windows 分发、签名、干净安装/卸载与配置、凭据和恢复验证。
