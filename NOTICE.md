# Notices

This repository redistributes public browser runtime assets and Maia model
weights for Inchess license-compliance and runtime delivery.

No private Inchess code is included.

Included Maia ratings:

- Maia 1100
- Maia 1200
- Maia 1300
- Maia 1400
- Maia 1500
- Maia 1600
- Maia 1700
- Maia 1800
- Maia 1900

Components:

- Lc0 / Leela Chess Zero: https://github.com/LeelaChessZero/lc0
- Browser WASM package: https://github.com/lichess-org/zerofish
- Maia chess weights: https://github.com/CSSLab/maia-chess
- Stockfish code included inside the zerofish combined WASM build:
  https://github.com/official-stockfish/Stockfish

The distributed browser runtime uses `@lichess-org/zerofish@0.0.40`, which is
licensed `AGPL-3.0-or-later`. Its underlying UCI engine reports
`Lc0 v0.29.0+zerofish`.

The Maia weights are pinned to CSSLab/maia-chess commit:

```txt
749204cf5979ce7f8b0412e804a4ee7c83c49ff8
```

Lc0, Maia, and Stockfish components are GPL-family components. Exact source
URLs, commits, Git blob SHAs, SHA-256 checksums, compressed sizes,
decompressed sizes, and build notes are recorded in each
`runtime/maia-XXXX/SOURCE.txt`, `runtime/maia-XXXX/BUILD.md`, and
`runtime/maia-XXXX/manifest.json`.
