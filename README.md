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
Current build: **v0.239.0** (15,548 of 15,550 cards playable, 3,234 complete in the release, 3,253 on main now). Download `aeterna-v0.239.0.html` from the [latest release](https://github.com/odinguard009/aeterna-experiment/releases/latest) and open it in Chrome or Edge; release notes are in [CHANGELOG.md](CHANGELOG.md).

Next: card sessions that add the mechanics unlocking the most cards, alternating with the move to a TypeScript workspace (server and online play later). Open items: [`docs/ai/roadmap-open.md`](docs/ai/roadmap-open.md); progress page: [`docs/progress.html`](docs/progress.html); mind map: [`docs/roadmap.html`](docs/roadmap.html).

Planned UI languages: English (now), then Japanese, Thai and Chinese.

## Version history
Full notes: [CHANGELOG.md](CHANGELOG.md) (older: [CHANGELOG-archive.md](CHANGELOG-archive.md)); every version from v0.57.1 has a GitHub Release.

| Version | Date | Headline |
|---|---|---|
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
