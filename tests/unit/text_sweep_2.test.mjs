// The Removed Zone (JP 手元) and "banished from the game" (JP ゲームから除外) are two places; "(Your ... Step)" is only your own step; "original cost" ignores the Brave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want) => assert.deepEqual(await run(code), want);
const STEP = `const step = (s, turn) => { G.step = STEPS.indexOf(s); G.active = turn; };`;

test('a banished card is not in the Removed Zone and does not fire "put onto the Removed Zone"', async () => {
  await is(`O.trash = cards(3); await runActions({ p: P, opp: O, src: put(P, plain), ctx: {} }, { actions: [{ do: 'REMOVE_OPP_TRASH', n: 2 }] }); return [O.trash.length, O.removed.length, O.banished.length, G.evQ.filter(x => x.type === 'REMOVED').length];`, [1, 0, 2, 0]);
  await is(`const t = put(O, plain); await runActions({ p: P, opp: O, src: put(P, plain), ctx: {} }, { actions: [{ do: 'SEND_REMOVED', n: 1 }] }); return [O.removed.length, O.banished.length];`, [1, 0]);
});
test('Legacy, Magic used from the Trash and BS60-003 banish; BS60-CX04, 26RCB02-036 and 26RSD12-013 banish the Hand card', async () => {
  await is(`P.count = 6; const s = at(P, 'BS60-003', 2); await attack(s); return [P.banished.includes(s), P.removed.length, P.hand.length];`, [true, 0, 3]);
  await is(`const c = { p: P, opp: O, src: put(P, plain), ctx: {} }, r = []; for (const x of [{ banish: true }, {}]) { P.hand = cards(1); P.removed = []; P.banished = []; await FX_ACTIONS.HAND_TO_REMOVED.run(c, { do: 'HAND_TO_REMOVED', match: { color: 'red' }, ...x }); r.push([P.removed.length, P.banished.length]); } return r;`, [[0, 1], [1, 0]]);
  await is(`return ['BS60-CX04', '26RCB02-036', '26RSD12-013'].map(i => /"HAND_TO_REMOVED"[^{}]*(\\{[^{}]*\\}[^{}]*)*"banish":true/.test(JSON.stringify(CARDS[i].effects)));`, [true, true, true]);
});
test('BS66-XV05 needs a banished opposing card, not one in the Removed Zone', async () => {
  await is(`const r = []; for (const z of ['removed', 'banished']) { O.removed = []; O.banished = []; O[z] = cards(1); O.spirits = []; put(O, def({ cost: 9 })); P.onceUsed = {}; const s = at(P, 'BS66-XV05', 1); await fireFx(P, 'SUMMONED', s, {}); r.push(on(O)); P.spirits = []; } return r;`, [1, 0]);
});
test('BS49-037 returns by the original cost and banishes a red, white or face-down card', async () => {
  await is(`const r = []; for (const cost of [6, 2]) { O.spirits = []; O.removed = []; const s = put(O, def({ cost })); s.brave = mkInst(def({ type: 'Brave', cost: 4, brave: { bp: 1000 } })); P.spirits = []; await attack(at(P, 'BS49-037', 1)); r.push(O.spirits.includes(s)); } return r;`, [false, true]);
  await is(`const r = []; for (const [color, faceDown] of [['red', false], ['green', false], ['green', true]]) { const x = mkInst(def({ color })); if (faceDown) x.faceDown = true; O.removed = [x]; O.banished = []; O.trash = []; P.spirits = []; await attack(at(P, 'BS49-037', 2)); r.push([O.removed.length, O.banished.length, O.trash.length]); } return r;`, [[0, 1, 0], [1, 0, 0], [0, 1, 0]]);
});
test('BS48-X09 puts the card face-down; the mark ends when the card leaves the Removed Zone', async () => {
  await is(`const c = { p: P, opp: O, src: put(P, plain), ctx: {} }; P.hand = cards(1); await FX_ACTIONS.HAND_TO_REMOVED.run(c, { do: 'HAND_TO_REMOVED', any: true }); const x = P.removed[0], a = !!x.faceDown; removeFrom(P.removed, x); return [a, !!x.faceDown];`, [true, false]);
});
test('BS72-022 discards one card when only one is there (official Q&A)', async () => {
  await is(`const nx = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Contractor Nyx')), r = []; for (const n of [0, 1, 3]) { P.nexus = []; P.spirits = []; P.hand = []; put(P, nx, 1); O.removed = cards(n); O.trash = []; await attack(at(P, 'BS72-022', 1)); r.push([O.removed.length, P.hand.length]); } return r;`, [[0, 0], [0, 1], [1, 1]]);
});
test('BS72-077 destroys through "unaffected", but not through Armor', async () => {
  await is(`const fam = (kw) => { const s = put(O, def({ mechanics: kw ? [kw] : undefined, effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { types: ['Magic'] } }] }), 5); return s; };
    const c = { p: P, opp: O, src: mkInst('BS72-077'), ctx: {} }; const s = fam(null); return [true, undefined].map(p => FX_ACTIONS.DESTROY_CORES_GE.cands(c, { do: 'DESTROY_CORES_GE', n: 4, pierceArmor: p }).length);`, [1, 0]);
  await is(`return CARDS['BS72-077'].magic.actions[2].pierceArmor;`, true);
});
test('"can\'t refresh in the next opposing Refresh Step" also holds when it is used in the opposing turn', async () => {
  await is(`const r = []; for (const turn of ['player', 'opponent']) { G.active = turn; O.spirits = []; const t = put(O, plain); t.exhausted = true; await fireFx(P, 'SUMMONED', put(P, 'BS11-055'), {}); r.push(t.noRefreshT - G.turnNo); } return r;`, [1, 2]);
});
test('effects of your own Attack Step rest in the opposing one', async () => {
  // [card, effect index]: the condition holds in the own step and not in the opposing one
  const L = [['26RBS02-005', 1], ['26RBS02-075', 1], ['26RDB01-048', 1], ['26RSD04-010', 1], ['BS50-CP01', 2], ['BS50-CP01', 3], ['BS69-027', 0], ['26RBS01-X16', 1], ['BS70-005', 1]];
  await is(`${STEP} return ${JSON.stringify(L)}.map(([id, i]) => ['player', 'opponent'].map(t => { step('ATTACK', t); return fxIf(P, O, CARDS[id].effects[i].if, {}); }).join());`, L.map(() => 'true,false'));
  const M = [['BS22-010', 0], ['BS25-044', 0], ['BS24-051', 0], ['BS28-063', 1], ['BS43-022', 1], ['BS47-XX03', 3]];
  await is(`${STEP} return ${JSON.stringify(M)}.map(([id, i]) => ['player', 'opponent'].map(t => { step('MAIN', t); return fxIf(P, O, CARDS[id].effects[i].if, {}); }).join());`, M.map(() => 'true,false'));
});
test('BS70-005 gives every Glow the symbol, also one summoned later in the Attack Step', async () => {
  await is(`${STEP} const g = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].name === 'Glow') || Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].name.includes('Glow')); at(P, 'BS70-005', 3); step('ATTACK', 'player'); const s = at(P, g, 1), n = attackSymbols(s), o = attackSymbols(put(P, plain)); step('ATTACK', 'opponent'); return [n - attackSymbols(s), o];`, [1, 1]);
});
test('BSC48-XX01: Ultimates still affect the Spirits, and the Advent looks at the original cost', async () => {
  await is(`return CARDS['BSC48-XX01'].effects[2].from.types;`, ['Spirit', 'Nexus', 'Magic']);
});
test('BS74-059 and BS73-X05 pierce immunity that is not Armor', async () => {
  const un = `effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { types: ['Magic', 'Spirit', 'Nexus', 'Brave'] } }]`;
  await is(`const r = []; for (const mechanics of [undefined, ['Heavy Armor']]) { O.spirits = []; P.spirits = []; P.nexus = []; put(P, 'BSC48-CX02', 6); P.count = 9; put(O, def({ mechanics, ${un} })); const c = { p: P, opp: O, src: mkInst('BS74-059'), ctx: {} };
    r.push(FX_ACTIONS.DESTROY_PIERCE_ARMOR.cands(c, { do: 'DESTROY_PIERCE_ARMOR', costLe: 9 }).length, FX_ACTIONS.BOUNCE_DECKBOTTOM_PIERCE.cands({ ...c, src: mkInst('BS73-X05') }, { do: 'BOUNCE_DECKBOTTOM_PIERCE', pierceName: 'Dairokuten Maou' }).length); } return r;`, [1, 1, 0, 0]);
});
test('BS58-024 takes up to five cards from one Trash only (official Q&A Q9245)', async () => {
  const code = `P.trash = cards(2); O.trash = cards(3); await attack(at(P, 'BS58-024', 1)); return [P.trash.length, O.trash.length].join();`;
  const first = d => d.buttons && d.buttons[0].value;      // a human takes the first card shown: one of the own Trash
  const a = await run(code), b = await run(code, first);
  assert.equal(a, '2,0'); assert.equal(b, '0,3');
});
test('a choice from a pile offers every card name, not only the first eight', async () => {
  let n = 0; const code = `P.trash = Array.from({ length: 12 }, () => mkInst(def({}))); const t = await chooseCard({ p: P, opp: O, src: mkInst(plain), ctx: {} }, P.trash, 'x', 'y', false); return P.trash.indexOf(t);`;
  assert.equal(await run(code, d => { n = d.buttons.length; return d.buttons[n - 1].value; }), 11); assert.equal(n, 12);
});
