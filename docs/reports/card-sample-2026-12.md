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

## Batch 1: result (20 right, 5 wrong of 25)

Tests: `tests/unit/card_sample_1.test.mjs`. The other 20 cards passed every case in the table above that the tests run.

| ID | What was wrong | Same mistake elsewhere |
|---|---|---|
| SD19-007 | "opposing Spirit" also destroyed an Ultimate, because the card names Ultimates in another sentence | 14 more cards: P14-01, SD24-002, SD36-001, BS12-008, BS12-084, BS15-013, BS24-009, BS28-011, BS33-015, BS33-035, BS38-009, BS38-013, BS60-021, BS64-061 |
| BS74-010 | the end-of-step lock did not hold while an Ultimate attacked | BS74-052; BS46-RV001 had the opposite mistake (locked for other attackers too) |
| BS04-114 | "if you control a Spirit" counted an Ultimate | BS01-029, BS03-137, BS04-091, BS04-107, 26RBS03-028, 26RBS03-041, 26RBS03-X11, 26RCB01-013, P010 |
| BS76-060 | the effects of the destroyed Nexus still ran; a Contractor in the Soul State was not seen | Soul State: BS60-003, BS62-029, BS70-002, BS73-026, BS73-028, BS73-067, BS73-TX02, BS74-035, BS74-056 |
| 26RSD10-010 | the count of exhausted Spirits included Ultimates | 26RCB02-024 |

Found while searching for these patterns:

- Engine: `DESTROY` with `match` or `ultimate` ignored every other limit. BS60-003, BS08-002, BS08-007, SD29-013, SD29-015 and SD33-012 could destroy a Spirit of any BP.
- Engine: "return two Spirits" did nothing when only one was there; official Q&A BS06-094 and BS10-062 say an effect is carried out as far as possible (BSC19-036, BSC19-038, BS54-072, 26RBS02-046, 26RBS03-044).
- BS74-056 was protected on the Field; the text protects the set card. The old test K-1144 held the same misreading and was corrected.
- `tests/unit/effect_limits.test.mjs` now runs every targeting action of every complete card against a Spirit that breaks one limit.

## Batch 2: expected behaviour (cards 26-50)

| ID | Expected | Must not happen |
|---|---|---|
| SD18-006 | attack: Clash at LV1-2; LV2 draw 1 | no draw at LV1 |
| BS19-038 | no Deck of either side can be discarded; Enhance: own "refresh Spirits" effects refresh 1 more | |
| BS36-059 | never exhausts, no attack or block in Spirit form; right brave: when the attack reduces the Life, 1 more Life to the Reserve; left brave: on attack destroy one opposing Spirit of 5000 BP or less; both sides combine with cost 3 or less | not a 6000 BP Spirit, not an Ultimate; the other side's effect stays off |
| BS01-085 | block: +2000 | not on attack |
| BS40-002 | with the Soul Core: +4000 | not without |
| 26RBS01-054 | Amplify Leucomyst +1000; Invoke Flash while attacking or blocking, once per battle, 1 cost: +1000 per own Leucomyst Spirit; LV2 own End Step: may refresh | not twice a battle; not outside a battle; no refresh at LV1 |
| BS74-064 | discarded from the Hand by an own Scalostle effect, or milled by the own Contractor Nuadha: may be set for free once a turn, the Mirage already set returns to the Hand; set: own Contractor Nuadha cannot be destroyed by opposing effects, and own destroy effects ignore the protection of opposing Spirits / Ultimates of cost 4 or less | cost 5 keeps its protection |
| BS01-032 | LV2 destroyed: returns to the Hand | not at LV1 |
| BS39-072 | Flash: this battle one own Spirit / Ultimate can block while exhausted; if it alone destroys the other by BP, draw 2 | no draw when it loses |
| BS05-001 | destroyed: destroy one opposing Spirit with exactly 1 core | 2 cores stay |
| BS73-030 | Mani; Mani summon: exhaust any number of own Fungal Beds; per bed heavily exhaust 1 opposing Spirit, per 2 beds draw 1, per 4 beds 1 Void core on every own Spirit; LV2-3 attack / block: may put one opposing exhausted Spirit / Ultimate under the deck, then once per turn refresh one own Spirit | nothing on a normal summon; a refreshed Spirit is not returned |
| BS10-025 | summoned: exhaust one opposing Spirit | |
| SD11-014 | Flash: at the end of this battle the Attack Step ends; with a Green symbol also exhaust one opposing Spirit | no exhaust without Green |
| BS49-033 | in the Hand unaffected by opposing effects; with an own Green Grandwalker Nexus the opponent cannot use cards at Hand; LV2-3 attack: may put one opposing exhausted Spirit / Ultimate at Hand, then 2 Void cores on itself or an own mono-green Grandwalker Nexus | not refreshed ones; no cores when nothing was put; not at LV1 |
| BS63-029 | summoned, once a turn by name: may discard 1 from the deck, then may draw 2, 3 when the card was Blood Crystal | not twice a turn |
| BS57-048 | also Purple (colour and symbol); LV2: may return to the Hand when an opposing effect makes it leave | not at LV1; not when it dies in battle |
| BS10-112 | Main: deploy one Nexus card from the Trash for free, then return one Nexus card from the Trash to the Hand; Flash: one Spirit +3000 | with one Nexus card it is deployed, not returned |
| 26RSD12-X01 | Legacy; while attacking +2000 per own Ichigo / Aoi / Ran; LV2 True Release attack, once a turn: with 3+ own yellow Spirits of the family refresh | not with 2; not twice; not at LV1 |
| 26RBS01-014 | Legacy; summoned: one red Spirit card of cost 5 or less from the Trash to the Hand; LV2 attack: destroy 3000 BP or less | cost 6 or another colour stays; nothing on attack at LV1 |
| BS44-RV005 | Advent on a Divine Spirit of cost 3+; attack: cannot be blocked by opposing Spirits without Advent; LV2 Holy Life: Life reduced by its attack, 1 Void core to the own Life | an opposing Spirit with Advent can block; an Ultimate can block; no Life at LV1 |
| 26RBS03-044 | Legacy; summoned: this turn every own Leucomyst Spirit gains "when attacking, run one of its When Blocks effects"; LV2 True Release block: one opposing Spirit of 7000 BP or less that does not attack to the Hand, two with 3+ own Spirits that have a When Blocks effect | the attacker is not returned; 8000 BP stays |
| 26RBS02-086 | deployed: 1 Void core on one own Cyantree Spirit; LV2 opposing Attack Step, Invoke Flash for 1 cost: this step it is a Spirit (LV1 5000, LV2 7000) and runs no Nexus effects | not in the own Attack Step; not at LV1 |
| SD25-007 | Burst on Life loss: destroy any number of opposing Spirits up to 7000 BP in total, then may pay for the Flash; Flash: one Spirit / Ultimate +3000, or destroy a Brave of an opposing Brave Spirit | 8000 BP in total is not reached |
| BS17-017 | own Main Step: when the own Burst is set, 1 core of an opposing Spirit to the opposing Trash | not outside the own Main Step |
| BS72-054 | Mani; summoned / attack: destroy the opposing Spirit / Ultimate of the lowest cost, then 1 Void core on an own Spirit; braved LV2-3 attack: unless the opponent discards a Magic card from the Hand, refresh, once a turn | no core when nothing was destroyed; no refresh when a Magic is discarded, unbraved or at LV1 |

## Batch 2: result (19 right, 6 wrong of 25)

Judged against the build before this audit (6e08840e). Tests: `tests/unit/card_sample_2.test.mjs`; BS36-059, 26RBS01-054 and the Advent part of BS44-RV005 were compared by reading only.

| ID | What was wrong | Same mistake elsewhere |
|---|---|---|
| 26RBS02-086, 26RBS03-044 | True Release: the Soul Core alone did not give LV2 (Standard rule 12-2-1-1) | 117 cards in total printed the head without the marker |
| 26RBS03-044 | also: summoned twice, the When Blocks effect still ran once (official Q&A: twice) | the action itself |
| BS49-033 | a player could split the 2 cores; the text puts both on one card | only this card |
| BS57-048 | did not return to the Hand when an opposing effect took its last cores (official Q&A) | every "leaves the Field" effect printed at LV2 or higher |
| BS72-054 | an unaffected Spirit with the lowest cost made the effect fail; official Q&A: the next lowest one is destroyed | every "lowest / highest cost or BP" effect |
| BS74-064 | "unaffected" on a card of cost 4 or less still stopped the destroy effects (official Q&A) | the flag itself |

## Decision (cards 1-50)

11 of 50 were wrong, more than 10 before the sample was finished, so the plan's last row applies: **no new cards until every complete card was checked by pattern**. Cards 51-100 stay unopened (three of them are already known to be wrong by a pattern) and measure the result after the pattern checks.
