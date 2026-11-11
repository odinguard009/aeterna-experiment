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

- 2026-11-11: `CLAUDE.md` rewritten (12.8 KB to 8.6 KB, of which about 3 KB is the Next line). Removed as rules: "Sonnet 5.5 with the Opus advisor" (the owner picks the model per session; the advisor tool is not available in a Fable session), the long Session form / Bundling text (replaced by a short "Work form" bullet), "Test first" (replaced by "a new mechanic gets a test, a fixed bug gets a test that fails without the fix"), the chain / auto / Stop guard paragraphs (one "Owner switches" bullet that points to `docs/ai/next-session-prompt.md`; the switches themselves are unchanged), the seven Lane K pointer bullets (one "Lane K" bullet; `docs/ai/lane-k-rules.md` stays). Added: the goal in the owner's words, "No subagents", "Honest status", and the reuse / add-a-field / generic-action rule for new mechanics. Why: the owner asked for a shorter, less prescriptive file, and several bullets described a way of working that no longer applies.

- 2026-11-11 (evening): model rule set by the owner: Opus 5.5 high for ordinary work, Fable 5.2 as the advisor and for heavy work (memory `docs/ai/memory/feedback-model-policy-claude.md`). Why: Fable for everything used the usage limit too fast.

## Lane K measurements (2026-11-11, before any change)
- Library: 15,561 cards in `data/cards`, 2,959 with `fxComplete: true` (the README count 2,936 comes from `card-counts.json`), 12,589 partial with 45,894 residual clauses. Partial by type: Spirit 8,659, Magic 1,356, Nexus 1,337, Brave 847, Ultimate 389. Residual clauses per partial card: 1 clause 970 cards, 2: 3,594, 3: 2,000, 4: 2,090, 5: 1,637, 6: 1,426, 7+: 866.
- Pace of one session: 1,503 complete on 2026-10-30 18:22 to 2,690 on 2026-11-04 00:00 (about 1,190 in five days, 10-20 cards per working hour); 2026-11-04 to 2026-11-10: +246.
- The engine vocabulary is 339 actions, 108 conditions, 70 triggers, 95 static flags at schema 583: about one schema bump per five complete cards. The wall is engine mechanics, not unwritten JSON (the A2 pilot of v0.80.0 found the same: 1 card per 100k tokens with JSON-only agents). Many actions are one-off (`DESTROY` alone reads 40 fields), so each new card tends to need new code.
- All Grandwalker groups together hold 2,774 distinct open cards; the small groups next in the queue: Morrigan 1 open (BS75-CP05), Yamato Takeru 35, Lugh 27, Ra-Harakhti 32, Brigit 27, Huracan 40, Kinich-Ahau 27, Tezcatlipoca 31, Chronos 28, Parvati 43.
- Conclusion for a single session: a jump in the count needs mechanics that are generic (one selector + count + filter shape reused by many cards) instead of one action per card, and work ordered by Grandwalker deck so a finished group is a playable deck.

## Audit findings (2026-11-11, main session only)
- **Regression red since 2026-11-09 (479243a0), three Python parts:** all three were test problems, not product bugs. (1) The suites' scripted human answers a prompt with its first button; since Manual payment became the default that button is "Auto" and the match never moves (`seed_replay` 14/15/16/22, `card_image_strips` 26). Fixed in `tests/make_fixtures.py`: the Python test copy pays automatically, like the Node test copy. Run 42982007070 after that fix: parts 1 and 3 green. (2) `legacy/magic_flow` clicked "Reserve +", which is disabled since the payment dialog opens prefilled (v0.226.0); fixed in the test. Both reproduced locally with Node twins of the failing steps (Python Playwright is not installed here, so the Python suites run only in the Regression workflow).
- **`cpu-bench` crash (exit 134):** gone since a6baa609 (larger heap); a local run of 240 matches finished in 323 s with 0 errors and "same or better than the baseline". Heap grows to about 900 MB between garbage collections and falls to 17 MB after one, so it is garbage, not a leak.
- **Player-view audit with a bot through the real UI** (`scratchpad/audit/play.cjs`: taps hand cards, answers every dialog, Next): five matches, PC 1366x768 Standard Manual, phone Pixel 7 Standard Manual, small phone 360x640 Standard Auto, PC Eternal Auto, phone Eternal Manual. No page error, no console error, no stuck engine state in any of them; load to `window.BS` 1.1-1.5 s here; JS heap 69-82 MB after a match; one long task of 0.8-1.05 s per match (start-up), otherwise none above 200 ms. The bot does not attack or block well and lost every match, so attack, block, Flash and Burst prompts were seen less than summon and payment prompts.
- **Fixed:** on PC the "Your Hand n" / "CPU Hand n" tag covered the second Nexus card when a side has two or more Nexuses (0c5dbc37, test X1-NX).
- **Seen, not changed:** (a) the step banner ("MAIN STEP") slides over the hint line under the step bar for about a second on the phone; (b) the stepper buttons of the "Place cores" dialog have uneven slanted borders on the phone; (c) effect text in the "Order Pending Effects" sheet is cut after three lines without an ellipsis; (d) with Manual payment a summon takes three dialogs (card, pay, place cores) - the owner chose Manual as the default on 2026-11-09, so this stays.
- **Not audited:** card art (Fandom images are blocked here, every card shows the generated placeholder), sound, real touch feel, the online screens, Tag Battle and Gauntlet beyond their entry on the Play page.

## Plan and status (serial, one session; reordered by player impact per hour)
1. **Phase 1 - trust in the checks (v0.229.1):** Regression green again, the hand-tag fix, the shorter `CLAUDE.md`. Status: fixes pushed, Regression re-run dispatched.
2. **Phase 2 - Lane K, deck by deck:** Morrigan's last card (BS75-CP05), then Yamato Takeru (35 open), Lugh (27), Ra-Harakhti (32), Brigit (27) ... in queue order; every new mechanic generic (`match` / `n`), a test per card, `card_verify.py` read of text against JSON before a card is marked complete. Release per finished deck.
3. **Phase 3 - CPU:** state snapshot + one-turn lookahead, measured with `cpu_smart_bench` (target 60% against the legacy CPU in both formats).
4. **Phase 4 - feel and look (D, E):** the three polish items above first, then attack / destroy / summon feedback and sound.
5. **Phase 5 - player features and infrastructure (F, G):** per-card Rule button, engine-verified quiz, lazy card parsing (file size, start-up long task), test time.
6. **Phase 6 - online (H):** decisions and prerequisites in docs only.

## Lessons (one file each in `docs/ai/lessons/`, one line here)
- `docs/ai/lessons/destroy-match-ignores-bounds.md`: in `DESTROY`, `match` / `ultimate` make the engine ignore sibling `bpLe` / `costLe`; put the bound inside `match` and behaviour-test new shapes.
