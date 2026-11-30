# Card text audit: review of the flagged cards (2026-11-30)

`python3 tools/card_text_audit.py` flags a complete card (definition of tools/card_counts.py) when a number in its printed text is not in its
effect data, when a printed Burst has no burst data, when the card has no effect data at all but the text has an effect clause, or when a
number in the clause an effect is tied to (`raw`, tools/effect_raw.py) is not in the effects tied to that clause. The flagged ids are the
ratchet `tests/card-text-audit.json`; a new flag fails the test, a fixed card shrinks the file with `--write`.

## What was reviewed by hand (this session)
| Card | Finding | Action |
| --- | --- | --- |
| SD33-010, SD33-014, SD06-013, SD22-016, SD25-006 | a printed clause or Burst is missing from the data | set partial with a residual (earlier commit) |
| SD19-001 | marked complete but the data has no effect at all, the note says "vanilla card" while the text has two clauses | set partial with a residual (not counted complete before, count stays 3,248) |
| BS08-069 | the action DESTROY_OPP_DOWN_TO_OWN already needs two or more own Spirits | false positive |
| BS75-CP01, BS76-005, BS76-008 | no effect data, `fxComplete` is not true | not counted complete; they stay flagged as a reminder, nothing to change |
| 20 per-effect flags (BS06-006, BS14-009, BS24-007, BS53-030, BS61-004, BS68-037, BS69-067, BS75-X02, 26RBS02-013/066/068/069/086/X18, 26RBS03-X13, 26RCB01-021/059, 26RDB01-020/053, 26RSD07-005) | the tie picked a neighbouring clause (an ACTIVATE or AWAKEN effect tied to a BP clause), a count written as repeated actions or as `counterGe` one higher ("ten or less" = not 11 or more), or a number the card keeps in another effect | no card change; reading each one found no missing clause |

## Limits
- The numbers check cannot see a wrong target, a wrong zone or a wrong timing; it also cannot see a clause that the data replaced by a card-level flag.
- The clause tie is a heuristic: 2,717 of 4,609 effects are tied (59%); statics and compound clauses stay untied on purpose. A wrong tie
  makes a false flag, never hides a real one, because untied effects are skipped, not accepted.
- The "unmatched clause" idea (a paragraph no effect covers) was tried and dropped: 1,225 complete cards would be flagged, nearly all
  because the engine runs the clause through a card-level field (Clash, High Speed, symbols, mirage), so it is not a usable signal.
