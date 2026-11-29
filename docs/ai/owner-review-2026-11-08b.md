# Master prompt: owner review 2026-11-08 (b) - battle UI, effect flow, card data

Paste-ready prompt for one Claude Code session on `odinguard009/aeterna-experiment`. The owner wrote the review in Indonesian on
2026-11-08 22:07 WIB with eight screenshots (two from Aeterna v0.221.0 on a phone, five from aegis-digi.online, one Aeterna Home on a
phone). The screenshots are not in the repo (third-party images, public repo); each one is described in words below, and the
owner may attach them to the session. Paste everything between the two rulers.

---

You are working on Aeterna (repo `odinguard009/aeterna-experiment`). Follow `CLAUDE.md` exactly (it loads by itself): one light clone,
`bash tools/session_start.sh --with-sources`, `bash tools/session_gate.sh manual`, full auto (never ask the owner, pick the safest
reversible option and note it in the release notes), talk to the owner in Indonesian and write code, tests, docs and commits in
English. This is a **U/I + engine session** (owner order, it goes before Lane K): make `backup/v0.221.0-review` first, one release at
the end (minor bump), CHANGELOG first bullet `- Lane: U/I`, README and every version line in step, mind map updated (the plan
changed), Regression dispatched, the game file sent to the owner. Run `npm run -s loop` after every edit; new browser tests go in a
new `tests/unit/owner_review_1108b.test.mjs` (and a second file when it passes 25 tests). Take one PC (1366x768) and one phone
(390x844) screenshot of every screen you change and look at them before you commit. Use Aegis (https://aegis-digi.online) only as
a behaviour and layout reference: keep Aeterna's own design (CrossOver-style theme, slanted housings, teal/side colour, fonts,
`docs/DESIGN.md` section 0); never copy Aegis art, text or assets.

Work the 11 items below in this order: 1, 9, 3, 2, 4, 5, 6, 10, 7, 8, 11 (engine and data first, then UI). An item that fails twice
is recorded as blocked in the release notes, not hidden. Report honestly at the end: what is done and verified this session, what
is not, what is blocked.

## 1. Missing "Soul Core" word in card text, and The Floating Crag Link symbol effect

Screenshot 1 (Aeterna, phone, card zoom of `26RSD09-010` The Floating Crag Link, Nexus, red, cost 3, LV2 with 2 cores): the
English effect text reads "Send your to the Trash ▶ Target one of your Spirits ..." - the word for the Soul Core is missing (the
Japanese card says 自分のソウルコアをトラッシュに置く). Its first effect "[LV1-2] (Your Main Step) If your Life is at two or less,
this Nexus gains an extra Red symbol" never worked: the owner played a whole match at Life 2 or less and the Nexus kept 1 symbol.

1. Find the root cause of the lost word. The library data (`data/cards/*.json`, field `text`) already lacks it, so it was lost at
   import (a Fandom template or icon such as `{{Soul Core}}` / a core image that the importer dropped). Check the source export in
   `data/sources/` (sparse clone: `--with-sources`) and `tools/import_fandom.py` / the text cleaner. Fix the converter so the
   template becomes the words "(Soul Core)" (the term the rest of the card data and `TERM_GLOSSARY` use), then repair the existing
   card data with a one-off script that only fills the gap (never re-run `import_fandom.py`; prune staging with
   `python3 tools/staging_sync.py`).
2. Scan every card, not only this one. A measured first pass on 2026-11-08 found **14 cards with a word gap** (patterns like
   "sending your  to the Trash", "send the  from this Spirit", "Send your to the Trash"; e.g. `26RSD09-010`, `BS46-10THX02`,
   `BS47-10THX01`, `BS64-039`, `BS73-007`, `BS73-026`, `BS73-TX01`) and **461 cards with an empty "()"** inside an Accel /
   cost bracket such as `{{Accel|Cost 4 ()}}` (a core or colour icon lost the same way). Write a checker
   (`tools/text_gaps.py`, wired into `tools/pre_release_check.sh`) that lists every gap, fix all of them from the source data
   (official fields first, then the Fandom export, then live Fandom; card images last), and make the checker fail on any new gap.
3. For every repaired card that is `fxComplete: true`, re-read its effect JSON against the repaired text and make sure the cost
   really is "send the Soul Core to the Trash" (`cost.soulToTrash`) and the rest runs; when it does not, fix the effect and add a
   Node test (`tests/unit/k_cards_<n>.test.mjs`, `sharedBoard()`, `await BS.fireFx(...)`). A card whose effect cannot be made to
   run goes back to `fxComplete: false` with an honest `residual`, never a false "complete".
4. The Floating Crag Link: its data has `{"trigger":"STATIC","flag":"SUMMON_SYMBOL","to":"own","color":"red","if":{"lifeLe":2},
   "lv":[1,2]}`. Find why the symbol count never changes (does `SUMMON_SYMBOL` apply to a Nexus itself, is "(Your Main Step)" read,
   does the symbol counter used for level-up/cost reduction/attack read this flag?). Implement the rule as printed: during your
   Main Step, while your Life is 2 or less, this Nexus has 2 red symbols (check the timing words against the rule manual via skill
   `bs-wiki-rules`). Show the current symbol count on the card (the card zoom shows "1 symbol" even when the effect is on). Add a
   scenario test. Then search the library for every other card that uses the same flag or the "gains an extra ... symbol" clause and
   verify each one the same way.

## 9. Every effect asks before it runs; mandatory and optional are separate

The owner noticed that a **Legacy** effect fired at once with no confirmation. Rule: before any effect of the player's own cards
resolves (Legacy, When Summoned, When Attacks, When Destroyed, Burst, field "Invoke" effects, Flash effects ...), show a dialog.

- An **optional** effect ("you can", "may", Invoke, Legacy when printed as optional) gets **Yes / No**.
- A **mandatory** effect cannot be refused: it gets one **Resolve** button and the label "Mandatory".
- Read optional vs mandatory from the effect data (add a field such as `optional: true` where the card text says "you can" /
  "may"; write a checker that compares the text wording with the field for every card, and fix the data it flags).
- The CPU keeps deciding by itself (no dialog), the replay/record stays deterministic, and a setting "Auto-resolve mandatory
  effects" (default off) lets a player skip the mandatory dialogs. Tests: a Legacy card asks first; "No" leaves the state unchanged.

## 3. Order of effects that trigger at the same time (Aegis-style ordering dialog)

Screenshots 3 and 4 (Aegis, phone): when several effects trigger together, a bottom sheet titled "Order pending effects" lists
every pending effect as a row (card picture left, card name, number and zone such as "Field", the effect text with keyword pills,
a drag handle, a numbered badge 1, 2, 3 on the card in the chosen order), with buttons "Yes to all", "No to all", "Reset",
"Select mandatory, top to bottom", "Add the rest in shown order", a counter "1 of 2 ordered", a "More effects below" hint when the
list scrolls, a board-view button and a large "Resolve next effect" button. A single pending effect shows a "Confirm targets"
sheet with the card picture, the effect text, "0 selected of 0-1", "Hide effect", "Confirm", "Pass" and "Select on board".

Aeterna already has an order prompt (`packages/engine/src/effects/02d-effects-resolve.js`, around "Order of triggered effects": the turn
player picks the next effect one at a time). Replace its UI with an ordering sheet in Aeterna style: every pending effect is one
fixed-size row (effect text left, scrolls past three lines; card picture right, tap = card info; zone label; "Mandatory" or
"Optional" tag), tap or drag to set the order (numbered badges), Yes to all / No to all for the optional ones, Reset, "Mandatory
first", "Rest in shown order", "View field", "Resolve next". Optional rows keep their Yes/No (item 9). Keep the rules: the turn
player orders the whole pool, the opponent's effects included, as the code comment says; check it against the rule manual. Keep
the engine API `ask()` so the CPU and the online host still work. Tests: two simultaneous triggers resolve in the chosen order.

## 2. Field effects in the Flash dialog look like every other card option

Screenshot 2 (Aeterna v0.221.0, phone, "Flash Timing" sheet, "[Blooming Coord] Kitaouji Sakura (4000 BP) is attacking. Cast a
[Flash] Magic card or use a Flash effect?"): the first option "Divine Oracle [from Soul State] (Pay 3) — Reveal 3 cards ..." already
uses the v0.221.0 card button (text left, picture right), but its text is cut off after four lines with no visible way to scroll;
the second option "The CovenantContractor Mitra: Let a matching card from your Hand/Trash enter Soul State, then Counter +2 (Max 10
Counters), then this turn" is still the old filled teal button with bold capitalised text and a lightning icon.

- Every option that comes from a card (hand, field, Soul State, Trash, Burst ...) uses the same card button: effect text left in
  regular weight with normal sentence case (no forced Title Case), card picture right, no special colour; the source zone is a small
  tag ("Field", "Soul State"). Find why the Mitra option was not matched (`cardOfBtn` in `apps/web/src/10-modals.js` matches by
  card id or by a label that starts with the card name; the field-effect builder probably passes no card id and a `primary` class).
  Better: let the engine pass the source card id with each option (`btn.card = id`) so no name matching is needed.
- Text that does not fit scrolls inside the button and shows it (a thin scrollbar or a fade at the bottom edge), on PC and phone.
- Write the effect summary as a sentence ("Let a matching card from your Hand or Trash enter Soul State, then put 2 counters on
  it (max 10)") instead of the current machine-like label, from one place used by all option builders.

## 4. Status markers on cards (Aegis-style badges)

Screenshot 5 (Aegis, a field card "Metatromon"): small round badges sit on the card edge - a stack count "×3", a level "Lv6", a
"+2" counter, a shield badge and a checked-shield badge, and the BP "14K" with a "+2K" boost tag at the bottom.

Add one marker system for Aeterna field cards (and Nexus): a column of small silhouette badges (the v0.221.0 `IC_D` set; add new
silhouettes where needed) at one card edge, readable on phone, each with a tooltip / long-press text naming the effect and its
source card. One marker per status kind, at least: can't attack, can't block, can't be targeted / immune (state the colour or
"opposing effects" when the effect says so), can't be destroyed, can't be returned, can't be exhausted, BP boost (+N, already
partly shown), cost change, extra symbol, Armor / colour protection, unblockable, Rush / attacks again, Brave attached, Soul State,
counters (number). The marker shows on the card that is affected, whether the effect comes from the card itself or another card on
the field, and disappears when the effect ends. Drive the markers from engine state (one function that lists the active statuses of
an instance with their source), not from text. Tests: a "can't block" effect marks the target and the marker goes when the source
leaves.

## 5. Brave stack layout

Screenshot 5 also shows a stack: the main card in front and the stacked card offset to the side so both stay visible. For Brave in
Aeterna: when a Brave card is united with a Spirit, draw the Brave card on top of the Spirit, offset so the Spirit's name, BP and
cores stay visible (for example the Brave card shifted down-right by about a third, the Spirit behind), with a small "Brave" marker
(item 4). The combined BP shows once. Tapping the stack lets the player view either card. The field slot keeps its size (no layout
shift, see the v0.221.0 fixed field). PC and phone.

## 6. Reveal effects show the cards on screen first

Screenshot 6 (Aegis, phone): an effect banner at the top names the card and the effect ("When digivolving Snatchmon"), the
revealed cards appear large in the middle of the board in a row, and a toast says "Opponent revealed with Snatchmon".

In Aeterna, every effect that reveals cards (from the Deck, the Hand, Life, Burst ...) first shows them face up in the middle of the
battle area, in a row, with the source card and effect named in a banner and a short toast ("CPU revealed 3 cards with Divine
Oracle"); for the player's own reveal the choice (which to take, which to put back) happens on that same view; then the cards move
to their destination with the existing fly animation. Use the battle-area cut, not a plain list dialog. The CPU's reveals are shown
too, with a "Continue" button or a short hold that the player can tap away.

## 10. Glow on cards that can use an effect now

Give a card a soft glow (the side colour, animated gently; static when reduced motion is on) whenever it has an effect that the
player can activate right now from the zone where it is: hand (a Flash Magic in Flash Timing, a castable Magic in the Main Step),
field (Invoke / activated effects), Soul State, Trash, Burst, Life, Void ... any zone. Compute it from the same engine check that
builds the action list, so a glowing card always has a matching option and a card with an option always glows.

## 7. End-of-match dialog

Screenshot 7 (Aegis, phone, after a win): a large "VICTORY" title with "Match complete" above it and a reason line ("Their last
security card is gone."), the two deck names ("Deck: Maquin", "Opponent's deck: Vemmon"), three stat tiles (Turns 9, Opp. board 0,
Your security 4), "Add friend", a primary "Find rematch" button, "Main menu", "Opponent's deck", "Your deck", "Chat", "View board",
and a note about where the match was saved.

Make the Aeterna result dialog (`apps/web/src/13e-host.js` around the VICTORY / DEFEAT modal, and the online one in
`13i-online.js`) a full result screen in Aeterna style: VICTORY / DEFEAT / DRAW title, the reason (Life 0, deck out, concede ...),
both deck names with their cover cards, stat tiles (turns, your Life left, cards played, Spirits destroyed, damage taken - only
numbers the engine really records), buttons Rematch (same decks), Change deck, Main menu, View your deck, View opponent's deck, View
board (closes the dialog and leaves the final board visible with a button to reopen it), Save replay / Copy log, and online only
Chat and Add friend. Phone and PC.

## 8. Phone lobby errors

Screenshot 8 (Aeterna v0.221.0 Home on a phone): the Card of the Day flavour text is cut at the top edge; the "Background Picture"
button floats alone in the middle between sections; tile labels break badly ("Match / Vs CPU" on two lines, "Learn / The / Game" on
three) and the tile icons are large diamonds that crowd the text; "Daily Missions" rows mix casing ("Play an Eternal match" vs the
Title Case labels elsewhere - running text may stay sentence case, labels may not); the floating bug button covers the "What's New"
card; the bottom bar hides the end of the page. Fix all of these on 360, 390 and 430 px wide phones and in landscape, and check the
other phone pages (Play, Decks, Deck Builder, Library, Learn, Profile, Settings) the same way. Remove any console or page error you
find while doing it.

## 11. Everything else the owner missed, battle UI first

Do a full tidiness pass of the battle screen on PC and phone with Aegis as the behaviour reference and Aeterna's design kept:
alignment of the header stats, zone boxes, labels and counters; one font size per group; no text cut or overlapping (screenshot 1
also shows the card zoom on the phone covering the header and its "Now: Lv2 · 2 cores" line overlapping the log line); consistent
spacing between field rows; hand, step band, NEXT and log never overlap; every dialog bottom sheet the same width, padding and button
height; every button label centred; touch targets at least 40 px on the phone; the opponent's zones as readable as your own. Run the
skill `web-design-guidelines` on the battle screen and fix what it finds, then the read-only player-view pass (skill
`bs-playwright-tester`, one subagent) and fix what it finds. List in the release notes what you changed and what you left (with the
reason).

## 12. More life in the animations (owner, 2026-11-08 22:23)

Make the battle feel alive, using Battle Spirits CrossOver gameplay footage (YouTube) as the mood reference: a summon gets an
entrance (the card drops in with a flash of its colour and a short burst of light), a level-up pulses, an attack charges and the
attacker dashes toward the target, a hit flashes and shakes the struck card or Life, a destroy breaks the card into shards, Life
cores fly away one by one, Magic and Flash cards get a spotlight with a coloured backdrop, turn change and step change get a
sweeping banner ("YOUR TURN", "ATTACK STEP"), Burst flips with a burst of light, and the board has quiet idle motion (a soft
shimmer on glowing cards, drifting particles in the side colour). Keep every animation short (under ~700 ms except the turn banner),
skippable by tapping, off when the system asks for reduced motion and under the existing animation setting (full / reduced / off),
never blocking input longer than it plays, and never moving the layout (transforms and opacity only). Tests: the animation setting
"off" leaves no running animations; a full CPU-vs-CPU match with animations on has no errors.

## Done means

- Every item above is done or recorded as blocked with the reason; the 14 word gaps and the 461 empty brackets are repaired and the
  gap checker passes; no card is marked complete that does not run every printed effect.
- `npm run -s loop` green, the new tests pass, CI green on `main`, the GitHub Release exists with `aeterna-vX.Y.Z.html`, Regression
  dispatched, `bash tools/session_gate.sh done vX.Y.Z next=Sonnet start=... sub=... budget=...`.
- The final message to the owner (Indonesian, short): what was fixed and verified, what was not checked, what is blocked, the game
  file attached, `gunakan model Sonnet` for the next session.

---
