// C3: a refused intent carries a typed reason (REFUSALS / refusalOf in packages/engine/src/state/05f-refusal.js). Node only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const run = async (body) => { const { page } = await sharedBoard(); return page.evaluate(`(async () => { const G = BS.G, p = G.p.player; p.cpu = false; G.active = 'player'; G.busy = false; G.step = 4; G.turnNo = 3; p.hand.length = 0; ${body} })()`); };
const cheap = `const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].cost >= 1 && !BS.CARDS[k].burst); const expensive = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].cost >= 9);`;

test('RR01 every code has a player-facing text and every intent type is classified without throwing', async () => {
  const r = await run(`const out = {}; for (const t of BS.INTENT_TYPES) out[t] = BS.refusalOf('player', { type: t, uid: 999999, idx: 0, op: 'move' }); return { out, texts: Object.values(BS.REFUSALS).every(s => typeof s === 'string' && s.length > 5) };`);
  assert.equal(r.texts, true);
  for (const [t, code] of Object.entries(r.out)) assert.ok(code === 'NOT_ALLOWED' || code in { NOT_MAIN_STEP: 1, CARD_NOT_FOUND: 1 }, `${t}: ${code}`);
});

test('RR02 not your turn, unknown intent', async () => {
  const r = await run(`const a = BS.refusalOf('opponent', { type: 'next' }); p.cpu = true; const b = BS.refusalOf('player', { type: 'next' }); return { a, b, c: BS.refusalOf('player', { type: 'nope' }), d: BS.refusalOf('player', null) };`);
  assert.deepEqual(r, { a: 'NOT_YOUR_TURN', b: 'NOT_YOUR_TURN', c: 'BAD_INTENT', d: 'BAD_INTENT' });
});

test('RR03 a Main Step action outside the Main Step, and a card that is not in hand', async () => {
  const r = await run(`${cheap} const a = BS.refusalOf('player', { type: 'summon', uid: 123456 }); G.step = 2; const b = BS.refusalOf('player', { type: 'summon', uid: 123456 }); return { a, b };`);
  assert.deepEqual(r, { a: 'CARD_NOT_FOUND', b: 'NOT_MAIN_STEP' });
});

test('RR04 a card the player cannot pay for is NOT_ENOUGH_CORES, and the real refusal agrees', async () => {
  const r = await run(`${cheap} const inst = BS.mkInst(expensive); p.hand.push(inst); p.reserve.n = 0; const code = BS.refusalOf('player', { type: 'summon', uid: inst.uid }); const ok = await BS.applyIntent('player', { type: 'summon', uid: inst.uid }); return { code, ok, still: p.hand.includes(inst) };`).catch((e) => ({ err: String(e) }));
  assert.ok(!r.err, r.err);
  assert.equal(r.ok, false);
  assert.equal(r.still, true);
  assert.ok(['NOT_ENOUGH_CORES', 'CANNOT_PLAY'].includes(r.code), r.code);
});

test('RR05 attack: wrong step, exhausted Spirit', async () => {
  const r = await run(`const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit'); const f = BS.mkInst(id); f.cores = 1; p.spirits = [f]; f.exhausted = false; G.step = 4; const a = BS.refusalOf('player', { type: 'attack', uid: f.uid }); G.step = 5; f.exhausted = true; const b = BS.refusalOf('player', { type: 'attack', uid: f.uid }); const c = BS.refusalOf('player', { type: 'attack', uid: 424242 }); return { a, b, c };`);
  assert.deepEqual(r, { a: 'ATTACK_WRONG_STEP', b: 'ATTACK_EXHAUSTED', c: 'CARD_NOT_FOUND' });
});

test('RR06 Burst: a card with no Burst, and a second Burst in one turn', async () => {
  const r = await run(`const nb = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].burst); const wb = Object.keys(BS.CARDS).find(k => BS.CARDS[k].burst); const i1 = BS.mkInst(nb), i2 = BS.mkInst(wb); p.hand.push(i1, i2); const a = BS.refusalOf('player', { type: 'burst', uid: i1.uid }); p.burstSetThisTurn = true; const b = BS.refusalOf('player', { type: 'burst', uid: i2.uid }); return { a, b };`);
  assert.deepEqual(r, { a: 'NO_BURST', b: 'BURST_ALREADY_SET' });
});

test('RR07 a refused intent in a real match sends why with a known code, an accepted one sends none', async () => {
  const { playHeadless } = await import('../../packages/engine/headless.mjs');
  const seen = [];
  let n = 0, codes = null;
  await playHeadless({ seed: 3, human: true, answer: async (seat, d) => (d.kind === 'action' && ++n === 1 ? { type: 'attack', uid: 987654 } : undefined),
    onEngine: (E) => { codes = Object.keys(E.__eval('REFUSALS')); const v = E.io.view; E.io.view = function (ev) { if (ev && ev.type === 'acted') seen.push(ev); return v.call(this, ev); }; } });
  const refused = seen.filter((e) => !e.ok), accepted = seen.filter((e) => e.ok);
  assert.ok(refused.length >= 1 && accepted.length >= 1);
  assert.ok(codes.includes(refused[0].why), String(refused[0].why));
  assert.equal(refused[0].why, 'CARD_NOT_FOUND');   // the uid is not on the field
  for (const a of accepted) assert.equal('why' in a, false);
});
