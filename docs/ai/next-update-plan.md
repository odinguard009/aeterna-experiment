# Aeterna next update plan (2026-11-30)

Status: planned, nothing here is built yet. No release until the owner says so; each step is its own commit and is pushed.
Basis: `aegis-adoption-ranking.md` (what was taken from Aegis and why) and `aegis-structure-compare.md` (S1-S6 status).

## Rules for the whole batch
- Only the parts of Aegis that help Aeterna (single offline file, 15,548 cards, 12,000 partial cards). No TypeScript rewrite, no server features, no "no comments" rule.
- Deck Builder look stays as v0.240. Game behavior stays the same unless a step says a card changes.
- Every step: a test with a positive and a negative case, `npm run -s loop` green, CI green, CHANGELOG under `## Unreleased`.

## Phase A: make "complete" trustworthy (highest value)
| Step | What | Done when |
| --- | --- | --- |
| A1 | Keep the printed clause (`raw`) on each effect; the Lane K tools write it for new cards, a one-time tool fills it for cards that already have effects | every complete card's effect has a `raw` clause, or is listed as missing |
| A2 | Clause audit: compare each printed clause with its effect (trigger word, levels, numbers, Burst, costs); replaces the number heuristic; baseline file only shrinks | audit flags only real gaps; the 24 current flags are each fixed or explained |
| A3 | Hand-check the unsure cards: BS08-069, BS75-CP01, BS76-005, BS76-008, SD19-001 | each is complete, or set partial with a residual |
| A4 | Generated clause tests for the most played complete cards (deck lists of the CPU decks first) | tests written from the clause text, not recorded from current behavior |

## Phase B: faster, clearer debugging
| Step | What | Done when |
| --- | --- | --- |
| B1 | `minimizeSequence` (shrink a failing action list) in the fuzzers | a seeded failure shrinks to a short replay in a test |
| B2 | Engine code fingerprint in every replay record; a replay from another build says it diverged | test: changed fingerprint is reported, same fingerprint replays clean |
| B3 | `replay scaffold`: turn a replay into a trimmed regression test | one bug replay becomes a failing test, then a passing one |
| B4 | Tag tests by rules chapter and by keyword; a report lists coverage per chapter | report generated, no test moved yet |

## Phase C: rules and presentation safety nets
| Step | What | Done when |
| --- | --- | --- |
| C1 | Weekly check that the official rules source did not change (workflow plus tool) | the workflow runs and reports "unchanged" or names the new version |
| C2 | One catalog assigning every engine event and log cue to a presentation policy, with a test | adding an event without an entry fails a test |
| C3 | Typed refusal reasons for the 8 most common illegal actions, shown in the UI | each refusal has a code, a message and a test |
| C4 | Extend `rule-obligations.json` from the rules chunks with proven/gap status | counts printed honestly, as Aegis does |

## Phase D: structure follow-ups (only when no Lane K session is running)
| Step | What | Done when |
| --- | --- | --- |
| D1 | the planned cardstore tool as the single way to read and write Saga files | the 31 tools use it, `build/all-cards.json` byte-identical |
| D2 | Split printed data from effect data at the source (S1 source split) | hash of `build/all-cards.json` unchanged, loop green |
| D3 | Typed vocabulary for the 15 shared shapes (match filter, `if`, n/per) in the generated type file | the probe rejects a wrong-shape value |

## Phase E: dev pages (later)
Effect prompt gallery, animation inventory, mechanic notes written as mechanics are touched.

## Order and size
A1 -> A2 -> A3 -> B1 -> B2 -> A4 -> B3 -> B4 -> C1 -> C2 -> C3 -> C4 -> D -> E.
Sizes: A1 M, A2 M, A3 S, A4 L, B1 S, B2 S, B3 M, B4 S, C1 S, C2 M, C3 M, C4 M, D1 M, D2 L, D3 M.

## Not planned
Server features, i18n, pack opening, story battles, bot weight evolution, search-based bot with engine snapshots, TypeScript monorepo, the one-helper-per-file rule, the "no comments" rule.

## What I cannot promise
- Phase A shows gaps; it does not fix the 12,000 partial cards.
- A clause audit finds text-to-effect mismatches it can parse; a wrong effect that matches its own clause text will not be caught.
- Nothing is verified on a real phone or gamepad from this environment.
