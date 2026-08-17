# LearnBranch 历史文档归档

> 本目录保存决策、规划、设计和阶段验收的历史快照，不代表当前 Tauri 主线的实现或发布状态。当前事实请从 [文档索引](../README.md) 开始阅读。

## 归档结构

### obsidian-plugin-0.1

根目录旧版 Obsidian 插件的原 README、v0.1 产品/行动计划、P0～P5 质量证据、内部 Alpha 准备材料和安全审查。

这些材料仍可用于关键维护和数据追溯，但旧插件已经不是新功能主线。

### tauri-phase-records

Tauri G0/P3/P4 阶段报告、旧快速开始、一次性 Vault 修复记录、handoff prompts、旧项目结构、v0.2 蓝图和旧阶段行动计划。

其中的文件路径、测试数量、界面布局和下一步安排已经被当前文档取代。

### prototype-design

原型优先计划、旧对话地图规格、HTML 原型、草图、市场调研、A1 门禁和原型生成脚本。

这些设计对应实现前或旧布局阶段；当前采用中央节点详情和右侧紧凑图谱，见 [当前架构](../architecture.md#8-当前界面布局)。

原型生成器保留为 `prototype-design/tools/generate-prototype-sketches.mjs.txt` 只读源码快照，不再作为仓库脚本执行。

## 使用规则

- 不用归档文档证明当前功能已经完成。
- 不根据归档文档执行安装、启动或数据迁移。
- 归档中的价格、模型、依赖版本、目录和测试数不再维护。
- 历史质量证据继续保留原日期和环境，不转写为 Tauri 验收。
- 测试 fixture 中的 Markdown 属于自动化输入，不在本归档范围。

## 当前替代文档

- [快速开始](../getting-started.md)
- [当前开发状态](../project-status.md)
- [当前架构](../architecture.md)
- [开发路线图](../roadmap.md)
- [测试与人工验收](../testing.md)
- [ADR-0005](../decisions/ADR-0005-tauri-primary.md)
