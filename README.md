# Inchess Lc0 Maia 1900 Runtime

This repository publishes a browser-worker runtime for running Maia 1900 through
Lc0-compatible UCI commands in Inchess. It is public so the distributed runtime
assets, source provenance, license text, notices, build notes, manifests, and
checksums are available with the engine package.

The first Inchess use is human-like play in the Play tab. It is not intended as
an objective analysis engine. The recommended search is:

```txt
go nodes 1
```

## Runtime

- Engine id: `maia-1900`
- Display name: `Maia 1900`
- Protocol: UCI over `postMessage`
- Runtime: browser module Worker
- Weights: `runtime/maia-1900/maia-1900.pb.gz`
- Worker: `runtime/maia-1900/lc0.js`
- WASM: `runtime/maia-1900/lc0.wasm`

The worker accepts UCI command strings via `postMessage` and returns UCI output
lines via `postMessage`. It supports at least `uci`, `isready`, `ucinewgame`,
`position fen ...`, `go nodes 1`, `stop`, and `quit`.

The browser runtime is built from the public `@lichess-org/zerofish@0.0.40`
package. Its underlying UCI engine reports `Lc0 v0.29.0+zerofish`. The latest
upstream Lc0 stable release checked while preparing this package was `v0.32.1`,
but no official Lc0 `v0.32.1` browser/WASM release asset was found in the Lc0
GitHub release metadata.

## Validation

Install dependencies, then run:

```bash
npm run validate
```

Validation checks manifest shape, required files, SHA-256 checksums, and a real
browser Worker UCI handshake. The runtime validation launches Chromium with
COOP/COEP headers, sends `uci`, `isready`, a simple FEN, and `go nodes 1`, then
requires a `bestmove`.

## Browser Requirements

This runtime uses an Emscripten pthread WASM build, so it requires
`SharedArrayBuffer`. Serve it from a cross-origin isolated page with:

```txt
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

## Source And Compliance

See:

- `NOTICE.md`
- `runtime/maia-1900/NOTICE.txt`
- `runtime/maia-1900/SOURCE.txt`
- `runtime/maia-1900/BUILD.md`
- `runtime/maia-1900/CHECKSUMS.sha256`

No private Inchess source code is included in this repository.
