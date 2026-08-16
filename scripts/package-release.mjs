import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { createStoredZip } from "./lib/stored-zip.mjs";

const requiredArtifacts = ["main.js", "manifest.json", "styles.css"];
const packageJson = JSON.parse(await readFile("package.json", "utf8"));
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
if (packageJson.version !== manifest.version) {
  throw new Error("Package and manifest versions do not match.");
}

const version = manifest.version;
const outputDirectory = path.join("release", version);
const archivePath = path.join(
  outputDirectory,
  `learn-branch-${version}.zip`,
);
const entries = await Promise.all(
  requiredArtifacts.map(async (name) => ({
    name,
    data: await readFile(name),
  })),
);
const archive = createStoredZip(entries);
const archiveHash = createHash("sha256").update(archive).digest("hex");
await mkdir(outputDirectory, { recursive: true });
await writeFile(archivePath, archive);
await writeFile(
  path.join(outputDirectory, "SHA256SUMS.txt"),
  `${archiveHash}  ${path.basename(archivePath)}\n`,
  "utf8",
);

process.stdout.write(
  `Created internal Alpha package ${archivePath} with ${requiredArtifacts.length} plugin files.\n`,
);
