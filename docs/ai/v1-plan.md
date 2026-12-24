# Plan to the alpha test and v1.0 (audit of 2026-12-24, v0.268.0)

Status (2026-12-24, v0.270.0): the three missing Standard sets are in; PvP was reopened by the owner. Phase 1 is done except the phone check on a real device (only emulated screens were checked). The defaults in "Owner decisions" are used. No dates are promised.

## Audit result
Checked in this session: local clone, GitHub repo, live site, engine data, start-up trace, 77 CPU matches. Not checked: a real phone, a full accessibility pass, unused CSS in matches and on PC, admin-only GitHub settings.

Good:
- All 674 Standard cards of our copy of the official list are in the game (the three newer sets followed in v0.270.0) and marked complete (flag in the data; see finding 1 for the limit of that flag).
- 77 CPU matches with 35 Standard ready-made decks: 0 stuck, 0 errors, 0 invariant breaks. CI and Regression of v0.268.0 are green; the live site serves v0.268.0.
- Rules audit: 351 items, 0 conflicts, 6 open rows; none is a known wrong Standard rule (2 are backlog text, 4 are Eternal or citation rows).

| # | Finding | Evidence | Phase |
|---|---|---|---|
| 1 | 26RCB01-057 (Standard, marked complete): the first effect is built as "BP crosses 1000", so by the code it does not fire for a Spirit that already has 1000 BP. The text says any increase by your "BP+" Flash effects. Confirm with a failing test | `02d-effects-resolve.js:115` | 1 |
| 2 | Ready-made deck `rdb01-1` (Red Stella) is listed with 37 cards, so it is illegal. The official page also lists 26RDB01-049, which our recipe lacks; check the counts there | `validateDeck`, official deck page | 1 |
| 3 | Cards flagged by the text audits were reviewed on 2026-11-30, but 26RCB01-057 passed that review. Read every flagged Standard card again | `tests/clause-audit.json`, `tests/card-text-audit.json` | 1 |
| 4 | Slow start: about 6.2 s before the logo animation at 4x CPU slowdown. Script run 2.5 s, layout 0.7 s, compile 0.4 s, HTML parse 0.3 s. Avoidable: CPU deck list built on Home (~0.6 s), card of the day text (~0.5 s) | CPU profile and trace | 1 |
| 5 | "Copy to My Decks" with every slot full: the "no free slot" message is probably replaced by the result screen | `13x-result.js`, not reproduced | 1 |
| 6 | Report a Bug needs a GitHub login; most testers have none | `13p-bugreport.js` | 1 |
| 7 | All 42 Eternal ready-made decks contain partial cards (550 different ones), and Random Legal Deck draws them in Eternal | card data | 1 (label), 4 (cards) |
| 8 | README says card images are not included and no network is needed; the live site proxies official art | `functions/assets/card-images` | 1 |
| 9 | 8 of the last 60 workflow runs were failed CI runs; the last ones were tests the local loop does not run | `gh run list` | 1 |
| 10 | `wrangler@latest` runs with the Cloudflare token; actions are pinned by tag, not SHA; `main` has no branch protection; Dependabot security updates are off | workflows, GitHub API | 1 |
| 11 | The release script exists only in the ignored `build/pilot/`, and it does not wait for Regression | `ship.py` | 1 |
| 12 | The web version has no service worker: it needs a connection and downloads about 3.7 MB | live site | 4 |
| 13 | CPU bench report is from v0.103.0 | `docs/reports/cpu-bench.md` | 3 |
| 14 | Animations run up to 3.8 s behind the board (desktop, v0.259.0) | `roadmap-open.md` | 2, with phone data |
| 15 | Spirit-only effects: a few readers (conditions, CPU scoring) still count Ultimates; Eternal only | `roadmap-open.md` | 4 |
| 16 | Repo is about 1 GB on GitHub: `index.html` (6 MB) is in 1,507 commits | `git log` | 4 |
| 17 | Local clone: 1.7 GB `.git` with 287 MB garbage, 494 MB `build/`; 124 remote branches, about 108 merged | `git count-objects` | 4 |
| 18 | Old PR 20, one-off workflows (Flavor refresh, Saga60), nightly run of the paused `wip/lane-k` | GitHub | 4 |
| 19 | `roadmap-open.md` (98 KB) has outdated lines (it says the repo is private); the Next line in CLAUDE.md is very long | docs | 1 |

## Phase 1: alpha preparation (one release, then feature freeze)
1. Correctness: findings 1, 2 and 3, each with a test that fails first. Add a test that every listed ready-made deck is legal.
2. Start-up: build the CPU deck list when Play opens; load the card of the day text after the loading screen is gone (never during the logo). Measure again before any larger change. Add the start time to the Report file.
3. Copy with full slots: check for a free slot first and wait for the message.
4. Testers: a Report file that works without GitHub (save or share from the phone), a short "How to report" text, "Preview" label on Eternal, also with Random.
5. Honest docs: README images and network lines, `roadmap-open.md`, CLAUDE.md Next line.
6. Safety: pin `wrangler` and actions; move the release script to `tools/` and make it wait for Regression; add the often-failing tests to the loop.
Gate: CI and Regression green, the owner's phone check passed.

## Phase 2: alpha test
Bug fixes only, no new features. Order: crash or stuck match, wrong Standard rule, wrong card, display, wishes (noted for later).
Exit: at least 5 testers, at least 3 phone models, and 7 days in a row with no open crash, stuck match or wrong Standard rule.

## Phase 3: v1.0
- Phase 2 exit reached; no Standard card with an open finding; no open Standard rule row.
- New CPU bench on the release build: no timeout or error, and Hard beats Normal and Normal beats Easy outside the noise.
- Name decision applied, README links and screenshots back, release notes, tag.

## Phase 4: after v1.0
- Eternal ready-made decks one by one, starting with SD03, SD17, SD18 and SD29 (7 partial cards each). About 10 minutes a card was measured on 2026-12-24, so all 12,125 partial cards are not a v1.0 goal.
- Offline web version, animation backlog, Spirit / Ultimate rest, Imagine Braves, CSS consolidation.
- Stop tracking `index.html` (deploy, release and tests depend on it). Rewriting old history needs a force-push and is excluded.
- Cleanup of merged branches, old workflows and local garbage after the owner's yes; `wip/lane-k*` and `parked/*` stay.

## Comparison with bs.quensonwai.com (2026-12-24, v1.19.1 there)
Seen as a guest: lobby, card pool, ban lists, deck builder, about 25 s of one match on PC and one phone screenshot. Older notes than 1.19 were not read, and the correctness of its card effects was not tested.

| Topic | There | Aeterna v0.269.0 |
|---|---|---|
| Playing people | Live rooms (61 Eternal rooms at one moment), room codes, watching, chat, timers, optional undo | Rooms, codes, accounts and watching exist in `apps/server` and `13i` / `13j`, not hosted; no chat, timers, public room list or undo in a match |
| Playing alone | No CPU opponent seen | CPU, daily puzzle, review, tutorial, offline file |
| Standard cards | 800, with 26RSD11 / 26RSD12 / 26RCB02 (the last two on sale 2026-12-26) | 787 since v0.270.0 (674 before; the three sets were missing), also in `data/sources/official-fields.json` |
| Eternal | Up to BS39 (5,714 cards), rooms per era with that era's official ban list | All eras playable, most cards partial; one current ban list |

Order to adopt (1 done in v0.270.0; the detailed plan is `surpass-plan.md`):
1. **The three missing Standard sets**, before the alpha: v1.0 means "Standard complete". Next set: 26RBS04, 2027-01-23. Add a check that lists official sets missing from the game.
2. **Online rooms**: ready to host since v0.271.0 (`docs/online-guide.md`, owner's steps). What follows: `surpass-plan.md`.
3. **Era formats for Eternal** (BS01 up to a chosen era, with its ban list): smaller card pools, so an era can be completed one by one.
4. **Smaller things**: link to the official page and the Japanese text on a card.

## Owner decisions (default when nothing is said)
| Decision | Default |
|---|---|
| v1.0 scope | Standard complete; Eternal stays "Preview"; online play against friends once the owner has hosted it |
| Name and address in the alpha | Keep the codename and the current address. The original names plus official art on a public site raise the takedown risk; a new address loses saved decks unless testers use Backup |
| Official art on the public site | Keep it for the alpha; decide again before v1.0 |
| Card order after v1.0 | Eternal ready-made decks first (changes order S-0528) |
| Merged branches | Keep |

## Message for testers (Indonesian, send after phase 1)
> Halo! Saya lagi alpha test Aeterna, simulator kartu buatan fans, gratis dan tanpa instal. Buka https://aeterna-experiment.pages.dev di HP atau PC. Tolong mainkan 3 pertandingan format Standard (boleh pakai tombol Random Legal Deck). Kalau ada yang macet, salah, atau membingungkan: tekan Report di layar hasil, lalu kirim filenya ke saya bersama tipe HP dan screenshot. Ini masih versi uji, jadi simpan deck lewat Backup.
