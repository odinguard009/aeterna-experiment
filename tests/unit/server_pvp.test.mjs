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
    const c = { sock: new ws(url), msgs: [], token: null, hold: !!opts.hold, closed: false };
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
    await waitUntil(() => b.msgs.some(x => x.t === 'welcome'), 5000, 'seat 2 welcomed');
    assert.equal(b.msgs[0].seat, 'opponent');
    assert.deepEqual(b.msgs[0].seats, { player: true, opponent: true });
    const c3 = await connect(sv.url, { room: 'P1', seat: 'opponent', deck: 'std02' }); open.push(c3);
    await waitUntil(() => errorsOf(c3).length > 0, 5000, 'a third claim is refused');
    assert.match(errorsOf(c3)[0].message, /seat taken/);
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
