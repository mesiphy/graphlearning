import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

import { readStoredZip } from "./lib/stored-zip.mjs";

const EXPECTED_VAULT_NAME = ".p5-alpha-vault-20260724";
const REQUIRED_PLUGIN_FILES = ["main.js", "manifest.json", "styles.css"];
const SESSION_ID = "10000000-0000-4000-8000-000000000050";
const CORRUPT_SESSION_ID = "10000000-0000-4000-8000-000000000099";
const CREATED_AT = "2026-07-24T16:00:00+08:00";

const [vaultArgument, archiveArgument] = process.argv.slice(2);
if (vaultArgument === undefined || archiveArgument === undefined) {
  throw new Error(
    "Usage: node scripts/prepare-p5-alpha-vault.mjs <vault-path> <release-zip>",
  );
}

const workspaceRoot = path.resolve(".");
const vaultRoot = path.resolve(vaultArgument);
if (
  path.dirname(vaultRoot) !== workspaceRoot ||
  path.basename(vaultRoot) !== EXPECTED_VAULT_NAME
) {
  throw new Error(
    `Refusing to write outside ${path.join(workspaceRoot, EXPECTED_VAULT_NAME)}.`,
  );
}

const archivePath = path.resolve(archiveArgument);
const archiveEntries = readStoredZip(await readFile(archivePath));
const archiveNames = archiveEntries.map((entry) => entry.name).sort();
if (
  JSON.stringify(archiveNames) !==
  JSON.stringify([...REQUIRED_PLUGIN_FILES].sort())
) {
  throw new Error("Release archive must contain exactly the three plugin files.");
}

await mkdir(
  path.join(vaultRoot, ".obsidian", "plugins", "learn-branch"),
  { recursive: true },
);
for (const entry of archiveEntries) {
  await writeFile(
    path.join(vaultRoot, ".obsidian", "plugins", "learn-branch", entry.name),
    entry.data,
    { flag: "wx" },
  );
}
await writeUtf8(
  path.join(vaultRoot, ".obsidian", "community-plugins.json"),
  `${JSON.stringify(["learn-branch"], null, 2)}\n`,
);
await writeUtf8(
  path.join(vaultRoot, "P5 Alpha Smoke Test.md"),
  [
    "# P5 Alpha Smoke Test",
    "",
    "This note and every LearnBranch fixture in this Vault are disposable.",
    "本 Vault 仅用于 P5 隔离烟测，不含任何真实用户笔记。",
    "",
  ].join("\n"),
);

await createFiftyNodeSession(vaultRoot);
await createCorruptSession(vaultRoot);

process.stdout.write(
  `Prepared isolated Alpha Vault at ${vaultRoot} from ${archivePath}; no existing path was overwritten.\n`,
);

async function createFiftyNodeSession(root) {
  const folderPath = path.join(
    root,
    "AI Learning",
    "Sessions",
    "2099-12-31-p5-中文-english-50",
  );
  const nodesPath = path.join(folderPath, "nodes");
  await mkdir(path.join(folderPath, "outputs"), { recursive: true });
  await mkdir(nodesPath, { recursive: true });

  await writeUtf8(
    path.join(folderPath, "session.md"),
    renderSessionMarkdown({
      id: SESSION_ID,
      rootNodeId: nodeId(1),
      title: "P5 中文 English 50 节点 restart fixture",
    }),
  );

  for (let index = 1; index <= 50; index += 1) {
    const parentIndex = index === 1 ? null : Math.floor(index / 2);
    const interrupted = index === 50;
    const question =
      index === 1 ? "根问题 Root question" : `分支问题 Branch question ${index}`;
    const nodeMarkdown = renderNodeMarkdown({
      id: nodeId(index),
      parentId: parentIndex === null ? null : nodeId(parentIndex),
      question,
      answerMarkdown: interrupted
        ? "请求中断前已存在的局部回答 Partial answer before interruption"
        : `回答 Answer ${index}`,
      userNotesMarkdown: interrupted
        ? "用户补充 must survive restart recovery"
        : "",
      questionType: parentIndex === null ? "root" : "deepening",
      learningStatus: index % 5 === 0 ? "uncertain" : "exploring",
      generationStatus: interrupted ? "generating" : "ready",
      requestId: requestId(index),
      attemptCount: 1,
      includeUsage: !interrupted,
      index,
    });
    await writeUtf8(
      path.join(
        nodesPath,
        `${String(index).padStart(2, "0")}-${index === 1 ? "root-question" : `branch-${index}`}.md`,
      ),
      nodeMarkdown,
    );
  }
}

async function createCorruptSession(root) {
  const folderPath = path.join(
    root,
    "AI Learning",
    "Sessions",
    "2099-12-31-p5-corrupt-boundary",
  );
  const nodesPath = path.join(folderPath, "nodes");
  await mkdir(path.join(folderPath, "outputs"), { recursive: true });
  await mkdir(nodesPath, { recursive: true });
  const corruptNodeId = "20000000-0000-4000-8000-000000000099";

  await writeUtf8(
    path.join(folderPath, "session.md"),
    renderSessionMarkdown({
      id: CORRUPT_SESSION_ID,
      rootNodeId: corruptNodeId,
      title: "P5 corrupted boundary fixture",
    }),
  );
  const validPrefix = renderNodeMarkdown({
    id: corruptNodeId,
    parentId: null,
    question: "Corrupted boundary should remain byte-for-byte unchanged",
    answerMarkdown: "This controlled region is intentionally damaged.",
    userNotesMarkdown: "Do not rewrite this file.",
    questionType: "root",
    learningStatus: "exploring",
    generationStatus: "ready",
    requestId: "30000000-0000-4000-8000-000000000099",
    attemptCount: 1,
    includeUsage: true,
    index: 99,
  });
  const damaged = validPrefix.replace(
    "<!-- learnbranch:answer:end -->",
    "<!-- learnbranch:answer:damaged -->",
  );
  await writeUtf8(path.join(nodesPath, "01-corrupt-boundary.md"), damaged);
}

function renderSessionMarkdown({ id, rootNodeId, title }) {
  return [
    "---",
    'type: "learning-session"',
    "schema_version: 1",
    `session_id: ${JSON.stringify(id)}`,
    `title: ${JSON.stringify(title)}`,
    `root_node_id: ${JSON.stringify(rootNodeId)}`,
    'status: "active"',
    `created_at: ${JSON.stringify(CREATED_AT)}`,
    `updated_at: ${JSON.stringify(CREATED_AT)}`,
    "---",
    "",
    `# ${title}`,
    "",
    "本文档记录 LearnBranch 会话元数据。问题与回答保存在 `nodes/` 中。",
    "",
  ].join("\n");
}

function renderNodeMarkdown({
  id,
  parentId,
  question,
  answerMarkdown,
  userNotesMarkdown,
  questionType,
  learningStatus,
  generationStatus,
  requestId: currentRequestId,
  attemptCount,
  includeUsage,
  index,
}) {
  const lines = [
    "---",
    'type: "learning-node"',
    "schema_version: 1",
    `learning_session: ${JSON.stringify(index === 99 ? CORRUPT_SESSION_ID : SESSION_ID)}`,
    `node_id: ${JSON.stringify(id)}`,
    `parent_id: ${parentId === null ? "null" : JSON.stringify(parentId)}`,
    `question_type: ${JSON.stringify(questionType)}`,
    `learning_status: ${JSON.stringify(learningStatus)}`,
    `generation_status: ${JSON.stringify(generationStatus)}`,
    `request_id: ${JSON.stringify(currentRequestId)}`,
    `attempt_count: ${attemptCount}`,
    'model: "deepseek-v4-flash"',
    "thinking_enabled: false",
  ];
  if (includeUsage) {
    lines.push(`prompt_tokens: ${index + 10}`);
    lines.push(`completion_tokens: ${index + 2}`);
  }
  lines.push(
    `created_at: ${JSON.stringify(CREATED_AT)}`,
    `updated_at: ${JSON.stringify(CREATED_AT)}`,
    "---",
    "",
    `# ${question}`,
    "",
    "## 问题",
    "",
    "<!-- learnbranch:question:start -->",
    question,
    "<!-- learnbranch:question:end -->",
    "",
    "## 回答",
    "",
    "<!-- learnbranch:answer:start -->",
    answerMarkdown,
    "<!-- learnbranch:answer:end -->",
    "",
    "## 来源摘录",
    "",
    "<!-- learnbranch:source-excerpt:start -->",
    "",
    "<!-- learnbranch:source-excerpt:end -->",
    "",
    "## 我的补充",
    "",
    "<!-- learnbranch:user-notes:start -->",
    userNotesMarkdown,
    "<!-- learnbranch:user-notes:end -->",
    "",
  );
  return lines.join("\n");
}

function nodeId(index) {
  return `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function requestId(index) {
  return `30000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

async function writeUtf8(filePath, content) {
  await writeFile(filePath, content, { encoding: "utf8", flag: "wx" });
}
