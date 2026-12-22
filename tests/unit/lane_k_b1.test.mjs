// Lane K batch 2026-12-22 #1: BS61-021/022, BS62-030, BS63-019/029, BS64-010.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
E.bindHost({ decide: async (kind, spec) => (spec && spec.buttons ? spec.buttons[0].value : true) });
const run = async body => JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = true; O.cpu = true;
  const named = n => Object.keys(CARDS).find(k => CARDS[k].name === n);
  const put = (p, id, cores) => { const x = mkInst(id); x.cores = cores; p[CARDS[id].type === 'Nexus' ? 'nexus' : 'spirits'].push(x); return x; };
  ${body} })()`));
const fresh = () => E.testSetup();

test('BS61-021 gives the core to the Trash, or to the Reserve with Gataru', async () => {
  for (const [with_, trash, res] of [[false, 1, 0], [true, 0, 1]]) {
    fresh();
    const r = await run(`const s = put(P, 'BS61-021', 1); ${with_ ? "put(P, named('The PartnerBug Gataru'), 1);" : ''} const t = P.trashCores.n, v = P.reserve.n;
      await fireFx(P, 'SUMMONED', s, {}); return JSON.stringify([P.trashCores.n - t, P.reserve.n - v]);`);
    assert.deepEqual(r, [trash, res], 'gataru ' + with_);
  }
});
test('BS62-030 counter +2 only with Lampo', async () => {
  for (const [with_, n] of [[false, 0], [true, 2]]) {
    fresh();
    const r = await run(`const s = put(P, 'BS62-030', 3); ${with_ ? "put(P, named('The PartnerWolf Lampo'), 1);" : ''} const c = P.count, v = P.reserve.n;
      await fireFx(P, 'ATTACKS', s, {}); return JSON.stringify([P.count - c, P.reserve.n - v]);`);
    assert.deepEqual(r, [n, 1]);
  }
});
test('BS63-019 does nothing without Oboro, counts and destroys with Oboro', async () => {
  for (const [with_, want] of [[false, [0, 1]], [true, [1, 0]]]) {
    fresh();
    const r = await run(`const t = put(O, Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].levels[0] && CARDS[k].levels[0].cores === 1), 1);
      const s = mkInst('BS63-019'); s.cores = 1; s.lostLv = 1; P.trash.push(s); ${with_ ? "put(P, named('The PartnerMusha Oboro'), 1);" : ''} const c = P.count;
      await fireFx(P, 'DESTROYED', s, {}); return JSON.stringify([P.count - c, O.spirits.length]);`);
    assert.deepEqual(r, want, 'oboro ' + with_);
  }
});
test('BS63-029 draws 3 for a Blood Crystal discard, 2 otherwise', async () => {
  for (const [bc, n] of [[true, 3], [false, 2]]) {
    fresh();
    const r = await run(`const s = put(P, 'BS63-029', 1); const top = Object.keys(CARDS).find(k => (CARDS[k].families || []).includes('Blood Crystal') === ${bc} && CARDS[k].type === 'Spirit');
      P.deck.unshift(mkInst(top)); const h = P.hand.length; await fireFx(P, 'SUMMONED', s, {}); return JSON.stringify(P.hand.length - h);`);
    assert.equal(r, n);
  }
});
test('BS64-010 draws only when the summoned Brave is Scarlet Flame', async () => {
  for (const [sf, n] of [[true, 1], [false, 0]]) {
    fresh();
    const r = await run(`const s = put(P, 'BS64-010', 1); const b = Object.keys(CARDS).find(k => CARDS[k].type === 'Brave' && (CARDS[k].families || []).includes('Scarlet Flame') === ${sf} && canPlaceBraveFree(P, mkInst(k)));
      P.hand.push(mkInst(b)); await fireFx(P, 'SUMMONED', s, {}); return JSON.stringify(P.hand.length);`);
    assert.equal(r, n);
  }
});
