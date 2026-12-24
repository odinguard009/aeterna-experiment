# Card audit, November 2026 (task C)

Method: card_audit_screen (removed in v0.269.0, in git history) compares the numbers and quantifiers ("each", "all", "up to", "every") in the printed text with the effect JSON.
Scope: all 408 cards of the ready-made decks (Standard and Eternal) were screened; 52 were flagged and read by hand against the effect JSON (first 18 earlier, the other 34 in this pass).
A second scan over every complete card looked for colour qualifiers that the effect data dropped.

## Result

| Checked | Wrong | Fixed | Downgraded |
|---|---|---|---|
| 408 screened, 52 read by hand, all complete cards scanned for dropped colours | 3 | 3 | 0 |

Fixed (data only, test `tests/unit/card_audit_1.test.mjs`):
- BS69-023 Medon: matched every Spirit; the text says Green only.
- BS69-030 Autolycus: triggered on every attacker; the text says Green only.
- BS18-032 Armadidragon: "also treated as Red" was missing.

## Misreading patterns

1. A colour word in a match ("Green Devotee/Concluser Spirit") dropped from the match. Scanned over all complete cards: the two above were the only hits.
2. "Also treated as <colour>" static missing. One hit (above).
3. "every/all" read once, "opponent" vs "all", turn/step conditions, "up to N": the screen found no mismatch in the 52 cards read.

## Not verified (honest limits)

- Fewer than 150 cards were compared line by line by hand; the rest rely on the heuristic screen, which cannot see a wrong target or timing.
- Cards with Form Change, summon-cost changes and Flash-summon rules (for example 26RCB01-X06 Para-DX, BS75-048 Vajdra-of-Magan, 26RDB01-042 Misty Lylebit) have no effect entry for those clauses; not checked whether another engine path covers them.
- No card was downgraded, so `docs/reports/card-counts.json` is unchanged.
