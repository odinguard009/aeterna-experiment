// Mistakes found by the audit of v0.284.0 (official Japanese text against the data of every complete card).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, decide) => assert.deepEqual(await run(code, decide), want);
const CARDS4 = [['BSC33-009', 'ATTACKS'], ['CB05-025', 'SUMMONED'], ['SD33-X01', 'ATTACKS']];

test('AU-01 "an opposing Spirit" on a card that also names Ultimates: an Ultimate stays, a Spirit goes', async () => {
  for (const [id, trg] of CARDS4) for (const type of ['Ultimate', 'Spirit'])
    await is(`const u = put(O, def({ type: '${type}', cost: 1, bp: 1000 }), 1); u.exhausted = true; const me = at(P, '${id}', CARDS['${id}'].levels.length); G.step = STEPS.indexOf('ATTACK'); G.attacker = me; await fireFx(P, '${trg}', me, { attacker: me }); return ['${id}', on(O)];`, [id, type === 'Ultimate' ? 1 : 0]);
});
test('AU-02 BS64-049 stops a Spirit from attacking and blocking, not an Ultimate', async () => {
  for (const type of ['Ultimate', 'Spirit'])
    await is(`const u = put(O, def({ type: '${type}', cost: 1, bp: 1000 }), 1), me = at(P, 'BS64-049', 1); await fireFx(P, 'SUMMONED', me, {}); return canBlockNow(u);`.replace('canBlockNow(u)', '!!u.noAB'), type === 'Spirit');
});
test('AU-03 the last Six Heaven Rush of God-Sechs fixes the symbols of every attacking Spirit of yours, on Lv3 and with six colours only', async () => {
  for (const [lv, cols, want] of [[3, 6, 6], [2, 6, 1], [3, 5, 1]])
    await is(`const g = at(P, 'BS35-XX02', ${lv}); ['red', 'purple', 'green', 'white', 'yellow', 'blue'].slice(0, ${cols}).forEach(c => plainNexus(c)); const s = put(P, def({ color: 'red' })), idle = put(P, def({ color: 'red' })); G.active = 'player'; G.step = STEPS.indexOf('ATTACK'); G.attacker = s; return [attackSymbols(s), attackSymbols(idle)];`.replace(/plainNexus\(c\)/, `put(P, def({ type: 'Nexus', color: c }))`), [want, 1]);
});
test('AU-04 a name and a family in one sentence are both asked for: BSC46-RV004 hears a Stage Style "Rose Berry" of Cost 7 only', async () => {
  for (const [name, fam, want] of [['Rose Berry', 'Stage Style', 3], ['Rose Berry', 'Diva', 0], ['Another', 'Stage Style', 0]])
    await is(`const me = at(P, 'BSC46-RV004', 1), n = put(P, def({ name: '${name}', cost: 7, families: ['${fam}'] }), 1); G.active = 'player'; const sum = () => P.spirits.reduce((t, s) => t + s.cores, 0), b = sum(); await fireFx(P, 'SUMMONED', n); return sum() - b;`, want);
});
test('AU-05 BS73-AX02 ends the battle for every Yellow-only Contract Grandwalker Nexus, not for another Nexus', async () => {
  for (const [id, want] of [['BS70-CX03', true], ['BS73-CX02', true], ['BS68-CX03', true], ['BSC49-CP02', false], ['BS74-AX03', false]])
    await is(`P.nexus.push(mkInst('${id}', 0)); G.active = 'opponent'; G.step = STEPS.indexOf('ATTACK'); return fxIf(P, O, CARDS['BS73-AX02'].magic.actions[1].if, {});`, want);
});
test('AU-06 BS75-073 Burst: the returned card\'s Lv1 BP is the limit; without a card nothing is destroyed; the Flash needs a named card in the Hand', async () => {
  for (const [name, bp, want] of [['Crimson One', 3000, [0, 1]], ['Crimson One', 9000, [1, 1]], ['Other', 1000, [1, 0]]])
    await is(`P.trash = [mkInst(def({ name: '${name}', bp: 5000 }))]; put(O, def({ bp: ${bp} })); await runActions({ p: P, opp: O, src: mkInst('BS75-073'), ctx: {} }, { actions: CARDS['BS75-073'].burst.actions }); return [on(O), P.hand.length];`, want);
  for (const [name, want] of [['Wurm Two', true], ['Other', false]])
    await is(`const s = put(O, def({})); G.active = 'opponent'; G.step = STEPS.indexOf('ATTACK'); G.attacker = s; P.hand = [mkInst(def({ name: '${name}' }))]; await cast('BS75-073', {}); return !!G.endAttackAfter;`, want);
});
const ask = pick => d => (d.kind === 'ask' || d.buttons ? pick(d) : undefined);
test('AU-07 "up to four White Braves": a White Brave joins, another colour does not; without the effect one Brave only', async () => {
  for (const [id, col, want] of [['CB04-X06', 'white', true], ['CB04-X06', 'red', false], ['BS13-X01', 'red', true], [null, 'white', false]])
    await is(`const br = c => mkInst(def({ type: 'Brave', color: c, brave: { bp: 1000, on: [{ t: 'S' }] } })); const s = ${id ? `at(P, '${id}', 1)` : 'put(P, def({}), 3)'}; s.brave = br('white'); return braveRoom(br('${col}'), s);`, want);
});
test('AU-08 effects of one moment wait together: the turn player\'s own effects come first, whichever event was queued first', async () => {
  const fx = t => `effects: [{ trigger: '${t}', actions: [{ do: 'DRAW', n: 1 }] }]`;
  await is(`G.cpuRev = 9; const log = []; const o = def({ ${fx('DESTROYED')} }), m = def({ ${fx('OPP_DIED')} }); const v = put(O, o, 1); put(P, m, 1);
    G.active = 'player'; const n = () => [P.hand.length, O.hand.length]; const L = []; const old = FX_ACTIONS.DRAW.run; FX_ACTIONS.DRAW.run = async (c, a) => { L.push(c.p.key); return old(c, a); };
    try { removeSpirit(O, v, 'destroyed', true); await flushBursts(); } finally { FX_ACTIONS.DRAW.run = old; } return [L, n()];`, [['player', 'opponent'], [1, 1]]);
});
test('AU-09 the CPU stacks by Flag Contract Advent onto its Contract Flag Nexus with cores of the Reserve', async () => {
  await is(`G.cpuRev = 9; O.reserve.soul = true; O.reserve.n = 3; P.reserve.n = 0; const nx = mkInst(def({ type: 'Nexus', contract: true, families: ['Flag Test'], levels: [{ cores: 0 }] })); O.nexus.push(nx);
    const a = mkInst(def({ bp: 5000, contractAdvent: { family: 'Flag Test', turn: 'YOURS', nexus: true } })); O.hand.push(a); G.active = 'opponent'; O.cpu = true; await cpuAdvents(O);
    return [O.spirits.includes(a), O.nexus.length, a.under.includes(nx), a.cores > 0];`, [true, 0, true, true]);
  await is(`G.cpuRev = 9; O.reserve.soul = true; O.reserve.n = 0; const nx = mkInst(def({ type: 'Nexus', contract: true, families: ['Flag Test'], levels: [{ cores: 0 }] })); O.nexus.push(nx);
    const a = mkInst(def({ bp: 5000, contractAdvent: { family: 'Flag Test', turn: 'YOURS', nexus: true } })); O.hand.push(a); G.active = 'opponent'; return contractAdventTargets(O, a, 'main').length;`, 0);
});
test('AU-10 two copies of one card on the Field are told apart when an effect asks for one', async () => {
  await is(`const id = def({}); const a = put(P, id, 1), b = put(P, id, 4); b.exhausted = true; return (await chooseCard({ p: P }, [a, b], 'T', 'x', false)) === b;`, true, d => { const L = d.buttons || (d.cfg && d.cfg.buttons) || []; const x = L.find(y => /exhausted/.test(y.label)); return x ? x.value : L.length ? L[0].value : undefined; });
});
