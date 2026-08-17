# LearnBranch 原型草图 - AI 图像生成提示词

> 历史归档：本文不代表当前实现或发布状态；请从仓库根 README.md 获取现行说明。

> 适用于：GPT-4 with DALL-E 3, Midjourney, Stable Diffusion
> 目标：生成 6 个核心界面的低保真线框图草图

## 使用说明

### 方法 1：直接使用 ChatGPT（最简单）

1. 打开 ChatGPT（需要 Plus 订阅）
2. 复制下面的提示词
3. 发送给 ChatGPT
4. 下载生成的图片
5. 保存到 `docs/design/sketches/exports/`

### 方法 2：使用 API（批量生成）

```bash
# 安装 OpenAI SDK
npm install openai

# 使用下面的脚本批量生成
node scripts/generate-prototype-sketches.mjs
```

---

## 提示词模板结构

所有提示词遵循统一格式：

```
[风格描述] + [界面类型] + [布局说明] + [关键元素] + [标注说明] + [技术要求]
```

**通用风格前缀**（所有草图都加上）：
```
A hand-drawn wireframe sketch in black and white, simple lines, 
minimalist style, UI/UX design sketch, low-fidelity mockup, 
pencil sketch aesthetic, clean and professional, no colors except 
black lines and text on white background
```

---

## S1: 会话首页草图

### 提示词（中文 → 英文翻译）

**中文版**：
```
一个手绘线框图草图，黑白配色，简洁线条，极简风格，UI/UX 设计草图，
低保真原型，铅笔素描美学，干净专业。

界面类型：桌面应用程序主页

布局说明：
- 顶部：应用标题 "LearnBranch"
- 左侧：侧边栏导航菜单
- 主要区域：会话列表卡片

关键元素：
1. 标题栏：显示 "我的学习会话" 标题
2. 两个会话卡片，每个包含：
   - 会话标题（如 "Transformer 学习"）
   - 元数据（"12 nodes • 2 hours ago"）
   - 卡片边框
3. 底部：大号按钮 "+ 创建新学习会话"
4. 空态提示：当没有会话时显示引导文字

标注说明：
- 用箭头标注关键交互点
- 在卡片旁边写 "点击打开会话"
- 在按钮旁边写 "创建新会话"

技术要求：
- 16:10 宽屏比例
- 留白充足
- 字体清晰可读
- 所有文字使用英文或简化符号
```

**英文版（直接使用）**：
```
A hand-drawn wireframe sketch in black and white, simple lines, 
minimalist style, UI/UX design sketch, low-fidelity mockup, 
pencil sketch aesthetic, clean and professional.

Interface type: Desktop application home page

Layout description:
- Top: Application title "LearnBranch"
- Left: Sidebar navigation menu
- Main area: Session list with cards

Key elements:
1. Header: "My Learning Sessions" title
2. Two session cards, each containing:
   - Session title (e.g., "Transformer Learning")
   - Metadata ("12 nodes • 2 hours ago")
   - Card border outline
3. Bottom: Large button "+ Create New Learning Session"
4. Empty state: Guidance text when no sessions exist

Annotations:
- Use arrows to mark key interaction points
- Write "Click to open" next to cards
- Write "Create new" next to button

Technical requirements:
- 16:10 widescreen ratio
- Generous whitespace
- Clear, readable text
- All text in English or simplified symbols
- No shadows or gradients, just clean lines
```

---

## S2: 对话地图主界面草图

### 提示词（英文）

```
A hand-drawn wireframe sketch in black and white, simple lines, 
minimalist style, UI/UX design sketch, low-fidelity mockup, 
pencil sketch aesthetic, clean and professional.

Interface type: Split-pane desktop interface with map and detail panel

Layout description:
- Top toolbar: Back button, session title, search bar, filter, focus, more menu
- Left side (60%): Tree/graph visualization area
- Right side (40%): Node detail panel
- Clear vertical divider between left and right

Left panel - Conversation map:
1. Root node at top-left: filled circle labeled "Root" with "●" symbol
2. Two branch nodes connected by lines:
   - Branch1: filled circle "●" with line connecting to root
   - Branch2: half-filled circle "◐" with line connecting to root
3. Child node under Branch1: empty circle "○" labeled "Current"
4. Connection lines between nodes (simple straight lines)
5. Legend box at bottom: "● Ready  ◐ Exploring  ○ Todo"

Right panel - Node detail:
1. Header: "● Current Node" with title "Scaled Dot-Product Attention"
2. Section 1: "Node Note" with button "[Open Node Note ↗]" and path
3. Section 2: "Source Note" with button "[Open Source Note ↗]" and path
4. Section 3: "Ancestor Path" showing "Root → Branch1 → Current"
5. Section 4: "Create Branch" with text input box and submit button

Annotations:
- Arrow pointing to selected node: "Selected node"
- Arrow pointing to right panel: "Detail panel"
- Arrow between sections: "Two different note types"

Technical requirements:
- 16:9 widescreen ratio
- Clear separation between map and panel
- All buttons drawn as rectangles with text
- Circles for nodes (filled/half/empty for different states)
- No colors, only black lines and white background
```

---

## S3: 节点详情面板（放大视图）

### 提示词（英文）

```
A hand-drawn wireframe sketch in black and white, simple lines, 
minimalist style, UI/UX design sketch, low-fidelity mockup, 
pencil sketch aesthetic, clean and professional.

Interface type: Detailed panel layout, vertical sections

Layout description:
A single vertical panel divided into 5 clear sections with horizontal dividers

Section 1 - Node Header (top):
- Status indicator: filled circle "●" 
- Text: "Current Node"
- Title: "Why divide by √d in attention?"
- Metadata: "created: 2 hours ago"

Section 2 - Node Note (primary):
- Icon: 📄 symbol
- Label: "Node Note (Primary)"
- Large button: "[Open Node Note ↗]"
- Path text: "AI Learning/Sessions/.../03-scaled-dot-product.md"
- Draw button as thick-bordered rectangle

Section 3 - Source Note (secondary):
- Icon: 🔗 symbol
- Label: "Source Note (Reference Material)"
- Status: "✓ Linked"
- Secondary button: "[Open Source Note ↗]"
- Small button: "[More ▼]"
- Path text: "Notes/attention-mechanism.md"
- Draw button as thin-bordered rectangle

Section 4 - Context Path:
- Icon: 🔄 symbol
- Label: "Ancestor Path"
- Breadcrumb: "Root → Self-Attention → Current"
- Info line: "Send scope: 3 nodes • ~18,400 chars"
- Collapsible arrow: "[Expand Details ▼]"

Section 5 - Branch Composer (bottom):
- Icon: ➕ symbol
- Label: "Create Branch"
- Large text input box (rectangular with multiple lines)
- Placeholder text: "Enter your question..."
- Two buttons at bottom:
  - Link button: "[📎 Add Excerpt]"
  - Primary button: "[Submit]"

Annotations:
- Arrow pointing to Section 2: "Main note - always available"
- Arrow pointing to Section 3: "Optional reference - can be missing"
- Arrow between sections: "Clear visual hierarchy"

Technical requirements:
- Portrait orientation (9:16)
- Each section has clear horizontal divider line
- Primary button (thick border) vs secondary button (thin border)
- Icons as simple symbols
- Clear spacing between sections
- All text left-aligned
```

---

## S4: 来源笔记的三种状态

### 提示词（英文）

```
A hand-drawn wireframe sketch in black and white, simple lines, 
minimalist style, UI/UX design sketch, low-fidelity mockup, 
pencil sketch aesthetic, clean and professional.

Interface type: Three side-by-side state comparison cards

Layout description:
Three equal-width cards arranged horizontally, each showing a different state

Card 1 - Unlinked State (left):
- Header: "🔗 Source Note"
- Status icon: "○" empty circle
- Status text: "Unlinked"
- Button: "[Link Source Note]" (thin border)
- Bottom text: "(Optional reference)"

Card 2 - Available State (middle):
- Header: "🔗 Source Note"
- Status icon: "✓" checkmark
- Status text: "Linked"
- File name: "attention-mechanism.md"
- Primary button: "[Open ↗]" (thick border)
- Secondary button: "[More ▼]" (small, thin border)

Card 3 - Missing State (right):
- Header: "🔗 Source Note"
- Status icon: "⚠️" warning triangle
- Status text: "File moved or deleted"
- Path text: "Original: Notes/old.md" (strikethrough)
- Two buttons:
  - "[Relink]" (thick border)
  - "[Remove Link]" (thin border)

Annotations:
- Above Card 1: "Empty state - not an error"
- Above Card 2: "Normal state - file exists"
- Above Card 3: "Error state - needs action"
- Arrows connecting states showing progression

Technical requirements:
- Landscape orientation (16:9)
- Three equal columns
- Clear borders around each card
- Different visual weight for each state
- Status icons clearly distinct
- All text centered within cards
```

---

## S5: 创建分支流程（步骤图）

### 提示词（英文）

```
A hand-drawn wireframe sketch in black and white, simple lines, 
minimalist style, UI/UX design sketch, low-fidelity mockup, 
pencil sketch aesthetic, clean and professional.

Interface type: Vertical step-by-step flow diagram

Layout description:
Four steps arranged vertically with arrows connecting them

Step 1 - Select Parent Node (top):
- Box containing: Tree diagram with one node highlighted
- Node representation: Circle with dotted border (selected state)
- Label: "Step 1: Select parent node"
- Text inside: "(Node becomes highlighted)"

↓ (downward arrow)

Step 2 - Enter Question:
- Box containing: Input form
- Title: "➕ Create Branch"
- Large text input rectangle
- Text inside input: "Why divide by √d?"
- Button: "[Submit]"
- Label: "Step 2: Enter question"

↓ (downward arrow)

Step 3 - Generating:
- Box containing: Progress indicator
- Icon: "⏳" hourglass symbol
- Title: "Generating..."
- Breadcrumb: "Root → B1 → New"
- Info: "Sending: 3 nodes"
- Button: "[Cancel]"
- Label: "Step 3: Generating"

↓ (downward arrow)

Step 4 - Complete:
- Box containing: Success message
- Icon: "✓" checkmark
- Title: "Generation complete"
- Text: "New node added to tree"
- Button: "[Open Node Note]"
- Label: "Step 4: Complete"

Annotations:
- Side label for entire flow: "User journey: Create branch"
- Arrow pointing to Step 2: "User input happens here"
- Arrow pointing to Step 3: "Context shown during generation"

Technical requirements:
- Portrait orientation (taller than wide)
- Each step in a box with clear borders
- Large arrows between steps
- Progressive disclosure of information
- Step numbers clearly marked (1, 2, 3, 4)
- All boxes same width, varying height
```

---

## S6: 50 节点密集图

### 提示词（英文）

```
A hand-drawn wireframe sketch in black and white, simple lines, 
minimalist style, UI/UX design sketch, low-fidelity mockup, 
pencil sketch aesthetic, clean and professional.

Interface type: Dense tree visualization with search and controls

Layout description:
- Top: Search bar and results banner
- Main: Large tree/graph with many nodes
- Bottom: Control buttons and legend
- Right: Search results list

Top section:
- Search input: "[Search: attention] 3 results found"
- Filter buttons: small rectangles

Main area - Dense tree:
- Root node at left: large filled circle "●"
- Current path (highlighted): thick line connecting 4 nodes
  Show as: ●═══●═══●═══● (thick double lines)
- Branch 1 (exploring): 3 nodes with thin lines
  Show as: ●─◐─◐─◐ (half-filled circles)
- Branch 2 (todo): 2 nodes with dashed lines
  Show as: ●─○─○ (empty circles)
- Branch 3 (completed): 4 nodes with thick lines
  Show as: ●─●─●─● (all filled)
- Total: approximately 15-20 visible nodes
- Some nodes with text "...", indicating collapsed children
- Nodes at different depths showing tree structure

Right panel - Search results list:
1. "Self-Attention Mechanism ●"
2. "Multi-Head Attention ◐"
3. "Scaled Dot-Product ●"

Bottom controls:
- Button: "[Focus Current Branch]"
- Button: "[Expand All]"
- Legend: "● Ready  ◐ Exploring  ○ Todo"

Annotations:
- Arrow to current path: "Current branch highlighted"
- Arrow to collapsed node: "Collapsed: shows child count"
- Arrow to search results: "Click to locate in map"

Technical requirements:
- 16:9 landscape orientation
- Many nodes, but keep readable
- Different line styles (solid, dashed, thick) for different states
- Clear visual hierarchy (current path most prominent)
- Search results synchronized with map highlights
- Some nodes with "+3" notation (collapsed children count)
```

---

## 批量生成脚本

创建 `scripts/generate-prototype-sketches.mjs`：

```javascript
#!/usr/bin/env node
import OpenAI from 'openai';
import fs from 'fs/promises';
import path from 'path';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const prompts = {
  'S1-home': `A hand-drawn wireframe sketch in black and white, simple lines, minimalist style, UI/UX design sketch, low-fidelity mockup, pencil sketch aesthetic, clean and professional.

Interface type: Desktop application home page

Layout description:
- Top: Application title "LearnBranch"
- Left: Sidebar navigation menu
- Main area: Session list with cards

Key elements:
1. Header: "My Learning Sessions" title
2. Two session cards, each containing:
   - Session title (e.g., "Transformer Learning")
   - Metadata ("12 nodes • 2 hours ago")
   - Card border outline
3. Bottom: Large button "+ Create New Learning Session"
4. Empty state: Guidance text when no sessions exist

Annotations:
- Use arrows to mark key interaction points
- Write "Click to open" next to cards
- Write "Create new" next to button

Technical requirements:
- 16:10 widescreen ratio
- Generous whitespace
- Clear, readable text
- All text in English or simplified symbols
- No shadows or gradients, just clean lines`,

  'S2-map-main': `[上面 S2 的完整提示词]`,
  
  'S3-node-detail': `[上面 S3 的完整提示词]`,
  
  'S4-source-states': `[上面 S4 的完整提示词]`,
  
  'S5-branch-flow': `[上面 S5 的完整提示词]`,
  
  'S6-dense-map': `[上面 S6 的完整提示词]`,
};

async function generateSketch(name, prompt) {
  console.log(`Generating ${name}...`);
  
  try {
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1792x1024", // 横向
      quality: "standard",
      style: "natural", // 更适合线框图
    });

    const imageUrl = response.data[0].url;
    
    // 下载图片
    const imageResponse = await fetch(imageUrl);
    const imageBuffer = await imageResponse.arrayBuffer();
    
    // 保存到本地
    const outputPath = path.join(
      'docs/design/sketches/exports',
      `${name}.png`
    );
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, Buffer.from(imageBuffer));
    
    console.log(`✓ Saved: ${outputPath}`);
    return { name, success: true, path: outputPath };
    
  } catch (error) {
    console.error(`✗ Failed to generate ${name}:`, error.message);
    return { name, success: false, error: error.message };
  }
}

async function main() {
  console.log('LearnBranch Prototype Sketch Generator\n');
  
  const results = [];
  
  for (const [name, prompt] of Object.entries(prompts)) {
    const result = await generateSketch(name, prompt);
    results.push(result);
    
    // 避免触发速率限制
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  // 汇总
  console.log('\n=== Generation Summary ===');
  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);
  
  console.log(`✓ Successful: ${successful.length}`);
  console.log(`✗ Failed: ${failed.length}`);
  
  if (failed.length > 0) {
    console.log('\nFailed sketches:');
    failed.forEach(f => console.log(`  - ${f.name}: ${f.error}`));
  }
}

main().catch(console.error);
```

**使用方法**：

```bash
# 1. 设置 API Key
export OPENAI_API_KEY="sk-..."

# 2. 安装依赖
npm install openai

# 3. 运行生成
node scripts/generate-prototype-sketches.mjs

# 4. 查看结果
ls docs/design/sketches/exports/
```

---

## 提示词优化技巧

### 让 AI 生成更好线框图的技巧

**✅ 好的提示词特征**：
```
1. 明确说明 "wireframe sketch" 和 "low-fidelity"
2. 强调 "black and white, simple lines"
3. 列出具体元素（按钮、文本框、卡片）
4. 说明布局比例（60/40 分屏）
5. 要求标注和箭头说明
```

**❌ 避免的描述**：
```
1. "beautiful", "modern", "colorful"（会生成高保真）
2. "realistic", "3D", "detailed"（太写实）
3. 模糊的布局描述（"some buttons"）
4. 没有说明元素关系（位置、连接）
```

### 如果生成的不理想

**问题 1：太精美（不像草图）**
```
添加到提示词开头：
"Rough hand-drawn sketch, imperfect lines, as if drawn with pencil on paper"
```

**问题 2：布局混乱**
```
添加具体坐标描述：
"Top 20% area: toolbar
Left 60% area: map
Right 40% area: panel"
```

**问题 3：文字不清晰**
```
添加要求：
"All text labels must be clearly readable in English"
或者：
"Use placeholder boxes labeled [Button], [Text], [Icon]"
```

**问题 4：没有标注**
```
明确要求：
"Add annotation arrows pointing to key elements with labels like 'Click here', 'Selected state', etc."
```

---

## 对比：AI 生成 vs 手绘 vs Figma

| 维度 | AI 生成 | 手绘 | Figma |
|------|---------|------|-------|
| **速度** | ⚡⚡⚡ 5分钟/张 | ⚡⚡ 30分钟/张 | ⚡ 1小时/张 |
| **成本** | $0.04/张 | $0 | $0 |
| **学习曲线** | ⭐ 写提示词 | ⭐ 零门槛 | ⭐⭐⭐ 需学习 |
| **精确控制** | ⭐⭐ 中等 | ⭐ 低 | ⭐⭐⭐ 高 |
| **可迭代性** | ⭐⭐ 需重新生成 | ⭐ 需重画 | ⭐⭐⭐ 随时修改 |
| **适合阶段** | Week 1 快速验证 | Week 1 快速验证 | Week 3 高保真 |

**推荐组合**：
```
Day 1: AI 生成初版 → 快速看效果
Day 2: 手绘修改细节 → 添加标注
Day 3: 测试验证 → 记录反馈
Day 4-5: Figma 重绘（如需要）→ 进入高保真
```

---

## 成本估算

### OpenAI DALL-E 3 定价（2024年）

- **标准质量 1024x1024**: $0.040/张
- **标准质量 1792x1024**: $0.080/张（推荐，更适合界面）
- **高质量 1024x1024**: $0.080/张

**生成 6 张草图成本**：
```
6 张 × $0.080 = $0.48（约 ¥3.5）
```

加上可能的重试（每张 2-3 次）：
```
总成本约 $1.5 - $2（约 ¥10-15）
```

**相比**：
- 雇佣设计师：$50-100/小时
- Balsamiq 订阅：$9/月
- Figma 团队版：$15/月/人

**AI 生成是最便宜的原型方案。**

---

## 常见问题

### Q1: 生成的图片能商用吗？

**A**: 根据 OpenAI 政策（2024）：
- ✅ 你拥有生成图片的权利
- ✅ 可以用于商业项目
- ✅ 不需要标注 "AI Generated"
- ⚠️ 但线框图本身没什么版权价值

### Q2: 为什么不直接用 Midjourney？

**A**: 对比：

| 特性 | DALL-E 3 | Midjourney |
|------|----------|------------|
| 提示词理解 | ⭐⭐⭐ 精确 | ⭐⭐ 更艺术化 |
| 线框图质量 | ⭐⭐⭐ 好 | ⭐⭐ 中等 |
| 文字渲染 | ⭐⭐ 中等 | ⭐ 较差 |
| 使用便捷性 | ⭐⭐⭐ ChatGPT | ⭐⭐ Discord |
| 价格 | $20/月（GPT Plus）| $10/月（基础）|

**结论**：DALL-E 3 更适合生成 UI 线框图。

### Q3: 如何让 AI 生成特定风格？

**A**: 添加风格参考：

```
Style reference: Similar to Balsamiq wireframes, 
hand-drawn aesthetic like Jake Knapp's sketches,
clean like Apple's early design sketches
```

### Q4: 可以让 AI 生成中文标注吗？

**A**: 可以，但效果一般：

```
不推荐：
"所有标注使用中文"

推荐：
1. 生成英文版
2. 下载后手动添加中文标注
3. 或使用 Photoshop/Figma 覆盖文字
```

### Q5: 如何批量生成不同尺寸？

**A**: 修改脚本中的 `size` 参数：

```javascript
// 横向宽屏（适合桌面应用）
size: "1792x1024"

// 方形（适合移动端）
size: "1024x1024"

// 竖向（适合详情面板）
size: "1024x1792"
```

---

## 下一步行动

### 🎨 立即尝试（5分钟）

1. **打开 ChatGPT**（需要 Plus）
2. **复制 S1 的提示词**（上面第一个）
3. **发送并等待生成**（约 30 秒）
4. **下载图片**
5. **查看效果**

### 📊 验证质量

生成后问自己：
- [ ] 能看清楚布局结构吗？
- [ ] 关键按钮和区域清晰吗？
- [ ] 可以用来给测试者讲解吗？
- [ ] 比自己手绘快吗？

### 🔄 迭代优化

如果不满意：
- 调整提示词（添加更多细节）
- 重新生成（通常 2-3 次能得到满意结果）
- 或者手绘补充细节

---

## 总结

**AI 生成草图的优势**：
- ✅ 极快（5 分钟 vs 30 分钟）
- ✅ 极便宜（$0.08/张）
- ✅ 可批量（一次生成 6 张）
- ✅ 零学习成本

**适合场景**：
- ✅ Week 1 快速可视化想法
- ✅ 需要多个方案对比
- ✅ 向非技术人员展示概念
- ✅ 项目初期探索

**不适合场景**：
- ❌ 需要像素级精确控制
- ❌ 需要频繁迭代细节
- ❌ 准备直接进入开发（应该用 Figma）

**最佳实践**：
```
AI 生成（初版）→ 手绘补充（标注）→ 用户测试（验证）→ Figma（高保真）
```

**现在就试试吧！** 🚀
