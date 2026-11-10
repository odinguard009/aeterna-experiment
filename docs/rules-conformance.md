# Rules conformance matrix (Stage 4, 2026-11-08)

Condensed view of the engine against the official rules. The long history log stays in `docs/rules-coverage.md`; the chunked manual
text and fingerprints are in `docs/rules/` (`kb.json`, `standard-jp-1.1.md`).

## Sources (read 2026-11-08)
| Source | Version / date | URL | Kind |
|---|---|---|---|
| Rules hub (lists current manual versions) | Standard Ver.1.1, Eternal Ver.17.1 | https://www.battlespirits.com/rule/ | official |
| Standard Rule Manual (web, Japanese) | Ver.1.1 (2026-10-02) | https://www.battlespirits.com/rule/official-rule-manual-standard/ | official |
| Eternal Rule Manual (web, Japanese) | Ver.17.1 (2026-05-29) | https://www.battlespirits.com/rule/official-rule-manual-eternal/ | official, not chunked in `kb.json` |
| Eternal Rule Manual (English PDF) | VER.17.0 (2026-03-27) | https://asia-en.battlespirits.com/pdf/official-rule-manual_eternal.pdf | official, one revision behind the Japanese 17.1 |
| Standard Comprehensive Rules (PDF) | Ver.1.0 (2026-04-01) | https://www.battlespirits.com/pdf/comprehensive-rules-standard.pdf | official |
| Banned / limited list | revision applied from 2026-11-21 (announced 2026-10-30) | https://www.battlespirits.com/rule/limited.php , news https://www.battlespirits.com/news/2026/limited-261121.php | official |
| Card wiki (flavor, art, rulings background) | live | https://battle-spirits.fandom.com | **secondary**, never used for rules text |

Not used: the Battle Spirits **Saga** banned page (battlespirits-saga.com) is a different game.
The 17.1 / 1.1 *change notes* list only titles on the site, so rows that depend on them stay "not verified".

## Format and ban list (changed this stage)
| Rule | Source | Engine | Status | Test |
|---|---|---|---|---|
| Deck 40+ cards | manuals | `validateDeck` | ✅ | `std_decks97` S97-*, `deckbuilder_*` |
| Max 3 copies by name | manuals | `validateDeck` (by name, not number) | ✅ | S97 |
| One Contract type, no tokens | manuals | `validateDeck` | ✅ | S97 |
| Banned (0 copies) | limited.php | `BANNED` (75 numbers + EX017 alias of P043), clear error "banned." | ✅ | S97-6 |
| Limited<1> (1 copy) | limited.php | `LIMITED1` (81 numbers), error "limited to 1 copy." | ✅ | S97-6 |
| 2026-11-21 additions (10 numbers, loop with BS77-CX01) | news 2026-11-06 | `BAN_UPCOMING`, switches on by local date | ✅ | S97-8 |
| Limited<2>, banned pairs | limited.php: none listed | not needed | ✅ (empty) | - |
| Limited<20> (P16-26) | limited.php | recorded in `BAN_LIST_INFO.limit20`; not a library card | 🟡 not enforced | - |
| Standard format: block A only, no ban list | rules hub / limited.php (no Standard list) | `STANDARD_BLOCKS`, `BAN_LISTS.standard` empty | ✅ | S97-6 |
| Ban list excludes GX-number and non-paper cards | limited.php | not modelled | belum | - |

Data file with the full parsed list: `data/index/ban-list-official.json` (source URLs inside). Library check: all banned and all Limited<1> numbers exist as library cards except `LM19-02` (Limited<1>, not in the library).

## Core game rules (summary of `rules-coverage.md`, 76 rows ✅ / 24 🟡 / 8 ❌ in that log)
| Area | Status | Note |
|---|---|---|
| Setup, turn steps, cost/reduction, levels, attack/block, symbols, deck-out, life to Reserve | ✅ | many unit tests |
| Rule priority (cannot > must > may) | ✅ | v0.58.0 tests |
| Standby state, flash windows, Burst | ✅ / 🟡 | partial: ordering across two players |
| Soul Core, Soul Magic, Heavy Exhaust, Removed zone, Void | ✅ / 🟡 | Removed-zone returns and locks partial |
| Rebirth, Grandwalker / Grandstone Nexus, Flag Nexus | ✅ | engine + tests exist (`rebirth_flip`, `k_rebirth_1`, `grandwalker_cores`, flag tests); the log rows that still say ❌ are stale |
| Standard Second Main Step | ✅ | `STEPS_STANDARD` |
| Succession (継召) | belum | no dedicated engine path or test found |
| Standard-card text read in Eternal ("this Spirit's" omitted) | belum | |
| Standard Rule Card / Play Sheet layout | belum | cosmetic |
| Constant effects vs "cannot be prevented" (17.0) | belum | |

Statuses above are taken from the repo's own tests and logs; this stage did not re-run a rule-by-rule audit against the 17.1 / 1.1 change notes (unreadable, see above).

## Gaps closed in Stage 4
- Ban data was one revision behind the official page: 10 upcoming bans added with an effective date, `BAN_LIST_INFO` refreshed (`checked: 2026-11-08`, `next: 2026-11-21`), help text updated.
- Deck builder / pre-match validation already return per-card messages for banned, limited and format-illegal cards; no change needed.

## Audit 2026-11-09 (owner order: gameplay against the current manuals, both formats)
Sources read this day: Eternal Rule Manual VER.17.0 (English PDF, pages cited) and Standard Comprehensive Rules Ver.1.0 (Japanese PDF, rule numbers cited). Each row was checked in the engine source and pinned by a headless test in `tests/unit/rules_audit_1109.test.mjs` (RA-*), unless the Test column names an older test.
| Rule | Eternal | Standard | Engine | Status | Test |
|---|---|---|---|---|---|
| Life 5, Reserve 3 + Soul Core, hand 4, one optional redraw (first player first) | p.8 | 6-2-1-3/5/7 | `newPlayer`, `15-match.js` | ✅ | RA-01, SR11-01/02 |
| Steps; Standard has the Second Main Step | p.11 | 7-1-1 | `STEPS`, `STEPS_STANDARD` | ✅ | RA-02 |
| First turn: no Core Step, no Attack Step (Standard: no Second Main Step either); the Draw Step happens | p.12, p.17 | 7-3-3, 7-7-2, 7-8-2 | `beginTurn`, `intentAttack`, `cpuTurn` | ✅ | RA-03 |
| Core Step +1 core; Refresh: refresh all cards, all Trash cores back to the Reserve | p.12 | 7-3-2, 7-5-2 | `beginTurn` | ✅ | RA-04 |
| Costs from Reserve and Field cores (Soul Core too), paid cores to the Trash, reduction per symbol | p.10, 13, 14 | 11-1-1-4/5 | `payCost`, `effCost` | ✅ | existing payment tests |
| Summon: at least the minimum level's cores; below Lv1 = depleted, cores (and the Soul Core) to the Reserve | p.13, 15, 16 | 3-2-5-4, 10-2-2-5 | `checkDepletion`, `releaseCores` | ✅ | RA-05 |
| Spirits summoned this turn can attack; only refreshed Spirits attack or block | p.11, 17 | 3-2-4, 8-1-3-1 | `intentAttack`, `canBlockState` | ✅ | existing battle tests |
| BP tie destroys both; Life loss = attacking symbols; Life cores to the Reserve | p.11-12 | 8-1-5-1, 8-1-6-1 | `doBattleInner`, `lifeTake` | ✅ | existing battle tests |
| Flash Timing: defender first, ends after two passes in a row | p.19 | 8-1-2-2, 8-1-4-1 | `flashTiming` | ✅ fixed: the window stopped after 8 plays (a loop guard); now 60 | RA-07 |
| Lose: Life 0, or 0 cards at the start of your own turn (drawing from an empty deck mid-turn does not lose) | p.8 | 1-3-2 | `beginTurn`, `draw` | ✅ | RA-06 |
| One Burst set per turn in the Main Step; no hand limit | p.13, p.11 | 4-3-4 | `burstSetThisTurn` | ✅ | existing Burst tests |
| Deck 40+, max 3 per name, ban list | manual | 6-1-1 | `validateDeck` | ✅ | S97-* |
Findings fixed: 1 (Flash window play cap). No other deviation found in these rows; the open rows of the table above (Succession, constant effects vs "cannot be prevented", Standard-text-in-Eternal reading, Limited<20>, GX numbers) stay open.

## Stage D/E 2026-11-10 (play scenarios and referee)
`tests/unit/rules_conf_2.test.mjs` (RC-01..06) pins level-from-cores, colour reduction, the single Soul Core, win at Life 0, and the new referee checks.
`BS.checkInvariants` (07-turn.js) now also reports a card instance sitting in two zones and a Field Spirit without a level; the headless sims run it at every board event.
Fuzz (`node tools/referee_fuzz.mjs`, CPU-vs-CPU with random legal picks, seeds 40000-40199): Standard 0 violations in 200 matches; Eternal 1 in 200:
seed 40125 (sd11 vs sd20): "Core mismatch for Sim A" right after the opponent's Last Rebellion bounced two Spirits (Rhinogold, Shrikun). It does not reproduce when that match is run alone (state from earlier matches in the same process matters), so it is recorded, not fixed.
Rows still without a dedicated scenario: Succession, "cannot be prevented" vs constant effects, effect order across two players, Burst timing in two-sided Flash. Not verified against the 17.1 / 1.1 change notes.
