// M6 server prep (docs/ai/monorepo-plan.md M6): the pure room parts (rooms, views, host) with a real engine per room.
// Room rules match apps/server/src/run.mjs: the page's default format ('standard') and a concrete bot deck (the host
// never lets the engine pick the CPU deck, so a run replays its own record on one rng stream).
// The WebSocket flow (two scripted clients) lives in server_clients.test.mjs; it runs only where ws is installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinRoom, newRegistry, roomOf } from '../../apps/server/src/rooms.mjs';
import { frameFor, leaks } from '../../apps/server/src/views.mjs';
import { newRoomHost } from '../../apps/server/src/host.mjs';
import { firstAnswer, loadEngine, replayPort } from '../../packages/engine/headless.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const roomEngine = () => loadEngine({ sim: false, format: 'standard' });

test('M6-21 rooms: the player seat claims with a deck, reconnects by token, rejects the bot seat and wrong tokens', () => {
  const reg = newRegistry();
  const a = joinRoom(reg, { room: 'C1', seat: 'player', deck: 'std01' });
  assert.equal(a.ok, true, a.reason);
  assert.deepEqual(a.seats, { player: true });
  assert.equal(roomOf(reg, 'C1').bot, 'std03', 'the room bot deck defaults to the engine page default');
  const again = joinRoom(reg, { room: 'C1', seat: 'player', token: a.token });
  assert.equal(again.ok, true, again.reason);
  assert.equal(again.again, true, 'the same seat reconnects by token');
  assert.equal(joinRoom(reg, { room: 'C1', seat: 'player', token: 'nope' }).ok, false, 'a wrong token never takes the seat');
  assert.equal(joinRoom(reg, { room: 'C1', seat: 'opponent' }).ok, false, 'the opponent seat is the server bot');
  const spec = joinRoom(reg, { room: 'C1' });
  assert.equal(spec.ok, true, spec.reason);
  assert.equal(spec.viewerKey, null, 'a spectator is seatless');
  assert.equal(roomOf(reg, 'missing'), null, 'unknown room ids answer null');
  const reg2 = newRegistry();
  assert.equal(joinRoom(reg2, { room: 'C2', seat: 'player' }).ok, false, 'the seat claim needs a deck');
  assert.equal(reg2.rooms.size, 0, 'nothing joins without passing the claim');
  const reg3 = newRegistry();
  joinRoom(reg3, { room: 'C3', seat: 'player', deck: 'std01', bot: 'mitra' });
  assert.equal(roomOf(reg3, 'C3').bot, 'mitra', 'a join may pick the room bot deck itself');
});

/** Answers every open decision of a room the way the headless scripted human does (actions/payments: the bot). */
async function scriptToOver(H) {
  for (let guard = 30000; !H.over && guard > 0; guard--) {
    const o = H.pending();
    if (o) {
      if (o.d.kind === 'action' || o.d.kind === 'payment') assert.ok(H.answerCPU(o.seat).ok, 'the bot fallback answers');
      else assert.ok(H.answer(o.seat, firstAnswer(o.seat, o.d)).ok, 'the scripted client answers');
    }
    await sleep(2);
  }
  assert.ok(H.over, 'the room match finished');
}

test('M6-22 room host: a replay-safe start (concrete decks), one room to the end, the record replays with the same result', async () => {
  const H2 = newRoomHost(roomEngine(), { send: () => {} });
  assert.deepEqual(H2.start({ seed: 3, deck: 'std01' }).ok, false, 'a room requires a concrete bot deck (cpuDeckFor would eat the seed)');
  const E = roomEngine();
  const sent = [];
  const H = newRoomHost(E, { send: (msg, key) => sent.push({ key, msg }) });
  H.register('player');
  assert.deepEqual(H.start({ seed: 3, deck: 'std01', deckB: 'std03' }), { ok: true });
  assert.equal(H.start({ seed: 4, deck: 'std01', deckB: 'std03' }).ok, false, 'a room starts once');
  await scriptToOver(H);
  assert.ok(H.summary && H.summary.winner, 'the summary names a winner');
  assert.equal(H.error, null, 'no room error: ' + H.error);
  assert.ok(sent.some(x => x.msg.t === 'decide' && x.key === 'player'), 'the decisions reached the seat');
  assert.ok(sent.filter(x => x.msg.t === 'view').length > 10, 'frames were streamed');
  assert.ok(sent.every(x => x.msg.t !== 'decide' || x.key === 'player'), 'not one decision left the seat');
  assert.ok(sent.some(x => x.msg.t === 'over' && x.msg.summary.winner), 'the over message carries the summary');
  assert.ok(H.record && H.record.v === 2, 'the room keeps a v2 port record');
  const rp = await replayPort(H.record);
  assert.equal(rp.ok, true, rp.reason);
  assert.equal(rp.same, true, 'the record replays to the same log hash');
});

test('M6-23 room host: a decision timeout is answered by the bot and the match continues', async () => {
  const E = roomEngine();
  const H = newRoomHost(E, { send: () => {}, decideTimeoutMs: 15 });
  H.register('player');
  assert.equal(H.start({ seed: 3, deck: 'std01', deckB: 'std03' }).ok, true);
  let guard = 2000; while (!H.timedOut && guard-- > 0) await sleep(5);
  assert.ok(H.timedOut >= 1, 'the timeout answered the open decision');
  guard = 4000; while (!H.over && guard-- > 0) await sleep(10);
  assert.ok(H.over, 'the match, left unanswered, played to the end on bot answers');
  assert.equal(H.error, null, H.error);
});

test('M6-24 frames on the wire: the seat sees its own side only, the spectator only counts, nothing leaks', async () => {
  const E = roomEngine();
  const frames = [];
  const H = newRoomHost(E, { send: (msg, key) => { if (msg.t === 'view') frames.push({ key, frame: msg.frame }); } });
  H.register('player');
  H.register(null);
  assert.equal(H.start({ seed: 4, deck: 'std01', deckB: 'std03' }).ok, true);
  await scriptToOver(H);
  assert.ok(frames.length > 20, 'both viewers received frames');
  let withHand = 0;
  for (const { key, frame } of frames) {
    assert.deepEqual(leaks(frame, key), [], 'no hidden card leaks (viewer ' + key + '): ' + JSON.stringify(leaks(frame, key)));
    if (key === 'player') {
      if (Array.isArray(frame.p.player.hand)) withHand++;
      assert.equal(typeof frame.p.opponent.hand, 'number', 'the opponent hand stays a count for the seat');
      assert.ok(!frame.p.opponent.burst || frame.p.opponent.burst === 'set', 'the opponent face-down burst stays "set" or none');
    } else {
      assert.equal(typeof frame.p.player.hand, 'number', 'the spectator never sees the hand ids');
      assert.ok(!frame.p.player.burst || frame.p.player.burst === 'set', 'the spectator never sees a face-down burst');
    }
    assert.equal(typeof frame.p.player.deck, 'number', 'decks stay lengths');
  }
  assert.ok(withHand > 0, 'the seat saw its own hand ids at least once');
});

test('ON22 cues: both sides and a watcher get the same list of what happened, only cards the public log names, and the attacks', async () => {
  const seen = { attack: 0, effect: 0, played: 0, strike: 0, exit: 0 }, shape = { attack: ['blk', 'side', 'type', 'uid'], effect: ['id', 'magic', 'side', 'text', 'trg', 'type'], played: ['id', 'side', 'type'], burst: ['id', 'side', 'type'], reveal: ['ids', 'side', 'src', 'type'],
    strike: ['bp', 'direct', 'down', 'fall', 'foes', 'guard', 'last', 'life', 'side', 'type', 'uid'], guard: ['side', 'type', 'uid'], trigger: ['cost', 'guard', 'hit', 'id', 'need', 'side', 'type'], exit: ['side', 'type', 'uid', 'way'], enter: ['by', 'how', 'side', 'type', 'uid'] };
  for (const [seed, deck, deckB] of [[4, 'std01', 'std03'], [9, 'std05', 'std02'], [12, 'std04', 'std06']]) {
    const E = roomEngine(), views = [];
    const H = newRoomHost(E, { send: (msg, key) => { if (msg.t === 'view') views.push({ key, m: msg }); } });
    for (const k of ['player', 'opponent', null]) H.register(k);
    assert.equal(H.start({ seed, deck, deckB, humanB: true }).ok, true);
    await scriptToOver(H);
    const of = key => views.filter(v => v.key === key).map(v => v.m.cues || []);
    assert.deepEqual(of('player'), of('opponent')); assert.deepEqual(of('player'), of(null));
    const log = new Set(); let attacks = 0;
    for (const { key, m } of views) {
      if (key !== null) continue;
      for (const l of m.frame.log) log.add(l);
      for (const c of m.cues || []) {
        assert.ok(shape[c.type], 'unknown cue ' + c.type); assert.deepEqual(Object.keys(c).filter(k => !shape[c.type].includes(k)), [], c.type);
        if (c.type in seen) seen[c.type]++;
        if (c.type === 'attack') { if (!c.blk) attacks++; continue; }
        if (['strike', 'guard', 'exit', 'enter'].includes(c.type)) continue;      // v0.285.0: these name cards of the Field by uid only
        for (const id of c.ids || [c.id]) assert.ok([...log].some(l => l.includes(E.CARDS[id].name)), `${c.type} shows ${id}, which the log does not name`);
      }
    }
    assert.ok(attacks > 0);
  }
  for (const k in seen) assert.ok(seen[k] > 0, 'no ' + k);
  console.log('cues', JSON.stringify(seen));
});

test('M6-27 room host: onOver fires once at the end with the summary and the v2 record (the M7 store hook)', async () => {
  const E = roomEngine();
  const calls = [];
  const H = newRoomHost(E, { send: () => {}, onOver: h => { calls.push({ summary: h.summary, record: h.record }); } });
  H.register('player');
  assert.equal(H.start({ seed: 3, deck: 'std01', deckB: 'std03' }).ok, true);
  assert.equal(H.saved, null, 'no write is pending before the match ends');
  await scriptToOver(H);
  const saved = await H.saved;                                  // the hook ran fire-and-forget; H.saved awaits it
  assert.equal(calls.length, 1, 'onOver fired exactly once');
  assert.ok(calls[0].summary && calls[0].summary.winner, 'onOver saw the summary');
  assert.ok(calls[0].record && calls[0].record.v === 2, 'onOver saw the v2 record');
  assert.equal(saved, undefined, 'a void hook resolves undefined');
});

test('M6-25 one engine context per room: the load cost into memory and time is printed once to pick a room limit', async () => {
  const h0 = process.memoryUsage().heapUsed;
  const t0 = Date.now();
  const engines = [];
  for (let i = 0; i < 5; i++) engines.push(roomEngine());
  const ms = Date.now() - t0;
  const kib = Math.round((process.memoryUsage().heapUsed - h0) / 1024);
  console.log(`[M6-25] 5 fresh engines: ${ms} ms, heap +${kib} KiB (a room limit waits for a real fleet measurement)`);
  for (const E of engines) assert.ok(!E.G, 'each room engine starts without a match');
});

// 2026-11-29 (Aegis parity P1): a pvp room has two human seats; the bot room keeps one.
test('P1 rooms: a pvp room lets two players claim a seat each, refuses a third, a wrong token and the same account twice', () => {
  const reg = newRegistry();
  const a = joinRoom(reg, { room: 'V1', mode: 'pvp', seat: 'player', deck: 'std01', accountId: 'acc-a' });
  assert.equal(a.ok, true); assert.deepEqual(a.seats, { player: true, opponent: false });
  const b = joinRoom(reg, { room: 'V1', seat: 'opponent', deck: 'std02', accountId: 'acc-b' });
  assert.equal(b.ok, true); assert.equal(b.viewerKey, 'opponent'); assert.deepEqual(b.seats, { player: true, opponent: true });
  assert.notEqual(a.token, b.token);
  assert.equal(joinRoom(reg, { room: 'V1', seat: 'opponent', deck: 'std03', token: 'nope' }).ok, false, 'a taken seat needs its token');
  assert.equal(joinRoom(reg, { room: 'V1', seat: 'opponent', token: b.token }).again, true, 'the owner reconnects with the token');
  assert.equal(joinRoom(reg, { room: 'V1', seat: 'player', token: b.token }).ok, false, "one seat's token does not open the other seat");
  const c = joinRoom(reg, { room: 'V2', mode: 'pvp', seat: 'player', deck: 'std01', accountId: 'acc-a' });
  assert.equal(c.ok, true);
  assert.equal(joinRoom(reg, { room: 'V2', seat: 'opponent', deck: 'std02', accountId: 'acc-a' }).ok, false, 'one account cannot hold both seats');
  assert.equal(joinRoom(reg, { room: 'V1' }).seat, null, 'a spectator still joins with no seat');
});

test('P1 rooms: a bot room still refuses the opponent seat', () => {
  const reg = newRegistry();
  assert.equal(joinRoom(reg, { room: 'B1', seat: 'player', deck: 'std01' }).ok, true);
  assert.equal(joinRoom(reg, { room: 'B1', seat: 'opponent', deck: 'std02' }).ok, false);
  assert.deepEqual(joinRoom(reg, { room: 'B1' }).seats, { player: true });
});

test('P1 room host: two human seats play to the end, each decision reaches only its seat, no frame leaks, the record replays', async () => {
  const E = roomEngine();
  const sent = [];
  const H = newRoomHost(E, { send: (msg, key) => sent.push({ key, msg }) });
  H.register('player'); H.register('opponent'); H.register(null);
  assert.deepEqual(H.start({ seed: 3, deck: 'std01', deckB: 'std03', humanB: true }), { ok: true });
  await scriptToOver(H);
  assert.equal(H.error, null, 'no room error: ' + H.error);
  assert.ok(H.summary && H.summary.winner, 'the summary names a winner');
  const decides = sent.filter(x => x.msg.t === 'decide');
  assert.ok(decides.some(x => x.key === 'player') && decides.some(x => x.key === 'opponent'), 'both seats were asked');
  assert.ok(decides.every(x => x.key === 'player' || x.key === 'opponent'), 'a decision never reaches a spectator');
  for (const k of ['player', 'opponent', null]) {
    const fr = sent.filter(x => x.msg.t === 'view' && x.key === k);
    assert.ok(fr.length > 10, 'frames reached ' + k);
    for (const x of fr) assert.deepEqual(leaks(x.msg.frame, k), [], 'no leak to ' + k);
  }
  const ownHand = sent.find(x => x.msg.t === 'view' && x.key === 'opponent' && Array.isArray(x.msg.frame.p.opponent.hand));
  assert.ok(ownHand, 'the opponent seat sees its own hand ids');
  assert.ok(sent.filter(x => x.msg.t === 'view' && x.key === 'opponent').every(x => !Array.isArray(x.msg.frame.p.player.hand)), "the opponent seat never sees the player's hand ids");
  assert.equal(JSON.stringify(H.record.human), '["player","opponent"]', 'the port record lists both human seats');
  const rp = await replayPort(H.record);
  assert.equal(rp.ok, true, rp.reason);
  assert.equal(rp.same, true, 'the two-human record replays to the same log hash');
});

test('P1 room host: a timeout answers for the seat that owns the decision only', async () => {
  const E = roomEngine();
  const notes = [];
  const H = newRoomHost(E, { send: (msg, key) => { if (msg.t === 'note') notes.push({ key, msg }); }, decideTimeoutMs: 15 });
  H.register('player'); H.register('opponent');
  assert.equal(H.start({ seed: 3, deck: 'std01', deckB: 'std03', humanB: true }).ok, true);
  let guard = 4000; while (!H.over && guard-- > 0) await sleep(10);
  assert.ok(H.over && H.timedOut >= 1, 'unanswered decisions time out and the match ends');
  assert.ok(notes.every(n => n.key === n.msg.who), 'each timeout note goes to the seat it concerns');
  assert.equal(H.error, null, H.error);
});
