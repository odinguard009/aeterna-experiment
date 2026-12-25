# Audit of 100 random complete cards, December 2026

Plan: `docs/ai/card-audit-and-input-plan.md`, Task 2. Sample: `data/kb/card-sample.json` (seed 20261225, drawn from 3,018 complete cards with effect data). The expected behaviour below was written from the official text **before** the effect data was opened.

## Batch 1: expected behaviour (cards 1-25)

| ID | Expected | Must not happen |
|---|---|---|
| BS26-046 | needs an own Spirit of cost 1+; LV3-5: own Ultimate cards of printed cost 7 or less ignore their summon condition, own Ultimate symbols also count as Red; LV4-5 attack: Ultimate Trigger, on a hit draw 2 | no draw at LV3 or on a miss; a cost 8 Ultimate keeps its condition |
| 26RCB01-022 | summoned: may show one ZEZTZ card and put it under the deck, then draw 1 (2 after Form Change); LV2 attack with True Release: destroy one opposing exhausted Spirit of cost 3 or less | no draw without a ZEZTZ card or when refused; refreshed or cost 4 is not hit; nothing at LV1 |
| BS06-102 | Main: this turn, each time an own Spirit's attack reduces the opposing Life, 2 cores from the Void to the Reserve; Flash: one Spirit +3000 this turn | no cores next turn |
| 26RSD10-010 | deployed: with 3+ exhausted opposing Spirits, 1 Void core to the own Trash; LV2, either Attack Step: when an own Abyssen Spirit is destroyed, may exhaust this Nexus, then exhaust one opposing Spirit of cost 4 or less | nothing with 2 exhausted; nothing at LV1, outside the Attack Step, for another family, or when already exhausted |
| BS12-076 | Flash: destroy one Brave combined with an opposing Spirit | the Spirit stays; an own Brave is not hit |
| 26RSD10-002 | LV2 destroyed: may put one Hand card under the deck, then send out one "Swordish" Token | nothing at LV1, with an empty Hand, or when refused |
| BSC42-007 | destroyed: may summon a Purple Spirit of cost 5, 6 or 7 from the own Trash for free; LV2 attack: draw 1, then with an own Purple Spirit 1 core from any opposing Spirit to the Reserve | cost 4 or 8, or not Purple, is not offered; no core without a Purple Spirit; nothing on attack at LV1 |
| 26RBS03-090 | Flash: exhaust one opposing Spirit with 1 core or less | a Spirit with 2 cores is not hit |
| BS19-086 | own End Step: refresh all own Green Spirits; LV2, own Attack Step: an own Winged Beast attacks, exhaust one opposing Spirit | other colours stay exhausted; no exhaust at LV1 or for another family |
| BS74-010 | Burst after an opposing When Summoned / Advents effect: destroy every opposing Spirit / Ultimate of 12000 BP or less, draw 2 if any was destroyed, then summon this card for free; may be opened at once when the Soul Core goes to the own "Contractor Ometeotl"; LV2-3 own turn with that Contractor: the opponent cannot end the Turn / Attack Step by effects | no draw when nothing was destroyed; 13000 BP stays |
| BS06-060 | summoned: exhausts itself; LV2-3 while exhausted: opposing Spirits are exhausted when summoned | not at LV1, not while refreshed, not own Spirits |
| BSC22-091 | LV2: all own White Spirits +1000 | not at LV1, not other colours, not opposing |
| 26RBS01-005 | LV2 with True Release: Clash while attacking | not at LV1 |
| BS33-083 | Flash: destroy one opposing Spirit each of cost 0, 3 and 5; 1 Void core to the Reserve per Spirit destroyed | a second Spirit of the same cost and other costs stay |
| BS39-052 | never exhausts; in Spirit form cannot attack or block; summoned: return one opposing exhausted Spirit to the Hand; combined left or right: on attack 1 Void core to the Spirit; combine condition cost 6+ | refreshed Spirits are not returned |
| BS30-051 | needs an own Spirit of cost 1+; LV3-5: own Fusion Beast Ultimates ignore their condition, Ultimate symbols of own Blue Ultimates also count as Blue; LV4-5 attack: Ultimate Trigger, on a hit 2 Nexus cards from the Trash to the Hand | not other families; does not lift its own condition; nothing at LV3 |
| 26RCB01-026 | summoned: reveal 3, one RYUKI Spirit with another name to the Hand, rest under the deck in any order | the same name, another family or a non-Spirit is not taken |
| BS04-114 | Main, only with an own Spirit of 2+ symbols: destroy any number of own Nexuses, the opponent destroys that many of their Spirits; Flash: a Spirit of 2+ symbols +5000 | cannot be used without such a Spirit; the opponent chooses |
| BS74-049 | Burst after an opposing effect increased the opposing Hand: summon for free; summoned, once per turn by name, with "Contractor Mitra" (also in Soul State): per 2 cards in the opposing Hand may put 1 Void core on own Spirits; when 2+ were put, may return one opposing Spirit / Nexus to the deck bottom | nothing without the Contractor; no return with 1 core; not twice a turn |
| SD19-007 | when battling: destroy one opposing Spirit of 3000 BP or less; with an own Ultimate also draw 1 | 4000 BP stays; no draw without an Ultimate |
| BS01-107 | own Life reduced by the opponent: draw 1; LV2 also 1 Void core to the Reserve | no core at LV1; not when the own side reduces it |
| BS76-060 | from the deck to the Trash by an own "Brahma" Grandwalker Nexus: may go to the Hand, once per turn by name; summoned: counter +1, then destroy one opposing Nexus without its effects; Nexus Brave, Contract Skill 3, Flash in either Attack Step: 3 cores from the Nexus to the Void, with "Contractor Brahma" (also in Soul State) one "Rig Avatar Dragon" Token | no token without the Contractor or with 2 cores |
| BS01-138 | Main: discard the whole Hand, then draw as many as the opposing Hand holds; Flash: one Spirit +3000 | |
| BS09-003 | attack: +2000; LV2, own Attack Step: all own Spirits with reduction symbols of 2+ colours +2000 | one-colour Spirits get nothing; not at LV1, not in the opposing Attack Step |
| BS26-079 | Flash: this turn attacks of opposing Brave Spirits do not reduce the own Life | attacks of Spirits without a Brave and effects of Brave Spirits still do |
