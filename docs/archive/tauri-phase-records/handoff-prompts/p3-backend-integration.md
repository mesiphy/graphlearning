---
phase: P3
title: Backend Integration - Branch Q&A Loop
status: in-progress
depends_on: [P1, P2]
estimated_effort: 6-8 person-days
---

# P3: Backend Integration - Branch Q&A Loop

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## Overview

This phase implements the core "create session → ask question → create branch → save answer" loop that defines LearnBranch's MVP value. It integrates the Rust backend with the React frontend through Tauri commands, implements the DeepSeek API client, and ensures the entire flow works end-to-end.

## Prerequisites

- ✅ P1 completed: File system sync, Markdown parser/writer, VaultManager
- ✅ P2 completed: React UI with Cytoscape.js graph, session list, node detail panel
- ✅ All existing tests passing

## Success Criteria

At the end of P3, users can:
1. Create a new learning session
2. Create a root question
3. Create branch questions from any node
4. Receive AI-generated answers from DeepSeek
5. See answers saved to Markdown files
6. Handle errors gracefully with retry capability
7. View token usage statistics
8. See only ancestor context (no sibling leakage) in API requests

## Task List

### P3-01: DeepSeek Client Implementation (Rust)

**Objective**: Implement a robust HTTP client for DeepSeek API with error handling and retry logic.

**Files to create/modify**:
- `src-tauri/src/services/deepseek.rs` (new)
- `src-tauri/src/services/mod.rs` (update)
- `src-tauri/Cargo.toml` (verify reqwest dependency)

**Requirements**:
1. Create `DeepSeekClient` struct with API key management
2. Implement `chat()` method for non-streaming requests
3. Support both `deepseek-v4-flash` and `deepseek-v4-full` models
4. Map API errors to application errors
5. Implement exponential backoff retry (3 attempts)
6. Parse and extract token usage from response
7. Handle rate limits (429), timeouts, and network errors
8. Unit tests with mock responses

**Deliverables**:
- Working DeepSeek client
- Error types defined in `src-tauri/src/services/error.rs`
- Unit tests passing

---

### P3-02: Branch Context Builder (Rust)

**Objective**: Assemble ancestor-only context for API requests, ensuring sibling isolation.

**Files to create/modify**:
- `src-tauri/src/services/context_builder.rs` (new)
- Test fixtures for A/B/C/D tree scenarios

**Requirements**:
1. Implement `BranchContextBuilder::build_context(node_id, all_nodes)`
2. Walk from node to root collecting ancestors
3. Format as conversation history: `[{role: "user", content: question}, {role: "assistant", content: answer}, ...]`
4. Validate no sibling nodes are included
5. Integration test: verify A-B-D request excludes sibling C

**Test scenarios**:
```
Root (A)
├── B
│   └── D (requesting node)
└── C (should NOT be in context)
```

Expected: D's context = [A, B] only

**Deliverables**:
- Context builder with ancestor traversal
- A/B/C/D test passing
- Context order validation (root → leaf)

---

### P3-03: Context Budget Control

**Objective**: Prevent context overflow by truncating or warning when approaching token limits.

**Files to modify**:
- `src-tauri/src/services/context_builder.rs`

**Requirements**:
1. Estimate token count (simple heuristic: characters / 3.5)
2. Set soft limit at 40,000 characters (~11k tokens)
3. Truncate oldest ancestors first if over limit
4. Log warning when truncation occurs
5. Test with large conversation trees

**Deliverables**:
- Truncation logic implemented
- Warning logs for debugging
- Test with 50+ node deep chain

---

### P3-04: Session and Root Node Creation Commands

**Objective**: Enable frontend to create new sessions and root questions.

**Files to modify**:
- `src-tauri/src/commands/session.rs`
- `src-tauri/src/commands/node.rs`
- `src-tauri/src/lib.rs` (register commands)

**New Tauri Commands**:
```rust
#[tauri::command]
pub async fn create_session(
    title: String,
    description: String,
    state: State<VaultManagerState>
) -> Result<LearningSession, String>

#[tauri::command]
pub async fn create_root_question(
    session_id: String,
    question: String,
    model: String,
    state: State<VaultManagerState>
) -> Result<LearningNode, String>
```

**Requirements**:
1. Generate UUIDs for new entities
2. Save session and node files immediately
3. Return created entities to frontend
4. Validate inputs (non-empty strings, valid model names)

**Deliverables**:
- Commands registered and callable from frontend
- Files created on disk
- Frontend can trigger creation

---

### P3-05: Create Branch Command with State Machine

**Objective**: Implement the core branch creation flow with proper state transitions.

**Files to create/modify**:
- `src-tauri/src/commands/ai.rs` (implement)
- `src-tauri/src/services/mod.rs`

**New Tauri Command**:
```rust
#[tauri::command]
pub async fn create_branch(
    parent_id: String,
    question: String,
    model: String,
    state: State<VaultManagerState>
) -> Result<LearningNode, String>
```

**State machine flow**:
1. **Draft**: Create node with question, `generation_status: "draft"`
2. Save node to disk (question persisted BEFORE API call)
3. **Generating**: Update status to "generating"
4. Build context from ancestors
5. Call DeepSeek API
6. **Ready/Failed**: Save answer + usage OR save error
7. Update node status and timestamps

**Requirements**:
- Question saved before API call (crash-safe)
- requestId generated for idempotency
- Errors saved to `last_error` field
- Token usage saved to `usage` field
- attempt_count incremented on each try

**Deliverables**:
- create_branch command working end-to-end
- State transitions logged
- Failed nodes recoverable

---

### P3-06: Idempotency and Duplicate Prevention

**Objective**: Prevent duplicate nodes from repeated clicks or retries.

**Files to modify**:
- `src-tauri/src/commands/ai.rs`
- Frontend button components

**Requirements**:
1. Generate `requestId` on first attempt
2. Check if node with same `requestId` exists before creating
3. Return existing node if duplicate detected
4. Frontend: disable "Create Branch" button while generating
5. Session-level mutex to prevent concurrent modifications

**Deliverables**:
- Duplicate detection working
- UI prevents rapid clicks
- Mutex prevents race conditions

---

### P3-07: Create Branch Dialog (Frontend)

**Objective**: Build UI for creating branch questions.

**Files to create**:
- `src/components/CreateBranchDialog.tsx`

**Requirements**:
1. Modal dialog with textarea for question input
2. Model selector (deepseek-v4-flash / deepseek-v4-full)
3. "Thinking mode" toggle (future: enable reasoning)
4. Submit button calls `create_branch` command
5. Loading state during API call
6. Close on success or error

**Deliverables**:
- Dialog component
- Integrated with Tauri command
- Accessible (keyboard navigation, ARIA labels)

---

### P3-08: Trigger Branch Creation from Node Detail Panel

**Objective**: Allow users to create branches from any node.

**Files to modify**:
- `src/components/NodeDetailPanel.tsx`

**Requirements**:
1. "Create Branch" button in node detail panel
2. Opens CreateBranchDialog with parent context
3. Passes parent node ID to command
4. Refreshes graph after branch created
5. Shows loading indicator during creation

**Deliverables**:
- Button integrated
- Dialog opens with correct parent
- Graph updates after creation

---

### P3-09: Node Status Modification

**Objective**: Allow manual editing of question type and learning status.

**Files to modify**:
- `src/components/NodeDetailPanel.tsx`
- `src-tauri/src/commands/node.rs` (add update_node command)

**New Tauri Command**:
```rust
#[tauri::command]
pub async fn update_node_status(
    node_id: String,
    question_type: Option<QuestionType>,
    learning_status: Option<LearningStatus>,
    state: State<VaultManagerState>
) -> Result<(), String>
```

**Requirements**:
1. Dropdowns for question type and learning status
2. Save changes immediately to disk
3. Changes persist across restarts
4. Update graph node styling based on new status

**Deliverables**:
- Update command working
- UI controls functional
- Changes saved to Markdown frontmatter

---

### P3-10: Token Usage Display

**Objective**: Show token consumption statistics in node detail panel.

**Files to modify**:
- `src/components/NodeDetailPanel.tsx`
- Add usage section to display

**Requirements**:
1. Display prompt_tokens, completion_tokens
2. Show cache_hit_tokens / cache_miss_tokens if available
3. Calculate and show total cost (estimate based on DeepSeek pricing)
4. Format large numbers with commas (e.g., "12,345")

**Deliverables**:
- Usage stats visible in panel
- Cost estimation displayed
- Formatted numbers

---

### P3-11: Error Handling and Retry UI

**Objective**: Provide clear error messages and retry capability.

**Files to modify**:
- `src/components/NodeDetailPanel.tsx`
- `src-tauri/src/commands/ai.rs` (add retry_branch command)

**New Tauri Command**:
```rust
#[tauri::command]
pub async fn retry_branch(
    node_id: String,
    state: State<VaultManagerState>
) -> Result<LearningNode, String>
```

**Requirements**:
1. Show `last_error` message if generation failed
2. "Retry" button for failed nodes
3. Retry re-attempts API call with same question
4. Increment `attempt_count` on each retry
5. Toast notifications for success/error

**Deliverables**:
- Error messages displayed
- Retry button functional
- Success/error feedback

---

### P3-12: Integration Testing and Manual Verification

**Objective**: Verify the complete branch Q&A loop works end-to-end.

**Test scenarios**:

1. **Happy path**:
   - Create session
   - Create root question
   - Receive answer
   - Create 2 branches from root
   - Create sub-branch from one branch
   - Verify files on disk

2. **Context isolation (A/B/C/D test)**:
   - Create tree: Root → B → D, Root → C
   - Inspect API payload for D
   - Assert: D's context includes Root and B, excludes C

3. **Error recovery**:
   - Simulate API failure (invalid key)
   - Verify question saved
   - Verify error message shown
   - Fix API key
   - Retry successfully

4. **Concurrency**:
   - Create multiple branches rapidly
   - Verify no duplicate nodes
   - Verify all requests complete

**Deliverables**:
- All test scenarios pass
- Integration test suite added
- Manual test checklist documented

---

## Exit Criteria

Before marking P3 complete, verify:

- [ ] Can create session and root question
- [ ] Can create branch from any node
- [ ] Answers save to Markdown files
- [ ] Only ancestor context sent to API (A/B/C/D test passes)
- [ ] Failed nodes can be retried
- [ ] Token usage displayed correctly
- [ ] No duplicate nodes from rapid clicks
- [ ] Changes persist across app restarts
- [ ] All Rust tests passing
- [ ] All TypeScript linting passing
- [ ] Manual testing checklist complete

---

## Next Phase

After P3 completion, proceed to **P4: Learning Session Organization** to implement the "整理本次学习" feature that generates structured summaries with source links.
