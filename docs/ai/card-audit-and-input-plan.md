# Card input plan, BS60 and later (2026-12-25)

The audit half of the first plan is done: five samples (22, 13, 3, 2, 2 wrong of 100) and a reading of every complete card (`docs/reports/card-full-read-2026-12.md`). This is the plan for new cards, with what the audit taught. The first plan is in git history (v0.276.0).

**Goal:** complete the cards first printed on or after 2022-05-28 (order S-0528, `lane-k-rules.md`), a release at every +100 complete cards, v0.278.0 first (v0.279.0: 124 more, 3,681 in all; v0.280.0: 111 more, 3,792).

## Where it starts (measured 2026-12-25)

- 3,471 open cards in scope. Length of the open text: 77 up to 170 characters, 208 up to 250, 1,346 up to 400, 1,824 longer; 16 wait in the ledger for a mechanic.
- Official Japanese text in the repository for 1,769 of them; the official pages of 1,590 more are read and go in with the first batch. 112 have no page yet (most of BS77, some Revival numbers) and wait.
- Compared with those 1,590 pages, the numbers of 2 cards were wrong (corrected). 13 BSC47 cards first looked wrong too, but they are two-sided (Rebirth) cards and the reader had taken the back side: our numbers were right. A twin of a card is found by its Japanese text; English texts of twins differ.

## What went wrong before, and the gate for it

| Mistake found in the audit | Gate |
|---|---|
| Text and effects copied from another card of the same name | the official record is in `data/sources/official-fields.json` or `data/sources/official-extra.json`, and type, cost, levels, symbols agree |
| A name part read in the English name | the list of cards that match is compared with the official Japanese names |
| "Spirit" also hit an Ultimate; "a Spirit" was only the opponent's | read the Japanese noun; test with an Ultimate and with a card on the other side |
| "Then" waited for the first part; "you can" was not asked for each part | one step per sentence |
| Level, step, "can't stack" or "once per turn" missing | each bracket of the text is ticked off |
| A field the engine does not read ("n" for "count") | `fx_validate` and the test that compares raw and loaded effects (R1-22) |

## One batch (10 to 20 cards)

1. **Pick** cards that share an effect or a missing field: `k_sweep.py twins`, then `list` (shortest first), `demand` for the next mechanic (5 or more cards).
2. **Read** the Japanese text and the official Q&A. Correct the English text when it differs.
3. **Write** the patch (`card_worksheet.py --draft`), an existing action first, then a field, a new action last; apply with `k_sweep.py apply`.
4. **Test** what is new in the engine: once where it works, once where it must not. A card built only from proven parts needs the parsed effect read against the text, no own test.
5. **Second reading** of the parsed effects against the Japanese text, clause by clause, after the whole batch is written.
6. `bash tools/card_batch.sh ID...`, commit, push. CI runs everything.

## Release at +100

25 of the new cards, drawn at random, are read again and run in the engine. One wrong card: all 100 are read again. The CHANGELOG names the result, also a bad one.

## Stop rules

- A card that fails twice is recorded as blocked with its reason.
- A mechanic for one card that needs more than one new field is written down (`skip`), not built, until the easier cards are done.
- A card without official text stays partial.
