# Aegis functions that Aeterna does not have (non-PvP), and the plan to add them all

Owner request, 2026-11-29: list what Aegis has that Aeterna lacks after studying the Aegis codebase, apply all of it,
pause PvP, engine functions and user facilities first. Builds on `aegis-feature-gap.md` (37 items, wider) and
`aegis-adoption-plan.md` (subsystem map). PvP, social, ranked and tournaments are paused after v0.241.0 (Play a friend).

## How this was checked
Aegis clone at `2c42498d` (1.85.1-beta): file names of every web subsystem (`game`, `screens`, `home`, `account`,
`replays`, `learn`, `story`, `packOpening`, `bugs`, `notifications`, ...), docs (DECK_SIMULATION, RANKED, ROLES,
TESTING, bot comparison) and the engine and bot folder lists. **Aegis code bodies were not read**, so what a feature
does in detail comes from its name and docs; read the file before building it. Aeterna: a keyword grep of
`apps/web/src` and `packages/engine/src`, then a line check of every ambiguous hit. "None" = no hit; it is not proof.
Skipped as Digimon-only: App Fusion, DNA, Digi-Xros, breeding, memory gauge, security clash, TCGplayer export,
provider decks (external Digimon deck sites).

## A. Engine and tooling functions Aeterna lacks
| # | Aegis function | Aeterna today | Plan |
| --- | --- | --- | --- |
| E1 | Exact draw-odds calculator (hypergeometric, per turn, mulligan option, "one more copy" comparison; DECK_SIMULATION) | None (only a sample hand in the deck builder) | Pure module `packages/engine` (no RNG), panel in the deck builder; test against hand-computed values | **Done in v0.242.0.**
| E2 | Take-back / rollback of a move (RollbackHistory + state fingerprint) | None in a match (undo exists only in the deck builder) | Replay the port record minus the last human action (the record and `runPortRecord` exist); setting on/off; test: state hash equals the earlier state | **Done in v0.243.0** (`takeBack`, UNDO button; offline only).
| E3 | Match clock with banks, mulligan window, frozen while the opponent is away | Turn timer only (14f) | Pure clock module, optional per match, off by default | **Done, unreleased** (`05e-clock.js`, Settings > Match clock; only the human seat is clocked, no mulligan window).
| E4 | Decision audit of the bot (why each choice) | None; CPU has levels and styles | Log the top candidates per CPU decision behind a debug switch; use in cpu_bench | **Done, unreleased** (`cpuAuditOn/cpuAuditLog`; play/attack/block only, not wired into cpu_bench).
| E5 | Bot think range and persona portraits | CPU levels and styles, no portraits | Name and portrait per Gauntlet opponent (art stays the owner's choice) | **Part done, unreleased:** portrait slot with emblem fallback; no art added; think range not done.
| E6 | Scenario fixture opened on demand in the browser (`scenario open <behavior>`) | `tests/scenarios` and `sharedBoard()` in Node only | A tool that loads a fixture into the page for manual checks | **Done, unreleased** (`tools/scenario_url.mjs`, `#scenario=` link).
| E7 | Client error reports to a server with a signature to dedupe | Local notice with Copy report (`00b-errors.js`) | Optional sink in `apps/server`, off in the offline file |
| E8 | Presentation timeline separated from state (pending fate, cue trace, telemetry) | Animation queue (PF9), no trace | Cue trace in debug mode only | **Done, unreleased** (`cueTraceOn/cueTraceLog`; no telemetry).
Already equal: fuzz and referee fuzz (`tools/fuzz.mjs`, `referee_fuzz.mjs`), CPU benchmark, port record with replay,
report package (`reportPackage`).

## B. User facilities Aeterna lacks
| # | Aegis function | Aeterna today | Pri |
| --- | --- | --- | --- |
| U1 | Take back a move (needs E2), shown as a button when enabled | None | H |
| U2 | Drag a card to play it (`dragIntents`) | None (tap menus only) | H | **Done, unreleased** (`14g-drag.js`; mouse tested, real touch not)
| U3 | Legal-target glow, decision rail, effect source marks and active-effect badges in the inspector | CORRECTED 2026-11-29: mostly exists. `webPick` lights the legal targets (`.pickable`), dims the rest and shows a pick bar with the question; the card detail shows live state and marks (`liveStatusHTML`, `marksText`). Missing: a persistent bar for non-field prompts (they stay dialogs), effect source marks | L |
| U4 | Card confirmation mode (never / only costly / always) | None | H | Note 2026-11-29: a hand tap already opens a menu with the card and its actions (`openHandModal`), so U4 only makes sense together with U2 (drag to play).
| U5 | Card hover preview and zoom, press-and-hold gesture | CORRECTED 2026-11-29: exists on PC (card panel follows the pointer, `13k-cardpanel.js`; magnifier button and zoom on every card). Missing: press-and-hold on a phone (replaced by the magnifier on purpose, v0.31) | L |
| U6 | Cost preview before paying (what stays in the Reserve) | PARTLY exists: the hand menu says "You pay N (after reduction)" and the Pay button shows the cost; missing: what stays in the Reserve after paying | L |
| U7 | Keyboard and gamepad control of the arena with on-screen prompts | Keyboard shortcuts in a few screens only | M | **Part done, unreleased:** gamepad (A/B/X/Y/Start); no on-screen prompts, no arena keyboard focus.
| U8 | Haptics on a phone | None | L | **Done, unreleased** (`14k-comfort.js`).
| U9 | Music with a custom picker; low-time warning, turn-attention sound, decision ping | Sound effects only (`13e-host.js`) | M | **Part done, unreleased:** low-time warning tone and hidden-tab chime; no music picker.
| U10 | Arena look settings (environment, floating shapes, cursor particles), 3D arena | None | L | **Not planned (2026-11-29):** decoration; conflicts with the no-redesign rule.
| U11 | Draw-odds panel (E1) | None | H |
| U12 | Famous decks list with cache; deck history stats per deck (rate, windows); export match history | Prebuilt decks only; stats per colour | M | **Part done, unreleased:** per-deck stats and CSV export (`14i-history.js`); famous decks not done (no data in the repo).
| U13 | Replay library: share link, timeline of events, annotations, voice notes, video recording | Replay viewer of the last 3 matches | M | **Part done, unreleased:** kept-replay library (`14j-replay-keep.js`); no annotations, voice, video or share link.
| U14 | Bug forum and in-app feedback with the replay attached; "My feedback" | Report form (GitHub issue) with the report package | M | CORRECTED 2026-11-29: the report package already carries the replay record; "My feedback" list not done (needs a server).
| U15 | Notifications (bell, inbox, open target) | None | M | **Not built:** needs a server inbox; not planned while PvP is paused.
| U16 | Pack opening simulator with progress and best-pull | Dropped by the owner (2026-11-29): not planned | - |
| U17 | Story battles with fixed decks and characters | Dropped by the owner (2026-11-29): not planned | - |
| U18 | Lessons with a briefing, rule references and practice boards | 26 text chapters, quiz, guided match | M | **Part done, unreleased:** practice boards for Summoning, Level up, Attacking (`14l-practice.js`); no briefing or rule references.
| U19 | 11 languages, card text per locale | Dropped by the owner (2026-11-29): not planned | - |
| U20 | Device handoff by QR code (continue a match on the phone) | None | L | **Not built:** decks already travel as a deck code (copy / paste); no QR or match handoff. UPDATE: deck share link built (`14o-deck-link.js`); no QR or match handoff.
| U21 | Home cards: resume match, next match, decks, boosters, public replays | Hero and card of the day | M | **Part done, unreleased:** resume an unfinished match (`14m-resume.js`, `resumeMatch`); no next-match or boosters cards.
| U22 | Account: avatar crop dialog, preferences synced to the account, deck history | Fixed avatar list, local profile | L | **Part done, unreleased:** local backup / restore (`14n-backup.js`); account sync and avatar crop not done.
| U23 | Beta banner and browser support notice | None | L | **Part done, unreleased:** browser support bar; no beta banner.
| U24 | Skip "nothing to do" steps automatically | No auto-skip existed (checked 2026-11-29) | M | **Done, unreleased**: Attack Step only (`14h-autoskip.js`, setting Off by default)

## C. The plan (PvP paused; each phase ends with tests and one release)
1. **Engine tools (E1-E4).** E1 draw odds first (pure, testable), then E2 rollback on the port record, E3 clock, E4
   decision audit. Each gets a positive and a negative test.
2. **Play UX (U1-U6, U24).** Take back, drag to play, target glow and decision rail, confirmation mode, hover preview,
   cost preview, auto-skip. One screenshot per layout per change; each behind a setting where a player may dislike it.
3. **Deck tools (U11, U12).** Draw-odds panel, famous decks, deck stats and match-history export.
4. **Feedback and replays (U13, U14, E7).** Replay library and timeline, share file, report with the replay; the
   server sink stays optional.
5. **Comfort (U7, U8, U9, U10, U23).** Keyboard and gamepad, haptics, music and warnings, arena look.
6. **Content (U18, E5).** Lessons with practice boards, portraits. (Pack opening U16 and story battles U17 are dropped by the owner, 2026-11-29.)
7. **Reach (U15, U20, U21, U22).** Notifications, handoff, home cards, account. (Languages U19 is dropped by the owner, 2026-11-29; the UI stays English.)
Order inside a phase follows value and dependency; any item that needs the server waits for hosting (owner decision).

## D. Open
- Aegis code bodies are unread; each phase starts by reading the Aegis files it copies the idea from.
- Rule details of draw odds and rollback follow Aeterna's rules and engine (opening hand, Life), never Aegis' numbers.
- Not checked: the Aegis live site, performance, and whether items marked "None" exist in a form the grep missed.
