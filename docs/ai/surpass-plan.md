# Plan: Aeterna ahead of bs.quensonwai.com

Owner request 2026-12-24. The comparison is in `v1-plan.md` ("Comparison with bs.quensonwai.com", seen as a guest on 2026-12-24, v1.19.1 there). Correctness of its card effects was not tested, so this plan makes no claim about it. No dates: only gates.

## Position
| | They lead | We lead | Even or unknown |
|---|---|---|---|
| Playing people | Many live rooms, public room list, chat, timers, undo, watching | | |
| Playing alone | | CPU with styles and strengths, daily puzzle, Gauntlet, Draft run, tutorial, review, offline file | |
| Cards | Eternal up to BS39 with one ban list per era | Standard complete including the three newest sets; Eternal of every era playable | Correctness of effects |
| Comfort | Undo by agreement between two people | Hints, phone layout, undo against the CPU, random legal deck | |

Their strength is people. A copy of every feature does not win that; a reason to come and to stay does. Three things to build on: **a match at any hour** (a bot when nobody is there; none was seen on their side), **Standard rules enforced by the game** (theirs was not tested), and **a link that puts a friend into a match without an account**.

## Stage A: be online (v0.271.0, then the owner's hosting steps)
Done in v0.271.0: one-address hosting, Google / Discord sign-in, invite link, reconnect, forfeit, room limits.
- Owner: `docs/online-guide.md` steps 1-3 (friends can play), then 4-5 (sign-in).
- After that, from a session: a real match between a PC and a phone over the public address; measure wake-up time, delay per move and memory with 1, 4 and 8 rooms.
- **Gate:** 10 friend matches in a row on the public address end without a stuck match; a phone locked for 30 seconds comes back to its match.

## Stage B: find each other (the largest gap)
1. **Public room list**: "open room" switch at CREATE, list in the lobby with name, format and waiting time. Server: `GET /api/rooms` from the registry; names only, never decks.
2. **Quick match with people**: joins the oldest open room; if nobody comes in 30 seconds, offers the server bot. The present button always gives the bot.
3. **Turn clock on the board**: show the 120 seconds the server already uses, with a warning at 20; let the room choose 60 / 120 / none.
4. **Limit per person**: at most 2 rooms per address or account. Must be in before strangers come (today one guest can fill all rooms).
5. **Watch a match**: the server already streams spectator frames without hidden cards; add WATCH to the room list.
- **Gate:** two strangers find each other without a code; one address cannot take more than its share.

## Stage C: be good company
1. **Preset messages first** ("Good luck", "Good game", "Thinking"), with mute. Free chat only later, with report and block, because it needs someone who moderates.
2. **Undo by agreement**: the engine replays its input record, so undo = replay without the last decision after the other player says yes. Only when no hidden card was shown since.
3. **Rematch** exists; add best of 3.
4. **Online board as good as the offline one**: effect log, attack arrows, animations and drag to play exist offline only; move them to frames one by one, with a test each.
5. **Match history and replay** in the account: `GET /api/matches` exists, the page does not show it yet.
- **Gate:** a new player finishes an online match without asking how; every online board action also exists offline and the other way round.

## Stage D: decks and formats
1. **Decks in the account** (`/api/decks` exists, 8 slots): save and load across devices, with "keep both" on a conflict.
2. **Eternal online**, by era (BS01 up to a chosen set, with that era's ban list): a small pool can be completed, "all of Eternal" (12,125 partial cards) cannot. First era: the one that needs the fewest cards to complete. Data source for old ban lists: official announcements; an era without a sourced list is not offered.
3. **New Standard sets on the day of sale**: `tools/missing_sets.py --online` before every release. Next: 26RBS04, 2027-01-23.
4. Card page: Japanese text and a link to the official page.
- **Gate:** one era complete and playable online; no official Standard set missing one week after its sale.

## Stage E: reasons to return
Daily puzzle with a shared result, weekly deck theme, season ladder for signed-in players (rating only from matches against people). Starts only when Stage B shows enough people: at least 20 matches between people a week for 4 weeks. A ladder without players hurts more than it helps.

## Not planned
- Free chat without moderation; any payment or advertising (fan project); copying their design, code or texts.
- A paid server before the free one is full: more than 8 matches at once, or the wake-up minute turns out to cost players.

## Order and the alpha
Stage A belongs to the alpha: testers can play each other. Stages B and C start after the alpha exit in `v1-plan.md`, except B4 (limit per person), which must be in before the address is shared in public. Card and rule bugs always come first: correct cards are the lead we can prove.

## How we know
Count per week from the `matches` table, without personal data: matches between people, matches against the bot, share of forfeits, and median turns. Compare the public room count there and here on the same day once a month.
