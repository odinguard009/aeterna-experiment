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
node tools/test_tags.mjs --write      # docs/reports/test-coverage.md
python3 tools/rule_coverage.py --write   # docs/reports/rule-coverage.md
node tools/dev_inventory.mjs --write     # docs/reports/animation-inventory.md, prompt-inventory.md
python3 tools/unlock_report.py        # docs/reports/card-counts.json (complete count)
python3 tools/residual_tags.py      # data/glossary/residual-tags.json, docs/reports/residual-blockers.md
python3 tools/release_order.py > /dev/null      # data/kb/lane-k-release-order.json, docs/reports/lane-k-release-order.md
node tools/build.mjs                # index.html, docs/ai/code-map.md, docs/progress.html
