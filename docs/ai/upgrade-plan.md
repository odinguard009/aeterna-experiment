# Upgrade plan (owner order 2026-11-11)

One line: the working file of the big upgrade run; plan, status, decisions, rule changes and lessons live here so the work survives a context reset. Continue from this file, not from memory.

## Authority (owner, 2026-11-11)
The owner lifted every working limit in `CLAUDE.md`, the memory and `docs/ai/*` except the ones about actions that cannot be undone (deleting data, force-push to `main`, spending money). Rule changes are allowed; every rule change is listed under "Rule changes" below with its reason.
**Subagents are forbidden again (owner, same day, later message: "Saya larang anda menggunakan subagen").** All work is done serially in the main session; memory `docs/ai/memory/feedback-no-subagents.md`.

## Step zero: backup (done, verified)
- Source: `odinguard009/aeterna-experiment` `main` at `a6baa6094b38f908e0337687cffe67cca835d3bd`, version 0.229.0. CI run 42947250952 on that commit: success. `tools/session_start.sh` baseline loop: build ok, lint clean, 76 + 17 tests passed.
- The local clone was shallow (433 commits) and not sparse (`data/sources` present, 11 files); full history fetched (1,841 commits) before the push.
- Backup: branch `backup/pre-fable-v0.229.0-20261111` in `odinguard009/aeterna`, pushed in 24 fast-forward steps of 60 first-parent commits (one push of the whole history would have been a 736 MB pack; 1.2 GB of that is 1,211 versions of `index.html`). No existing branch was touched.
- Verified with a fresh `git clone --bare --depth 1 --branch backup/pre-fable-v0.229.0-20261111`: remote SHA `a6baa609...` equals local HEAD; `git ls-tree -r` lists 1,137 files on both sides and the two listings are identical (`diff` empty); `data/sources/` has its 11 files there.
- **Not done:** the tag `backup-pre-fable-v0.229.0`. Pushing a tag from this session type is refused (HTTP 403, the same refusal as creating a release by API). The branch is the backup; the owner can add the tag by hand if wanted.

## Rule changes
- 2026-11-11: subagents allowed by the upgrade order, then forbidden by the owner the same day. What happened: three audit agents (PC play, phone play, CI) and four Lane K worker agents in git worktrees were started in parallel; within minutes the account's 5-hour usage limit was hit and all seven stopped with HTTP 429 before any of them committed or reported anything. The worktrees were empty and are removed; the worker protocol file (lane-k-factory, added in a3c05f0e) is deleted again because it only made sense with subagents. Kept from that work: the measurements under "Lane K measurements" below.

## Lane K measurements (2026-11-11, before any change)
- Library: 15,561 cards in `data/cards`, 2,959 with `fxComplete: true` (the README count 2,936 comes from `card-counts.json`), 12,589 partial with 45,894 residual clauses. Partial by type: Spirit 8,659, Magic 1,356, Nexus 1,337, Brave 847, Ultimate 389. Residual clauses per partial card: 1 clause 970 cards, 2: 3,594, 3: 2,000, 4: 2,090, 5: 1,637, 6: 1,426, 7+: 866.
- Pace of one session: 1,503 complete on 2026-10-30 18:22 to 2,690 on 2026-11-04 00:00 (about 1,190 in five days, 10-20 cards per working hour); 2026-11-04 to 2026-11-10: +246.
- The engine vocabulary is 339 actions, 108 conditions, 70 triggers, 95 static flags at schema 583: about one schema bump per five complete cards. The wall is engine mechanics, not unwritten JSON (the A2 pilot of v0.80.0 found the same: 1 card per 100k tokens with JSON-only agents). Many actions are one-off (`DESTROY` alone reads 40 fields), so each new card tends to need new code.
- All Grandwalker groups together hold 2,774 distinct open cards; the small groups next in the queue: Morrigan 1 open (BS75-CP05), Yamato Takeru 35, Lugh 27, Ra-Harakhti 32, Brigit 27, Huracan 40, Kinich-Ahau 27, Tezcatlipoca 31, Chronos 28, Parvati 43.
- Conclusion for a single session: a jump in the count needs mechanics that are generic (one selector + count + filter shape reused by many cards) instead of one action per card, and work ordered by Grandwalker deck so a finished group is a playable deck.

## Audit findings
(filled by phase 0)

## Plan and status
(filled after the audit)

## Lessons (one file each in `docs/ai/lessons/`, one line here)
