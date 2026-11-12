---
name: Lane K card-input method (owner 2026-11-12: keep researching and updating it)
description: The current best way to turn a partial card into a complete one in Aeterna; update this file whenever a step proves faster or safer
type: feedback
---
Owner order 2026-11-12: "Dalam mengerjakan lane k selalu update cara menginput kartu dan simpan di memory, lakukan riset berulang kali sampai menemukan cara terbaik." Update this file after every batch that teaches something.

**Loop per batch (measured 2026-11-12, BS60 wave, 4 cards per ~1 h incl. engine work):**
1. `python3 tools/release_order.py --line` -> active wave. `python3 tools/k_sweep.py twins` (reprints, free) first.
2. Dump the open cards of the wave once to the scratchpad: `python3 tools/k_sweep.py list --n 60 --chars 2000 --clauses 20 > $S/wave.txt` (the default chars<=170 filter finds nothing in late waves). Residuals per card: one-line python over `data/cards/*.json` (never read the whole JSON).
3. Per card, map each printed clause to an existing action/flag/condition: `python3 -c` over `packages/engine/fx-schema.json` (`actions`, `staticFlags`, `conditions`, `matchFields`, `triggers`), then `grep -n "^\s*NAME: {\|FX_ACTIONS.NAME = "` in `packages/engine/src/` for its `chk` keys. Find a complete card that uses the same action (`fxComplete` + `json.dumps(effects)`) and copy its shape.
4. Pick cards whose missing part is one small field/option (add a key to an existing action's `chk` + `run`), not a new subsystem. A whole-subsystem gap (e.g. "can't be prevented by opposing White effects", 9 cards, Soul State effects) is noted and done as its own bundle.
5. Edit card data only with `python3 tools/k_sweep.py apply PATCH.json` (PATCH = {id: {"set": [effects], "fields": {"contract": true, "flashSummon": {...}}, "magic"/"burst": {...}}}; it sets fxComplete, drops residual, writes the note and the k-sweep ledger, keeps the file format). Then `python3 tools/build_cards.py`.
6. Engine change -> bump `SCHEMA_VERSION` in `tools/fx_schema.mjs` (read origin/main first) + one line in `docs/ai/effect-format.md`; `node tools/fx_schema.mjs` must print the new version (a second change in the same uncommitted batch still needs another bump: the check compares with the last generated schema).
7. Tests in a new `tests/unit/k_cards_<n>.test.mjs` (<= 25 tests), ids `K-<next>` (`grep -ho "test('K-[0-9]*" tests/unit/*.mjs | sort -n | tail -1`). One positive + one negative per mechanic; engine functions are globals in `page.evaluate` (`highSpeedOK`, `doContractAdvent`, `activatable`, `activateFx`, `burstLocked`), card colours are `k.colors || [k.symbol]` (not `k.color`).
8. `npm run -s loop`, then `residual_tags.py`, `release_order.py`, `unlock_report.py`, `rules_kb.py --list-cited`, `check_obligations.py`; full set in the background before the push.

**Facts learned:**
- Partner Contract Spirits ("CArule", BS60-CX01..06 and 31 more) need the card field `contract: true` (setup choice + Soul State) and `caSrc: true` on each "Contract Pre-Advent/Spirit" effect; Activate (Main Step) effects with `caSrc` work through `actList` too.
- "Once per game" = effect field `onceGame: true` (v636).
