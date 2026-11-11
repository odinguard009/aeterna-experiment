# Grandwalker Nexus data (research; formerly the Lane K Grandwalker order)

Research only. Order retired 2026-11-12. (Owner order S-0528: Lane K follows the release-date order from 2022-05-28, `docs/ai/lane-k-rules.md`; the order sections 2, 2a, 2b, 3 and 5 of this plan were removed; their text is in git history before this date.)

## 1. Data (generated, official fields only)
- `python3 tools/grandwalker_data.py` writes `data/kb/grandwalker-nexus.json`, `docs/reports/grandwalker-families.md` and `docs/reports/grandwalker-family-table.md`; `--check` fails when they are stale. Source: `data/sources/official-fields.json` (no network); English names from `data/cards`. Cards without a family in official-fields (AX/TX/CP/P25 and some BS73-BS77 numbers) are matched by the library's English `families`; a gap makes the tool exit 2 (family data rule, CLAUDE.md). `tools/grandwalker_families_report.py` writes `docs/reports/grandwalker-family-cards.md` (complete cards per family).
- 76 Nexus cards: 52 Grandwalker Nexus (`《神託》`) and 24 Contract Grandwalker Nexus (`《真・神託》`), 81 target families (Japanese + English name).
- Per Nexus: Core Charge target brackets (families + cost), other bracket groups, products, `deck_cards`, `deck_incomplete`, `revival_open`, `order_cards`. Top level: `shared_families_jp`, `revival_cards`, `family_cards`.
- Deck cards = library cards of BS44+/SD44+ with one of the Nexus' own families. Generic support families (target of 30%+ of the Nexus of one kind: 化神, 界渡, 眷属, 締皇) are not own families; 古竜 and 天渡 are real families. If a Nexus has only generic families, those are the fallback.

## 4. Engine notes per Nexus
- Only Neo-Core Charge is wired. The normal Oracle Core Charge (family + cost) and secondary target groups must be checked per Nexus before its deck is queued.
- Flag Nexus "Contract Advent" is not built (`docs/ai/lane-k-mission.md`); Flag Nexus are family Flag/Bannerace and are excluded from the data.

## 6. Known limits
- Same-number BS vs SD order is assumed BS first (a guess, not from the official site).
- BS77 cards appear only if already in the repo's official fields.
- The Core Charge text is parsed from the first 2 bullets; unusual texts may be mis-parsed. Spot-check before queueing.
- Newer Nexus take shared cards, so older Nexus can show 0 in queue though their decks have cards.
- English family names are display-only.
- Engine support per Nexus is not yet checked beyond Neo-Core Charge.
