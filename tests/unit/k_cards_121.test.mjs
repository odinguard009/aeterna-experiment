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
      ok: BS.CARDS['BSC05-024'].partial === false, chk: BS.FX_ACTIONS.REFRESH_SPIRIT.chk({ sameFamily: true }) };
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

test('K-1720 HEAVY_EXHAUST_OPP nexus (BS60-029 "an opposing Spirit/Nexus"): a Nexus is a target only with nexus; BS60-029 banishes up to 5 from the opposing Trash', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const nx = Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Nexus' && !(BS.CARDS[id].effects || []).length);
    const run = async a => { const n = BS.mkInst(nx); O.spirits = []; O.nexus = [n]; const src = BS.mkInst('BS60-029'); src.cores = 1; P.spirits = [src];
      await BS.FX_ACTIONS.HEAVY_EXHAUST_OPP.run({ p: P, opp: O, src, ctx: {} }, a); return !!n.heavy; };
    const card = async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-029'); s.cores = 1; P.spirits = [s]; P.count = 0; const n = BS.mkInst(nx); O.spirits = []; O.nexus = [n];
      O.trash = Array.from({ length: 7 }, () => BS.mkInst(nx)); await BS.fireFx(P, 'SUMMONED', s, { subject: s });
      return { count: P.count, heavy: !!n.heavy, trash: O.trash.length }; };
    return { nx, with: await run({ do: 'HEAVY_EXHAUST_OPP', n: 1, nexus: true }), without: await run({ do: 'HEAVY_EXHAUST_OPP', n: 1 }), card: await card(),
      bad: BS.FX_ACTIONS.HEAVY_EXHAUST_OPP.chk({ n: 1, nexus: 'y' }), ok: BS.CARDS['BS60-029'].partial === false && BS.CARDS['BS60-029'].overCount.count === 5 };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.nx && r.ok, j);
  assert.equal(r.with, true, j); assert.equal(r.without, false, j); assert.equal(r.bad, false, j);
  assert.deepEqual([r.card.count, r.card.heavy, r.card.trash], [1, true, 2], j);
});

test('K-1721 condition advented ("During Advent"): true only while cards are under the Spirit', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const s = BS.mkInst('BS60-029'); s.cores = 1; P.spirits = [s];
    const f = c => BS.fxIf(P, O, c, { selfInst: s });
    const plain = [f({ advented: true }), f({ advented: false })];
    s.under = [BS.mkInst('BS60-029')];
    return { plain, adv: [f({ advented: true }), f({ advented: false })], keys: [...BS.FX_COND_KEYS].includes('advented') };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.keys, j);
  assert.deepEqual(r.plain, [false, true], j);
  assert.deepEqual(r.adv, [true, false], j);
});

test('K-1722 DESTROY ignoreImmune (BS60-068 "can\'t be prevented by opposing effects") hits an unaffected Spirit; plain DESTROY does not; may works on strict actions', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const v = Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit' && BS.CARDS[id].cost <= 8 && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length);
    const run = async a => { const t = BS.mkInst(v); t.cores = 1; t.unaffTurn = G.turnNo; O.spirits = [t]; const src = BS.mkInst('BS60-068'); src.cores = 1; P.spirits = [src];
      const c = { p: P, opp: O, src, ctx: {} }; await BS.FX_ACTIONS.DESTROY.run(c, a); return O.spirits.includes(t); };
    return { v, plain: await run({ do: 'DESTROY', costLe: 8 }), ign: await run({ do: 'DESTROY', costLe: 8, ignoreImmune: true }),
      badIgn: BS.FX_ACTIONS.DESTROY.chk({ do: 'DESTROY', bpLe: 5000, ignoreImmune: true }), okIgn: BS.FX_ACTIONS.DESTROY.chk({ do: 'DESTROY', costLe: 8, ignoreImmune: true }),
      ok: ['BS60-068', 'BS60-015', 'BS60-018'].map(id => BS.CARDS[id].partial === false) };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.v, j);
  assert.equal(r.plain, true, j);      // still on the Field: unaffected
  assert.equal(r.ign, false, j);       // destroyed
  assert.equal(r.badIgn, false, j); assert.equal(r.okIgn, true, j);
  assert.deepEqual(r.ok, [true, true, true], j);      // BS60-015 parses MIRAGE_SET_TRASH with may (strict key list)
});

test('K-1723 condition milledFamily (BS60-018): the bonus draw needs a Blood Crystal card among the discarded', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const bc = Object.keys(BS.CARDS).find(id => (BS.CARDS[id].families || []).includes('Blood Crystal') && BS.CARDS[id].type === 'Spirit');
    const no = Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].families || []).includes('Blood Crystal'));
    const run = async top => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-018'); s.cores = 1; P.spirits = [s]; P.hand = []; P.deck = [BS.mkInst(top)].concat(Array.from({ length: 5 }, () => BS.mkInst(no)));
      await BS.fireFx(P, 'SUMMONED', s, { subject: s }); return P.hand.length; };
    return { bc, with: await run(bc), without: await run(no) };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.bc, j);
  assert.equal(r.with, 2, j); assert.equal(r.without, 1, j);
});

test('K-1724 condition hasNameAny ("including being in Soul State/pre-advent"): a named card under a Spirit counts; absent it fails', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const h = BS.mkInst('BS60-029'); h.cores = 1; P.spirits = [h]; P.soulState = [];
    const f = () => BS.fxIf(P, O, { hasNameAny: 'Eclair-Vesper' }, {});
    const field = f(); P.spirits = []; const none = f();
    const host = BS.mkInst('BS60-068'); host.cores = 1; host.under = [BS.mkInst('BS60-029')]; P.spirits = [host]; const under = f();
    P.spirits = []; P.soulState = [BS.mkInst('BS60-029')]; const soul = f();
    return { field, none, under, soul, bad: BS.fxIf(P, O, { hasNameAny: 'Nobody' }, {}) };
  })()`);
  const j = JSON.stringify(r);
  assert.deepEqual([r.field, r.none, r.under, r.soul, r.bad], [true, false, true, true, false], j);
});

test('K-1725 MILL_OPP perCounterMax (BS60-066): 3 cards +1 per counter, capped at +5', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const f = Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].effects || []).length);
    const run = async n => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-066'); s.cores = 1; P.spirits = [s]; P.count = n; O.deck = Array.from({ length: 20 }, () => BS.mkInst(f)); O.trash = [];
      await BS.FX_ACTIONS.MILL_OPP.run({ p: P, opp: O, src: s, ctx: {} }, { do: 'MILL_OPP', n: 3, perCounterMax: 5 }); return O.trash.length; };
    const chk = BS.FX_ACTIONS.MILL_OPP.chk;
    return { zero: await run(0), two: await run(2), nine: await run(9), bad: [chk({ do: 'MILL_OPP', perOppHand: true, perCounterMax: 5 }), chk({ do: 'MILL_OPP', n: 3, perCounterMax: 0 })], ok: BS.CARDS['BS60-066'].partial === false };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.ok, j);
  assert.deepEqual([r.zero, r.two, r.nine], [3, 5, 8], j);
  assert.deepEqual(r.bad, [false, false], j);
});

test('K-1726 BS60-062 When Attacks: below 5 counters a Nexus returns to the Hand; at 5 it is deployed free instead; BS60-023 destroys two', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const nx = Object.keys(BS.CARDS).find(id => id.startsWith('BS') && BS.CARDS[id].type === 'Nexus' && BS.CARDS[id].cost <= 4);
    const sp = Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length);
    const run = async n => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-062'); s.cores = 3; P.spirits = [s]; P.nexus = []; P.hand = []; P.count = n; P.trash = [BS.mkInst(nx)];
      await BS.fireFx(P, 'ATTACKS', s, {}); return { hand: P.hand.length, nexus: P.nexus.length, trash: P.trash.length }; };
    const two = async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const s = BS.mkInst('BS60-023'); s.cores = 3; P.spirits = [s]; O.spirits = [1, 2, 3].map(() => { const t = BS.mkInst(sp); t.cores = 1; return t; }); O.spirits[2].cores = 6;
      await BS.fireFx(P, 'ATTACKS', s, {}); return O.spirits.length; };
    return { nx, four: await run(4), five: await run(5), left: await two() };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.nx, j);
  assert.deepEqual([r.four.hand, r.four.nexus], [1, 0], j);
  assert.deepEqual([r.five.hand, r.five.nexus], [0, 1], j);
  assert.equal(r.left, 1, j);      // two with 5 cores or less destroyed, the 6-core one stays
});

test('K-1727 conditions counterGeOpp / oppCounterLe; Mirage END_STEP (BS60-036 draws only with counters >= the opponent\'s); BS60-081 lock and immunity follow the opposing counters', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const sp = Object.keys(BS.CARDS).find(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && BS.CARDS[id].cost === 5 && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length);
    const end = async (mine, theirs) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const m = BS.mkInst('BS60-036'); m.mirage = true; P.mirage = m; P.count = mine; O.count = theirs; P.hand = []; O.hand = [BS.mkInst(sp)];
      await BS.fireFx(P, 'END_STEP', null, {}); return P.hand.length; };
    const nex = async n => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key;
      const x = BS.mkInst('BS60-081'); x.cores = 1; P.nexus = [x]; P.spirits = []; O.count = n; const a = BS.mkInst(sp); a.cores = 1; O.spirits = [a];
      const src = BS.mkInst(sp); return { lock: BS.cantAttack(O, a), imm: !!BS.fxImmune(P, x, { p: O, opp: P, src, ctx: {} }) }; };
    const cond = (m, t, c) => { BS.testSetup(); const P = BS.G.p.player, O = BS.G.p.opponent; P.count = m; O.count = t; return BS.fxIf(P, O, c, {}); };
    return { sp, ge: [end(2, 2), end(1, 2), end(0, 0)], low: await nex(4), high: await nex(5),
      c: [cond(3, 3, { counterGeOpp: true }), cond(2, 3, { counterGeOpp: true }), cond(2, 3, { counterGeOpp: false }), cond(0, 4, { oppCounterLe: 4 }), cond(0, 5, { oppCounterLe: 4 })] };
  })()`.replace('ge: [end(2, 2), end(1, 2), end(0, 0)]', 'ge: [await end(2, 2), await end(1, 2), await end(0, 0)]'));
  const j = JSON.stringify(r);
  assert.ok(r.sp, j);
  assert.deepEqual(r.ge, [1, 0, 0], j);      // 2 vs 2: draws; 1 vs 2: no; 0 counters: no ("one counter or more")
  assert.deepEqual([r.low.lock, r.low.imm], [true, true], j);
  assert.deepEqual([r.high.lock, r.high.imm], [false, false], j);
  assert.deepEqual(r.c, [true, false, true, true, false], j);
});

test('K-1728 generic key timesPer (BS60-035 When Summoned): "for every two counters" heavy exhausts floor(count/2) times, none below two; parse rejects bad shapes', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const sp = Object.keys(BS.CARDS).find(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && BS.CARDS[id].cost === 5 && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length);
    const run = async n => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const g = BS.mkInst('BS60-035'); g.cores = 1; P.spirits = [g]; P.count = n; O.nexus = [];
      O.spirits = [0, 1, 2].map(() => { const s = BS.mkInst(sp); s.cores = 1; return s; });
      await BS.fireFx(P, 'SUMMONED', g, {}); return O.spirits.filter(s => s.heavy).length; };
    const bad = x => !!BS.parseActionList([Object.assign({ do: 'DRAW', n: 1 }, x)]).error;
    return { sp, h: [await run(0), await run(1), await run(3)],
      bad: [bad({ timesPer: { per: { type: 'Counter' }, n: 0 } }), bad({ timesPer: { per: { type: 'Counter' }, n: 2 }, againPer: { per: { type: 'Counter' }, n: 2 } }), bad({ timesPer: { per: { type: 'Counter' }, n: 2 } })] };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.sp, j);
  assert.deepEqual(r.h, [0, 1, 2], j);      // 0+1 = 1 counter: none; 1+1 = 2: one; 3+1 = 4: two
  assert.deepEqual(r.bad, [true, true, false], j);
});

test('K-1729 card field highSpeedAsCost (BS60-035): Flash summon from the Hand as Cost 5 (reductions still apply) only with 4 counters and Lampo, in an attack step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const run = (n, lampo, step, extra) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = step;
      const g = BS.mkInst('BS60-035'); P.hand = [g]; P.count = n; P.spirits = []; if (lampo) { const l = BS.mkInst('BS60-CX03'); l.cores = 1; P.spirits = [l]; }
      const pay = Math.max(0, BS.effCost(P, BS.CARDS['BS60-035']) - 4), full = BS.effCost(P, BS.CARDS['BS60-035']);
      P.reserve.n = pay + BS.minCores(BS.CARDS['BS60-035']) + extra; P.reserve.soul = false; return { ok: BS.highSpeedOK(P, g), pay, full }; };
    return { yes: run(4, true, 5, 0), short: run(4, true, 5, -2), few: run(3, true, 5, 0), none: run(4, false, 5, 0), main: run(4, true, 3, 0) };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.yes.ok, true, j); assert.equal(r.yes.pay, r.yes.full - 4, j);
  assert.deepEqual([r.short.ok, r.few.ok, r.none.ok, r.main.ok], [false, false, false, false], j);
});

test('K-1730 LIFE_SYMBOL_SHIELD printed (BS60-097): attacks and effects of opposing Spirits with printed effects do not reduce the Life, a vanilla attacker still does; Hand cost 4 at 3 Lives', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const pick = fx => Object.keys(BS.CARDS).find(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && BS.CARDS[id].cost <= 3 && BS.CARDS[id].symbols === 1
      && !((BS.CARDS[id].keywords || []).length) && (t => fx ? t.length > 40 : !t || t === 'Vanilla card (no effect text).')(String(BS.CARDS[id].desc || BS.CARDS[id].text || '').trim()));
    const T = pick(true), V = pick(false);
    const fight = async (id, shield) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const a = BS.mkInst(id); a.cores = 1; P.spirits = [a]; O.spirits = []; O.hand = []; O.life = 5; if (shield) O.symShield = { turn: G.turnNo, printed: true, b: null };
      await BS.doBattle(P.key, a); const l1 = 5 - O.life; O.life = 5;
      await BS.runActions({ p: P, opp: O, src: a, ctx: {} }, { actions: [{ do: 'OPP_LIFE_TO_TRASH', n: 1 }] }); return [l1, 5 - O.life]; };
    const cast = async n => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 5; P.count = n;
      const s = BS.mkInst(T); s.cores = 1; O.spirits = [s]; const m = BS.mkInst('BS60-097'); P.hand = [m]; P.reserve.n = 9;
      await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); return { gone: !O.spirits.includes(s), sh: !!(P.symShield && P.symShield.printed) }; };
    const cost = l => { BS.testSetup(); const P = BS.G.p.player; P.spirits = []; P.nexus = []; P.life = l; return BS.effCost(P, BS.CARDS['BS60-097']); };
    return { T, V, txt: await fight(T, true), van: await fight(V, true), off: await fight(T, false), c3: await cast(3), c2: await cast(2), cost: [cost(3), cost(4)] };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.T && r.V, j);
  assert.deepEqual(r.txt, [0, 0], j);
  assert.deepEqual(r.van, [1, 1], j);
  assert.deepEqual(r.off, [1, 1], j);
  assert.deepEqual([r.c3.gone, r.c3.sh, r.c2.gone, r.c2.sh], [true, true, true, false], j);
  assert.deepEqual(r.cost, [4, 5], j);
});

test('K-1731 BS68-001 fix: Flash summon from the Hand for one cost with Bladra (once per turn, attack step only); When Attacks pays the cost of the Cost 3 Scarlet Flame Spirit', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const sf = Object.keys(BS.CARDS).find(k => k.startsWith('BS') && BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].cost === 3 && !(BS.CARDS[k].effects || []).length && (BS.CARDS[k].families || []).includes('Scarlet Flame'));
    const hs = (bladra, step, used) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = step;
      const g = BS.mkInst('BS68-001'); P.hand = [g]; P.spirits = []; if (bladra) { const b = BS.mkInst('BS63-CP01'); b.cores = 1; P.spirits = [b]; }
      P.reserve.n = 1 + BS.minCores(BS.CARDS['BS68-001']); if (used) P.hsOnce = { [BS.CARDS['BS68-001'].name]: G.turnNo }; return BS.highSpeedOK(P, g); };
    const atk = async bladra => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const g = BS.mkInst('BS68-001'); g.cores = 3; P.spirits = [g]; if (bladra) { const b = BS.mkInst('BS63-CP01'); b.cores = 1; P.spirits.push(b); }
      const h = BS.mkInst(sf); P.hand = [h]; P.count = 0; P.reserve.n = 9; P.reserve.soul = false; const cost = BS.effCost(P, BS.CARDS[sf]); G.attacker = g;
      await BS.fireFx(P, 'ATTACKS', g, { attacker: g, subject: g }); return { on: P.spirits.includes(h), paid: 9 - P.reserve.n - h.cores, cost, count: P.count }; };
    return { sf, hs: [hs(true, 5, false), hs(false, 5, false), hs(true, 3, false), hs(true, 5, true)], a: await atk(true), n: await atk(false), partial: BS.CARDS['BS68-001'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.sf, j); assert.equal(r.partial, false, j);
  assert.deepEqual(r.hs, [true, false, false, false], j);
  assert.equal(r.a.on, true, j); assert.equal(r.a.paid, r.a.cost, j); assert.equal(r.a.count, 1, j);
  assert.equal(r.n.on, false, j); assert.equal(r.n.count, 1, j);
});

test('K-1732 DESTROY nexus + match (BS60-027: a Grandwalker Nexus of Cost 3 or less, only with Lampo); LOOT famAny (BS60-096: a discarded Azure Wave card lets it destroy, limit +5 at 5 counters)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const K = BS.CARDS, ids = Object.keys(K).filter(k => k.startsWith('BS') && !K[k].token);
    const gw = k => (K[k].families || []).some(f => f === 'Grandwalker' || f === 'Grandstone');
    const G3 = ids.find(k => K[k].type === 'Nexus' && gw(k) && K[k].cost <= 3 && !(K[k].symbols >= 2)), G5 = ids.find(k => K[k].type === 'Nexus' && gw(k) && K[k].cost >= 4 && !(K[k].symbols >= 2)), N3 = ids.find(k => K[k].type === 'Nexus' && !gw(k) && K[k].cost <= 3);
    const nex = async (lampo, list) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key;
      const e = BS.mkInst('BS60-027'); e.cores = 1; P.spirits = [e]; if (lampo) { const l = BS.mkInst('BS60-CX03'); l.cores = 1; P.spirits.push(l); }
      O.spirits = []; O.nexus = list.map(k => BS.mkInst(k)); await BS.fireFx(P, 'SUMMONED', e, {}); return O.nexus.map(n => n.id); };
    const aw = ids.find(k => (K[k].families || []).includes('Azure Wave') && K[k].cost <= 2 && K[k].type === 'Spirit');
    const big = ids.find(k => K[k].type === 'Spirit' && K[k].cost === 9 && !(K[k].families || []).includes('Azure Wave'));
    const vic = c => ids.find(k => K[k].type === 'Spirit' && K[k].cost === c && (K[k].levels || []).length && !(K[k].effects || []).length);
    const loot = async (withAw, count, cost) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 3; P.count = count;
      P.hand = []; P.deck = [withAw ? aw : big, big, big].map(k => BS.mkInst(k)); const v = BS.mkInst(vic(cost)); v.cores = 1; O.spirits = [v];
      const m = BS.mkInst('BS60-096'); P.hand = [m]; P.reserve.n = 9; await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'main' }); return !O.spirits.includes(v); };
    return { G3, G5, N3, aw, big, lampo: await nex(true, [G3, G5, N3]), none: await nex(false, [G3]),
      l: [await loot(true, 0, 3), await loot(false, 0, 3), await loot(true, 0, 8), await loot(true, 5, 8)] };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.G3 && r.G5 && r.N3 && r.aw && r.big, j);
  assert.deepEqual(r.lampo, [r.G5, r.N3], j);      // only the Cost 3 Grandwalker Nexus goes
  assert.deepEqual(r.none, [r.G3], j);
  assert.deepEqual(r.l, [true, false, false, true], j);
});

test('K-1733 REVEAL_OPP_TOP_COUNTER (BS60-052 Main Step): +1 counter for every 3 cost of the revealed opposing card, which goes to the deckbottom', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const K = BS.CARDS, ids = Object.keys(K).filter(k => k.startsWith('BS') && !K[k].token && K[k].type === 'Spirit');
    const run = async cost => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; P.count = 0;
      const m = BS.mkInst('BS60-052'); m.cores = 1; P.spirits = [m]; O.deck = cost == null ? [] : [ids.find(k => K[k].cost === cost), ids.find(k => K[k].cost === 1)].map(k => BS.mkInst(k));
      const top = O.deck[0]; const c = { p: P, opp: O, src: m, ctx: {} }; await BS.FX_ACTIONS.REVEAL_OPP_TOP_COUNTER.run(c, { do: 'REVEAL_OPP_TOP_COUNTER', per: 3 });
      return { count: P.count, bottom: !top || O.deck[O.deck.length - 1] === top, did: c.ctx.did }; };
    const chk = BS.FX_ACTIONS.REVEAL_OPP_TOP_COUNTER.chk;
    return { c7: await run(7), c2: await run(2), none: await run(null), chk: [chk({ do: 'x', per: 3 }), chk({ do: 'x', per: 0 }), chk({ do: 'x', per: 3, n: 1 })] };
  })()`);
  const j = JSON.stringify(r);
  assert.deepEqual(r.c7, { count: 2, bottom: true, did: true }, j);
  assert.deepEqual(r.c2, { count: 0, bottom: true, did: true }, j);
  assert.equal(r.none.did, false, j); assert.equal(r.none.count, 0, j);
  assert.deepEqual(r.chk, [true, false, false], j);
});

test('K-1734 BS60-074 Ederra: Deployed counts and destroys a 5000 BP Spirit; LV2 Draw Step +1 (Can\'t Stack) and a discard below five counters; unaffected while the opponent has four or less counters', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const K = BS.CARDS, ids = Object.keys(K).filter(k => k.startsWith('BS') && !K[k].token && K[k].type === 'Spirit' && (K[k].levels || []).length && !(K[k].effects || []).length);
    const low = ids.find(k => K[k].levels[0].bp <= 5000 && K[k].cost <= 3), high = ids.find(k => K[k].levels[0].bp >= 6000 && K[k].cost <= 6);
    const setup = () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; return { G, P, O }; };
    const dep = async () => { const { P, O } = setup(); const x = BS.mkInst('BS60-074'); x.cores = 0; P.nexus = [x]; P.count = 0;
      const a = BS.mkInst(low), b = BS.mkInst(high); a.cores = b.cores = 1; O.spirits = [a, b]; await BS.fireFx(P, 'SUMMONED', x, {}); return { count: P.count, a: O.spirits.includes(a), b: O.spirits.includes(b) }; };
    const drawStep = async n => { const { G, P } = setup(); G.step = 2; P.nexus = [0, 1].map(() => { const x = BS.mkInst('BS60-074'); x.cores = 1; return x; }); P.count = n;
      const plus = BS.drawPlusOf(P); P.hand = [BS.mkInst(low), BS.mkInst(low)]; await BS.fireFx(P, 'DRAW_STEP', null, {}); return { plus, hand: P.hand.length }; };
    const imm = n => { const { P, O } = setup(); const x = BS.mkInst('BS60-074'); x.cores = 0; P.nexus = [x]; O.count = n; const s = BS.mkInst(low); return !!BS.fxImmune(P, x, { p: O, opp: P, src: s, ctx: {} }); };
    return { low, high, dep: await dep(), d4: await drawStep(4), d5: await drawStep(5), imm: [imm(4), imm(5)] };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.low && r.high, j);
  assert.deepEqual(r.dep, { count: 1, a: false, b: true }, j);
  assert.deepEqual(r.d4, { plus: 1, hand: 1 }, j);      // two copies: still +1; one discard (two copies of a Can't Stack effect discard once)
  assert.deepEqual(r.d5, { plus: 1, hand: 2 }, j);
  assert.deepEqual(r.imm, [true, false], j);
});

test('K-1735 BS60-086: Flash destroys a one-symbol Spirit (not a no-symbol one); paying a Life core instead destroys a two-symbol Spirit without a Burst; Cost 2 in the attack step at 2 Lives', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const sp = n => Object.keys(BS.CARDS).find(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && (BS.CARDS[id].symbols || 0) === n) || Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Brave' && n === 0 && !BS.CARDS[id].symbols && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length);
    const bu = Object.keys(BS.CARDS).find(id => BS.CARDS[id].burst && BS.CARDS[id].burst.when === 'LIFE_DECREASE' && !BS.CARDS[id].burst.if && BS.CARDS[id].burst.actions.map(a => a.do).join() === 'SUMMON_SELF');
    const cast = async (ids, noBurst) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 5;
      const L = ids.map(id => { const s = BS.mkInst(id); s.cores = 1; return s; }); O.spirits = L.slice(); P.life = 5; P.burst = BS.mkInst(bu);
      if (noBurst === false) { P.reserve.n = 9; await BS.runActions({ p: P, opp: O, src: BS.mkInst('BS60-086'), ctx: {} }, { actions: [{ do: 'OWN_LIFE_TO_VOID', n: 1 }] }); return { life: P.life, burst: !!P.burst }; }
      const m = BS.mkInst('BS60-086'); P.hand = [m]; P.reserve.n = 9;
      await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); return { gone: L.map(s => !O.spirits.includes(s)), life: P.life, burst: !!P.burst }; };
    const cost = (l, step) => { BS.testSetup(); const G = BS.G, P = G.p.player; G.step = step; P.spirits = []; P.nexus = []; P.life = l; return BS.effCost(P, BS.CARDS['BS60-086']); };
    const s0 = sp(0), s1 = sp(1), s2 = sp(2);
    return { s0, s1, s2, bu, one: await cast([s1]), zero: await cast([s0]), two: await cast([s2, s1]), raw: await cast([], false), cost: [cost(2, 5), cost(3, 5), cost(2, 3)], partial: BS.CARDS['BS60-086'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.s0 && r.s1 && r.s2 && r.bu, j); assert.equal(r.partial, false, j);
  assert.deepEqual([r.one.gone, r.one.life], [[true], 5], j);
  assert.deepEqual([r.zero.gone, r.zero.life], [[false], 5], j);
  assert.deepEqual([r.two.gone, r.two.life, r.two.burst], [[true, false], 4, true], j);
  assert.deepEqual([r.raw.life, r.raw.burst], [4, false], j);
  assert.deepEqual(r.cost, [2, 4, 4], j);
});

test('K-1736 SUMMON_HAND from under (BS60-005): during OC the attacking Spirit summons a pre-advent card once per turn; below OC nothing; When Summoned counter +1 and destroys 7000 BP or less only', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const van = Object.keys(BS.CARDS).filter(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && BS.CARDS[id].cost <= 3);
    const bp = n => van.find(id => BS.CARDS[id].levels[0].bp === n);
    const atk = async count => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const g = BS.mkInst('BS60-005'); g.cores = 3; const u1 = BS.mkInst(van[0]), u2 = BS.mkInst(van[1]); g.under = [u1, u2]; P.spirits = [g]; P.count = count; P.reserve.n = 9; G.attacker = g;
      await BS.fireFx(P, 'ATTACKS', g, { attacker: g, subject: g }); await BS.fireFx(P, 'ATTACKS', g, { attacker: g, subject: g });
      return { on: [u1, u2].filter(u => P.spirits.includes(u)).length, under: g.under.length }; };
    const sum = async id => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4;
      const t = BS.mkInst(id); t.cores = 1; O.spirits = [t]; const g = BS.mkInst('BS60-005'); g.cores = 1; P.spirits = [g]; P.count = 0;
      await BS.fireFx(P, 'SUMMONED', g, { subject: g }); return { gone: !O.spirits.includes(t), count: P.count }; };
    const lo = bp(7000) || bp(6000) || bp(5000), hi = van.find(id => BS.CARDS[id].levels[0].bp > 7000);
    return { lo, hi, oc: await atk(4), no: await atk(3), s1: await sum(lo), s2: await sum(hi), partial: BS.CARDS['BS60-005'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.lo && r.hi, j); assert.equal(r.partial, false, j);
  assert.deepEqual(r.oc, { on: 1, under: 1 }, j);
  assert.deepEqual(r.no, { on: 0, under: 2 }, j);
  assert.deepEqual(r.s1, { gone: true, count: 1 }, j);
  assert.deepEqual(r.s2, { gone: false, count: 1 }, j);
});

test('K-1737 BS60-047: for every 3 counters return an opposing Spirit/Nexus to the deckbottom, then the opposing Burst goes to their Hand; OC 6: unblockable, refresh only with The PartnerMachine Stark underneath (underName)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const van = Object.keys(BS.CARDS).filter(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && BS.CARDS[id].cost <= 3);
    const bu = Object.keys(BS.CARDS).find(id => BS.CARDS[id].burst);
    const sum = async count => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4;
      O.spirits = van.slice(0, 3).map(id => { const s = BS.mkInst(id); s.cores = 1; return s; }); O.nexus = []; const b = BS.mkInst(bu); O.burst = b; O.hand = [];
      const g = BS.mkInst('BS60-047'); g.cores = 1; P.spirits = [g]; P.count = count;
      await BS.fireFx(P, 'SUMMONED', g, { subject: g }); return { back: 3 - O.spirits.length, burstHand: O.hand.includes(b) && !O.burst }; };
    const atk = async (count, under) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const g = BS.mkInst('BS60-047'); g.cores = 3; g.under = [BS.mkInst(under)]; g.exhausted = true; P.spirits = [g]; P.count = count; G.attacker = g;
      await BS.fireFx(P, 'ATTACKS', g, { attacker: g, subject: g }); return [!!(g.noBlockBy && g.noBlockBy.all), !g.exhausted]; };
    return { bu, s6: await sum(6), s2: await sum(2), a: await atk(6, 'BS60-CX04'), b: await atk(6, van[0]), c: await atk(5, 'BS60-CX04'), stark: BS.CARDS['BS60-CX04'].name, partial: BS.CARDS['BS60-047'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.bu, j); assert.equal(r.stark, 'The PartnerMachine Stark', j); assert.equal(r.partial, false, j);
  assert.deepEqual(r.s6, { back: 2, burstHand: true }, j);
  assert.deepEqual(r.s2, { back: 0, burstHand: true }, j);
  assert.deepEqual([r.a, r.b, r.c], [[true, true], [true, false], [false, false]], j);
});

test('K-1738 OPP_HAND_DOWN_TO (BS60-X06): during advent the Start of the Attack Step gives every Silver Zero Spirit a White symbol and no block this turn; OC 8 + advent cuts the opposing Hand to 3', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const van = f => Object.keys(BS.CARDS).find(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && BS.CARDS[id].cost <= 4 && f(BS.CARDS[id].families || []));
    const sz = van(f => f.includes('Silver Zero')), ot = van(f => f.length && !f.includes('Silver Zero'));
    const st = async adv => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const g = BS.mkInst('BS60-X06'); g.cores = 1; g.under = adv ? [BS.mkInst(ot)] : []; const s = BS.mkInst(sz), o = BS.mkInst(ot); s.cores = o.cores = 1; P.spirits = [g, s, o];
      await BS.fireFx(P, 'START_ATTACK', g, {}); const t = G.turnNo, sy = x => !!(x.symTurn && x.symTurn.turn === t && x.symTurn.cols.includes('white'));
      return [sy(s), s.noBlockTurn === t, sy(o), o.noBlockTurn === t]; };
    const atk = async (count, adv) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const g = BS.mkInst('BS60-X06'); g.cores = 1; g.under = adv ? [BS.mkInst(ot)] : []; P.spirits = [g]; P.count = count; O.hand = Array.from({ length: 6 }, () => BS.mkInst(ot)); G.attacker = g;
      await BS.fireFx(P, 'ATTACKS', g, { attacker: g, subject: g }); return O.hand.length; };
    return { sz, ot, adv: await st(true), plain: await st(false), h: [await atk(8, true), await atk(7, true), await atk(8, false)], partial: BS.CARDS['BS60-X06'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.ok(r.sz && r.ot, j); assert.equal(r.partial, false, j);
  assert.deepEqual(r.adv, [true, true, false, false], j);
  assert.deepEqual(r.plain, [false, false, false, false], j);
  assert.deepEqual(r.h, [3, 6, 6], j);
});

test('K-1739 SOUL_TRASH_TO self (BS60-064): with The PartnerShark Shack underneath, in your Main Step, the Soul Core moves from the Trash to this Spirit once per turn; not with another pre-advent card or in the Attack Step; OC 4 refreshes on attack', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const van = Object.keys(BS.CARDS).find(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length);
    const adv = async (under, step) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = step;
      const g = BS.mkInst('BS60-064'); g.cores = 1; g.soul = false; g.under = [BS.mkInst(under)]; P.spirits = [g]; P.nexus = []; P.trashCores.soul = true; if (P.reserve) P.reserve.soul = false;
      await BS.fireFx(P, 'ADVENT', g, { subject: g }); const one = [g.soul, P.trashCores.soul];
      g.soul = false; P.trashCores.soul = true; await BS.fireFx(P, 'ADVENT', g, { subject: g }); return one.concat([g.soul]); };
    const atk = async count => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const g = BS.mkInst('BS60-064'); g.cores = 1; g.exhausted = true; P.spirits = [g]; P.count = count; G.attacker = g;
      await BS.fireFx(P, 'ATTACKS', g, { attacker: g, subject: g }); return !g.exhausted; };
    return { van, a: await adv('BS60-CX06', 4), b: await adv(van, 4), c: await adv('BS60-CX06', 5), oc: [await atk(4), await atk(3)], shack: BS.CARDS['BS60-CX06'].name, partial: BS.CARDS['BS60-064'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.shack, 'The PartnerShark Shack', j); assert.equal(r.partial, false, j);
  assert.deepEqual(r.a, [true, false, false], j);
  assert.deepEqual(r.b, [false, true, false], j);
  assert.deepEqual(r.c, [false, true, false], j);
  assert.deepEqual(r.oc, [true, false], j);
});

test('K-1740 BS60-031: When Advents/Attacks counter +1 and heavy exhaust, then with six counters return the exhausted Spirit to the deckbottom; OC + advent: at the end of the battle it refreshes and gets 2 cores', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const van = Object.keys(BS.CARDS).filter(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && BS.CARDS[id].cost <= 3);
    const adv = async count => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const A = BS.mkInst(van[0]), B = BS.mkInst(van[1]); A.cores = B.cores = 1; O.spirits = [A, B]; O.nexus = []; const g = BS.mkInst('BS60-031'); g.cores = 1; P.spirits = [g]; P.count = count;
      await BS.fireFx(P, 'ADVENT', g, { subject: g }); return { count: P.count, left: O.spirits.length, heavy: O.spirits.filter(s => s.heavy).length }; };
    const bat = async under => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const g = BS.mkInst('BS60-031'); g.cores = 1; g.under = under ? [BS.mkInst(van[0])] : []; P.spirits = [g]; P.count = 4; O.spirits = []; O.nexus = []; O.hand = []; O.life = 5;
      await BS.doBattle(P.key, g); return { ex: g.exhausted, cores: g.cores }; };
    return { a6: await adv(5), a4: await adv(4), b1: await bat(true), b0: await bat(false), partial: BS.CARDS['BS60-031'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.a6, { count: 6, left: 1, heavy: 0 }, j);
  assert.deepEqual(r.a4, { count: 5, left: 2, heavy: 1 }, j);
  assert.deepEqual(r.b1, { ex: false, cores: 3 }, j);
  assert.deepEqual(r.b0, { ex: true, cores: 1 }, j);
});

test('K-1741 REMAIN_MILL_OPP (BS60-067 LV2): an opposing destroy effect discards the opposing decktop and the Spirit remains, exhausted, once per turn; at LV1 it is destroyed', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const van = Object.keys(BS.CARDS).filter(id => id.startsWith('BS') && BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length);
    const run = async cores => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 4;
      const g = BS.mkInst('BS60-067'); g.cores = cores; P.spirits = [g]; O.deck = van.slice(0, 5).map(id => BS.mkInst(id)); O.trash = []; const src = BS.mkInst(van[0]); src.cores = 1; O.spirits = [src];
      const kill = async () => { await BS.runActions({ p: O, opp: P, src, ctx: {} }, { actions: [{ do: 'DESTROY', bpLe: 99999 }] }); return P.spirits.includes(g); };
      const k1 = await kill(); const ex = g.exhausted, deck = O.deck.length, tr = O.trash.length; const k2 = await kill(); return [k1, ex, deck, tr, k2]; };
    return { lv2: await run(2), lv1: await run(1), partial: BS.CARDS['BS60-067'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.lv2, [true, true, 4, 1, false], j);
  assert.deepEqual(r.lv1.slice(0, 1).concat(r.lv1.slice(2, 4)), [false, 5, 0], j);
});

test('K-1742 END_STEP zone trash + Flash (BS60-091 Binding Thunder): your End Step, discarding a Jade Thunder card returns it from the Trash, once per turn; no Jade Thunder card, it stays; Flash heavy exhausts then returns an exhausted Spirit at 6 counters', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const jt = Object.keys(BS.CARDS).find(id => sp(id) && (BS.CARDS[id].families || []).includes('Jade Thunder'));
    const other = Object.keys(BS.CARDS).find(id => sp(id) && !(BS.CARDS[id].families || []).includes('Jade Thunder'));
    const end = async hid => { ${setup} const m = BS.mkInst('BS60-091'); P.trash = [m]; P.hand = [BS.mkInst(hid), BS.mkInst(hid)];
      await BS.fireFx(P, 'END_STEP', null, {}); const a = [P.hand.includes(m), P.trash.length, P.hand.length];
      if (P.hand.includes(m)) { P.hand.splice(P.hand.indexOf(m), 1); P.trash.push(m); } await BS.fireFx(P, 'END_STEP', null, {}); return a.concat([P.hand.includes(m)]); };
    const flash = async cnt => { ${setup} const m = BS.mkInst('BS60-091'); P.hand = [m]; P.reserve.n = 9; P.count = cnt; G.step = 5; G.active = O.key;
      const a = BS.mkInst(other), b = BS.mkInst(other); a.cores = b.cores = 1; O.spirits = [a, b]; O.deck = [];
      await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); return [O.spirits.length, O.deck.length, O.spirits.some(x => x.heavy || x.heavyExhausted)]; };
    return { yes: await end(jt), no: await end(other), f6: await flash(6), f5: await flash(5), partial: BS.CARDS['BS60-091'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.yes, [true, 1, 2, false], j);
  assert.deepEqual(r.no, [false, 1, 2, false], j);
  assert.deepEqual(r.f6.slice(0, 2), [1, 1], j);
  assert.deepEqual(r.f5.slice(0, 2), [2, 0], j);
});

test('K-1743 SUMMON_HAND costPerCounter (BS60-088): a Cost 3 or less Blood Crystal Spirit from the Trash, the limit +1 for every three counters', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const bc = c => Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && (BS.CARDS[id].families || []).includes('Blood Crystal') && BS.CARDS[id].cost === c && (BS.CARDS[id].levels || []).length);
    const run = async cnt => { ${setup} const m = BS.mkInst('BS60-088'); P.hand = [m]; P.reserve.n = 9; P.count = cnt; G.step = 5; G.active = O.key;
      const t = BS.mkInst(bc(4)); P.trash = [t]; P.spirits = [];
      await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); return P.spirits.includes(t); };
    return { c3: await run(3), c2: await run(2), partial: BS.CARDS['BS60-088'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.c3, true, j);
  assert.equal(r.c2, false, j);
});

test('K-1744 ADVENT_HAND (BS60-094 Flash): at 6 counters, Contract Advent a Golden Cloud card from the Hand with no Soul Core, even on the opposing turn; at 5 counters, no Advent', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const run = async cnt => { ${setup} const m = BS.mkInst('BS60-094'); const adv = BS.mkInst('BS60-057'); P.hand = [m, adv]; P.reserve.n = 9; P.reserve.soul = false; P.trashCores.soul = false; P.count = cnt; G.step = 5; G.active = O.key;
      const tg = BS.mkInst('BS60-CX05'); tg.cores = 2; P.spirits = [tg]; O.spirits = [];
      await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); return [P.spirits.includes(adv), (adv.under || []).includes(tg), P.hand.includes(adv), adv.cores]; };
    return { c6: await run(6), c5: await run(5), partial: BS.CARDS['BS60-094'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.c6, [true, true, false, 2], j);
  assert.deepEqual(r.c5.slice(0, 3), [false, false, true], j);
});

test('K-1745 BS60-092: the set Burst is unaffected while The PartnerMachine Stark is in Soul State; without it, not', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    P.burst = BS.mkInst('BS60-092'); P.soulState = []; const off = BS.burstSetSafe(P); P.soulState = [BS.mkInst('BS60-CX04')]; const on = BS.burstSetSafe(P);
    return { off, on, partial: BS.CARDS['BS60-092'].partial }; })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j); assert.equal(r.off, false, j); assert.equal(r.on, true, j);
});

test('K-1746 COUNTER_UP zone mirage + milledMatch (BS60-075): the set Mirage sends an opposing core to the Reserve when a Purple effect raises the counter (not a non-Purple one); LV1 Flash destroys a one-core Spirit only when the discarded card is Purple-only', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const mono = (id, col) => sp(id) && BS.CARDS[id].symbol === col && (BS.CARDS[id].colors || [col]).length === 1;
    const pur = Object.keys(BS.CARDS).find(id => mono(id, 'purple'));
    const red = Object.keys(BS.CARDS).find(id => mono(id, 'red'));
    const up = async by => { ${setup} const m = BS.mkInst('BS60-075'); m.mirage = true; P.mirage = m; const t = BS.mkInst(red); t.cores = 3; O.spirits = [t]; O.reserve.n = 0;
      await BS.fireFx(P, 'COUNTER_UP', null, { by: BS.mkInst(by) }); return [t.cores, O.reserve.n]; };
    const fl = async top => { ${setup} G.step = 5; const n = BS.mkInst('BS60-075'); n.cores = 0; P.nexus = [n]; P.deck = [BS.mkInst(top), BS.mkInst(top)]; const t = BS.mkInst(red); t.cores = 1; O.spirits = [t];
      const L = BS.activatable(P, n, 'FLASH'); if (!L.length) return 'none'; await BS.activateFx(P, n, L[0].idx); return [P.deck.length, O.spirits.includes(t)]; };
    return { purple: await up(pur), red: await up(red), fp: await fl(pur), fr: await fl(red), partial: BS.CARDS['BS60-075'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.purple, [2, 1], j);
  assert.deepEqual(r.red, [3, 0], j);
  assert.deepEqual(r.fp, [1, false], j);
  assert.deepEqual(r.fr, [1, true], j);
});

test('K-1747 NEXUS_CORES_TO_VOID perCounter + Mirage NO_RETURN (BS60-001) + OWN_DISCARD discardedMatch (BS60-060)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const gwId = ids.find(id => BS.CARDS[id].type === 'Nexus' && (BS.CARDS[id].families || []).includes('Grandwalker'));
    const sf = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Scarlet Flame')), aw = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Azure Wave'));
    const plain = ids.find(id => sp(id) && !(BS.CARDS[id].families || []).some(f => f === 'Azure Wave' || f === 'Scarlet Flame'));
    const per = async cnt => { ${setup} const g1 = BS.mkInst(gwId), g2 = BS.mkInst(gwId); g1.cores = 3; g2.cores = 3; O.nexus = [g1, g2]; P.count = cnt; const c = { p: P, opp: O, src: BS.mkInst('BS60-001'), ctx: {} };
      await BS.runActions(c, { actions: [{ do: 'NEXUS_CORES_TO_VOID', family: 'Grandwalker', n: 2, spread: true, perCounter: true }] }); return g1.cores + g2.cores; };
    const ret = async step => { ${setup} G.step = step; const m = BS.mkInst('BS60-001'); m.mirage = true; P.mirage = m; const s = BS.mkInst(sf); s.cores = 1; P.spirits = [s]; const src = BS.mkInst(plain); src.cores = 1; O.spirits = [src];
      await BS.runActions({ p: O, opp: P, src, ctx: {} }, { actions: [{ do: 'BOUNCE_OPP', kind: 'spirit', to: 'hand' }] }); return P.spirits.includes(s); };
    const disc = async hid => { ${setup} const m = BS.mkInst('BS60-060'); m.mirage = true; P.mirage = m; P.count = 2; const g = BS.mkInst(gwId); g.cores = 5; O.nexus = [g]; const src = BS.mkInst(plain); src.cores = 1; P.spirits = [src]; P.hand = [BS.mkInst(hid)];
      await BS.runActions({ p: P, opp: O, src, ctx: {} }, { actions: [{ do: 'DISCARD_HAND', n: 1 }] }); return g.cores; };
    return { p2: await per(2), p0: await per(0), atk: await ret(5), main: await ret(4), aw: await disc(aw), pl: await disc(plain), partial: [BS.CARDS['BS60-001'].partial, BS.CARDS['BS60-060'].partial] };
  })()`);
  const j = JSON.stringify(r);
  assert.deepEqual(r.partial, [false, false], j);
  assert.equal(r.p2, 2, j); assert.equal(r.p0, 6, j);
  assert.equal(r.atk, true, j); assert.equal(r.main, false, j);
  assert.equal(r.aw, 3, j); assert.equal(r.pl, 5, j);
});

test('K-1748 reductionAllColors + perRemovedColors + MILL toRemoved / Astromulet (BS60-004)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const K = BS.CARDS['BS60-004'], plainK = Object.assign({}, K, { reductionAllColors: undefined });
    const red = { any: BS.reductionOf(K, [['purple'], ['blue']], []), plain: BS.reductionOf(plainK, [['purple'], ['blue']], []), god: BS.reductionOf(K, [['god']], []) };
    const gwId = ids.find(id => BS.CARDS[id].type === 'Nexus' && (BS.CARDS[id].families || []).includes('Grandwalker'));
    const gal = col => ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Galaxian') && BS.CARDS[id].symbol === col && (BS.CARDS[id].colors || [col]).length === 1);
    const nonGal = ids.find(id => sp(id) && !(BS.CARDS[id].families || []).includes('Galaxian'));
    const rc = async rem => { ${setup} const g = BS.mkInst(gwId); g.cores = 9; O.nexus = [g]; P.removed = rem.map(id => BS.mkInst(id)); const c = { p: P, opp: O, src: BS.mkInst('BS60-004'), ctx: {} };
      await BS.runActions(c, { actions: [{ do: 'NEXUS_CORES_TO_VOID', family: 'Grandwalker', n: 2, spread: true, perRemovedColors: { family: ['Galaxian'] } }] }); return 9 - g.cores; };
    const hit = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Galaxian') && (BS.CARDS[id].families || []).some(f => f === 'Proximate' || f === 'Astroblazer'));
    const one = ids.find(id => sp(id) && BS.CARDS[id].symbols === 1);
    const am = async top => { ${setup} const s = BS.mkInst('BS60-004'); s.cores = 3; P.spirits = [s]; P.deck = [BS.mkInst(top), BS.mkInst(top)]; P.removed = []; const t = BS.mkInst(one); t.cores = 1; O.spirits = [t];
      await BS.fireFx(P, 'ATTACKS', s); return [P.deck.length, P.removed.length, P.trash.length, O.spirits.includes(t)]; };
    return { red, hit, two: await rc([gal('red'), gal('red'), gal('blue')]), none: await rc([nonGal]), ah: await am(hit), ap: await am(nonGal), partial: K.partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j); assert.ok(r.hit, j);
  assert.deepEqual(r.red, { any: 2, plain: 0, god: 0 }, j);
  assert.equal(r.two, 4, j); assert.equal(r.none, 0, j);
  assert.deepEqual(r.ah, [1, 1, 0, false], j);
  assert.deepEqual(r.ap, [1, 1, 0, true], j);
});

test('K-1749 removedMatchGe + Astromulet discard Burst (BS60-043)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const gal = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Galaxian')), nonGal = ids.find(id => sp(id) && !(BS.CARDS[id].families || []).includes('Galaxian'));
    const nex = ids.find(id => BS.CARDS[id].type === 'Nexus' && !(BS.CARDS[id].effects || []).length);
    const hit = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Galaxian') && (BS.CARDS[id].families || []).some(f => f === 'Proximate' || f === 'Astroblazer'));
    const imm = async (n, srcId) => { ${setup} const s = BS.mkInst('BS60-043'); s.cores = 3; P.spirits = [s]; P.removed = Array.from({ length: n }, () => BS.mkInst(gal)); return BS.fxImmune(P, s, { p: O, src: BS.mkInst(srcId) }); };
    const bur = async top => { ${setup} const s = BS.mkInst('BS60-043'); s.cores = 1; P.spirits = [s]; P.deck = [BS.mkInst(top), BS.mkInst(top)]; P.removed = []; O.burst = BS.mkInst(nonGal);
      await BS.fireFx(P, 'SUMMONED', s); return [P.removed.length, !!O.burst]; };
    return { s4: await imm(4, nonGal), s3: await imm(3, nonGal), nx: await imm(0, nex), bh: await bur(hit), bp: await bur(nonGal), partial: BS.CARDS['BS60-043'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.s4, true, j); assert.equal(r.s3, false, j); assert.equal(r.nx, true, j);
  assert.deepEqual(r.bh, [1, false], j); assert.deepEqual(r.bp, [1, true], j);
});

test('K-1750 SYMBOL_PLUS_TURN perMilled + counter-switched DESTROY (BS60-012)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const mag = ids.find(id => BS.CARDS[id].type === 'Magic' && !BS.CARDS[id].burst);
    const bp = v => ids.find(id => sp(id) && BS.CARDS[id].levels[0].bp === v && BS.CARDS[id].levels[0].cores <= 1);
    const atk = async top => { ${setup} const s = BS.mkInst('BS60-012'); s.cores = 3; P.spirits = [s]; P.deck = top.map(id => BS.mkInst(id)).concat([BS.mkInst(mag)]); G.attacker = s;
      await BS.fireFx(P, 'ATTACKS', s); return BS.attackSymbols(s); };
    const des = async cnt => { ${setup} const s = BS.mkInst('BS60-012'); s.cores = 1; P.spirits = [s]; P.count = cnt; const a = BS.mkInst(bp(9000)), b = BS.mkInst(bp(15000)); a.cores = b.cores = 1; O.spirits = [a, b];
      await BS.fireFx(P, 'SUMMONED', s); return [O.spirits.includes(a), O.spirits.includes(b)]; };
    const spi = ids.find(sp);
    return { two: await atk([spi, spi]), one: await atk([spi, mag]), none: await atk([mag, mag]), lo: await des(0), hi: await des(6), ok: !!bp(9000) && !!bp(15000), partial: BS.CARDS['BS60-012'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j); assert.ok(r.ok, j);
  assert.equal(r.two - r.none, 2, j); assert.equal(r.one - r.none, 1, j);
  assert.deepEqual(r.lo, [false, true], j); assert.deepEqual(r.hi, [false, false], j);
});

test('K-1751 BS60-016: Purple/White discard draw; Oracle-gated self-destroy for a Cost 3 or less Grandwalker Nexus', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const col = k => ids.find(id => sp(id) && BS.CARDS[id].symbol === k && (BS.CARDS[id].colors || [k]).length === 1);
    const oracle = ids.find(id => BS.CARDS[id].type === 'Spirit' && BS.CARDS[id].name.includes('OracleTwentyOne'));
    const gw = cl => ids.find(id => BS.CARDS[id].type === 'Nexus' && (BS.CARDS[id].families || []).includes('Grandwalker') && cl(BS.CARDS[id].cost));
    const dr = async hid => { ${setup} const s = BS.mkInst('BS60-016'); s.cores = 1; P.spirits = [s]; P.hand = [BS.mkInst(hid)]; P.deck = [BS.mkInst(hid)];
      await BS.fireFx(P, 'ATTACKS', s); return [P.trash.length, P.hand.length]; };
    const al = async (orc, nx) => { ${setup} const s = BS.mkInst('BS60-016'); s.cores = 3; const a = BS.mkInst(orc); a.cores = 3; P.spirits = [s, a]; const n = BS.mkInst(nx); O.nexus = [n];
      await BS.fireFx(P, 'ALLY_ATTACKS', a, { attacker: a }); return [P.spirits.includes(s), O.nexus.includes(n)]; };
    const plain = col('red');
    return { w: await dr(col('white')), r: await dr(plain), hit: await al(oracle, gw(c => c <= 3)), big: await al(oracle, gw(c => c > 3)), noOr: await al(plain, gw(c => c <= 3)),
      ok: [!!oracle, !!gw(c => c <= 3), !!gw(c => c > 3)], partial: BS.CARDS['BS60-016'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j); assert.deepEqual(r.ok, [true, true, true], j);
  assert.deepEqual(r.w, [1, 1], j); assert.deepEqual(r.r, [0, 1], j);
  assert.deepEqual(r.hit, [false, false], j); assert.deepEqual(r.big, [true, true], j); assert.deepEqual(r.noOr, [true, true], j);
});

test('K-1752 COUNTER perVoidSent + ALLY_LEAVES Yellow-only life (BS60-082)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const gwId = ids.find(id => BS.CARDS[id].type === 'Nexus' && (BS.CARDS[id].families || []).includes('Grandwalker'));
    const dep = async cores => { ${setup} const n = BS.mkInst('BS60-082'); n.cores = 0; P.nexus = [n]; P.count = 0; P.void = 20; O.nexus = []; if (cores) { const g = BS.mkInst(gwId); g.cores = cores; O.nexus = [g]; }
      await BS.fireFx(P, 'SUMMONED', n); return P.count; };
    const col = k => ids.find(id => sp(id) && BS.CARDS[id].symbol === k && (BS.CARDS[id].colors || [k]).length === 1);
    const lv = async (id, step) => { ${setup} G.step = step; const n = BS.mkInst('BS60-082'); n.cores = 1; P.nexus = [n]; P.life = 3; P.void = 5; const s = BS.mkInst(id);
      await BS.fireFx(P, 'ALLY_LEAVES', s, { subject: s, byOpp: true, byOppFx: true }); return P.life; };
    return { five: await dep(5), one: await dep(1), none: await dep(0), y: await lv(col('yellow'), 5), main: await lv(col('yellow'), 4), r: await lv(col('red'), 5), partial: BS.CARDS['BS60-082'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.five, 3, j); assert.equal(r.one, 1, j); assert.equal(r.none, 1, j);
  assert.equal(r.y, 4, j); assert.equal(r.main, 3, j); assert.equal(r.r, 3, j);
});

test('K-1753 a destroyed Nexus fires its own (When Destroyed) effect; DESTROY noFx stops it (BS69-072)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const run = async noFx => { ${setup} const n = BS.mkInst('BS69-072'); n.cores = 9; O.nexus = [n]; const s = BS.mkInst(ids.find(sp)); s.cores = 1; P.spirits = [s];
      await BS.runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [Object.assign({ do: 'DESTROY', nexus: true }, noFx ? { noFx: true } : {})] }); await BS.flushBursts();
      return [O.nexus.includes(n), s.exhausted, !!n.noFx]; };
    return { plain: await run(false), noFx: await run(true) };
  })()`);
  const j = JSON.stringify(r);
  assert.deepEqual(r.plain, [false, true, false], j);
  assert.deepEqual(r.noFx, [false, false, false], j);
});

test('K-1754 ADVENT from the Trash (Can\'t Stack) + DESTROY_OWN_NEXUS noFx (BS60-071)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const col = k => ids.find(id => sp(id) && BS.CARDS[id].symbol === k && (BS.CARDS[id].colors || [k]).length === 1);
    const adv = async (k, copies) => { ${setup} P.trash = Array.from({ length: copies }, () => BS.mkInst('BS60-071')); P.hand = []; const s = BS.mkInst(col(k)); s.cores = 1; P.spirits = [s];
      await BS.fireFx(P, 'ADVENT', s); return [P.hand.length, P.trash.length]; };
    const nx = ids.find(id => BS.CARDS[id].type === 'Nexus' && !(BS.CARDS[id].effects || []).length);
    const sum = async opp => { ${setup} const s = BS.mkInst('BS60-071'); s.cores = 1; P.spirits = [s]; const a = BS.mkInst('BS69-072'); a.cores = 9; P.nexus = [a]; const o = BS.mkInst(nx); O.nexus = opp ? [o] : []; const t = BS.mkInst(col('red')); t.cores = 1; O.spirits = [t];
      await BS.fireFx(P, 'SUMMONED', s); await BS.flushBursts(); return [P.nexus.length, O.nexus.length, t.exhausted]; };
    return { blue: await adv('blue', 1), red: await adv('red', 1), two: await adv('blue', 2), hit: await sum(true), none: await sum(false), partial: BS.CARDS['BS60-071'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.blue, [1, 0], j); assert.deepEqual(r.red, [0, 1], j); assert.deepEqual(r.two, [1, 1], j);
  assert.deepEqual(r.hit, [0, 0, false], j); assert.deepEqual(r.none, [1, 0, false], j);
});

test('K-1755 BS60-022 When Set: purple top draws, white top returns an opposing Spirit', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const col = k => ids.find(id => sp(id) && BS.CARDS[id].symbol === k && (BS.CARDS[id].colors || [k]).length === 1);
    const set = async k => { ${setup} const m = BS.mkInst('BS60-022'); m.mirage = true; P.mirage = m; P.hand = []; P.deck = [BS.mkInst(col(k)), BS.mkInst(col('red'))]; const t = BS.mkInst(col('red')); t.cores = 1; O.spirits = [t];
      await BS.fireFx(P, 'MIRAGE_SET', m); return [P.hand.length, O.spirits.includes(t)]; };
    return { p: await set('purple'), w: await set('white'), r: await set('red'), partial: BS.CARDS['BS60-022'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.p, [1, true], j); assert.deepEqual(r.w, [0, false], j); assert.deepEqual(r.r, [0, true], j);
});

test('K-1756 BS60-007: destroy per two counters; OC battle end of a During Advent red Spirit sends Life to the Reserve', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const fil = ids.find(id => sp(id) && BS.CARDS[id].levels[0].bp <= 3000);
    const att = async cnt => { ${setup} const w = BS.mkInst('BS60-007'); w.cores = 1; P.spirits = [w]; P.count = cnt; O.spirits = [0, 1, 2].map(() => { const s = BS.mkInst(fil); s.cores = 1; return s; });
      await BS.fireFx(P, 'ATTACKS', w, { attacker: w }); await BS.flushBursts(); return 3 - O.spirits.length; };
    const end = async adv => { ${setup} G.step = 5; const w = BS.mkInst('BS60-007'); w.cores = 1; if (adv) w.under = [BS.mkInst(fil)]; P.spirits = [w]; P.count = 5; O.life = 5; const r0 = O.reserve.n;
      await BS.fireFx(P, 'ALLY_BATTLE_END', null, { subject: w, attacker: w }); return [O.life, O.reserve.n - r0]; };
    return { a3: await att(3), a0: await att(0), adv: await end(true), plain: await end(false), partial: BS.CARDS['BS60-007'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.a3, 2, j); assert.equal(r.a0, 0, j);
  assert.deepEqual(r.adv, [4, 1], j); assert.deepEqual(r.plain, [5, 0], j);
});

test('K-1757 BS60-013: hand summon at 6 counters with Glow pre-advent; one-symbol destroy; -1 counter to remain', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].levels || []).length && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token;
    const calm = id => !BS.CARDS[id].token && !(BS.CARDS[id].effects || []).some(e => e.trigger !== 'STATIC' && e.trigger !== 'ATTACKS');
    const s2 = ids.find(id => BS.CARDS[id].type === 'Spirit' && calm(id) && BS.CARDS[id].symbols === 2), n1 = ids.find(id => BS.CARDS[id].type === 'Nexus' && calm(id) && BS.CARDS[id].symbols === 1);
    const hand = async soul => { ${setup} const x = BS.mkInst('BS60-013'); P.hand = [x]; P.count = 6; P.reserve.n = 5; const g = BS.mkInst('BS60-CX01'), w = BS.mkInst(s2); w.cores = 1; P.spirits = [w];
      if (soul) P.soulState = [g]; else w.under = [g]; await BS.fireFx(P, 'COUNTER_UP', null, {}); await BS.flushBursts(); return P.spirits.includes(x); };
    const des = async () => { ${setup} const x = BS.mkInst('BS60-013'); x.cores = 1; P.spirits = [x]; const a = BS.mkInst(s2), n = BS.mkInst(n1); a.cores = 1; O.spirits = [a]; O.nexus = [n];
      await BS.fireFx(P, 'SUMMONED', x); await BS.flushBursts(); return [O.spirits.length, O.nexus.length]; };
    const stay = async cnt => { ${setup} const x = BS.mkInst('BS60-013'); x.cores = 1; P.spirits = [x]; P.count = cnt; G.fxBy = O.key; BS.removeSpirit(P, x, 'destroyed', true); G.fxBy = null; return [P.spirits.includes(x), P.count]; };
    return { under: await hand(false), soul: await hand(true), des: await des(), s1: await stay(1), s0: await stay(0), partial: BS.CARDS['BS60-013'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.under, true, j); assert.equal(r.soul, false, j);
  assert.deepEqual(r.des, [1, 0], j);
  assert.deepEqual(r.s1, [true, 0], j); assert.deepEqual(r.s0, [false, 0], j);
});

test('K-1758 BS60-019 per-Bat GW destroy + pay-1 summon from Trash; DEPLOY_SELF_PAID checks N, not the full cost (BS69-026)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), calm = id => !BS.CARDS[id].token && !(BS.CARDS[id].effects || []).length;
    const gw = ids.find(id => BS.CARDS[id].type === 'Nexus' && calm(id) && (BS.CARDS[id].families || []).includes('Grandwalker') && BS.CARDS[id].cost <= 3) || ids.find(id => BS.CARDS[id].type === 'Nexus' && (BS.CARDS[id].families || []).includes('Grandwalker') && BS.CARDS[id].cost <= 3);
    const bc = ids.find(id => BS.CARDS[id].type === 'Spirit' && calm(id) && (BS.CARDS[id].families || []).includes('Blood Crystal') && BS.CARDS[id].cost === 4 && BS.CARDS[id].levels[0].cores === 1);
    const sum = async bats => { ${setup} const x = BS.mkInst('BS60-019'); x.cores = 1; P.spirits = [x]; P.soulState = bats > 0 ? [BS.mkInst('BS60-CX02')] : []; if (bats > 1) x.under = [BS.mkInst('BS60-CX02')];
      O.nexus = [0, 1, 2, 3, 4].map(() => BS.mkInst(gw)); O.spirits = []; await BS.fireFx(P, 'SUMMONED', x); await BS.flushBursts(); return 5 - O.nexus.length; };
    const att = async res => { ${setup} const x = BS.mkInst('BS60-019'); x.cores = 2; P.spirits = [x]; P.deck = [BS.mkInst(bc), BS.mkInst(bc)]; const t = BS.mkInst(bc); P.trash = [t]; P.reserve.n = res; P.reserve.soul = false;
      await BS.fireFx(P, 'ATTACKS', x, { attacker: x }); await BS.flushBursts(); return [P.spirits.length, P.reserve.n]; };
    ${setup} const pr = BS.mkInst('BS69-026'); P.hand = [pr]; P.spirits = []; P.nexus = []; P.reserve.n = 2; P.reserve.soul = false;
    const paidN = BS.FX_ACTIONS.DEPLOY_SELF_PAID.can({ p: P, opp: O, src: pr, ctx: {} }, { costN: 1 });
    return { b0: await sum(0), b1: await sum(1), b2: await sum(2), a2: await att(2), a1: await att(1), a0: await att(0), paidN, partial: BS.CARDS['BS60-019'] && BS.CARDS['BS60-019'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.b0, 0, j); assert.equal(r.b1, 2, j); assert.equal(r.b2, 4, j);
  assert.deepEqual(r.a2, [2, 0], j); assert.equal(r.a1[0], 2, j); assert.equal(r.a0[0], 1, j);      // v0.270.0: only the printed price of one (+1 core on the card) is asked: one Reserve core and the spare core of the attacker are enough; the spare core alone is not
  assert.equal(r.paidN, true, j);
});

test('K-1759 BS60-032: set a matching Mirage from the Hand, Rush Red destroys the highest BP; Red-Green Grandstone match', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), calm = id => !BS.CARDS[id].token && !(BS.CARDS[id].effects || []).some(e => e.trigger === 'MIRAGE_SET' || e.trigger === 'DESTROYED');
    const mir = fam => ids.find(id => BS.CARDS[id].mirage && (BS.CARDS[id].families || []).includes(fam));
    const other = ids.find(id => BS.CARDS[id].mirage && calm(id) && !(BS.CARDS[id].families || []).some(f => f === 'Astral Dragon' || f === 'Blade Beast'));
    const sp = id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token && BS.CARDS[id].levels.length;
    const lo = ids.find(id => sp(id) && BS.CARDS[id].levels[0].bp <= 3000), hi = ids.find(id => sp(id) && BS.CARDS[id].levels[0].bp >= 8000), red = ids.find(id => sp(id) && (BS.CARDS[id].colors || [BS.CARDS[id].symbol]).join() === 'red' && BS.CARDS[id].symbols === 1);
    if (!lo || !hi || !red || !other || !(mir('Blade Beast') || mir('Astral Dragon'))) return { ids: [lo, hi, red, other, mir('Blade Beast')] };
    const go = async (m, rush) => { ${setup} const x = BS.mkInst('BS60-032'), rd = BS.mkInst(red); x.cores = 3; rd.cores = 1; P.spirits = [x, rd].concat(rush ? [BS.mkInst(red), BS.mkInst(red)] : []); P.spirits.forEach(s => { s.cores = s.cores || 1; }); P.mirage = null; const h = BS.mkInst(m); P.hand = [h];
      const a = BS.mkInst(lo), b = BS.mkInst(hi); a.cores = 1; b.cores = 1; O.spirits = [a, b];
      await BS.fireFx(P, 'ALLY_ATTACKS', x, { attacker: x }); await BS.flushBursts(); return [P.mirage === h, O.spirits.includes(b), O.spirits.includes(a)]; };
    const m = BS.CARDS['BS60-032'].effects[0].actions[0].match, nx = c => ({ name: 'X', type: 'Nexus', families: ['Grandstone'], colors: c, symbol: c[0] });
    return { ok: await go(mir('Blade Beast') || mir('Astral Dragon'), true), no: await go(other, true), one: await go(other), rg: BS.fxMatch(nx(['red', 'green']), m), rb: BS.fxMatch(nx(['red', 'blue']), m), r: BS.fxMatch(nx(['red']), m), partial: BS.CARDS['BS60-032'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.ok, [true, false, true], j); assert.deepEqual(r.no, [false, false, true], j); assert.equal(r.one[1], true, j);      // Red + Red + Red
  assert.deepEqual([r.rg, r.rb, r.r], [true, false, false], j);
});

test('K-1760 BS60-030: discard the Hand, draw per opposing Spirit/Nexus if Jade Thunder was discarded; opposing Nexus effects do not activate from the draw', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token && BS.CARDS[id].levels.length;
    const jt = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Jade Thunder')), plain = ids.find(id => sp(id) && !(BS.CARDS[id].families || []).includes('Jade Thunder'));
    const go = async (hid, lock) => { ${setup} const x = BS.mkInst('BS60-030'); x.cores = 1; P.spirits = [x]; P.hand = [BS.mkInst(hid), BS.mkInst(plain)]; P.trash = []; P.deck = [0, 1, 2, 3, 4, 5].map(() => BS.mkInst(plain));
      const n = BS.mkInst('BS43-084'); n.cores = 2; O.nexus = [n]; O.spirits = [BS.mkInst(plain), BS.mkInst(plain)]; O.spirits.forEach(s => { s.cores = 1; });
      if (!lock) BS.CARDS['BS60-030'].effects[0].actions.forEach(a => { if (a.do === 'DRAW') delete a.oppNoNexus; });
      await BS.fireFx(P, 'SUMMONED', x); await BS.flushBursts();
      if (!lock) BS.CARDS['BS60-030'].effects[0].actions.forEach(a => { if (a.do === 'DRAW') a.oppNoNexus = true; });
      return [P.hand.length, P.trash.length]; };
    return { jt: await go(jt, true), ctl: await go(jt, false), none: await go(plain, true), partial: BS.CARDS['BS60-030'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.jt, [3, 2], j); assert.deepEqual(r.ctl, [0, 5], j); assert.deepEqual(r.none, [0, 2], j);      // v671 BS43-084 discards one card for each card drawn
});

test('K-1761 BS60-041: Void cores on summon; refresh an Astroblazer/Proximate Armed Machine Spirit only when summoned from the deck', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), am = ids.find(id => { const k = BS.CARDS[id], f = k.families || []; return k.type === 'Spirit' && !(k.effects || []).length && !k.token && f.includes('Armed Machine') && f.includes('Astroblazer'); });
    const go = async deck => { ${setup} const m = BS.mkInst(am); m.cores = 1; m.exhausted = true; P.spirits = [m]; P.reserve.n = 6; const x = BS.mkInst('BS60-041'); P.trash = [];
      if (deck) { P.deck = [x]; await BS.runActions({ p: P, opp: O, src: m, ctx: {} }, { actions: [{ do: 'REVEAL_SUMMON', n: 1, count: 1, match: { family: ['Astroblazer'] } }] }); }
      else { P.hand = [x]; await BS.summonFree(P, x); }
      await BS.flushBursts();
      return [P.spirits.includes(x), m.exhausted, P.spirits.reduce((s, f) => s + f.cores, 0)]; };
    return { deck: await go(true), hand: await go(false), partial: BS.CARDS['BS60-041'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.deck[0], true, j); assert.equal(r.deck[1], false, j);
  assert.equal(r.hand[0], true, j); assert.equal(r.hand[1], true, j);
  assert.equal(r.deck[2], r.hand[2], j);
});

test('K-1762 BS60-085: while set as Mirage, BP destruction limit +1000 per counter; Main draws two, +1 per four counters', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    ${setup} const m = BS.mkInst('BS60-085'), src = BS.mkInst('BS60-085'); P.count = 3;
    const lim = () => BS.chargeAction({ p: P, opp: O, src, ctx: {} }, { do: 'DESTROY', bpLe: 5000 }).bpLe;
    P.mirage = null; const unset = lim(); m.mirage = true; P.mirage = m; const set = lim(); P.mirage = null; m.mirage = false;
    const dr = async n => { P.count = n; P.hand = []; P.deck = Array.from({ length: 8 }, () => BS.mkInst('BS60-085')); await BS.runActions({ p: P, opp: O, src, ctx: {} }, { actions: BS.CARDS['BS60-085'].magic.actions }); return P.hand.length; };
    return { unset, set, d3: await dr(3), d4: await dr(4), d8: await dr(8), partial: BS.CARDS['BS60-085'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.unset, 5000, j); assert.equal(r.set, 8000, j);
  assert.equal(r.d3, 2, j); assert.equal(r.d4, 3, j); assert.equal(r.d8, 4, j);
});

test('K-1763 BS60-073: LV1 BP destruction limit +5000 in an Attack Step with The PartnerDragon Glow (pre-advent counts); while set, a Scarlet Flame counter increase draws', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), plain = ids.find(id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token && BS.CARDS[id].levels.length && !(BS.CARDS[id].families || []).includes('Scarlet Flame'));
    ${setup} const n = BS.mkInst('BS60-073'); P.nexus = [n]; const s = BS.mkInst(plain); s.cores = 1; P.spirits = [s];
    const lim = () => BS.chargeAction({ p: P, opp: O, src: s, ctx: {} }, { do: 'DESTROY', bpLe: 5000 }).bpLe;
    G.step = 5; const noGlow = lim(); s.under = [BS.mkInst('BS60-CX01')]; const glow = lim(); G.step = 3; const main = lim(); G.step = 5;
    P.nexus = []; const m = BS.mkInst('BS60-073'); m.mirage = true; P.mirage = m; P.deck = Array.from({ length: 5 }, () => BS.mkInst(plain));
    const up = async src => { P.hand = []; await BS.runActions({ p: P, opp: O, src, ctx: {} }, { actions: [{ do: 'COUNTER', n: 1 }] }); await BS.flushBursts(); return P.hand.length; };
    const sf = await up(BS.mkInst('BS60-085')), other = await up(s);
    return { noGlow, glow, main, sf, other, partial: BS.CARDS['BS60-073'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.noGlow, 5000, j); assert.equal(r.glow, 10000, j); assert.equal(r.main, 5000, j);
  assert.equal(r.sf, 1, j); assert.equal(r.other, 0, j);
});

test('K-1764 BS60-048: while set, a Golden Cloud counter increase stops the LV1 effects of opposing Nexuses until your next Start Step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), gc = ids.find(id => BS.CARDS[id].type === 'Spirit' && (BS.CARDS[id].families || []).includes('Golden Cloud') && BS.CARDS[id].levels.length && !BS.CARDS[id].token);
    const plain = ids.find(id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token && BS.CARDS[id].levels.length && !(BS.CARDS[id].families || []).includes('Golden Cloud'));
    const go = async srcId => { ${setup} const m = BS.mkInst('BS60-048'); m.mirage = true; P.mirage = m; P.nexusLockLv1 = false;
      await BS.runActions({ p: P, opp: O, src: BS.mkInst(srcId), ctx: {} }, { actions: [{ do: 'COUNTER', n: 1 }] }); await BS.flushBursts();
      const a = BS.mkInst('BS44-CP02'); a.cores = 4; const d = BS.mkInst('BS12-063'); O.nexus = [a, d]; O.hand = []; O.deck = Array.from({ length: 4 }, () => BS.mkInst(plain));
      const act = BS.activatable(O, a, 'MAIN').length; await BS.fireFx(O, 'SUMMONED', d); await BS.flushBursts();
      return [!!P.nexusLockLv1, act, O.hand.length]; };
    return { gc: await go(gc), other: await go(plain), partial: BS.CARDS['BS60-048'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.gc, [true, 0, 0], j);
  assert.equal(r.other[0], false, j); assert.ok(r.other[1] > 0, j); assert.equal(r.other[2], 1, j);
});

test('K-1765 BS60-089: Hand cost 4 at five counters; per Blood Crystal card discarded, an opposing core to the Reserve; colorless at four counters (purple Armor no longer stops it)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && BS.CARDS[id].levels.length;
    const bc = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Blood Crystal')), plain = ids.find(id => sp(id) && !(BS.CARDS[id].effects || []).length && !(BS.CARDS[id].families || []).includes('Blood Crystal'));
    const armor = 'BS03-043';      // STATIC UNAFFECTED from red/purple Spirit/Nexus/Magic at LV1-2
    const cast = async (cnt, deck, tid) => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 5; P.count = cnt;
      const s = BS.mkInst(tid); s.cores = 3; O.spirits = [s]; const m = BS.mkInst('BS60-089'); P.hand = [m]; P.reserve.n = 9; P.deck = deck.concat([plain, plain]).map(i => BS.mkInst(i)); P.trash = [];
      await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); return 3 - s.cores; };
    const cost = n => { BS.testSetup(); const P = BS.G.p.player; P.spirits = []; P.nexus = []; P.count = n; return BS.effCost(P, BS.CARDS['BS60-089']); };
    return { armor, two: await cast(3, [bc, bc, plain, plain], plain), none: await cast(3, [plain, plain, plain, plain], plain),
      armor3: await cast(3, [bc, bc, plain, plain], armor), armor4: await cast(4, [bc, bc, plain, plain], armor), cost: [cost(5), cost(4)], partial: BS.CARDS['BS60-089'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j); assert.ok(r.armor, j);
  assert.equal(r.two, 2, j); assert.equal(r.none, 0, j);
  assert.equal(r.armor3, 0, j); assert.equal(r.armor4, 2, j);
  assert.deepEqual(r.cost, [4, 8], j);
});

test('K-1766 BS60-002: in your Main Step a Scarlet Flame card fulfils one more reduction symbol; LV2 in your Attack Step, The PartnerDragon Glow effect draws +1', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), plain = ids.find(id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token && BS.CARDS[id].levels.length);
    ${setup} const x = BS.mkInst('BS60-002'); x.cores = 1; P.spirits = [x]; P.nexus = [];
    const cost = st => { G.step = st; return BS.effCost(P, BS.CARDS['BS60-085']); };
    const main = cost(4), atk = cost(5); G.active = O.key; const oppMain = cost(4); G.active = P.key;
    const dr = async (src, st, cores) => { x.cores = cores; G.step = st; P.hand = []; P.deck = Array.from({ length: 5 }, () => BS.mkInst(plain)); await BS.runActions({ p: P, opp: O, src: BS.mkInst(src), ctx: {} }, { actions: [{ do: 'DRAW', n: 1 }] }); return P.hand.length; };
    return { main, atk, oppMain, glow: await dr('BS60-CX01', 5, 2), lv1: await dr('BS60-CX01', 5, 1), other: await dr(plain, 5, 2), mainStep: await dr('BS60-CX01', 4, 2), partial: BS.CARDS['BS60-002'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.main, r.atk - 1, j); assert.equal(r.oppMain, r.atk, j);
  assert.equal(r.glow, 2, j); assert.equal(r.lv1, 1, j); assert.equal(r.other, 1, j); assert.equal(r.mainStep, 1, j);
});

test('K-1767 BS60-038: with four or fewer cards in Hand your Silver Zero Hand cards are unaffected by opposing effects; LV2 gives Silver Zero Spirits yellow/blue Armor', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = id => BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token && BS.CARDS[id].levels.length && !(BS.CARDS[id].effects || []).length;
    const sz = ids.find(id => sp(id) && (BS.CARDS[id].families || []).includes('Silver Zero')), plain = ids.find(id => sp(id) && !(BS.CARDS[id].families || []).includes('Silver Zero'));
    const rm = async (hand, n) => { ${setup} const x = BS.mkInst('BS60-038'); x.cores = 1; O.spirits = [x]; O.hand = hand.map(i => BS.mkInst(i)); O.removed = [];
      await BS.runActions({ p: P, opp: O, src: BS.mkInst(plain), ctx: {} }, { actions: [{ do: 'REMOVE_OPP_HAND', n }] }); return O.removed.map(h => h.id === sz ? 'sz' : 'p').sort().join(); };
    const armor = (cores, col) => { ${setup} const x = BS.mkInst('BS60-038'); x.cores = cores; const s = BS.mkInst(sz); s.cores = 1; O.spirits = [x, s];
      const src = BS.mkInst(ids.find(id => sp(id) && (c => c.length === 1 && c[0] === col)(BS.CARDS[id].colors || [BS.CARDS[id].symbol]))); return BS.fxImmune(O, s, { p: P, src }); };
    return { small: await rm([sz, sz, plain], 3), four: await rm([sz, sz, sz, sz], 1), big: await rm([sz, sz, sz, sz, sz], 1), lv2: [armor(2, 'yellow'), armor(2, 'blue'), armor(2, 'red')], lv1: armor(1, 'yellow'), partial: BS.CARDS['BS60-038'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.small, 'p', j); assert.equal(r.four, '', j); assert.equal(r.big, 'sz', j);
  assert.deepEqual(r.lv2, [true, true, false], j); assert.equal(r.lv1, false, j);
});

test('K-1768 BS60-040: LV2 at the end of your Attack Step the counter can +1; at five counters an extra Draw Step follows (once); LV1 gives Silver Zero Spirits red/white Armor', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), plain = ids.find(id => BS.CARDS[id].type === 'Spirit' && !(BS.CARDS[id].effects || []).length && !BS.CARDS[id].token && BS.CARDS[id].levels.length);
    const turn = async (cnt, cores) => { ${setup} G.turnNo = 3; G.step = 4; const x = BS.mkInst('BS60-040'); x.cores = cores; P.spirits = [x]; P.nexus = []; P.hand = []; P.count = cnt; P.reserve.n = 0;
      O.spirits = []; O.nexus = []; O.life = 5; P.deck = Array.from({ length: 6 }, () => BS.mkInst(plain)); await BS.cpuTurn(P); return [P.count, 6 - P.deck.length, P.extraDraw == null]; };
    return { five: await turn(4, 2), four: await turn(3, 2), lv1: await turn(4, 1), partial: BS.CARDS['BS60-040'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.five, [5, 1, true], j); assert.deepEqual(r.four, [4, 0, true], j); assert.deepEqual(r.lv1, [4, 0, true], j);
});

test('K-1769 BS60-069: two Void cores on summon, +1 per PartnerShark Shack incl. pre-advent but not Soul State; LV2 attack destroys a Cost 5 or less Spirit then a Void core', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), cheap = c => ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token && k.cost === c; });
    const go = async shacks => { ${setup} const b = BS.mkInst(cheap(3)); b.cores = 1; P.spirits = [b]; P.soulState = []; P.reserve.n = 0;
      if (shacks) { const f = BS.mkInst('BS60-CX06'); f.cores = 1; P.spirits.push(f); b.under = [BS.mkInst('BS60-CX06')]; P.soulState = [BS.mkInst('BS60-CX06')]; }
      const x = BS.mkInst('BS60-069'); P.hand = [x]; await BS.summonFree(P, x); await BS.flushBursts();
      return P.spirits.reduce((s, f) => s + f.cores, 0) - (shacks ? 2 : 1); };
    const atk = async c => { ${setup} const x = BS.mkInst('BS60-069'); x.cores = 4; P.spirits = [x]; P.reserve.n = 0; const v = BS.mkInst(cheap(c)); v.cores = 1; O.spirits = [v];
      await BS.fireFx(P, 'ATTACKS', x, {}); await BS.flushBursts(); return [O.spirits.length, x.cores]; };
    return { none: await go(false), three: await go(true), c5: await atk(5), c6: await atk(6), partial: BS.CARDS['BS60-069'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.three - r.none, 2, j);
  assert.deepEqual(r.c5, [0, 5], j); assert.deepEqual(r.c6, [1, 4], j);
});

test('K-1770 BS60-076: unaffected while the opponent has four counters or less; deploy mill draws on Blood Crystal; LV2 at four counters locks ending the Attack Step via Spirit effects only', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token; }),
      mg = ids.find(id => BS.CARDS[id].type === 'Magic'), bc = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && (k.families || []).includes('Blood Crystal'); });
    const end = async (cnt, srcId) => { ${setup} G.step = 5; G.attackEnded = null; const n = BS.mkInst('BS60-076'); n.cores = 1; P.nexus = [n]; P.count = cnt;
      const a = BS.mkInst(sp); a.cores = 1; P.spirits = [a]; G.attacker = a;
      await BS.runActions({ p: O, opp: P, src: BS.mkInst(srcId), ctx: {} }, { actions: [{ do: 'END_ATTACK_NOW' }] }); const ended = G.attackEnded === G.turnNo; G.attacker = null; return ended; };
    const imm = cnt => { ${setup} const n = BS.mkInst('BS60-076'); P.nexus = [n]; O.count = cnt; return BS.fxImmune(P, n, { p: O, src: BS.mkInst(sp) }); };
    const dep = async top => { ${setup} P.deck = [BS.mkInst(top), BS.mkInst(sp), BS.mkInst(sp)]; P.hand = []; const n = BS.mkInst('BS60-076'); P.hand = [n]; await BS.summonFree(P, n); await BS.flushBursts(); return P.hand.length; };
    return { spirit4: await end(4, sp), magic4: await end(4, mg), spirit3: await end(3, sp), imm4: imm(4), imm5: imm(5), bc: await dep(bc), other: await dep(sp), partial: BS.CARDS['BS60-076'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual([r.spirit4, r.magic4, r.spirit3], [false, true, true], j);
  assert.deepEqual([r.imm4, r.imm5], [true, false], j);
  assert.deepEqual([r.bc, r.other], [2, 0], j);
});

test('K-1771 BS60-084: Hand unaffected at five cards or less, End Step counter +1 at five or less, LV2 Azure Wave Spirits at highest level during your Attack Step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token; }),
      aw = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && (k.families || []).includes('Azure Wave') && (k.lv || k.levels || []).length >= 3; });
    const es = async h => { ${setup} const n = BS.mkInst('BS60-084'); P.nexus = [n]; P.count = 0; P.hand = Array.from({ length: h }, () => BS.mkInst(sp)); await BS.fireFx(P, 'END_STEP', null, {}); await BS.flushBursts(); return P.count; };
    const lv = (step, cores) => { ${setup} const n = BS.mkInst('BS60-084'); n.cores = cores; P.nexus = [n]; const a = BS.mkInst(aw); a.cores = 1; P.spirits = [a]; G.step = step; return BS.lvNo(a); };
    return { h5: await es(5), h6: await es(6), atk2: lv(5, 2), main2: lv(4, 2), atk1: lv(5, 1), partial: BS.CARDS['BS60-084'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual([r.h5, r.h6], [1, 0], j);
  assert.ok(r.atk2 > r.main2, j); assert.equal(r.main2, r.atk1, j);
});

test('K-1772 BS60-079: extra Refresh Step after your Attack Step at one counter or more and not fewer than the opponent; LV2 with a PartnerMachine Stark, an opposing originally Cost 6 or less Spirit can not attack', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = c => ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token && (c == null || k.cost === c); });
    const ref = async (mine, theirs) => { ${setup} const n = BS.mkInst('BS60-079'); P.nexus = [n]; P.count = mine; O.count = theirs; const s = BS.mkInst(sp()); s.cores = 1; s.exhausted = true; P.spirits = [s];
      P.trashCores.n = 2; P.reserve.n = 0; await BS.endAttackFx(P); return [s.exhausted, P.reserve.n]; };
    const lock = async (stark, c) => { ${setup} const n = BS.mkInst('BS60-079'); n.cores = 2; P.nexus = [n]; P.soulState = stark ? [BS.mkInst('BS60-CX04')] : []; P.spirits = [];
      const t = BS.mkInst(sp(c)); t.cores = 1; O.spirits = [t]; G.active = O.key; await BS.fireFx(P, 'OPP_START_ATTACK', null, {}); await BS.flushBursts(); return t.noAtkTurn === G.turnNo; };
    return { eq: await ref(2, 2), less: await ref(2, 3), zero: await ref(0, 0), c6: await lock(true, 6), c7: await lock(true, 7), none: await lock(false, 6), partial: BS.CARDS['BS60-079'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.eq, [false, 2], j); assert.deepEqual(r.less, [true, 0], j); assert.deepEqual(r.zero, [true, 0], j);
  assert.deepEqual([r.c6, r.c7, r.none], [true, false, false], j);
});

test('K-1773 BS60-077: deploy counter +1 and a Void core with a PartnerWolf Lampo; LV2 at six counters opposing heavily exhausted Spirits activate no effects and can not refresh', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const dep = async lampo => { ${setup} P.count = 0; P.void = 0; P.soulState = lampo ? [BS.mkInst('BS60-CX03')] : []; P.spirits = []; const n = BS.mkInst('BS60-077'); P.hand = [n]; await BS.summonFree(P, n); await BS.flushBursts(); return [P.count, n.cores]; };
    const lock = (cnt, heavy) => { ${setup} const n = BS.mkInst('BS60-077'); n.cores = 1; P.nexus = [n]; P.count = cnt; const t = BS.mkInst('BS60-069'); t.cores = 1; t.exhausted = true; t.heavy = heavy; O.spirits = [t];
      const fx = BS.fxEntries(t).length; BS.refreshOne(t); return [fx, !!t.heavy, !!t.exhausted]; };
    return { yes: await dep(true), no: await dep(false), l6: lock(6, true), l5: lock(5, true), plain: lock(6, false), partial: BS.CARDS['BS60-077'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.equal(r.yes[0], 1, j); assert.equal(r.yes[1] - r.no[1], 1, j);
  assert.deepEqual(r.l6, [0, true, true], j);
  assert.ok(r.l5[0] > 0, j); assert.deepEqual(r.l5.slice(1), [false, true], j);
  assert.ok(r.plain[0] > 0, j); assert.equal(r.plain[2], false, j);
});

test('K-1774 BS60-090: discard the Hand, then on a Jade Thunder card draw one per card in the opposing Hand and Removed Zone; set as Mirage at six counters, the heavy-exhausted lock', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token && !(k.families || []).includes('Jade Thunder'); }),
      jt = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && (k.families || []).includes('Jade Thunder'); });
    const run = async withJt => { ${setup} const x = BS.mkInst('BS60-090'); P.hand = [BS.mkInst(withJt ? jt : sp), BS.mkInst(sp)]; P.deck = Array.from({ length: 8 }, () => BS.mkInst(sp));
      O.hand = [BS.mkInst(sp), BS.mkInst(sp)]; O.removed = [BS.mkInst(sp)]; await BS.runActions({ p: P, opp: O, src: x, ctx: {} }, { actions: BS.CARDS['BS60-090'].magic.actions }); await BS.flushBursts(); return [P.hand.length, P.trash.length]; };
    const lock = cnt => { ${setup} const m = BS.mkInst('BS60-090'); m.mirage = true; P.mirage = m; P.count = cnt; const t = BS.mkInst('BS60-069'); t.cores = 1; t.exhausted = true; t.heavy = true; O.spirits = [t]; return BS.fxEntries(t).length; };
    return { jt: await run(true), none: await run(false), l6: lock(6), l5: lock(5), partial: BS.CARDS['BS60-090'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.jt, [3, 2], j); assert.deepEqual(r.none, [0, 2], j);
  assert.equal(r.l6, 0, j); assert.ok(r.l5 > 0, j);
});

test('K-1775 BS60-042: attack returns an opposing Spirit to the Hand, or once per turn refreshes a Silver Zero Spirit; Burst counter +1 and an opposing card to the deckbottom', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sz = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token && (k.families || []).includes('Silver Zero'); }),
      sp = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token; });
    ${setup} const x = BS.mkInst('BS60-042'); x.cores = 1; const z = BS.mkInst(sz); z.cores = 1; z.exhausted = true; P.spirits = [x, z]; O.spirits = [];
    await BS.fireFx(P, 'ATTACKS', x, {}); await BS.flushBursts(); const first = z.exhausted; z.exhausted = true;
    await BS.fireFx(P, 'ATTACKS', x, {}); await BS.flushBursts(); const second = z.exhausted;
    const t = BS.mkInst(sp); t.cores = 1; O.spirits = [t]; await BS.fireFx(P, 'ATTACKS', x, {}); await BS.flushBursts(); const bounced = O.hand.includes(t);
    P.count = 0; const u = BS.mkInst(sp); u.cores = 1; O.spirits = [u]; O.deck = [BS.mkInst(sp)];
    await BS.runActions({ p: P, opp: O, src: x, ctx: {} }, { actions: BS.CARDS['BS60-042'].burst.actions.slice(0, 2) });
    return { first, second, bounced, cnt: P.count, bottom: O.deck[O.deck.length - 1] === u, partial: BS.CARDS['BS60-042'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual([r.first, r.second, r.bounced], [false, true, true], j);
  assert.equal(r.cnt, 1, j); assert.equal(r.bottom, true, j);
});

test('K-1776 BS60-034: Burst reveals three, summons the Jade Thunder Spirits free and discards the rest', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), jt = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token && (k.families || []).includes('Jade Thunder'); }),
      mg = ids.find(id => BS.CARDS[id].type === 'Magic');
    ${setup} const x = BS.mkInst('BS60-034'); P.spirits = []; P.trash = []; const a = BS.mkInst(jt); P.deck = [a, BS.mkInst(mg), BS.mkInst(mg), BS.mkInst(mg)];
    await BS.runActions({ p: P, opp: O, src: x, ctx: {} }, { actions: [BS.CARDS['BS60-034'].burst.actions[0]] }); await BS.flushBursts();
    return { sum: P.spirits.includes(a), trash: P.trash.length, deck: P.deck.length, partial: BS.CARDS['BS60-034'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual([r.sum, r.trash, r.deck], [true, 2, 1], j);
});

test('K-1777 BS60-046: Burst returns two opposing Spirits to the deckbottom, counter +3 with a PartnerMachine Stark, then summons itself (or sets a Burst from the Hand); LV2 refreshes once per turn on attack', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token; });
    ${setup} const x = BS.mkInst('BS60-046'); P.burst = x; P.spirits = []; P.count = 0; P.soulState = [BS.mkInst('BS60-CX04')];
    const a = BS.mkInst(sp), b = BS.mkInst(sp); a.cores = b.cores = 1; O.spirits = [a, b]; O.deck = [BS.mkInst(sp)];
    await BS.maybeBurst(P, 'OPP_SUMMON_FX', { summoned: a }); await BS.flushBursts();
    const burst = [O.spirits.length, O.deck.slice(-2).includes(a) && O.deck.slice(-2).includes(b), P.count, P.spirits.includes(x)];
    const h = BS.mkInst('BS60-034'); P.hand = [h]; P.burst = null; await BS.runActions({ p: P, opp: O, src: x, ctx: {} }, { actions: [{ do: 'SET_BURST_HAND' }] }); const set = P.burst === h && !P.hand.includes(h);
    x.cores = 3; x.exhausted = true; O.spirits = []; await BS.fireFx(P, 'ATTACKS', x, {}); await BS.flushBursts(); const r1 = x.exhausted; x.exhausted = true; await BS.fireFx(P, 'ATTACKS', x, {}); await BS.flushBursts();
    return { burst, set, r1, r2: x.exhausted, partial: BS.CARDS['BS60-046'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual(r.burst, [0, true, 3, true], j);
  assert.equal(r.set, true, j);
  assert.deepEqual([r.r1, r.r2], [false, true], j);
});

test('K-1778 BS60-021: an opposing Spirit summoned by an effect costs the opponent cores equal to its cost; Burst destroys three Spirits with three cores or less', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const ids = Object.keys(BS.CARDS), sp = c => ids.find(id => { const k = BS.CARDS[id]; return k.type === 'Spirit' && !(k.effects || []).length && !k.token && k.cost === c; });
    const go = async viaFx => { ${setup} const e = BS.mkInst('BS60-021'); e.cores = 1; P.spirits = [e]; const big = BS.mkInst(sp(6)); big.cores = 6; const x = BS.mkInst(sp(3)); x.cores = 1; x.viaFx = viaFx; O.spirits = [big, x]; O.trashCores.n = 0;
      await BS.fireFx(O, 'SUMMONED', x, {}); await BS.flushBursts(); return O.trashCores.n; };
    const burst = async () => { ${setup} const e = BS.mkInst('BS60-021'); O.spirits = [1, 2, 3, 4].map(n => { const s = BS.mkInst(sp(3)); s.cores = n; return s; });
      await BS.runActions({ p: P, opp: O, src: e, ctx: {} }, { actions: BS.CARDS['BS60-021'].burst.actions.slice(0, 3) }); return O.spirits.map(s => s.cores); };
    return { fx: await go(true), hand: await go(false), burst: await burst(), partial: BS.CARDS['BS60-021'].partial };
  })()`);
  const j = JSON.stringify(r);
  assert.equal(r.partial, false, j);
  assert.deepEqual([r.fx, r.hand], [3, 0], j);
  assert.deepEqual(r.burst, [4], j);
});

test('K-1779 the Void is unlimited: VOID_TO_LIFE, Rebirth Count +1, VOID_TO_NEXUS_LV and VOID_SPLIT_SELF_GW work at void 0', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    ${setup} P.life = 3; const s = BS.mkInst(Object.keys(BS.CARDS).find(id => BS.CARDS[id].type === 'Spirit')); s.cores = 1; P.spirits = [s]; P.void = 0;
    const c = { p: P, opp: O, src: s, ctx: {} }, can = BS.FX_ACTIONS.VOID_TO_LIFE.can(c, { n: 1 }); await BS.FX_ACTIONS.VOID_TO_LIFE.run(c, { n: 1 });
    const n0 = P.count; await BS.rebirthAfter(P, s);
    const nx = BS.mkInst(Object.keys(BS.CARDS).find(id => { const k = BS.CARDS[id]; return k.type === 'Nexus' && k.levels && k.levels[1] && k.levels[1].cores === 1; })); nx.cores = 0; P.nexus = [nx];
    await BS.FX_ACTIONS.VOID_TO_NEXUS_LV.run(c, { lv: 2 }); const s0 = s.cores; P.nexus = [];
    await BS.FX_ACTIONS.VOID_SPLIT_SELF_GW.run(c, { n: 2, color: 'red' });
    return { can, life: P.life, count: P.count - n0, nx: nx.cores, split: s.cores - s0, void: P.void };
  })()`);
  const j = JSON.stringify(r);
  assert.deepEqual([r.can, r.life, r.count, r.nx, r.split, r.void], [true, 4, 1, 1, 2, 0], j);
});
