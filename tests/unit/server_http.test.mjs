// v0.106.0 (roadmap M7 step 4): the HTTP API over the store and the accounts service. Runs against
// the in-memory reference store and a fixed clock, so no database and no waiting; the login link is
// followed exactly as a browser would (302 -> Set-Cookie -> cookie on the next request).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../../apps/server/src/store.mjs';
import { accounts, COOKIE } from '../../apps/server/src/accounts.mjs';
import { createApi } from '../../apps/server/src/http.mjs';
import { discordOAuth } from '../../apps/server/src/oauth-discord.mjs';

let base = null, server = null, svc = null, store = null;
const t0 = Date.parse('2026-10-24T06:00:00Z');
before(async () => {
  store = memoryStore();
  svc = accounts({ store, now: () => Date.now(), origin: 'http://127.0.0.1', secure: false, linkPath: '/api/login?t=' });
  server = createApi({ accounts: svc, store, origin: 'http://127.0.0.1' });
  await new Promise((res) => server.listen(0, '127.0.0.1', res));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((res) => server.close(res)));

const j = async (path, { method = 'GET', body, cookie } = {}) => {
  const res = await fetch(base + path, {
    method, redirect: 'manual',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  return { status: res.status, data, setCookie: res.headers.get('set-cookie'), location: res.headers.get('location') };
};
const login = async (email = 'odin@example.com') => {
  const r = await j('/api/login', { method: 'POST', body: { email } });
  assert.equal(r.status, 200);
  const out = await j(new URL(r.data.url).pathname + new URL(r.data.url).search);
  assert.equal(out.status, 302);
  assert.match(out.setCookie, new RegExp(`^${COOKIE}=[A-Za-z0-9%_-]+;`));
  return out.setCookie.split(';')[0];
};

test('API01 /health answers and an unknown route is a 404', async () => {
  assert.deepEqual((await j('/health')).data, { ok: true });
  assert.equal((await j('/nope')).status, 404);
  assert.equal((await j('/api/me')).status, 401, 'no session -> 401');
});

test('API02 a login link redeems to a session, and the session names the account', async () => {
  const cookie = await login('odin@example.com');
  const me = await j('/api/me', { cookie });
  assert.equal(me.status, 200);
  assert.equal(me.data.account.email, 'odin@example.com');
  assert.equal(me.data.account.id, (await svc.accountFromCookie(cookie)).id);
});

test('API03 a used link is dead, a broken email is refused, bad json is refused', async () => {
  const r = await j('/api/login', { method: 'POST', body: { email: 'odin@example.com' } });
  const link = new URL(r.data.url);
  await j(link.pathname + link.search);                                    // redeem it once
  assert.equal((await j(link.pathname + link.search)).status, 401, 'second redemption is refused');
  assert.equal((await j('/api/login', { method: 'POST', body: { email: 'nope' } })).status, 400);
  const raw = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(raw.status, 400);
});

test('API04 logout ends the session; the library routes refuse a sessionless request', async () => {
  const cookie = await login('odin@example.com');
  assert.equal((await j('/api/decks', { cookie })).status, 200);
  assert.deepEqual((await j('/api/decks', { cookie })).data, { decks: [] });
  assert.deepEqual((await j('/api/matches', { cookie })).data, { matches: [] });
  assert.equal((await j('/api/logout', { method: 'POST', cookie })).status, 204);
  assert.equal((await j('/api/me', { cookie })).status, 401, 'the row is gone, so the cookie is dead');
  assert.equal((await j('/api/decks', { cookie })).status, 401);
});

test('API05 the deck list returns only the account\'s own slots', async () => {
  const cookie = await login('odin@example.com');
  const mine = (await svc.accountFromCookie(cookie)).id;
  await store.decks.put({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', accountId: mine, slot: 1, name: 'Red', format: 'standard', cards: { 'BS75-001': 3 } });
  const other = await login('other@example.com');                                     // a second account, so the foreign key is happy
  await store.decks.put({ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', accountId: (await svc.accountFromCookie(other)).id, slot: 1, name: 'Other', format: 'eternal', cards: {} });
  const r = await j('/api/decks', { cookie });
  assert.equal(r.data.decks.length, 1, 'the list is scoped to the session account');
  assert.equal(r.data.decks[0].name, 'Red');
});

test('API06 cookie-only auth: the account id is never taken from a query string', async () => {
  const cookie = await login('odin@example.com');
  assert.equal((await j('/api/me?accountId=whatever', { cookie })).status, 200, 'query params are ignored');
  assert.equal((await j('/api/me')).status, 401, 'and without a cookie they do not help');
});

test('API07 the Discord OAuth routes: authorize redirects to the provider; the callback exchanges and logs in', async () => {
  const discord = discordOAuth({
    clientId: 'cid', clientSecret: 'secret', redirectUri: 'https://play.example/cb',
    fetchImpl: async (url) => {
      if (String(url).endsWith('/api/oauth2/token')) return { ok: true, json: async () => ({ access_token: 'tok' }) };
      return { ok: true, json: async () => ({ id: '987654321', username: 'OdinDiscord' }) };
    }
  });
  const srv = createApi({ accounts: svc, store, origin: 'http://127.0.0.1', discord });
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  const b = `http://127.0.0.1:${srv.address().port}`;
  try {
    const start = await fetch(b + '/api/login/discord', { redirect: 'manual' });
    assert.equal(start.status, 302);
    const loc = new URL(start.headers.get('location'));
    assert.equal(loc.origin + loc.pathname, 'https://discord.com/oauth2/authorize');
    const state = loc.searchParams.get('state');
    assert.equal(discord.validState(state), true);

    const cb = await fetch(b + '/api/login/discord/callback?code=c&state=' + encodeURIComponent(state), { redirect: 'manual', headers: { Cookie: start.headers.get('set-cookie').split(';')[0] } });
    assert.equal((await fetch(b + '/api/login/discord/callback?code=c&state=' + encodeURIComponent(state), { redirect: 'manual' })).status, 400, 'a valid state without the cookie of this browser is refused');
    assert.equal(cb.status, 302);
    assert.equal(cb.headers.get('location'), '/');
    const cookie = cb.headers.get('set-cookie').split(';')[0];
    const me = await fetch(b + '/api/me', { headers: { Cookie: cookie } }).then((r) => r.json());
    assert.equal(me.account.displayName, 'OdinDiscord');
    assert.equal(me.account.email, null, 'a Discord account carries no email');

    assert.equal((await fetch(b + '/api/login/discord/callback?code=c&state=nope', { redirect: 'manual' })).status, 400, 'a forged state is refused');
  } finally {
    await new Promise((res) => srv.close(res));
  }
});

test('API08 without a Discord provider the OAuth routes answer 501, never crash', async () => {
  assert.equal((await j('/api/login/discord')).status, 501);
  assert.equal((await j('/api/login/discord/callback?code=c&state=s')).status, 501);
});

test('API09 /api/config reports the ws endpoint and whether Discord sign-in is offered', async () => {
  // The base server has no ws URL and no Discord provider.
  assert.deepEqual((await j('/api/config')).data, { ok: true, wsUrl: null, discord: false, google: false, email: true });
  const discord = discordOAuth({ clientId: 'cid', clientSecret: 'secret', redirectUri: 'https://play.example/cb' });
  const srv = createApi({ accounts: svc, store, origin: 'http://127.0.0.1', discord, wsUrl: 'ws://127.0.0.1:9000' });
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  try {
    const b = `http://127.0.0.1:${srv.address().port}`;
    assert.deepEqual(await fetch(b + '/api/config').then((r) => r.json()), { ok: true, wsUrl: 'ws://127.0.0.1:9000', discord: true, google: false, email: true });
  } finally {
    await new Promise((res) => srv.close(res));
  }
});

test('login link is never handed back on an https origin without a mailer (and no account is created)', async () => {
  const st = memoryStore(), sv = createApi({ accounts: accounts({ store: st, origin: 'https://play.example', linkPath: '/api/login?t=' }), store: st, origin: 'https://play.example' });
  await new Promise((res) => sv.listen(0, '127.0.0.1', res));
  try {
    const r = await fetch(`http://127.0.0.1:${sv.address().port}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'victim@example.com' }) });
    const text = await r.text();
    assert.equal(r.status, 501);
    assert.equal(text.includes('t='), false);
    assert.equal(await st.accounts.byLogin({ email: 'victim@example.com' }), null);
  } finally { await new Promise((res) => sv.close(res)); }
});

test('API-D decks in the account: save, replace by name, 8 at most, delete; bad input and other sites are refused', async () => {
  const cookie = await login('decks@example.com'), save = (body, c = cookie) => j('/api/decks', { method: 'POST', body, cookie: c }), D = { format: 'standard', cards: { 'BS75-001': 3 } };
  assert.equal((await save({ name: 'A', ...D }, null)).status, 401);
  assert.deepEqual((await save({ name: 'A', ...D })).data.decks.map(d => [d.slot, d.name]), [[1, 'A']]);
  const clash = await save({ name: 'A', ...D }); assert.equal(clash.status, 409); assert.equal(clash.data.exists, true, 'saved from another device in the meantime: ask first');
  const again = (await save({ name: 'A', format: 'eternal', cards: { 'BS75-002': 1 }, replace: true })).data.decks; assert.equal(again.length, 1); assert.deepEqual(again[0].cards, { 'BS75-002': 1 });
  for (const n of 'BCDEFGH') assert.equal((await save({ name: n, ...D })).status, 200);
  assert.equal((await save({ name: 'I', ...D })).status, 409);
  const del = async slot => j('/api/decks/delete', { method: 'POST', body: { slot, id: (await j('/api/decks', { cookie })).data.decks.find(d => d.slot === slot).id }, cookie }), old = (await j('/api/decks', { cookie })).data.decks.find(d => d.slot === 3);
  assert.equal((await del(3)).data.decks.length, 7);
  assert.equal((await save({ name: 'I', ...D })).data.decks.find(d => d.name === 'I').slot, 3, 'the free place is used');
  const stale = await j('/api/decks/delete', { method: 'POST', body: { slot: 3, id: old.id }, cookie }); assert.equal(stale.status, 409, 'an old row does not delete the deck that has its place now'); assert.equal(stale.data.stale, true);
  await del(4);      // room for one more: the refusals below are about the input
  for (const bad of [{ name: '', ...D }, { name: 'Z', format: 'x', cards: {} }, { name: 'Z', format: 'standard', cards: { X: -1 } }, { name: 'Z', format: 'standard', cards: 'x' }]) assert.equal((await save(bad)).status, 400, JSON.stringify(bad));
  const form = await fetch(base + '/api/decks', { method: 'POST', headers: { 'Content-Type': 'text/plain', Cookie: cookie }, body: JSON.stringify({ name: 'A', ...D }) }); assert.equal(form.status, 415);
});

test('API-M the match history hides decks and foreign ids; a replay is only for the two who played', async () => {
  const cookie = await login('hist@example.com'), other = await login('stranger@example.com'), me = await svc.accountFromCookie(cookie);
  const m = (id, turns, more = {}) => ({ id, format: 'standard', seed: 5, deckA: { 'BS75-001': 3 }, deckB: { 'BS75-002': 3 }, build: '0.1.0', winner: 'opponent', turns, seats: [{ seat: 'player', displayName: 'Ann' }, { seat: 'opponent', accountId: me.id, displayName: 'Me' }], replay: { record: { v: 2 }, logHash: 'deadbeef' }, ...more });
  const A = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', B = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  await store.matches.record(m(A, 9)); await store.matches.record(m(B, 2, { replay: null }));
  const list = (await j('/api/matches', { cookie })).data.matches;
  assert.deepEqual(list.map(({ at, ...x }) => x), [{ id: B, format: 'standard', build: '0.1.0', winner: 'opponent', turns: 2, seat: 'opponent', vs: 'Ann', bot: false, replay: false }, { id: A, format: 'standard', build: '0.1.0', winner: 'opponent', turns: 9, seat: 'opponent', vs: 'Ann', bot: false, replay: true }], 'newest first');
  assert.ok(list.every(x => Date.parse(x.at) > 0));
  assert.deepEqual((await j(`/api/matches/${A}/replay`, { cookie })).data, { record: { v: 2 } });
  assert.equal((await j(`/api/matches/${B}/replay`, { cookie })).status, 404);
  assert.equal((await j(`/api/matches/${A}/replay`, { cookie: other })).status, 404); assert.equal((await j(`/api/matches/${A}/replay`)).status, 401);
});
