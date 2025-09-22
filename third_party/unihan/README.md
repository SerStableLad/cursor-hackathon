# Unihan Data (Local Only)

Place official Unihan text files here to build the offline strokes bundle:

- Unihan_DictionaryLikeData.txt (kTotalStrokes)
- Unihan_Variants.txt (kTraditionalVariant / kSimplifiedVariant)
- Unihan_RadicalStrokeCounts.txt (kRSKangXi)

Optional:
- kangxi_radical_strokes.json — map of Kangxi radical index (1..214) → stroke count.
  If absent, the builder falls back to `total` when `kangxi` cannot be computed.

Build the bundle from the app/ directory:

  # from repo root
  cd app
  # include Extension A and minify output (recommended)
  UNIHAN_INCLUDE_EXT_A=1 MINIFY_JSON=1 npm run build:unihan

Dense stroke tables (recommended for production):

  # Generate dense assets (BMP only) alongside JSON
  OUTPUT_DENSE=1 npm run build:unihan

  # Generate dense assets with Extension A
  UNIHAN_INCLUDE_EXT_A=1 OUTPUT_DENSE=1 npm run build:unihan

Outputs:

- JSON: app/src/lib/bazi-engine/data/unihan-strokes.json
- Dense BMP: app/src/lib/bazi-engine/data/strokes-bmp.base64.ts
- Dense Ext A (optional): app/src/lib/bazi-engine/data/strokes-exta.base64.ts

Runtime flags:

- VITE_USE_DENSE_STROKES=1 → use dense tables (default). Set to 0 to force JSON path.
- UNIHAN_INCLUDE_EXT_A=1 → include CJK Extension A in both build and runtime validation.

The generated bundle is written to:

- app/src/lib/bazi-engine/data/unihan-strokes.json

This file is committed so lookups remain fully offline and deterministic at runtime.
