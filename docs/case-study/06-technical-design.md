# 技术方案与 UML

> 图表均为可编辑 Mermaid 源码，GitHub 会渲染为 SVG。
> 当前代码事实以[架构文档](../architecture.md)和 `learn-branch/` 源码为准。

## 1. 系统边界

```mermaid
flowchart LR
    U[学习者] -->|提问、审核、整理| UI[LearnBranch Tauri UI]
    UI <-->|Tauri IPC / events| R[Rust 后端]
    R <-->|Markdown / YAML / JSON Canvas| V[(用户选择的 Vault)]
    R -->|学习分支上下文| D[DeepSeek API]
    D -->|候选回答 / 整理结果| R
    R <-->|读取 / 写入 Key| K[Windows 凭据库]
    O[Obsidian] -->|打开 Markdown / Canvas| V

    C[ChatGPT] -.开发期：文档与草图.-> P[产品与原型资产]
    X[Codex] -.开发期：原型、代码、测试.-> UI
    X -.开发期.-> R
```

DeepSeek 在产品运行边界内；ChatGPT/Codex 只存在于开发协作边界内。

## 2. Tauri 架构

```mermaid
flowchart TB
    subgraph Frontend[React 19 前端]
        Pages[页面与布局]
        Components[详情 / 图谱 / 编辑器 / 对话框]
        Store[Zustand 状态]
        Service[IPC 服务 + Zod 校验]
        Pages --> Components
        Components <--> Store
        Store --> Service
    end

    subgraph Backend[Tauri 2 / Rust]
        Commands[Commands]
        Domain[Session / Node / LearningMap]
        Context[祖先链上下文]
        Draft[回答草稿]
        Organizer[整理与渲染]
        Vault[文件监听 / 锁 / 冲突]
        AI[DeepSeek Client]
        Commands --> Domain
        Commands --> Context
        Commands --> Draft
        Commands --> Organizer
        Commands --> Vault
        Context --> AI
        Organizer --> AI
    end

    Service <-->|invoke / event| Commands
    Vault <--> Files[(Markdown Vault)]
    Draft <--> AppData[(App Data)]
    AI <--> Remote[DeepSeek]
    Commands <--> Credential[OS Credential Store]
```

## 3. 领域类图

```mermaid
classDiagram
    class LearningSession {
      +string id
      +string title
      +string rootNodeId
      +SessionStatus status
      +string summaryPath
      +string latestCanvasPath
    }

    class LearningNode {
      +string id
      +string sessionId
      +string parentId
      +string question
      +string questionDescription
      +string answerMarkdown
      +QuestionType questionType
      +LearningStatus learningStatus
      +GenerationStatus generationStatus
      +string requestId
      +uint attemptCount
    }

    class AnswerDraft {
      +string nodeId
      +string requestId
      +string answerMarkdown
      +string nodeUpdatedAt
    }

    class LearningMap {
      +string[] learningOrder
      +Insight[] insights
      +string[] unresolvedQuestions
    }

    LearningSession "1" *-- "1..50" LearningNode
    LearningNode "0..1" --> "0..*" LearningNode : parent / children
    LearningNode "1" --> "0..1" AnswerDraft : pending review
    LearningSession "1" --> "0..1" LearningMap : organized result
```

## 4. 核心学习活动图

```mermaid
flowchart TD
    A[选择 Vault 与配置 Key] --> B[创建根问题]
    B --> C[生成 AI 草稿]
    C --> D{生成成功?}
    D -->|否| E[保留失败节点]
    E --> F[在原节点重试]
    F --> C
    D -->|是| G[人工阅读和修改]
    G --> H{确认入库?}
    H -->|继续修改| G
    H -->|是| I[写入节点 Markdown]
    I --> J{继续探索?}
    J -->|从当前节点分支| K[输入短标题与完整问题]
    K --> L[构造祖先链上下文]
    L --> C
    J -->|结束| M[整理会话]
    M --> N[校验节点引用与结构]
    N --> O[输出总结 / 分支 Markdown / Canvas]
```

## 5. 节点生成状态机

```mermaid
stateDiagram-v2
    [*] --> Draft: 创建节点
    Draft --> Generating: 发起请求
    Generating --> Ready: 收到有效回答
    Generating --> Failed: 网络/鉴权/服务/响应异常
    Failed --> Generating: 复用原节点重试
    Ready --> Ready: 人工编辑并确认
    Ready --> [*]: 保存在 Vault
```

学习状态 `todo / exploring / understood / uncertain` 与生成状态正交：前者表达人的理解判断，后者表达系统生成进度。

## 6. 分支生成时序图

```mermaid
sequenceDiagram
    actor User as 用户
    participant UI as React UI
    participant Cmd as Rust Command
    participant Vault as Vault
    participant Ctx as ContextBuilder
    participant DS as DeepSeek
    participant Draft as DraftStore

    User->>UI: 从当前节点提交子问题
    UI->>Cmd: create_branch(parentId, title, description)
    Cmd->>Vault: 加锁并读取会话/节点
    Cmd->>Cmd: 检查 50 节点限制与 requestId
    Cmd->>Vault: 保存 generating 子节点
    Cmd->>Ctx: 只收集根到父节点祖先链
    Ctx-->>Cmd: 有序上下文
    Cmd->>DS: 非流式请求
    DS-->>Cmd: 候选回答或安全错误
    alt 有效且仍是最新请求
        Cmd->>Draft: 保存待审核回答
        Cmd->>Vault: 更新节点为 ready
        Cmd-->>UI: 节点 + 草稿
        UI-->>User: 展示编辑/预览
    else 失败或迟到
        Cmd->>Vault: 标记 failed 或拒绝迟到写入
        Cmd-->>UI: 可恢复错误
    end
```

## 7. AI 协作流程图

```mermaid
flowchart LR
    H1[人：真实场景与产品判断] --> G[ChatGPT：文档与视觉草图]
    G --> H2[人：选择、删减、反馈]
    H2 --> C1[Codex：HTML 原型]
    C1 --> H3[人：点击真实任务]
    H3 --> C2[Codex：技术方案与开发计划]
    C2 --> C3[Codex：代码与自动测试]
    C3 --> H4[人：代码阅读与原生验收]
    H4 -->|缺陷/偏差| C3
    H4 -->|阶段通过| E[可复验提交与验收记录]
```

## 8. 关键技术决策

| 决策 | 原因 | 代价 |
| --- | --- | --- |
| Tauri 而非继续扩展 Obsidian 插件 | 需要可完全控制的持续图形工作区和原生文件能力 | 增加 Rust、安装和跨平台分发复杂度 |
| Markdown 为核心事实来源 | 可读、可携带、可被 Obsidian 打开 | 需要处理外部编辑、冲突和 Schema 兼容 |
| Canvas 是导出结果 | 使用开放格式，不依赖 Obsidian 内部 API | 不支持在 LearnBranch 中任意编辑图关系 |
| 只发送祖先链 | 隔离兄弟分支、降低上下文噪声 | 跨分支综合必须等整理阶段显式完成 |
| AI 回答先存草稿 | 把人工责任放在入库前 | 增加一步操作和草稿恢复逻辑 |
| 无中转后端 | 降低运维与数据集中风险 | 用户需自备 Key，Provider 切换能力有限 |

相关决策记录：[ADR-0001](../decisions/ADR-0001-tauri-architecture.md)、[ADR-0002](../decisions/ADR-0002-markdown-codec.md)、[ADR-0005](../decisions/ADR-0005-tauri-primary.md)。
