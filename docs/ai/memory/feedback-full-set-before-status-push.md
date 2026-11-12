---
name: Full set before a card-status push
description: Marking a card partial/complete or changing engine rules breaks tests outside the loop's changed set; run the full set before pushing
type: feedback
---
Before pushing a change that flips a card's fxComplete, edits card data, or changes a shared engine rule, run `npm run -s loop -- --full` (about 10 minutes, background) and also regenerate `python3 tools/residual_tags.py` and `python3 tools/release_order.py`.

**Why:** 2026-11-12 the rules audit pushed BS67-XV05 to partial with only the quick loop green; CI on main went red (K-1088 expected complete, residual-tags and release-order stale, and engine comments citing "PDF p." pages that the rules KB does not index, failing K04).

**How to apply:** engine comments cite printed manual pages that exist in docs/rules/kb.json (check with `python3 tools/rules_kb.py --list-cited`), or name the manual section without a page number.
