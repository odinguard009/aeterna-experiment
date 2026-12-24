// CI only (job `db`): the public path of online play. Runs the match server and Cloudflare's own Pages runtime (wrangler pages dev) with functions/, then
// goes through the Pages address like a browser: page, /api/config, an account over a cookie, the Google redirect, a WebSocket match. Usage: node tools/check_proxy.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, copyFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { serve } from '../apps/server/src/serve.mjs';

const PAGES = 'http://127.0.0.1:8788';
mkdirSync('dist', { recursive: true }); copyFileSync('index.html', 'dist/index.html');
const google = { newState: () => 's', validState: (s) => s === 's', authorizeUrl: () => 'https://accounts.google.com/o/oauth2/v2/auth?x=1', exchange: async () => ({ googleId: '99' + Date.now() }) };
const s = await serve({ port: 8790, origin: PAGES, google });
const w = spawn('npx', ['--yes', 'wrangler@4.177.0', 'pages', 'dev', 'dist', '--ip', '127.0.0.1', '--port', '8788', '--binding', `AETERNA_SERVER=http://127.0.0.1:${s.httpPort}`], { stdio: 'inherit', detached: true });
let code = 1;
try {
  let cfg = null;
  for (let i = 0; i < 90 && !cfg; i++) { await new Promise((r) => setTimeout(r, 1000)); cfg = await fetch(PAGES + '/api/config').then((r) => r.json()).catch(() => null); }
  assert.ok(cfg && cfg.ok && cfg.google, 'config through the proxy: ' + JSON.stringify(cfg));
  assert.match(await (await fetch(PAGES + '/')).text(), /<title>/, 'the page itself is still static');

  const start = await fetch(PAGES + '/api/login/google', { redirect: 'manual' });
  assert.equal(start.status, 302, 'the redirect reaches the browser'); assert.match(start.headers.get('location'), /^https:\/\/accounts\.google\.com/);
  const back = await fetch(PAGES + '/api/login/google/callback?code=c&state=s', { redirect: 'manual', headers: { Cookie: start.headers.getSetCookie()[0].split(';')[0] } });
  assert.equal(back.status, 302);
  const cookie = back.headers.getSetCookie().find((c) => c.startsWith('aeterna_session=')).split(';')[0];
  const renamed = await fetch(PAGES + '/api/me', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: '{"displayName":"Proxy"}' }).then((r) => r.json());
  assert.equal(renamed.account.displayName, 'Proxy', 'a POST body and the cookie pass');

  const got = await new Promise((res, rej) => {
    const sock = new WebSocket(PAGES.replace('http', 'ws') + '/ws', { headers: { Cookie: cookie, Origin: PAGES } }), seen = [];
    setTimeout(() => rej(new Error('no match over the proxy; got ' + JSON.stringify(seen))), 60000).unref();
    sock.on('open', () => sock.send(JSON.stringify({ t: 'join', room: 'PROXY', seat: 'player', deck: 'std01' })));
    sock.on('message', (m) => { const t = JSON.parse(String(m)).t; seen.push(t); if (seen.includes('decide') && seen.includes('view')) { sock.close(); res(seen); } });      // the first question can come before the first board
    sock.on('error', rej);
  });
  assert.equal(got[0], 'welcome');
  assert.ok(s.ws.rooms.rooms.get('PROXY').seats.player.accountId, 'the socket is signed in through the proxy');
  console.log('proxy check ok'); code = 0;
} catch (e) { console.error(e); } finally { try { process.kill(-w.pid); } catch (e) { /* already gone */ } }
process.exit(code);
