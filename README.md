# Inchess Lc0 Maia Browser Runtime

This repository publishes public browser-worker runtimes for running Maia
weights through Lc0-compatible UCI commands in Inchess. It exists so the
distributed runtime assets, source provenance, license text, notices, build
notes, manifests, and checksums are available with the engine package.

No private Inchess source code is included in this repository.

The first Inchess use is human-like play in the Play tab. These runtimes are
not intended as objective analysis engines. The recommended search is:

```txt
go nodes 1
```

## Included Ratings

The package includes:

- `runtime/maia-1100`
- `runtime/maia-1200`
- `runtime/maia-1300`
- `runtime/maia-1400`
- `runtime/maia-1500`
- `runtime/maia-1600`
- `runtime/maia-1700`
- `runtime/maia-1800`
- `runtime/maia-1900`

Each runtime directory contains:

- `lc0.js`
- `lc0-engine.js`
- `lc0.wasm`
- `maia-XXXX.pb.gz`
- `manifest.json`
- `LICENSE.txt`
- `LICENSE.GPL-3.0.txt`
- `NOTICE.txt`
- `SOURCE.txt`
- `BUILD.md`
- `CHECKSUMS.sha256`

`runtime/index.json` lists the available ratings and manifest paths.

## Runtime

- Protocol: UCI over `postMessage`
- Runtime: browser module Worker
- Engine base: Lc0
- Purpose: human-like prediction
- Worker entrypoint: `runtime/maia-XXXX/lc0.js`
- Worker type: `module`
- Default go command: `go nodes 1`

The worker accepts UCI command strings via `postMessage` and returns UCI output
lines via `postMessage`. It supports at least `uci`, `isready`, `ucinewgame`,
`position fen ...`, `go nodes 1`, `stop`, and `quit`.

The browser runtime is built from the public `@lichess-org/zerofish@0.0.40`
package. Its underlying UCI engine reports `Lc0 v0.29.0+zerofish`.

## Weights

The Maia weights are downloaded from the public CSSLab Maia repository:

```txt
https://github.com/CSSLab/maia-chess
```

Pinned commit:

```txt
749204cf5979ce7f8b0412e804a4ee7c83c49ff8
```

Included weight files:

- `maia_weights/maia-1100.pb.gz`
- `maia_weights/maia-1200.pb.gz`
- `maia_weights/maia-1300.pb.gz`
- `maia_weights/maia-1400.pb.gz`
- `maia_weights/maia-1500.pb.gz`
- `maia_weights/maia-1600.pb.gz`
- `maia_weights/maia-1700.pb.gz`
- `maia_weights/maia-1800.pb.gz`
- `maia_weights/maia-1900.pb.gz`

Each `manifest.json`, `SOURCE.txt`, and `CHECKSUMS.sha256` records the source
URL, Maia repository and commit, Git blob SHA, SHA-256, compressed size,
decompressed size, and GPL-3.0 license metadata for its rating.

## Validation

Install dependencies, then run:

```bash
npm run validate
```

Validation checks root files, all rating directories, manifest fields,
required files, SHA-256 checksums, gzip decompression and decompressed sizes,
and a real browser Worker UCI handshake for every rating. The runtime
validation launches Chromium with COOP/COEP headers, sends `uci`, `isready`, a
simple FEN, and `go nodes 1`, then requires a `bestmove`.

To regenerate per-rating manifests, notices, source files, build notes,
checksums, and `runtime/index.json` after changing runtime assets, run:

```bash
npm run generate
```

## Checksum Verification

Each runtime directory includes `CHECKSUMS.sha256`. To verify one rating:

```bash
cd runtime/maia-1500
shasum -a 256 -c CHECKSUMS.sha256
```

`npm run validate` performs this check for every included rating.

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
- `runtime/index.json`
- `runtime/maia-1100/NOTICE.txt`
- `runtime/maia-1100/SOURCE.txt`
- `runtime/maia-1100/BUILD.md`
- `runtime/maia-1100/CHECKSUMS.sha256`

The other rating directories contain the same compliance file set for their
own weight file. The overall repository license is `AGPL-3.0-or-later`; Lc0,
Maia, and Stockfish components are GPL-family components, with GPL-3.0 license
text included in every runtime directory.
