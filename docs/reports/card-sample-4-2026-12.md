# Fourth random sample and the copied cards, December 2026

Sample: `data/kb/card-sample-4.json` (seed 20261228, drawn from the complete cards that were in none of the three earlier samples), read against the official text.

## Result: 98 right, 2 wrong (22, 13 and 3 before)

| Card | What was wrong | Same mistake elsewhere |
|---|---|---|
| BS03-143 | "This turn, when your Crush Spirit attacks ..." reached only Spirits already on the Field, not one summoned after the Magic. | BS06-102, BS10-113, BS12-077 |
| SD59-RV001 | The card held the text and effects of another card with the same name. | See below |

## The copied cards

The report of the full reading (`card-scan-2026-12.md`) said that every older complete card had been read. That was not true for one group. An old product import (a tool that has since been removed) filled starter deck, promo, collaboration and Revival cards by copying a card **of the same name**. The copy had the wrong text and effects that agreed with it, so nothing looked wrong inside the repository.

- About 420 complete cards had no official text in the repository. The official page of 392 was read; the other 28 have no page (reprints with a double number; they were compared with their original card).
- **About 110 of them were wrong**, most of BSC22 among them. 23 of these are now marked partial ("!"), because one printed sentence does not run yet: a smaller number of complete cards, but an honest one. 87 more partial cards had a copied text and now show their own.
- The official texts are now in `data/sources/official-extra.json`, so the automatic checks cover these cards too.
- Two-sided Rebirth cards: the official parser returned the back side. All ten complete ones were read again on both sides. **Nine could flip without the printed number of counters**; that and "only one Rebirth can be used at a time" are corrected.
- About 5,100 partial cards still have no official text in the repository. Such a card is compared with its official page before it can become complete (`docs/ai/lane-k-rules.md`).

Tests: `tests/unit/card_sample_7.test.mjs`, `tests/unit/card_sample_8.test.mjs`.
