import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const setup = `BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;`;

test('K-1715 REFRESH_SPIRIT sameFamily (BS60-CP02 / BSC05-024 "Target a family"): refreshes only Spirits sharing one family', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length;
    const fam = f => Object.keys(BS.CARDS).filter(id => sp(id) && (BS.CARDS[id].families || []).length === 1 && BS.CARDS[id].families[0] === f);
    const F = BS.CARDS[Object.keys(BS.CARDS).find(id => sp(id) && (BS.CARDS[id].families || []).length === 1 && fam(BS.CARDS[id].families[0]).length >= 3)].families[0];
    const A = fam(F).slice(0, 3), B = Object.keys(BS.CARDS).find(id => sp(id) && (BS.CARDS[id].families || []).length && !BS.CARDS[id].families.includes(F));
    const run = async (ids, a) => { const L = ids.map(id => { const s = BS.mkInst(id); s.cores = 1; s.exhausted = true; return s; }); P.spirits = L;
      if (a) await BS.FX_ACTIONS.REFRESH_SPIRIT.run({ p: P, opp: O, src: L[0], ctx: {} }, a);
      else { const m = BS.mkInst('BS60-CP02'); P.hand = [m]; P.reserve.n = 9; G.step = 5; G.active = O.key; await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); }
      return L.map(s => !s.exhausted); };
    const magic = null;
    return { n: A.length, B, same: await run(A, magic), mixed: await run([A[0], A[1], B], magic), plain: await run([A[0], A[1], B], { do: 'REFRESH_SPIRIT', count: 3 }),
      ok: BS.CARDS['BS60-CP02'].partial === false && BS.CARDS['BSC05-024'].partial === false, chk: BS.FX_ACTIONS.REFRESH_SPIRIT.chk({ sameFamily: true }) };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.n, 3, j); assert.ok(r.B, j); assert.ok(r.ok, j);
  assert.deepEqual(r.same, [true, true, true], j);
  const m = r.mixed.filter(Boolean).length;
  assert.ok(m >= 1 && m <= 2 && !(r.mixed[2] && (r.mixed[0] || r.mixed[1])), j);      // never the other-family Spirit together with one of family F
  assert.deepEqual(r.plain, [true, true, true], j);
  assert.equal(r.chk, false, j);      // sameFamily needs count
});

test('K-1716 action key againPer (BS60-055): -5000 BP once, plus once more for every three counters', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const low = Object.keys(BS.CARDS).filter(id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].partial).slice(0, 400);
    const run = async count => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-055'); s.cores = 1; P.spirits = [s]; P.count = count;
      O.spirits = low.map(id => { const t = BS.mkInst(id); t.cores = 1; return t; }).filter(t => BS.bpOf(t) > 0 && BS.bpOf(t) <= 5000).slice(0, 4);
      const n0 = O.spirits.length; await BS.fireFx(P, 'ATTACKS', s, {}); return n0 - O.spirits.length; };
    const pa = x => !!BS.parseActionList([{ do: 'DRAW', n: 1, againPer: x }]).error;
    return { c0: await run(0), c2: await run(2), c6: await run(6), ok: BS.CARDS['BS60-055'].partial === false,
      bad: [pa({ per: { type: 'Counter' }, n: 3 }), pa({ per: { type: 'Nope' }, n: 3 }), pa({ per: { type: 'Counter' }, n: 0 })] };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.ok, j);
  assert.equal(r.c0, 1, j); assert.equal(r.c2, 1, j);      // fewer than three counters: no repeat
  assert.equal(r.c6, 3, j);      // six counters: two more activations
  assert.deepEqual(r.bad, [false, true, true], j);      // a bad per type or n is refused at load
});
