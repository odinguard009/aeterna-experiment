# Match filter: colors and grandwalker

- **Source:** printed text of BS21-066 ("White/Blue Nexus cards") and BS69-027 ("Green-only Grandwalker Nexus"); no rule page, so the colour reading below is a house reading.
- **Rule:** a filter that names a colour pair means cards of exactly those colours. A Nexus with more colours is not a "White/Blue" Nexus. A "Grandwalker Nexus" is a Nexus with the Grandwalker or Grandstone family.
- **Decision (schema v645, tightened with K-515):** `fxMatch` hands `colors: [c, ...]` and `grandwalker: true` to `fxMatchExtra` (`packages/engine/src/effects/02ab-effects-match-extra.js`). `colors` is an exact set (same length, every listed colour present); a card with no `colors` field counts as its single `symbol` colour. `grandwalker` needs type Nexus and the family Grandwalker or Grandstone; it combines with `mono` and `color` for "Green-only".
- **Why it matters:** before v645 no code read either key, so the filter let every Nexus through. K-515 first counted red/purple Nexuses as White/Blue and its test had encoded that bug; the test now uses real White/Blue Nexuses (CB26-068, CB33-063).
- **Tests:** `tests/unit/match_colors_grandwalker.test.mjs` (MG01 includes the negative cases: red-only, white-only, six-colour), `tests/scenarios/lv-cores-and-trash-all.json`.
- **Open:** if the official text ever says a card with more colours also counts, change the rule here and in the code together. Not verified against an official ruling.
