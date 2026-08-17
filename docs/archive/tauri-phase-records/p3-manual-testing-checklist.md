# P3 Backend Integration - Manual Testing Checklist

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## Test Environment Setup

- [ ] Vault path configured: `D:\projects\graphlearning\test-vault`
- [ ] DeepSeek API key configured in `.env`
- [ ] Application starts without errors
- [ ] Console shows no critical warnings

---

## Test Scenario 1: Happy Path

### 1.1 Create Session and Root Question
- [ ] Click "New Session" button
- [ ] Enter session title: "Test Session - Happy Path"
- [ ] Click "Create"
- [ ] Session appears in session list
- [ ] File created: `test-vault/session-{id}.md`

### 1.2 Create Root Question
- [ ] Click "New Root Question" button
- [ ] Enter question: "What is React?"
- [ ] Select model: "deepseek-chat"
- [ ] Click "Create"
- [ ] Question node appears in graph
- [ ] Answer displays in detail panel
- [ ] File created: `test-vault/node-{id}.md`

### 1.3 Create Multiple Branches
- [ ] Select root node
- [ ] Click "Create Branch" (Branch 1)
- [ ] Enter question: "What are React hooks?"
- [ ] Type: "Deepening"
- [ ] Create successfully
- [ ] Select root node again
- [ ] Click "Create Branch" (Branch 2)
- [ ] Enter question: "What is JSX?"
- [ ] Type: "Clarification"
- [ ] Create successfully
- [ ] Both branches visible in graph

### 1.4 Create Sub-Branch
- [ ] Select Branch 1 node
- [ ] Click "Create Branch"
- [ ] Enter question: "What is useState?"
- [ ] Type: "Application"
- [ ] Create successfully
- [ ] Sub-branch appears under Branch 1

### 1.5 Verify Files
- [ ] Open `test-vault` folder
- [ ] Count files: 1 session + 4 nodes = 5 files
- [ ] Open each node file
- [ ] Verify frontmatter has correct fields
- [ ] Verify answer markdown is present

---

## Test Scenario 2: Context Isolation (A/B/C/D Test)

### 2.1 Create Tree Structure
```
Root (A)
├── Branch B
│   └── Sub-branch D
└── Branch C
```

- [ ] Create Root (A): "What is JavaScript?"
- [ ] Create Branch B from A: "What are closures?"
- [ ] Create Branch C from A: "What is async/await?"
- [ ] Create Sub-branch D from B: "Give me a closure example"

### 2.2 Inspect Context
- [ ] Open browser DevTools → Network tab
- [ ] Select node D
- [ ] Create a new branch from D to trigger API call
- [ ] Find DeepSeek API request
- [ ] Inspect request payload → `messages` array
- [ ] Verify context order: [A question, A answer, B question, B answer, D question]
- [ ] Verify C's question and answer are NOT in context

**Expected**: D's context includes only ancestors (A, B) and excludes sibling (C)

---

## Test Scenario 3: Error Recovery

### 3.1 Simulate API Failure
- [ ] Stop application
- [ ] Edit `.env`: Set invalid API key `VITE_DEEPSEEK_API_KEY=invalid_key`
- [ ] Start application
- [ ] Create new session
- [ ] Try to create root question: "What is Python?"
- [ ] Wait for request to fail

### 3.2 Verify Error Handling
- [ ] Error message appears in UI (red background)
- [ ] Error message shows: "API call failed: ..."
- [ ] Node status shows "failed" (if visible in metadata)
- [ ] Node file exists with `generationStatus: failed`
- [ ] `lastError` field contains error message
- [ ] `attemptCount: 1` in file

### 3.3 Fix and Retry
- [ ] Stop application
- [ ] Edit `.env`: Restore valid API key
- [ ] Start application
- [ ] Navigate to the failed node
- [ ] Red "Retry" button appears
- [ ] Click "Retry" button
- [ ] Answer generates successfully
- [ ] Error message disappears
- [ ] Node status updates to "Ready"
- [ ] `attemptCount: 2` in file

---

## Test Scenario 4: Concurrency and Idempotency

### 4.1 Rapid Branch Creation
- [ ] Select any node
- [ ] Click "Create Branch" button
- [ ] Quickly click "Create Branch" button again (before dialog closes)
- [ ] First dialog opens
- [ ] Submit first form
- [ ] Button shows "Creating..."
- [ ] Button is disabled during creation
- [ ] Second click does NOT open another dialog

### 4.2 Verify No Duplicates
- [ ] Check graph: Only 1 new branch created
- [ ] Check file system: No duplicate node files
- [ ] Console: No duplicate request IDs logged

### 4.3 Multiple Concurrent Branches
- [ ] Select root node
- [ ] Create Branch 1: "Question 1" (submit quickly)
- [ ] Create Branch 2: "Question 2" (submit quickly)
- [ ] Create Branch 3: "Question 3" (submit quickly)
- [ ] All 3 branches complete successfully
- [ ] All 3 nodes appear in graph
- [ ] All 3 files created

---

## Feature Tests

### Node Status Modification (P3-09)
- [ ] Select any node
- [ ] Change "Type" dropdown: "Clarification" → "Deepening"
- [ ] Reload application
- [ ] Node type persists correctly
- [ ] Change "Status" dropdown: "Exploring" → "Understood"
- [ ] Reload application
- [ ] Node status persists correctly

### Token Usage Display (P3-10)
- [ ] Select node with answer
- [ ] Metadata section shows:
  - [ ] Prompt Tokens (formatted with commas)
  - [ ] Completion Tokens (formatted with commas)
  - [ ] Cache Hit Tokens (if present)
  - [ ] Cache Miss Tokens (if present)
  - [ ] Reasoning Tokens (if present)
  - [ ] Estimated Cost (e.g., "$0.0023")

### Breadcrumb Navigation
- [ ] Create tree with 3+ levels
- [ ] Select deepest node
- [ ] Breadcrumb shows: Root / Parent / Current
- [ ] Click on "Parent" in breadcrumb
- [ ] Parent node selected
- [ ] Detail panel updates

---

## Exit Criteria Verification

### Functionality
- [ ] Can create session and root question ✓
- [ ] Can create branch from any node ✓
- [ ] Answers save to Markdown files ✓
- [ ] Only ancestor context sent to API (A/B/C/D test passes) ✓
- [ ] Failed nodes can be retried ✓
- [ ] Token usage displayed correctly ✓
- [ ] No duplicate nodes from rapid clicks ✓
- [ ] Changes persist across app restarts ✓

### Code Quality
- [ ] All Rust tests passing (52 tests)
- [ ] TypeScript type-check passing
- [ ] No critical console errors
- [ ] No ESLint errors

---

## Known Issues / Edge Cases

Document any issues found during testing:

1. **Issue**: [Description]
   - **Steps to reproduce**: [Steps]
   - **Expected**: [Expected behavior]
   - **Actual**: [Actual behavior]
   - **Severity**: [Low/Medium/High]

---

## Test Summary

**Date**: 2026-08-15
**Tester**: [Your name]
**Environment**: Windows 11, Tauri 2.x, Node 18+

**Test Results**:
- Total scenarios: 4
- Passed: [ ]
- Failed: [ ]
- Blocked: [ ]

**Overall Status**: [ ] PASS / [ ] FAIL

**Notes**:
[Add any additional observations]
