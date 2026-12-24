/* ---------------------------------------------------------------------
   HTTP API (roadmap M7 step 4): the account and library routes over the store.

   A tiny node:http router - no framework, no new dependency - that the WebSocket
   room server (run.mjs) can run next to, or a future M8 client can call. Every
   route that touches private data goes through the session cookie; the account
   id is never read from a query string or a body (accounts.mjs owns that rule).

   Routes:
     GET  /health                -> { ok: true }
     GET  /api/config            -> { wsUrl } (the room server's WebSocket endpoint; the online client asks this first)
     GET  /  (staticHtml set)    -> the built single-file client (M8: the server serves the online client)
     GET  /assets/card-images/*   -> official card art, mirrored on demand from the Fandom wiki (v0.112.0)
     POST /api/login   {email}   -> asks accounts for a one-time link; without a
                                    mailer the link is returned so a local run works
     GET  /api/login?t=<token>   -> redeems the link, Set-Cookie, redirects to /
     GET  /api/login/discord           -> the Discord OAuth2 authorize URL (needs `discord`)
     GET  /api/login/discord/callback  -> exchanges the code, Set-Cookie, redirects to /
     GET  /api/login/google (+ /callback) -> the same with Google (needs `google`)
     GET  /api/rooms             -> the open rooms: waiting for a player, or playing (to watch)
     GET  /api/me                -> the logged-in account, or 401
     POST /api/me {displayName}  -> change the name other players see
     POST /api/me/delete         -> delete the account and sign out
     GET  /privacy.html          -> what the server stores
     POST /api/logout            -> drops the session cookie
     GET  /api/decks             -> the account's deck slots (401 without a session)
     POST /api/decks             -> save a deck {name, format, cards, keyCard}; /api/decks/delete {slot}
     GET  /api/matches           -> the account's match history, newest first; /api/matches/<id>/replay
   --------------------------------------------------------------------- */
import http from 'node:http';
import { gzipSync } from 'node:zlib';
import { createHash, randomUUID } from 'node:crypto';
import { SLOT_RANGE } from './store.mjs';
import { readCookie } from './accounts.mjs';

const JSON_HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { ...JSON_HEAD, ...headers });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve) => {
  let b = '';
  req.on('data', (c) => { b += c; if (b.length > 64 * 1024) req.destroy(); });
  req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { resolve({ __parseError: e.message }); } });
});

/**
 * @param {{ accounts: object, store?: object, origin?: string, mailer?: function, staticHtml?: string, wsUrl?: string }} deps
 * @returns an http.Server. The store is only used for the deck and match list routes; staticHtml serves the
 *          built client at / (M8 online client) when the server runs the web app itself; wsUrl is the room
 *          server's WebSocket endpoint, told to the client through /api/config.
 */
export function createApi({ accounts, store = null, origin = 'http://localhost:8080', mailer = null, discord = null, google = null, staticHtml = null, privacyHtml = null, wsUrl = null, cardImages = null, rooms = null } = {}) {
  if (!accounts || !accounts.requestLogin || !accounts.consumeLogin || !accounts.accountFromCookie) {
    throw new Error('createApi: an accounts service is required');
  }
  const providers = { discord, google };
  const page = staticHtml ? { gz: gzipSync(staticHtml), tag: '"' + createHash('sha256').update(staticHtml).digest('hex').slice(0, 24) + '"' } : null;      // about 6 MB as text: sent compressed, and not again when unchanged
  if (google && typeof accounts.loginWithGoogle !== 'function') throw new Error('createApi: Google sign-in needs accounts.loginWithGoogle');
  if (discord && typeof accounts.loginWithDiscord !== 'function') {
    throw new Error('createApi: Discord OAuth needs accounts.loginWithDiscord');
  }
  const self = http.createServer(async (req, res) => {
    const url = new URL(req.url, origin);
    const p = url.pathname;
    const m = (req.method || 'GET').toUpperCase();
    try {
      if (p === '/health' && m === 'GET') return send(res, 200, { ok: true });

      // v0.112.0 (card images online): the on-demand mirror for official card art. Opt-in: only
      // mounted when the caller passes a `cardImages` handler (serve.mjs does; the tests may not).
      if (cardImages && p.startsWith('/assets/card-images/')) {
        await cardImages(req, res, p);
        return;
      }

      // M8 part 2: discord tells the online lobby whether to offer the "Continue with Discord" sign-in
      // (the OAuth routes answer 501 without a provider, so the client hides the button instead).
      if (p === '/api/rooms' && m === 'GET') return send(res, 200, { ok: true, rooms: rooms ? rooms() : [] });      // open rooms: names and room codes, nothing of the decks
      if (p === '/api/config' && m === 'GET') return send(res, 200, { ok: true, wsUrl: (typeof wsUrl === 'function' ? wsUrl() : wsUrl) || null, discord: !!discord, google: !!google, email: !!mailer || !origin.startsWith('https://') });

      // M8 online client: the server serves the built single file at / and /index.html. Without a build it
      // answers a small JSON banner (the API routes below are unaffected; /health stays the liveness probe).
      if ((p === '/' || p === '/index.html') && m === 'GET') {
        if (staticHtml) {
          const h = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ETag: page.tag, Vary: 'Accept-Encoding' };
          if (req.headers['if-none-match'] === page.tag) { res.writeHead(304, h); return res.end(); }
          const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
          res.writeHead(200, gz ? { ...h, 'Content-Encoding': 'gzip' } : h);
          return res.end(gz ? page.gz : staticHtml);
        }
        if (p === '/') return send(res, 200, { ok: true, service: 'aeterna-server', note: 'no client build served (run tools/build.mjs)' });
      }

      if (p === '/privacy.html' && m === 'GET' && privacyHtml) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(privacyHtml); }

      if (p === '/api/login' && m === 'POST') {
        const body = await readBody(req);
        if (body.__parseError) return send(res, 400, { error: 'bad json: ' + body.__parseError });
        // Handing the link back to whoever typed the address is an account takeover on a public (https) origin: refuse there.
        if (!mailer && origin.startsWith('https://')) return send(res, 501, { error: 'email login needs a mailer on this server' });
        const out = await accounts.requestLogin({ email: body.email, displayName: body.displayName });
        // A mailer means the link left the process; otherwise it comes back so a local run can follow it.
        return send(res, mailer ? 202 : 200, { ok: true, ...(mailer ? {} : { url: out.url }) });
      }

      if (p === '/api/login' && m === 'GET') {
        const out = await accounts.consumeLogin(url.searchParams.get('t'));
        if (!out) return send(res, 401, { error: 'this link is unknown, used or expired' });
        res.writeHead(302, { Location: '/', 'Set-Cookie': out.cookie });
        return res.end();
      }

      // OAuth (Discord, Google): start the dance, then its callback. Without the provider the route answers 501.
      // The state also sits in a short-lived cookie, so a callback link made in another browser signs nobody in.
      const oa = /^\/api\/login\/(discord|google)(\/callback)?$/.exec(p);
      if (oa && m === 'GET') {
        const provider = providers[oa[1]], name = oa[1] === 'google' ? 'Google' : 'Discord';
        if (!provider) return send(res, 501, { error: name + ' OAuth is not configured' });
        const stateCookie = (v, age) => `aeterna_oauth=${v}; Path=/api/login; HttpOnly; SameSite=Lax; Max-Age=${age}${origin.startsWith('https://') ? '; Secure' : ''}`;
        if (!oa[2]) {
          const state = provider.newState();
          res.writeHead(302, { Location: provider.authorizeUrl(state), 'Set-Cookie': stateCookie(state, 600), 'Cache-Control': 'no-store' });
          return res.end();
        }
        const code = url.searchParams.get('code'), state = url.searchParams.get('state');
        if (url.searchParams.get('error')) { res.writeHead(302, { Location: '/', 'Set-Cookie': stateCookie('', 0) }); return res.end(); }      // the player pressed Cancel
        if (!code || !state || !provider.validState(state) || readCookie(req.headers.cookie, 'aeterna_oauth') !== state) return send(res, 400, { error: `bad ${name} callback (missing or bad code/state); start the sign-in again` });
        let user;
        try { user = await provider.exchange(code); }
        catch (e) { console.error('[login] ' + String(e && e.message)); return send(res, 401, { error: name + ' did not confirm the sign-in; try again' }); }
        const out = await (oa[1] === 'google' ? accounts.loginWithGoogle(user) : accounts.loginWithDiscord(user));
        res.writeHead(302, { Location: '/', 'Set-Cookie': [out.cookie, stateCookie('', 0)], 'Cache-Control': 'no-store' });
        return res.end();
      }

      if (p === '/api/me' && m === 'GET') {
        const account = await accounts.accountFromCookie(req.headers.cookie);
        return account ? send(res, 200, { account: { id: account.id, email: account.email, displayName: account.displayName } })
          : send(res, 401, { error: 'no session' });
      }

      if ((p === '/api/me' || p === '/api/me/delete') && m === 'POST') {
        // a cross-site form can only send text/plain or form data, so asking for JSON (plus SameSite=Lax) keeps other sites out
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'send JSON' });
        const account = await accounts.accountFromCookie(req.headers.cookie);
        if (!account) return send(res, 401, { error: 'no session' });
        const body = await readBody(req);
        if (p === '/api/me') { const a = await accounts.rename(account.id, body.displayName); return send(res, 200, { account: { id: a.id, email: a.email, displayName: a.displayName } }); }
        await accounts.remove(account.id);
        return send(res, 200, { ok: true }, { 'Set-Cookie': accounts.cookieFor('', 0) });
      }

      if (p === '/api/logout' && m === 'POST') {
        await accounts.signOut(req.headers.cookie);
        res.writeHead(204, { 'Set-Cookie': `${accounts.cookieFor ? accounts.cookieFor('', 0) : 'aeterna_session=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax'}` });
        return res.end();
      }

      // private library routes: the only paths that require a session, so an unknown path falls
      // through to a 404 rather than a misleading 401
      if ((p === '/api/decks' && m === 'GET') || (p === '/api/matches' && m === 'GET')) {
        if (!store) return send(res, 501, { error: 'no store configured' });
        const account = await accounts.accountFromCookie(req.headers.cookie);
        if (!account) return send(res, 401, { error: 'no session' });
        if (p === '/api/decks') return send(res, 200, { decks: await store.decks.list(account.id) });
        return send(res, 200, { matches: await store.matches.listOf(account.id, { limit: 50 }) });
      }

      // the replay of a finished match, only for the two who played it (it shows both hands)
      const rp = /^\/api\/matches\/([0-9a-f-]{36})\/replay$/.exec(p);
      if (rp && m === 'GET') {
        if (!store) return send(res, 501, { error: 'no store configured' });
        const account = await accounts.accountFromCookie(req.headers.cookie);
        if (!account) return send(res, 401, { error: 'no session' });
        const match = await store.matches.get(rp[1]), mine = match && match.seats.some((s) => s.accountId === account.id);
        const replay = mine ? await store.matches.replay(rp[1]) : null;
        return replay ? send(res, 200, { record: replay.record }) : send(res, 404, { error: 'no replay of this match' });
      }

      // decks in the account: a deck with the same name is replaced only on request (replace: true), else the first free slot is used
      if ((p === '/api/decks' || p === '/api/decks/delete') && m === 'POST') {
        if (!store) return send(res, 501, { error: 'no store configured' });
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'send JSON' });
        const account = await accounts.accountFromCookie(req.headers.cookie);
        if (!account) return send(res, 401, { error: 'no session' });
        const body = await readBody(req), list = await store.decks.list(account.id);
        if (p === '/api/decks/delete') {
          if (!list.some((d) => d.id === body.id && d.slot === body.slot)) return send(res, 409, { error: 'this deck was changed on another device; the list is new now', stale: true });
          await store.decks.remove(account.id, body.slot);
        }
        else {
          const name = String(body.name || '').trim(), same = list.find((d) => d.name === name);
          if (same && body.replace !== true) return send(res, 409, { error: 'a deck with this name is already saved', exists: true });      // the page asks first: its list can be older than a save from another device
          let slot = same ? same.slot : SLOT_RANGE.min;
          if (!same) while (list.some((d) => d.slot === slot)) slot++;
          if (slot > SLOT_RANGE.max) return send(res, 409, { error: `your account already holds ${SLOT_RANGE.max} decks; delete one first` });
          await store.decks.put({ id: same ? same.id : randomUUID(), accountId: account.id, slot, name, format: body.format, cards: body.cards, keyCard: body.keyCard || null });
        }
        return send(res, 200, { decks: await store.decks.list(account.id) });
      }

      return send(res, 404, { error: 'not found' });
    } catch (e) {
      if (e && e.name === 'TypeError' && /valid email|store:|accounts:/.test(e.message)) return send(res, 400, { error: e.message });
      send(res, 500, { error: String(e && e.message) });
    }
  });
  self.on('clientError', (err, socket) => socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'));
  return self;
}
