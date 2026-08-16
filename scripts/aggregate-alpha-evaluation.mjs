import { readFile } from "node:fs/promises";

import { evaluateAlphaStudy } from "./lib/alpha-study.mjs";

const inputPath = process.argv[2];
if (inputPath === undefined || process.argv.length !== 3) {
  process.stderr.write(
    "Usage: node scripts/aggregate-alpha-evaluation.mjs <study-input.json>\n",
  );
  process.exitCode = 2;
} else {
  try {
    const input = JSON.parse(await readFile(inputPath, "utf8"));
    const report = evaluateAlphaStudy(input);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch {
    process.stderr.write(
      "Alpha study input validation failed; no input values were printed.\n",
    );
    process.exitCode = 1;
  }
}
