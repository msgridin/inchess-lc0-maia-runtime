import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const ratings = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
const runtimeVersion = "0.29.0-zerofish.0.0.40-inchess.2";
const releaseTag = "maia-ratings-lc0-0.29.0-zerofish-0.0.40-inchess.2";
const runtimeRepository = "https://github.com/msgridin/inchess-lc0-maia-runtime";
const maiaRepository = "https://github.com/CSSLab/maia-chess";
const maiaCommit = "749204cf5979ce7f8b0412e804a4ee7c83c49ff8";

const maiaBlobShaByRating = {
  1100: "10838269d236a981a3139d8377c28ce67fa19e99",
  1200: "64706a23a3e105d1a0e02e63e6ee9bee40bfdfe8",
  1300: "97181c6cc59de5a2d0c2d6a0fe1eb440cf76d7f2",
  1400: "4c2c9cccd28b362d40b35697dcd4062f12ed97c3",
  1500: "651551e2603c3efba9c6ded3b87da302c40722fb",
  1600: "a5fcec728608025a35d5c06c1db3559fc2b39562",
  1700: "ab4208a76eaf4ddca63df71664a2c38cd46c350e",
  1800: "431bb24159a55bf32fe46e724353d3556b8b3862",
  1900: "52d22a8213ac82ffd4f9258c41f8dff8a4a00282"
};

const requiredRootFiles = [
  "README.md",
  "LICENSE",
  "NOTICE.md",
  "SECURITY.md",
  "package.json",
  "runtime/index.json",
  "scripts/generate-runtime-files.mjs",
  "scripts/validate-manifest.mjs",
  "scripts/validate-runtime.mjs"
];

const requiredRuntimeBaseFiles = [
  "lc0.js",
  "lc0-engine.js",
  "lc0.wasm",
  "manifest.json",
  "LICENSE.txt",
  "LICENSE.GPL-3.0.txt",
  "NOTICE.txt",
  "SOURCE.txt",
  "BUILD.md",
  "CHECKSUMS.sha256"
];

const manifestChecksumFiles = [
  "lc0.js",
  "lc0-engine.js",
  "lc0.wasm",
  "LICENSE.txt",
  "LICENSE.GPL-3.0.txt",
  "NOTICE.txt",
  "SOURCE.txt",
  "BUILD.md"
];

function runtimeId(rating) {
  return `maia-${rating}`;
}

function weightsName(rating) {
  return `${runtimeId(rating)}.pb.gz`;
}

function maiaWeightsUrl(rating) {
  return `${maiaRepository.replace("github.com", "raw.githubusercontent.com")}/${maiaCommit}/maia_weights/${weightsName(rating)}`;
}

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

function assertArray(value, fieldName) {
  if (!Array.isArray(value)) {
    fail(`${fieldName} must be an array`);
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

async function assertAssetPath(manifest, rating, assetName, expectedFileName) {
  const expectedPath = `/runtime/${runtimeId(rating)}/${expectedFileName}`;

  assertEqual(manifest.assets[assetName], expectedPath, `manifest.assets.${assetName}`);

  const absolutePath = assertRepoAbsolutePath(manifest.assets[assetName], `manifest.assets.${assetName}`);
  const info = await stat(absolutePath).catch(() => null);

  if (!info?.isFile()) {
    fail(`manifest.assets.${assetName} points to missing file`);
  }
}

async function validateWeights(manifest, rating, runtimeDir) {
  const fileName = weightsName(rating);
  const weightsPath = path.join(runtimeDir, fileName);
  const compressed = await readFile(weightsPath);
  let decompressed;

  try {
    decompressed = gunzipSync(compressed);
  } catch (error) {
    fail(`Could not gzip-decompress ${fileName}: ${error instanceof Error ? error.message : error}`);
  }

  const actualHash = createHash("sha256").update(compressed).digest("hex");

  assertEqual(manifest.weights.name, fileName, "manifest.weights.name");
  assertEqual(manifest.weights.source, maiaWeightsUrl(rating), "manifest.weights.source");
  assertEqual(manifest.weights.repository, maiaRepository, "manifest.weights.repository");
  assertEqual(manifest.weights.commit, maiaCommit, "manifest.weights.commit");
  assertEqual(manifest.weights.gitBlobSha, maiaBlobShaByRating[rating], "manifest.weights.gitBlobSha");
  assertEqual(manifest.weights.hash, `sha256:${actualHash}`, "manifest.weights.hash");
  assertEqual(manifest.weights.sizeBytes, compressed.length, "manifest.weights.sizeBytes");
  assertEqual(manifest.weights.decompressedSizeBytes, decompressed.length, "manifest.weights.decompressedSizeBytes");
  assertEqual(manifest.weights.license, "GPL-3.0", "manifest.weights.license");
}

async function validateChecksums(manifest, rating, runtimeDir, requiredRuntimeFiles) {
  const checksumEntries = parseChecksums(await readFile(path.join(runtimeDir, "CHECKSUMS.sha256"), "utf8"));

  for (const fileName of requiredRuntimeFiles.filter((name) => name !== "CHECKSUMS.sha256")) {
    const recordedChecksum = checksumEntries.get(fileName);

    if (!recordedChecksum) {
      fail(`${runtimeId(rating)} CHECKSUMS.sha256 is missing ${fileName}`);
    }

    const actualChecksum = await sha256File(path.join(runtimeDir, fileName));

    if (recordedChecksum !== actualChecksum) {
      fail(`${runtimeId(rating)} CHECKSUMS.sha256 checksum mismatch for ${fileName}`);
    }
  }

  for (const [fileName] of checksumEntries) {
    if (!requiredRuntimeFiles.includes(fileName) || fileName === "CHECKSUMS.sha256") {
      fail(`${runtimeId(rating)} CHECKSUMS.sha256 contains unexpected entry: ${fileName}`);
    }
  }

  const expectedManifestChecksumFiles = [...manifestChecksumFiles.slice(0, 3), weightsName(rating), ...manifestChecksumFiles.slice(3)];

  for (const fileName of expectedManifestChecksumFiles) {
    const expectedHash = manifest.checksums[fileName];

    if (typeof expectedHash !== "string") {
      fail(`manifest.checksums is missing ${fileName}`);
    }

    const actualHash = await sha256File(path.join(runtimeDir, fileName));

    if (expectedHash !== `sha256:${actualHash}`) {
      fail(`manifest.checksums mismatch for ${fileName}`);
    }
  }

  for (const fileName of Object.keys(manifest.checksums)) {
    if (!expectedManifestChecksumFiles.includes(fileName)) {
      fail(`manifest.checksums contains unexpected entry: ${fileName}`);
    }
  }
}

async function validateManifestForRating(rating) {
  const id = runtimeId(rating);
  const runtimeDir = path.join(repoRoot, "runtime", id);
  const requiredRuntimeFiles = [...requiredRuntimeBaseFiles.slice(0, 3), weightsName(rating), ...requiredRuntimeBaseFiles.slice(3)];

  for (const fileName of requiredRuntimeFiles) {
    await assertFile(path.join("runtime", id, fileName));
  }

  const manifestPath = path.join(runtimeDir, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));

  assertEqual(manifest.id, id, "manifest.id");
  assertEqual(manifest.displayName, `Maia ${rating}`, "manifest.displayName");
  assertEqual(manifest.version, runtimeVersion, "manifest.version");
  assertEqual(manifest.protocol, "uci", "manifest.protocol");
  assertEqual(manifest.runtime, "browser-worker", "manifest.runtime");
  assertEqual(manifest.workerType, "module", "manifest.workerType");
  assertEqual(manifest.purpose, "human-like-prediction", "manifest.purpose");
  assertEqual(manifest.engineBase, "lc0", "manifest.engineBase");

  for (const fieldName of ["license", "source", "assets", "weights", "capabilities", "defaultOptions", "defaultGo", "checksums"]) {
    assertObject(manifest[fieldName], `manifest.${fieldName}`);
  }

  assertEqual(manifest.license.type, "AGPL-3.0-or-later overall; GPL-3.0 components", "manifest.license.type");
  assertEqual(manifest.license.overall, "AGPL-3.0-or-later", "manifest.license.overall");
  assertArray(manifest.license.components, "manifest.license.components");

  if (!manifest.license.components.includes("GPL-3.0")) {
    fail("manifest.license.components must include GPL-3.0");
  }

  for (const [fieldName, expectedFile] of Object.entries({
    licenseFile: "LICENSE.txt",
    gplLicenseFile: "LICENSE.GPL-3.0.txt",
    noticeFile: "NOTICE.txt",
    sourceFile: "SOURCE.txt",
    buildFile: "BUILD.md"
  })) {
    const expectedPath = `/runtime/${id}/${expectedFile}`;
    assertEqual(manifest.license[fieldName], expectedPath, `manifest.license.${fieldName}`);
    const absolutePath = assertRepoAbsolutePath(manifest.license[fieldName], `manifest.license.${fieldName}`);
    const info = await stat(absolutePath).catch(() => null);

    if (!info?.isFile()) {
      fail(`manifest.license.${fieldName} points to missing file`);
    }
  }

  assertEqual(manifest.source.runtimeRepository, runtimeRepository, "manifest.source.runtimeRepository");
  assertEqual(manifest.source.runtimeReleaseTag, releaseTag, "manifest.source.runtimeReleaseTag");
  assertEqual(manifest.source.runtimeVersion, runtimeVersion, "manifest.source.runtimeVersion");
  assertEqual(manifest.source.publishedRuntime?.tag, releaseTag, "manifest.source.publishedRuntime.tag");
  assertEqual(manifest.source.publishedRuntime?.repository, runtimeRepository, "manifest.source.publishedRuntime.repository");

  if ("commit" in manifest.source.publishedRuntime) {
    fail("manifest.source.publishedRuntime.commit must be omitted because it cannot self-reference the release commit");
  }

  assertEqual(manifest.source.lc0Version, "v0.29.0+zerofish", "manifest.source.lc0Version");
  assertEqual(manifest.source.lc0Commit, "afdd67c2186f1f29893d495750661a871f7aa9ac", "manifest.source.lc0Commit");
  assertEqual(manifest.source.zerofishVersion, "0.0.40", "manifest.source.zerofishVersion");
  assertEqual(manifest.source.zerofishCommit, "c2934bb579d8a167ae99297584b5ba15e3583664", "manifest.source.zerofishCommit");
  assertEqual(manifest.source.zerofishSourceArchiveSha256, "3f762c90403aa0b2b76ece227b242cde6a4e42482246a2545df02283861c1d9d", "manifest.source.zerofishSourceArchiveSha256");
  assertEqual(manifest.source.maiaRepository, maiaRepository, "manifest.source.maiaRepository");
  assertEqual(manifest.source.maiaCommit, maiaCommit, "manifest.source.maiaCommit");
  assertEqual(manifest.source.maiaWeightsUrl, maiaWeightsUrl(rating), "manifest.source.maiaWeightsUrl");
  assertEqual(manifest.source.maiaWeightsGitBlobSha, maiaBlobShaByRating[rating], "manifest.source.maiaWeightsGitBlobSha");
  assertEqual(manifest.source.stockfishRepository, "https://github.com/official-stockfish/Stockfish", "manifest.source.stockfishRepository");
  assertEqual(manifest.source.stockfishRef, "SF_classical", "manifest.source.stockfishRef");
  assertEqual(manifest.source.stockfishCommit, "9587eeeb5ed29f834d4f956b92e0e732877c47a7", "manifest.source.stockfishCommit");

  await assertAssetPath(manifest, rating, "worker", "lc0.js");
  await assertAssetPath(manifest, rating, "engineScript", "lc0-engine.js");
  await assertAssetPath(manifest, rating, "wasm", "lc0.wasm");
  await assertAssetPath(manifest, rating, "weights", weightsName(rating));

  await validateWeights(manifest, rating, runtimeDir);

  assertEqual(manifest.defaultOptions.WeightsFile, weightsName(rating), "manifest.defaultOptions.WeightsFile");
  assertEqual(manifest.defaultOptions.Backend, "eigen", "manifest.defaultOptions.Backend");
  assertEqual(manifest.defaultOptions.Threads, 1, "manifest.defaultOptions.Threads");
  assertEqual(manifest.defaultGo.nodes, 1, "manifest.defaultGo.nodes");
  assertEqual(manifest.capabilities.weights, true, "manifest.capabilities.weights");
  assertEqual(manifest.capabilities.nodes, true, "manifest.capabilities.nodes");
  assertEqual(manifest.capabilities.multiPv, false, "manifest.capabilities.multiPv");

  await validateChecksums(manifest, rating, runtimeDir, requiredRuntimeFiles);

  return manifest;
}

async function validateRuntimeIndex(manifests) {
  const runtimeIndex = JSON.parse(await readFile(path.join(repoRoot, "runtime", "index.json"), "utf8"));

  assertEqual(runtimeIndex.name, "inchess-lc0-maia-runtime", "runtime/index.json name");
  assertEqual(runtimeIndex.version, runtimeVersion, "runtime/index.json version");
  assertEqual(runtimeIndex.protocol, "uci", "runtime/index.json protocol");
  assertEqual(runtimeIndex.runtime, "browser-worker", "runtime/index.json runtime");
  assertEqual(runtimeIndex.workerType, "module", "runtime/index.json workerType");
  assertEqual(runtimeIndex.releaseTag, releaseTag, "runtime/index.json releaseTag");
  assertEqual(runtimeIndex.defaultGo?.nodes, 1, "runtime/index.json defaultGo.nodes");
  assertArray(runtimeIndex.ratings, "runtime/index.json ratings");
  assertEqual(runtimeIndex.ratings.length, ratings.length, "runtime/index.json ratings length");

  const byId = new Map(runtimeIndex.ratings.map((entry) => [entry.id, entry]));

  for (const manifest of manifests) {
    const entry = byId.get(manifest.id);

    if (!entry) {
      fail(`runtime/index.json missing ${manifest.id}`);
    }

    assertEqual(entry.displayName, manifest.displayName, `runtime/index.json ${manifest.id} displayName`);
    assertEqual(entry.version, runtimeVersion, `runtime/index.json ${manifest.id} version`);
    assertEqual(entry.manifest, `/runtime/${manifest.id}/manifest.json`, `runtime/index.json ${manifest.id} manifest`);
    assertEqual(entry.weights.name, manifest.weights.name, `runtime/index.json ${manifest.id} weights.name`);
    assertEqual(entry.weights.sha256, manifest.weights.hash.slice("sha256:".length), `runtime/index.json ${manifest.id} weights.sha256`);
    assertEqual(entry.weights.gitBlobSha, manifest.weights.gitBlobSha, `runtime/index.json ${manifest.id} weights.gitBlobSha`);
    assertEqual(entry.weights.sizeBytes, manifest.weights.sizeBytes, `runtime/index.json ${manifest.id} weights.sizeBytes`);
    assertEqual(entry.weights.decompressedSizeBytes, manifest.weights.decompressedSizeBytes, `runtime/index.json ${manifest.id} weights.decompressedSizeBytes`);
  }
}

for (const relativePath of requiredRootFiles) {
  await assertFile(relativePath);
}

const packageJson = JSON.parse(await readFile(path.join(repoRoot, "package.json"), "utf8"));
assertEqual(packageJson.version, runtimeVersion, "package.json version");

const manifests = [];

for (const rating of ratings) {
  manifests.push(await validateManifestForRating(rating));
}

await validateRuntimeIndex(manifests);

console.log("Manifest validation succeeded.");
console.log(`Verified ratings: ${ratings.map(runtimeId).join(", ")}`);
