One line: since v0.232.1 a pack card is parsed on its first read, so start-up code must never read `CARDS[id]` for every id; use `TOKEN_IDS` / `PACK_IDS` for counts and lists.

Measured 2026-11-11 (product file, phone viewport, CPU slowed 4x): 3.5-3.8 s before, 2.6-3.1 s after; 14,405 of 15,561 cards unparsed after load. Two Home-screen lines (`MK_TILES` Library count, `cardOfDay`) filtered on `CARDS[id].token` and parsed the whole pack; with only the lazy getters in place the start-up was slower than before (3.9-4.6 s), because every getter ran anyway.

How to find such a reader: put a stack counter at the top of `packCardNow` (`packages/engine/src/core/03-imported-cards.js`), build, open the page, read the counter; the top entry is the function that walks the pack. Budget test B13 (CI only) and LZ-01 guard the result.
