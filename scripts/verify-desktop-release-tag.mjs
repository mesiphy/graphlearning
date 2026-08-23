import { readFile } from "node:fs/promises";

const tag = process.argv[2];
const match = /^desktop-v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/u.exec(tag ?? "");
if (match === null) {
  throw new Error("Desktop release tag must use desktop-v<semver>.");
}

const releaseVersion = match[1];
const packageJson = JSON.parse(
  await readFile("learn-branch/package.json", "utf8"),
);
const packageLock = JSON.parse(
  await readFile("learn-branch/package-lock.json", "utf8"),
);
const tauriConfig = JSON.parse(
  await readFile("learn-branch/src-tauri/tauri.conf.json", "utf8"),
);
const cargoToml = await readFile(
  "learn-branch/src-tauri/Cargo.toml",
  "utf8",
);
const cargoLock = await readFile(
  "learn-branch/src-tauri/Cargo.lock",
  "utf8",
);
const cargoVersion = /^version\s*=\s*"([^"]+)"/mu.exec(cargoToml)?.[1];
const cargoLockVersion = /\[\[package\]\]\s+name\s*=\s*"learn-branch"\s+version\s*=\s*"([^"]+)"/mu.exec(
  cargoLock,
)?.[1];

const versions = new Map([
  ["learn-branch/package.json", packageJson.version],
  ["learn-branch/package-lock.json", packageLock.version],
  ["learn-branch/src-tauri/tauri.conf.json", tauriConfig.version],
  ["learn-branch/src-tauri/Cargo.toml", cargoVersion],
  ["learn-branch/src-tauri/Cargo.lock", cargoLockVersion],
]);

for (const [source, version] of versions) {
  if (version !== releaseVersion) {
    throw new Error(
      `${source} has version ${String(version)}, expected ${releaseVersion} from ${tag}.`,
    );
  }
}

process.stdout.write(`Verified desktop release tag ${tag}.\n`);
