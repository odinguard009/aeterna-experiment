# How strong are the decks of Auto Build?

Measured 2026-12-26 for v0.281.0 with `tools/auto_deck_bench.mjs` (GitHub workflow "CPU paired bench", `vs=autodeck`, 24 Key Cards per shard, run 51898372741). Both sides are played by the CPU against the official ready decks of the game. 9,216 games, no error, none unfinished.

Decks compared for the same Key Card:
- **auto**: Auto Build, style Balanced, no wishes. The official recipes that hold the Key Card were hidden from it, or it would only copy the answer.
- **naive**: Key Card plus random legal cards of its colour in the usual 24-27 / 4 / 9 shape.
- **recipe**: the official recipe that holds the Key Card.

The Key Cards are split in two halves. The weights were chosen with an eye on half a; **half b is the result to trust**.

| Wins against the ready decks | auto | naive | official recipe |
|---|---|---|---|
| Standard, Key Card from a recipe (half b, 15 keys) | **49.0%** [44-54] | 32.3% [28-37] | 52.1% [47-57] |
| Standard, any other Key Card (half b, 48 keys) | **51.6%** [47-57] | 33.3% [29-38] | |
| Eternal (half b, 96 keys) | **55.5%** [52-59] | 45.2% [42-49] | |
| All keys: Standard recipe / Standard other / Eternal | 50.0 / 53.1 / 54.2% | 32.7 / 33.3 / 46.2% | 52.1% |

In Standard the difference to the official recipes is inside the error range; the recipes are still a little ahead. The brackets count games, not Key Cards, so with only 15 keys in the first row the real uncertainty is larger.

## The way there
Eight sets of weights were played. The first one won 38-42% (Eternal: worse than the naive deck). What helped, in order: enough cheap Spirits to begin with (13 of cost 3 or less), a lower average cost in Eternal, less trust in mere family ties, fewer cards with high core costs.

One set was refused although it won more in Eternal (57.9% on half b): the share of cards of the Key Card's own family fell from 54% to 32%, so the deck was no longer about the Key Card. A set between the two won within the error range of the chosen one (57.2 / 53.4 / 53.4% on half b) and had 43%; the chosen one stayed.

## Do the wishes work?
60 Key Cards per format, one wish changed at a time (mean of all decks):

| Wish | Standard: less / none / more | Eternal: less / none / more |
|---|---|---|
| Magic cards | 3.0 / 5.8 / 11.7 | 3.0 / 6.0 / 12.0 |
| Nexus cards | 1.8 / 4.7 / 9.3 | 1.3 / 4.5 / 9.9 |
| Average cost | 3.4 / 4.1 / 4.9 | 2.6 / 3.6 / 4.5 |
| Brave cards | none in the pool | 0.2 / 1.8 / 3.9 |
| Cards of the chosen family | 48% -> 65% | 38% -> 80% |

Styles against Balanced in Standard: Fast Attack costs 3.5 instead of 4.1 on average, Big Spirits 4.9; Control has 20% more removal, Defence 18% more protection. Deck Out needs a blue Key Card (16-37 cards that discard the deck); for other colours the page says so. The check found two weak wishes, both corrected: "more Nexuses" could lower the number, and a second colour was often not played at all.

440 random requests (style, colours, amounts, size, cards that must or must not be in): every deck legal, no wish of the hard kind broken.

## Limits
- The CPU plays these games. How a person fares with a deck was not measured.
- Only the Balanced style was played; for the other styles the contents were measured, not the wins.
- The opponents are official ready decks, not tournament decks.
