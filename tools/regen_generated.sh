#!/usr/bin/env bash
# Regenerates every generated file in the order that keeps them consistent (use after a conflict in one of them, or before a commit
# that touches card data or the engine). Each step is idempotent.
set -e
cd "$(dirname "$0")/.."
python3 tools/build_cards.py        # saga files sorted, build/all-cards.json, data/effects/<SET>.json
node tools/fx_schema.mjs            # packages/engine/fx-schema.json
node tools/fx_types.mjs             # packages/engine/types/fx.d.ts
node tools/action_index.mjs         # docs/reports/action-index.md
node tools/mechanics_index.mjs      # docs/reports/mechanics-index.md
node tools/build.mjs                # index.html, docs/ai/code-map.md, docs/progress.html
