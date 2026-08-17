#!/usr/bin/env node

/**
 * LearnBranch Prototype Sketch Generator
 *
 * 使用 OpenAI DALL-E 3 批量生成原型草图
 *
 * 使用方法：
 *   export OPENAI_API_KEY="sk-..."
 *   node scripts/generate-prototype-sketches.mjs
 */

import OpenAI from 'openai';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 初始化 OpenAI 客户端
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 草图提示词定义
const prompts = {
  'S1-home': `A hand-drawn wireframe sketch in black and white, simple lines, minimalist style, UI/UX design sketch, low-fidelity mockup, pencil sketch aesthetic, clean and professional.

Interface type: Desktop application home page for a learning session manager

Layout description:
- Top: Application title "LearnBranch" centered
- Below title: Section header "My Learning Sessions"
- Main area: Vertical list of session cards
- Bottom: Large action button

Key elements:
1. Header bar with title "LearnBranch"
2. Two session cards in vertical list:
   Card 1:
   - Title: "Transformer Learning"
   - Meta info: "12 nodes • 2 hours ago"
   - Card has rounded rectangle border
   Card 2:
   - Title: "React Hooks Deep Dive"
   - Meta info: "8 nodes • yesterday"
   - Card has rounded rectangle border
3. Large button at bottom: "+ Create New Learning Session"
4. Empty state hint (small text): "No sessions yet. Create your first one!"

Annotations:
- Arrow pointing to card: "Click to open session"
- Arrow pointing to button: "Start new learning"
- Small note: "Recent sessions first"

Technical requirements:
- 16:10 widescreen ratio (1792x1024 pixels)
- Generous whitespace between elements
- Clear hierarchy: title > cards > button
- All text in English
- Hand-drawn aesthetic, imperfect lines
- No colors except black lines on white background`,

  'S2-map-main': `A hand-drawn wireframe sketch in black and white, simple lines, minimalist style, UI/UX design sketch, low-fidelity mockup, pencil sketch aesthetic, clean and professional.

Interface type: Split-pane desktop interface showing conversation map and detail panel

Layout description:
- Top toolbar spanning full width
- Main area split: 60% left (map), 40% right (panel)
- Clear vertical divider line between sections

Top toolbar (left to right):
- Back arrow button "[←]"
- Session title "Transformer Learning"
- Search box "[🔍 Search...]"
- Filter dropdown "[Filter ▼]"
- Focus button "[Focus]"
- More menu "[More ▼]"

Left panel - Conversation Map (60%):
1. Tree structure with nodes and connecting lines:
   - Root node at top-left: filled circle "●" labeled "Root"
   - Two branches from root with straight lines:
     Branch 1: filled circle "●" labeled "Branch1"
       └─ Child: empty circle "○" labeled "Current" (has selection border)
     Branch 2: half-filled circle "◐" labeled "Branch2"
2. Legend at bottom left:
   "● Ready  ◐ Exploring  ○ Todo"

Right panel - Node Detail (40%):
1. Header: "● Current Node" (with filled circle icon)
2. Title: "Scaled Dot-Product Attention"
3. Primary button: "[Open Node Note ↗]" (thick border)
   Path: ".../03-scaled-dot.md"
4. Secondary section: "[Open Source Note ↗]" (thin border)
   Path: "Notes/attention.md"
5. Context info: "Root → Branch1 → Current"
   "Send scope: 3 nodes • ~18K chars"
6. Input area: "Create Branch"
   Text box (rectangle): "[Enter your question...]"
   Submit button: "[Submit]"

Annotations:
- Arrow to selected node: "Selected node (highlighted)"
- Arrow to right panel: "Shows details"
- Arrow to buttons: "Two types of notes"

Technical requirements:
- 16:9 landscape ratio (1792x1024)
- Clear 60/40 split
- Vertical divider line between map and panel
- Different button styles: thick border (primary) vs thin border (secondary)
- Hand-drawn lines connecting tree nodes
- No colors, only black lines on white`,

  'S3-node-detail': `A hand-drawn wireframe sketch in black and white, simple lines, minimalist style, UI/UX design sketch, low-fidelity mockup, pencil sketch aesthetic, clean and professional.

Interface type: Detailed vertical panel layout with clear sections

Layout description:
A single tall vertical panel divided into 5 sections with horizontal divider lines

Section 1 - Header (top):
- Status icon: filled circle "●"
- Label: "Current Node"
- Title: "Why divide by √d in attention?"
- Timestamp: "created: 2 hours ago"

Section 2 - Node Note (Primary):
- Icon: "📄" document symbol
- Label: "Node Note (Primary Learning Material)"
- Large button with thick border: "[Open Node Note ↗]"
- Path below button: "AI Learning/Sessions/.../03-scaled-dot-product.md"
- Small text: "Always available for this node"

Section 3 - Source Note (Secondary):
- Icon: "🔗" link symbol
- Label: "Source Note (Reference Material)"
- Status badge: "✓ Linked"
- Medium button with thin border: "[Open Source Note ↗]"
- Small button: "[More ▼]"
- Path: "Notes/attention-mechanism.md"
- Small text: "Optional - tracks original inspiration"

Section 4 - Context Path:
- Icon: "🔄" cycle symbol
- Label: "Ancestor Path & Send Scope"
- Breadcrumb trail: "Root → Self-Attention → Current"
- Info line: "Send scope: 3 nodes • ~18,400 characters"
- Expandable link: "[Expand Details ▼]"

Section 5 - Branch Composer (bottom):
- Icon: "➕" plus symbol
- Label: "Create Branch"
- Large text input box (rectangular, multi-line height):
  Placeholder: "Enter your question..."
- Two buttons below:
  Left: "[📎 Add Excerpt]" (thin border)
  Right: "[Submit]" (thick border, primary)

Annotations:
- Arrow to Section 2 button: "Main note - thick border"
- Arrow to Section 3 button: "Reference - thin border"
- Arrow between sections: "Clear visual separation"
- Side note: "5 distinct sections"

Technical requirements:
- Portrait orientation (taller than wide), 9:16 ratio
- Each section clearly separated by horizontal lines
- Primary actions (thick border) vs secondary (thin border)
- Icons as simple hand-drawn symbols
- Generous padding within each section
- All text left-aligned
- No colors, only black on white`,

  'S4-source-states': `A hand-drawn wireframe sketch in black and white, simple lines, minimalist style, UI/UX design sketch, low-fidelity mockup, pencil sketch aesthetic, clean and professional.

Interface type: Three state comparison cards side by side

Layout description:
Three equal-width cards arranged horizontally, each showing different state of source note linking

Card 1 - UNLINKED State (left):
- Header: "🔗 Source Note"
- Status icon: "○" empty circle
- Status text: "Unlinked"
- Description: "No reference material linked"
- Button (thin border): "[Link Source Note]"
- Small text: "(Optional - not required)"

Card 2 - AVAILABLE State (middle):
- Header: "🔗 Source Note"
- Status icon: "✓" checkmark
- Status text: "Linked"
- File name: "attention-mechanism.md"
- File path: "Notes/attention-mechanism.md"
- Primary button (thick border): "[Open ↗]"
- Secondary button (small, thin): "[More ▼]"
- Small text: "Last checked: 2 min ago"

Card 3 - MISSING State (right):
- Header: "🔗 Source Note"
- Status icon: "⚠️" warning triangle
- Status text: "File Moved or Deleted"
- Original path (with strikethrough): "~~Notes/old-file.md~~"
- Description: "Original file cannot be found"
- Two buttons:
  Top: "[Relink]" (thick border)
  Bottom: "[Remove Link]" (thin border)

Visual differences:
- Card 1: Neutral, empty state (no warning)
- Card 2: Normal state (clean, organized)
- Card 3: Warning state (triangle icon, strikethrough text)

Annotations:
- Above Card 1: "Empty - not an error"
- Above Card 2: "Normal - file exists"
- Above Card 3: "Error - needs user action"
- Arrows showing state transitions

Technical requirements:
- Landscape orientation 16:9
- Three equal-width columns
- Clear borders around each card
- Different visual weight for each state
- Icons clearly distinct
- Strikethrough text for missing file path
- All text centered within cards
- No colors, only black lines on white`,

  'S5-branch-flow': `A hand-drawn wireframe sketch in black and white, simple lines, minimalist style, UI/UX design sketch, low-fidelity mockup, pencil sketch aesthetic, clean and professional.

Interface type: Vertical flow diagram showing step-by-step process

Layout description:
Four sequential steps arranged vertically with connecting arrows

Step 1 - Select Parent Node (top):
- Box with border
- Label: "STEP 1: Select Parent Node"
- Content: Simple tree diagram
  ● Root
  └─ ● Branch1 (shown with dotted selection border)
     └─ ○ Child
- Annotation: "(Click node to select it)"

↓ Large downward arrow

Step 2 - Enter Question:
- Box with border
- Label: "STEP 2: Enter Question"
- Content: Input form
  Header: "➕ Create Branch"
  Text input (large rectangle): "Why divide by √d?"
  Button: "[Submit]"
- Annotation: "(User types their question)"

↓ Large downward arrow

Step 3 - Generating:
- Box with border
- Label: "STEP 3: Generating..."
- Content: Progress state
  Icon: "⏳" hourglass
  Text: "Generating answer..."
  Breadcrumb: "Root → Branch1 → New"
  Info: "Sending: 3 nodes context"
  Button: "[Cancel]" (thin border)
- Annotation: "(Model processing request)"

↓ Large downward arrow

Step 4 - Complete:
- Box with border
- Label: "STEP 4: Complete"
- Content: Success state
  Icon: "✓" large checkmark
  Text: "New node created successfully"
  Updated tree showing new node
  Button: "[Open Node Note]" (thick border)
- Annotation: "(Node added to tree)"

Side annotations:
- Left side: "User Journey: Create Branch"
- Arrow to Step 2: "Main user input"
- Arrow to Step 3: "Visible progress"

Technical requirements:
- Portrait orientation (taller than wide)
- Each step in bordered box
- Large arrows between steps
- Step numbers prominent (1, 2, 3, 4)
- Progressive information disclosure
- All boxes same width, varying height
- Icons as simple symbols
- No colors, black on white`,

  'S6-dense-map': `A hand-drawn wireframe sketch in black and white, simple lines, minimalist style, UI/UX design sketch, low-fidelity mockup, pencil sketch aesthetic, clean and professional.

Interface type: Dense tree/graph visualization with search and controls

Layout description:
- Top: Search bar with results banner
- Main: Large tree map with approximately 20 visible nodes
- Right sidebar: Search results list
- Bottom: Control buttons and legend

Top Section:
- Search input: "[🔍 Search: attention] 3 results found"
- Small filter buttons next to search

Main Area - Dense Tree (large, left 70%):
Root at left, branching to right:

Current Path (highlighted with thick lines):
● Root ═══ ● Node2 ═══ ● Node5 ═══ ● Current
(thick double lines connecting them)

Branch 1 (exploring state):
From Root:
● ─ ◐ ─ ◐ ─ ◐
(thin lines, half-filled circles)

Branch 2 (todo state):
From Node2:
● ─ ○ ─ ○
(dashed lines, empty circles)

Branch 3 (completed):
From Node5:
● ─ ● ─ ● ─ ●
(solid lines, filled circles)

Collapsed nodes:
Some nodes show "+3" notation (indicating hidden children)

Node labels (small text):
- "Transformer"
- "Self-Attention"
- "Multi-Head..."
- "Scaled Dot..."

Right Sidebar - Search Results (30%):
Header: "Results (3)"
List:
1. "● Self-Attention Mechanism"
2. "◐ Multi-Head Attention"
3. "● Scaled Dot-Product"

Bottom Controls:
- Button: "[Focus Current Branch]"
- Button: "[Expand All]"
- Button: "[Reset View]"
- Legend: "● Ready  ◐ Exploring  ○ Todo"

Annotations:
- Arrow to current path: "Current branch - prominent"
- Arrow to "+3" node: "Collapsed - click to expand"
- Arrow to search result: "Click to locate in map"

Technical requirements:
- 16:9 landscape orientation
- Approximately 15-20 visible nodes
- Different line styles: thick (current), thin (active), dashed (todo)
- Different node states: filled, half-filled, empty
- Some text truncated with "..."
- Visual hierarchy: current path most prominent
- Search results synchronized with map
- No colors, only black lines and white background
- Hand-drawn, slightly imperfect lines`,
};

/**
 * 生成单个草图
 */
async function generateSketch(name, prompt) {
  console.log(`\n📝 Generating ${name}...`);

  try {
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1792x1024", // 横向宽屏，适合桌面应用界面
      quality: "standard", // 标准质量，节省成本
      style: "natural", // 自然风格，更适合线框图
    });

    const imageUrl = response.data[0].url;
    console.log(`✓ Image generated: ${imageUrl.substring(0, 60)}...`);

    // 下载图片
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.status}`);
    }
    const imageBuffer = await imageResponse.arrayBuffer();

    // 确保输出目录存在
    const outputDir = path.join(__dirname, '..', 'docs', 'design', 'sketches', 'exports');
    await fs.mkdir(outputDir, { recursive: true });

    // 保存到本地
    const outputPath = path.join(outputDir, `${name}.png`);
    await fs.writeFile(outputPath, Buffer.from(imageBuffer));

    console.log(`✓ Saved to: ${path.relative(process.cwd(), outputPath)}`);
    return {
      name,
      success: true,
      path: outputPath,
      url: imageUrl,
    };

  } catch (error) {
    console.error(`✗ Failed to generate ${name}:`, error.message);
    return {
      name,
      success: false,
      error: error.message
    };
  }
}

/**
 * 主函数
 */
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║   LearnBranch Prototype Sketch Generator                  ║');
  console.log('║   Using OpenAI DALL-E 3                                    ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  // 检查 API Key
  if (!process.env.OPENAI_API_KEY) {
    console.error('❌ Error: OPENAI_API_KEY environment variable is not set.');
    console.error('\nPlease set your API key:');
    console.error('  export OPENAI_API_KEY="sk-..."');
    console.error('\nOr on Windows:');
    console.error('  set OPENAI_API_KEY=sk-...');
    process.exit(1);
  }

  console.log(`📊 Total sketches to generate: ${Object.keys(prompts).length}`);
  console.log(`💰 Estimated cost: $${(Object.keys(prompts).length * 0.08).toFixed(2)} USD\n`);
  console.log('⏱️  Starting generation (this may take a few minutes)...\n');

  const results = [];

  // 逐个生成（避免并发导致速率限制）
  for (const [name, prompt] of Object.entries(prompts)) {
    const result = await generateSketch(name, prompt);
    results.push(result);

    // 避免触发速率限制（每分钟最多 5 次请求）
    if (results.length < Object.keys(prompts).length) {
      console.log('⏳ Waiting 15 seconds before next generation...');
      await new Promise(resolve => setTimeout(resolve, 15000));
    }
  }

  // 汇总结果
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║   Generation Summary                                       ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`✓ Successful: ${successful.length}/${results.length}`);
  console.log(`✗ Failed: ${failed.length}/${results.length}\n`);

  if (successful.length > 0) {
    console.log('Generated sketches:');
    successful.forEach(r => {
      console.log(`  ✓ ${r.name}.png`);
    });
  }

  if (failed.length > 0) {
    console.log('\nFailed sketches:');
    failed.forEach(f => {
      console.log(`  ✗ ${f.name}: ${f.error}`);
    });
    console.log('\nTip: You can re-run this script to retry failed generations.');
  }

  console.log('\n📁 All generated files saved to:');
  console.log(`   docs/design/sketches/exports/\n`);

  console.log('Next steps:');
  console.log('  1. Review generated sketches');
  console.log('  2. Add annotations if needed (using image editor)');
  console.log('  3. Find 1-2 people to test with');
  console.log('  4. Record feedback in docs/design/sketches/user-tests/\n');

  console.log('Done! 🎉');
}

// 运行
main().catch(error => {
  console.error('\n❌ Fatal error:', error);
  process.exit(1);
});
