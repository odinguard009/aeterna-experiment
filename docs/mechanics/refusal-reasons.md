# Why an action was refused

- **Source:** our own design (plan phase C3, next-update-plan (removed in v0.269.0, in git history)); not a game rule.
- **Rule:** none. `applyIntent` still answers true or false; the reason is only a message for the player.
- **Decision:** `refusalOf(key, it)` in `packages/engine/src/state/05f-refusal.js` names the most likely cause as a code of `REFUSALS` (12 codes, each with a player-facing English text). It only reads the state and runs after a refusal, never to decide one, so it cannot change a rule. A refusal with no matching case is `NOT_ALLOWED`, which also covers a player who cancelled a payment or a choice. A refused intent in a match records `why` on its `acted` record; an accepted one records none.
- **Tests:** `tests/unit/refusal_reasons.test.mjs` (RR01-RR07: every code has text, turn and step checks, payment, attack, Burst, and the real refusal agreeing with the code).
- **Open:** "most likely" is a guess when several causes apply at once (the code picks the first matching case in file order). Texts are English only. Whether the web host shows the text on a phone has not been checked on a real device.
