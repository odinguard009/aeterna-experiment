// Mistakes found by tools/text_data_sweep.py over all complete cards (docs/reports/card-sample-2026-12.md), and the engine rules behind them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want) => assert.deepEqual(await run(code), want);
// brave(o): a Sample Brave combined with a Spirit; named(part): the id of a card whose name has that text
const H = `const brave = (s, o) => { s.brave = mkInst(def(Object.assign({ type: 'Brave', brave: { bp: 1000 } }, o))); return s; };
  const named = (t, type) => Object.keys(CARDS).find(k => CARDS[k].name.includes(t) && (!type || CARDS[k].type === type));`;

test('a combined Spirit counts its Brave\'s cost for "cost N or less" (official Q&A BS35-067), unless the text ignores it', async () => {
  await is(`${H} const r = []; for (const noBraveCost of [false, true]) for (const a of [{ do: 'DESTROY', costLe: 5 }, { do: 'DESTROY_EACH_COST', costs: [3] }]) {
    O.spirits = []; brave(put(O, def({ cost: 3 })), { cost: 4 }); const x = Object.assign({}, a); if (noBraveCost) x.noBraveCost = true;
    r.push(FX_ACTIONS[a.do].can({ p: P, opp: O, src: put(P, plain), ctx: {} }, x)); } return r;`, [false, false, true, true]);
  await is(`${H} const r = []; for (const cost of [3, 7]) { O.spirits = []; const s = brave(put(O, def({ cost })), { cost: 4 }); await cast('BS60-097', 'flash'); r.push(O.spirits.includes(s)); } return r;`, [false, true]);
});
test('BS02-099 pays the combined cost (official Q&A: a combined cost of 10 gives 10 cores)', async () => {
  await is(`${H} brave(put(P, def({ cost: 6 })), { cost: 4 }); await cast('BS02-099', 'flash'); return P.reserve.n;`, 10);
});
test('a combined Spirit has its Brave\'s colour and symbols (official Q&A BS12-X04)', async () => {
  await is(`${H} const s = brave(put(O, def({ color: 'red' })), { color: 'white', symbols: 1 }), k = CARDS[s.id], m = x => fxMatch(k, x, s); return [m({ color: 'white' }), m({ color: 'blue' }), m({ mono: true, color: 'red' }), m({ symbolsGe: 2 }), m({ symbolsLe: 1 })];`, [true, false, false, true, false]);
  await is(`${H} const s = put(O, def({ color: 'red' })), k = CARDS[s.id], m = x => fxMatch(k, x, s); return [m({ color: 'white' }), m({ mono: true, color: 'red' }), m({ symbolsGe: 2 })];`, [false, true, false]);
});
test('Brave conditions: BS72-066, BS72-058, BS47-088 and the white symbol of BS21-061', async () => {
  await is(`const f = (b, o) => braveFits(mkInst(b), put(P, def(o))); return [
    f('BS72-066', { families: ['Scalostle'], cost: 5 }), f('BS72-066', { families: ['Scalostle'], cost: 4 }), f('BS72-066', { cost: 9 }),
    f('BS72-058', { families: ['Darkling'], cost: 5 }), f('BS72-058', { cost: 5 }), f('BS47-088', { families: ['Ogre Wizard'], cost: 4 }), f('BS47-088', { families: ['Ogre Wizard'], cost: 3 }),
    f('BS21-061', { color: 'white' }), f('BS21-061', { color: 'red' }), f('BS21-061', { color: 'white', symbols: 0 })];`, [true, false, false, true, false, true, false, true, false, false]);
  await is(`const g = (b, n) => { const x = mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes(n))); P.nexus.push(x); return braveFits(mkInst(b), x); }; return [g('BS72-066', 'Contractor Nuadha'), g('BS72-066', 'Contractor Nyx'), g('BS72-058', 'Contractor Nyx')];`, [true, false, true]);
});
test('BS44-072 and BS65-061: the attack effect of the combined Spirit was missing', async () => {
  const go = (id, hand) => `const s = put(P, def({ cost: 6, families: ['Blood Crystal'] }), 3); s.brave = mkInst('${id}'); P.deck = cards(20, def({ color: 'red' })); P.hand = ${hand}; const t = put(O, def({ cost: 5 }), 2); await attack(s); return [on(O), t.cores, P.hand.length, P.trash.length];`;
  await is(go('BS44-072', `cards(1, def({ color: 'blue', cost: 0 }))`), [0, 0, 1, 1]);
  await is(go('BS44-072', `cards(1, def({ color: 'red', cost: 0 }))`), [1, 2, 1, 1]);
  await is(go('BS65-061', '[]'), [1, 1, 0, 0]);
});
test('BS33-022 and BS32-021: the Soul Core bonus of a High Speed summon', async () => {
  for (const [id, want] of [['BS33-022', [[true, 0], [false, 0], [true, 0]]], ['BS32-021', [[false, 1], [false, 0], [false, 0]]]])
    await is(`const r = []; for (const [soulPaid, viaHS] of [[true, true], [false, true], [true, false]]) { P.spirits = []; P.reserve.n = 0; const f = put(P, def({ color: '${id === 'BS33-022' ? 'red' : 'blue'}' })); f.exhausted = true; const s = at(P, '${id}', 1); s.soulPaid = soulPaid; s.viaHS = viaHS; await fireFx(P, 'SUMMONED', s, {}); r.push([!f.exhausted, P.reserve.n]); } return r;`,
      id === 'BS33-022' ? [[true, 0], [false, 0], [false, 0]] : want);
});
test('BS40-030 / BS40-039 draw when a red / purple card advents in the own Attack Step, not when one is summoned', async () => {
  for (const [id, col] of [['BS40-030', 'red'], ['BS40-039', 'purple']])
    await is(`G.step = STEPS.indexOf('ATTACK'); const r = []; for (const [c, trg] of [['${col}', 'ADVENT'], ['${col}', 'SUMMONED'], ['yellow', 'ADVENT']]) { P.spirits = []; P.hand = []; at(P, '${id}', 2); const n = put(P, def({ color: c })); if (trg === 'ADVENT') n.under = [mkInst(plain)]; await fireFx(P, trg, n, {}); r.push(P.hand.length); } return r;`, [2, 0, 0]);
});
test('BS42-039 discards the opposing Burst when a card is stacked on it', async () => {
  await is(`G.step = STEPS.indexOf('ATTACK'); const me = at(P, 'BS42-039', 2); O.burst = mkInst(plain); const a = !!O.burst; await fireFx(P, 'ADVENT_SOURCE', me, {}); return [a, !!O.burst];`, [true, false]);
  await is(`G.step = STEPS.indexOf('ATTACK'); at(P, 'BS42-039', 2); const other = put(P, plain); O.burst = mkInst(plain); await fireFx(P, 'ADVENT_SOURCE', other, {}); return !!O.burst;`, true);
  await is(`const adv = Object.keys(CARDS).find(k => CARDS[k].contractAdvent && CARDS[k].type === 'Spirit'); return typeof doContractAdvent.toString().match(/ADVENT_SOURCE/)[0];`, 'string');
});
test('colour limits: 26RSD04-012 shows white Mineroid cards, 26RBS01-121 takes a yellow Magic card', async () => {
  await is(`const r = []; for (const color of ['white', 'red']) { P.hand = cards(1, def({ color, families: ['Mineroid'] })); P.deck = cards(5); await cast('26RSD04-012', 'main'); r.push(P.deck.length); } return r;`, [5, 5]);
  await is(`return CARDS['26RSD04-012'].magic.by.MAIN.actions[0].match.color;`, 'white');
  await is(`const r = []; for (const color of ['yellow', 'red']) { P.hand = []; P.deck = [mkInst(def({ type: 'Magic', color }))].concat(cards(5)); await cast('26RBS01-121', 'main'); r.push(P.hand.length); } return r;`, [1, 0]);
});
test('BS71-NX03 and BS74-068 name Spirits and Ultimates', async () => {
  await is(`const u = put(O, def({ type: 'Ultimate', cost: 7 })); u.unaffTurn = 0; const c = CARDS['BS71-NX03'].effects[0].actions[1].if; return [fxIf(P, O, c, {}), (O.spirits = [], fxIf(P, O, c, {}))];`, [true, false]);
  await is(`const m = CARDS['BS74-068'].effects.find(e => e.flag === 'OPP_DESTROY_NO_FX').match; return ['Spirit', 'Ultimate', 'Nexus'].map(type => fxMatch(CARDS[def({ type })], m));`, [true, true, false]);
});
test('BS29-001 and BS34-007 have the extra symbol only while they attack themselves', async () => {
  await is(`const r = []; G.step = STEPS.indexOf('ATTACK'); for (const id of ['BS29-001', 'BS34-007']) { const s = at(P, id, 3); s.soul = true; G.attacker = s; const a = attackSymbols(s); G.attacker = put(P, plain); r.push([a, attackSymbols(s)]); } return r;`, [[2, 1], [2, 1]]);
});
test('BS08-024 summons only a Spirit card with Tribute', async () => {
  await is(`const a = CARDS['BS08-024'].effects[0].actions[0]; const tr = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && cardHasKeyword(CARDS[k], 'Tribute')); return [fxMatch(CARDS[tr], a.match), fxMatch(CARDS[plain], a.match)];`, [true, false]);
});
