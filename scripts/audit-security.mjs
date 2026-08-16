import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

import { readStoredZip } from "./lib/stored-zip.mjs";

const excludedDirectories = new Set([
  ".git",
  "node_modules",
  "coverage",
  "release",
  "alpha-study-data",
]);
const textExtensions = new Set([
  ".css",
  ".json",
  ".js",
  ".md",
  ".mjs",
  ".mts",
  ".ts",
  ".txt",
  ".yml",
  ".yaml",
]);
const secretPatterns = [
  {
    label: "DeepSeek/OpenAI-style secret",
    pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/u,
  },
  {
    label: "literal bearer credential",
    pattern: /\bBearer\s+(?!\$\{)[A-Za-z0-9._~-]{16,}\b/u,
  },
  {
    label: "private key block",
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u,
  },
];
const forbiddenFixtureFields =
  /^(?:api_?key|authorization|access_?token|refresh_?token|secret)$/iu;

const repositoryFiles = await listRepositoryFiles(".");
for (const filePath of repositoryFiles) {
  const extension = path.extname(filePath).toLocaleLowerCase("en-US");
  if (!textExtensions.has(extension)) continue;
  const content = await readFile(filePath, "utf8");
  assertNoSecretPattern(content, filePath);
  if (
    extension === ".json" &&
    filePath.replaceAll("\\", "/").includes("tests/fixtures/")
  ) {
    auditFixtureJson(JSON.parse(content), filePath);
  }
}

for (const artifact of ["main.js", "manifest.json", "styles.css"]) {
  const content = await readFile(artifact, "utf8");
  assertNoSecretPattern(content, artifact);
}

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const archivePath = path.join(
  "release",
  manifest.version,
  `learn-branch-${manifest.version}.zip`,
);
if (await exists(archivePath)) {
  const entries = readStoredZip(await readFile(archivePath));
  for (const entry of entries) {
    assertNoSecretPattern(entry.data.toString("utf8"), `${archivePath}:${entry.name}`);
  }
}

const dataArgumentIndex = process.argv.indexOf("--data");
if (dataArgumentIndex >= 0) {
  const dataPath = process.argv[dataArgumentIndex + 1];
  if (dataPath === undefined) {
    throw new Error("--data requires a plugin data.json path.");
  }
  auditPluginData(JSON.parse(await readFile(dataPath, "utf8")), dataPath);
}

process.stdout.write(
  "Security audit passed: no credential patterns in source, fixtures, logs, build or release artifacts; settings schema contains no secret value field.\n",
);

function assertNoSecretPattern(content, filePath) {
  for (const { label, pattern } of secretPatterns) {
    if (pattern.test(content)) {
      throw new Error(`${filePath} contains a possible ${label}; value suppressed.`);
    }
  }
}

function auditFixtureJson(value, filePath) {
  visitObject(value, (key) => {
    if (forbiddenFixtureFields.test(key)) {
      throw new Error(
        `${filePath} contains forbidden credential field ${key}; value suppressed.`,
      );
    }
  });
}

function auditPluginData(value, filePath) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${filePath} is not a settings object.`);
  }
  const allowedFields = new Set([
    "schemaVersion",
    "installationId",
    "apiSecretName",
    "model",
    "organizerModel",
    "requestTimeoutMs",
  ]);
  const fields = Object.keys(value);
  const unexpected = fields.filter((field) => !allowedFields.has(field));
  if (unexpected.length > 0) {
    throw new Error(
      `${filePath} contains unexpected settings fields: ${unexpected.join(", ")}; values suppressed.`,
    );
  }
  const secretName = value.apiSecretName;
  if (
    typeof secretName !== "string" ||
    secretName.length > 128 ||
    !/^(?:|[a-z0-9]+(?:-[a-z0-9]+)*)$/u.test(secretName) ||
    secretPatterns.some(({ pattern }) => pattern.test(secretName))
  ) {
    throw new Error(
      `${filePath} apiSecretName is not a valid SecretStorage reference; value suppressed.`,
    );
  }
}

function visitObject(value, visitKey) {
  if (Array.isArray(value)) {
    for (const item of value) visitObject(item, visitKey);
    return;
  }
  if (value === null || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    visitKey(key);
    visitObject(child, visitKey);
  }
}

async function listRepositoryFiles(folderPath) {
  const output = [];
  const entries = await readdir(folderPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && excludedDirectories.has(entry.name)) continue;
    const childPath = path.join(folderPath, entry.name);
    if (entry.isDirectory()) {
      output.push(...(await listRepositoryFiles(childPath)));
    } else if (entry.isFile()) {
      output.push(childPath);
    }
  }
  return output;
}

async function exists(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}
