# Lane K factory: parallel card workers (owner order 2026-11-11)

One line: several workers complete cards at the same time, each in its own git worktree on a disjoint card group; the main session merges, an independent verifier checks every completed card against its printed text.

Why: one session completed 10-20 cards per hour (measured 2026-10-30 to 2026-11-04: 1,503 to 2,690 complete in five days), and about one new engine mechanic was needed per five cards, so the pace is bound by engine work that one session does serially. Workers that only write JSON lost (A2 pilot, v0.80.0: 1 card per 100k tokens) because the wall is missing mechanics, so every worker here may change the engine.

## Roles
- **Worker**: owns one card group (a Grandwalker Nexus and its family, or a slice of a Saga file). Works only in its own worktree and branch `k/<slug>`. Completes cards, adds the engine mechanics they need, writes tests, commits locally. Never pushes, never merges, never touches `main`.
- **Main session (merger)**: creates the worktrees, merges finished branches into `main` one at a time, regenerates every generated file, runs the checks, releases.
- **Verifier**: a fresh agent that did not see the work. Reads each newly completed card's printed text against its effect JSON and the engine's own rendering, and reports false completes. A card that fails goes back to partial or is fixed before the release.

## Worker rules
1. **Scope.** Only the card ids you were given. A card is complete when every printed clause runs as printed (rulings in `docs/ai/cards-and-rules.md`, rule sources via the skill `bs-wiki-rules`); set `fxComplete: true` and remove `residual` only then. A card you cannot finish stays partial with an exact `residual` list; write why in your report. Never guess a rule: when the text is ambiguous, read the rule source; if it stays open, leave the clause in `residual`.
2. **Reuse first, then generalise, then add.** Look for an existing trigger, action, condition or flag (`packages/engine/fx-schema.json` lists all of them; `grep -n "FX_ACTIONS.NAME" packages/engine/src/*.js` shows the code and its comment). If one almost fits, add a field to it. Write a new action only when nothing fits, and name it for what it does (not for the card or family) with a `match` / `n` / `upTo` shape so other cards can use it.
3. **Where code goes (keeps merges clean).** New actions, conditions and helpers go in ONE new file of your own: `packages/engine/src/02zk-<slug>.js` (it loads after every other effect file and before `03-imported-cards.js`). Edit an existing engine file only where a hook is needed (a new trigger fired from the turn or battle flow, a new field on an existing action) and keep that edit small. Glossary words the player can tap: `Object.assign(KEYWORD_GLOSSARY, {...})` / `Object.assign(TERM_GLOSSARY, {...})` in your own file, not in `00-config.js`.
4. **Card data.** Edit `data/cards/*.json` with the Edit tool or `python3 tools/card_fix.py ID '<python on c>'` (keeps the file format). Never rewrite a whole data file with another formatter.
5. **Tests.** One new file `tests/unit/k_gw_<slug>.test.mjs` (add `_2`, `_3` after 25 tests) using `sharedBoard()` from `tests/unit/lib/node_board.mjs` (Node only, about 1 s; `await` every effect). One test per card at least: it asserts `BS.CARDS[id].partial === false` and the main effect's result; a new mechanic also gets a negative case (condition false, target immune or absent).
6. **Checks before each commit.** `python3 tools/build_cards.py && node tools/build.mjs && node tools/fx_validate.mjs --static && node --test tests/unit/k_gw_<slug>*.test.mjs`, and `python3 tools/card_verify.py <id>` for every card you complete. When the validator says the schema is out of date, raise `SCHEMA_VERSION` in `tools/fx_schema.mjs` by one and run `node tools/fx_schema.mjs` (local only, see rule 7). Run `npm run -s loop` once before your last commit.
7. **Commit only source.** `git add` exactly: your `02zk-<slug>.js`, engine files you had to touch, `data/cards/*.json`, your test files. Do NOT commit generated or shared files: `index.html`, `build/`, `docs/**`, `packages/engine/fx-schema.json`, `tools/fx_schema.mjs`, `data/glossary/**`, `data/import/**`, `README.md`, `CHANGELOG.md`, `package.json`. The merger regenerates them. Commit after every 5-10 cards with the subject `K <slug>: +N cards (<ids>)`; English; end the message with the session's attribution trailer.
8. **No network git, no push, no other worktree.** Do not run `git fetch`, `pull`, `push`, `merge` or `rebase`, and do not edit files outside your worktree.
9. **Report (final message).** Cards completed (ids), cards left partial with the blocking clause and what mechanic it needs, every new action / condition / trigger / flag with a one-line meaning, every existing engine file you edited and why, new glossary words, test command and its result as run, and the commit hashes. Only claim what a command in your session showed.

## Merger steps (main session)
1. `git worktree add /home/user/wt/<slug> -b k/<slug> main` per worker; start workers in the background.
2. When a worker reports: `git merge --no-ff --no-commit k/<slug>` on `main`; on a conflict in an engine file resolve by hand (both sides usually add lines).
3. Regenerate: raise `SCHEMA_VERSION`, `node tools/fx_schema.mjs`, `python3 tools/build_cards.py`, `python3 tools/tag_effects.py`, `python3 tools/residual_tags.py`, `python3 tools/grandwalker_data.py`, `node tools/build.mjs`, then `npm run -s loop` and the worker's test files; `bash tools/pre_release_check.sh` before a release.
4. Verifier pass over the newly completed ids (fresh agent, `tools/card_verify.py` output + text + JSON); fix or demote what it finds.
5. Commit, push `main`, wait for CI; release per batch (`docs/ai/release.md`).

## Measured results
(appended per wave: workers, cards completed, hours, new actions, verifier findings)
