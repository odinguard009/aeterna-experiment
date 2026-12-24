// Google sign-in (2026-12-24): the provider module alone, then the whole round through the HTTP API with a stubbed Google.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { googleOAuth } from '../../apps/server/src/oauth-google.mjs';
import { createApi } from '../../apps/server/src/http.mjs';
import { memoryStore } from '../../apps/server/src/store.mjs';
import { accounts } from '../../apps/server/src/accounts.mjs';

const CFG = { clientId: 'cid', clientSecret: 'secret', redirectUri: 'https://play.example/api/login/google/callback' };
const claimsOk = { iss: 'https://accounts.google.com', aud: 'cid', sub: '112233445566778899000', exp: Math.floor(Date.now() / 1000) + 600 };
const stub = (claims, seen = {}) => async (url, init) => {
  seen.url = String(url); seen.body = String(init.body);
  return { ok: true, status: 200, json: async () => ({ id_token: ['h', Buffer.from(JSON.stringify(claims)).toString('base64url'), 's'].join('.') }) };
};

test('GO01 asks only for openid, and turns a code into the stable Google id', async () => {
  const seen = {}, g = googleOAuth({ ...CFG, fetchImpl: stub(claimsOk, seen) });
  const u = new URL(g.authorizeUrl('st'));
  assert.equal(u.origin + u.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(u.searchParams.get('scope'), 'openid', 'no name and no email are requested');
  assert.equal(u.searchParams.get('redirect_uri'), CFG.redirectUri);
  assert.deepEqual(await g.exchange('code1'), { googleId: claimsOk.sub });
  assert.equal(seen.url, 'https://oauth2.googleapis.com/token');
  assert.match(seen.body, /grant_type=authorization_code/);
});

test('GO02 refuses a token for another app, from another issuer, an expired one and an unreadable one', async () => {
  for (const bad of [{ aud: 'other' }, { iss: 'https://evil.example' }, { exp: 1 }, { sub: '' }]) {
    await assert.rejects(() => googleOAuth({ ...CFG, fetchImpl: stub({ ...claimsOk, ...bad }) }).exchange('c'), /googleOAuth/);
  }
  await assert.rejects(() => googleOAuth({ ...CFG, fetchImpl: async () => ({ ok: true, json: async () => ({ id_token: 'x' }) }) }).exchange('c'), /no user/);
  await assert.rejects(() => googleOAuth({ ...CFG, fetchImpl: async () => ({ ok: false, status: 400 }) }).exchange('c'), /400/);
  assert.throws(() => googleOAuth({ clientId: 'x' }), /required/);
});

test('GO03 HTTP: first sign-in makes an account, the second finds it; rename, delete, cancel and a stolen callback', async () => {
  const store = memoryStore(), svc = accounts({ store });
  const srv = createApi({ accounts: svc, store, origin: 'http://127.0.0.1', google: googleOAuth({ ...CFG, fetchImpl: stub(claimsOk) }) });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = `http://127.0.0.1:${srv.address().port}`, get = (p, h = {}) => fetch(b + p, { redirect: 'manual', headers: h });
  const signIn = async () => {
    const start = await get('/api/login/google');
    const state = new URL(start.headers.get('location')).searchParams.get('state'), oauthCookie = start.headers.get('set-cookie').split(';')[0];
    const cb = '/api/login/google/callback?code=c&state=' + encodeURIComponent(state);
    assert.equal((await get(cb)).status, 400, 'the callback link alone, in another browser, signs nobody in');
    const res = await get(cb, { Cookie: oauthCookie });
    assert.equal(res.status, 302); assert.equal(res.headers.get('location'), '/');
    return res.headers.getSetCookie().find((c) => c.startsWith('aeterna_session=')).split(';')[0];
  };
  const post = (p, body, Cookie, type = 'application/json') => fetch(b + p, { method: 'POST', headers: { 'Content-Type': type, Cookie }, body: JSON.stringify(body) });
  try {
    const c1 = await signIn(), me1 = (await (await get('/api/me', { Cookie: c1 })).json()).account;
    assert.match(me1.displayName, /^Player \d{4}$/, 'a neutral name, never the real one'); assert.equal(me1.email, null);
    const c2 = await signIn(), me2 = (await (await get('/api/me', { Cookie: c2 })).json()).account;
    assert.equal(me2.id, me1.id, 'the same Google account is the same player');

    assert.equal((await (await post('/api/me', { displayName: '  Odin \u0007 ' }, c1)).json()).account.displayName, 'Odin');
    assert.equal((await post('/api/me', { displayName: ' ' }, c1)).status, 400);
    assert.equal((await post('/api/me', { displayName: 'x'.repeat(25) }, c1)).status, 400);
    assert.equal((await post('/api/me', { displayName: 'Evil' }, c1, 'text/plain')).status, 415, 'a form of another site is refused');
    assert.equal((await post('/api/me/delete', {}, 'x=1')).status, 401);

    assert.equal((await post('/api/me/delete', {}, c1)).status, 200);
    assert.equal((await get('/api/me', { Cookie: c2 })).status, 401, 'every session of the account is gone');
    assert.equal(await store.accounts.byLogin({ googleId: claimsOk.sub }), null);

    const cancel = await get('/api/login/google/callback?error=access_denied');
    assert.equal(cancel.status, 302); assert.equal(cancel.headers.get('location'), '/');
  } finally { await new Promise((r) => srv.close(r)); }
});
