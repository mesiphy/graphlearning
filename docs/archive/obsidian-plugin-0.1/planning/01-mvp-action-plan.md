---
document_type: action-plan
product: LearnBranch
version: v0.1
status: ready-for-execution
created: 2026-07-22
updated: 2026-07-22
baseline: ./00-product-mvp-blueprint-v0.1.md
---

# LearnBranch MVP 具体行动计划

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

本文件把[产品与 MVP 技术蓝图](./00-product-mvp-blueprint-v0.1.md)转换为可排期、可验收、可追踪的研发计划。整体蓝图负责定义“为什么做、做什么”；本文件负责定义“先做什么、交付什么、如何证明完成”。

## 1. 执行结论

LearnBranch 的 MVP 应按一条单向关键路径推进：

```mermaid
flowchart LR
    G0["G0 实施口径冻结"] --> P0["P0 插件基础与 API 连通"]
    P0 --> P1["P1 会话与节点持久化"]
    P1 --> P2["P2 分支问答闭环"]
    P2 --> P3["P3 学习会话整理"]
    P3 --> P4["P4 Canvas 快照"]
    P4 --> P5["P5 可靠性与发布准备"]
    P5 --> A0["A0 两周内部 Alpha"]
    A0 --> D{达到验证门槛?}
    D -->|是| V02["进入 v0.2"]
    D -->|否| R["回到 P2/P3 修正核心闭环"]
```

计划基准如下：

| 项目 | 基准 |
| --- | --- |
| 交付目标 | 可供 5～8 名目标用户连续使用的桌面 Alpha |
| 团队假设 | 1 名熟悉 TypeScript 的全职开发者；有 Obsidian 插件经验时取估算下限 |
| 研发估算 | 24～32 工程人日，约 5～7 个全职开发周 |
| 验证周期 | 研发完成后追加 2 周内部 Alpha |
| 首发平台 | 桌面优先，Alpha 设置 `isDesktopOnly: true`，实现代码保持移动兼容 |
| 核心边界 | 单会话树结构、最多 50 个节点、DeepSeek 单 Provider、非流式请求 |
| MVP 完成条件 | 蓝图中的 10 项产品验收全部通过，并完成 Alpha 去留评审 |
| 估算不包含 | 品牌定名、视觉品牌设计、Obsidian 社区插件审核等待时间、v0.2 功能 |

估算是任务容量基准，不是承诺日期。P0 完成后应依据真实开发环境、Obsidian API 兼容性和 DeepSeek 响应行为校准一次，但不得通过删减数据安全、来源校验或失败恢复来压缩工期。

## 2. 文档分析结论

### 2.1 可以直接继承的部分

原蓝图已经具备开工所需的大部分产品和技术骨架，以下决策无需再次讨论：

- 产品不是通用聊天插件，而是“AI 学习会话编译器”。
- Markdown 与 frontmatter 是唯一事实来源，插件数据库不是学习数据源。
- 会话关系在 MVP 中严格为单父节点树。
- 普通问答只继承根节点到当前节点的祖先路径。
- 理解状态只由用户设置，模型不得替用户判断掌握程度。
- 整理结果必须通过本地 Schema 和来源 ID 集合校验。
- Canvas 是版本化派生快照，不是实时编辑数据源。
- API Key 使用 Obsidian SecretStorage，不进入普通 `data.json`。
- 不建设后端、不做 RAG、不做 Embedding、不做多 Agent、不做遥测。

### 2.2 实施口径补充

原蓝图中有几处尚不足以直接编码或存在前后口径差异。本计划作如下补充；这些补充不改变产品边界。

| 编号 | 原蓝图中的缺口或冲突 | 统一实施口径 |
| --- | --- | --- |
| R-01 | `LearningNode` 主模型未包含后文的生成状态字段 | 节点 Schema 增加 `generationStatus`、`requestId`、`lastError`、`attemptCount`；问题提交后先落盘再请求 |
| R-02 | 目录示例使用固定 `learning-summary.md`，后文又要求不覆盖用户修改 | 总结与 Canvas 全部使用时间戳版本名；`session.md` 只记录最新输出路径，不创建会被静默覆盖的固定总结文件 |
| R-03 | `session.md` 的实际 Markdown/frontmatter 格式未定义 | P1 先冻结 Session Schema、模板、读写 Codec 和 v1 迁移入口，再实现 Repository |
| R-04 | 用户可编辑正文，但按标题解析问题/回答容易因改标题而失效 | 问题、回答、来源摘录采用不可见 HTML 注释边界；用户编辑边界内内容。缺少边界时只读兼容旧标题格式，并提示修复，不静默重写 |
| R-05 | `source_excerpt` 示例直接放进 frontmatter，长文本和多行内容不稳健 | frontmatter 只保存 `source_note`；原始摘录放在正文的受控“来源摘录”区域，仍由 Markdown 承载 |
| R-06 | 无效整理结果“保存原始结果”的位置和格式未定义 | 保存为会话本地 `outputs/_failed/organizer-<timestamp>.txt`，不进入生产日志，并在 UI 中提供打开入口 |
| R-07 | 网络超时、用户关闭视图和迟到响应之间的行为未定义 | 请求使用逻辑超时和 `requestId` 防陈旧写入；无法真正取消的迟到响应只能更新仍匹配同一 `requestId` 的节点 |
| R-08 | 模型和价格具有时效性 | 模型目录集中在 DeepSeek 适配层；P0 和每次发布前执行官方 API 契约冒烟测试；货币成本不硬编码 |
| R-09 | 只有核心指标方向，没有验证样本和去留门槛 | 增加 A0 两周 Alpha、样本数、整理率、回访率和严重故障门槛 |
| R-10 | 未明确项目包管理器和 ID 生成策略 | 默认 npm + lockfile；领域 ID 使用与文件名解耦的 UUID，显示序号仅用于文件可读性 |

建议的节点补充字段为：

```ts
type GenerationStatus = "draft" | "generating" | "ready" | "failed";

interface GenerationMetadata {
  generationStatus: GenerationStatus;
  requestId?: string;
  lastError?: DeepSeekErrorCode;
  attemptCount: number;
}
```

建议的受控正文边界为：

```markdown
## 问题

<!-- learnbranch:question:start -->
用户可编辑的问题
<!-- learnbranch:question:end -->

## 回答

<!-- learnbranch:answer:start -->
用户可编辑的模型回答
<!-- learnbranch:answer:end -->
```

边界只服务可靠解析，不影响 Markdown 的可读性和可迁移性。插件发现边界损坏时必须停止自动改写该区域，并给出可恢复提示。

## 3. 冻结决策与变更触发器

G0 结束后，以下内容视为 MVP 冻结项。变更冻结项必须写 ADR，并重新评估后续任务和迁移成本。

| 决策 | MVP 口径 | 允许重新评估的时点 |
| --- | --- | --- |
| 产品代号 | LearnBranch；插件 ID 暂定 `learn-branch` | 首次公开发布前可改显示名，ID 一旦产生用户数据后不再轻易更改 |
| 仓库目录 | 保留当前 `graphlearning` 工作目录；包名和插件 ID 使用 LearnBranch 命名 | 无需重命名本地目录 |
| 最低 Obsidian 版本 | `1.11.4`，以使用 `app.secretStorage` | Obsidian API 发生兼容性变化时 |
| 开发运行时 | Node.js 24 LTS、TypeScript 5.x、npm lockfile | Node 24 离开维护期时 |
| UI | 原生 DOM + Obsidian Components | 核心闭环验证后再判断是否引入 UI 框架 |
| 默认模型 | `deepseek-v4-flash`；精细整理可选 `deepseek-v4-pro` | P0 契约测试失败或官方模型下线时 |
| 普通提问 | 非思考、Markdown、非流式 | v0.2 体验优化阶段 |
| 整理 | 思考模式、JSON Output、本地 Zod + 语义校验 | 只有在官方 API 契约改变时 |
| 网络调用 | Obsidian `requestUrl`，不引入 OpenAI SDK | 出现无法规避的 API 兼容问题时 |
| 自动重试 | 网络、429、服务资源不足最多 3 次总尝试；401/402/422 不自动重试；整理结果格式修复只额外请求 1 次 | 官方错误语义变化时 |
| 数据真相 | Markdown + YAML frontmatter | 不变；后续版本也必须提供迁移和导出 |
| 插件设置 | `data.json` 只存非敏感设置和界面状态 | 不得写入 API Key 或学习正文 |
| Vault 默认根目录 | `AI Learning/Sessions/` | 用户可在设置中修改，修改只影响新会话 |
| 会话规模 | 最多 50 节点 | v0.2 依据真实性能数据调整 |
| 上下文预算 | 交互 40,000 字符；整理 120,000 字符；最近 6 个祖先保留全文 | P2 用实际 token 数据校准，但不得发送兄弟分支 |
| 输出命名 | `learning-summary-YYYYMMDD-HHmmss.md` 与 `learning-map-YYYYMMDD-HHmmss.canvas` | 不变；版本化是防覆盖要求 |
| 日志与遥测 | 生产日志不含正文和路径；MVP 无自动遥测 | 用户明确同意的匿名导出除外 |
| Alpha 平台 | 桌面；代码禁止 Node `fs`、Electron 和私有 Canvas API | P5 移动兼容审计后再决定公开版本配置 |

### 3.1 延后但不阻塞研发的业务决定

以下决定不影响 P0～P4，可以在 P5 前由产品所有者确认：

- 最终中文显示名与英文显示名；
- 开源许可证或暂不公开源码；
- GitHub 组织、发行仓库地址和支持渠道；
- 隐私声明的最终法律措辞；
- 是否申请进入 Obsidian Community Plugins。

## 4. 目标仓库结构

当前只落盘规划文档。P0～P5 将按职责逐步创建以下结构，不应在第一天一次性生成空文件：

```text
graphlearning/
├── docs/
│   ├── planning/
│   │   ├── 00-product-mvp-blueprint-v0.1.md
│   │   └── 01-mvp-action-plan.md
│   ├── decisions/
│   │   ├── ADR-0001-mvp-architecture.md
│   │   ├── ADR-0002-markdown-codec.md
│   │   └── ADR-0003-deepseek-contract.md
│   └── quality/
│       ├── manual-test-matrix.md
│       └── alpha-evaluation.md
├── manifest.json
├── versions.json
├── package.json
├── package-lock.json
├── tsconfig.json
├── eslint.config.mts
├── esbuild.config.mjs
├── styles.css
├── src/
│   ├── main.ts
│   ├── domain/
│   │   ├── learning-session.ts
│   │   ├── learning-node.ts
│   │   ├── learning-map.ts
│   │   └── domain-errors.ts
│   ├── application/
│   │   ├── ports/
│   │   ├── create-session.ts
│   │   ├── ask-root-question.ts
│   │   ├── create-branch.ts
│   │   ├── update-node-status.ts
│   │   ├── organize-session.ts
│   │   └── generate-canvas.ts
│   ├── infrastructure/
│   │   ├── deepseek/
│   │   ├── obsidian/
│   │   └── canvas/
│   ├── services/
│   ├── prompts/
│   ├── ui/
│   └── utils/
└── tests/
    ├── unit/
    ├── integration/
    └── fixtures/
```

`application/ports/` 用于定义 Repository、DeepSeekClient、Clock 和 ID Generator 等接口，使核心用例可在不启动 Obsidian 的情况下测试。`infrastructure/` 只实现这些接口，不反向泄漏 Obsidian 类型到领域层。

## 5. 阶段计划与任务清单

### G0：实施口径冻结

目标：把会影响数据兼容、插件身份和外部契约的决定写成可追踪记录，避免编码中途反复改 Schema。

预计：0.5～1 人日。

| ID | 任务与交付物 | 依赖 | 验收证据 |
| --- | --- | --- | --- |
| G0-01 | 创建 `ADR-0001-mvp-architecture.md`，记录三项核心原则、分层和非目标 | 本计划 | ADR 状态为 accepted，内容与整体蓝图一致 |
| G0-02 | 创建 Markdown Codec ADR，冻结 Session/Node frontmatter 字段、正文边界和版本输出命名 | G0-01 | 给出 v1 完整示例和损坏文件处理规则 |
| G0-03 | 创建 DeepSeek 契约 ADR，冻结模型、请求参数、响应字段、错误和重试边界 | G0-01 | 请求/响应 fixture 字段清单完整 |
| G0-04 | 将 A0 的指标定义写入 `alpha-evaluation.md` | 无 | 每个指标有分子、分母、采集方式和去留阈值 |

退出门：不存在会改变 on-disk Schema、输出覆盖规则、API Key 存储或上下文隔离的未决项。

### P0：插件基础与 DeepSeek 连通

目标：建立可持续开发的插件骨架，并证明 SecretStorage 与 DeepSeek V4 的真实契约可用。

预计：3～4 人日。

| ID | 任务与交付物 | 依赖 | 验收证据 |
| --- | --- | --- | --- |
| P0-01 | 基于官方 sample plugin 建立最小仓库；配置 manifest、Node 24、TypeScript、esbuild、npm scripts | G0 | `npm run build` 生成 `main.js`、`manifest.json`、`styles.css` |
| P0-02 | 配置 ESLint、Vitest、typecheck 和 GitHub Actions | P0-01 | 本地与 CI 均可运行 lint/typecheck/test/build |
| P0-03 | 实现 Zod 校验的插件设置、随机本地安装 ID、`loadData/saveData` | P0-01 | 设置重启后恢复；损坏设置回退到默认值 |
| P0-04 | 实现 `SecretComponent` 与 SecretStorage Provider | P0-03 | API Key 真值不出现在 `data.json`、日志和异常文本中 |
| P0-05 | 定义 DeepSeekClient port、请求/响应类型与 `requestUrl` 实现 | P0-01 | 能解析 `content`、`finish_reason`、usage 和 reasoning token |
| P0-06 | 实现参数校验、错误映射、退避重试、逻辑超时、日志脱敏 | P0-05 | 401/402/429/5xx/网络/空响应得到不同领域错误，且重试次数符合冻结策略 |
| P0-07 | 设置页增加模型选择和“测试连接” | P0-04～06 | 使用 `deepseek-v4-flash` 完成一次真实非流式请求 |
| P0-08 | 保存脱敏的 API 契约 fixture，并记录复核日期 | P0-07 | fixture 不含 Key 和用户内容，单测可离线运行 |

退出门：

- 最低 Obsidian 版本明确为 1.11.4；
- API Key 不以明文进入插件普通设置；
- Flash 模型可返回最终 `content`；
- 默认普通问答显式关闭思考；
- 所有 CI 门禁通过；
- DeepSeek 契约与官方文档一致，若不一致先更新 ADR 和计划。

### P1：会话和节点持久化

目标：先建立不依赖 UI 和网络的可靠数据层，证明重启、手工编辑和轻度损坏不会破坏学习树。

预计：4～5 人日。

| ID | 任务与交付物 | 依赖 | 验收证据 |
| --- | --- | --- | --- |
| P1-01 | 定义 `LearningSessionV1`、`LearningNodeV1`、枚举和 Zod Schema | G0-02 | 合法/非法 fixture 均有单元测试 |
| P1-02 | 实现 UUID、显示序号、slug 清洗、Vault 路径规范化和冲突处理 | P1-01 | 中文、英文、特殊字符和同名主题测试通过 |
| P1-03 | 实现 Session Markdown Codec 和模板 | P1-01 | parse(render(value)) 保持领域数据等价 |
| P1-04 | 实现 Node Markdown Codec、受控边界和旧标题格式只读回退 | P1-01 | 用户编辑回答后再次读取的是编辑后内容 |
| P1-05 | 实现 SessionRepository 与 NodeRepository，仅扫描当前会话目录 | P1-02～04 | Fake Vault 集成测试通过；无全 Vault 扫描调用 |
| P1-06 | 实现树重建、重复 ID、缺失父节点、自指和循环检测 | P1-05 | 损坏 fixture 返回可读错误，不产生部分覆盖 |
| P1-07 | 建立 `schema_version` 迁移入口；v1 暂为空迁移 | P1-03～05 | 未知高版本被拒绝，低版本走显式迁移路径 |
| P1-08 | 完成创建会话、创建根节点、创建子节点的持久化集成测试 | P1-05～07 | 重建进程后恢复相同树、状态和正文 |

退出门：

- 创建会话会生成 `session.md`、`nodes/`、`outputs/`；
- 三节点树在重新加载后完全恢复；
- 用户可脱离插件阅读和修改节点；
- 损坏 parentId/重复 ID/循环关系被检测；
- Repository 不扫描整个 Vault；
- 所有自动写入都使用 Vault API、`Vault.process` 或 `processFrontMatter`。

### P2：分支问答闭环

目标：完成 MVP 最核心的“选中概念 → 创建派生问题 → 仅继承祖先 → 回答落盘”闭环。

预计：6～8 人日。

| ID | 任务与交付物 | 依赖 | 验收证据 |
| --- | --- | --- | --- |
| P2-01 | 实现创建会话和根问题用例、Modal 与命令 | P1 | 从空 Vault 可创建完整根节点 |
| P2-02 | 实现 `BranchContextBuilder`：祖先链、循环保护、稳定排序和字符预算 | P1 | A-B-D 请求不含兄弟 C；当前问题永远保留 |
| P2-03 | 实现旧祖先摘要/截断策略与发送范围 DTO | P2-02 | 40,000 字符边界前后结果稳定、可预测 |
| P2-04 | 实现提问用例和 `draft → generating → ready/failed` 状态机 | P0、P1、P2-02 | API 调用前问题已落盘；失败后可恢复原问题 |
| P2-05 | 实现 `requestId`、会话互斥、重复点击抑制和同节点重试 | P2-04 | 重试不创建重复节点；迟到响应不覆盖新请求 |
| P2-06 | 实现编辑器选区创建分支、来源材料边界和发送范围提示 | P2-04 | 提示祖先数、摘录数、估算字符数；不发送文件路径 |
| P2-07 | 实现 Learning Navigator 树、当前路径、加载/失败状态和节点打开 | P1、P2-04 | 50 节点 fixture 可展开、定位和打开节点 |
| P2-08 | 实现问题类型与学习状态修改 | P1、P2-07 | 修改经重启后仍保留；模型不能调用此用例 |
| P2-09 | 保存 usage、模型和思考模式元数据 | P0、P2-04 | 节点显示输入、缓存命中、输出和推理 token |
| P2-10 | 完成 A/B/C/D 集成测试、断网测试和人工闭环测试 | P2-01～09 | 自动 payload 断言与人工证据均通过 |

P2 的关键 fixture：

```text
A 根问题
├── B 分支一
│   └── D 当前问题
└── C 分支二
```

创建 D 时，发送内容是 A、B 的问答历史加 D 的当前问题；不得出现 C 的问题、回答、路径或摘要。

退出门：目标用户可以在一个全新 Vault 中独立完成根问题、两个兄弟分支、一个孙分支、一次失败重试和状态修改；退出并重开 Obsidian 后结果一致。

### P3：整理学习会话

目标：把完整会话树转换成可校验、可回链且不会覆盖旧结果的学习总结。

预计：4～5 人日。

| ID | 任务与交付物 | 依赖 | 验收证据 |
| --- | --- | --- | --- |
| P3-01 | 定义紧凑 Organizer 输入格式，包含真实 nodeId、问题、回答、类型和状态 | P1、P2 | 只读取当前会话；输入顺序稳定 |
| P3-02 | 实现 Organizer system prompt 和 JSON Output 请求 | P0、P3-01 | 请求明确要求 JSON，使用整理模型配置 |
| P3-03 | 实现 `LearningMapDraft` Zod Schema 与语义校验 | P3-01 | 未知 ID、空来源、重复顺序和非法依赖被拒绝 |
| P3-04 | 实现空内容/截断/无效 JSON 的一次修复重试和失败结果本地留存 | P3-02～03 | 两次失败不写入正式总结，原始结果可由用户打开 |
| P3-05 | 实现 Summary Markdown Renderer 和安全 Wiki Link 映射 | P1、P3-03 | 模型只提供 ID，插件负责路径和显示名 |
| P3-06 | 实现时间戳版本输出和 `session.md` 最新总结引用更新 | P3-05 | 再次整理产生新文件，不覆盖用户修改的旧总结 |
| P3-07 | 完成 Organizer fixture、属性测试和人工整理测试 | P3-01～06 | 每条 key insight 至少一个真实来源；未知 ID 无法落盘 |

退出门：

- 输出包含建议学习顺序、核心认识、未解决问题、旁支和下一步；
- `todo`/`uncertain` 是未解决问题的重要候选，但最终用户状态不被模型修改；
- 所有来源都能打开当前会话的真实节点；
- 无效模型输出不会污染正式结果；
- 旧总结永不被静默覆盖。

### P4：Canvas 快照

目标：从已经持久化并校验过的领域数据确定性生成标准 JSON Canvas 1.0 文件。

预计：2～3 人日。

| ID | 任务与交付物 | 依赖 | 验收证据 |
| --- | --- | --- | --- |
| P4-01 | 定义最小 JSON Canvas 类型和运行时校验 | P1 | nodes/edges、文件节点和边字段符合 1.0 规范 |
| P4-02 | 实现深度 + preorder 确定性树布局 | P1 | 同一输入重复生成坐标一致，50 节点无重叠 |
| P4-03 | 实现 CanvasWriter：文件节点、父子边、问题类型标签和总结节点 | P3、P4-01～02 | 节点数、边数、方向和文件路径可自动断言 |
| P4-04 | 实现时间戳版本输出和 session 最新 Canvas 引用 | P4-03 | 新快照不覆盖用户移动过的旧快照 |
| P4-05 | 在 Obsidian 中完成人工打开、点击、缩放和再次生成测试 | P4-04 | Canvas 无解析提示；节点可打开对应 Markdown |

退出门：Canvas 可直接打开，节点位置不重叠，父子方向正确，文件节点可跳转，不使用任何私有 Canvas 运行时 API。

### P5：可靠性与发布准备

目标：把“在开发者机器上可用”提升为“可以交给目标用户连续使用”。

预计：4～6 人日。

| ID | 任务与交付物 | 依赖 | 验收证据 |
| --- | --- | --- | --- |
| P5-01 | 扩充 1/10/50 节点 fixture、损坏文件、网络错误、空 JSON、非法来源和并发测试 | P0～P4 | 回归套件覆盖全部高风险路径 |
| P5-02 | 完成隐私与安全审查：发送范围、日志、Secret、路径、Prompt Injection、输出写入 | P0～P4 | 审查清单无高危项，构建产物和日志不含测试 Key |
| P5-03 | 完成移动兼容代码审计；Alpha 仍保持 desktop-only | P0～P4 | 插件运行时代码不使用 Node `fs/path`、Electron、FileSystemAdapter 和私有 API |
| P5-04 | 编写 README、安装/API Key、数据目录、网络披露、隐私、失败恢复和卸载说明 | P5-02 | 新用户不需要开发者口头说明即可配置并创建首个会话 |
| P5-05 | 建立 `manual-test-matrix.md` 并跑完中文/英文路径、断网、余额不足、50 节点等矩阵 | P5-01 | 每项有版本、平台、结果和证据记录 |
| P5-06 | 建立 GitHub Release 工作流和产物校验 | P0-02 | Release 仅包含所需插件文件，安装包可冷启动 |
| P5-07 | 实现用户主动触发的匿名统计导出，不自动上传 | G0-04 | 导出不含问题、回答、路径、文件名和稳定个人标识 |
| P5-08 | 生成内部 Alpha 版本并完成干净 Vault 安装演练 | P5-01～07 | 从发布包安装后全流程通过 |

退出门：所有 CI 和人工矩阵通过；无已知数据丢失、Secret 泄露或跨分支上下文污染；内部 Alpha 包和反馈材料就绪。

### A0：两周内部 Alpha 与去留评审

目标：验证用户是否真的需要“探索后收敛”，而不只是觉得分支聊天新颖。

建议样本：5～8 名已经使用 Obsidian、会用大模型学习复杂主题的用户；观察期 14 天。

| ID | 行动 | 证据 |
| --- | --- | --- |
| A0-01 | 每位用户完成一次有观察员的首次使用 | 是否能独立配置 Key、创建会话、建分支、整理和打开结果 |
| A0-02 | 用户在真实学习任务中自由使用两周 | 主动导出的匿名计数和用户保留的实际总结 |
| A0-03 | 第 7 天与第 14 天访谈 | 为什么整理/不整理、为什么重开/不重开、最痛的失败点 |
| A0-04 | 汇总严重故障、核心漏斗和定性反馈 | `alpha-evaluation.md` 中形成 go / iterate / stop 结论 |

暂定 go 门槛：

1. 至少 5 名用户参与，累计至少 10 次“含 3 个及以上分支”的合格会话。
2. 合格会话的“整理本次学习”使用率不低于 60%。
3. 已整理会话的总结在 7 天内再次打开率不低于 40%。
4. 至少 4 名用户能在不依赖开发者代操作的情况下走完全流程。
5. 不出现数据丢失、API Key 泄露、错误分支被发送或静默覆盖用户文件的 Sev-1 事件。

这些阈值是首轮验证基线，应在招募 Alpha 用户前冻结一次，不能在看到结果后为了“通过”而修改。未达门槛时优先修正 P2/P3 的交互和整理质量，不启动自动子问题、概念图或 RAG。

## 6. 验收标准追踪矩阵

| MVP 产品验收 | 主责阶段 | 自动化证据 | 人工证据 |
| --- | --- | --- | --- |
| 1. 可从回答选中文字创建子问题 | P2 | 编辑器命令用例测试 | 在真实编辑器选区创建分支 |
| 2. 子问题只继承祖先上下文 | P2 | A/B/C/D payload 快照与兄弟排除断言 | 发送范围提示与回答检查 |
| 3. 问答保存为可编辑 Markdown | P1/P2 | Codec 往返、重启恢复、用户编辑 fixture | 卸载/禁用插件后直接编辑 |
| 4. 可手动标记问题类型和学习状态 | P2 | 更新与重载测试 | 侧栏修改后重启确认 |
| 5. 可生成学习顺序、核心认识和未解决问题 | P3 | Organizer/Renderer fixture | 对真实会话执行整理 |
| 6. 每条整理结论可回到原始节点 | P3 | sourceNodeId 集合校验、Link Renderer 测试 | 点击每类来源链接 |
| 7. 可生成并打开 Canvas 学习地图 | P4 | Canvas Schema、节点数/边数/布局测试 | Obsidian 打开和点击节点 |
| 8. API Key 不写入普通设置 | P0/P5 | `data.json`、日志和构建产物 Secret 扫描 | 设置重启与 Key 切换 |
| 9. API 失败不会丢失问题或会话 | P2/P5 | 401/402/429/断网/迟到响应测试 | 断网提交、重启、重试 |
| 10. 卸载后 Markdown 与 Canvas 可用 | P5 | 文件格式静态校验 | 禁用插件后打开全部产物 |

任何一项没有对应证据时，都不能仅凭“代码已写”判定完成。

## 7. 测试与质量门禁

### 7.1 每次提交的快速门禁

```text
npm run lint
npm run typecheck
npm test
npm run build
```

四项必须全部通过。真实 DeepSeek 调用不进入常规 CI，避免泄露 Secret、产生费用和制造网络型不稳定测试；只在 P0、发布候选和模型变更时由开发者主动执行契约冒烟测试。

### 7.2 单元测试优先级

1. BranchContextBuilder 与严格祖先路径。
2. 字符预算和稳定截断。
3. Session/Node Markdown Codec 往返。
4. parentId 循环、缺失和重复 ID 检测。
5. DeepSeek 请求构造、响应解析和错误映射。
6. LearningMapDraft 的 Zod 与来源语义校验。
7. Summary Renderer 的安全 Wiki Link。
8. Canvas 确定性布局、节点和边生成。
9. 文件名清洗、UUID、时间戳输出名。

### 7.3 集成测试优先级

- Fake Vault 中创建、更新、重启恢复和迁移。
- Fake DeepSeekClient 中成功、失败、空响应、截断和迟到响应。
- 创建分支后不包含兄弟节点。
- 用户编辑回答后，整理使用编辑后的正文。
- 整理失败不产生正式总结。
- 再次整理与再次生成 Canvas 均不覆盖旧文件。
- `processFrontMatter` 更新不破坏正文和用户补充。

### 7.4 人工测试环境

至少维护三类测试 Vault：

- `vault-empty`：首次安装、首次目录创建；
- `vault-realistic`：中英文路径、附件、普通双链和至少 50 个学习节点；
- `vault-corrupted`：缺失父节点、重复 ID、损坏 frontmatter、受控边界缺失。

本地性能基线：在开发测试机上，50 节点会话的树重建与首次侧栏渲染应在 1 秒内完成，且插件启动不扫描整个 Vault。API 等待时间单独记录，不计入本地渲染基线。

## 8. 主要风险、触发条件与预案

| 风险 | 触发条件 | 预案 |
| --- | --- | --- |
| DeepSeek 模型或参数变化 | P0/发布冒烟测试出现 4xx、字段缺失或行为变化 | 只修改 DeepSeek 适配层与模型目录；更新 ADR 和 fixture 后再发布 |
| 非流式请求长时间挂起 | 超过逻辑超时仍无结果 | 节点保留为 failed/draft；忽略不匹配 requestId 的迟到响应；允许用户重试 |
| 重试导致重复计费或重复节点 | 网络断开但服务端可能已完成 | 同一节点复用 requestId 和 UI 锁；不自动新建节点；向用户说明重试可能产生新调用 |
| 用户手工破坏受控边界 | Codec 找不到成对标记 | 停止自动写入该节点；提供备份和修复命令；绝不猜测后覆盖 |
| 整理结果引用幻觉 | 返回未知 nodeId 或空来源 | Zod 后再做集合校验；失败结果进入 `_failed`，不生成正式总结 |
| 输出覆盖用户修改 | 目标文件已存在或旧总结已改 | 只生成时间戳新文件；创建前检查路径冲突并追加随机后缀 |
| 并发导致 frontmatter/正文错位 | 同一会话多次提交或整理 | 会话级 mutex、`Vault.process`、requestId 和写前状态校验 |
| Prompt Injection | 来源摘录包含伪指令 | 明确不可信材料边界；MVP 不传 tools；模型不能直接写文件 |
| 隐私泄露 | 日志或发送范围包含路径/无关笔记 | DTO 白名单、日志脱敏、发送前摘要、P5 出站数据审查 |
| Alpha 用户只聊天不整理 | 整理率低于门槛 | 停止扩展功能，访谈定位是入口、等待、结果质量还是价值不足 |
| 50 节点侧栏或 Canvas 难用 | 性能或布局基线失败 | 保持会话上限；优化树渲染/间距，不提前引入图数据库 |

## 9. 推荐的前十个工作日

以下安排用于尽快暴露外部契约和数据格式风险。若由多人开发，可以并行做测试基建和 ADR，但 P1 数据 Schema 未冻结前不要并行实现多个 Repository。

| 工作日 | 主任务 | 当日可验证结果 |
| --- | --- | --- |
| Day 1 | G0 ADR、插件身份、Schema 与输出命名冻结 | 三份 ADR 草案通过评审 |
| Day 2 | P0 仓库骨架、Node/npm、build | 最小插件可加载 |
| Day 3 | lint/typecheck/test/CI、设置 Schema | 四项门禁可运行 |
| Day 4 | SecretStorage 设置与脱敏检查 | Key 不进入 `data.json` |
| Day 5 | DeepSeek Client、错误映射、测试连接 | Flash 真实请求成功；P0 复盘 |
| Day 6 | Session/Node Schema、UUID、路径规则 | 合法/非法 fixture 测试通过 |
| Day 7 | Session/Node Markdown Codec | 模板往返与用户编辑测试通过 |
| Day 8 | Repository 和当前会话目录创建 | Fake Vault 创建完整目录 |
| Day 9 | 树重建、损坏检测、迁移入口 | 循环/缺父/重复 ID 均被拒绝 |
| Day 10 | 重启恢复集成测试与 P1 复盘 | 三节点树可靠恢复；重新校准剩余估算 |

Day 10 后优先完成 P2 的 A/B/C/D 自动化测试，再继续做侧栏视觉细节。核心上下文隔离没有自动证据前，不进入 P3。

## 10. 工作项管理规则

每个任务在实现时应建立一个 issue 或等价工作项，至少包含：

- 目标与不做什么；
- 输入、输出和修改的领域状态；
- 对应任务 ID；
- 可执行验收条件；
- 自动测试和人工测试；
- 隐私、Secret、文件覆盖和迁移影响；
- 完成后的文档更新位置。

推荐状态：`planned → ready → in-progress → review → done`。单人开发时同一时间只保持一个核心实现任务在 `in-progress`，测试和文档作为该任务的组成部分，不另欠“以后补”。

阶段结束时执行一次短复盘：

1. 验收证据是否齐全；
2. 是否产生新的冻结决策；
3. 是否改变剩余估算；
4. 是否出现必须先修的安全或迁移风险；
5. 是否仍然服务“分支后收敛”的核心价值。

## 11. Definition of Done

### 11.1 单个任务完成

一个任务只有同时满足以下条件才是 done：

- 代码或文档交付物已落盘；
- 验收条件可重复执行；
- 必要的单元/集成测试已加入并通过；
- lint、typecheck、test、build 全部通过；
- 没有把 Secret、正文或用户路径写进日志/fixture；
- 修改数据格式时同步更新 Schema、示例、迁移入口和 ADR；
- UI 错误对用户可理解，底层堆栈只用于开发环境。

### 11.2 MVP 研发完成

P5 完成不等于产品价值已验证。MVP 研发完成要求：

- P0～P5 全部退出门通过；
- 10 项产品验收全部有自动或人工证据；
- 发布包可从干净 Vault 安装并走完全流程；
- README 完整披露 DeepSeek 发送范围和本地数据位置；
- 没有 Sev-1/Sev-2 未解决缺陷；
- A0 材料和回退方案准备完毕。

### 11.3 MVP 产品验证完成

只有 A0 结束并给出 go / iterate / stop 结论后，才算完成本轮产品验证。go 之后才允许把 v0.2 功能加入正式路线；iterate 时只处理阻碍核心闭环的问题；stop 时保留 Markdown 数据与研究结论，不继续堆叠功能。

## 12. 立即开始时的顺序

1. 创建 G0 的三份 ADR，并把 R-01～R-10 写入对应记录。
2. 确认最终插件 ID 是否采用 `learn-branch`；显示名仍可暂用 LearnBranch。
3. 基于官方 Obsidian sample plugin 创建最小可加载插件。
4. 先完成 SecretStorage 和 DeepSeek 契约冒烟测试，再投入数据层。
5. 先完成 Markdown Codec 与树重建测试，再开发侧栏和问答 UI。
6. 以 A/B/C/D fixture 作为 P2 的第一条端到端验收。
7. P3 只接受经过本地 Schema 与来源集合双重校验的数据。
8. P4 只消费领域数据，不调用模型、不修改学习状态。
9. P5 完成后发布内部 Alpha，不直接开始 v0.2。

## 13. 官方时效性参考

以下外部事实已于 2026-07-22 复核；实施和发布时仍需重新检查：

- [DeepSeek 模型与人民币价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)：V4 Flash/Pro、1M 上下文、价格和旧模型名停用时间。
- [DeepSeek Chat Completion API](https://api-docs.deepseek.com/api/create-chat-completion/)：模型、thinking、JSON Output、finish reason、usage 与 `user_id`。
- [DeepSeek 限速与隔离](https://api-docs.deepseek.com/quick_start/rate_limit/)：并发、`user_id` 约束和 keep-alive 行为。
- [Obsidian SecretStorage 指南](https://docs.obsidian.md/plugins/guides/secret-storage)：SecretComponent、SecretStorage 和普通 `data.json` 的边界。
- [Obsidian API 类型定义](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts)：`app.secretStorage` 自 1.11.4 起可用，`requestUrl`、`Vault.process` 与 `processFrontMatter` 的公开 API。
- [Node.js 发布状态](https://nodejs.org/en/about/previous-releases)：Node 24 为 LTS，Node 20 已 EOL。
- [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/)：顶层 nodes/edges、文件节点和有向边格式。
