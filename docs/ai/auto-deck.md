# Auto Build (automatic deck builder)

The owner approved the plan `docs/superpowers/plans/2026-12-26-auto-deck-builder.md` on 2026-12-26 and added: it must work the way each player prefers.

| Part | File |
|---|---|
| Engine: `autoDeck(key, {format, prefs, seed, avoid, pool, skip, w})`, the same work in slices `autoDeckSteps`, card pool `adPoolSteps` | `packages/engine/src/core/04b-auto-deck.js` |
| Page: wishes, result, Keep / Replace / Build Another / Previous, Use This Deck | `apps/web/src/13hb-autobuild.js` |
| Tests | `tests/unit/auto_deck.test.mjs`, `tests/unit/ui_auto_deck.test.mjs` |
| Strength bench (GitHub: workflow "CPU paired bench", `vs=autodeck`) | `tools/auto_deck_bench.mjs`, results in `docs/reports/auto-deck-bench.md` |

## How a deck is made
1. **Pool:** complete cards that are legal in the format. Cards marked "!" only when the player allows them; tokens and training cards never.
2. **Ties** between two cards: a name or family quoted in a text, a shared family (rare families count more), official recipes that hold both, hard needs (Contract Advent source, Manifest or Mirage target, Brave condition, cards that raise the count).
3. **Own value** of a card: its jobs (removal, stop, draw, cores, life, attack, tempo, deck out), weighed by the play style; BP for its cost; colour; block.
4. **Shape:** Spirit / Nexus / Magic / Brave numbers of official decks, average cost, cheap Spirits, EX symbols for True Release, three copies of most cards. A style or a wish moves the target, and a wish weighs more than the usual shape.
5. Fill greedily, then swap cards while the total score grows. The same request gives the same deck; a new `seed` and `avoid` (the last decks) give another one.

**Hard rules:** the format, 3 copies per name, one kind of Contract card, the Key Card, cards that must be in, cards that must not, the chosen colours. Everything else is a weight; `notes` says what could not be fulfilled.

## Rules for a change
- A weight changes only with a bench run (`AD_W`; tune on half "a" of the Key Cards, read the result on half "b").
- The bench hides the official recipe of the Key Card from the builder, or the builder would only copy the answer.
- The CPU plays the bench games, so a result says how strong a deck is in the hands of the CPU, not of a person.
