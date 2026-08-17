# P3 Backend Integration - Manual Test Checklist

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## Test Environment Setup
- [ ] Vault path configured in settings
- [ ] DeepSeek API key configured
- [ ] Application built and running (`npm run tauri dev`)

## P3-01: Session Management UI
- [ ] Open application, verify empty session list shows placeholder
- [ ] Create new session with title "Test Session 1"
- [ ] Verify session appears in session list
- [ ] Click on session, verify it becomes active
- [ ] Create second session "Test Session 2"
- [ ] Switch between sessions, verify graph updates correctly
- [ ] Close and reopen app, verify sessions persist

## P3-02: Root Question Creation
- [ ] Select an active session
- [ ] Enter root question: "What is Rust ownership?"
- [ ] Select model: deepseek-chat
- [ ] Submit question
- [ ] Verify loading indicator appears
- [ ] Wait for AI response (10-30 seconds)
- [ ] Verify root node appears in graph with answer
- [ ] Check markdown file created in vault: `node-{id}.md`
- [ ] Verify file contains correct frontmatter and answer

## P3-03: Real-time Node Loading
- [ ] Have multiple nodes in vault from previous tests
- [ ] Open application
- [ ] Verify all nodes load and render in graph
- [ ] Click on nodes, verify selection works
- [ ] Check node detail panel shows correct information
- [ ] Manually edit a node file in vault (change answer text)
- [ ] Verify graph updates within 2 seconds (file watcher)

## P3-04: Branch Creation UI (P3-07 + P3-08)
- [ ] Select a root node in graph
- [ ] Click "创建分支" button in detail panel
- [ ] Verify dialog opens with form fields
- [ ] Enter question: "What are the three ownership rules?"
- [ ] Select question type: "Deepening"
- [ ] Select model: "deepseek-chat"
- [ ] Toggle "Deep Thinking Mode" on/off
- [ ] Submit form
- [ ] Verify loading state shows
- [ ] Wait for response
- [ ] Verify new child node appears connected to parent
- [ ] Verify edge is rendered correctly
- [ ] Check vault for new node file

## P3-05: Multi-level Branching
- [ ] Create root node: "What is machine learning?"
- [ ] Create branch 1: "What is supervised learning?"
- [ ] Create branch 2: "What is unsupervised learning?"
- [ ] From branch 1, create sub-branch: "Give me an example"
- [ ] Verify tree structure: Root → Branch1 → SubBranch
- [ ] Verify all edges render correctly
- [ ] Check AncestorBreadcrumb shows correct path

## P3-06: Idempotency Check
- [ ] Select a node with no children
- [ ] Click "创建分支" button
- [ ] Fill form and submit
- [ ] **While generating**, try to click "创建分支" again
- [ ] Verify button is disabled during generation
- [ ] Verify no duplicate nodes created
- [ ] Verify only one API call made (check network/logs)

## P3-09: Node Status Modification
- [ ] Select any node in graph
- [ ] In detail panel metadata section, find "类型" dropdown
- [ ] Change question type from current value to different value
- [ ] Verify dropdown updates immediately
- [ ] Reload nodes (or refresh app)
- [ ] Verify change persisted
- [ ] Find "状态" dropdown
- [ ] Change learning status through all values:
  - [ ] 待学习 (Todo)
  - [ ] 探索中 (Exploring)
  - [ ] 已理解 (Understood)
  - [ ] 存疑 (Uncertain)
- [ ] Check markdown file in vault has updated frontmatter

## P3-10: Token Usage Display
- [ ] Create a new branch (generates usage data)
- [ ] Select the node in graph
- [ ] In detail panel metadata section, verify:
  - [ ] "Prompt Tokens" shows number
  - [ ] "Completion Tokens" shows number
  - [ ] Numbers are properly formatted with commas
- [ ] For nodes without usage data (old nodes), verify fields hidden

## P3-11: Error Handling and Retry
### Invalid API Key Test
- [ ] Configure invalid API key in settings
- [ ] Try to create root question
- [ ] Verify error message displays: "API call failed: Invalid API key"
- [ ] Verify node shows in graph with error state (red border?)
- [ ] Select failed node
- [ ] Verify error message shows in detail panel
- [ ] Verify "重试" button appears
- [ ] Click retry button
- [ ] Verify button shows "重试中..." state

### Network Error Test
- [ ] Disconnect internet
- [ ] Try to create branch
- [ ] Verify error message shows
- [ ] Reconnect internet
- [ ] Click retry button
- [ ] Verify successful generation after reconnect

### Retry Success
- [ ] Fix API key to valid value
- [ ] Select a failed node
- [ ] Click "重试" button
- [ ] Verify generation completes successfully
- [ ] Verify error message disappears
- [ ] Verify answer appears in panel
- [ ] Check vault file has `generationStatus: ready`

## P3-12: File System Integration
### Lock Management
- [ ] Create node and immediately open its file in external editor
- [ ] Try to modify the node via UI while file is open
- [ ] Verify operation succeeds (lock acquired and released)

### Concurrent Operations
- [ ] Open application in two windows (if possible, or simulate)
- [ ] Create branch from same parent in both
- [ ] Verify no file corruption
- [ ] Verify both branches created successfully

### Vault File Inspection
- [ ] Create diverse tree with 5+ nodes
- [ ] Open vault folder
- [ ] Inspect `session-{id}.md` files:
  - [ ] Valid YAML frontmatter
  - [ ] Correct `id`, `title`, `rootNodeId`
  - [ ] Timestamps in ISO 8601 format
- [ ] Inspect `node-{id}.md` files:
  - [ ] Valid YAML frontmatter with all fields
  - [ ] Question and answer in markdown body
  - [ ] Parent relationships correct
- [ ] Manually edit a node file (change learning status)
- [ ] Verify UI updates within 2 seconds

## Performance Tests
- [ ] Create session with 20+ nodes (deep tree)
- [ ] Verify graph renders without lag
- [ ] Click through nodes, verify detail panel responsive
- [ ] Create new branch, verify generation time reasonable (<30s)

## Edge Cases
- [ ] Create node with very long question (500+ chars)
- [ ] Create node with very long answer (5000+ chars)
- [ ] Verify markdown rendering works correctly
- [ ] Create node with special characters in question: `<>&"'`
- [ ] Verify proper escaping in UI and files
- [ ] Delete all nodes in session (manually from vault)
- [ ] Verify app handles empty session gracefully

## Final Verification
- [ ] All 57 Rust tests passing (`cargo test`)
- [ ] TypeScript builds without errors (`npm run check`)
- [ ] No console errors in dev tools during normal operation
- [ ] Application can be built for production (`npm run tauri build`)

---

## Test Results Summary

**Date:** _______________  
**Tester:** _______________  
**Total Passed:** _____ / 85  
**Critical Issues:** _______________  
**Notes:** _______________
