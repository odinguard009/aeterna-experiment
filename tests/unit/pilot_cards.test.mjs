// 2026-12-23: BSC46-RV004 (shared protection + once-only core gain) and CBX01-003 (reveal that excludes its own name).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const run = async code => {
  const E = loadEngine({ format: 'eternal', fixtures: true });
  E.testSetup();
  return JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const put = (id, cores) => { const x = mkInst(id); x.cores = cores; P.spirits.push(x); return x; };
    ${code} })()`));
};

test('BSC46-RV004: the Soul Core on one Rose Berry protects every Rose Berry; without it none is protected', async () => {
  const r = await run(`const a = put('BSC46-RV004', 3), b = put('BSC46-RV004', 3); P.spirits.forEach(x => x.soul = false); a.soul = true;
    const on = [flagActive(P, 'NO_DESTROY_OPP', a), flagActive(P, 'NO_DESTROY_OPP', b)]; a.soul = false;
    return JSON.stringify({ on, off: [flagActive(P, 'NO_DESTROY_OPP', a), flagActive(P, 'NO_DESTROY_OPP', b)] });`);
  assert.deepEqual(r, { on: [true, true], off: [false, false] });
});

test('BSC46-RV004: two copies give three cores once, only on your turn', async () => {
  const r = await run(`const id = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost >= 7 && CARDS[k].name.includes('Rose Berry') && (CARDS[k].families || []).includes('Stage Style') && !(CARDS[k].effects || []).length);
    if (!id) return JSON.stringify({ none: true });
    const out = [];
    for (const active of ['player', 'opponent']) { P.spirits = []; const a = put('BSC46-RV004', 1), b = put('BSC46-RV004', 1), s = put(id, 1); G.active = active;
      await fireFx(P, 'SUMMONED', s, {}); out.push(a.cores + b.cores + s.cores - 3); }
    return JSON.stringify({ out });`);
  assert.deepEqual(r, { out: [3, 0] });
});

test('CBX01-003: reveals three, adds a Compass card but never Immortal Justice Gundam itself', async () => {
  const r = await run(`const me = put('CBX01-003', 1);
    const other = Object.keys(CARDS).find(k => (CARDS[k].families || []).includes('Compass') && CARDS[k].name !== CARDS['CBX01-003'].name);
    const plain = Object.keys(CARDS).find(k => !(CARDS[k].families || []).includes('Compass'));
    P.hand = []; P.deck = ['CBX01-003', other, plain].map(mkInst);
    await fireFx(P, 'SUMMONED', me, {});
    return JSON.stringify({ hand: P.hand.map(c => c.id === other), deck: P.deck.length });`);
  assert.deepEqual(r, { hand: [true], deck: 2 });
});
