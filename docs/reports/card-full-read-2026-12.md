# Fifth random sample and the reading of every complete card, December 2026

Sample: `data/kb/card-sample-5.json` (seed 20261229). Result: **2 of 100 wrong** (22, 13, 3 and 2 before): BS05-018 (colours typed in capitals, so nothing was unblockable) and BS71-CX03 (Core Charge, LV2 cores).

The owner then asked for certainty instead of samples: **every complete card was read one by one against its official text** (Japanese where the repository has it), 22 parts. Each doubt was checked in the engine before a change.

## What was wrong

| Pattern | Cards |
|---|---|
| A name part missed or caught cards, compared with the official Japanese names | BS08-075, BS13-080, BS31-041, BS31-112, BS34-031, BS34-075, BS41-083, BS41-RV001, BS42-014, BS43-061, BS48-041, BS55-008, BS55-061, BS55-069, BS64-002, BS66-RV001, BS69-014, BS71-NX03, BS72-017, BS75-001/002/003/008/011/043, BSC19-013, BSC22-CP03, BSC50-007, CB26-001, CB26-006, CB28-RV004, CB28-RV005, PB17-X02, PB39-RVX02, SD26-002, SD57-003, SD67-008, X13-10, 26RCB01-008, 26RCB01-011 |
| "Refresh N Spirits" refreshed one: the number stood in a field nobody read. The engine refuses that field now | BS40-086, BS69-090, BSC45-087, 26RBS01-053, 26RBS01-101, 26RSD04-X01 |
| "Your / an opposing Spirit" also answered an Ultimate | BS38-RV029, BS46-RV001, BS60-021, BS69-006, BS69-030, BS71-058, BS76-050, SD32-X02 |
| An effect or its number was missing or different | BSC22-072, BSC48-CP03, BS69-042, BS75-062, CB34-RV011, BSC45-034, BS50-CP01, 26RCB02-018, 26RDB01-051, BSC48-016 |
| Condition, step, "can't stack" or level | SD29-008, SD43-RV001, BS35-035, BS43-RV005, BS46-037, BS66-067, SD32-005, BS68-CX03, BS74-034, BS74-AX03, BSC50-002, 26RBS02-092 |
| Who can take the Brave | BSC16-030 (a Diva), BS37-073 (Left Cost 4, Right Cost 5) |
| Printed fields | BS51-086 (family), SD03-002 (reduction), LV2 cores of Nexuses, the keyword labels of 427 cards |
| Timing | BS72-078 worked only at the start of the opposing Attack Step; now in any Flash of it |
| Cost | BS16-078 asked for the cost of a Burst summon. Official Q&A: a Burst before block icon 2 that says only "summon" is free |

One mistake was in the engine: a filter key of a static effect that the parser did not know was dropped without a word, so SD29-008 raised every Spirit. Test R1-22 compares the effects of every complete card with what the engine loaded; there was no second case.

"Cards can't be discarded from a Deck" now also stops Crush and the discard of Rumble.

## Doubts that were right as they are

Maximum values in brackets (BS60-066, BS69-NX01, BS72-068, 26RSD10-009), "once per turn" of Invoke effects, triggers that already skip Ultimates by their text, "can't be blocked by Spirits" (an Ultimate may block), flags that never stack.

## Limits

- This was reading plus engine checks of the doubts, not a played match for each card.
- BS76-002 keeps a known small difference in a name list.
- Partial cards ("!") were not read. About 5,100 of them have no official text in the repository yet; each is compared with its official page before it becomes complete.

Tests: `tests/unit/card_sample_9.test.mjs`, `tests/unit/card_read_1.test.mjs`.
