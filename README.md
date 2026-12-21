# Aeterna

[![CI](https://github.com/odinguard009/aeterna-experiment/actions/workflows/ci.yml/badge.svg)](https://github.com/odinguard009/aeterna-experiment/actions/workflows/ci.yml) [![Latest release](https://img.shields.io/github/v/release/odinguard009/aeterna-experiment)](https://github.com/odinguard009/aeterna-experiment/releases/latest)

A fan-made, single-file web simulator for a trading card game. You play against a CPU. It runs on PC and phone with no install.

**Contents:** [What it does](#what-it-does) · [Status](#status) · [Version history](#version-history) · [Architecture](#architecture) · [Development](#development) · [Disclaimer](#disclaimer)

## What it does
- Play a full match against the CPU on PC (playmat layout) or phone (stacked layout), from one HTML file with no install and no network.
- Card pool: the library holds 15,550 cards (15,548 playable) and loads from a compact built-in pack; the cards whose effects are wired and tested are playable (count below).
- Deck builder with filters, cost curve, ready-made decks and format legality.
- Standard (the default) and Eternal (preview: most Eternal cards are still partial) formats with the ban list, and the ten official Standard starter decks; the rules follow the official manuals, with sources and open points tracked in `docs/manual-notes.md`.
- Data-driven rules engine: card effects are data (triggers, actions, conditions), compiled from card text and checked by tests.
- Seeded matches and replays: any match can be replayed from its seed and inputs; a CPU-vs-CPU fuzzer hunts rare bugs.

Card images are not included; you can import your own in the game (Library).

## Status
Current build: **v0.252.2** (15,548 of 15,550 cards playable, 3,248 complete). Download `aeterna-v0.252.2.html` from the [latest release](https://github.com/odinguard009/aeterna-experiment/releases/latest) and open it in Chrome or Edge; release notes are in [CHANGELOG.md](CHANGELOG.md).

Next: card sessions that add the mechanics unlocking the most cards, alternating with the move to a TypeScript workspace (server and online play later). Open items: [`docs/ai/roadmap-open.md`](docs/ai/roadmap-open.md); progress page: [`docs/progress.html`](docs/progress.html); mind map: [`docs/roadmap.html`](docs/roadmap.html).

Planned UI languages: English (now), then Japanese, Thai and Chinese.

## Version history
Full notes: [CHANGELOG.md](CHANGELOG.md) (older: [CHANGELOG-archive.md](CHANGELOG-archive.md)); every version from v0.57.1 has a GitHub Release.

| Version | Date | Headline |
|---|---|---|
| v0.252.2 | 2026-12-21 | P2 restore keeps object identity (fix); P3 candidate 2 mixed: standard 53.25%, eternal 43.85%, not released; P3 blocked |
| v0.252.1 | 2026-12-21 | CPU P3 candidate (top-3 softmax play pick) tested on 4,000 games: not better than smart (eternal 49.75%, standard 50.35%); engine unchanged by default |
| v0.252.0 | 2026-12-21 | CpuPolicy (CPU plan P1): the smart and legacy CPU decisions behind one interface; 20 replays identical |
| v0.251.0 | 2026-12-21 | Match snapshot and in-place restore (CPU plan P2): restore at every board view leaves results unchanged; clone cost about 1.5 ms |
| v0.250.2 | 2026-12-21 | P2 restore test failed: swapping the match state for a copy changes the result in 6 of 6 games; plan blocked on an engine change |
| v0.250.1 | 2026-12-21 | CPU P0 paired bench full run: smart CPU 51.6% Standard and 49.6% Eternal with seats swapped (both intervals include 50%); earlier 59.4% Eternal not reproduced |
| v0.250.0 | 2026-12-21 | CPU plan P0 paired-seat bench (Actions workflow), I0 baseline, P2 clone cost measured, RA-PENDING-REF blocked on a rule source |
| v0.249.0 | 2026-11-30 | Effects that did not match the printed card: a clause audit, 20 data fixes, one new field (BP_MINUS attackingOnly, schema 646) and the cause of the we... |
| v0.248.0 | 2026-11-30 | Emulated phone and gamepad checks, the Eternal starter-deck block regenerated (40 to 42 decks), a plan for engine growth and CPU strength, and a clean... |
| v0.247.0 | 2026-11-30 | Cleanup release, no game change: the last 15 card-file tools use cardstore, card fields are grouped printed / effect / meta, a prompt gallery and two... |
| v0.246.0 | 2026-11-30 | Follow-up to v0.245.0: more safety nets (unread-field audit, 82 of 83 rule sections tested, raw ties 63%, one reader/writer for the card files) and tw... |
| v0.245.0 | 2026-11-30 | Structure and safety nets after the Aegis comparison (docs/ai/aegis-structure-compare.md, plan docs/ai/next-update-plan.md): typed effect vocabulary,... |
| v0.244.0 | 2026-11-29 | Aegis function plan, engine tools and player facilities: match clock, CPU audit, drag to play, resume, practice boards and more. Everything below is n... |
| v0.243.0 | 2026-11-29 | Take back the last move (Aegis function E2). New UNDO button in the toolbar (PC and phone): rewinds the match to just before your last board action, t... |
| v0.242.0 | 2026-11-29 | Draw odds in the Deck Builder (Aegis function E1): the exact chance to have seen your key cards. Stats tab > Draw odds: tap up to 4 cards of the deck... |
| v0.241.0 | 2026-11-29 | Play a friend: two human players in one online room (Aegis parity P1). The lobby has a PLAY A FRIEND card: CREATE makes a room code to send, JOIN take... |
| v0.240.0 | 2026-11-29 | Two human seats (Aegis parity P0): every prompt goes to the seat it concerns. Found by running red vs mitra seed 6 with both seats non-CPU: the paymen... |
| v0.239.0 | 2026-11-15 | PF9 UI fixes from the owner's phone screenshots: one animation at a time, cues that stay on their card, Field order, readable effect text, family and... |
| v0.238.0 | 2026-11-15 | Rules audit rows, one trigger pool for both players, 21 Imagine Braves complete. Complete 3,213 -> 3,234 (+21), playable 15,548 / 15,550. |
| v0.237.4 | 2026-11-15 | Owner fixes before PF8 S5 continues, plus Imagine Brave slice 1 and the last chip notes. No card marked complete: complete 3,213, playable 15,548 / 15... |
| v0.237.3 | 2026-11-15 | Owner UI revision (before PF8 S5 continues). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.237.2 | 2026-11-15 | PF8 S5, part 3: glossary notes. No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.237.1 | 2026-11-15 | PF8 S5, part 2. No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.237.0 | 2026-11-15 | PF8 S5, part 1. No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.236.1 | 2026-11-15 | PF8 follow-up patch. No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.236.0 | 2026-11-15 | PF8 owner requests (S1-S4): Lane K stays paused. No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.7 | 2026-11-13 | Lane: PF fix plan (owner order 2026-11-13; Lane K stays paused). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.6 | 2026-11-13 | Lane: PF fix plan (owner order 2026-11-13; Lane K stays paused). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.5 | 2026-11-13 | Lane: PF7, owner requests of 2026-11-13 (phone and Play page). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.4 | 2026-11-13 | Lane: PF fix plan, leftovers (owner order 2026-11-13; Lane K stays paused). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.3 | 2026-11-13 | Lane: PF fix plan, leftovers (owner order 2026-11-13; Lane K stays paused). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.2 | 2026-11-13 | Lane: PF fix plan, leftovers (owner order 2026-11-13; Lane K stays paused). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.1 | 2026-11-13 | Lane: PF fix plan, second part (owner order 2026-11-13). No card change: complete 3,213, playable 15,548 / 15,550. |
| v0.235.0 | 2026-11-13 | Lane: PF fix plan (owner order 2026-11-13: pro-player report of 2026-11-12, owner reports, rules audit carry-over; Lane K paused). Complete cards 3,20... |
| v0.234.0 | 2026-11-12 | Lane: rules audit (owner request 2026-11-12: finish the rules audit and fix the battle-field card positions before Lane K). Complete cards 3,206 -> 3,... |
| v0.233.3 | 2026-11-12 | Lane: U (owner request 2026-11-12: alt art in the deck and battle only, the Learn Burst chapter, card type tutorials); no card change. |
| v0.233.2 | 2026-11-12 | Lane: rules audit (owner request 2026-11-12, "audit engine and effects against the Battle Spirits rules"); no card change. |
| v0.233.1 | 2026-11-12 | Lane: U (owner report 2026-11-12, three requests; no card change) |
| v0.233.0 | 2026-11-12 | Lane: K (BS60 wave) + owner bug report 2026-11-12 (symbols, reduction, exhausted block). Early release at 67/100: card work is paused by the owner, an... |
| v0.232.1 | 2026-11-11 | Lane: U/I (start-up time; no card change) |
| v0.232.0 | 2026-11-11 | Lane: K (sweep batches 7-9; no UI change) |
| v0.231.0 | 2026-11-11 | Lane: K (the sweep continues; no UI change) |
| v0.230.0 | 2026-11-11 | Lane: K + U/I (owner order 2026-11-11: backup first, then a broad upgrade run in one session; subagents were tried, used up the usage limit within min... |
| v0.229.0 | 2026-11-11 | Alternative art everywhere: Settings option to use alt art as the main picture (Library, Deck Builder, matches), "Alt art" Library filter, ALT badges, keep-original marker per card, alt-art audit tool + report, Regression test hardening |
| v0.228.0 | 2026-11-11 | Battle Spirits CrossOver gap plan: player effect chips, Key Card banner, log "why", Rules Quiz, guided first match, Tag Battle, Gauntlet, achievements, turn timer |
| v0.227.2 | 2026-11-10 | Probe: adaptive rounds + boost, weekly CI workflow, DISCARD_ANY_CORES crash fix |
| v0.227.1 | 2026-11-10 | Effect probe (new tool), 4 engine crash fixes found by it, CPU loss analysis |
| v0.227.0 | 2026-11-10 | Merge wip/lane-k (schemas 579-583); invariant: no cores on Hand/Deck/Trash cards |
| v0.226.1 | 2026-11-10 | Fix: returning opposing Spirits to the Hand releases their cores (referee seed 40125) |
| v0.226.0 | 2026-11-10 | Report button, why-explanations in the log, card audit, referee checks, visual check tool, prefilled Manual payment dialog |
| v0.225.0 | 2026-11-09 | Smarter CPU (Normal / Hard; Easy keeps the old one), Soul Core gem fix, Manual / Automatic payment setting (Manual is the default for new players) |
| v0.224.1 | 2026-11-09 | Home tile icons whole inside their diamond at every size, diamond clear of the tile edge |
| v0.224.0 | 2026-11-09 | Owner review: Home tile icons inside their diamond, your sleeve on the PC board, sleeve colour over the whole card back, Active Effects shows whether a conditional effect is on, animations in order (Life break before the cores travel, cards slide) |
| v0.223.0 | 2026-11-09 | Owner review: official card back as default sleeve, one animation at a time, slower speeds that really wait, core icons in both formats, Standard Burst / Soul State areas on request, no Easy tag, phone Home fixes |
| v0.222.0 | 2026-11-08 | Owner review (b): card text icon repair (521 cards), effect order sheet, effect / Legacy confirms, card option buttons, status markers, Brave stack, can-act glow, reveal view, result screen, phone Home fixes, livelier battle animations |
| v0.221.0 | 2026-11-08 | Owner UI review: Learn animation library, card option buttons, card detail with picture right, hovering PC hand, silhouette icons, Key Card (any card type), responsive Home and board, deck ring colours, merged ready decks, card-back sleeve |
| v0.220.0 | 2026-11-08 | Lore data by card number, battle UI (preview queue, effect timer, core payment, SVG icons, coin), alternative art per card, official ban list incl. the 2026-11-21 revision, rules conformance matrix |
| v0.219.0 | 2026-11-05 | Lane K: +145 complete cards (2,780 -> 2,925); priority list finished; Rebirth and other new engine mechanics |
| v0.218.1 | 2026-11-04 | English-only card data completed |
| v0.218.0 | 2026-11-04 | Master database import: 15,548 cards playable, flavor text in the Lore tab |
| v0.217.0 | 2026-11-04 | Lane K: +78 complete cards; lobby and Light-mode UI fixes, random CPU decks |
| v0.215.0 | 2026-11-04 | Lane K: +55 complete cards; Grandwalker decks Mitra, Indra, Antarc |
| v0.214.0 | 2026-11-03 | Lane K: +100 complete cards (2,547 -> 2,647) |

## Architecture
```mermaid
flowchart LR
  src["packages/ + apps/web/ (template, styles, script parts)"] --> build["tools/build.mjs"]
  data["data/cards (playable cards)"] --> build
  build --> game["index.html (single file)"]
  fandom["card text export"] --> import["import + effect compiler"] --> data
  game --> tests["Node + Playwright tests, CI, Regression"]
```
Build, runtime, effect engine, card data pipeline, compiler, tests and tooling: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Development
Node 20+; run `npm install` once for the two dev dependencies (Playwright and TypeScript). `index.html` is generated: edit `packages/` or `apps/web/`, then build.
```
node tools/build.mjs     # build index.html
npm run -s loop          # build + lint + smoke tests + changed test files
npm test                 # unit + property tests
```
Docs index: [`docs/README.md`](docs/README.md). Working agreement for AI sessions: [`CLAUDE.md`](CLAUDE.md). Bugs and planned work: GitHub Issues.

This repository starts at v0.57.0 with one snapshot commit (2026-10-17); the earlier history stays in the owner's private archive.

## Disclaimer
Unofficial non-commercial fan project; card names, text and trademarks belong to their owners.
Coin toss silhouettes: Lorc, game-icons.net (CC BY 3.0); see `docs/CREDITS.md`.
