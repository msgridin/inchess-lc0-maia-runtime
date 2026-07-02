# Maia 1700 Lc0 Browser Runtime Build Notes

This package uses public `@lichess-org/zerofish@0.0.40` browser runtime assets
for the Lc0 WASM engine and public `CSSLab/maia-chess` Maia 1700 weights.

## Reproducing The Distributed Files

1. Download the zerofish package:

   ```bash
   curl -L -o zerofish-0.0.40.tgz \
     https://registry.npmjs.org/@lichess-org/zerofish/-/zerofish-0.0.40.tgz
   shasum -a 256 zerofish-0.0.40.tgz
   ```

   Expected SHA-256:

   ```txt
   3f762c90403aa0b2b76ece227b242cde6a4e42482246a2545df02283861c1d9d
   ```

2. Extract the package and copy:

   ```txt
   package/dist/zerofishEngine.js -> runtime/maia-1700/lc0-engine.js
   package/dist/zerofishEngine.wasm -> runtime/maia-1700/lc0.wasm
   package/LICENSE -> LICENSE and runtime/maia-1700/LICENSE.txt
   ```

3. Download Maia 1700 weights:

   ```bash
   curl -L -o runtime/maia-1700/maia-1700.pb.gz \
     https://raw.githubusercontent.com/CSSLab/maia-chess/749204cf5979ce7f8b0412e804a4ee7c83c49ff8/maia_weights/maia-1700.pb.gz
   shasum -a 256 runtime/maia-1700/maia-1700.pb.gz
   ```

   Expected SHA-256:

   ```txt
   d277eacd792d340a30abb464dc65127254e65cac57abca17facc469889b96478
   ```

   Expected git blob SHA:

   ```txt
   ab4208a76eaf4ddca63df71664a2c38cd46c350e
   ```

4. Keep `lc0.js`, `manifest.json`, `LICENSE.txt`,
   `LICENSE.GPL-3.0.txt`, `NOTICE.txt`, `SOURCE.txt`, `BUILD.md`,
   and `CHECKSUMS.sha256` available with the runtime.

5. Regenerate manifests, notices, source files, build notes, and checksums:

   ```bash
   node scripts/generate-runtime-files.mjs
   ```

6. Run:

   ```bash
   npm run validate
   ```

## Building zerofish From Source

The zerofish source commit used by the package is:

```txt
c2934bb579d8a167ae99297584b5ba15e3583664
```

The source tree includes `build.sh`, `wasm/fetchSources.sh`,
`wasm/lc0.patch`, `wasm/stockfish.patch`, and glue sources. The build script
fetches:

- Lc0 tag `v0.29.0`
- Eigen tag `3.3.7`
- Stockfish ref `SF_classical`

The script can use a local Emscripten installation or Docker image
`emscripten/emsdk:latest`. Because that Docker image tag is moving, a byte-for-
byte rebuild is not claimed here. The distributed artifacts are instead pinned
to the public npm tarball and its SHA-256 above.
