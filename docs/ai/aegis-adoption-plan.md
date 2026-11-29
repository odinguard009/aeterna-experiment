# Aegis adoption plan (what to copy, in what order)

Owner request, 2026-11-29: study all of Aegis, list everything that can be imitated, plan it for Aeterna. The owner
handles licence and copyright questions; this plan does not discuss them. Builds on `aegis-parity-plan.md` (phases,
hosting) and `aegis-feature-gap.md` (37-item list, engine spike).

**2026-11-29 (owner): pack opening, story battles on the Gauntlet and languages are dropped from the plan (map rows and phases P8 and the pack/story part of P9 below are not planned).**

**2026-11-29 update: PvP, social, ranked and tournaments are paused after v0.241.0. Engine functions and player facilities come first; the order is in `aegis-missing-functions.md`.**

## What was read (and what was not)
Source: clone of vinicius3333/aegis-digimon-tcg at `2c42498d` (develop, 2026-11-28; package.json 1.85.1-beta; the tag
`v1.85.1-BETA` is one commit older). The owner's laptop folder could not be read (no machine attached), so the clone
stands in for it.
Size (TypeScript files): `apps/api` 14,135 files / 2.06 M lines, `apps/web` 3,356 / 389 k, `packages/shared` 476 / 38 k.
Most of the API is the Digimon card and rules engine (`api/src/cards` 4,790 files, `api/src/engine` 1,803), which
Aeterna does not need. Read this session: AGENTS.md, ARCHITECTURE and API-CONTRACT (earlier), RANKED.md, ROLES.md,
TESTING.md (first 60 lines), MatchClock.ts (header), and the file lists of `api/src/rooms`, `shared/src/protocol`,
`web/src/net`, `web/src/screens`, `web/src/game`, `web/src/i18n`, plus subsystem file counts. **Not read:** the code
bodies of rooms, ranked, tournaments, replays, social, i18n and the UI components. Everything below marked "design" is
taken from file names and docs; the bodies must be read at the start of each phase.

## Map: Aegis subsystem -> Aeterna target
| Aegis (files) | What it does | Aeterna target | Size |
| --- | --- | --- | --- |
| `api/src/rooms` (27 src, 41 tests): `AegisRoom`, `MatchClock`, `RollbackHistory`, `QuickMatchPolicy`, `series/*` (rematch, casual series), `guestApproval`, `spectatorRoutes`, `privateRoomRoutes` | room lifecycle, clocks, rollback, rematch, spectators | `apps/server/src/rooms.mjs`, `host.mjs` | L |
| `shared/src/protocol` (44): typed intents, messages, close codes, gameMessageLimits.json, `pacing`, `animationTimings` | wire contract | new `packages/protocol` or docs/ai/protocol.md + validators | M |
| `web/src/net` (22): `client`, `reconnectSession`, `resumeSeat`, `serverBatches`, `eventIdentity`, `presentedState`, `watchRoomLiveness` | client sync, reconnect, ordered batches | `apps/web/src/13i-online.js` | M |
| `api/src/ranked` (36) + docs/RANKED.md | BO1 queue, Elo K=32 start 1000, widening search 100 -> 400 (+50 per 30 s), 56-day seasons, tiers, reports, judge review | server ranked.mjs + migration 0003 | L |
| `api/src/tournaments` (128), `web/src/tournaments` (88), docs/TOURNAMENT_* | brackets, clocks, standings, Discord, exports | later, P5 | XL |
| `api/src/accounts`, `friends`, `social`, `community`, `messages`, `notifications` | accounts, friends, presence, DMs, community decks | server modules + lobby screens | L |
| roles (docs/ROLES.md) | `admin`, `judge`, `organizer`; API checks capabilities, not names | `accounts.mjs` roles column | S |
| `api/src/replays` (35), `web/src/replays` (50), annotations, voice notes | replay library, share, annotate | extend `14x` replay viewer + server store | L |
| `api/src/deckSimulation` (26), docs/DECK_SIMULATION.md | goldfish and matchup stats for a deck | wrap existing CPU sims | M |
| `web/src/packOpening` (55), `shared/src/packOpening` | pack opening simulator | new screen, uses card pool | M |
| `shared/src/story` (62), `api/src/story`, `web/src/story` | story battles, fixed decks | extend Gauntlet | M |
| `web/src/learn` (36), `shared/src/tutorial` (15), `api/src/tutorial` | lessons with practice boards | extend Learn (25 chapters) | M |
| `web/src/i18n` (117 namespaces x up to 11 locales: en, pt-BR, es, zh-CN, zh-TW, ja, ko, it, fr, de, id) | UI strings per area per locale | locale layer, Indonesian first | L |
| `web/src/game` (839): `BoardDecisionRail`, `TargetingSpotlight`, `EffectFocus`, `NarrationStack`, `NoticeStack`, `ZoneShowcase`, `SidePanelStack`, `RollbackControls`, `MatchTimer`, `MatchLogId`, `InspectorActiveBadges`, `ArenaPermanentInspector`, `RevealShowcase`, animation kit (`DrawLight`, `CardShatter`, flights), `haptics`, `handSort*`, `chat`, `deckExport` | in-match UI | `apps/web/src/13*` | L |
| `web/src/screens` (134): deck builder parts (`DeckCostCurve`, `ColorBalance`, `DeckTypeBreakdown`, `DeckExportModal`, `DeckImageButton`, `DeckSleevePicker`, `DeckCoverPicker`, `DeckArtworkPicker`, `FamousDeckListDialog`, `DeckPublishModal`, `BanlistTooltip`), `LiveMatchList`, `WatchScreen`, `SpectatorCodeForm`, `MatchTimerSettings`, `RollbackSettings`, `TurnOrderSettings`, `MatchFormatSettings`, `GuestApprovalSettings` | screens and room settings | `apps/web/src/11*`, `13j` | L |
| `web/src/bugs`, `api/src/bugs`, docs/FEEDBACK.md, `clientErrors` | in-app bug forum, client error reports | extend bug form; add client error sink | M |
| `web/src/ranked`, achievements (11 locales), avatar moderation | profile, rewards, badges | extend profile | M |
| Test culture: scenario fixtures (`engine/scenario`, `setupScenario`), replay JSON per bug, E2E per behaviour with no fixed sleeps | regression discipline | already similar (`tests/`, headless); add a replay-JSON-per-bug rule | S |
| Ops: Docker blue/red/green slots, gateway, deployer, Caddy, Redis presence, `processMetrics` | zero-downtime deploys | not before real load | - |
Skip (Digimon rules): `api/src/cards`, `api/src/engine`, App Fusion, DNA, Digi-Xros, security clash, breeding, `bot`
(Aegis' bot is Digimon-specific; Aeterna keeps its own CPU).

## Working conventions to copy from Aegis AGENTS.md
Only those that fit the Aeterna rules in CLAUDE.md: regression named after the behaviour, not after a report id;
fixture = plain data, test and E2E share it; E2E never uses fixed sleeps; a replay JSON for each reproduced bug;
the server owns state and the client sends intents. **Not copied:** no-comments rule, one-export-per-file, no barrels,
no Markdown edits (they conflict with the repo's single-file build and docs convention).

## Phases (replaces the order in `aegis-parity-plan.md` where they differ)
Each phase: read the Aegis bodies first (named below), write the Aeterna design in a mechanic-style note, build,
test (positive + negative), one release. A task that fails twice is dropped and recorded as blocked.

- **P0 Engine gate (before any PvP).** Find the seed-6 "Negative core zone" failure (red vs mitra, both seats
  non-CPU). Add a headless test with both seats non-CPU across all deck pairs and seeds 1-20; it must be green.
- **P1 Two human seats.** Read AegisRoom.ts, QuickMatchPolicy.ts, privateRoomRoutes.ts, refuseJoin.ts,
  net/reconnectSession.ts, resumeSeat.ts. Build as in the parity plan P1. Add Aegis' room extras that cost little:
  seat claim refusal reasons, seat transfer close code, spectator access revoke.
- **P2 In-match UI (offline benefits too).** Read `BoardDecisionRail`, `TargetingSpotlight`, `InspectorActiveBadges`,
  `EffectFocus`, `NarrationStack`, `SidePanelStack`. Build in this order: legal-target spotlight, decision rail,
  active-effects badges in the inspector, match-log unread badge, zone side panels. One screenshot per layout each.
- **P3 Match functions.** Read MatchClock.ts (bank per match, mulligan window, frozen when the opponent is
  disconnected, backlog cap), RollbackHistory.ts, `series/*` (rematch modes), chat.ts, gameMessageLimits.json.
  Build: per-match clock (off by default), surrender, rematch (same decks / swap seats), optional rollback by room
  setting, text chat with the length limit and a mute switch.
- **P4 Protocol hardening.** Read protocol/intents.ts, isWellFormedIntent.ts, messages.ts, events.ts,
  eventIdentity.ts, serverBatches.ts. Build docs/ai/protocol.md, validators on both sides, ordered batches
  with `seq` and `stateVersion`, message size limits, `randomKey` shuffles.
- **P5 Deck and library tools.** Read the deck screens listed above and docs/DECK_EXPORT.md,
  DECK_SIMULATION.md. Build: colour/type breakdown, text and image export, famous decks, sleeve/cover picker,
  banlist tooltip, deck simulation (goldfish first, matchup second, using Aeterna's CPU sims).
- **P6 Social and live.** Read `friends`, `social`, `spectatorRoutes`, `LiveMatchList`, `WatchScreen`, `notifications`.
  Build: friends and invites, presence, live match list, notifications.
- **P7 Competitive.** Read `api/src/ranked` fully and docs/RANKED.md. Build: ranked BO1 queue with Aegis' numbers
  (Elo K=32, start 1000, widening window), seasons of 56 days, tiers, loss reports with judge review, roles
  (`admin`, `judge`). Tournaments only after this works.
- **P8 Languages.** Dropped by the owner (2026-11-29); the UI stays English.
  English first; card text per locale follows the card-data order in CLAUDE.md.
- **P9 Content and learning.** (Pack opening and story battles dropped, 2026-11-29.) Practice boards in Learn,
  replay library with annotations, bug forum with the replay attached, achievements per locale.
- **P10 Operations.** Single process until load shows otherwise (hosting decision in the parity plan).

## Open and risks
- Aegis bodies not read yet: every "design" statement above must be checked at the start of its phase.
- Aegis is a 2 M-line API because of its card engine; the product subsystems are a small part of that. Estimate per
  phase is unknown until the bodies are read; none is promised.
- Hosting and any purchase or login remain owner-only steps.
