// BRAVE-IMAGINE slice 1 (rules revision G.cpuRev 4): an Imagine Brave combines with a Left and a Right Spirit as one shared instance,
// never exhausts, can't attack or block in Spirit form, and stays on the other side when one host leaves or separates.
// Rule note: docs/mechanics/imagine-brave.md. Old records (cpuRev 3 or less) keep the plain Brave behaviour.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

let g;
const FIX = [
  { id: 'K-IS1', name: 'Left Lizard', type: 'Spirit', color: 'red', cost: 3, symbols: 1, levels: [{ cores: 1, bp: 2000 }] },
  { id: 'K-IS2', name: 'Right Lizard', type: 'Spirit', color: 'red', cost: 3, symbols: 1, levels: [{ cores: 1, bp: 1000 }] },
  { id: 'K-IMG2', name: 'Side Imagine', type: 'Brave', color: 'red', cost: 3, symbols: 1, families: ['Imagine'], levels: [{ cores: 0, bp: 3000 }], brave: { bp: 3000, costGe: 3 },
    effects: [{ trigger: 'ATTACKS', braved: true, braveSide: 'R', actions: [{ do: 'DRAW', n: 1 }] }] },
  { id: 'K-IMG', name: 'Dream Imagine', type: 'Brave', color: 'red', cost: 3, symbols: 1, families: ['Imagine'], levels: [{ cores: 0, bp: 3000 }], brave: { bp: 3000, costGe: 3 } },
];
before(async () => {
  g = await openGame('');
  const r = await g.page.evaluate(fix => BS.importCards(JSON.stringify(fix)), FIX);
  assert.equal(r.ok, FIX.length, JSON.stringify(r));
});
after(async () => { await g.page.close(); await closeBrowser(); });
const PRE = `BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent;
  P.cpu = true; O.cpu = true; G.evQ = []; G.burstQ = []; for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.trash = []; q.hand = []; q.reserve.n = 10; }
  const sp = (id, q = P, n = 1) => { const i = BS.mkInst(id); i.cores = n; q.spirits.push(i); return i; };`;
const ev = body => g.page.evaluate(`(async () => { ${PRE}\n${body} })()`);

test('I1 an Imagine Brave combines with a second Spirit as the same card; each host gets its BP+ and a side', async () => {
  const r = await ev(`G.cpuRev = 4; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('K-IMG', P, 0);
    BS.combineBrave(P, b, a); const free = BS.imagineFree(P, a), T = BS.braveTargets(P, b).map(x => x.uid);
    BS.combineBrave(P, b, c);
    return { free, T: T.includes(c.uid) && !T.includes(a.uid), same: a.brave === b && c.brave === b, sides: a.braveSide + c.braveSide, bp: [BS.bpOf(a), BS.bpOf(c)], inField: P.spirits.includes(b), freeAfter: BS.imagineFree(P, a), hosts: BS.braveHosts(P, b).length };`);
  assert.deepEqual(r, { free: true, T: true, same: true, sides: 'LR', bp: [5000, 4000], inField: false, freeAfter: false, hosts: 2 });
});
test('I1n a plain Brave (or an old record) never offers a free side', async () => {
  const r = await ev(`G.cpuRev = 3; const a = sp('K-IS1'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a); const old = BS.imagineFree(P, a); G.cpuRev = 4; return { old };`);
  assert.deepEqual(r, { old: false });
});
test('I2 an Imagine Brave never exhausts and cannot attack or block in Spirit form; an old record keeps the plain rules', async () => {
  const r = await ev(`const out = []; for (const rev of [4, 3]) { G.cpuRev = rev; P.spirits = []; const b = sp('K-IMG', P, 0); b.exhausted = true; const ex = b.exhausted; b.exhausted = false;
      out.push([rev, ex, BS.cantAttack ? null : null, BS.canBlockState(P, b), BS.lvIndex(b)]); } G.cpuRev = 4; return out;`);
  assert.deepEqual(r, [[4, false, null, false, 0], [3, true, null, true, 0]]);
  const a = await ev(`G.cpuRev = 4; G.active = 'player'; const b = sp('K-IMG', P, 0); const x = BS.cpuAttackChoice(P); return x ? x.uid === b.uid : false;`);
  assert.equal(a, false, 'the CPU never picks a Spirit-form Imagine Brave to attack');
});
test('I3 one host leaves or separates: the Imagine Brave stays on the other host, takes no cores and does not follow', async () => {
  const r = await ev(`G.cpuRev = 4; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a); BS.combineBrave(P, b, c);
    const res0 = P.reserve.n; BS.removeSpirit(P, a, 'destroyed', true);
    const afterLeave = { onC: c.brave === b, inTrash: P.trash.includes(b), inField: P.spirits.includes(b), cores: P.reserve.n - res0 };
    const d = sp('K-IS1'); BS.combineBrave(P, b, d); const can = BS.canSeparate(P, d); BS.separateBrave(P, d);
    return { afterLeave, can, sep: [d.brave, c.brave === b, P.spirits.includes(b)] };`);
  assert.deepEqual(r, { afterLeave: { onC: true, inTrash: false, inField: false, cores: 1 }, can: true, sep: [null, true, false] });
});
test('I3n the last host leaving still follows the plain Brave leave rules', async () => {
  const r = await ev(`G.cpuRev = 4; const a = sp('K-IS1'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a); BS.removeSpirit(P, a, 'destroyed', true);
    return { stays: P.spirits.includes(b), cores: b.cores };`);
  assert.deepEqual(r, { stays: true, cores: 0 });
});
test('I4 the CPU fills the free side of its Imagine Brave in the Main Step', async () => {
  const r = await ev(`G.cpuRev = 4; G.active = 'player'; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a);
    await BS.cpuBrave(P); return { both: a.brave === b && c.brave === b };`);
  assert.deepEqual(r, { both: true });
});
test('I5 a side effect (braveSide R) is on the Right host only; the CPU and effects take the side with more side effects', async () => {
  const r = await ev(`G.cpuRev = 5; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('K-IMG2', P, 0); BS.combineBrave(P, b, a); BS.combineBrave(P, b, c);
    const n = x => BS.fxEntries(x).filter(({ e }) => e.braveSide).length; return { sides: a.braveSide + c.braveSide, a: n(a), c: n(c), auto: [BS.braveAutoSide(b), BS.braveAutoSide(BS.mkInst('K-IMG'))] };`);
  assert.deepEqual(r, { sides: 'RL', a: 1, c: 0, auto: ['R', 'L'] });
});
test('I5n a braveSide that is not L or R, or on an effect that is not braved, is refused by the importer', async () => {
  const r = await g.page.evaluate(() => [{ braved: true, braveSide: 'X' }, { braveSide: 'L' }].map((x, i) => BS.importCards(JSON.stringify([{ id: 'K-BAD' + i, name: 'Bad ' + i, type: 'Brave', color: 'red', cost: 3, symbols: 1, families: ['Imagine'], levels: [{ cores: 0, bp: 3000 }], brave: { bp: 3000, costGe: 3 },
    effects: [Object.assign({ trigger: 'ATTACKS', actions: [{ do: 'DRAW', n: 1 }] }, x)] }])).ok));
  assert.deepEqual(r, [0, 0]);
});
test('I6 a human picks the side of the first host (cpuRev 5); the second host is not asked; an old record (cpuRev 4) is never asked', async () => {
  const r = await ev(`const out = []; for (const rev of [5, 4]) { G.cpuRev = rev; P.cpu = false; P.spirits = []; const asked = [];
      BS.bindHost({ name: 'i6', view() {}, log() {}, async decide(seat, d) { asked.push(d.buttons.map(x => x.label).join('/')); return 'R'; } });
      const b = sp('K-IMG2', P, 0), a = sp('K-IS1'), c = sp('K-IS2'); const s1 = await BS.askBraveSide(P, b); BS.combineBrave(P, b, a, s1); const s2 = await BS.askBraveSide(P, b); BS.combineBrave(P, b, c, s2);
      out.push([rev, asked, a.braveSide + c.braveSide]); }
    BS.bindHost({ name: 'node-board', view() {}, log() {}, async decide(seat, d) { return BS.cpuAnswer(seat, JSON.parse(JSON.stringify(d))); } }); P.cpu = true; return out;`);
  assert.deepEqual(r, [[5, ['Left/Right (1 side effect)'], 'RL'], [4, [], 'LR']]);
});
test('I7 a real card (BS36-057): the Right host attacking draws, the Left host attacking puts a Void core on a Spirit; not the other way round', async () => {
  const r = await ev(`G.cpuRev = 5; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('BS36-057', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c);
    P.deck = [BS.mkInst('K-IS1'), BS.mkInst('K-IS1')]; const out = [];
    for (const x of [a, c]) { const h0 = P.hand.length, c0 = P.spirits.reduce((n, s) => n + s.cores, 0);
      await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: x, ctx: { attacker: x } }]); out.push([x.braveSide, P.hand.length - h0, P.spirits.reduce((n, s) => n + s.cores, 0) - c0]); }
    return out;`);
  assert.deepEqual(r, [['R', 1, 0], ['L', 0, 1]]);
});
// Imagine sweep 2026-11-15: real cards with one effect per side; each side fires only on its own host.
test('I8 BS36-059: only the Right host\'s unblocked attack sends one more opposing Life to the Reserve; the Left host attacking destroys a 5000 BP or less Spirit', async () => {
  const r = await ev(`G.cpuRev = 5; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('BS36-059', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c);
    O.life = 5; const out = [];
    for (const x of [a, c]) { const l0 = O.life; await BS.fireFx(P, 'ALLY_LIFE_HIT', null, { attacker: x }); out.push([x.braveSide, l0 - O.life]); }
    const t = sp('K-IS1', O, 1); const n0 = O.spirits.length;
    await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: a, ctx: { attacker: a } }]); out.push(['R-atk', n0 - O.spirits.length]);
    await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: c, ctx: { attacker: c } }]); out.push(['L-atk', n0 - O.spirits.length]);
    return out;`);
  assert.deepEqual(r, [['R', 1], ['L', 0], ['R-atk', 0], ['L-atk', 1]]);
});
test('I9 BS36-065: the Right host attacking discards three opposing decktop cards; the Left host attacking returns an opposing Cost 4 or less Spirit to the decktop', async () => {
  const r = await ev(`G.cpuRev = 5; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('BS36-065', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c);
    O.deck = [1, 2, 3, 4, 5].map(() => BS.mkInst('K-IS2')); const t = sp('K-IS1', O, 1); const out = [];
    for (const x of [a, c]) { const d0 = O.deck.length, t0 = O.trash.length, s0 = O.spirits.length;
      await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: x, ctx: { attacker: x } }]);
      out.push([x.braveSide, O.trash.length - t0, s0 - O.spirits.length, O.deck.length - d0]); }
    return { out, top: O.deck[0] === t || O.deck[0].uid === t.uid };`);
  assert.deepEqual(r, { out: [['R', 3, 0, -3], ['L', 0, 1, 1]], top: true });
});
test('I10 SD34-X01: the Right host destroys an opposing exhausted Spirit and gains a core; the Left host exhausts an opposing Spirit and draws', async () => {
  const r = await ev(`G.cpuRev = 5; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('SD34-X01', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c);
    P.deck = [BS.mkInst('K-IS1'), BS.mkInst('K-IS1')]; const e = sp('K-IS1', O, 1); e.exhausted = true; const f = sp('K-IS2', O, 1); const out = [];
    for (const x of [a, c]) { const s0 = O.spirits.length, h0 = P.hand.length, k0 = x.cores, ex0 = O.spirits.filter(s => s.exhausted).length;
      await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: x, ctx: { attacker: x } }]);
      out.push([x.braveSide, s0 - O.spirits.length, x.cores - k0, P.hand.length - h0, O.spirits.filter(s => s.exhausted).length - ex0]); }
    return out;`);
  assert.deepEqual(r, [['R', 1, 1, 0, -1], ['L', 0, 0, 1, 1]]);
});
test('I11 BS36-063: the Right host destroys an opposing Nexus only after it destroyed a 6000 BP or less Spirit; the Left host destroys no Nexus', async () => {
  const r = await ev(`G.cpuRev = 5; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('BS36-063', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c);
    const out = [], run = async (x, withSpirit) => { O.spirits = []; O.nexus = [BS.mkInst('BS01-108')]; if (withSpirit) sp('K-IS1', O, 1);
      await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: x, ctx: { attacker: x } }]); out.push([x.braveSide, withSpirit, O.spirits.length, O.nexus.length]); };
    await run(a, true); await run(a, false); await run(c, false);
    return out;`);
  assert.deepEqual(r, [['R', true, 0, 0], ['R', false, 0, 1], ['L', false, 0, 1]]);
});
test('I12 BS45-079 (either side, When Attacks): destroys an opposing Spirit with two symbols or more, whatever its BP; a one-symbol Spirit stays', async () => {
  const r = await ev(`G.cpuRev = 5; const V = (s, hi) => Object.values(BS.CARDS).find(k => k.type === 'Spirit' && !(k.effects || []).length && k.levels && k.levels[0].cores === 1 && k.symbols === s && (hi ? k.levels[0].bp >= 9000 : k.levels[0].bp <= 3000)).id;
    const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('BS45-079', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c); const out = [];
    for (const x of [a, c]) { O.spirits = []; const two = sp(V(2, true), O), one = sp(V(1, false), O), big = BS.bpOf(two) > BS.bpOf(x);
      await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: x, ctx: { attacker: x } }]); out.push([x.braveSide, big, O.spirits.includes(two), O.spirits.includes(one)]); }
    return out;`);
  assert.deepEqual(r, [['R', true, false, true], ['L', true, false, true]]);
});
test('I13 BS39-055: summoned in Spirit form it returns an opposing Nexus to the deckbottom; either host attacking returns a non-braved opposing Spirit, never a braved one', async () => {
  const r = await ev(`G.cpuRev = 5; const nx = Object.values(BS.CARDS).find(k => k.type === 'Nexus' && !(k.effects || []).length).id, br = Object.values(BS.CARDS).find(k => k.type === 'Brave' && !(k.families || []).includes('Imagine') && k.brave && k.brave.costGe == null && k.brave.costLe == null).id;
    const b0 = sp('BS39-055', P, 1); const n = BS.mkInst(nx); O.nexus.push(n); O.deck = [BS.mkInst('K-IS1')];
    await BS.fireFxMulti([{ owner: P, trigger: 'SUMMONED', src: b0, ctx: {} }]); const out = [O.nexus.includes(n), O.deck[O.deck.length - 1] === n];
    P.spirits = []; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('BS39-055', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c);
    for (const x of [a, c]) { O.spirits = []; O.hand = []; const host = sp('K-IS1', O), ob = sp(br, O, 0); BS.combineBrave(O, ob, host); const plain = sp('K-IS2', O);
      await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: x, ctx: { attacker: x } }]); out.push([x.braveSide, O.spirits.includes(host), O.spirits.includes(plain)]); }
    O.spirits = []; const lone = sp('K-IS1', O), lb = sp(br, O, 0); BS.combineBrave(O, lb, lone);      // only a braved target: nothing returns
    await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: a, ctx: { attacker: a } }]); out.push(O.spirits.includes(lone));
    return out;`);
  assert.deepEqual(r, [false, true, ['R', true, false], ['L', true, false], true]);
});
test('I13w BOUNCE_OPP kind nexus is worded "Nexus" (was "Spirit")', async () => {
  const t = await g.page.evaluate(() => BS.FX_ACTIONS.BOUNCE_OPP.txt({ do: 'BOUNCE_OPP', to: 'deckBottom', kind: 'nexus' }));
  assert.match(t, /opposing Nexus/);
});
test('I14 BSC25-X04: Right host destroys a Spirit with BP at or below its own, not a bigger one; Left host discards the opposing Burst and all your Spirits get +5000, no Burst = no BP', async () => {
  const r = await ev(`G.cpuRev = 5; const V = (lo, hi) => Object.values(BS.CARDS).find(k => k.type === 'Spirit' && !(k.effects || []).length && k.levels && k.levels[0].cores === 1 && k.levels[0].bp >= lo && k.levels[0].bp <= hi).id;
    const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('BSC25-X04', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c); const other = sp('K-IS1'), out = [];
    const small = sp(V(1000, 3000), O), big = sp(V(12000, 20000), O); const lim = BS.bpOf(a);
    await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: a, ctx: { attacker: a } }]); out.push(BS.bpOf(big) > lim, O.spirits.includes(small), O.spirits.includes(big));
    const bu = Object.values(BS.CARDS).find(k => k.burst).id; O.burst = BS.mkInst(bu); const o0 = BS.bpOf(other);
    await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: c, ctx: { attacker: c } }]); out.push(O.burst == null, BS.bpOf(other) - o0);
    O.burst = null; const o1 = BS.bpOf(other); await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: c, ctx: { attacker: c } }]); out.push(BS.bpOf(other) - o1);
    return out;`);
  assert.deepEqual(r, [true, false, true, true, 5000, 0]);
});

test('I15 BSC25-033: Right host destroys a 10000 BP Spirit only with 4+ cores on it (selfCoresGe); Left host puts 2 Void cores on a "Terra Dragon" Spirit, never on another family', async () => {
  const r = await ev(`G.cpuRev = 5; const S = f => Object.values(BS.CARDS).find(k => k.type === 'Spirit' && !(k.effects || []).length && k.levels && k.levels[0].cores === 1 && f(k)).id;
    const td = S(k => (k.families || []).includes('Terra Dragon')), plain = S(k => !(k.families || []).includes('Terra Dragon')), mid = S(k => k.levels[0].bp > 3000 && k.levels[0].bp <= 10000);
    const a = sp('K-IS1', P, 3), c = sp('K-IS2'), b = sp('BSC25-033', P, 0); BS.combineBrave(P, b, a, 'R'); BS.combineBrave(P, b, c); const out = [];
    const v1 = sp(mid, O); await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: a, ctx: { attacker: a } }]); out.push(O.spirits.includes(v1));
    a.cores = 4; await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: a, ctx: { attacker: a } }]); out.push(O.spirits.includes(v1));
    const t = sp(td), q = sp(plain), t0 = t.cores, q0 = q.cores; P.voidCores = 0; G.voidCores = 99;
    await BS.fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: c, ctx: { attacker: c } }]); out.push(t.cores - t0, q.cores - q0);
    return out;`);
  assert.deepEqual(r, [true, false, 2, 0]);
});
