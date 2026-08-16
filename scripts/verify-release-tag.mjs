import { readFile } from "node:fs/promises";

const tag = process.argv[2];
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
if (tag === undefined || !/^\d+\.\d+\.\d+$/u.test(tag)) {
  throw new Error("Release tag must use the exact x.y.z version without a v prefix.");
}
if (tag !== manifest.version) {
  throw new Error("Release tag does not match manifest.json.");
}
process.stdout.write(`Verified release tag ${tag}.\n`);
