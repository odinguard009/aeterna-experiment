# Second reading of the complete cards, by kind of clause, December 2026

The second sample (13 of 100 wrong) showed that reading card by card misses the same kind of mistake again and again. So every complete card was compared a second time, one kind of clause at a time: a script lists the cards whose text has the clause and whose data does not (or the other way round), and each listed card was read.

Compared: the step and the turn in the text heads, level brackets, printed numbers, families, colours, "once per turn", "can" against automatic, "by an opposing effect", "(Can't Stack)", "can't be prevented", "besides this Spirit", deck bottom, Trash and Reserve moves, zones (Hand, Trash, Mirage).

## Found and corrected (34 cards changed)

| What was wrong | Cards |
|---|---|
| Effects in the Hand, the Trash or a set Mirage that answer a summon never worked in a real match: the engine asked only the cards on the Field. Four of the five had a test that called the trigger by hand, so it passed. | BS55-036, BS69-026, BS71-054, BS74-027, BSC48-021 |
| "When your Spirit is summoned" also answered an Advent, which is not a summon. It is now a summon only; the cards that print "summoned/advented" say so in their data. | 37 complete cards with a summon-only text (engine), 18 with their data changed |
| "(Your Main Step)" cost help also worked in other steps. | BS23-046, BS24-014, 26RBS03-082, 26RBS03-083, 26RDB01-030, 26RSD02-009, 26RSD04-009, SD33-001, SD42-001 |
| "Unless they pay two costs": one core was enough to block, and cores on the Field did not count. | 26RDB01-X06 |
| A step or turn limit was missing. | BS73-CX02, BS74-001, BS75-008 |
| "Including Soul State" was not read for the Grandwalker condition. | BS69-049 |

## Checked and left as it was

Core Charge once per turn (six older Grandwalkers) and its limit of six or five cores (BS46-XX02, BS50-CP01) look like mistakes next to the shortened text, but the official text prints both limits in brackets after the target. All 44 kinds of bracket notes in the official texts were compared with the data after that: no difference.

## No longer counted as complete (2)

BS72-066 and BS74-067 print "not counted in the number of Braves your Contractor Nuadha can be combined with". The engine allows one Brave per card, so this line does nothing. The cards stay playable, with the "!" mark.

## Not covered

- Cards without a Japanese text in the repository were compared with the English text only where the script could read it.
- A script finds a missing condition; it does not prove that a present one is right. The third random sample measures that.
