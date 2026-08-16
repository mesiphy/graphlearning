# LearnBranch 文档索引

仓库同时保留当前 Obsidian 发布基线和 Tauri 桌面实验。请先阅读 [ADR-0004](decisions/ADR-0004-repository-tracks.md)，不要把两条轨道的阶段状态混为一谈。

## 当前入口

- [实时项目状态](project-status.md)：以实际代码和门禁为准的完成/未完成清单。
- [根目录 Obsidian 行动计划](planning/01-mvp-action-plan.md)：当前 `0.1.x` 发布基线。
- [Tauri 桌面行动计划](planning/01-mvp-action-plan-v0.2-tauri.md)：`learn-branch/` 实验轨道。
- [架构决策](decisions/)：包含 Markdown、DeepSeek 契约和仓库轨道边界。
- [质量证据](quality/)：阶段验证、人工测试、Alpha 协议和安全审查。
- [对话地图原型规范](design/learnbranch-conversation-map-prototype-spec.md)：交互方向与可用性门禁。

## 状态解释

- 历史蓝图、完成总结和 handoff prompt 会保留当时的架构与任务语境，不自动代表当前代码完成度。
- “完成”必须同时满足当前实现、自动化门禁与相应人工验收；缺少人工证据时应写为“代码完成，待人工闭环”。
- 路线调整先写 ADR，再更新行动计划、项目状态和 CI。

## 开发命令

```powershell
npm run check          # Obsidian 发布基线
npm run check:desktop  # Tauri 桌面实验
npm run check:all      # 全仓库
```
