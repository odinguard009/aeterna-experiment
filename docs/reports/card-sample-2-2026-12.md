# Second audit of 100 random complete cards, December 2026

Sample: `data/kb/card-sample-2.json` (seed 20261226, drawn from the 2,921 complete cards that were not in the first sample). It was taken after every complete card had been read once (`card-read-2026-12.md`). The expected values were written from the official text, then each card ran in the real engine: `tests/unit/card_sample_5.test.mjs` (cards 1-50) and `card_sample_6.test.mjs` (51-100).

## Result: 87 right, 13 wrong

The limit for new card input was at most 2 wrong, so **the sample did not pass**. The first sample had 22 wrong. All 13 are corrected, and so is every other card with the same mistake: 64 cards in all.

| Sample card | What was wrong | Same mistake elsewhere (also corrected) |
|---|---|---|
| 26RSD08-008, 26RDB01-X05 | printed Legacy, but could not be used with it | 26RBS01-119, 26RCB01-X06, 26RDB01-014 -029 -032 -X02, 26RSD01-013, 26RSD08-009 -X01 -X02 |
| 26RSD08-008 | the "Then, draw" part waited for the first part to succeed | none |
| BS33-001 | the extra symbol also counted outside your Main Step | BS13-003, BS41-RV001 |
| 26RBS03-093 | its Flash use blocked the once-per-turn Main effect | none |
| BS73-024 | "their LV cost can't be changed" was missing | none |
| BS64-002 | kept three cores; the Japanese text says two | none |
| BS63-001 | did not see the named card under a pre-advent stack | BS66-042, BS67-025, BS76-002, SD67-008 |
| 26RBS03-079, 26RDB01-049 | "can't be targeted by Magic" also stopped Magic that targets nothing | 26RCB01-X07, 26RCB02-053, 26RBS01-119 |
| BS03-017, BSC22-128 | "a Spirit" offered only opposing Spirits | BS01-024 -036 -090 -112 -129, BS02-006, BS17-013, BSC22-024 -036 -090, BSC45-008 |
| BS17-002 | +2000 stayed when the Burst was gone | none |
| BS39-060 | answered only attacks when your Life was reduced, not opposing effects | 21 more "Life is reduced" cards, both directions |

## Limits
- A card counts as right when the cases in its test passed. A few tests check the effect data only, because the case is hard to set up (BSC22-037, part of 26RBS02-010).
- The CPU picks the opposing side for "a Spirit" cards; only a human is offered their own.
- One reading of all cards still left about one card in eight with a mistake, mostly in rare cases. Expect a similar share among complete cards that neither sample held, minus the patterns corrected here.

## Next
Read the complete cards outside both samples again, this time by clause type instead of card by card, then draw a third sample. New cards wait until a sample has at most 2 wrong.
