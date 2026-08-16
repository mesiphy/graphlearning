import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { readStoredZip } from "./lib/stored-zip.mjs";

const requiredArtifacts = ["main.js", "manifest.json", "styles.css"];
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const version = manifest.version;
const archivePath = path.join(
  "release",
  version,
  `learn-branch-${version}.zip`,
);
const archive = await readFile(archivePath);
const entries = readStoredZip(archive);
const names = entries.map((entry) => entry.name);
if (JSON.stringify(names) !== JSON.stringify(requiredArtifacts)) {
  throw new Error(
    `Release archive entries are invalid: ${names.join(", ") || "[empty]"}.`,
  );
}
for (const entry of entries) {
  if (
    entry.name.includes("/") ||
    entry.name.includes("\\") ||
    entry.name.includes("..")
  ) {
    throw new Error("Release archive contains an unsafe path.");
  }
  const expected = await readFile(entry.name);
  if (!entry.data.equals(expected)) {
    throw new Error(`Release archive ${entry.name} differs from the build.`);
  }
}

const actualHash = createHash("sha256").update(archive).digest("hex");
const checksumPath = path.join("release", version, "SHA256SUMS.txt");
const checksum = await readFile(checksumPath, "utf8");
const expectedChecksum = `${actualHash}  ${path.basename(archivePath)}\n`;
if (checksum !== expectedChecksum) {
  throw new Error("Release archive SHA-256 record is invalid.");
}

process.stdout.write(
  `Verified internal Alpha package ${archivePath}: ${names.join(", ")}; SHA-256 ${actualHash.toUpperCase()}.\n`,
);
