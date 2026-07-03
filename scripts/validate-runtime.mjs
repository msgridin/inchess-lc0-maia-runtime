import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ratings = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
const validationFen = "8/8/8/8/8/8/4K3/6k1 w - - 0 1";

async function importPlaywright() {
  try {
    return await import("playwright");
  } catch (error) {
    const explicitModule = process.env.PLAYWRIGHT_MODULE;

    if (explicitModule) {
      return import(pathToFileURL(explicitModule).href);
    }

    throw new Error(
      "Playwright is required for browser runtime validation. Run npm install, " +
        "or set PLAYWRIGHT_MODULE to an installed Playwright index.mjs."
    );
  }
}

function contentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html";
  if (filePath.endsWith(".js")) return "text/javascript";
  if (filePath.endsWith(".json")) return "application/json";
  if (filePath.endsWith(".wasm")) return "application/wasm";
  if (filePath.endsWith(".gz")) return "application/gzip";
  if (filePath.endsWith(".txt") || filePath.endsWith(".md") || filePath.endsWith(".sha256")) return "text/plain";
  return "application/octet-stream";
}

function createValidationServer() {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");

      if (url.pathname === "/") {
        response.writeHead(200, validationHeaders("text/html"));
        response.end("<!doctype html><meta charset=\"utf-8\"><title>runtime validation</title>");
        return;
      }

      const relativePath = path.posix.normalize(url.pathname).replace(/^\/+/, "");

      if (relativePath.startsWith("..")) {
        response.writeHead(403, validationHeaders("text/plain"));
        response.end("Forbidden");
        return;
      }

      const absolutePath = path.join(repoRoot, relativePath);
      const info = await stat(absolutePath);

      if (!info.isFile()) {
        response.writeHead(404, validationHeaders("text/plain"));
        response.end("Not found");
        return;
      }

      response.writeHead(200, validationHeaders(contentType(absolutePath)));
      response.end(await readFile(absolutePath));
    } catch (error) {
      response.writeHead(404, validationHeaders("text/plain"));
      response.end(String(error instanceof Error ? error.message : error));
    }
  });

  return server;
}

function validationHeaders(type) {
  return {
    "content-type": type,
    "cross-origin-opener-policy": "same-origin",
    "cross-origin-embedder-policy": "require-corp",
    "cross-origin-resource-policy": "same-origin"
  };
}

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  return server.address().port;
}

const { chromium } = await importPlaywright();
const server = createValidationServer();
const port = await listen(server);
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);

  const result = await page.evaluate(async ({ fen, ratings }) => {
    const validateRating = async (rating) => {
      const worker = new Worker(`/runtime/maia-${rating}/lc0.js`, { type: "module" });
      const lines = [];
      const errors = [];

      worker.onmessage = (event) => {
        lines.push(String(event.data));
      };

      worker.onerror = (event) => {
        errors.push(event.message);
      };

      const waitFor = async (predicate, label, timeoutMs = 60000) => {
        const start = performance.now();

        while (performance.now() - start < timeoutMs) {
          const line = lines.find(predicate);

          if (line) {
            return line;
          }

          if (errors.length > 0) {
            throw new Error(`${label} failed for Maia ${rating}: ${errors.join("; ")}`);
          }

          await new Promise((resolve) => setTimeout(resolve, 20));
        }

        throw new Error(`${label} timed out for Maia ${rating}. Last lines: ${lines.slice(-25).join(" | ")}`);
      };

      try {
        worker.postMessage("uci");
        const uciName = await waitFor((line) => line === `id name Maia ${rating}`, "uci id name");
        await waitFor((line) => line === "uciok", "uci");

        worker.postMessage("isready");
        await waitFor((line) => line === "readyok", "isready");

        worker.postMessage("ucinewgame");
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage("go nodes 1");
        const bestmove = await waitFor((line) => line.startsWith("bestmove "), "bestmove");

        worker.postMessage("stop");
        worker.postMessage("quit");

        return {
          rating,
          bestmove,
          uciName,
          lineCount: lines.length
        };
      } finally {
        worker.terminate();
      }
    };

    const results = [];

    for (const rating of ratings) {
      results.push(await validateRating(rating));
    }

    return {
      crossOriginIsolated,
      results
    };
  }, { fen: validationFen, ratings });

  if (!result.crossOriginIsolated) {
    throw new Error("Validation page was not cross-origin isolated");
  }

  for (const entry of result.results) {
    if (entry.uciName !== `id name Maia ${entry.rating}`) {
      throw new Error(`Invalid UCI id for Maia ${entry.rating}: ${entry.uciName}`);
    }

    if (!/^bestmove [a-h][1-8][a-h][1-8][qrbn]?$/.test(entry.bestmove)) {
      throw new Error(`Invalid bestmove line for Maia ${entry.rating}: ${entry.bestmove}`);
    }
  }

  console.log("Runtime validation succeeded.");
  for (const entry of result.results) {
    console.log(`Verified Maia ${entry.rating}: ${entry.uciName}; ${entry.bestmove}; ${entry.lineCount} lines`);
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
