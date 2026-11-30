# Aegis functions ranked by benefit for Aeterna (2026-11-30, second pass added the same day)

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
| 8 | Typed per-field IR (Target, Filter, Scaling ...) | Catches wrong-shape values, not wrong numbers; today the generated fx.d.ts types names only | High (348 actions, ad hoc shapes) | **Take for the 15 shared shapes only** (match, if, n/per) |
| 9 | Scenario fixtures with aliases and `scenario open <behavior>` | Aeterna has `sharedBoard()` and scenario URL; the alias DSL is nicer | Low gain | Optional |
| 10 | Catalog vs vocabulary gate test | Same as `fx_validate` and schema tests | None | **Already have** |
| 11 | Trigger vocabulary of 32 instead of 71 | Cleaner format | High, risks 3,248 complete cards | **Skip** |
| 12 | Engine snapshot graph, mutation clock, ledger registries, search-based bot | Stronger CPU on a server | Very high; browser single-thread; 663-line spec | **Skip** |
| 13 | Server features (accounts, ranked, tournaments, clusters, Discord and GitHub bug pipelines) | None while online and social are paused | Large | **Skip** |
| 14 | One exported helper per file, no barrels, aliases, TypeScript monorepo | Tidiness | Breaks the single global script and offline file | **Skip** |
| 15 | "No comments anywhere" and "do not create Markdown" rules | None | **Harmful:** `rules_kb.py --list-cited` reads rule citations from engine comments, and the doc index, notes and generated reports are Aeterna's memory | **Reject** |


## Second pass: more of Aegis read (same day)
Read in addition: ARCHITECTURE.md (cards and effects, state, trigger sequencing, recompute skipping), the engine notes index (112 notes) and
two notes (replay regression compatibility, mechanism inventory), the conformance file list (87 files), TESTING.md, the replay guide, package
scripts, the CI workflow, the effect runner (effect.ts (Aegis) outline and comments), errors.ts (Aegis), interpreter folder listings (matching, targeting,
replacements, subtriggers, cost, registration, snapshot), the gameEngine folder, the reject-reason mapping, the shared protocol (21 intents,
about 46 event kinds, a field-by-field intent validator), the bot folder (evaluate, levels, search, evolution, training, experiment), the
web app folder sizes, the dev labs, the animation notes, and 4,872 of 5,032 card tests by grep.
Still **not read**: the bodies of about 95% of the interpreter and engine files, the bot search and evolution code, the snapshot encoder,
the server rooms, i18n (378 files), tournaments, story and tutorial data, and the live site. Aegis is about 18,000 source files in 593 MB.

### Measured facts added
- 4,872 of 5,032 card tests drive the real engine harness; 2,017 also echo catalog fields (name, cost, text), which cannot fail for a wrong
  effect. So the card tests are mostly behavioral; my earlier remark about echo assertions applies to that echo part only.
- 111 card files do not call `registerIrCard` (helpers and test support); no file uses the legacy `registerCard`; the largest card module is
  324 lines. No text-to-IR compiler exists in the repo: every card is authored by hand or by agents under the verify skill.
- The live catalog has 0 `RawUnparsed` actions, 32 triggers, 293 kinds counting conditions and costs; 68 kinds occur once and 107 at most
  three times (the same long tail Aeterna has).
- An action the interpreter cannot run throws in development and only logs in production; `AEGIS_STRICT_EFFECTS` forces either mode, so a
  production replay can run as production did. Aeterna already stops on an unknown action name (`fxUnknown`).
- Rule citations live in comments as chapter and clause numbers (for example CR 15-6-3) and conformance tests are laid out by rules chapter
  (ch01 to ch18) and by keyword lifecycle. Aeterna tests are one flat folder.
- CI has two tiers: fast pull-request checks, and a weekly deep run (1,000 fuzz cases, rules-source freshness against the official PDF,
  conformance, full API tests). Aeterna has no check that the official rules source changed.
- Performance idea documented there: skip a continuous-effect recompute when its inputs did not change (about 40% of bot rollout CPU).
- Every server event is assigned to presentation families by one exhaustive catalog (animationCatalog.ts (Aegis)); a new event without an entry
  fails the type check. Dev labs exist for effect prompts (gallery), animations (inventory), pacing, mobile components and a live motion
  recorder that writes a JSON frame report. About 35 browser probe scripts produce motion evidence.
- Typed `RejectReason` codes map every refusal of an intent to a client-readable reason; Aeterna shows ad hoc strings.
- Engine notes are one per cross-set mechanism (112 notes, 9,230 lines), including lifecycle notes per keyword and a replay compatibility note
  that records how old replays were migrated when the engine changed.

## Additional ranked items from the second pass
| # | Aegis function | Benefit for Aeterna | Cost / risk | Verdict |
| --- | --- | --- | --- | --- |
| 16 | Weekly rules-source freshness check (is the official rules document still the version the KB was built from) | Catches a rule change before cards are written against stale rules | Low: a scheduled workflow plus one tool; needs network to the official site | **Take** |
| 17 | Tests grouped by rules chapter and by keyword (conformance layout) with a citation per test | Makes rule coverage visible per chapter; fits `rule-obligations.json` | Low-medium: move or tag existing tests, no behavior change | **Take** (tags first, folders later) |
| 18 | Two-tier verification (fast on push, deep weekly) | Aeterna already has CI plus the weekly Regression and nightly Lane K; deep fuzz size could be named and fixed | Very low | Already mostly have |
| 19 | One exhaustive catalog that assigns every engine event to a presentation policy, enforced by a test | A new engine event cannot be forgotten by the UI; fits the cue trace added in v0.244 | Low-medium: list the 12 board events and the log cues once | **Take** |
| 20 | Typed refusal reasons for every illegal action | Clear "why not" messages and testable refusals | Medium: touches summon, cast, attack and the intents | **Take for the 8 most common refusals** |
| 21 | Effect prompt gallery and animation inventory dev pages | Lets the owner see every prompt and cue without playing | Low-medium; dev only, not shipped | **Take later** |
| 22 | Live motion recorder (JSON frame report) | Evidence for animation changes | Medium; the cue trace covers the engine side | Optional |
| 23 | Skip unchanged continuous recompute | Speed in CPU search | Aeterna has no continuous ledger to skip; needs measurement first | Not now |
| 24 | Per-keyword lifecycle notes (blocker, rush, jamming ...) | One page per mechanic with rule sources and edge cases | Low; `docs/mechanics` has 17 notes, the new mechanics index shows the gap | **Take gradually**, written when a mechanic is touched |
| 25 | Replay migration records when the engine changes | Old recorded games keep working or are documented as migrated | Medium; Aeterna already guards with `cpuRev` and takeBack | Optional |
| 26 | Bot A/B experiment arms in live matches | Needs a server and players | High | **Skip** |
| 27 | Bot weight evolution (CMA) and replay-teacher training (about 20,000 lines of TS and Python) | Stronger CPU | Very high; heavy offline compute | **Skip** |
| 28 | i18n of 378 files, pack opening, story, tutorial data | Dropped by the owner | Large | **Skip** |

## Order of work if taken
1. #1 raw clause per effect (new cards first, old cards by tool), then audit by clause.
2. #5 minimizeSequence in `tools/fuzz.mjs` and `referee_fuzz.mjs` (small, same day).
3. #2 replay fingerprint and scaffold writer.
4. #4 generated clause tests for the most played complete cards; #17 tag tests by rules chapter; #19 event catalog.
5. #3 obligation extractor, #7 bot protocol, #8 shared shapes, #16 rules freshness check, #20 refusal reasons, #24 mechanic notes as touched.
Each step is its own commit, none changes the built game by itself, and none is released before the owner says so.
