# LearnBranch 架构决策索引

ADR 记录做出决策时的背景。旧 ADR 不因实现演进而重写历史，但必须标明当前适用范围和被取代关系。

| ADR | 当前状态 | 适用范围 |
| --- | --- | --- |
| [ADR-0001：采用 Tauri 架构](ADR-0001-tauri-architecture.md) | Accepted，历史技术细节以当前代码为准 | Tauri 架构方向 |
| [ADR-0002：Markdown Codec 与磁盘格式](ADR-0002-markdown-codec.md) | Accepted，legacy scope | 根目录旧版 Obsidian 插件 |
| [ADR-0003：DeepSeek API 契约](ADR-0003-deepseek-contract.md) | Accepted，legacy scope | 根目录旧版 Obsidian 插件 |
| [ADR-0004：冻结仓库双轨与发布基线](ADR-0004-repository-tracks.md) | Superseded | 由 ADR-0005 取代 |
| [ADR-0005：Tauri 主线与旧插件维护边界](ADR-0005-tauri-primary.md) | Accepted | 当前仓库优先级、兼容和发布口径 |

## 当前结论

- `learn-branch/` 是主要开发和产品体验轨道。
- 根目录 Obsidian 插件只接受关键缺陷、安全和必要兼容性修复。
- Tauri 与旧插件的现有目录布局不能直接互换，必须隔离使用。
- Tauri 尚未完成分发和 Alpha 验收，不能因成为主线而宣称已可公开发布。

当前实现事实见 [项目状态](../project-status.md) 和 [当前架构](../architecture.md)。

