import { readFile } from "node:fs/promises";

const tag = process.argv[2];
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const expectedTag = `plugin-v${manifest.version}`;
if (tag !== expectedTag) {
  throw new Error(`Plugin release tag must be ${expectedTag}.`);
}
process.stdout.write(`Verified release tag ${tag}.\n`);
