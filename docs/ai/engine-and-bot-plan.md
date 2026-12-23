# Engine growth and CPU: plan, with the Aegis bot compared (2026-11-30)

Sources: read in the Aegis clone (read-only) `apps/api/src/bot/` (policy, evaluate, profiles, levels, search, evolution/README), docs/tcg-bot-training-comparison.md (in the Aegis clone); read in this repo `packages/engine/src/cpu/` (3 parts, about 400 lines), `docs/reports/cpu-smart-bench.md`, `docs/reports/cpu-audit-2026-11b.md`. **Nothing here was measured by running the Aegis bot**: it is TypeScript for another game on another engine and cannot be started against Aeterna. All "better" statements below are reasoning from the files, not benchmark results.

## 1. What each side has

| | Aeterna CPU (now) | Aegis bot |
| --- | --- | --- |
| Decision core | a weighted evaluation (`cpuEval`, `cpuPlayScore`, `cpuPlayChoice` in `09a-cpu-eval.js`; 11 weights per profile in `CPU_PROFILES`: life, oppLife, unit, bp, symbol, cost, spirit, nexus, coreUse, risk, guard; 3 profiles) plus a "smart" layer of 6 rules (guard, attack, block, keep, burst, redraw) | `BotPolicy` interface; evaluation policy that lists every legal action, scores it with shared weights per profile (balanced / aggressive / defensive), picks by temperature and top-K, forced and lethal picks first |
| Search | none | information-set MCTS in worker threads, fed by an engine snapshot (`snapshotGameEngine`), with a decision deadline and fallback to the heuristic when a search fails |
| Hidden information | none (the CPU does not model the opponent's hand or deck) | determinization from seen opponent cards and deck archetypes |
| Strength levels | Easy / profile names | levels as weakened weights and temperature, calibrated in level-calibration.json (Aegis clone) |
| Tuning | by hand, 200-match benches (about +-3.5% noise) | GEPA heuristic evolution against a frozen 128-simulation MCTS reference, paired seeds, held-out final blocks, fingerprints on engine and campaign |
| Deck knowledge | none | pilot programs per deck on top of the generic policy |
| Proof it works | smart vs legacy: 54% Standard, 58.5% Eternal (200 matches each); the 60% target was not reached | the repo documents the method and gates; I did not see a published win rate against humans, so I make no claim about its strength |

The key difference is the **state clone**. Aegis can copy the match state and play candidate lines on the copy. Aeterna cannot yet: state `G` holds closures and async effect handlers (`docs/reports/cpu-audit-2026-11b.md`). That single gap blocks lookahead, which is where most of the strength difference would come from.

## 2. Which is better for Aeterna

- **The Aegis bot itself cannot be used.** Different game, different rules engine, different language. No code can be reused; only its design can.
- **Our current CPU is the right fallback and stays**, as the baseline every new version must beat and as the cheap path on phones.
- **Adopt the Aegis design in steps**, because the parts are independent and each has its own measurable gate. The expected order of value (an inference, not a measurement): (1) a clone that lets us look ahead, (2) a fuller scored candidate list (we already score plays; attacks, blocks and decisions are still rule-driven, to be confirmed in P3), (3) tuning by self-play, (4) opponent modelling, (5) deck pilots.

## 3. Plan

Every step is released only when its gate passes; a gate that fails is reported and the step is dropped or redone (project rule: a task that fails twice is blocked).

| Step | Work | Gate |
| --- | --- | --- |
| P0 | Benchmark you can trust: paired seats, fixed seeds, both formats, 1,000+ matches on GitHub Actions, a confidence interval in the report, errors and timeouts counted | the same build run twice gives results within the stated interval |
| P1 | `CpuPolicy` interface in the engine (breeding, main, block, burst, decision answers) and move the 3 profiles behind it; no behaviour change | P0 bench equal to before, replays unchanged |
| P2 | State clone. Option A: clone by replaying seed plus recorded inputs (the replay path exists: `runReplay`, `replayOf`); measure cost per clone on the phone profile. Option B: make the match state plain data so it can be copied (larger, but also helps online play, reconnect and saves) | clone test: after cloning, the same actions give the same state hash on 500 random positions; clone cost reported in ms |
| P3 | Extend the scoring that already exists (`cpuPlayScore` with the 11 profile weights): score every legal Main Step action the same way, add temperature and top-K selection, lethal first; the old rules stay as the fallback. First read what `cpuPlayChoice` already enumerates, so nothing is rebuilt | beats the current smart CPU in P0 bench with the interval clear of 50% |
| P4 | Shallow time-bounded lookahead over summon, cast and attack orders on clones (about 300 ms on a phone), best-so-far fallback | beats P3 in the bench; no more than the time budget; errors 0 |
| P5 | Tuning by self-play in Actions: evolve the weights of P3 against a frozen reference, separate held-out decks and seeds | held-out win rate improves; results versioned with the engine fingerprint (`ENGINE_FP`) |
| P6 | Hidden information: model the opponent hand from seen cards and deck lists before searching | beats P4 in the bench on decks it did not train on |
| P7 | Levels for players (Easy to Hard) by weakening weights and temperature, calibrated against P0 | each level's win rate against the next is inside a declared band |
| P8 | Deck pilots for the official starter decks | only kept where held-out results improve |

Engine growth that these steps need or help (separate from CPU strength):
1. **Plain-data match state** (P2 option B): the one change that unlocks clone, saves, reconnect and server-side matches together. Do it behind the existing replay tests so behaviour is provably unchanged.
2. **Keep the safety nets growing with each step**: typed effect shapes, rule coverage and cardstore are in; add a CPU "never throws, never loops" fuzz run (the fuzz job exists) to every new policy.
3. **Card completeness stays Lane K's job**; this plan does not change it. A CPU that searches also finds false-complete cards faster, so log any illegal-looking result as a card issue.
4. **PvP hosting** (paused) will want the plain-data state for rooms; the order stays P0, P1, P2.

## 3b. Card-effect input: faster and still correct (proposal, 2026-11-30)
Facts from the repo today: about 12,270 of 15,548 cards are partial; 11,565 of them carry no effect data at all (only printed text); the largest blockers by card count are Ultimate 3,455, Brave 2,152, Grandwalker 1,328, Unaffected 1,056, Removed Zone 899 (`docs/reports/residual-blockers.md`); the clause compiler v2 added +10 cards on its prototype because the blockers are paragraph heads (Burst, step timing, Mirage, Contract, Accel), not verbs (`docs/ai/compiler-v2-plan.md`); the manual way gives about +100 complete cards per release. None of the gains below is measured yet.

| Step | Work | Gate |
| --- | --- | --- |
| I0 | Measure the baseline: complete cards per session and per blocker kind, time per card | numbers written down before anything else |
| I1 | Heads first: build one mechanic in the engine, then compile every card with that head at once; rank mechanics by cards unlocked | unlock count measured before building, and again after |
| I2 | Template reuse: copy an effect from a complete card whose printed sentence is the same apart from numbers, colours and names (`k_sweep twins` handles only identical text) | no wrong copy in a re-read sample |
| I3 | A short authoring form: one line per clause, compiled to JSON and checked by `fx_validate` | time per card lower than the I0 baseline |
| I4 | Round trip: word the effect JSON back into text and compare with the printed text; a difference marks a false-complete card | the existing clause-audit baseline does not grow; found cases are fixed or set partial |
| I5 | Tests generated from the printed clause for newly completed cards (A4 of the older plan) | tests come from the text, not from recorded behaviour |
Rule kept: a card marked complete that does not do what its text says is worse than a partial one, so I4 and I5 run before I1 to I3 are sped up. Start with I0 (measure only).

## 3c. Card input, measured, and the way forward (2026-12-23, v0.254.0)

Measured this day (method: read the data through the headless engine and run `compile_v2.run` on the cards):

- Library: 3,280 complete, 12,248 partial; only 589 partial cards have any compiled effect. In the release-date scope (s0528all): 3,549 open.
- Whole-sentence copying is not enough: 25,067 distinct sentence shapes on partial cards, 21,135 of them occur once; the 5,000 most frequent would complete 2,231 of 12,248.
- The existing compiler fully compiles **15 of the 3,549** open cards. First reasons: unread wiki templates (`{{Contract}}` 410, `{{Mirage}}` 196, `{{Mani}}` 118, `{{mirage}}` 90, `{{Accel}}` 81), Magic without a Main/Flash split 193, `(Once per Turn: Same Name)` / `(Can't Stack)` heads 190. It was written for the staged export, not for the text now in `data/cards`. Only the first blocker per card was counted, so engine gaps hidden behind an unread template are not measured.
- Accuracy today: of 733 complete cards with effects (no compiled note), the compiler also compiles 185, and only 19 are identical as JSON. Some differences are only form (`step: ATTACK` vs `attackStep`), some outputs have no `effects` entry where the shipped card has one (`ALSO_TREATED`; whether the compiler puts it elsewhere is not checked). Its output must not auto-complete a card.

Steps, each with a gate (no cards-per-day figure before C3 has produced one):

| Step | Work | Gate |
|---|---|---|
| C0 | One batch command: apply -> `fx_validate` -> wording check -> `clause_audit` -> `release_order.py` -> `dev_inventory --write` -> build -> `--check` -> lint -> `build.test.mjs`; tests find `python` on Windows | one command, green locally = green in CI for a card batch |
| C1 | Input normaliser: read the current library text (templates, heads, Magic split) | fully compiled count on the 3,549 measured again |
| C2 | Accuracy harness: compare with complete hand cards after normalising equal forms; render JSON back to words and compare turn, level, optional, once-per-turn, up-to / exact, own / opposing, cost, duration | every mismatch explained; a rule with an unexplained one never auto-completes |
| C3 | Timed pilot on 30 random in-scope cards, two ways: compiler + full read, and model-drafted JSON + `fx_validate` + independent full read | minutes per correct card and wrong cards written down; adopt only a way with 0 wrong cards that is faster than hand work |
| C4 | Resume Lane K with the adopted way, 30-50 cards per PR, release at +100; hand tests only for new mechanics | +100 complete per release |

**Pilot result (2026-12-23, 30 random open s0528all cards, two Haiku drafters, one packet each):** 2 drafted, 28 skipped.
- One of the 2 drafts was wrong and passed the first review (BSC48-004: `"Lord" & "Emperor Beast"` read as "or"); the parser also dropped its `typeAny` filter. Review must compare the printed text with the parsed effects, never with the draft. The dropped-key class is now a test (`tests/unit/match_keys.test.mjs`); it also found BS53-015 and BS60-048.
- The 28 skips do not measure missing mechanics: the drafters were not allowed to set card-level head fields (13 skips) and many others say "not verified". Nothing from the skips was written to the ledger.
- Next: parse the heads (`contractAdvent` first, then `burst`, `manifest`, `summonIf`) with code, gated on an exact match with the field on every complete card that has it; then rerun the same 28 cards with those heads in the packet, about 5 cards per agent, skips limited to "mechanic: <what>, nearest action checked" or "unsure".

**After v0.255.0 (2026-12-23):** 10 of the 28 skipped cards were rerun (hand-picked, parsed heads, `fields` allowed): 2 usable drafts, one needed a fix (`notName` as a string). Haiku drafting is not the main route.
- Clause-fragment reuse on the Lane K scope (markers and `C<n>` masked): 3,540 open, 96 made only of fragments already on complete cards; the best 400 new fragments complete 461. No shortcut to all cards.
- First reading of the 30 pilot cards from their text (not checked against the engine): about 12 existing JSON is enough (4 done), 9 a parameter missing on an existing action (count per counter, "up to", grant to allies), 9 a new mechanic. No class dominates.
- Method: per-card worksheet (closest complete card per clause) for the first class, measured in minutes and errors against batches 1-2; then one shared amount / "up to" resolver for the second. Also open: a scenario test helper; one search for existing open-source effect data (licence first).

**Worksheet trial (2026-12-23):** 26 cards written by hand from `tools/card_worksheet.py`, each with a check in `tests/unit/worksheet_b1.test.mjs` (a few are data checks only). The first 19 took about 40 s each; these were the easiest cards, so do not project that pace. Errors found: three of my own test setups, no card error seen; "Spirit" effects reaching Ultimates is an older engine gap (`docs/ai/roadmap-open.md`). Method adopted for the easy pool; next: shared `upTo` / per-counter resolver.

## 4. Risks stated plainly
- A clone by replay may be too slow on a phone; P2 measures it before anything is built on it.
- Search on a phone competes with the UI; the time budget and a "no search on Easy" rule are part of P4.
- Win-rate gains below the noise of the bench are not gains; P0 must come first.
- Strength against real people was never measured for either bot; only CPU-vs-CPU numbers exist.
