// SPDX-License-Identifier: AGPL-3.0-or-later

const DEFAULT_ENGINE_SCRIPT = "lc0-engine.js";
const DEFAULT_WASM_FILE = "lc0.wasm";

let manifestPromise;
let runtimeManifest;
let enginePromise;
let commandChain = Promise.resolve();

function assetUrl(fileName) {
  return new URL(fileName, import.meta.url).href;
}

function fileNameFromPath(value, fallback) {
  if (typeof value !== "string") {
    return fallback;
  }

  const segments = value.split("/").filter(Boolean);
  return segments.at(-1) ?? fallback;
}

async function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = (async () => {
      const response = await fetch(assetUrl("manifest.json"));

      if (!response.ok) {
        throw new Error(`Failed to load manifest.json: HTTP ${response.status}`);
      }

      const manifest = await response.json();

      if (!manifest || typeof manifest.displayName !== "string") {
        throw new Error("manifest.json must include displayName");
      }

      if (!manifest.weights || typeof manifest.weights.name !== "string") {
        throw new Error("manifest.json must include weights.name");
      }

      runtimeManifest = manifest;
      return manifest;
    })();
  }

  return manifestPromise;
}

function engineName() {
  return runtimeManifest?.displayName ?? "Maia";
}

function emit(line) {
  if (line.startsWith("id name ")) {
    self.postMessage(`id name ${engineName()}`);
    return;
  }

  self.postMessage(line);
}

function emitError(error) {
  const message = error instanceof Error ? error.message : String(error);
  self.postMessage(`info string runtime error: ${message}`);
}

async function ungzip(arrayBuffer, weightsFile) {
  if (typeof DecompressionStream !== "function") {
    throw new Error(`DecompressionStream is required to load ${weightsFile}`);
  }

  const stream = new Blob([arrayBuffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function loadWeights(weightsFile) {
  const response = await fetch(assetUrl(weightsFile));

  if (!response.ok) {
    throw new Error(`Failed to load ${weightsFile}: HTTP ${response.status}`);
  }

  return ungzip(await response.arrayBuffer(), weightsFile);
}

async function initEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const manifest = await loadManifest();
      const engineScript = fileNameFromPath(manifest.assets?.engineScript, DEFAULT_ENGINE_SCRIPT);
      const wasmFile = fileNameFromPath(manifest.assets?.wasm, DEFAULT_WASM_FILE);
      const weightsFile = manifest.weights.name;
      const { default: EngineModule } = await import(assetUrl(engineScript));
      const engine = await EngineModule({
        mainScriptUrlOrBlob: assetUrl(engineScript),
        locateFile: (fileName) => {
          if (fileName === "zerofishEngine.wasm") {
            return assetUrl(wasmFile);
          }

          return assetUrl(fileName);
        },
        noInitialRun: true,
        print: (line) => emit(String(line)),
        printErr: (line) => emit(`info string stderr: ${String(line)}`)
      });

      engine.listenZero = (line) => emit(String(line));
      engine.callMain(["0"]);
      engine.setZeroWeights(await loadWeights(weightsFile));
      engine.zero("setoption name Threads value 1");
      engine.zero("setoption name Backend value eigen");

      return engine;
    })();
  }

  return enginePromise;
}

function normalizeCommands(data) {
  if (typeof data === "string") {
    return data.split(/\r?\n/);
  }

  if (data && typeof data.command === "string") {
    return data.command.split(/\r?\n/);
  }

  return [];
}

async function handleCommand(rawCommand) {
  const command = rawCommand.trim();

  if (!command) {
    return;
  }

  if (command === "quit") {
    try {
      const engine = await initEngine();
      engine.zero("quit");
    } finally {
      self.close();
    }

    return;
  }

  const engine = await initEngine();
  engine.zero(command);
}

self.onmessage = (event) => {
  const commands = normalizeCommands(event.data);

  commandChain = commandChain
    .then(async () => {
      for (const command of commands) {
        await handleCommand(command);
      }
    })
    .catch((error) => {
      emitError(error);
    });
};
