# Aegis parity plan (PvP first)

> **Status note (2026-11-29):** this file is an earlier snapshot. The plan in force is `aegis-missing-functions.md`. Since this was written the owner dropped pack opening, story battles and languages, and PvP/social/ranked/tournaments are paused; U3, U5 and U6 turned out to exist already (card panel, target glow, cost line).

Owner request, 2026-11-29: Aeterna should have every Aegis function, and for PvP the same architecture, procedures
and functions. This plan is the order of work. It changes nothing in code by itself.

Sources read this session: Aegis `README.md`, `docs/ARCHITECTURE.md`, docs/API-CONTRACT.md (repo
vinicius3333/aegis-digimon-tcg, MIT licence, Copyright 2026 Vinícius Luiz). Aeterna: `apps/server/src/rooms.mjs`,
`host.mjs`, `docs/aegis-study.md`, `docs/ai/monorepo-plan.md`. Not read: Aegis source code, Aegis tests.

## Rules for this plan
- Aegis is Digimon; Aeterna is Battle Spirits. Parity means the same **protocol, procedures and product functions**.
  Cards, rules and engine stay Aeterna's own. Code is not copied. If a snippet is ever copied, keep the MIT notice.
- Aeterna's engine is pure and shared by the offline UI and the server (`packages/engine`). That stays; Aegis' split
  (shared / api / web) is already the same shape as `packages` / `apps/server` / `apps/web`.
- Online play is not a v1.0 criterion (`roadmap-open.md`). This lane runs beside Lane K only when the owner starts it.

## What Aegis has (from its docs) and where Aeterna stands
| Aegis function | Aeterna today (checked by grep / reading) |
| --- | --- |
| Seat-filtered state, server-authoritative intents | Have: `views.mjs`, `host.mjs`, engine intents (`applyIntent`) |
| Bot match (one human seat) | Have: `rooms.mjs` |
| 1v1 against a live human | **Missing**: second seat is refused in `rooms.mjs` |
| Private room by code | Have: lobby `13j` (bot rooms only) |
| Quick match queue | Partly: lobby has the button, pairs a human with a bot only |
| Reconnect token | Have (player seat) |
| Decision ids with an owning seat, one at a time | Have in `host.mjs` (`onDecide`); human-vs-human path untested |
| Event stream with `seq`, `batch`, `stateVersion`, `batchClosed` | Not checked; assume missing |
| Replay input record, re-execute | Have (input records); Aegis adds `randomKey` keyed shuffles |
| Match timer | Partly: decision timeout falls to the bot; Aegis timer is per match |
| Surrender, rematch, chat | Not found in source |
| Accounts and Discord login | Have: `accounts.mjs`, `oauth-discord.mjs` |
| Friends, presence, invites | Not found (one mention only) |
| Live match list, spectating | Spectators exist; no public list |
| Tournaments, ranked ladder, moderation | Not found |
| 11 languages | Not found (`locale` only in small places) |
| Several server processes + Redis, blue/green slots | Not needed at our size; single process |

## Phases
Each phase ends with tests and one release. A task that fails twice is recorded as blocked.

### P1 - Two human seats (the PvP core)
**Status 2026-11-29:** steps 1-4 server side and 6 are done: engine option `humanB` (opponent seat human, recorded in the
port record's `human` list so a replay asks the same questions), `rooms.mjs` pvp rooms (`mode: 'pvp'`, seats `player` and
`opponent`, token reconnect, one account cannot hold both seats), `host.mjs` start with `humanB`, `run.mjs` starts a pvp
match when both seats are claimed and records both humans. Tests: `tests/unit/server_rooms.test.mjs` (P1 cases),
`tests/unit/server_pvp.test.mjs` (two sockets, no leak, third claim refused, rejoin re-delivers the decision, record
replays). Open: client board flip for seat 2 (`13i-online.js`), lobby "play a friend" and human queue (`13j`), the 8
seatless prompts (`engine_prompt_seats.test.mjs` baseline).
1. **Spike first (half a day):** can the engine run with both seats non-CPU? The flag is per player (`p.cpu`, 306
   references) and per decision (`d.cpu`); watch mode already sets it on both. Run `packages/engine/headless.mjs`
   with two scripted non-CPU answerers and see what breaks. Record the result before building on it.
2. `rooms.mjs`: second claimable seat (token + deck), room type chosen at create time (`bot` or `pvp`).
3. `host.mjs`: in `pvp` rooms route each decision to the owning seat's connection; keep the timeout fallback.
4. `views.mjs` and `13i-online.js`: frame filtered per seat, board flipped for seat 2.
5. Lobby `13j`: "play a friend" (private code, both humans) and a human quick-match queue.
6. Tests (positive + negative): second claim ok; third claim and wrong token refused; no hidden-card leak across
   seats; disconnect and reconnect of either seat; timeout answers for the right seat only.

### P2 - Protocol parity
Typed intent union and typed decisions with `stateVersion`; event stream with `seq` / `batch` / `batchClosed`;
errors that never reveal hidden identities; `randomKey` for keyed shuffles in new matches; input-record replay
re-execution through the same path as live play. Write the contract once as docs/ai/protocol.md
(Aeterna's counterpart of API-CONTRACT.md).

### P3 - Match functions
Surrender, rematch, per-match timer (optional, off by default), match chat (text only, length-limited), reconnect grace.

### P4 - Social
Friends, presence, invite by account, public live match list, spectate from the list.

### P5 - Competitive and community
Ranked rating (the rating code that exists is checked first), tournaments with a frozen ban list, report and
moderation tools, community decks, deck simulation matchups.

### P6 - Languages
Locale layer for the UI first, then card text (the owner's Indonesian first). Card text follows the card data order
in CLAUDE.md; no machine-translated card text is marked complete.

### P7 - Operations
Single process until real load shows otherwise. Only then: several processes with shared presence, and slot
deploys. Hosting choice below.

## Hosting (prices read on 2026-11-29; confirm on the vendor page before paying)
Aeterna's server is a Node process with `ws`, `pg` and one `node:vm` context per room (`apps/server/package.json`,
`rooms.mjs`), and a Dockerfile exists (`apps/server/Dockerfile`).

| Option | Price found | Fits the current server? |
| --- | --- | --- |
| Hostinger VPS KVM 1 (1 vCPU, 4 GB RAM, 50 GB NVMe, root) | USD 6.49/month on its page (24-month term, paid upfront); one source shows renewal USD 11.99 (not confirmed on the vendor page) | Yes, as it is: install Node, Postgres, run the Docker image |
| Cloudflare Workers Paid | USD 5/month minimum per account; Durable Objects requests 1M/month included then USD 0.15 per million; incoming WebSocket messages count 20:1 | No, not as it is. Needs a rewrite to Workers + Durable Objects; `node:vm` rooms and `pg` do not carry over as they are (I did not test this) |
| Cloudflare Workers Free | USD 0; Durable Objects (SQLite) allowed, 100,000 requests/day, then calls fail | Same rewrite; free limit is small for live play |
| Cloudflare Pages (static client) | Free plan | Client only, no server |

Cheapest that works without a rewrite: **client on Cloudflare Pages (free) + server on a Hostinger KVM 1 VPS**
(about USD 6.49/month). Cheapest overall in money: Cloudflare Workers, but it costs a server rewrite (a new phase,
not in this plan). Not checked: Hostinger shared / "Node.js web app" plans and their WebSocket support, other
VPS vendors.
Buying a plan and any login are owner-only steps; the session does not do them.

## Decisions (made now, reversible)
- Start with P1 spike; P1 build only if the spike shows both seats can be non-CPU. If it does not, the plan stops
  at the spike and the result goes to `roadmap-open.md`.
- Hosting is decided by the owner after P1 works locally; P1 to P3 need no hosting.
