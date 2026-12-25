# Third random sample: 100 complete cards, December 2026

Sample: `data/kb/card-sample-3.json` (seed 20261227, drawn from the 2,871 complete cards that were in neither earlier sample). Taken after the full scan (`card-scan-2026-12.md`). Every card's data was read against its official Japanese text (English where the repository has no Japanese text), and the engine code of each action that was in doubt was read too.

## Result: 97 right, 3 wrong (first sample 22, second 13)

| Card | What was wrong | Same mistake elsewhere |
|---|---|---|
| BS55-041 The Six Heaven General | "All your Six Heaven Spirits are unaffected by opposing Nexus effects" also protected Nexuses with that name. | An engine fault: every "all your X Spirits" protection, level or symbol effect also reached Nexuses with the same colour or family (about 30 cards, for example BS05-032 and BS34-035). Fixed once in the engine: such an effect reaches a Nexus only when its match names the type. |
| BS02-097 Nature Forces | "Every core from your Trash" left the Soul Core there. | BS04-089, BS01-113, BS06-084; also "all cores" of the opposing Reserve (BS01-103) and of Nexuses (BS02-095, BS03-122). |
| BS12-003 The ArmoredDinoman Gaston | "Destroy an opposing Spirit/Brave" could not pick the Brave of a Brave Spirit (official Q&A: it can, when the Brave Spirit's BP is low enough). | None found. |

All are corrected and tested in `tests/unit/card_scan_old.test.mjs`. The limit for new card input is 2 wrong of 100, so a fourth sample follows.
