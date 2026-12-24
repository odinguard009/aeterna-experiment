# Match filter: White/Blue and grandwalker

- **Source:** the official text of BS21-066 (white/blue Nexus cards, written with a slash) and BS69-027 ("Green-only Grandwalker Nexus").
- **Rule:** a slash between colours means "or": a White Nexus, a Blue Nexus and a Nexus with either colour all match. A "Grandwalker Nexus" is a Nexus with the Grandwalker or Grandstone family.
- **Code:** colours use the ordinary `color: ["white", "blue"]` list (any of them). `grandwalker: true` is read by `fxMatchExtra` (`packages/engine/src/effects/02ab-effects-match-extra.js`); with `mono` and `color` it gives "Green-only".
- **History:** schema 645 read "White/Blue" as "exactly these two colours" with a key `colors`. That was wrong and the key was removed in schema 661 (2026-12-24), together with its test.
- **Tests:** `tests/unit/match_colors_grandwalker.test.mjs`, K-515, `tests/scenarios/lv-cores-and-trash-all.json`.
