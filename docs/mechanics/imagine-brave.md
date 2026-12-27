# Imagine Brave (BRAVE-IMAGINE)

Sources: Fandom wiki pages [Imagine Brave](https://battle-spirits.fandom.com/wiki/Imagine_Brave) and
[Brave](https://battle-spirits.fandom.com/wiki/Brave) (sections Multi-Brave, Aftermath), read 2026-11-15; official manual
Brave FAQ A4-A6 (targeted query, see roadmap-open PF). Paraphrased in our own words.

## Rules (our reading)
1. An Imagine Brave can be combined with two Spirits at once: one on its Left side, one on its Right side.
2. Each host is its own Braved Spirit: the Brave's BP+ and its symbol count on each host separately.
3. Sides are filled one at a time; a direct combine on summon fills one side only.
4. It never exhausts (also not in Spirit form, also not by effects); in Spirit form it can't attack or block. Lv1 needs 0 cores.
5. When one host leaves the Field or separates while the other side is still combined, the Brave stays on the other host: it does not follow, takes no cores and does not take Spirit form.
6. When the last host leaves during a battle and the Brave stays as a Spirit, it does not continue the battle.
7. Whether a card is an Imagine Brave follows its printed card; adding or removing the family by an effect does not change it.

## Decision (slice 1, rules revision `cpuRev` 4)
- One shared instance: both hosts point at the same Brave (`s.brave === b`), the side on the host (`s.braveSide`). Readers that look at one Spirit's Brave need no change.
- `isImagine`, `braveHosts`, `imagineFree` in `packages/engine/src/rules/06-rules.js`; never-exhaust via the instance getter in `mkInst` (05-state.js).
- A free side is offered on the host Spirit (field dialog "Combine ...'s other side") and by the CPU (`combine2`).
- Old records (`cpuRev` 3 or less) keep the plain Brave behaviour.

## Tests
`tests/unit/mech_imagine_brave.test.mjs` I1-I4 (positive and negative cases).

## Slice 2 (rules revision cpuRev 5, 2026-11-15)
- The first host picks a side: a human is asked Left / Right (`askBraveSide`, the buttons show how many side effects each side has); the CPU and effect-driven combines take the side with more side effects, Left on a tie (`braveAutoSide`). The second host takes the other side and is not asked. Records with cpuRev 4 or less keep "first side is Left" and are never asked.
- Card data: a `braved` triggered effect can carry `braveSide: 'L' | 'R'` (schema v644); it is on the host combined on that side only (`fxEntries`). "Left/Right" (both sides) needs no field.
- Tests I5, I5n, I6.

- An Imagine Brave can change sides (v0.284.0).

## Open
- Promote the 97 Imagine Braves: write their side effects with `braveSide` (91 print Left or Right), then mark complete one by one.
- Side Brave conditions ("Left Brave Condition: Cost 4", 3 cards) and "Spirits braved to the left and right of this Brave" conditions (about 10 cards) are not built.
- Online client: the free-side button and the side prompt are not shown in the online client yet.
