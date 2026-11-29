# Aegis feature list for Aeterna (player-facing, engine readiness)

> **Status note (2026-11-29):** this file is an earlier snapshot. The plan in force is `aegis-missing-functions.md`. Since this was written the owner dropped pack opening, story battles and languages, and PvP/social/ranked/tournaments are paused; U3, U5 and U6 turned out to exist already (card panel, target glow, cost line).

Owner request, 2026-11-29: check engine readiness and every player facility, not only PvP, and list what Aegis has
that Aeterna can apply, UI and UX included. Companion of `docs/ai/aegis-parity-plan.md` (phases) and
`docs/aegis-study.md` (earlier UI study, 2026-11-02).

How this was checked: Aegis shallow clone (MIT, vinicius3333/aegis-digimon-tcg): folder names, file counts and docs read;
no Aegis source logic read, no Aegis test run, the live site not opened. Aeterna: module header comments and greps.
"Not found" means a grep of `apps/` and `packages/` found nothing; it is not proof of absence. Aegis rules
(Digimon) are out of scope; only product functions and UI craft are compared.

## 1. Engine readiness for two human players (measured)
Script run in this session (scratch, not committed): `playHeadless` with the opponent seat flagged non-CPU, every
decision answered through the port, the engine's own `cpuAnswer` used as the scripted answerer.
- Seats are the fixed names `'player'` and `'opponent'`. `newGame` (`packages/engine/src/state/05-state.js:75`) hard-codes
  `opponent` as CPU. The turn loop (`07-turn.js:77`) runs `cpuTurn(p)` when `p.cpu`, otherwise waits for decisions
  through `io.decide(seat, ...)`. So a human opponent is a flag plus a host that answers for that seat.
- With the flag flipped: 17 of 18 matches finished with 0 errors (decks red / mitra / red, seeds 1-6), and the
  opponent seat received human-flagged decisions in every one.
- **1 of 18 failed** (red vs mitra, seed 6): `invariant: Negative core zone for Sim B`. **Cause found and fixed
  (2026-11-29, P0):** `askPayment` always sent the payment decision to the `'player'` seat. When the opponent
  deployed a card from Soul State (`soulDeployOffer` -> `summonPaid`), the plan came from the player's Reserve and was
  applied to the opponent's, whose Reserve went to -1. `askPayment` now takes the paying player (7 callers), and
  `chooseCard` asks its own seat. Test: `tests/unit/two_human_seats.test.mjs` (fails without the fix, passes with it).
- **Same family, fixed in v0.240.0:** `ask()`, `info()` and `pickFromField()` defaulted to `'player'`; 97 call sites
  now pass the seat of the player they concern (taken from the `p.cpu` guard next to each call), 6 more were set by
  hand. 8 call sites still fall back to `'player'` and are the shrink-only baseline of
  `tests/unit/engine_prompt_seats.test.mjs`: the Contract Advent / Manifest human entry points (`02d-effects-resolve.js`)
  and the pre-game prompts (`15-match.js`: deck legality, coin toss, contract card, Starting Hand). Both need a seat
  argument from the host (P1).
- After the fix, 80 of 80 matches (red / mitra, all four pairings, seeds 1-20) finish with both seats non-CPU and no
  error. The scripted answerer is the engine's own CPU policy; a human's choices are not covered.
- Not tested: real human timing, disconnect in the middle of a decision, hidden-information leaks between the two
  seat frames (`views.mjs` filters per seat today, written for one human), the board flipped for seat 2.

## 2. What Aeterna already gives a player (from module headers)
Offline: Library with card page, related printings, art picker, lore (flavor text); deck builder and saved decks with
curve; guided first match and coach bar; Learn chapters (25), glossary, rules quiz (63 questions); Gauntlet (8 named
CPU opponents); profile, rank, daily missions, achievements, avatars (derived from local match history); lifetime
stats; replay viewer (last 3 matches); turn timer; accessibility (text size, high contrast, keyboard list); CPU levels
and styles; emotes; bug report form; player-supplied card images plus official art through the server.
Online (vs the server bot only): lobby with quick match and private room code, Discord login, accounts, seat-filtered
frames, spectators (no list).

## 3. Aegis functions Aeterna can apply
Priority: **H** = high value and fits Aeterna now, **M** = useful later, **L** = low. Status is Aeterna today.
Skipped as Digimon-only: App Fusion, DNA digivolution, raising/egg area, memory gauge, security-clash view.

### Play (UI / UX)
| # | Aegis function (where) | Aeterna status | Pri |
| --- | --- | --- | --- |
| 1 | Effect focus: the source card glows while its effect resolves; ordered clauses (`game/EffectFocus`) | Partly: effect panel and fx-order exist (`13l`, `13u`) | M |
| 2 | Narration stack and notice stack for what just happened (`NarrationStack`, `NoticeStack`) | Not found as such; play log exists | M |
| 3 | Decision rail: one place that shows the pending decision and its legal answers (`BoardDecisionRail`) | Prompts are modal dialogs | H |
| 4 | Targeting spotlight: only legal targets are lit (`TargetingSpotlight`) | Only in Learning Hints mode (study 2026-11-02, item 4) | H |
| 5 | Reveal showcase for revealed cards (`RevealShowcase`) | Exists (`13w-reveal`) | - |
| 6 | Match log with stable ids and card links; unread badge on the log button (`MatchLogId`) | Log exists; badge not found | M |
| 7 | Inspector with the sources of an effect and active-effect badges (`ArenaPermanentInspector`, `InspectorActiveBadges`) | Study items 11 and 12: no "active effects" list | H |
| 8 | Hand sort with direction, hand collapse on phone | `SETTINGS.handSort` exists; collapse not verified | M |
| 9 | Zone showcase / side panel stack for piles (`ZoneShowcase`, `SidePanelStack`) | Piles open as dialogs | M |
| 10 | Match timer in the room, set at room creation (`MatchTimer`, `MatchTimerSettings`) | Local turn timer only (`14f`) | M |
| 11 | Rollback controls (take back a move, optional per room) (`RollbackControls`, `RollbackSettings`) | Not found | M |
| 12 | Turn order setting, match format setting in the lobby (`TurnOrderSettings`, `MatchFormatSettings`) | `firstTurn`, format exist offline; not per online room | M |
| 13 | Game animations kit (draw light, card shatter, flights between zones) with a skip setting (game/ANIMATIONS.md) | Light animations (`13g`); skip setting exists | L |
| 14 | One primary action button named for what it does, phase ribbon, coach tip | Study items 3, 5, 6 (2026-11-02); status after v0.239.0 not re-checked | H |
| 15 | Phone layout as its own design with a bottom hand sheet and kebab menu | Phone layout exists; not re-compared | M |

### Decks and library
| # | Aegis function | Aeterna status | Pri |
| --- | --- | --- | --- |
| 16 | Cost curve, colour balance, type breakdown, format violations in the deck panel | Curve and violations exist (study 2026-10-16); colour/type breakdown not verified | M |
| 17 | Deck export as text and as an image; import from text (`DeckExportModal`, `DeckTextModals`) | Import and an image export path found by grep, not tested | M |
| 18 | Deck sleeve, cover and artwork pickers | `sleeve|cover` found in code, depth not checked | L |
| 19 | Publish a deck to the community; famous / random decks; deck guides (`DeckPublishModal`, `community`) | Not found | M |
| 20 | Deck simulation: matchups of a deck against others (docs/DECK_SIMULATION.md) | Not found; Aeterna has CPU sims in `tools/` | M |
| 21 | Banlist tooltip on cards, beta-card badge | Not verified | L |

### Online and social
| # | Aegis function | Aeterna status | Pri |
| --- | --- | --- | --- |
| 22 | Match against a live human, private invite code, quick match queue | Missing (parity plan P1) | H |
| 23 | Live match list and watch screen, spectator code form (`LiveMatchList`, `WatchScreen`) | Spectators exist, no list | M |
| 24 | Friends, friend invites, presence, direct messages (`friends`, `messages`, `social`) | Not found | M |
| 25 | Notifications | Not found | L |
| 26 | Ranked ladder with a profile section (`ranked`, docs/RANKED.md) | Local rank only | M |
| 27 | Tournaments with clocks, standings, result export (95 files) | Not found | L |
| 28 | Guest approval, avatar moderation, roles (`GuestApprovalSettings`, docs/ROLES.md) | Not found; needed before public chat | M |
| 29 | Match chat | Not found | M |

### Learning, collection, content
| # | Aegis function | Aeterna status | Pri |
| --- | --- | --- | --- |
| 30 | Lessons with practice boards and rule references (`learn`, 39 files) | Text chapters, quiz and guided match; the mockup's practice boards are not built | M |
| 31 | Story battles with fixed fixture decks (`story`) | Gauntlet is close; no story | L |
| 32 | Trophy cabinet shown on the profile (`achievements`) | Achievements exist locally | L |
| 33 | Replay annotations and voice notes, replay library (`replays`, 58 files) | Replay viewer for the last 3 matches | M |
| 34 | Pack opening / booster box simulator (57 files) | Not found | L |
| 35 | Bug forum and feedback with the match replay attached (`bugs`, docs/FEEDBACK.md) | Bug report opens a GitHub issue form; no replay attached | M |
| 36 | **11 languages** with card names and card text per language (`i18n`, `docs/LOCALIZATION.*`) | Not found | M |
| 37 | Email sign-in, account preferences synced to the account | Magic link and Discord exist; preference sync not verified | M |

### Operations (not player-facing)
Several processes with Redis presence, blue/red/green slot deploys, JSONL logs with rotation, error alerts,
process metrics (`apps/api/src/cluster`, `deployment`, `processMetrics`). Not needed at Aeterna's size.

## 4. Suggested order (after the PvP spike)
1. Fix or explain the seed-6 failure; then parity plan P1 (two seats).
2. UI that every match benefits from, in small releases: 3, 4, 14, 7.
3. PvP companions: 22, 10, 11, 29 with 28 before any chat goes public.
4. Social and community: 23, 24, 19, 26.
5. Languages (36) and learning content (30) in parallel with Lane K waiting times.
Each item follows the project rules: a test for a new mechanic, one screenshot per layout for UI changes.

## 5. Not checked
Aegis live site and its mobile layout; Aegis source logic and tests; whether items 16-18 and 21 are complete in
Aeterna (greps only); Aeterna after v0.239.0 for items 4 and 14; hosting beyond the plan's price table.
