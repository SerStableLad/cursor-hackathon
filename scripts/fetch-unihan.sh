#!/usr/bin/env bash
set -euo pipefail

# Fetch Unihan text files into third_party/unihan/
# Requires: curl

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$ROOT_DIR/third_party/unihan"
mkdir -p "$OUT_DIR"

echo "Downloading Unihan files into: $OUT_DIR"

BASE_URL="https://www.unicode.org/Public/UCD/latest/ucd/Unihan"
FILES=(
  "Unihan_DictionaryLikeData.txt"
  "Unihan_Variants.txt"
  "Unihan_RadicalStrokeCounts.txt"
)

FETCH_OK=1
for f in "${FILES[@]}"; do
  echo "- $f"
  if ! curl -fsSL "$BASE_URL/$f" -o "$OUT_DIR/$f"; then
    FETCH_OK=0
    break
  fi
done

if [[ "$FETCH_OK" -eq 0 ]]; then
  echo "Direct file fetch failed; trying Unihan.zip..."
  TMP_ZIP="$OUT_DIR/Unihan.zip"
  curl -fsSL "https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip" -o "$TMP_ZIP"
  unzip -oq "$TMP_ZIP" -d "$OUT_DIR"
  rm -f "$TMP_ZIP"
fi

cat > "$OUT_DIR/README.md" << 'EOF'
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

The generated bundle is written to:

- app/src/lib/bazi-engine/data/unihan-strokes.json

This file is committed so lookups remain fully offline and deterministic at runtime.
EOF

echo "Done. Now run: cd app && UNIHAN_INCLUDE_EXT_A=1 MINIFY_JSON=1 npm run build:unihan"
