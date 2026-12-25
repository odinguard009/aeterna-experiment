# Card audit and card input Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Measure how many cards marked complete are really correct, fix what is wrong, then go on with the cards released on or after 2022-05-28.

**Architecture:** A seeded random sample of 100 complete cards is read against the official text and run in the real engine. The number of wrong cards decides whether input starts, a second sample runs, or everything is reviewed. Input then uses the tools that exist (`card_worksheet.py`, `k_sweep.py apply`, `card_batch.sh`) with one added gate: a second read that has not seen the draft.

**Tech Stack:** Node 20+ (`node:test`, `packages/engine/headless.mjs`), Python 3, the repo's own tools. Nothing new is installed or built.

**Spec:** this file; there is no separate design document. Why: 12,170 cards are partial and 87% of the unknown sentence patterns appear on one card only, so no compiler reaches them. The order of work is the owner's order S-0528 (`docs/ai/lane-k-rules.md`), confirmed again on 2026-12-25; an earlier draft of this plan went deck by deck through older products (SD57, SD29, SD33) and was wrong.

## Global Constraints

- A card marked complete that does not do what its text says is worse than a partial one (`CLAUDE.md`).
- Text order: official Japanese text (`textJp`, `qa` in `data/sources/official-fields.json`) first, then the English text in the card data. 2,507 of the 3,060 complete cards with text have `textJp`.
- Counts of 2026-12-25: 15,661 playable, 3,470 complete, 3,018 complete cards with effect data (the sample population).
- A new mechanic gets one positive and one negative test; a fixed card gets a test that fails without the fix. At most 25 tests per file.
- Input scope: only cards first printed on or after 2022-05-28 (BS60 and later): 1,308 of 4,765 complete, 3,456 open. Easiest first across all waves; release at +100 complete cards.
- Card data changes only through `python3 tools/k_sweep.py apply PATCH.json`; generated files only through `bash tools/card_batch.sh ID...`.
- At most one agent at a time, Opus or Haiku.
- Out of scope: card pictures, the online server, Deck Builder look, CPU strength. All shelved or frozen by the owner.
- Work on `wip/card-audit-20261225`; one pull request per task from Task 2 on; never force-push.

## Definitions

- **Wrong card:** at least one printed clause gives a different game result than the official text, or never runs. Counted once per card. Wording, spelling and picture mistakes are written down but not counted.
- **Unclear card:** the text allows two readings and no `qa` line or rule chunk settles it. Not counted as right or wrong; listed with the question.
- **Checked:** every clause was run in the engine. A clause only read in the data is listed as "read, not run".

## Review Focus

- A clause limited to a level or a step: it must also do nothing at the wrong level or in the wrong step.
- "Opposing", "your" and "all": the board must hold a Spirit on both sides, so that hitting the wrong side shows.
- "Spirit" against "Ultimate", and colour or family limits: the board must hold one card that must not be hit.
- "You can": the player may refuse and nothing changes.
- "Up to N", or no legal target: the match goes on without a stuck question.

---

### Task 1: Green baseline

**Files:**
- Modify: `tests/suites/pack_decks_settings_tests.py:121`

**Interfaces:**
- Produces: a Regression run without known failures, so a later failure means something.

Since v0.275.0 the Settings reset turns sound on; the old check still expects it off and fails on PC and phone.

- [ ] **Step 1:** In the `Settings: reset` check, replace `ev(pg, 'BS.SETTINGS.sound')!=True` with `ev(pg, 'BS.SETTINGS.sound')==True`.
- [ ] **Step 2:** Push the branch and start the Regression workflow on it: `gh workflow run regression.yml --ref wip/card-audit-20261225`. Expected: `part (3)` passes; before the change it reported `FAIL [58] PC Settings: reset` and `FAIL [69] phone Settings: reset`.
- [ ] **Step 3:** Commit: `test: Settings reset turns sound on since v0.275.0`.

### Task 2: Audit 100 random complete cards

**Files:**
- Create: `data/kb/card-sample.json` (`{"seed": 20261225, "ids": [100 ids]}`)
- Create: `docs/reports/card-sample-2026-12.md`
- Create: `tests/unit/card_sample_1.test.mjs` to `card_sample_4.test.mjs` (25 cards each)

**Interfaces:**
- Consumes: the `run(code)` helper and the `vanilla` / `put` pattern at the top of `tests/unit/worksheet_b1.test.mjs`.
- Produces: the report table `ID | clauses | run | verdict (right / wrong / unclear) | what differs`, and the count of wrong cards that Task 3 reads.

- [ ] **Step 1: Draw the sample.** The seed is fixed before any card is looked at; a drawn card is never swapped for an easier one.

```bash
PYTHONUTF8=1 python3 - <<'PY'
import json, random
cards = json.load(open('build/all-cards.json', encoding='utf-8'))
pool = sorted(c['id'] for c in cards if c.get('fxComplete') and not c.get('residual') and (c.get('effects') or c.get('magic') or c.get('burst')))
json.dump({'seed': 20261225, 'ids': random.Random(20261225).sample(pool, 100)}, open('data/kb/card-sample.json', 'w'), indent=1)
print(len(pool))
PY
```
Expected: `3018`.

- [ ] **Step 2: Write what each card should do, before opening its effect data.** For cards 1-25: per printed clause one line with trigger, level, step, who is hit, how many, and what must not happen. Source: `textJp` and `qa`, else the English text. Save it in the report.
- [ ] **Step 3: Turn those lines into tests** in `card_sample_1.test.mjs`, one test per card, named `<ID> <what it does>`. Each has the case where the effect happens and, where the text has a limit, the case where it must not (see Review Focus). A failing test stays as it is; the expected value is never changed to match the engine.
- [ ] **Step 4: Run** `node --test tests/unit/card_sample_1.test.mjs`. For each failure decide with `python3 tools/card_verify.py <ID>`: test set up wrongly, card wrong, or unclear. Only a wrong setup may change the test, with the reason in the report.
- [ ] **Step 5: Second read.** One Opus agent gets the ID, the official text and the test of every "wrong" card and of 5 "right" cards per batch, without the verdict. Where the two disagree, read the rule chunk that `card_verify.py` names; still open = unclear.
- [ ] **Step 6: Write down the time** the 25 cards took. It is the first real figure for how long the rest takes.
- [ ] **Step 7: Commit** (`audit: random sample cards 1-25`), failing tests marked `{ todo: 'wrong card, Task 3' }`. Then repeat Steps 2-7 for cards 26-50, 51-75 and 76-100.
- [ ] **Step 8: Result line at the top of the report:** right / wrong / unclear, clauses read but not run, and the honest limit: 0 wrong of 100 means about 3% or less are wrong, 2 of 100 still allows about 7%.

### Task 3: Fix, then decide

**Files:**
- Modify: card data through `k_sweep.py apply`, or `packages/engine/src/*` when the engine is at fault
- Modify: `docs/reports/card-sample-2026-12.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: the wrong cards of Task 2 and their `todo` tests.
- Produces: the decision that opens or blocks Task 4.

- [ ] **Step 1:** For each wrong card, name the pattern (for example "level limit missing") and search every complete card for it. List the hits in the report.
- [ ] **Step 2:** Fix each wrong card and each confirmed hit; remove its `todo`. A card that cannot be fixed now goes back to partial: `fxComplete: false` plus a `residual` with the open clause.
- [ ] **Step 3:** `bash tools/card_batch.sh <fixed IDs> -- tests/unit/card_sample_*.test.mjs`. Expected: `card batch: ok`.
- [ ] **Step 4: Decide by the number of wrong cards in the sample:**

| Wrong of 100 | Next |
|---|---|
| 0-2 | Task 4 |
| 3-10 | Task 2 again with seed 20261226 and new cards; Task 4 only when that sample has 0-2 |
| more than 10 | no new cards; review every complete card deck by deck, the ready-made decks in `data/decks/` first |

- [ ] **Step 5:** Pull request, green CI, release by `docs/ai/release.md`. The CHANGELOG names the sample result, also when it is bad.

### Task 4: Input in batches of 10-20 cards, scope S-0528

**Files:**
- Modify: card data through `k_sweep.py apply`; `packages/engine/src/*` only for a missing field or action
- Create: `tests/unit/k_cards_<next number>.test.mjs` (at most 25 tests)

**Interfaces:**
- Consumes: the "go" of Task 3.
- Produces: batches of complete cards that Task 5 releases.

- [ ] **Step 1: Pick.** `python3 tools/k_sweep.py twins`, then `python3 tools/k_sweep.py list --n 40` (default scope `s0528all`). Take 10-20 cards that share an effect or a missing field, the shortest texts first. `python3 tools/k_sweep.py demand` decides which mechanic to build once 5 or more scope cards ask for it.
- [ ] **Step 2: Expected lines and failing tests** from the official text, as in Task 2 Steps 2-3, before any draft.
- [ ] **Step 3: Draft and apply.** `python3 tools/card_worksheet.py --draft ID...`, finish the patch, `python3 tools/k_sweep.py apply PATCH.json`. Reuse an existing action first, then add a field, a new action last.
- [ ] **Step 4: Second read.** One Opus agent gets the official text and the parsed effects, not the draft or its reasons, and says per clause: same or different. Any "different" goes back to Step 3.
- [ ] **Step 5:** `bash tools/card_batch.sh ID... -- tests/unit/k_cards_<number>.test.mjs`. Expected: `card batch: ok`.
- [ ] **Step 6:** Commit and push the batch; note the minutes it took. Repeat from Step 1.

### Task 5: Release at +100

**Files:** `CHANGELOG.md`, `README.md`, version line, as `docs/ai/release.md` says.

**Interfaces:**
- Consumes: 100 new complete cards of Task 4 since the last release.

- [ ] **Step 1:** Draw 25 of the 100 at random and repeat Task 2 Steps 2-5 on them. One wrong card: read all 100 again before the release.
- [ ] **Step 2:** Pull request, green CI, release. The CHANGELOG names the products and the sample result.
- [ ] **Step 3:** Go on with Task 4. A card or deck the owner names goes in front of the list.

## Stop rules

- A card that fails twice is dropped and recorded as blocked with its reason.
- A mechanic needed by one card only and larger than one new field is written down (`skip` with the reason), not built.
