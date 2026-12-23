#!/usr/bin/env bash
# One command after `k_sweep.py apply` (card input C0, 2026-12-23): everything CI would otherwise find after the push.
# Usage: bash tools/card_batch.sh ID... [-- extra test files]     (regenerates the generated files, then checks)
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
export PYTHONIOENCODING=utf-8
ids=(); tests=()
while [ $# -gt 0 ]; do if [ "$1" = "--" ]; then shift; tests=("$@"); break; fi; ids+=("$1"); shift; done
fail=0
step() { local n="$1"; shift; local out; if out=$("$@" 2>&1); then echo "ok   $n"; else echo "FAIL $n"; echo "$out" | tail -25; fail=1; fi; }
step "build"               node tools/build.mjs
step "fx_schema"           node tools/fx_schema.mjs
step "action_index"        node tools/action_index.mjs
step "fx_types"            node tools/fx_types.mjs
[ ${#ids[@]} -gt 0 ] && { node tools/k_sweep_check.mjs "${ids[@]}" || fail=1; }
step "fx_validate"         node tools/fx_validate.mjs --static
step "clause_audit"        python3 tools/clause_audit.py --check
step "card_heads"          python3 tools/card_heads.py --check
step "staging_sync"        python3 tools/staging_sync.py
step "grandwalker_data"    python3 tools/grandwalker_data.py
step "effect_view"         python3 tools/effect_view.py
step "residual_tags"       python3 tools/residual_tags.py
step "card_counts"         python3 tools/unlock_report.py
step "release_order"       python3 tools/release_order.py
step "dev_inventory"       node tools/dev_inventory.mjs --write
# every unit test that names one of the cards runs too (K-1209 was missed without this)
if [ ${#ids[@]} -gt 0 ]; then while IFS= read -r f; do tests+=("$f"); done < <(grep -lF "$(printf "%s\n" "${ids[@]}")" tests/unit/*.test.mjs); fi
step "readme_count"        python3 -c 'import json,re;n=json.load(open("docs/reports/card-counts.json"))["complete"];p="README.md";s=open(p,encoding="utf-8",newline="").read();open(p,"w",encoding="utf-8",newline="").write(re.sub(r"[0-9,]+ complete\)",f"{n:,} complete)",s,count=1))'
tests+=(tests/unit/keyword_data.test.mjs tests/unit/partial_cards_data.test.mjs tests/unit/action_index.test.mjs tests/unit/readme_front_page.test.mjs)
step "card_text_audit"     python3 tools/card_text_audit.py --check
step "build (regenerated)" node tools/build.mjs
step "build --check"       node tools/build.mjs --check
step "lint"                node tools/lint.mjs
step "build tests"         node --test tests/unit/build.test.mjs "${tests[@]}"
step "pre_release_check"   bash tools/pre_release_check.sh
[ "$fail" = 0 ] && echo "card batch: ok" || { echo "card batch: FAILED" >&2; exit 1; }
