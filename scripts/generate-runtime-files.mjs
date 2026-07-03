import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const ratings = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
const runtimeVersion = "0.29.0-zerofish.0.0.40-inchess.2";
const releaseTag = "maia-ratings-lc0-0.29.0-zerofish-0.0.40-inchess.2";
const releaseUrl = `https://github.com/msgridin/inchess-lc0-maia-runtime/releases/tag/${releaseTag}`;
const runtimeRepository = "https://github.com/msgridin/inchess-lc0-maia-runtime";
const checkedAt = "2026-07-03";

const zerofish = {
  repository: "https://github.com/lichess-org/zerofish",
  version: "0.0.40",
  commit: "c2934bb579d8a167ae99297584b5ba15e3583664",
  sourceArchive: "https://registry.npmjs.org/@lichess-org/zerofish/-/zerofish-0.0.40.tgz",
  sourceArchiveSha256: "3f762c90403aa0b2b76ece227b242cde6a4e42482246a2545df02283861c1d9d",
  sourceArchiveSizeBytes: 336206,
  license: "AGPL-3.0-or-later"
};

const lc0 = {
  repository: "https://github.com/LeelaChessZero/lc0",
  version: "v0.29.0+zerofish",
  tag: "v0.29.0",
  commit: "afdd67c2186f1f29893d495750661a871f7aa9ac",
  sourceArchive: "https://github.com/LeelaChessZero/lc0/archive/refs/tags/v0.29.0.tar.gz",
  latestStableChecked: {
    version: "v0.32.1",
    commit: "fd71a2d921b689c5f479d3227c3806c8e272d9c5",
    release: "https://github.com/LeelaChessZero/lc0/releases/tag/v0.32.1",
    checkedAt
  },
  license: "GPL-3.0"
};

const maia = {
  repository: "https://github.com/CSSLab/maia-chess",
  commit: "749204cf5979ce7f8b0412e804a4ee7c83c49ff8",
  license: "GPL-3.0",
  blobShaByRating: {
    1100: "10838269d236a981a3139d8377c28ce67fa19e99",
    1200: "64706a23a3e105d1a0e02e63e6ee9bee40bfdfe8",
    1300: "97181c6cc59de5a2d0c2d6a0fe1eb440cf76d7f2",
    1400: "4c2c9cccd28b362d40b35697dcd4062f12ed97c3",
    1500: "651551e2603c3efba9c6ded3b87da302c40722fb",
    1600: "a5fcec728608025a35d5c06c1db3559fc2b39562",
    1700: "ab4208a76eaf4ddca63df71664a2c38cd46c350e",
    1800: "431bb24159a55bf32fe46e724353d3556b8b3862",
    1900: "52d22a8213ac82ffd4f9258c41f8dff8a4a00282"
  }
};

const stockfish = {
  repository: "https://github.com/official-stockfish/Stockfish",
  ref: "SF_classical",
  commit: "9587eeeb5ed29f834d4f956b92e0e732877c47a7"
};

const runtimeFiles = [
  "lc0.js",
  "lc0-engine.js",
  "lc0.wasm",
  "LICENSE.txt",
  "LICENSE.GPL-3.0.txt",
  "NOTICE.txt",
  "SOURCE.txt",
  "BUILD.md",
  "manifest.json"
];

function runtimeId(rating) {
  return `maia-${rating}`;
}

function weightsName(rating) {
  return `${runtimeId(rating)}.pb.gz`;
}

function maiaWeightsUrl(rating) {
  return `${maia.repository.replace("github.com", "raw.githubusercontent.com")}/${maia.commit}/maia_weights/${weightsName(rating)}`;
}

function relativeRuntimePath(rating, fileName) {
  return path.posix.join("runtime", runtimeId(rating), fileName);
}

function repoAbsoluteRuntimePath(rating, fileName) {
  return `/${relativeRuntimePath(rating, fileName)}`;
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

async function readRuntimeFile(rating, fileName) {
  return readFile(path.join(repoRoot, "runtime", runtimeId(rating), fileName));
}

async function hashRuntimeFile(rating, fileName) {
  return sha256(await readRuntimeFile(rating, fileName));
}

async function assertFile(rating, fileName) {
  const filePath = path.join(repoRoot, "runtime", runtimeId(rating), fileName);
  const info = await stat(filePath).catch(() => null);

  if (!info?.isFile()) {
    throw new Error(`Missing required runtime file: ${relativeRuntimePath(rating, fileName)}`);
  }
}

function formatJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

async function collectStaticMetadata(rating) {
  const weightFile = weightsName(rating);
  const weightBuffer = await readRuntimeFile(rating, weightFile);
  const decompressedWeights = gunzipSync(weightBuffer);

  return {
    weightFile,
    weightSha256: sha256(weightBuffer),
    weightSizeBytes: weightBuffer.length,
    weightDecompressedSizeBytes: decompressedWeights.length,
    wrapperSha256: await hashRuntimeFile(rating, "lc0.js"),
    engineScriptSha256: await hashRuntimeFile(rating, "lc0-engine.js"),
    wasmSha256: await hashRuntimeFile(rating, "lc0.wasm"),
    licenseSha256: await hashRuntimeFile(rating, "LICENSE.txt"),
    gplLicenseSha256: await hashRuntimeFile(rating, "LICENSE.GPL-3.0.txt"),
    weightBlobSha: maia.blobShaByRating[rating],
    weightSourceUrl: maiaWeightsUrl(rating)
  };
}

function noticeText(rating, metadata) {
  return `Maia ${rating} Lc0 browser runtime notice

Date of provenance note: ${checkedAt}

This directory redistributes a browser Worker wrapper, a public zerofish
Lc0/Stockfish WASM build, and Maia ${rating} weights.

No private Inchess source code is included.

Runtime package:
- @lichess-org/zerofish@${zerofish.version}
- Repository: ${zerofish.repository}
- Commit: ${zerofish.commit}
- License: ${zerofish.license}

Lc0:
- Repository: ${lc0.repository}
- Runtime source tag used by zerofish: ${lc0.tag}
- Runtime source commit: ${lc0.commit}
- The browser engine reports: Lc0 ${lc0.version}
- Latest stable checked separately: ${lc0.latestStableChecked.version}, commit ${lc0.latestStableChecked.commit}
- Latest stable checked at: ${lc0.latestStableChecked.checkedAt}

Maia:
- Repository: ${maia.repository}
- Commit checked: ${maia.commit}
- Weights file: maia_weights/${metadata.weightFile}
- Weights URL: ${metadata.weightSourceUrl}
- Weights git blob SHA: ${metadata.weightBlobSha}
- Weights SHA-256: ${metadata.weightSha256}
- Weights size: ${metadata.weightSizeBytes} bytes compressed, ${metadata.weightDecompressedSizeBytes} bytes decompressed
- License: ${maia.license}

Stockfish:
- The zerofish combined WASM build includes Stockfish source code.
- Repository: ${stockfish.repository}
- Ref used by zerofish build script: ${stockfish.ref}
- Commit: ${stockfish.commit}
`;
}

function sourceText(rating, metadata) {
  return `Maia ${rating} Lc0 browser runtime source provenance

Date: ${checkedAt}

Published runtime repository:
${runtimeRepository}

Runtime version:
${runtimeVersion}

Runtime release tag planned for this package:
${releaseTag}

Runtime release URL:
${releaseUrl}

Browser runtime assets:

- ${relativeRuntimePath(rating, "lc0.js")}
  Generic Inchess wrapper in this repository. It reads the local manifest.json,
  accepts UCI command strings via postMessage, forwards them to the zerofish
  Lc0 UCI bridge, and reports the manifest displayName as the UCI id name.
  SHA-256: ${metadata.wrapperSha256}

- ${relativeRuntimePath(rating, "lc0-engine.js")}
  Copied from @lichess-org/zerofish@${zerofish.version}:
  package/dist/zerofishEngine.js
  SHA-256: ${metadata.engineScriptSha256}

- ${relativeRuntimePath(rating, "lc0.wasm")}
  Copied from @lichess-org/zerofish@${zerofish.version}:
  package/dist/zerofishEngine.wasm
  SHA-256: ${metadata.wasmSha256}

- ${relativeRuntimePath(rating, metadata.weightFile)}
  Copied from CSSLab/maia-chess:
  maia_weights/${metadata.weightFile}
  URL:
  ${metadata.weightSourceUrl}
  Repository:
  ${maia.repository}
  Commit:
  ${maia.commit}
  Git blob SHA: ${metadata.weightBlobSha}
  SHA-256: ${metadata.weightSha256}
  Size: ${metadata.weightSizeBytes} bytes compressed, ${metadata.weightDecompressedSizeBytes} bytes decompressed
  License: ${maia.license}

Upstream checks:

- Lc0 repository:
  ${lc0.repository}
- Lc0 browser runtime source used by zerofish:
  tag ${lc0.tag}, commit ${lc0.commit}
- Lc0 source archive:
  ${lc0.sourceArchive}
- Lc0 latest stable checked:
  tag ${lc0.latestStableChecked.version}, commit ${lc0.latestStableChecked.commit},
  release ${lc0.latestStableChecked.release}
- Lc0 latest stable checked at:
  ${lc0.latestStableChecked.checkedAt}
- Lc0 license metadata checked through GitHub API:
  ${lc0.license}

- zerofish repository:
  ${zerofish.repository}
- zerofish npm package:
  ${zerofish.sourceArchive}
- zerofish package SHA-256:
  ${zerofish.sourceArchiveSha256}
- zerofish package size:
  ${zerofish.sourceArchiveSizeBytes} bytes
- zerofish commit:
  ${zerofish.commit}
- zerofish license:
  ${zerofish.license}

- Maia repository:
  ${maia.repository}
- Maia commit checked:
  ${maia.commit}
- Maia weights URL:
  ${metadata.weightSourceUrl}
- Maia weights git blob SHA:
  ${metadata.weightBlobSha}
- Maia license metadata checked through GitHub API:
  ${maia.license}

- Stockfish repository:
  ${stockfish.repository}
- Stockfish ref used by zerofish fetchSources.sh:
  ${stockfish.ref}
- Stockfish commit for that ref:
  ${stockfish.commit}
`;
}

function buildText(rating, metadata) {
  return `# Maia ${rating} Lc0 Browser Runtime Build Notes

This package uses public \`@lichess-org/zerofish@${zerofish.version}\` browser runtime assets
for the Lc0 WASM engine and public \`CSSLab/maia-chess\` Maia ${rating} weights.

## Reproducing The Distributed Files

1. Download the zerofish package:

   \`\`\`bash
   curl -L -o zerofish-${zerofish.version}.tgz \\
     ${zerofish.sourceArchive}
   shasum -a 256 zerofish-${zerofish.version}.tgz
   \`\`\`

   Expected SHA-256:

   \`\`\`txt
   ${zerofish.sourceArchiveSha256}
   \`\`\`

2. Extract the package and copy:

   \`\`\`txt
   package/dist/zerofishEngine.js -> ${relativeRuntimePath(rating, "lc0-engine.js")}
   package/dist/zerofishEngine.wasm -> ${relativeRuntimePath(rating, "lc0.wasm")}
   package/LICENSE -> LICENSE and ${relativeRuntimePath(rating, "LICENSE.txt")}
   \`\`\`

3. Download Maia ${rating} weights:

   \`\`\`bash
   curl -L -o ${relativeRuntimePath(rating, metadata.weightFile)} \\
     ${metadata.weightSourceUrl}
   shasum -a 256 ${relativeRuntimePath(rating, metadata.weightFile)}
   \`\`\`

   Expected SHA-256:

   \`\`\`txt
   ${metadata.weightSha256}
   \`\`\`

   Expected git blob SHA:

   \`\`\`txt
   ${metadata.weightBlobSha}
   \`\`\`

4. Keep \`lc0.js\`, \`manifest.json\`, \`LICENSE.txt\`,
   \`LICENSE.GPL-3.0.txt\`, \`NOTICE.txt\`, \`SOURCE.txt\`, \`BUILD.md\`,
   and \`CHECKSUMS.sha256\` available with the runtime.

5. Regenerate manifests, notices, source files, build notes, and checksums:

   \`\`\`bash
   node scripts/generate-runtime-files.mjs
   \`\`\`

6. Run:

   \`\`\`bash
   npm run validate
   \`\`\`

## Building zerofish From Source

The zerofish source commit used by the package is:

\`\`\`txt
${zerofish.commit}
\`\`\`

The source tree includes \`build.sh\`, \`wasm/fetchSources.sh\`,
\`wasm/lc0.patch\`, \`wasm/stockfish.patch\`, and glue sources. The build script
fetches:

- Lc0 tag \`${lc0.tag}\`
- Eigen tag \`3.3.7\`
- Stockfish ref \`${stockfish.ref}\`

The script can use a local Emscripten installation or Docker image
\`emscripten/emsdk:latest\`. Because that Docker image tag is moving, a byte-for-
byte rebuild is not claimed here. The distributed artifacts are instead pinned
to the public npm tarball and its SHA-256 above.
`;
}

function manifestFor(rating, metadata, checksums) {
  const id = runtimeId(rating);

  return {
    id,
    displayName: `Maia ${rating}`,
    version: runtimeVersion,
    protocol: "uci",
    runtime: "browser-worker",
    workerType: "module",
    purpose: "human-like-prediction",
    engineBase: "lc0",
    license: {
      type: "AGPL-3.0-or-later overall; GPL-3.0 components",
      overall: "AGPL-3.0-or-later",
      components: ["GPL-3.0"],
      licenseFile: repoAbsoluteRuntimePath(rating, "LICENSE.txt"),
      gplLicenseFile: repoAbsoluteRuntimePath(rating, "LICENSE.GPL-3.0.txt"),
      noticeFile: repoAbsoluteRuntimePath(rating, "NOTICE.txt"),
      sourceFile: repoAbsoluteRuntimePath(rating, "SOURCE.txt"),
      buildFile: repoAbsoluteRuntimePath(rating, "BUILD.md")
    },
    source: {
      runtimeRepository,
      runtimeReleaseTag: releaseTag,
      runtimeRelease: releaseUrl,
      runtimeVersion,
      lc0Repository: lc0.repository,
      lc0Version: lc0.version,
      lc0Commit: lc0.commit,
      lc0SourceArchive: lc0.sourceArchive,
      lc0LatestStableChecked: lc0.latestStableChecked,
      zerofishRepository: zerofish.repository,
      zerofishVersion: zerofish.version,
      zerofishCommit: zerofish.commit,
      zerofishSourceArchive: zerofish.sourceArchive,
      zerofishSourceArchiveSha256: zerofish.sourceArchiveSha256,
      maiaRepository: maia.repository,
      maiaCommit: maia.commit,
      maiaWeightsUrl: metadata.weightSourceUrl,
      maiaWeightsGitBlobSha: metadata.weightBlobSha,
      stockfishRepository: stockfish.repository,
      stockfishRef: stockfish.ref,
      stockfishCommit: stockfish.commit,
      buildInstructions: repoAbsoluteRuntimePath(rating, "BUILD.md"),
      publishedRuntime: {
        repository: runtimeRepository,
        release: releaseUrl,
        tag: releaseTag
      }
    },
    assets: {
      worker: repoAbsoluteRuntimePath(rating, "lc0.js"),
      engineScript: repoAbsoluteRuntimePath(rating, "lc0-engine.js"),
      wasm: repoAbsoluteRuntimePath(rating, "lc0.wasm"),
      weights: repoAbsoluteRuntimePath(rating, metadata.weightFile)
    },
    weights: {
      name: metadata.weightFile,
      source: metadata.weightSourceUrl,
      repository: maia.repository,
      commit: maia.commit,
      gitBlobSha: metadata.weightBlobSha,
      hash: `sha256:${metadata.weightSha256}`,
      sizeBytes: metadata.weightSizeBytes,
      decompressedSizeBytes: metadata.weightDecompressedSizeBytes,
      license: maia.license
    },
    capabilities: {
      weights: true,
      nodes: true,
      multiPv: false
    },
    defaultOptions: {
      WeightsFile: metadata.weightFile,
      Backend: "eigen",
      Threads: 1
    },
    defaultGo: {
      nodes: 1
    },
    checksums
  };
}

async function writeTextFile(rating, fileName, content) {
  await writeFile(path.join(repoRoot, "runtime", runtimeId(rating), fileName), content);
}

async function generateRating(rating) {
  for (const fileName of ["lc0.js", "lc0-engine.js", "lc0.wasm", weightsName(rating), "LICENSE.txt", "LICENSE.GPL-3.0.txt"]) {
    await assertFile(rating, fileName);
  }

  const metadata = await collectStaticMetadata(rating);

  await writeTextFile(rating, "NOTICE.txt", noticeText(rating, metadata));
  await writeTextFile(rating, "SOURCE.txt", sourceText(rating, metadata));
  await writeTextFile(rating, "BUILD.md", buildText(rating, metadata));

  const manifestChecksums = {};

  for (const fileName of [
    "lc0.js",
    "lc0-engine.js",
    "lc0.wasm",
    metadata.weightFile,
    "LICENSE.txt",
    "LICENSE.GPL-3.0.txt",
    "NOTICE.txt",
    "SOURCE.txt",
    "BUILD.md"
  ]) {
    manifestChecksums[fileName] = `sha256:${await hashRuntimeFile(rating, fileName)}`;
  }

  await writeTextFile(rating, "manifest.json", formatJson(manifestFor(rating, metadata, manifestChecksums)));

  const checksumEntries = [];

  for (const fileName of [...runtimeFiles.slice(0, 3), metadata.weightFile, ...runtimeFiles.slice(3)]) {
    checksumEntries.push(`${await hashRuntimeFile(rating, fileName)}  ${fileName}`);
  }

  await writeTextFile(rating, "CHECKSUMS.sha256", `${checksumEntries.join("\n")}\n`);

  return {
    id: runtimeId(rating),
    displayName: `Maia ${rating}`,
    version: runtimeVersion,
    manifest: repoAbsoluteRuntimePath(rating, "manifest.json"),
    weights: {
      name: metadata.weightFile,
      sha256: metadata.weightSha256,
      gitBlobSha: metadata.weightBlobSha,
      sizeBytes: metadata.weightSizeBytes,
      decompressedSizeBytes: metadata.weightDecompressedSizeBytes
    }
  };
}

await mkdir(path.join(repoRoot, "runtime"), { recursive: true });

const generated = [];

for (const rating of ratings) {
  generated.push(await generateRating(rating));
}

await writeFile(
  path.join(repoRoot, "runtime", "index.json"),
  formatJson({
    name: "inchess-lc0-maia-runtime",
    version: runtimeVersion,
    protocol: "uci",
    runtime: "browser-worker",
    workerType: "module",
    releaseTag,
    releaseUrl,
    defaultGo: { nodes: 1 },
    ratings: generated
  })
);

console.log(`Generated runtime metadata for ${generated.map((entry) => entry.id).join(", ")}`);
