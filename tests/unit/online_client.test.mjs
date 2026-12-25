// v0.108.0 (roadmap M8 part 1): the online client. M8-40 checks the frame the server streams carries everything the
// board renderer needs (the step list, the seat's hand uids, and each field card's heavy flag + current BP). M8-41 is
// the end-to-end proof: the built client, served by the server, plays a whole online match against the server bot to
// the end (auto-answered, so the run is deterministic and needs no human).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstAnswer, loadEngine } from '../../packages/engine/headless.mjs';
import { newRoomHost } from '../../apps/server/src/host.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

test('M8-40 the server frame carries the online fields: steps, the seat hand uids (hu), and each field card its heavy flag and current BP', async () => {
  const E = loadEngine({ sim: false, format: 'standard' });
  const frames = [];
  const H = newRoomHost(E, { send: (msg, key) => { if (msg.t === 'view') frames.push({ key, frame: msg.frame }); } });
  H.register('player');
  assert.equal(H.start({ seed: 4, deck: 'std01', deckB: 'std03' }).ok, true);
  // drive decisions until a field card appears (the first summon), then stop - no need to run the whole match
  let guard = 8000;
  while (guard-- > 0) {
    const o = H.pending();
    if (o) { if (o.d.kind === 'action' || o.d.kind === 'payment') H.answerCPU(o.seat); else H.answer(o.seat, firstAnswer(o.seat, o.d)); }
    if (frames.some(f => f.frame.p.player.spirits.length + f.frame.p.player.nexus.length + f.frame.p.opponent.spirits.length + f.frame.p.opponent.nexus.length > 0)) break;
    await sleep(2);
  }
  H.stop();
  const withField = frames.find(f => f.frame.p.player.spirits.length + f.frame.p.player.nexus.length + f.frame.p.opponent.spirits.length + f.frame.p.opponent.nexus.length > 0);
  assert.ok(withField, 'a field card appeared within the first few turns');
  let withHu = 0, withLog = 0;
  for (const { key, frame } of frames) {
    assert.ok(Array.isArray(frame.steps) && frame.steps.length >= 5, 'every frame carries the step list');
    assert.ok(Array.isArray(frame.log), 'every seat frame carries the game log (v0.110.0)');
    if (key === 'player' && Array.isArray(frame.p.player.hand) && Array.isArray(frame.p.player.hu) && frame.p.player.hu.length === frame.p.player.hand.length) withHu++;
    if (Array.isArray(frame.log) && frame.log.length > 0) withLog++;
  }
  assert.ok(withHu > 0, 'the seat frames carry hand uids matching the hand ids');
  assert.ok(withLog > 0, 'the seat frames carry a non-empty game log');
  for (const f of withField.frame.p.player.spirits.concat(withField.frame.p.player.nexus, withField.frame.p.opponent.spirits, withField.frame.p.opponent.nexus)) {
    assert.equal(typeof f.h, 'number', 'the heavy flag is present');
    assert.equal(typeof f.bp, 'number', 'the current BP is present');
    assert.equal(typeof f.lv, 'number', 'the level is present');
  }
});

let ws = null;
try { ws = (await import('ws')).default; } catch (e) { ws = null; }
const SKIP = ws ? false : 'ws is not installed here (CI runs it): npm install --no-save ws@8';

test('M8-41 browser: the served client plays a whole online match against the server bot to the end', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  const s = await serve({ port: 0, wsPort: 0 });
  let page = null;
  try {
    page = await (await getBrowser()).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.goto(`http://127.0.0.1:${s.httpPort}/`);
    await page.waitForFunction(() => !!window.BS && typeof BS.onlineStart === 'function');
    // auto-answer every decision (the server's own CPU policy plays the seat): a deterministic full match
    await page.evaluate(() => { BS.onlineAuto(true); BS.onlineStart(); return 1; });
    await page.waitForFunction(() => { const o = BS.online(); return o && o.over; }, null, { timeout: 60000 });
    const r = await page.evaluate(() => { const o = BS.online(); return { over: o.over, seat: o.seat, hasFrame: !!o.frame, token: typeof o.token }; });
    assert.deepEqual(errors, [], 'no page errors during the online match');
    assert.equal(r.over, true, 'the online match ended');
    assert.equal(r.seat, 'player', 'the client held the player seat');
    assert.equal(r.hasFrame, true, 'the client rendered server frames');
    assert.equal(r.token, 'string', 'the seat got a reconnect token');
  } finally {
    if (page) await page.close();
    await closeBrowser();
    await s.close();
  }
});

test('M8-42 browser: the online lobby renders account state and a private room code joins that room', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  const s = await serve({ port: 0, wsPort: 0 });
  let page = null;
  try {
    page = await (await getBrowser()).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.goto(`http://127.0.0.1:${s.httpPort}/`);
    await page.waitForFunction(() => !!window.BS && typeof BS.renderOnlineLobby === 'function');
    // The lobby: server reachable, no session, the active deck is Standard-legal.
    await page.evaluate(() => BS.renderOnlineLobby());
    await page.waitForFunction(() => {
      const el = document.getElementById('onl-account');
      return !!el && /Not signed in/.test(el.textContent || '');
    });
    const lobby = await page.evaluate(() => ({
      account: BS.onlineAccount(),
      server: document.getElementById('onl-server').textContent,
      deck: document.getElementById('onl-deck').textContent,
    }));
    assert.equal(lobby.account, null, 'no session -> the account panel reads "not signed in"');
    assert.match(lobby.server, /Reachable/);
    assert.match(lobby.deck, /legal in STANDARD/);
    // A private room code joins that exact room (the room id is the shareable code).
    await page.evaluate(() => { BS.onlineAuto(true); return BS.onlineStart('ABCD12'); });
    await page.waitForFunction(() => { const o = BS.online(); return o && o.room === 'ABCD12' && o.seat === 'player'; });
    const joined = await page.evaluate(() => { const o = BS.online(); return { room: o.room, seat: o.seat }; });
    assert.deepEqual(joined, { room: 'ABCD12', seat: 'player' });
    assert.deepEqual(errors, [], 'no page errors while rendering the lobby and joining the room');
  } finally {
    if (page) await page.close();
    await closeBrowser();
    await s.close();
  }
});

test('P1 browser: two served clients play a friend room to the end; seat 2 sees itself at the bottom', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  const s = await serve({ port: 0, wsPort: 0 });
  let a = null, b = null;
  try {
    const br = await getBrowser();
    a = await br.newPage(); b = await br.newPage();
    const errors = [];
    for (const p of [a, b]) p.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    for (const p of [a, b]) { await p.goto(`http://127.0.0.1:${s.httpPort}/`); await p.waitForFunction(() => !!window.BS && typeof BS.onlineStart === 'function'); }
    const code = 'FRIEND-T1';
    await a.evaluate(c => { BS.onlineAuto(true); BS.onlineStart(c, { pvp: true, seat: 'player' }); return 1; }, code);
    await a.waitForFunction(() => { const o = BS.online(); return o && o.seat === 'player' && !o.frame; }, null, { timeout: 15000 });
    const waiting = await a.evaluate(() => document.getElementById('app').textContent);
    assert.match(waiting, /Waiting for the other player/, 'seat 1 waits and shows the room code');
    assert.match(waiting, /FRIEND-T1/);
    await b.evaluate(c => { BS.onlineAuto(true); BS.onlineStart(c, { pvp: true, seat: 'opponent' }); return 1; }, code);
    await b.waitForFunction(() => { const o = BS.online(); return o && o.seat === 'opponent' && !!o.frame; }, null, { timeout: 30000 });
    const early = await b.evaluate(() => { const o = BS.online(); return { seat: o.seat, me: o.frame.p.player.name, them: o.frame.p.opponent.name, hand: Array.isArray(o.frame.p.player.hand), voidType: typeof o.frame.p.player.void, theirs: typeof o.frame.p.opponent.hand }; });
    assert.equal(early.me, 'You'); assert.equal(early.them, 'Opponent');
    assert.equal(early.voidType, 'number', 'the frame carries the Void count (the board showed "undefined" before)');
    assert.equal(early.hand, true, 'seat 2 reads its own hand as the bottom side');
    assert.equal(early.theirs, 'number', "seat 2 sees only a count for the other player's hand");
    for (const p of [a, b]) await p.waitForFunction(() => { const o = BS.online(); return o && o.over; }, null, { timeout: 90000 });
    assert.deepEqual(errors, [], 'no page errors');
  } finally {
    if (a) await a.close();
    if (b) await b.close();
    await closeBrowser();
    await s.close();
  }
});

/** Two served pages in one friend room, nobody answers by itself; run(a, b, s) drives them. */
async function twoPages(run) {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  const s = await serve({ port: 0 }), pages = [], errors = [];
  try {
    const br = await getBrowser();
    for (let i = 0; i < 2; i++) {
      const p = await (await br.newContext()).newPage(); pages.push(p);
      p.on('pageerror', e => errors.push(e.message.slice(0, 200)));
      await p.goto(`http://127.0.0.1:${s.httpPort}/`); await p.waitForFunction(() => !!window.BS && typeof BS.onlineRejoin === 'function');
    }
    const [a, b] = pages;
    for (const p of pages) await p.evaluate(() => { SLOTS[ACTIVE_SLOT].key = Object.keys(PLAYER_DECK).find(i => BS.CARDS[i].type === 'Spirit'); return 1; });      // both decks have a marked Key Card
    await a.evaluate(() => { BS.onlineStart('PAIR-1', { pvp: true, seat: 'player' }); return 1; });
    await a.waitForFunction(() => { const o = BS.online(); return o && o.seat === 'player'; }, null, { timeout: 30000 });
    await b.evaluate(() => { BS.onlineStart('PAIR-1', { pvp: true, seat: 'opponent' }); return 1; });
    for (const p of pages) await p.waitForFunction(() => !!(BS.online() || {}).frame, null, { timeout: 60000 });
    await run(a, b, s);
    assert.deepEqual(errors, [], 'no page errors');
  } finally { for (const p of pages) await p.context().close(); await closeBrowser(); await s.close(); }
}
const asked = p => p.evaluate(() => { const d = BS.online().decision; return d ? d.kind : null; });

test('ON04 browser: a dropped socket comes back by itself with the open question, and after a reload with REJOIN; the match then ends normally', { skip: SKIP }, async () => {
  await twoPages(async (a, b) => {
    const until = Date.now() + 30000; let who = null;
    while (!who && Date.now() < until) { for (const p of [a, b]) if (await asked(p)) who = p; await sleep(50); }
    assert.ok(who, 'one of the two is asked something');
    const other = who === a ? b : a, kind = await asked(who);
    await who.evaluate(() => { BS.online().sock.close(); return 1; });
    await who.waitForFunction(() => BS.online().lostAt > 0);
    await who.waitForFunction(k => { const o = BS.online(); return !o.lostAt && o.decision && o.decision.kind === k; }, kind, { timeout: 15000 });
    const left = await who.evaluate(() => BS.online().due - Date.now()); assert.ok(left > 60000 && left < 120000, 'the question that comes again carries the rest of its clock: ' + left);
    await other.waitForFunction(() => BS.online().peerGone === false && !!BS.online().frame);

    // a long match: the server's ping keeps the rejoin note fresh
    assert.ok(await who.evaluate(() => { const s = JSON.parse(localStorage.getItem('bse.online')); s.at -= 3600000; localStorage.setItem('bse.online', JSON.stringify(s)); const old = BS.onlineSaved(); BS.onlineMsg({ t: 'ping' }); return old === null && !!BS.onlineSaved(); }));
    await who.reload(); await who.waitForFunction(() => !!window.BS && typeof BS.onlineRejoin === 'function');
    await other.waitForFunction(() => BS.online().peerGone === true, null, { timeout: 10000 });
    assert.match(await other.evaluate(() => document.getElementById('app').textContent), /lost the connection/);
    await who.evaluate(() => { BS.switchView('view-online'); return 1; });
    await who.waitForFunction(() => !document.getElementById('onl-rejoin').hidden, null, { timeout: 10000 });
    await who.evaluate(() => { document.querySelector('[data-a="onl-rejoin"]').click(); return 1; });
    await who.waitForFunction(k => { const o = BS.online(); return !!o.frame && o.decision && o.decision.kind === k; }, kind, { timeout: 15000 });

    for (const p of [a, b]) await p.evaluate(() => { BS.onlineAuto(true); const o = BS.online(); if (o.decision) o.sock.send(JSON.stringify({ t: 'answer', cpu: true })); return 1; });
    for (const p of [a, b]) await p.waitForFunction(() => { const o = BS.online(); return o && o.over; }, null, { timeout: 90000 });
    assert.equal(await who.evaluate(() => { BS.onlineMsg({ t: 'ping' }); return BS.onlineSaved(); }), null, 'nothing to rejoin after the end, also when a late ping arrives');
  });
});

test('ON05 browser: leaving a friend match asks first and then gives the win to the other player', { skip: SKIP }, async () => {
  await twoPages(async (p1, p2) => {
    const until = Date.now() + 30000; while (!await asked(p1) && !await asked(p2) && Date.now() < until) await sleep(50);
    const [a, b] = await asked(p1) ? [p2, p1] : [p1, p2];      // a question covers the EXIT button, so the one who waits leaves
    await a.evaluate(() => { document.querySelector('[data-a="oleave"]').click(); return 1; });
    await a.waitForFunction(() => /Leave the match/i.test(document.getElementById('action-modal').textContent));
    await a.evaluate(() => { [...document.querySelectorAll('#action-modal button')].find(x => /^leave$/i.test(x.textContent.trim())).click(); return 1; });
    await b.waitForFunction(() => /VICTORY/.test(document.getElementById('action-modal').textContent), null, { timeout: 10000 });
    assert.match(await b.evaluate(() => document.getElementById('action-modal').textContent), /opponent left/);
  });
});

test('ON06 browser: sign in with Google, change the name, delete the account; an invite link fills in the room code', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  let base = '';
  const google = { newState: () => 'st.1', validState: x => x === 'st.1', authorizeUrl: st => `${base}/api/login/google/callback?code=c&state=${st}`, exchange: async () => ({ googleId: '1029384756' }) };      // stands in for Google: sends the browser straight back
  const s = await serve({ port: 0, google });
  base = `http://127.0.0.1:${s.httpPort}`;
  const ctx = await (await getBrowser()).newContext(), p = await ctx.newPage();
  const openLobby = async () => { await p.waitForFunction(() => !!window.BS && typeof BS.onlineRejoin === 'function'); await p.evaluate(() => { BS.switchView('view-online'); return 1; }); };
  const text = () => p.evaluate(() => document.getElementById('onl-account').textContent);
  try {
    await p.goto(base + '/'); await openLobby();
    await p.waitForSelector('[data-a="onl-google"]');
    assert.equal(await p.$('[data-a="onl-discord"]'), null, 'no Discord button without Discord');
    await Promise.all([p.waitForNavigation(), p.click('[data-a="onl-google"]')]);
    await openLobby();
    await p.waitForSelector('#onl-name', { state: 'visible' });
    assert.match(await text(), /Player \d{4}/);
    await p.fill('#onl-name', 'Odin <b>'); await p.click('[data-a="onl-rename"]');
    await p.waitForFunction(() => /Name saved/.test(document.getElementById('onl-account').textContent));
    assert.match(await text(), /Odin <b>/, 'the name is shown as text, not as markup');
    await p.click('[data-a="onl-delete"]');
    await p.waitForFunction(() => /Delete your account/i.test(document.getElementById('action-modal').textContent));
    await p.evaluate(() => { [...document.querySelectorAll('#action-modal button')].find(x => /^delete$/i.test(x.textContent.trim())).click(); return 1; });
    await p.waitForFunction(() => /Your account was deleted/.test(document.getElementById('onl-account').textContent));
    assert.equal((await fetch(base + '/privacy.html')).status, 200);
    await p.goto('about:blank'); await p.goto(base + '/#room=local-ab12cd');
    await p.waitForFunction(() => document.getElementById('onl-friend-code').value === 'LOCAL-AB12CD' && document.getElementById('view-online').classList.contains('active'));
  } finally { await ctx.close(); await closeBrowser(); await s.close(); }
});

test('ON07 browser: while the site has no server the lobby says that online play is not open, not that it is asleep', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  const { toServer } = await import('../../functions/_proxy.js');
  const s = await serve({ port: 0 }), p = await (await getBrowser()).newPage();
  try {
    const closed = await toServer({ request: new Request('https://x.example/api/config'), env: {} });
    assert.equal(closed.status, 503); const body = await closed.text();
    await p.route('**/api/config', r => r.fulfill({ status: 503, contentType: 'application/json', body }));
    await p.goto(`http://127.0.0.1:${s.httpPort}/`); await p.waitForFunction(() => !!window.BS && typeof BS.onlineRejoin === 'function');
    await p.evaluate(() => { BS.switchView('view-online'); return 1; });
    await p.waitForFunction(() => /not open yet/.test(document.getElementById('onl-account').textContent) && /not open yet/.test(document.getElementById('onl-server').textContent));
    await p.evaluate(() => { BS.onlineStart(); return 1; });
    await p.waitForFunction(() => /not open yet/.test(document.getElementById('action-modal').textContent));
  } finally { await p.close(); await closeBrowser(); await s.close(); }
});

test('ON15 browser: two players press FIND AN OPPONENT and meet; a third one sees the match in the list and watches it; the clock runs', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  const s = await serve({ port: 0 }), br = await getBrowser(), pages = [], errors = [];
  try {
    for (let i = 0; i < 3; i++) {
      const p = await (await br.newContext()).newPage(); pages.push(p); p.on('pageerror', e => errors.push(e.message.slice(0, 200)));
      await p.goto(`http://127.0.0.1:${s.httpPort}/`); await p.waitForFunction(() => !!window.BS && typeof BS.onlFind === 'function');
      await p.evaluate(() => { BS.switchView('view-online'); return 1; });
    }
    const [a, b, w] = pages, press = (p, sel) => p.evaluate(q => { document.querySelector(q).click(); return 1; }, sel);
    await w.waitForFunction(() => /No open room/.test(document.getElementById('onl-rooms').textContent));
    await press(a, '[data-a="onl-find"]');
    await a.waitForFunction(() => /list of open rooms/.test(document.getElementById('app').textContent) && !!document.querySelector('[data-a="onl-bot"]'), null, { timeout: 30000 });
    await w.evaluate(() => { BS.onlRooms(); return 1; }); await w.waitForSelector('[data-a="onl-take"]');
    await press(a, '[data-a="onl-bot"]');      // tired of waiting: the bot instead, and the open room is gone
    await a.waitForFunction(() => { const o = BS.online(); return !!o.frame && !o.pvp; }, null, { timeout: 30000 });
    assert.deepEqual((await (await fetch(`http://127.0.0.1:${s.httpPort}/api/rooms`)).json()).rooms, []);
    await press(w, '[data-a="onl-take"]');      // the row is old by now
    await w.waitForFunction(() => /room is gone/.test(document.getElementById('action-modal').textContent), null, { timeout: 15000 });
    await w.evaluate(() => { document.querySelector('#action-modal button').click(); return 1; });
    await press(a, '[data-a="oleave"]'); await press(a, '[data-a="onl-find"]');
    await a.waitForFunction(() => BS.online().pvp && !!BS.online().token, null, { timeout: 30000 });
    await press(b, '[data-a="onl-find"]');
    for (const p of [a, b]) await p.waitForFunction(() => !!(BS.online() || {}).frame, null, { timeout: 60000 });
    assert.deepEqual(await Promise.all([a, b].map(p => p.evaluate(() => BS.online().seat))), ['player', 'opponent']);
    const until = Date.now() + 30000; let who = null;
    while (!who && Date.now() < until) { for (const p of [a, b]) if (await asked(p)) who = p; await sleep(50); }
    await who.waitForFunction(() => /^[12]:\d\d$/.test((document.querySelector('.onl-clock') || {}).textContent || ''), null, { timeout: 5000 });
    await who.evaluate(() => { BS.online().due = Date.now() + 15000; return 1; });
    await who.waitForFunction(() => /computer answers for you/.test((document.getElementById('onl-hurry') || {}).textContent || ''), null, { timeout: 5000 });
    await w.evaluate(() => { BS.onlRooms(); return 1; }); await w.waitForSelector('[data-a="onl-watch"]'); await press(w, '[data-a="onl-watch"]');
    await w.waitForFunction(() => /WATCHING/.test(document.getElementById('app').textContent), null, { timeout: 15000 });
    assert.ok(await w.evaluate(() => { const x = document.getElementById('app').textContent; return !/YOUR FIELD/i.test(x) && /Player 1/.test(x) && /Player 2/.test(x); }), 'a watcher sees whose field it is, not "your field"');
    assert.ok(!/undefined|NaN/.test(await w.evaluate(() => document.getElementById('app').textContent)));
    for (const p of [a, b]) await p.evaluate(() => { BS.onlineAuto(true); const o = BS.online(); if (o.decision) o.sock.send(JSON.stringify({ t: 'answer', cpu: true })); return 1; });
    await w.waitForFunction(() => /MATCH OVER/i.test(document.getElementById('action-modal').textContent), null, { timeout: 90000 });
    assert.equal(await w.evaluate(() => localStorage.getItem('bse.online')), null, 'a watcher has no seat to come back to');
    assert.deepEqual(errors, [], 'no page errors');
  } finally { for (const p of pages) await p.context().close(); await closeBrowser(); await s.close(); }
});

test('ON16 the Pages proxy tells the server the real address and overwrites one that a browser made up', async () => {
  const { toServer } = await import('../../functions/_proxy.js'), real = globalThis.fetch; let seen = null;
  globalThis.fetch = async r => { seen = r; return new Response('ok'); };
  try { await toServer({ request: new Request('https://x.example/api/rooms?a=1', { headers: { 'x-aeterna-ip': '1.1.1.1', 'CF-Connecting-IP': '9.9.9.9' } }), env: { AETERNA_SERVER: 'https://server.example' } }); }
  finally { globalThis.fetch = real; }
  assert.equal(seen.url, 'https://server.example/api/rooms?a=1'); assert.equal(seen.headers.get('x-aeterna-ip'), '9.9.9.9');
});

test('ON08 a dash as client id or secret means "not set": no button that leads to an error', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const keys = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'];
  const cfg = async v => { for (const k of keys) process.env[k] = v; const s = await serve({ port: 0 }); try { return await (await fetch(`http://127.0.0.1:${s.httpPort}/api/config`)).json(); } finally { await s.close(); for (const k of keys) delete process.env[k]; } };
  const off = await cfg('-'), on = await cfg('abc');
  assert.deepEqual([off.google, off.discord, on.google, on.discord], [false, false, true, true]);
});

test('ON19 browser: signed in, a deck goes to the account and comes back as a new deck; a finished match is listed and its replay opens, for the second player from their own side', { skip: SKIP }, async () => {
  const { serve } = await import('../../apps/server/src/serve.mjs');
  const { getBrowser, closeBrowser } = await import('./lib/game.mjs');
  const s = await serve({ port: 0 }), br = await getBrowser(), errors = [], extra = [], base = `http://127.0.0.1:${s.httpPort}`, p = await (await br.newContext()).newPage();
  p.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  const press = sel => p.evaluate(q => { document.querySelector(q).click(); return 1; }, sel), modalBtn = async re => { await p.waitForFunction(r => [...document.querySelectorAll('#action-modal button')].some(x => new RegExp(r, 'i').test(x.textContent.trim())), re, { timeout: 10000 });      // the result opens after the last attack
    return p.evaluate(r => { [...document.querySelectorAll('#action-modal button')].find(x => new RegExp(r, 'i').test(x.textContent.trim())).click(); return 1; }, re); };
  const ready = () => p.waitForFunction(() => !!window.BS && typeof BS.onlFind === 'function'), says = re => p.waitForFunction(r => new RegExp(r).test((document.getElementById('onl-decks-msg') || {}).textContent || ''), re, { timeout: 15000 });
  try {
    await p.goto(base + '/'); await ready();
    await p.evaluate(() => { BS.switchView('view-online'); return 1; });
    await p.waitForFunction(() => /No open room/.test(document.getElementById('onl-rooms').textContent));
    assert.equal(await p.evaluate(() => document.getElementById('onl-decks-card').hidden && document.getElementById('onl-hist-card').hidden), true, 'a guest sees neither');
    const { url } = await (await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'odin@example.com' }) })).json();
    await p.goto(base + '/api/login?t=' + encodeURIComponent(new URL(url, base).searchParams.get('t'))); await ready();
    await p.evaluate(() => { BS.switchView('view-online'); return 1; });
    await p.waitForSelector('[data-a="onl-deck-save"]', { state: 'attached', timeout: 15000 });
    await press('[data-a="onl-deck-save"]'); await says('is saved');
    await press('[data-a="onl-deck-save"]'); await p.waitForFunction(() => /Replace the saved deck/i.test(document.getElementById('action-modal').textContent)); await modalBtn('^replace$'); await says('is saved');
    assert.equal(await p.evaluate(() => document.querySelectorAll('[data-a="onl-deck-get"]').length), 1, 'the same name is one deck');
    const slots = () => p.evaluate(() => BS.SLOTS().filter(x => Object.keys(x.cards || {}).length).length), before = await slots();
    await press('[data-a="onl-deck-get"]'); await says('now in My Decks'); assert.equal(await slots(), before + 1, 'a new deck, nothing overwritten');
    await press('[data-a="onl-deck-del"]'); await p.waitForFunction(() => /Delete from your account/i.test(document.getElementById('action-modal').textContent)); await modalBtn('^delete$'); await says('was deleted');
    assert.equal(await p.evaluate(() => document.querySelectorAll('[data-a="onl-deck-get"]').length), 0);

    await p.evaluate(() => { BS.onlineAuto(true); BS.onlineStart(); return 1; });
    await p.waitForFunction(() => (BS.online() || {}).over, null, { timeout: 90000 });
    await modalBtn('^online lobby$');
    await p.waitForSelector('[data-a="onl-replay"]', { state: 'attached', timeout: 20000 });
    assert.match(await p.evaluate(() => document.getElementById('onl-hist').textContent), /(Won|Lost) against the bot .* turns?/);
    await press('[data-a="onl-replay"]');
    await p.waitForFunction(() => /Replay/i.test(document.getElementById('action-modal').textContent) && !!document.querySelector('#action-modal .rv-bar'), null, { timeout: 40000 });
    await modalBtn('^close$');

    // as the second player of a match between people: the replay shows this player below, with the right result
    const q = await (await br.newContext()).newPage(); extra.push(q);
    await q.goto(base + '/'); await q.waitForFunction(() => !!window.BS && typeof BS.onlFind === 'function');
    await q.evaluate(() => { BS.onlineAuto(true); BS.onlineStart('PAIR-9', { pvp: true, seat: 'player' }); return 1; }); await q.waitForFunction(() => !!(BS.online() || {}).token, null, { timeout: 30000 });
    await p.evaluate(() => { BS.onlineStart('PAIR-9', { pvp: true, seat: 'opponent' }); return 1; });
    await p.waitForFunction(() => { const o = BS.online(); return o && o.pvp && o.over && o.frame && o.frame.over; }, null, { timeout: 90000 });
    const end = await p.evaluate(() => { const f = BS.online().frame; return { won: f.w === 'player', me: f.p.player.life, them: f.p.opponent.life }; });
    await modalBtn('^online lobby$');
    await p.waitForFunction(() => document.querySelectorAll('[data-a="onl-replay"]').length === 2, null, { timeout: 20000 });
    assert.match(await p.evaluate(() => document.querySelector('#onl-hist .srow').textContent), end.won ? /^Won against Player/ : /^Lost against Player/);
    await press('[data-a="onl-replay"]'); await p.waitForFunction(() => !!document.querySelector('#action-modal .rv-bar'), null, { timeout: 40000 }); await modalBtn('End');
    await p.waitForFunction(() => /Match over/.test(document.querySelector('#action-modal .rv-bar').textContent), null, { timeout: 5000 });
    const shown = await p.evaluate(() => { const side = c => { const e = document.querySelector('#action-modal ' + c); return [e.querySelector('.rv-head').textContent, Number(e.querySelector('.rv-stats b').textContent)]; }; return { you: side('.rv-you'), cpu: side('.rv-cpu'), log: document.querySelector('#action-modal .rv-log').textContent }; });
    assert.deepEqual(shown.you[0], 'You'); assert.equal(shown.cpu[0], 'Opponent'); assert.equal(shown.you[1] < shown.cpu[1], end.me < end.them, 'the sides are not swapped');
    if (/wins?:/.test(shown.log)) assert.match(shown.log, end.won ? /^You win:/ : /^Opponent wins:/);
    assert.deepEqual(errors, []);
  } finally { for (const x of extra) await x.context().close(); await p.context().close(); await closeBrowser(); await s.close(); }
});

test('ON20 browser: a ready-made line shows on both sides; muting hides the other one only', { skip: SKIP }, async () => {
  await twoPages(async (a, b) => {
    const press = (p, sel) => p.evaluate(q => { document.querySelector(q).click(); return 1; }, sel), text = p => p.evaluate(() => [...document.querySelectorAll('.onl-bubble')].map(e => e.textContent).join('|'));
    await press(a, '[data-a="osay"]'); await a.evaluate(() => { document.getElementById('app').click(); return 1; }); assert.equal(await a.evaluate(() => !document.getElementById('onl-say-pop')), true, 'a tap beside the menu closes it');
    await press(a, '[data-a="osay"]'); await press(a, '[data-a="osay-pick"][data-v="1"]');
    await b.waitForFunction(() => /Opponent: Good luck!/.test((document.querySelector('.onl-bubble.up') || {}).textContent || ''), null, { timeout: 5000 });
    assert.equal(await text(a), 'You: Good luck!'); assert.equal(await a.evaluate(() => !document.getElementById('onl-say-pop')), true);
    await press(a, '[data-a="osay"]'); await press(a, '[data-a="osay-mute"]');
    assert.match(await a.evaluate(() => document.querySelector('[data-a="osay-mute"]').textContent), /off/);
    await a.waitForFunction(() => !document.querySelector('.onl-bubble'), null, { timeout: 8000 });
    await press(b, '[data-a="osay"]'); await press(b, '[data-a="osay-pick"][data-v="7"]');
    await b.waitForFunction(() => /You: Good game!/.test((document.querySelector('.onl-bubble.me') || {}).textContent || ''), null, { timeout: 5000 });
    await sleep(300); assert.equal(await text(a), '', 'muted');
  });
});

test('ON21 browser: the second player reads the log from their own side; a watcher reads names', { skip: SKIP }, async () => {
  await twoPages(async (a, b, s) => {
    const L = await b.evaluate(() => { const f = (x, y, z) => BS.onlineLine(x, y, z), t = ['Opponent wins: Your Life reached 0.', "Opponent's Puffer is destroyed.", 'X: [Your End Step] refresh one of your Spirits.', 'Effect · You: Y — You may draw', "You cast I'll Drink Your Blood (paid 1)."];
      return [t.map(x => f(x, 'Opponent', 'You')), f(t[0], 'Ann', 'Ben')]; });
    assert.deepEqual(L, [["You win: Opponent's Life reached 0.", 'Your Puffer is destroyed.', 'X: [Your End Step] refresh one of your Spirits.', 'Effect · Opponent: Y — You may draw', "Opponent cast I'll Drink Your Blood (paid 1)."], "Ben wins: Ann's Life reached 0."]);
    for (const p of [a, b]) await p.evaluate(() => { BS.onlineAuto(true); const o = BS.online(); if (o.decision) o.sock.send(JSON.stringify({ t: 'answer', cpu: true })); return 1; });
    for (const p of [a, b]) await p.waitForFunction(() => (BS.online() || {}).over && BS.online().frame.over, null, { timeout: 90000 });
    const end = p => p.evaluate(() => ({ won: BS.online().frame.w === 'player', last: BS.online().frame.log.filter(l => / wins?: /.test(l)).pop() })), [x, y] = [await end(a), await end(b)];
    assert.notEqual(x.won, y.won); for (const e of [x, y]) assert.match(e.last, e.won ? /^You win:/ : /^Opponent wins:/);
  });
});

test('ON23 browser: the online board shows attacks, played cards and effects from the reader\'s side; a reconnect, Off and a match left open behind it show nothing', { skip: SKIP }, async () => {
  await twoPages(async (a, b) => {
    const r = await b.evaluate(async () => {
      const sleep = ms => new Promise(x => setTimeout(x, ms)), o = BS.online(); o.sock.onmessage = null;      // this page now gets only the messages of this test
      BS.testSetup();                                                             // a local match stays open behind the online one
      const id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && BS.isSpiritForm(BS.CARDS[i])), raw = JSON.parse(JSON.stringify(o.frame)), card = uid => ({ id, uid, c: 1, s: 0, x: 0, h: 0, lv: 1, bp: 1000 });
      raw.p = { player: raw.p.opponent, opponent: raw.p.player }; raw.over = false;      // as the server sends it: this page is seat 2
      raw.p.opponent.spirits = [card(901)]; raw.p.player.spirits = [card(902)];
      const next = f => { const x = JSON.parse(JSON.stringify(raw)); f(x); return x; }, view = (frame, cues) => BS.onlineMsg({ t: 'view', frame, cues });
      const fresh = () => { document.querySelectorAll('#ae-fx > :not(.ae-strip)').forEach(e => e.remove()); BS.aeQueueReset(); return BS.cueTraceOn(true); };
      const hit = next(f => { f.p.player.life--; }), attack = [{ type: 'attack', side: 'opponent', uid: 901 }], out = {};
      if (o.decision) { o.decision = null; BS.closeModal(null); }
      BS.SETTINGS.anim = 'full'; view(raw);
      let log = fresh(); view(hit, attack); await sleep(60);
      const beam = document.querySelector('#ae-fx .ae-a-beam'), me = document.querySelector('[data-a="ofield"][data-v$=":901"]').getBoundingClientRect(), B = beam.getBoundingClientRect();
      out.mine = { cpu: beam.classList.contains('cpu'), below: me.top > document.querySelector('[data-a="ofield"][data-v$=":902"]').getBoundingClientRect().bottom, from: Math.abs(parseFloat(beam.style.left) - (me.left + me.width / 2)) < 2, up: B.top < me.top, order: [...new Set(log.map(x => x.g))].slice(0, 2) };
      view(raw); log = fresh(); view(next(f => { f.p.opponent.spirits = []; }), [{ type: 'effect', side: 'player', id, text: 'Destroy it.', trg: '', magic: true }, { type: 'effect', side: 'player', id, text: 'destroy it', trg: '' }]); await sleep(60);
      out.theirs = { panel: document.querySelector('.ae-eff-who').textContent, panels: document.querySelectorAll('.ae-eff').length, played: document.querySelector('.ae-magic-h small').textContent, dies: log.some(x => x.g === 'd901') };
      view(raw); log = fresh(); BS.onlineMsg({ t: 'welcome', token: o.token, seat: 'opponent', room: o.room }); view(hit, attack); out.back = log.length;
      view(raw); BS.SETTINGS.anim = 'off'; log = fresh(); view(hit, attack); out.off = log.length;
      // a person's browser: the server sends the result just before the last board, and the last attack is still seen first
      Object.defineProperty(navigator, 'webdriver', { get: () => false }); BS.SETTINGS.anim = 'full'; view(raw); fresh();
      const open = () => /DEFEAT|VICTORY/.test((document.querySelector('#action-modal') || {}).textContent || ''), t0 = performance.now();
      BS.onlineMsg({ t: 'over', summary: { winner: 'opponent', turn: 5 } }); view(hit, attack); await sleep(300); out.early = open();
      while (!open() && performance.now() - t0 < 5000) await sleep(20); out.result = open() && performance.now() - t0 < 2600;
      return out;
    });
    assert.equal(r.early, false); assert.equal(r.result, true);
    assert.deepEqual(r.mine, { cpu: false, below: true, from: true, up: true, order: ['att901|undefined', 'lopponent'] });
    assert.deepEqual(r.theirs, { panel: 'Opponent', panels: 1, played: 'Opponent Casts:', dies: true });
    assert.equal(r.back, 0, 'a reconnect only sets the board'); assert.equal(r.off, 0);
  });
});

test('ON24 browser: a hand card dragged up is played online, a card with two ways to play opens its menu, a key opens the menu; nothing outside your turn', { skip: SKIP }, async () => {
  await twoPages(async a => {
    await a.evaluate(() => {
      const o = BS.online(), all = Object.values(BS.CARDS), plain = all.find(c => c.type === 'Spirit' && BS.isSpiritForm(c) && !c.brave && !c.contractAdvent && !c.manifest && !BS.accelList(c).length), brave = all.find(c => c.brave && !BS.accelList(c).length);
      o.sock.onmessage = null; o.decision = null; BS.closeModal(null); window.__sent = []; o.sock.send = x => window.__sent.push(JSON.parse(x));
      const f = JSON.parse(JSON.stringify(o.frame)); f.st = 4; f.a = 'player'; f.p.player.hand = [plain.id, brave.id]; f.p.player.hu = [801, 802];
      window.__turn = mine => { BS.onlineMsg({ t: 'view', frame: f }); if (mine) BS.onlineMsg({ t: 'decide', d: { kind: 'action', turn: f.t } }); };
      window.__turn(true); return 1;
    });
    const drag = async uid => { const r = await (await a.$(`[data-a="ohand"][data-v="${uid}"]`)).boundingBox(), x = r.x + r.width / 2, y = r.y + Math.min(60, r.height / 2); await a.mouse.move(x, y); await a.mouse.down(); await a.mouse.move(x + 4, y - 60, { steps: 4 }); await a.mouse.move(x + 6, y - 120, { steps: 4 }); await a.mouse.up(); await a.waitForTimeout(80); };
    const st = () => a.evaluate(() => ({ sent: window.__sent.splice(0).map(m => m.v), menu: document.querySelector('#action-modal').classList.contains('active') }));
    await drag(801); assert.deepEqual(await st(), { sent: [{ type: 'summon', uid: 801 }], menu: false });
    await drag(801); assert.deepEqual(await st(), { sent: [], menu: false }, 'not your move now');
    await a.evaluate(() => { window.__turn(true); return 1; }); await drag(802); assert.deepEqual(await st(), { sent: [], menu: true });
    await a.evaluate(() => { BS.closeModal(null); return 1; }); await a.keyboard.press('1'); await a.waitForTimeout(50); assert.equal((await st()).menu, true);
  });
});

test('ON25 browser: the online result has what the result against the CPU has: both decks, numbers, board, replay file, log, report and review; a watcher gets no deck', { skip: SKIP }, async () => {
  await twoPages(async (a, b, s) => {
    const w = await (await a.context().browser().newContext()).newPage();
    try {
      await w.goto(`http://127.0.0.1:${s.httpPort}/`); await w.waitForFunction(() => !!window.BS && typeof BS.onlineStart === 'function');
      await w.evaluate(() => { BS.onlineStart('PAIR-1', { watch: true, look: true }); return 1; }); await w.waitForFunction(() => !!(BS.online() || {}).frame, null, { timeout: 30000 });
      for (const p of [a, b]) await p.evaluate(() => { BS.onlineAuto(true); const o = BS.online(); if (o.decision) o.sock.send(JSON.stringify({ t: 'answer', cpu: true })); return 1; });
      const ps = [a, b, w], R = [];
      for (const p of ps) { await p.waitForFunction(() => !!document.querySelector('#action-modal .rs'), null, { timeout: 90000 });
        R.push(await p.evaluate(() => { const q = x => [...document.querySelectorAll('#action-modal ' + x)].map(e => e.textContent.trim()), f = BS.online().frame; return { big: q('.rs-big')[0], why: q('.rs-why')[0], decks: q('.rs-deck b'), art: document.querySelectorAll('#action-modal .rs-dk-art:not(:empty)').length, tiles: q('.rs-tile b').map(Number), want: [f.t, f.p.player.life, f.p.opponent.life, f.p.player.deck, f.p.player.trash.length], buttons: q('#modal-actions button').concat([...document.querySelectorAll('#modal-actions button')].map(x => x.textContent.trim())).filter((x, i, l) => l.indexOf(x) === i) }; })); }
      const lost = R[0].big === 'DEFEAT' ? 0 : 1; assert.deepEqual([R[lost].big, R[1 - lost].big, R[2].big], ['DEFEAT', 'VICTORY', 'MATCH OVER']);
      for (const r of R) assert.deepEqual(r.tiles, r.want);
      const all = ['Rematch', 'Change Deck', 'Main Menu', 'View Board', 'Save Replay', 'Online Lobby'];
      assert.deepEqual([...R[1 - lost].buttons].sort(), [...all].sort()); assert.deepEqual([...R[lost].buttons].sort(), [...all, 'Review'].sort());
      assert.deepEqual([...R[2].buttons].sort(), ['Change Deck', 'Main Menu', 'Online Lobby', 'View Board']);
      assert.deepEqual(R.map(r => r.art), [2, 2, 0]); assert.match(R[1 - lost].why, /^You win:/);
      const p = ps[lost], hit = re => p.evaluate(r => { [...document.querySelectorAll('#action-modal button')].find(x => new RegExp(r, 'i').test(x.textContent.trim())).click(); return 1; }, re), text = () => p.evaluate(() => document.querySelector('#action-modal').textContent);
      await p.evaluate(() => { document.querySelector('.rs-deck[data-v="dk-foe"]').click(); return 1; }); await p.waitForTimeout(150); assert.match(await text(), /40 cards/);
      await hit('^(close|ok)$'); await p.waitForTimeout(150); await hit('^review$'); await p.waitForTimeout(150); assert.match(await text(), /Opp\. Life/);
      await hit('^back$'); await p.waitForTimeout(150); await hit('^view board$'); await p.waitForTimeout(150);
      assert.deepEqual(await p.evaluate(() => [document.querySelector('#action-modal').classList.contains('active'), !!document.getElementById('rs-reopen'), !!BS.online().frame]), [false, true, true]);
      await p.evaluate(() => { document.getElementById('rs-reopen').click(); return 1; }); await p.waitForTimeout(150);
      const [file] = await Promise.all([p.waitForEvent('download'), hit('^save replay$')]); const rec = JSON.parse((await import('node:fs')).readFileSync(await file.path(), 'utf8')); assert.equal(rec.v, 2); assert.equal(rec.seat, lost ? 'opponent' : 'player');
      await p.waitForTimeout(150); await hit('^main menu$'); await p.waitForTimeout(150); assert.deepEqual(await p.evaluate(() => [document.querySelector('.app-view.active').id, !!BS.online().frame, !!document.getElementById('rs-reopen')]), ['view-lobby', false, false]);
      // the saved file opens from the side of its player: at the end the loser has no Life left, at the bottom
      await p.evaluate(o => { replayOpenFile(new File([JSON.stringify(o)], 'm.json')); return 1; }, rec); await p.waitForFunction(() => !!document.querySelector('#action-modal .rv-you'), null, { timeout: 60000 }); await hit('end'); await p.waitForTimeout(200);
      assert.deepEqual(await p.evaluate(() => ['.rv-you', '.rv-cpu'].map(s => /Life (\d+)/.exec(document.querySelector('#action-modal ' + s).textContent)[1]).map(Number)), R[lost].want.slice(1, 3));
    } finally { await w.context().close(); }
  });
});

test('ON26 browser: the waiting page keeps its animation and fact when the message changes; the fact changes with the button', { skip: SKIP }, async () => {
  const { getBrowser, closeBrowser, GAME_URL } = await import('./lib/game.mjs'), page = await (await getBrowser()).newPage(); await page.goto(GAME_URL); await page.waitForFunction(() => window.BS);
  const r = await page.evaluate(() => {
    const o = BS.online(); o.pvp = true; o.connecting = true; o.room = 'ABCD'; BS.switchView('view-playmat'); BS.renderOnline(); const svg = document.querySelector('.ld-art svg'), fact = document.getElementById('os-fact').textContent, t1 = document.getElementById('os-text').textContent;
    o.connecting = false; BS.renderOnline(); const out = { t1, t2: document.getElementById('os-text').textContent, same: svg === document.querySelector('.ld-art svg'), fact: BS.ONL_FACTS.includes(fact) && fact === document.getElementById('os-fact').textContent, buttons: [...document.querySelectorAll('.os-wait [data-a]')].map(e => e.dataset.a) };
    document.querySelector('[data-a="onl-fact"]').click(); out.next = document.getElementById('os-fact').textContent !== fact; return out;
  });
  assert.match(r.t1, /Connecting/); assert.match(r.t2, /Waiting for the other player.*ABCD/); assert.deepEqual([r.same, r.fact, r.next], [true, true, true]); assert.deepEqual(r.buttons, ['onl-invite', 'oleave', 'onl-fact']);
  await page.close(); await closeBrowser();
});

test('ON27 browser: online, the Key Card is told only while it is on the Field; it starts the climax once per side, yours or the other one; then the end piece', { skip: SKIP }, async () => {
  await twoPages(async (a, b) => {
    for (const [p, me, end] of [[a, 'player', 'win'], [b, 'opponent', 'lose']]) {
      const r = await p.evaluate(async ([seat, side]) => {
        const w = ms => new Promise(x => setTimeout(x, ms)), o = BS.online(), S = BS.SND, out = { ks: ['player', 'opponent'].map(k => o.frame.p[k].ks || null) }; o.sock.onmessage = null;
        BS.SETTINGS.music = BS.SETTINGS.sound = true; BS.SETTINGS.anim = 'full'; S.log = []; BS.sndStart(); await Promise.all(Object.values(S.wait)); for (const n of ['key', 'lobby', 'battle', 'climax', 'rival', 'win', 'lose']) S.buf[n] = S.ac.createBuffer(1, 441000, 44100);      // silent stand-ins: no network in tests
        BS.fxCueReset();
        const f = onlineViewFrame(o.frame, seat), id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit'), key = side === 'mine' ? seat : seat === 'player' ? 'opponent' : 'player';      // back to the server's view, then one more card
        const put = async uid => { const g = JSON.parse(JSON.stringify(f)); f.n++; g.n = f.n; f.p[key].spirits.push({ id, uid, c: 1, s: 0, x: 0, h: 0, lv: 1, bp: 3000 }); f.p[key].ks = id; f.p[key === 'player' ? 'opponent' : 'player'].life = 2; onlineShow({ t: 'view', frame: JSON.parse(JSON.stringify(f)) }); await w(3200); };
        onlineShow({ t: 'view', frame: JSON.parse(JSON.stringify(f)) }); BS.musicTick(); await put(9001); out.side = S.key && S.key.side; await w(1800); BS.musicTick(); out.track = S.cur && S.cur.n; await put(9002); out.keys = S.log.filter(x => x === 'key').length;
        onlineMsg({ t: 'over', summary: { winner: 'player' } }); BS.aeQueueReset(); await w(300); BS.musicTick(); out.end = S.cur && S.cur.n; return out;
      }, [me, me === 'player' ? 'theirs' : 'mine']);
      assert.deepEqual(r, me === 'player' ? { ks: [null, null], side: 'opponent', track: 'rival', keys: 1, end } : { ks: [null, null], side: 'player', track: 'climax', keys: 1, end });
    }
  });
});

test('GO1 browser: an offline match opens behind the gate: "Gate Open! Release!" and a fact, then it is gone and the match asks its first question; Off and a replay have no gate', async () => {
  const { getBrowser, closeBrowser, GAME_URL } = await import('./lib/game.mjs'), page = await (await getBrowser()).newPage(); await page.goto(GAME_URL); await page.waitForFunction(() => window.BS);
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(x => setTimeout(x, ms)), out = {}, open = () => document.querySelector('#action-modal').classList.contains('active');
    Object.defineProperty(navigator, 'webdriver', { get: () => false }); BS.closeModal(null); BS.SETTINGS.firstTurn = 'coin';
    BS.SETTINGS.anim = 'off'; BS.startNewGame(); await w(300); out.off = [!!document.getElementById('gate'), open()]; BS.closeModal(null);
    BS.SETTINGS.anim = 'full'; const t0 = performance.now(); BS.startNewGame(); await w(300);
    const g = document.getElementById('gate'); out.on = [g.querySelector('.gate-call').textContent, BS.ONL_FACTS.includes(g.querySelector('p').textContent), !!g.querySelector('svg'), open()];
    while (!open() && performance.now() - t0 < 9000) await w(50); out.ms = performance.now() - t0; await w(700); out.gone = !document.getElementById('gate'); return out;
  });
  assert.deepEqual(r.off, [false, true]); assert.deepEqual(r.on, ['Gate Open! Release!', true, true, false]); assert.ok(r.ms > 4400 && r.ms < 8000, 'ms ' + r.ms); assert.equal(r.gone, true);
  await page.close(); await closeBrowser();
});
