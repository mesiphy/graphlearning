# 📚 LearnBranch 可视化改造 - 文档导航

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

> 最后更新：2026-07-30
> 这是所有原型设计文档的索引页面

---

## 🎯 我应该从哪里开始？

### 如果你想立即开始（10 分钟）

👉 **[QUICK-START.md](./QUICK-START.md)** - 立即行动清单

- 10 分钟快速启动
- 三种方案对比
- 今天就能完成的任务

### 如果你想了解完整计划（30 分钟）

👉 **[SUMMARY.md](./SUMMARY.md)** - 完整项目总结

- 项目现状评估
- 核心解决方案
- 4 周执行路线图
- 成本与投资回报

---

## 📁 文档结构

```
docs/design/
│
├─ 🚀 快速启动
│  ├─ QUICK-START.md                    ← 你正在这里！立即开始
│  └─ SUMMARY.md                        ← 完整总结
│
├─ 📖 执行指南
│  ├─ PROTOTYPE-STARTUP-GUIDE.md        ← 零基础 4 周计划
│  ├─ AI-SKETCH-PROMPTS.md              ← AI 生成提示词库
│  └─ sketches/README.md                ← 手绘草图指南
│
├─ 📐 设计规范（参考）
│  ├─ learnbranch-conversation-map-prototype-spec.md
│  ├─ figma-prototype-and-handoff.md
│  └─ visual-conversation-market-review-2026-07.md
│
├─ 📋 产品规划（背景）
│  ├─ 00-product-mvp-blueprint-v0.1.md
│  ├─ 01-mvp-action-plan.md
│  └─ 02-prototype-first-product-design-plan.md
│
├─ ✅ 质量门禁（评审）
│  ├─ alpha-evaluation.md
│  ├─ a1-prototype-usability-and-development-gates.md
│  └─ manual-test-matrix.md
│
└─ 🎨 工作区（你的产出）
   └─ sketches/
      ├─ S1-home.excalidraw              ← 待创建
      ├─ S2-map-main.excalidraw          ← 待创建
      ├─ S3-node-detail.excalidraw       ← 待创建
      ├─ S4-source-states.excalidraw     ← 待创建
      ├─ S5-branch-flow.excalidraw       ← 待创建
      ├─ S6-dense-map.excalidraw         ← 待创建
      ├─ exports/                        ← PNG 导出
      └─ user-tests/                     ← 测试记录
```

---

## 🎯 按角色分类

### 👨‍💻 我是开发者

**必读**：
1. [QUICK-START.md](./QUICK-START.md) - 快速启动
2. [SUMMARY.md](./SUMMARY.md) - 项目总结
3. [AI-SKETCH-PROMPTS.md](./AI-SKETCH-PROMPTS.md) - AI 生成方案

**可选**：
- [PROTOTYPE-STARTUP-GUIDE.md](./PROTOTYPE-STARTUP-GUIDE.md) - 详细教程
- [learnbranch-conversation-map-prototype-spec.md](./learnbranch-conversation-map-prototype-spec.md) - 技术规格

### 🎨 我是设计师

**必读**：
1. [SUMMARY.md](./SUMMARY.md) - 项目背景
2. [learnbranch-conversation-map-prototype-spec.md](./learnbranch-conversation-map-prototype-spec.md) - 交互规格
3. [figma-prototype-and-handoff.md](./figma-prototype-and-handoff.md) - Figma 规范

**可选**：
- [00-product-mvp-blueprint-v0.1.md](../../obsidian-plugin-0.1/planning/00-product-mvp-blueprint-v0.1.md) - 产品蓝图
- [visual-conversation-market-review-2026-07.md](../research/visual-conversation-market-review-2026-07.md) - 市场调研

### 📊 我是产品经理

**必读**：
1. [SUMMARY.md](./SUMMARY.md) - 项目总结
2. [00-product-mvp-blueprint-v0.1.md](../../obsidian-plugin-0.1/planning/00-product-mvp-blueprint-v0.1.md) - 产品蓝图
3. [alpha-evaluation.md](../../obsidian-plugin-0.1/quality/alpha-evaluation.md) - 测试评估

**可选**：
- [a1-prototype-usability-and-development-gates.md](../a1-prototype-usability-and-development-gates.md) - 质量门禁
- [02-prototype-first-product-design-plan.md](../planning/02-prototype-first-product-design-plan.md) - 设计计划

### 🧪 我是测试人员

**必读**：
1. [SUMMARY.md](./SUMMARY.md) - 项目背景
2. [manual-test-matrix.md](../../obsidian-plugin-0.1/quality/manual-test-matrix.md) - 测试矩阵
3. [a0-protocol.md](../../obsidian-plugin-0.1/quality/a0-protocol.md) - 测试协议

---

## 🛠️ 按任务分类

### 任务 1：我想快速看到效果

**路径 A：AI 生成（30 分钟）**
1. 阅读 [AI-SKETCH-PROMPTS.md](./AI-SKETCH-PROMPTS.md)
2. 打开 ChatGPT
3. 复制提示词，生成 6 个草图
4. 下载并保存

**路径 B：手绘草图（3 小时）**
1. 阅读 [sketches/README.md](./sketches/README.md)
2. 打开 Excalidraw
3. 参考指南画 6 个草图
4. 导出 PNG

### 任务 2：我想创建可点击原型

**推荐工具**：Balsamiq（30 天试用）

1. 阅读 [PROTOTYPE-STARTUP-GUIDE.md](./PROTOTYPE-STARTUP-GUIDE.md) Week 2 部分
2. 注册 Balsamiq 试用
3. 基于 Week 1 草图创建可点击页面
4. 添加页面间链接

### 任务 3：我想学习 Figma

**学习路径**：

1. 阅读 [PROTOTYPE-STARTUP-GUIDE.md](./PROTOTYPE-STARTUP-GUIDE.md) Week 3 部分
2. 注册 Figma 免费账号
3. 观看推荐教程（3 小时）
4. 创建基础组件库
5. 参考 [figma-prototype-and-handoff.md](./figma-prototype-and-handoff.md)

### 任务 4：我想执行用户测试

**测试准备**：

1. 阅读 [PROTOTYPE-STARTUP-GUIDE.md](./PROTOTYPE-STARTUP-GUIDE.md) Week 2 部分
2. 准备测试任务卡片
3. 招募 3-5 名测试者
4. 使用测试记录模板
5. 参考 [a0-protocol.md](../../obsidian-plugin-0.1/quality/a0-protocol.md)

### 任务 5：我想批量生成草图

**使用脚本**：

```bash
# 1. 安装依赖
npm install openai

# 2. 设置 API Key
export OPENAI_API_KEY="sk-..."

# 3. 运行脚本
node scripts/generate-prototype-sketches.mjs

# 4. 等待生成完成
# 5. 查看 docs/design/sketches/exports/
```

---

## ⏱️ 按时间分类

### 10 分钟能做什么？

- ✅ 阅读 [QUICK-START.md](./QUICK-START.md)
- ✅ 用 AI 生成 1 个草图
- ✅ 手绘 1 个框架草图
- ✅ 浏览所有文档索引

### 30 分钟能做什么？

- ✅ 阅读 [SUMMARY.md](./SUMMARY.md)
- ✅ 用 AI 生成 6 个草图
- ✅ 手绘 1 个完整草图
- ✅ 找 1 人做快速测试

### 1 小时能做什么？

- ✅ 手绘 2 个完整草图
- ✅ 阅读完整执行指南
- ✅ 设置 Balsamiq 并创建 1 个页面
- ✅ 执行 1 次用户测试

### 1 天能做什么？

- ✅ 完成 Week 1 全部草图（6 个）
- ✅ 找 1-2 人测试并记录
- ✅ 汇总问题并决策下一步
- ✅ 开始 Week 2 可点击原型

---

## 📊 文档状态

| 文档 | 状态 | 完成度 | 最后更新 |
|------|------|--------|----------|
| QUICK-START.md | ✅ 就绪 | 100% | 2026-07-30 |
| SUMMARY.md | ✅ 就绪 | 100% | 2026-07-30 |
| PROTOTYPE-STARTUP-GUIDE.md | ✅ 就绪 | 100% | 2026-07-30 |
| AI-SKETCH-PROMPTS.md | ✅ 就绪 | 100% | 2026-07-30 |
| sketches/README.md | ✅ 就绪 | 100% | 2026-07-30 |
| S1-S6 草图 | ⏳ 待创建 | 0% | - |
| Week 2 可点击原型 | ⏳ 待创建 | 0% | - |
| Week 3 Figma 原型 | ⏳ 待创建 | 0% | - |
| Week 4 测试报告 | ⏳ 待创建 | 0% | - |

---

## 🎯 关键决策点

### 决策 1：选择原型工具（现在）

**选项**：
- [ ] 方案 A：ChatGPT AI 生成（快速，$0.50）
- [ ] 方案 B：Excalidraw 手绘（免费，3-4 小时）
- [ ] 方案 C：API 批量生成（自动，$0.50）

**决策依据**：
- 有 ChatGPT Plus？→ 方案 A
- 完全零成本？→ 方案 B
- 有 API Key 且想批量？→ 方案 C

### 决策 2：是否进入 Week 2（Day 7）

**评估标准**：
- [ ] 完成 6 个草图
- [ ] 至少 1 人能看懂
- [ ] 记录 3+ 个卡点
- [ ] 核心假设被验证

**决策**：
- ✅ 全部通过 → 继续 Week 2
- ⚠️ 部分通过 → 修订后再测
- ❌ 未通过 → 重新设计

### 决策 3：是否学习 Figma（Day 14）

**跳过条件**（任一满足）：
- [ ] Week 2 测试已通过
- [ ] 低保真足够交付
- [ ] 准备直接开发

**学习条件**（任一满足）：
- [ ] 需要更真实的视觉测试
- [ ] 需要交付给其他开发者
- [ ] 计划开源招募设计师

### 决策 4：是否进入开发（Day 28）

**门槛要求**（全部满足）：
- [ ] 核心任务成功率 ≥ 80%
- [ ] 无 P0 未解决问题
- [ ] 笔记区分准确率 ≥ 90%
- [ ] 技术尖峰证明可行
- [ ] 4/5 测试者独立完成

**决策**：
- ✅ 全部达标 → Go（进入开发）
- ⚠️ 部分达标 → Iterate（修复 +2 周）
- ❌ 未达标 → Stop（保留研究）

---

## 🔗 外部资源链接

### 工具

- [Excalidraw](https://excalidraw.com/) - 免费手绘草图工具
- [Wireframe.cc](https://wireframe.cc/) - 免费简单线框图
- [Balsamiq](https://balsamiq.com/) - 专业线框图工具（$9/月，30 天试用）
- [Figma](https://figma.com/) - 高保真原型工具（免费个人版）
- [ChatGPT](https://chat.openai.com/) - AI 生成草图（$20/月 Plus）

### 学习资源

- [Figma for Developers](https://www.youtube.com/watch?v=dXQ7IHkTiMM) - 15 分钟教程
- [Laws of UX](https://lawsofux.com/) - 用户体验原则
- [Obsidian Community](https://obsidian.md/community) - 用户社区

### 参考项目

- [Obsidian Canvas](https://obsidian.md/canvas) - 官方画布功能
- [Logseq Whiteboard](https://github.com/logseq/logseq) - 开源知识图谱
- [Tldraw](https://www.tldraw.com/) - 开源画板库

---

## ✅ 我该做什么？

### 如果你是第一次看到这个项目

1. **[ ] 阅读** [SUMMARY.md](./SUMMARY.md)（30 分钟）
2. **[ ] 选择**一个原型方案（AI / 手绘）
3. **[ ] 开始**第一个草图（S1-home）
4. **[ ] 测试**给 1 个朋友看

### 如果你已经了解项目背景

1. **[ ] 选择**工具（Excalidraw / ChatGPT）
2. **[ ] 参考**对应指南开始画
3. **[ ] 完成** 6 个草图（S1-S6）
4. **[ ] 执行** Week 1 测试

### 如果你已经完成 Week 1

1. **[ ] 评估**是否通过门槛
2. **[ ] 决策**继续 / 修订 / 终止
3. **[ ] 启动** Week 2 可点击原型
4. **[ ] 招募** 3-5 名测试者

### 如果你已经完成 Week 2

1. **[ ] 决定**是否学习 Figma
2. **[ ] 执行** Week 3（如需要）
3. **[ ] 准备** Week 4 测试
4. **[ ] 进行**技术尖峰验证

---

## 🆘 遇到问题？

### 技术问题

- 📖 重读相关文档
- 🔍 搜索 Obsidian 社区
- 💬 提交 GitHub Issue
- 📧 联系项目维护者

### 设计问题

- 📐 查看交互规格文档
- 🎨 参考 Obsidian Canvas
- 👥 咨询设计师朋友
- 🌐 在设计社区提问

### 不知道从哪开始

1. **回到最简单的**：打开 Excalidraw
2. **画一个大框**：代表整个界面
3. **分成几块**：顶栏、主区、侧栏
4. **找 1 个人看**："你觉得这是什么？"

---

## 📝 贡献指南

### 如果你创建了新文档

1. 更新本 INDEX.md
2. 添加到对应分类
3. 更新文档状态表
4. 提交 Pull Request

### 如果你完成了草图

1. 保存到 `sketches/` 目录
2. 导出 PNG 到 `exports/`
3. 更新文档状态
4. 分享测试记录

### 如果你执行了测试

1. 使用测试记录模板
2. 保存到 `user-tests/`
3. 汇总关键发现
4. 更新决策记录

---

## 🎉 快速成就

完成这些里程碑，获得成就感：

- [ ] 🎨 **第一笔**：完成第一个草图
- [ ] 👥 **第一次验证**：1 人看懂你的草图
- [ ] 📋 **Week 1 完成**：6 个草图 + 测试记录
- [ ] 🔗 **可点击原型**：创建交互原型
- [ ] 🎯 **测试通过**：核心任务成功率 ≥ 80%
- [ ] 🚀 **开发就绪**：通过所有门禁

---

## 🚀 现在就开始

**选择一个入口，立即行动：**

1. **快速开始** → [QUICK-START.md](./QUICK-START.md)
2. **完整计划** → [PROTOTYPE-STARTUP-GUIDE.md](./PROTOTYPE-STARTUP-GUIDE.md)
3. **AI 生成** → [AI-SKETCH-PROMPTS.md](./AI-SKETCH-PROMPTS.md)
4. **手绘草图** → [sketches/README.md](./sketches/README.md)

**30 分钟后见！** ⏰

---

**最后更新**：2026-07-30  
**维护者**：LearnBranch 项目组  
**状态**：✅ 就绪，可立即开始
