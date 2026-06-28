import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runtimeDir = path.join(repoRoot, "runtime", "maia-1900");
const manifestPath = path.join(runtimeDir, "manifest.json");

const requiredRootFiles = [
  "README.md",
  "LICENSE",
  "NOTICE.md",
  "SECURITY.md",
  "package.json",
  "scripts/validate-manifest.mjs",
  "scripts/validate-runtime.mjs"
];

const requiredRuntimeFiles = [
  "lc0.js",
  "lc0-engine.js",
  "lc0.wasm",
  "maia-1900.pb.gz",
  "manifest.json",
  "LICENSE.txt",
  "LICENSE.GPL-3.0.txt",
  "NOTICE.txt",
  "SOURCE.txt",
  "BUILD.md",
  "CHECKSUMS.sha256"
];

function fail(message) {
  throw new Error(message);
}

async function assertFile(relativePath) {
  const absolutePath = path.join(repoRoot, relativePath);
  const info = await stat(absolutePath).catch(() => null);

  if (!info?.isFile()) {
    fail(`Missing required file: ${relativePath}`);
  }

  return absolutePath;
}

async function sha256File(absolutePath) {
  const content = await readFile(absolutePath);
  return createHash("sha256").update(content).digest("hex");
}

function assertEqual(actual, expected, fieldName) {
  if (actual !== expected) {
    fail(`${fieldName} must be ${expected}`);
  }
}

function assertObject(value, fieldName) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(`${fieldName} must be an object`);
  }
}

function assertRepoAbsolutePath(value, fieldName) {
  if (typeof value !== "string" || !value.startsWith("/")) {
    fail(`${fieldName} must be a repo-root absolute path`);
  }

  const normalized = path.posix.normalize(value);

  if (normalized !== value || normalized.includes("..")) {
    fail(`${fieldName} must be normalized and must not escape the repo`);
  }

  return path.join(repoRoot, value.slice(1));
}

function parseChecksums(text) {
  const entries = new Map();

  for (const [index, rawLine] of text.split(/\r?\n/).entries()) {
    const line = rawLine.trim();

    if (!line) {
      continue;
    }

    const match = /^([a-f0-9]{64})  (.+)$/.exec(line);

    if (!match) {
      fail(`Invalid CHECKSUMS.sha256 line ${index + 1}: ${rawLine}`);
    }

    entries.set(match[2], match[1]);
  }

  return entries;
}

for (const relativePath of requiredRootFiles) {
  await assertFile(relativePath);
}

for (const fileName of requiredRuntimeFiles) {
  await assertFile(path.join("runtime", "maia-1900", fileName));
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));

assertEqual(manifest.id, "maia-1900", "manifest.id");
assertEqual(manifest.displayName, "Maia 1900", "manifest.displayName");
assertEqual(manifest.protocol, "uci", "manifest.protocol");
assertEqual(manifest.runtime, "browser-worker", "manifest.runtime");
assertEqual(manifest.purpose, "human-like-prediction", "manifest.purpose");
assertEqual(manifest.engineBase, "lc0", "manifest.engineBase");

for (const fieldName of ["license", "source", "assets", "weights", "capabilities", "defaultOptions", "defaultGo", "checksums"]) {
  assertObject(manifest[fieldName], `manifest.${fieldName}`);
}

assertEqual(manifest.license.type, "AGPL-3.0-or-later overall; GPL-3.0 components", "manifest.license.type");

const assetFields = ["worker", "engineScript", "wasm", "weights"];

for (const fieldName of assetFields) {
  const absolutePath = assertRepoAbsolutePath(manifest.assets[fieldName], `manifest.assets.${fieldName}`);
  const info = await stat(absolutePath).catch(() => null);

  if (!info?.isFile()) {
    fail(`manifest.assets.${fieldName} points to missing file`);
  }
}

for (const fieldName of ["licenseFile", "gplLicenseFile", "noticeFile"]) {
  const absolutePath = assertRepoAbsolutePath(manifest.license[fieldName], `manifest.license.${fieldName}`);
  const info = await stat(absolutePath).catch(() => null);

  if (!info?.isFile()) {
    fail(`manifest.license.${fieldName} points to missing file`);
  }
}

assertEqual(manifest.weights.hash, "sha256:e2f565f42d7cd9f122557e6dc4eb84e5bbaedceda1d404dc485d3611c7c97a12", "manifest.weights.hash");
assertEqual(manifest.defaultGo.nodes, 1, "manifest.defaultGo.nodes");
assertEqual(manifest.capabilities.weights, true, "manifest.capabilities.weights");
assertEqual(manifest.capabilities.nodes, true, "manifest.capabilities.nodes");
assertEqual(manifest.capabilities.multiPv, false, "manifest.capabilities.multiPv");

const checksumEntries = parseChecksums(await readFile(path.join(runtimeDir, "CHECKSUMS.sha256"), "utf8"));

for (const fileName of requiredRuntimeFiles.filter((fileName) => fileName !== "CHECKSUMS.sha256")) {
  const recordedChecksum = checksumEntries.get(fileName);

  if (!recordedChecksum) {
    fail(`CHECKSUMS.sha256 is missing ${fileName}`);
  }

  const actualChecksum = await sha256File(path.join(runtimeDir, fileName));

  if (recordedChecksum !== actualChecksum) {
    fail(`CHECKSUMS.sha256 checksum mismatch for ${fileName}`);
  }
}

for (const [fileName] of checksumEntries) {
  if (!requiredRuntimeFiles.includes(fileName)) {
    fail(`CHECKSUMS.sha256 contains unexpected entry: ${fileName}`);
  }
}

for (const [fileName, expectedHash] of Object.entries(manifest.checksums)) {
  const actualHash = await sha256File(path.join(runtimeDir, fileName));

  if (expectedHash !== `sha256:${actualHash}`) {
    fail(`manifest.checksums mismatch for ${fileName}`);
  }
}

console.log("Manifest validation succeeded.");
console.log(`Verified manifest: ${path.relative(repoRoot, manifestPath)}`);
console.log(`Verified checksums: ${path.relative(repoRoot, path.join(runtimeDir, "CHECKSUMS.sha256"))}`);
