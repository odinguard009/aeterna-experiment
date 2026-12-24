/* ---------------------------------------------------------------------
   SERVER ENTRY (roadmap M7 step 7): one process that wires the whole server - the store (Postgres when
   DATABASE_URL is set, the in-memory reference otherwise), the accounts service, the HTTP API and the
   WebSocket room server. This is what the server image (apps/server/Dockerfile) runs and what a future
   M8 client talks to; nothing here touches the offline single file.

   Dependencies are loaded only where they are used: `pg` only when DATABASE_URL is set, `ws` only in
   startServer (run.mjs), and the offline game never imports this file. No deploy is implied - hosting,
   a domain and the email sender stay the owner's decision (docs/ai/monorepo-plan.md).

   Usage:
     node apps/server/src/serve.mjs                        # memory store; the page, the API and the WebSocket share PORT
     DATABASE_URL=postgres://... node apps/server/src/serve.mjs
     DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET, GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET   # sign-in; the callback is ORIGIN/api/login/<provider>/callback
     ORIGIN=https://...   # the address players open;  MAX_ROOMS=8
   --------------------------------------------------------------------- */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApi } from './http.mjs';
import { cardImageRoute } from './card-images.mjs';
import { startServer } from './run.mjs';
import { memoryStore } from './store.mjs';
import { accounts } from './accounts.mjs';
import { discordOAuth } from './oauth-discord.mjs';
import { googleOAuth } from './oauth-google.mjs';

// M8 online client: the server serves the built single file (the repo root index.html) at /, so `node
// apps/server/src/serve.mjs` alone is enough to open the online client in a browser. Absent (not built), the
// API still answers JSON at / and the ws server still runs; the offline file is untouched either way.
const readPage = rel => {
  try {
    const path = fileURLToPath(new URL(rel, import.meta.url));
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  } catch (e) { return null; }
};
const CLIENT_HTML = readPage('../../../index.html'), PRIVACY_HTML = readPage('../../web/privacy.html');

export async function serve({
  port = Number(process.env.PORT) || 8080,
  databaseUrl = process.env.DATABASE_URL || null,
  origin = process.env.ORIGIN || `http://localhost:${port}`,
  mailer = null,
  discord = null,
  google = null,
  maxRooms = Number(process.env.MAX_ROOMS) || 8,
} = {}) {
  const port0 = Number(port) || 0;
  const origin0 = origin.replace(/\/+$/, '');
  if (!mailer && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(origin0)) console.warn('WARN: no mailer and a non-local ORIGIN (' + origin0 + '): email login hands the link to whoever asks; set a mailer, or ORIGIN to the public https address.');
  let store;
  if (databaseUrl) {
    const { pgStore } = await import('./store-pg.mjs');
    store = await pgStore({ connectionString: databaseUrl, ssl: process.env.DATABASE_SSL === '1' });
    const done = await store.migrate();
    if (done.length) console.log('[serve] database migrations applied: ' + done.join(', '));
  } else {
    store = memoryStore();
  }
  const svc = accounts({ store, origin: origin0, mailer, secure: origin0.startsWith('https://') });
  // A Discord provider exists only when the deployment configured it; the routes answer 501 otherwise.
  const set = k => { const v = String(process.env[k] || '').trim(); return v && v !== '-' ? v : null; };      // "-" is the guide's "not yet" for a host that wants every field filled
  const discordProvider = discord || (set('DISCORD_CLIENT_ID') && set('DISCORD_CLIENT_SECRET')
    ? discordOAuth({
        clientId: set('DISCORD_CLIENT_ID'),
        clientSecret: set('DISCORD_CLIENT_SECRET'),
        redirectUri: process.env.DISCORD_REDIRECT_URI || `${origin0}/api/login/discord/callback`,
      })
    : null);
  const googleProvider = google || (set('GOOGLE_CLIENT_ID') && set('GOOGLE_CLIENT_SECRET')
    ? googleOAuth({ clientId: set('GOOGLE_CLIENT_ID'), clientSecret: set('GOOGLE_CLIENT_SECRET'), redirectUri: `${origin0}/api/login/google/callback` })
    : null);
  // v0.112.0 (card images online): the on-demand mirror for official card art (git-ignored cache dir).
  const cardImages = cardImageRoute({ mirrorDir: process.env.CARD_IMAGES_DIR || fileURLToPath(new URL('../.card-images', import.meta.url)) });
  let ws = null;
  const api = createApi({ rooms: () => (ws ? ws.listRooms() : []), accounts: svc, store, origin: origin0, mailer, discord: discordProvider, google: googleProvider, staticHtml: CLIENT_HTML, privacyHtml: PRIVACY_HTML, cardImages });      // no wsUrl: the client uses /ws of the address it is on
  ws = await startServer({ server: api, origin: origin0, maxRooms, store, accounts: svc });
  await new Promise((res, rej) => { api.once('error', rej); api.listen(port0, '0.0.0.0', res); });
  ws.port = api.address().port; ws.url = `ws://127.0.0.1:${ws.port}/ws`;
  const close = async () => {
    await ws.close();
    await new Promise(res => api.close(res));
    if (store.close) await store.close();
  };
  return { store, svc, api, ws, httpPort: api.address().port, wsPort: ws.port, close };
}

// Run directly: `node apps/server/src/serve.mjs`.
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  serve().then(({ httpPort }) => console.log(`[serve] http and ws :${httpPort}`)).catch(e => { console.error('[serve] ' + (e && e.message)); process.exit(1); });
}
