# Online hosting (Cloudflare)

Owner decision 2026-10-24: host on Cloudflare — Pages for the static single-file game, the server plan of that day (Workers + Durable Objects + D1) was replaced on 2026-12-24, see below. The card-images feature is no longer gated off until v1.0.

## Static game (now)

`index.html` is a self-contained single file (~1.8 MB, no external scripts or styles). `.github/workflows/deploy-pages.yml` uploads it to Cloudflare Pages after a green CI on `main`, or by hand with "Run workflow".

Owner setup (once):

1. Sign up at cloudflare.com (free plan, no credit card).
2. Create an API token: My Profile > API Tokens > Create Token > **Create Custom Token** > Permissions **Account** > **Cloudflare Pages** > **Edit** > Continue to summary > Create Token. Copy the token.
3. Find your account id: dashboard (right sidebar, **API** section) or the Workers & Pages page.
4. Add two GitHub secrets (repo Settings > Secrets and variables > Actions > New repository secret):
   - `CLOUDFLARE_API_TOKEN` = the token
   - `CLOUDFLARE_ACCOUNT_ID` = the account id
5. Run "Deploy Pages" once (Actions > Deploy Pages > Run workflow). The first run creates the Pages project `aeterna-experiment` automatically. The game goes live at `aeterna-experiment.pages.dev`; attach a custom domain in the Pages project when wanted.

## Online server (since v0.271.0)

Owner's steps in Indonesian: `docs/online-guide.md`. Decision 2026-12-24: the game stays on Cloudflare Pages; the Node server runs on Render (free, `render.yaml`), Postgres on Neon (free). The port to Durable Objects was dropped: it was planned with the full card pool in mind, and Node is what the tests run.

- **One address.** `functions/api/[[path]].js` and `functions/ws.js` (shared code `functions/_proxy.js`) pass `/api/*` and `/ws` to the server in the Pages variable `AETERNA_SERVER`. So the session cookie is first-party, saved decks stay at their address, and the sign-in callbacks are `https://aeterna-experiment.pages.dev/api/login/<google|discord>/callback`. Without the variable the answer is 503 and the lobby says that online play does not answer.
- **Checked** by `tools/check_proxy.mjs` (CI job `db`): the Pages runtime of wrangler in front of the server, with page, sign-in, cookie, POST and a WebSocket match. A deployment on Cloudflare and Render was not checked.
- **Server settings:** `ORIGIN` (public address, no slash), `DATABASE_URL`, `DATABASE_SSL=1`, `MAX_ROOMS` (8). Rooms load only the Standard cards (`loadEngine({ pool: 'standard' })`): about 7 MB of data per room instead of 95 MB with all cards. The start command limits the heap; `tools/check_memory.mjs` runs 8 rooms and 24 replacements in a 512 MB container in CI, and the client ids and secrets. Migrations run at start (`store.migrate()`, same table and checksums as `db/migrate.sh`).
- **Accounts:** Google with scope `openid` only (no name, no email), Discord with `identify`. Email sign-in is off on a public host because no mailer is set.
- **Rooms:** a question is answered by the bot after 120 seconds. A dropped player has 90 seconds to come back (seat token, automatic on the page, REJOIN after a reload), then loses. A room nobody watches ends after 5 minutes. A restart ends every running match.

## Card images

The "feature off until v1.0" gate is removed (owner 2026-10-24). Card images stay player-supplied and on-device (IndexedDB).

Official art on the Pages deployment (v0.113.0, official source v0.114.0): a Cloudflare Pages
Function (`functions/assets/card-images/[file].js`) proxies `GET /assets/card-images/<card-id>` to the
official battlespirits.com card database (`/images/cardlist/<card-id>.webp?v2`, WebP) and caches the
bytes for a day, so the static site serves the art without a Node process. The client falls back
player image → mirror → text placeholder (v0.112.0), keyed on the card id (v0.114.0 — the Fandom
wiki `File:` names were stale for old sagas, so the wiki is no longer the image source). The same
route also runs in `apps/server/src/card-images.mjs` for the local / room server; both are opt-in and
read-only, and the mirror cache is not committed.
