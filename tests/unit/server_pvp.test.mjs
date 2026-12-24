// 2026-11-29 (Aegis parity P1): two human seats over WebSocket. Two scripted sockets claim the two seats of a pvp room,
// a spectator watches; the match runs to the end, each seat sees its own hand only, a third claim is refused, the room's
// record lists both seats as human and replays; killing the opponent mid-decision and rejoining by token re-delivers it.
// Skips itself where the ws package is missing (CI installs it without saving it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leaks } from '../../apps/server/src/views.mjs';
import { firstAnswer, replayPort } from '../../packages/engine/headless.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws = null;
try { ws = (await import('ws')).default; } catch (e) { ws = null; }
const SKIP = ws ? false : 'ws is not installed here (CI runs it): npm install --no-save ws@8';

function connect(url, join, opts = {}) {
  return new Promise((open, fail) => {
    const c = { sock: new ws(url, opts.headers ? { headers: opts.headers } : undefined), msgs: [], token: null, hold: !!opts.hold, closed: false };
    c.send = m => c.sock.send(JSON.stringify(m));
    c.close = () => { if (!c.closed) { c.closed = true; c.sock.close(); } };
    c.sock.on('message', raw => {
      let m = null; try { m = JSON.parse(String(raw)); } catch (e) { return; }
      c.msgs.push(m);
      if (m.t === 'welcome') c.token = m.token;
      if (m.t === 'decide' && !c.hold) {
        if (m.d.kind === 'action' || m.d.kind === 'payment') c.send({ t: 'answer', cpu: true });
        else c.send({ t: 'answer', v: firstAnswer(join.seat || 'player', m.d) });
      }
    });
    c.sock.on('open', () => { c.send(Object.assign({ t: 'join' }, join)); open(c); });
    c.sock.on('error', fail);
  });
}
async function waitUntil(fn, ms, label) {
  const t0 = Date.now();
  while (!fn() && Date.now() - t0 < ms) await sleep(25);
  assert.ok(fn(), label);
}
const errorsOf = c => c.msgs.filter(x => x.t === 'error');

test('P1 CI: two human sockets play a pvp room to the end; each sees only its own hand; a third seat claim is refused; the record replays', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0, decideTimeoutMs: 20000 });
  const open = [];
  try {
    const a = await connect(sv.url, { room: 'P1', mode: 'pvp', seat: 'player', deck: 'std01', seed: 3 }); open.push(a);
    const spec = await connect(sv.url, { room: 'P1' }); open.push(spec);
    await waitUntil(() => a.msgs.some(x => x.t === 'welcome'), 5000, 'seat 1 welcomed');
    assert.deepEqual(a.msgs[0].seats, { player: true, opponent: false });
    await sleep(150);
    assert.ok(a.msgs.every(x => x.t !== 'decide'), 'the match waits for the second seat');
    const b = await connect(sv.url, { room: 'P1', seat: 'opponent', deck: 'std03' }); open.push(b);
    await waitUntil(() => b.msgs.some(x => x.t === 'welcome'), 30000, 'seat 2 welcomed');      // the engine of the room loads in the same moment: slow on a busy machine
    assert.equal(b.msgs[0].seat, 'opponent');
    assert.deepEqual(b.msgs[0].seats, { player: true, opponent: true });
    const c3 = await connect(sv.url, { room: 'P1', seat: 'opponent', deck: 'std02' }); open.push(c3);
    await waitUntil(() => errorsOf(c3).length > 0, 30000, 'a third claim is refused');
    assert.match(errorsOf(c3)[0].message, /already sits in this room/);
    await waitUntil(() => a.msgs.some(x => x.t === 'over') && b.msgs.some(x => x.t === 'over'), 60000, 'both seats saw the match end');
    assert.equal(errorsOf(a).length + errorsOf(b).length, 0, 'no server errors: ' + JSON.stringify([...errorsOf(a), ...errorsOf(b)]));
    assert.ok(a.msgs.some(x => x.t === 'decide') && b.msgs.some(x => x.t === 'decide'), 'both seats were asked decisions');
    assert.ok(spec.msgs.every(x => x.t !== 'decide'), 'no decision reached the spectator');
    for (const [c, k] of [[a, 'player'], [b, 'opponent'], [spec, null]]) for (const m of c.msgs) if (m.t === 'view') assert.deepEqual(leaks(m.frame, k), [], 'leak to ' + k);
    assert.ok(b.msgs.some(m => m.t === 'view' && Array.isArray(m.frame.p.opponent.hand)), 'seat 2 sees its own hand');
    assert.ok(b.msgs.filter(m => m.t === 'view').every(m => typeof m.frame.p.player.hand === 'number'), "seat 2 never sees seat 1's hand ids");
    assert.deepEqual(a.msgs.find(x => x.t === 'over').summary, b.msgs.find(x => x.t === 'over').summary, 'both seats saw the same summary');
    const rec = sv.recordOf('P1');
    assert.equal(JSON.stringify(rec.human), '["player","opponent"]');
    const rp = await replayPort(rec);
    assert.equal(rp.ok, true, rp.reason);
    assert.equal(rp.same, true, 'the two-human record replays to the same log hash');
  } finally {
    for (const c of open) c.close();
    await sv.close();
  }
});

test('P1 CI: the opponent seat drops mid-decision and rejoins by token; the open decision comes back and the match ends', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0, decideTimeoutMs: 60000 });
  const open = [];
  try {
    const a = await connect(sv.url, { room: 'P2', mode: 'pvp', seat: 'player', deck: 'std01', seed: 5 }); open.push(a);
    let b = await connect(sv.url, { room: 'P2', seat: 'opponent', deck: 'std03' }, { hold: true }); open.push(b);
    await waitUntil(() => b.msgs.some(x => x.t === 'decide'), 60000, 'the opponent seat is asked and holds');
    const first = b.msgs.find(x => x.t === 'decide');
    const token = b.token;
    b.close();
    await sleep(100);
    b = await connect(sv.url, { room: 'P2', seat: 'opponent', token }); open.push(b);
    await waitUntil(() => b.msgs.some(x => x.t === 'decide'), 5000, 'the open decision is re-delivered on rejoin');
    assert.equal(JSON.stringify(b.msgs.find(x => x.t === 'decide').d), JSON.stringify(first.d), 'the same decision came back');
    await waitUntil(() => b.msgs.some(x => x.t === 'over') && a.msgs.some(x => x.t === 'over'), 60000, 'the match ended after the rejoin');
    assert.equal(errorsOf(a).length + errorsOf(b).length, 0, JSON.stringify([...errorsOf(a), ...errorsOf(b)]));
  } finally {
    for (const c of open) c.close();
    await sv.close();
  }
});

const twoSeats = async (sv, room, open) => {      // both seats hold their first decision, so the match stands still
  const a = await connect(sv.url, { room, mode: 'pvp', seat: 'player', deck: 'std01', seed: 5 }, { hold: true }); open.push(a);
  await waitUntil(() => a.token, 5000, 'seat 1 welcomed');
  const b = await connect(sv.url, { room, seat: 'opponent', deck: 'std03' }, { hold: true }); open.push(b);
  await waitUntil(() => a.msgs.some(x => x.t === 'view') && b.msgs.some(x => x.t === 'view'), 60000, 'the match runs');
  return [a, b];
};

test('ON01 a player who leaves a running pvp match loses it at once and the room is freed; a bot room ends with its player', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0 }), open = [];
  try {
    const [a, b] = await twoSeats(sv, 'L1', open);
    b.send({ t: 'leave' });
    await waitUntil(() => a.msgs.some(x => x.t === 'over'), 5000, 'the other player is told');
    const s = a.msgs.find(x => x.t === 'over').summary;
    assert.equal(s.winner, 'player'); assert.equal(s.forfeit, 'opponent');
    assert.equal(sv.rooms.rooms.size, 0);
    const c = await connect(sv.url, { room: 'L2', seat: 'player', deck: 'std01' }, { hold: true }); open.push(c);
    await waitUntil(() => c.msgs.some(x => x.t === 'view'), 60000, 'the bot match runs');
    c.send({ t: 'leave' });
    await waitUntil(() => sv.rooms.rooms.size === 0, 5000, 'the bot room is gone');
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON02 a dropped player: the other one is told, a rejoin in time keeps the match, staying away longer than awayMs loses it', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0, awayMs: 300, sweepMs: 3600000 }), open = [];
  try {
    const [a, b] = await twoSeats(sv, 'D1', open);
    b.sock.terminate();
    await waitUntil(() => a.msgs.some(x => x.t === 'peer' && x.on === false), 5000, 'told that the opponent dropped');
    sv.sweep();
    const b2 = await connect(sv.url, { room: 'D1', seat: 'opponent', token: b.token }, { hold: true }); open.push(b2);
    await waitUntil(() => a.msgs.some(x => x.t === 'peer' && x.on === true), 5000, 'told that the opponent is back');
    await sleep(350); sv.sweep();
    assert.ok(!a.msgs.some(x => x.t === 'over'), 'the match goes on after a rejoin');
    b2.sock.terminate();
    await waitUntil(() => a.msgs.filter(x => x.t === 'peer').length === 3, 5000, 'dropped again');
    sv.sweep(); await sleep(350); sv.sweep();
    await waitUntil(() => a.msgs.some(x => x.t === 'over'), 5000, 'the player who stayed wins');
    assert.equal(a.msgs.find(x => x.t === 'over').summary.winner, 'player');
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON03 limits: a full server refuses a new room but not a rejoin, an unwatched room ends, an illegal deck starts no match', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0, maxRooms: 1, idleMs: 50, sweepMs: 3600000 }), open = [];
  try {
    const a = await connect(sv.url, { room: 'F1', mode: 'pvp', seat: 'player', deck: 'std01' }); open.push(a);
    await waitUntil(() => a.token, 5000, 'the first room opens');
    const b = await connect(sv.url, { room: 'F2', seat: 'player', deck: 'std01' }); open.push(b);
    await waitUntil(() => errorsOf(b).length, 5000, 'the second room is refused');
    assert.match(errorsOf(b)[0].message, /server is full/);
    const a2 = await connect(sv.url, { room: 'F1', seat: 'player', token: a.token }); open.push(a2);
    await waitUntil(() => a2.token, 5000, 'a rejoin still works');
    a.close(); a2.close(); await sleep(100);
    sv.sweep(); await sleep(80); sv.sweep();
    assert.equal(sv.rooms.rooms.size, 0, 'nobody watches: the room ends');
    const c = await connect(sv.url, { room: 'F3', seat: 'player', deck: { 'BS75-001': 3 } }); open.push(c);
    await waitUntil(() => errorsOf(c).length, 60000, 'an illegal deck is refused');
    assert.match(errorsOf(c)[0].message, /not legal in standard/);
    const { std } = await poolOf(), stranger = { ...std.PREBUILT.find(x => x.id === 'std01').cards, 'BS01-001': 3 };
    const d = await connect(sv.url, { room: 'F4', seat: 'player', deck: stranger }); open.push(d);
    await waitUntil(() => errorsOf(d).length, 60000, 'a card outside the pool is refused, not ignored');
    assert.match(errorsOf(d)[0].message, /not legal in standard/);
    assert.equal(sv.rooms.rooms.size, 0);
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON09 the names of signed-in players never enter the engine: not in a frame or a question, not in the stored record', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const { memoryStore } = await import('../../apps/server/src/store.mjs');
  const store = memoryStore(), N1 = '<b>Zorblax', N2 = '<svg onload=x>', ids = { one: '11111111-1111-4111-8111-111111111111', two: '22222222-2222-4222-8222-222222222222' };
  await store.accounts.create({ id: ids.one, googleId: '1000001', displayName: N1 }); await store.accounts.create({ id: ids.two, googleId: '1000002', displayName: N2 });
  let next = ids.one;
  const sv = await startServer({ port: 0, store, accounts: { accountFromCookie: async () => store.accounts.get(next) } }), open = [];
  try {
    const a = await connect(sv.url, { room: 'N1', mode: 'pvp', seat: 'player', deck: 'std01', seed: 3 }); open.push(a);
    await waitUntil(() => a.token, 5000, 'seat 1'); next = ids.two;
    const b = await connect(sv.url, { room: 'N1', seat: 'opponent', deck: 'std03' }); open.push(b);
    await waitUntil(() => a.msgs.some(x => x.t === 'over') && b.msgs.some(x => x.t === 'over'), 90000, 'the match ends');
    assert.equal(a.msgs.find(x => x.t === 'names').opponent, N2, 'the page gets the names on their own');
    const seen = JSON.stringify([...a.msgs, ...b.msgs].filter(x => x.t !== 'names')), saved = await sv.savedOf('N1');
    for (const bad of ['Zorblax', 'onload=x']) { assert.ok(!seen.includes(bad)); assert.ok(!JSON.stringify(saved.replay).includes(bad)); }
    assert.equal(saved.seats[1].displayName, N2);
    await store.accounts.remove(ids.two);
    assert.ok(!JSON.stringify(await store.matches.get(saved.id)).includes('onload=x'), 'after deleting the account the name is gone');
  } finally { for (const c of open) c.close(); await sv.close(); }
});

async function poolOf() {
  const { loadEngine } = await import('../../packages/engine/headless.mjs');
  return { all: loadEngine({ sim: false, format: 'standard', fixtures: false }), std: loadEngine({ sim: false, format: 'standard', pool: 'standard' }) };
}
test('ON10 the small card pool of the server holds every Standard-legal card and every card of the legal ready-made decks, and little else', async () => {
  const { all, std } = await poolOf(), ids = Object.keys(all.CARDS), BS = all.__ctx.BS;
  const legal = ids.filter(id => BS.standardLegal(id));
  assert.ok(legal.length >= 787); assert.deepEqual(legal.filter(id => !std.CARDS[id]), []);
  for (const d of all.PREBUILT) if (BS.validateDeck(d.cards, 'standard').ok) assert.ok(std.__ctx.BS.validateDeck(d.cards, 'standard').ok && Object.keys(d.cards).every(id => std.CARDS[id]), d.id);
  assert.ok(Object.keys(std.CARDS).length < legal.length + 60, 'memory: the pool stays small');
  const vm = (await import('node:vm')).default; assert.deepEqual(legal.filter(id => vm.runInContext('maxCopies', all.__ctx)(id, 'standard') > 4), [], 'rooms.mjs drops a card with more than 4 copies');
  const names = new Function('return ' + /const ONL_NAMES = (\[.*\]);/.exec((await import('node:fs')).readFileSync(new URL('../../apps/web/src/13i-online.js', import.meta.url), 'utf8'))[1])();
  assert.deepEqual(Object.values(std.CARDS).map(c => c.name).filter(n => /\b(You|Your|Opponent)\b/.test(n) && !names.includes(n)), [], 'onlineLine would change such a name in the log');
});

test('ON11 find an opponent: the first one opens a listed room, the second one lands in it; the list shows it as playing and a watcher sees no hand', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0 }), open = [];
  try {
    assert.deepEqual(sv.listRooms(), []);
    const priv = await connect(sv.url, { room: 'SECRET', mode: 'pvp', seat: 'player', deck: 'std01' }, { hold: true }); open.push(priv);
    await waitUntil(() => priv.token, 5000, 'a private room');
    const a = await connect(sv.url, { find: true, deck: 'std01', clock: 60, displayName: 'Faker', accountId: '11111111-1111-4111-8111-111111111111' }, { hold: true }); open.push(a);
    await waitUntil(() => a.token, 5000, 'seat 1');
    const list = sv.listRooms(); assert.equal(list.length, 1, 'the private room is not listed');
    assert.deepEqual({ ...list[0], since: 0 }, { id: a.msgs[0].room, state: 'waiting', clock: 60, since: 0, players: ['Guest'] }, 'a guest cannot bring a name or an account');
    assert.equal(sv.rooms.rooms.get(list[0].id).seats.player.accountId, null);
    const b = await connect(sv.url, { find: true, deck: 'std03' }, { hold: true }); open.push(b);
    await waitUntil(() => b.token, 30000, 'seat 2');
    assert.equal(b.msgs[0].room, a.msgs[0].room); assert.equal(b.msgs[0].seat, 'opponent');
    await waitUntil(() => [a, b].some(c => c.msgs.some(x => x.t === 'decide')), 60000, 'the first question');
    const q = [a, b].flatMap(c => c.msgs).find(x => x.t === 'decide'); assert.equal(q.ms, 60000, 'the question carries its clock');
    assert.equal(sv.listRooms()[0].state, 'playing');
    const w = await connect(sv.url, { room: list[0].id, watch: true, seat: 'player' }); open.push(w);
    await waitUntil(() => w.msgs.some(x => x.t === 'view'), 5000, 'the watcher sees the board');
    assert.equal(w.msgs[0].seat, null); for (const m of w.msgs) if (m.t === 'view') assert.deepEqual(leaks(m.frame, null), []);
    const gone = await connect(sv.url, { room: 'NOPE', watch: true }); open.push(gone);
    await waitUntil(() => errorsOf(gone).length, 5000, 'nothing to watch'); assert.ok(!sv.rooms.rooms.has('NOPE'), 'watching opens no room');
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON12 one address holds two rooms at most; another address is not affected; an abandoned bot room gives its place back', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0 }), open = [], from = ip => ({ hold: true, headers: { 'x-aeterna-ip': ip } });
  const join = async (room, ip, more = { mode: 'pvp' }) => { const c = await connect(sv.url, { room, seat: 'player', deck: 'std01', ...more }, from(ip)); open.push(c); await waitUntil(() => c.token || errorsOf(c).length, 30000, room); return c; };
  try {
    const one = await join('A1', '10.0.0.1', {}); await join('A2', '10.0.0.1');
    assert.match(errorsOf(await join('A3', '10.0.0.1'))[0].message, /already have 2 rooms/);
    assert.ok((await join('B1', '10.0.0.2')).token, 'someone else can still open a room');
    one.close(); await waitUntil(() => one.sock.readyState === 3, 5000, 'closed'); await sleep(100);
    await join('B2', '10.0.0.3'); assert.ok(sv.rooms.rooms.has('A1'), 'someone who is away keeps the room while others open theirs');
    assert.ok((await join('A4', '10.0.0.1')).token); assert.ok(!sv.rooms.rooms.has('A1'));
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON13 a finished match does not count against its player, also while somebody still looks at the result', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0 }), open = [], headers = { 'x-aeterna-ip': '10.0.0.9' };
  try {
    for (const room of ['D1', 'D2']) { const c = await connect(sv.url, { room, seat: 'player', deck: 'std01' }, { headers }); open.push(c); await waitUntil(() => c.msgs.some(m => m.t === 'over'), 120000, 'the end of ' + room); }
    const c = await connect(sv.url, { room: 'D3', seat: 'player', deck: 'std01' }, { hold: true, headers }); open.push(c);
    await waitUntil(() => c.token || errorsOf(c).length, 30000, 'a third room'); assert.deepEqual(errorsOf(c), []);
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON14 joining from the open rooms list: a room that is gone or taken is refused and none is created; a bad deck does not end the room of the one who waits', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs');
  const sv = await startServer({ port: 0 }), open = [];
  const go = async m => { const c = await connect(sv.url, m, { hold: true }); open.push(c); await waitUntil(() => c.token || errorsOf(c).length, 30000, JSON.stringify(m).slice(0, 80)); return c; };
  try {
    const stale = await go({ room: 'OPEN-GONE', seat: 'opponent', mode: 'pvp', take: true, deck: 'std03' });
    assert.match(errorsOf(stale)[0].message, /room is gone/); assert.equal(sv.rooms.rooms.size, 0, 'no ghost room');
    const host = await go({ find: true, deck: 'std01' }), room = host.msgs[0].room;
    for (const deck of [{ '26RSD01-001': 3 }, 'no-such-deck']) assert.match(errorsOf(await go({ find: true, deck }))[0].message, /not legal in standard/);
    await sleep(100); assert.deepEqual(errorsOf(host), []); assert.equal(sv.listRooms()[0].state, 'waiting', 'the host still waits');
    assert.equal((await go({ room, seat: 'opponent', mode: 'pvp', take: true, deck: 'std03' })).msgs[0].seat, 'opponent');
    assert.match(errorsOf(await go({ room, seat: 'opponent', mode: 'pvp', take: true, deck: 'std03' }))[0].message, /someone else/);
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON17 a match that ends because somebody left is stored: the winner, the turn, no replay', { skip: SKIP }, async () => {
  const { startServer } = await import('../../apps/server/src/run.mjs'), { memoryStore } = await import('../../apps/server/src/store.mjs');
  const store = memoryStore(), seen = [], rec = store.matches.record; store.matches.record = async m => { const r = await rec(m); seen.push(r); return r; };
  const sv = await startServer({ port: 0, store }), open = [];
  try {
    const a = await connect(sv.url, { room: 'L1', mode: 'pvp', seat: 'player', deck: 'std01' }, { hold: true }); open.push(a); await waitUntil(() => a.token, 5000, 'seat 1');
    const b = await connect(sv.url, { room: 'L1', mode: 'pvp', seat: 'opponent', deck: 'std03' }, { hold: true }); open.push(b); await waitUntil(() => b.msgs.some(m => m.t === 'view'), 30000, 'the match runs');
    a.sock.send(JSON.stringify({ t: 'leave' }));
    await waitUntil(() => seen.length && b.msgs.some(m => m.t === 'over'), 10000, 'the store write');
    assert.equal(seen[0].winner, 'opponent'); assert.equal(seen[0].replay, null); assert.equal(typeof seen[0].turns, 'number'); assert.ok(Object.keys(seen[0].deckB).length > 5);
    assert.equal(b.msgs.find(m => m.t === 'over').summary.turn, seen[0].turns);
  } finally { for (const c of open) c.close(); await sv.close(); }
});

test('ON18 ready-made lines: only a number inside the list, one every few seconds, only from the two players', { skip: SKIP }, async () => {
  const { startServer, SAY_N } = await import('../../apps/server/src/run.mjs');
  const src = (await import('node:fs')).readFileSync(new URL('../../apps/web/src/13i-online.js', import.meta.url), 'utf8');
  assert.equal(new Function('return ' + /const ONL_SAY = (\[.*\]);/.exec(src)[1])().length, SAY_N, 'page and server know the same lines');
  const sv = await startServer({ port: 0 }), open = [], says = c => c.msgs.filter(m => m.t === 'say').map(({ seat, i }) => ({ seat, i }));
  try {
    const a = await connect(sv.url, { room: 'S1', mode: 'pvp', seat: 'player', deck: 'std01' }, { hold: true }); open.push(a); await waitUntil(() => a.token, 5000, 'seat 1');
    const b = await connect(sv.url, { room: 'S1', mode: 'pvp', seat: 'opponent', deck: 'std03' }, { hold: true }); open.push(b); await waitUntil(() => b.token, 30000, 'seat 2');
    const w = await connect(sv.url, { room: 'S1', watch: true }, { hold: true }); open.push(w); await waitUntil(() => w.msgs.some(m => m.t === 'welcome'), 5000, 'watcher');
    for (const m of [{ t: 'say', i: 99 }, { t: 'say', i: '1' }, { t: 'say', i: -1 }, { t: 'say', text: 'free text' }, { t: 'say', i: 1, text: 'x' }, { t: 'say', i: 2 }]) a.sock.send(JSON.stringify(m));
    w.sock.send(JSON.stringify({ t: 'say', i: 3 }));
    b.sock.send(JSON.stringify({ t: 'say', i: 0 }));
    await waitUntil(() => says(a).length >= 2 && says(w).length >= 2, 5000, 'two lines'); await sleep(150);
    for (const c of [a, b, w]) assert.deepEqual(says(c).sort((x, y) => x.i - y.i), [{ seat: 'opponent', i: 0 }, { seat: 'player', i: 1 }]);
    assert.ok(!JSON.stringify(b.msgs.filter(m => m.t === 'say')).includes('text'));
  } finally { for (const c of open) c.close(); await sv.close(); }
});
