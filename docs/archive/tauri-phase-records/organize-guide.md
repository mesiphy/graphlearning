# Session Organization - Quick Reference

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

## What is Session Organization?

Session Organization uses AI to analyze your learning tree and generate a structured summary containing:
- 📚 **Learning Order:** The optimal sequence for studying your nodes
- 💡 **Core Insights:** Key takeaways with source references
- ❓ **Unresolved Questions:** Topics that need further exploration

## How to Use

### Step 1: Complete Your Learning Session
- Create a root question
- Explore branches (prerequisites, clarifications, deepening questions)
- Continue until you've covered your topic

### Step 2: Organize the Session
1. Click the **📋 Organize** button in the graph toolbar (top-right)
2. Choose a model:
   - `deepseek-chat` - Fast, cost-effective (recommended)
   - `deepseek-reasoner` - More thorough, includes reasoning tokens
3. Click **Organize** and wait 10-60 seconds

### Step 3: View Your Summary
- Summary is saved to `vault/outputs/summary-{sessionId}-{timestamp}.md`
- Open in any Markdown viewer or Obsidian
- Wikilinks (`[[node-id]]`) let you jump back to source nodes

## Example Workflow

```
1. Ask: "What is a graph data structure?"
   ↓
2. Branch into:
   - What are the types of graphs?
   - How are graphs represented in memory?
   - What algorithms work on graphs?
   ↓
3. Click "Organize"
   ↓
4. Get a summary like:
   - Study order: definition → types → representation → algorithms
   - Insight: "Graphs model relationships; choice of representation affects algorithm performance"
   - Unresolved: "How are graphs used in recommendation systems?"
```

## Tips

### When to Organize
- ✅ After exploring 5+ nodes
- ✅ When you're ready to review what you learned
- ✅ Before moving to a new topic
- ❌ Don't organize after every single node (wait until you have content)

### Cost Estimates
- Small session (5-10 nodes): ~$0.001-0.002
- Medium session (10-30 nodes): ~$0.002-0.005
- Large session (30+ nodes): ~$0.005-0.01

### Troubleshooting

**Problem:** "Cannot organize empty session"  
**Solution:** Add at least one node before organizing

**Problem:** "API key not configured"  
**Solution:** Set your DeepSeek API key in settings (⚙️ button)

**Problem:** Organization fails  
**Solution:** Check `vault/outputs/_failed/` for debug logs

**Problem:** Summary path not showing  
**Solution:** Check your vault's `outputs/` directory manually

## Output Format

Each summary includes:

```markdown
# Learning Summary: [Session Title]

**Session ID:** session-xxx
**Created:** ISO timestamp
**Status:** organized

---

## 📚 Recommended Learning Order

### 1. [Node Question] (question-type)
**Rationale:** Why to study this first
→ [[node-id]]

---

## 💡 Core Insights

### [Insight Title]
[Description of key takeaway]

**Sources:** [[node-1]], [[node-2]]

---

## ❓ Unresolved Questions

### [Question]
**Reason:** Why this wasn't fully answered
**Related Nodes:** [[node-3]]
```

## Integration with Obsidian

If using an Obsidian vault:
1. Summaries automatically work with wikilinks
2. Hover over `[[node-id]]` to preview node content
3. Click links to open full node files
4. Use backlinks to see which summaries reference a node

## API Models

### deepseek-chat
- **Speed:** Fast (10-30 seconds)
- **Cost:** ~$0.14 per 1M tokens
- **Best for:** Quick summaries, frequent use
- **Output:** Concise, well-structured

### deepseek-reasoner
- **Speed:** Slower (30-120 seconds)
- **Cost:** ~$0.55 per 1M tokens (includes reasoning)
- **Best for:** Complex sessions, important reviews
- **Output:** More detailed reasoning, deeper insights

## Next Steps

After organizing:
1. Read the summary to review your learning
2. Follow up on unresolved questions with new branches
3. Use the learning order to revisit nodes systematically
4. Archive the session (future feature) when complete

---

**Pro Tip:** Organize multiple times as your session evolves. Each summary is timestamped, so you can track how your understanding deepened over time.
