# Notices

This repository redistributes public browser runtime assets and model weights
for Inchess license-compliance and runtime delivery.

No private Inchess code is included.

Components:

- Lc0 / Leela Chess Zero: https://github.com/LeelaChessZero/lc0
- Browser WASM package: https://github.com/lichess-org/zerofish
- Maia chess weights: https://github.com/CSSLab/maia-chess
- Stockfish code included inside the zerofish combined WASM build:
  https://github.com/official-stockfish/Stockfish

The distributed browser runtime uses `@lichess-org/zerofish@0.0.40`, which is
licensed `AGPL-3.0-or-later`. Lc0, Maia, and Stockfish components are GPL-family
components; exact provenance is in `runtime/maia-1900/SOURCE.txt`.
