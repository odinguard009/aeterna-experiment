// Audit of the engine against the official Eternal manual 17.1 (2026-12-27): the points no older test covered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';

const IMG = `const img = def({ type: 'Brave', families: ['Imagine'], levels: [{ cores: 0, bp: 3000 }], brave: { bp: 3000, costGe: 1 }, effects: [{ trigger: 'ATTACKS', braved: true, braveSide: 'R', actions: [{ do: 'DRAW', n: 1 }] }] });`;
test('M171-01 an Imagine Brave changes sides in the Main Step, alone or between its two hosts (About Braves Q6); not when a side does not fit, not in the Attack Step', async () => {
  const r = await run(`G.cpuRev = 9; ${IMG} const a = put(P, plain), b = put(P, plain), im = mkInst(img); P.hand = [im]; combineBrave(P, im, a, 'L'); const out = [a.braveSide];
    out.push(await applyIntent('player', { type: 'bflip', uid: a.uid }), a.braveSide); combineBrave(P, im, b); out.push(b.braveSide, await applyIntent('player', { type: 'bflip', uid: b.uid }), a.braveSide, b.braveSide, P.spirits.length);
    CARDS[img].brave.costGeR = 9; out.push(await applyIntent('player', { type: 'bflip', uid: a.uid }), a.braveSide); delete CARDS[img].brave.costGeR; G.step = STEPS.indexOf('ATTACK'); out.push(!!await applyIntent('player', { type: 'bflip', uid: a.uid }), a.braveSide); return out;`, d => undefined);
  assert.deepEqual(r, ['L', true, 'R', 'L', true, 'L', 'R', 2, false, 'L', false, 'L']);
});
for (const [rev, n] of [[9, 2], [8, 1]]) test(`M171-02 the attacker leaves by its own effect: the Flash Timing still goes on until both players pass (rules revision ${rev})`, async () => {
  let asked = 0;
  const r = await run(`G.cpuRev = ${rev}; const m = def({ type: 'Magic', levels: [], cost: 0, magic: { timing: ['FLASH'], effect: 'ACTIONS', value: 0, actions: [{ do: 'DRAW', n: 1 }] } });
    const a = put(P, plain); P.hand = cards(2, m); G.step = STEPS.indexOf('ATTACK'); G.attacker = a; P.spirits = []; O.cpu = false; O.hand = cards(1, m); await flashTiming('player', a, null); return [P.hand.length, O.hand.length];`,
  d => { if (/Flash Timing/.test(d.title || '')) { asked++; } return undefined; });
  assert.ok(n === 2 ? asked >= 2 : asked <= 1, `asked ${asked} ${JSON.stringify(r)}`);
});
test('M171-03 a Flash effect without a named step works in your own Main Step (official manual, Main Step actions); one with a named step does not', async () => {
  const r = await run(`const at = (id, n) => { const x = mkInst(id); x.cores = n; if (CARDS[id].type === 'Nexus') P.nexus.push(x); else P.spirits.push(x); return activatable(P, x, 'MAIN').length; };
    P.count = 10; put(O, plain, 3); put(O, def({ symbols: 2 })); const h = mkInst(Object.keys(CARDS).find(k => /Destroy Mode/.test(CARDS[k].name) && CARDS[k].type === 'Spirit')); P.hand.push(h);
    const mir = mkInst('BS61-009'); mir.mirage = true; P.mirage = mir;
    return [at('BS72-CX02', 9), at('CB13-017', 9), activatable(P, mir, 'MAIN').length, at('BS47-XX02', 9)];`);
  assert.deepEqual(r, [1, 1, 1, 0]);
});
test('M171-04 the set Mirage is used in the Main Step through the seat move, and the online frame names it; not in the opposing turn', async () => {
  const r = await run(`const mir = mkInst('BS61-009'); mir.mirage = true; P.mirage = mir; put(O, plain); put(P, plain); const za = () => (boardSnapshot('player').p.player.za || []).map(x => x.z + ':' + x.t);
    const out = [za(), boardSnapshot('opponent').p.player.za == null]; G.active = 'opponent'; out.push(za(), !!await applyIntent('player', { type: 'act', uid: mir.uid, idx: 0 })); G.active = 'player';
    const idx = boardSnapshot('player').p.player.za[0].idx; out.push(await applyIntent('player', { type: 'act', uid: mir.uid, idx }), P.mirage == null, on(O), on(P)); return out;`, d => undefined);
  assert.deepEqual(r, [['burst:act'], true, [], false, true, true, 0, 0]);
});
test('M171-05 every Grandwalker or Grandstone Nexus that leaves the Field sends its cores to the Void, also while it is treated as a Spirit; another Nexus to the Reserve', async () => {
  const r = await run(`const fam = f => Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && !CARDS[k].contract && (f ? (CARDS[k].families || []).includes(f) : !(CARDS[k].families || []).some(x => /^Grand/.test(x))) && !(CARDS[k].effects || []).length) || Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && !CARDS[k].contract && (CARDS[k].families || []).includes(f));
    const out = []; for (const f of ['Grandwalker', 'Grandstone', '']) { const n = mkInst(fam(f)), r0 = P.reserve.n; n.cores = 4; P.nexus = [n]; bounceCard(P, n, 'hand'); out.push(P.reserve.n - r0); }
    const g = mkInst(fam('Grandwalker')), r1 = P.reserve.n; g.cores = 4; g.asSpirit = true; g.gpBp = 3000; g.gp = G.turnNo; P.nexus = []; P.spirits = [g]; bounceCard(P, g, 'hand'); out.push(P.reserve.n - r1, P.spirits.length); return out;`);
  assert.deepEqual(r, [0, 0, 4, 0, 0]);
});
// Soul Core Q&A 2-3 of the manual: an effect counts the Soul Core like any core, the owner names the core, the Void never takes it.
const OC = `const o = (n, soul = true) => { const s = put(O, plain, n); s.soul = soul; return s; }, src = put(P, plain), go = a => runActions({ p: P, opp: O, src, ctx: {} }, { actions: [a] });`;
test('M171-06 an effect that sends cores to the Reserve or the Trash also takes the Soul Core: alone, or after the last normal core', async () => {
  const r = await run(`${OC} const out = [], left = () => { const v = [O.spirits.length, O.reserve.soul, O.trashCores.soul]; O.spirits = []; O.reserve.soul = O.trashCores.soul = false; return v; };
    o(0); await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 1 }); out.push(left()); o(1); await go({ do: 'OPP_CORES_TO_TRASH', total: 2 }); out.push(left());
    o(2); await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 2 }); out.push(left()); o(1); await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 1, costLe: 9 }); out.push(left());
    o(0); await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 1, noSoul: true }); out.push(left()); o(1); await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 2, costLe: 9, noSoul: true }); out.push(left());
    o(1); await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 2, toVoid: true }); out.push(left()); o(0); await go({ do: 'OPP_CORES_TO_TRASH', total: 1, toVoid: true }); out.push(left()); return out;`);
  assert.deepEqual(r, [[0, true, false], [0, false, true], [1, false, false], [1, false, false], [1, false, false], [1, false, false], [1, false, false], [1, false, false]]);
});
test('M171-07 the owner of the Spirit chooses whether the Soul Core or a normal core goes; without a Soul Core nothing is asked', async () => {
  let asked = 0;
  const r = await run(`${OC} O.cpu = false; const s = o(2), t = o(2, false); t.exhausted = true; await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 1, exhaustedOnly: true }); const a = [t.cores]; t.exhausted = false; s.exhausted = true;
    await go({ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 1, exhaustedOnly: true }); return a.concat(s.cores, s.soul, O.reserve.soul);`,
  d => { if (/You choose which/.test(d.html || '')) { asked++; return 's'; } return undefined; });
  assert.deepEqual([r, asked], [[1, 2, false, true], 1]);
});
const ADV = `const adv = def({ families: ['Sample'], desc: 'contract advent', contractAdvent: { family: 'Sample', counterGe: 0, costGe: 0 } }), h = mkInst(adv); P.hand = [h]; P.reserve.soul = false;`;
test('M171-08 an Advent takes the Soul Core out of the Life of a Sealed player: Life -1, the Seal ends, the "after your Life is reduced" Burst answers; never the last Life core', async () => {
  const r = await run(`${ADV} const b = def({ type: 'Magic', levels: [], burst: { when: 'LIFE_DECREASE', actions: [{ do: 'DRAW', n: 1 }] } }); const s = put(P, plain, 2); P.lifeSoul = true; P.life = 1; const no = contractAdventTargets(P, h, 'main').length;
    P.life = 4; P.burst = mkInst(b); const T = contractAdventTargets(P, h, 'main'); await doContractAdvent(P, h, T[0], 'main'); await flushBursts(); return [no, T.length, P.life, P.lifeSoul, P.trashCores.soul, P.burst == null, P.hand.length, P.spirits[0].id === adv];`, d => undefined);
  assert.deepEqual(r, [0, 1, 3, false, true, true, 1, true]);
});
test('M171-09 the Soul Core for an Advent may leave another own Spirit, which is depleted (official Q&A BS61-010); the CPU does not do that', async () => {
  const code = cpu => `P.cpu = ${cpu}; ${ADV} const s = put(P, plain, 2), z = put(P, def({ families: [] }), 0); z.soul = true; const T = contractAdventTargets(P, h, 'main').filter(x => x === s); if (T.length) await doContractAdvent(P, h, s, 'main'); return [T.length, P.spirits.length, P.trashCores.soul];`;
  assert.deepEqual(await run(code(false), d => undefined), [1, 1, true]); assert.deepEqual(await run(code(true)), [0, 2, false]);
});
