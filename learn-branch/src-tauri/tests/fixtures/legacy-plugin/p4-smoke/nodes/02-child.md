---
type: "learning-node"
schema_version: 1
learning_session: "m2-session"
node_id: "m2-child"
parent_id: "m2-root"
question_type: "application"
learning_status: "exploring"
generation_status: "ready"
attempt_count: 1
model: "deepseek-chat"
thinking_enabled: false
created_at: "2026-08-18T10:02:00+08:00"
updated_at: "2026-08-18T10:03:00+08:00"
---

# 导入验证

## 问题

<!-- learnbranch:question:start -->
怎样验证导入没有覆盖原文件？
<!-- learnbranch:question:end -->

## 回答

<!-- learnbranch:answer:start -->
比较源文件字节并检查目标文件清单。
<!-- learnbranch:answer:end -->

## 来源摘录

<!-- learnbranch:source-excerpt:start -->
源目录只读
<!-- learnbranch:source-excerpt:end -->

## 我的补充

<!-- learnbranch:user-notes:start -->
重复导入必须返回已导入，而不是创建副本。
<!-- learnbranch:user-notes:end -->
