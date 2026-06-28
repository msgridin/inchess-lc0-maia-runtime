// SPDX-License-Identifier: AGPL-3.0-or-later

const ENGINE_SCRIPT = "lc0-engine.js";
const WASM_FILE = "lc0.wasm";
const WEIGHTS_FILE = "maia-1900.pb.gz";

let enginePromise;
let commandChain = Promise.resolve();

function assetUrl(fileName) {
  return new URL(fileName, import.meta.url).href;
}

function emit(line) {
  if (line.startsWith("id name ")) {
    self.postMessage("id name Maia 1900");
    return;
  }

  self.postMessage(line);
}

function emitError(error) {
  const message = error instanceof Error ? error.message : String(error);
  self.postMessage(`info string runtime error: ${message}`);
}

async function ungzip(arrayBuffer) {
  if (typeof DecompressionStream !== "function") {
    throw new Error("DecompressionStream is required to load maia-1900.pb.gz");
  }

  const stream = new Blob([arrayBuffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function loadWeights() {
  const response = await fetch(assetUrl(WEIGHTS_FILE));

  if (!response.ok) {
    throw new Error(`Failed to load ${WEIGHTS_FILE}: HTTP ${response.status}`);
  }

  return ungzip(await response.arrayBuffer());
}

async function initEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const { default: EngineModule } = await import(assetUrl(ENGINE_SCRIPT));
      const engine = await EngineModule({
        mainScriptUrlOrBlob: assetUrl(ENGINE_SCRIPT),
        locateFile: (fileName) => {
          if (fileName === "zerofishEngine.wasm") {
            return assetUrl(WASM_FILE);
          }

          return assetUrl(fileName);
        },
        noInitialRun: true,
        print: (line) => emit(String(line)),
        printErr: (line) => emit(`info string stderr: ${String(line)}`)
      });

      engine.listenZero = (line) => emit(String(line));
      engine.callMain(["0"]);
      engine.setZeroWeights(await loadWeights());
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
