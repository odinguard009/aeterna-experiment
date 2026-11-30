# Aegis functions ranked by benefit for Aeterna (2026-11-30)

Owner request: study the newest Aegis codebase in detail, compare it with the newest Aeterna, rank what would help Aeterna most
down to what would hurt, and take only the good parts. Companion of `aegis-structure-compare.md` (layout) and
`aegis-missing-functions.md` (player functions).

## What was read (commands of this session)
Aegis clone (vinicius3333/aegis-digimon-tcg, `develop` at 2c42498d, one commit in the local history): AGENTS.md, the internal AI guides
(cards and rules, testing, replays, bot levels, engine search snapshots), the verify-card skill, the KB tools README and rule-obligation
notes, the conformance README, the IR type files (actions, triggers), a sample card module and its test, the interpreter dispatch and its
guard tests, the catalog action gate test, the head of runAction (1,821 lines), testkit (state invariants, minimizeSequence), the snapshot
folder list, the bot folder list and difficulty table, the scenario tool, printedClauses, and counts from effects.json and cards.json.
**Not read:** the bodies of most of the 52 interpreter action files, the 315 effect-folder files, the snapshot encoder/decoder, bot search,
the web app (3,097 files), the server rooms, and the live site. Statements about runtime quality or bot strength are not verified.

## Facts that shape the ranking
- Aegis: 4,675 cards, 4,676 effect records, all `coverage: "full"`, no residual; 294 action kinds, 32 triggers; 4,790 card modules (362k
  lines) and 5,032 card tests (1.18M lines, 3.2x the code); `raw` printed-text fragments kept in the IR (7,343 of them).
- Aeterna: 15,548 cards, 3,248 complete (21%), 348 actions, 71 triggers; no `raw` text in effect data; 416 unit tests, 118 scenarios.
- Aegis rule obligations: 8,325 records, 67 proven, 7,770 gaps, said openly. Aeterna: 99 hand-written obligations.
- Aegis breaks its own rules in places: runAction.ts has 1,821 lines and mixes relative and alias imports; the sample card test
  re-asserts the module's own data (it cannot fail for a wrong effect) next to real behavior tests.

## Ranking (best first)
| # | Aegis function | Benefit for Aeterna | Cost / risk | Verdict |
| --- | --- | --- | --- | --- |
| 1 | Keep the printed clause (`raw`) on each effect and map clause to effect (printedClauses) | Turns the text audit from a number heuristic into a clause-by-clause check; the UI can show the card's own words in prompts and logs; a partial card can name the missing clause | Medium: `compile_effects.py` and promote tools must write `raw`; data grows; no engine change | **Take first** |
| 2 | Replay-to-regression pipeline (extract, inputs, run with divergence check, scaffold a trimmed test) plus an engine code fingerprint in the record | Every owner bug report with a replay becomes a failing test; a replay from an older build says it diverged instead of silently differing | Low-medium: replays, takeBack and scenario URL exist; add fingerprint and a scaffold writer | **Take** |
| 3 | Rule-obligation inventory extracted from the rules text with proven / gap status and named test per proof | Honest rule-coverage number; shows which rules have no test | Medium: needs a clause parser over the rules chunks; the proof reviews stay manual | **Take, small** (extend the 99 obligations, do not rebuild) |
| 4 | Per-card behavior tests (not the catalog-echo part) | Strongest guard against false-complete cards | High if hand-written (Aegis: 230 test lines per card); medium if generated from clauses (needs #1) | **Take the generated form only** |
| 5 | minimizeSequence (delta-debugging a failing action list) and state invariants | A fuzz failure shrinks to a short replay; Aeterna already has `checkInvariants` | Very low (28 lines) | **Take** |
| 6 | Battle fuzzer over a deck matrix with seeds and a presentation oracle (events that would confuse the UI) | Finds UI-visible event bugs, not only rule bugs | Medium | **Take later** |
| 7 | Bot evaluation protocol: holdout deck pool, calibration rounds, fixed seeds | Makes CPU changes measurable (Aeterna has a ladder workflow and benches) | Low-medium | **Take the protocol** |
| 8 | Typed per-field IR (Target, Filter, Scaling ...) | Catches wrong-shape values, not wrong numbers; today `fx.d.ts` types names only | High (348 actions, ad hoc shapes) | **Take for the 15 shared shapes only** (match, if, n/per) |
| 9 | Scenario fixtures with aliases and `scenario open <behavior>` | Aeterna has `sharedBoard()` and scenario URL; the alias DSL is nicer | Low gain | Optional |
| 10 | Catalog vs vocabulary gate test | Same as `fx_validate` and schema tests | None | **Already have** |
| 11 | Trigger vocabulary of 32 instead of 71 | Cleaner format | High, risks 3,248 complete cards | **Skip** |
| 12 | Engine snapshot graph, mutation clock, ledger registries, search-based bot | Stronger CPU on a server | Very high; browser single-thread; 663-line spec | **Skip** |
| 13 | Server features (accounts, ranked, tournaments, clusters, Discord and GitHub bug pipelines) | None while online and social are paused | Large | **Skip** |
| 14 | One exported helper per file, no barrels, aliases, TypeScript monorepo | Tidiness | Breaks the single global script and offline file | **Skip** |
| 15 | "No comments anywhere" and "do not create Markdown" rules | None | **Harmful:** `rules_kb.py --list-cited` reads rule citations from engine comments, and the doc index, notes and generated reports are Aeterna's memory | **Reject** |

## Order of work if taken
1. #1 raw clause per effect (new cards first, old cards by tool), then audit by clause.
2. #5 minimizeSequence in `tools/fuzz.mjs` and `referee_fuzz.mjs` (small, same day).
3. #2 replay fingerprint and scaffold writer.
4. #4 generated clause tests for the most played complete cards.
5. #3 obligation extractor, #7 bot protocol, #8 shared shapes.
Each step is its own commit, none changes the built game by itself, and none is released before the owner says so.
