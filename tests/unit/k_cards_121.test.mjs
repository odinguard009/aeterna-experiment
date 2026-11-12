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

test('K-1717 action key may (BS60-045 "Then, you can return ..."): CPU uses it, a human who says no skips only that action', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const run = async (cpu, answer, count) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = cpu; O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-045'); s.cores = 1; P.spirits = [s]; P.count = count;
      O.spirits = Object.keys(BS.CARDS).filter(id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length).slice(0, 3).map(id => { const t = BS.mkInst(id); t.cores = 1; return t; });
      const old = ask; let asked = 0; ask = async () => { asked++; return answer; };
      try { await BS.fireFx(P, 'ATTACKS', s, {}); } finally { ask = old; }
      return { left: O.spirits.length, count: P.count, asked }; };
    const pa = x => !!BS.parseActionList([{ do: 'DRAW', n: 1, may: x }]).error;
    return { cpu: await run(true, false, 0), no: await run(false, false, 0), yes: await run(false, true, 0), six: await run(true, false, 4), bad: [pa(true), pa(false), pa('y')],
      ok: BS.CARDS['BS60-045'].partial === false && BS.CARDS['BS60-057'].partial === false && BS.CARDS['BS60-057'].overCount.count === 6 };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.ok, j);
  assert.deepEqual([r.cpu.left, r.cpu.count, r.cpu.asked], [2, 2, 0], j);      // CPU: counter +2, one returned, never asked
  assert.equal(r.no.left, 3, j); assert.equal(r.no.count, 2, j); assert.ok(r.no.asked >= 1, j);      // human "no": the counter still rises
  assert.equal(r.yes.left, 2, j);
  assert.equal(r.six.left, 1, j);      // 4 + 2 = 6 counters: two returned
  assert.deepEqual(r.bad, [false, true, true], j);
});

test('K-1718 BS60-057 During OC (6 counters): When Attacks summons a Golden Cloud Spirit from the Hand for free; below OC it does not', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const gc = Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].families || []).includes('Golden Cloud') && BS.CARDS[id].cost <= 3 && !(BS.CARDS[id].effects || []).some(e => e.trigger === 'SUMMONED'));
    const run = async count => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-057'); s.cores = 1; P.spirits = [s]; P.count = count; P.hand = [BS.mkInst(gc)]; P.void = 20; O.spirits = [];
      await BS.fireFx(P, 'ATTACKS', s, {}); return { hand: P.hand.length, field: P.spirits.length, oc: BS.ocActive(s) }; };
    return { gc, below: await run(5), at: await run(6) };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.gc, j);
  assert.deepEqual([r.below.oc, r.below.hand, r.below.field], [false, 1, 1], j);
  assert.deepEqual([r.at.oc, r.at.hand, r.at.field], [true, 0, 2], j);
});

test('K-1719 "Contract Advent: <family> & C3 or more" counts YOUR COUNTERS (official Q&A BS65-005), not the target cost (BS60-057, BS62-011)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const host = Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].families || []).includes('Cloud Contract') && id !== 'BS60-057' && (BS.CARDS[id].levels || []).length);
    const h = BS.mkInst(host); h.cores = 2; P.spirits = [h]; const adv = BS.mkInst('BS60-057'); P.hand = [adv]; P.reserve.soul = true;
    P.count = 2; const two = BS.contractAdventTargets(P, adv, 'flash').length; P.count = 3; const three = BS.contractAdventTargets(P, adv, 'flash').length;
    return { host, hostCost: host && BS.CARDS[host].cost, two, three, ca: [BS.CARDS['BS60-057'].contractAdvent, BS.CARDS['BS62-011'].contractAdvent, BS.CARDS['BS60-045'].contractAdvent] };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.host, j);
  assert.equal(r.two, 0, j); assert.equal(r.three, 1, j);      // the host is legal only once you have 3 counters
  assert.deepEqual(r.ca.map(c => [c.counterGe, c.costGe]), [[3, undefined], [3, undefined], [3, undefined]], j);
});
