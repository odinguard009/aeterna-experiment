// Third text sweep of complete cards (2026-12): one target instead of all, missing clauses, "you can" that was forced, "can't be prevented".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, decide) => { const r = await run(code, decide); assert.deepEqual(r, want, JSON.stringify(r)); };
const STEP = `const step = (s, who) => { G.step = STEPS.indexOf(s); G.active = who; };`;
const SAFE = `effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { types: ['Spirit'] } }, { trigger: 'STATIC', flag: 'NO_DESTROY_OPP', to: 'self' }]`;

test('BS73-047 stops one opposing Spirit, not all of them', async () => {
  await is(`for (let j = 0; j < 3; j++) put(O, plain); await cast('BS73-047', {}); return O.spirits.filter(s => s.noAB).length;`, 1);
  await is(`for (let j = 0; j < 3; j++) put(O, plain); await attack(at(P, 'BS73-047', 1)); return [O.spirits.filter(s => !canBlockState(O, s)).length, O.spirits.filter(s => s.noAB).length];`, [1, 0]);
});
test('BS74-002 destroys through "unaffected" and "can\'t be destroyed" only with Contractor Ometeotl', async () => {
  await is(`const nx = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Contractor Ometeotl')), r = [];
    for (const n of [0, 1]) { P.nexus = []; P.spirits = []; O.spirits = []; if (n) put(P, nx, 1); put(O, def({ ${SAFE} })); await attack(at(P, 'BS74-002', 2)); await flushBursts(); r.push(on(O)); } return r;`, [1, 0]);
});
test('BS74-006 with the Soul Core on the Nexus also gets through the shared immunity filter', async () => {
  await is(`const nx = put(O, def({ type: 'Nexus', effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { types: ['Spirit'] } }] })), src = put(P, 'BS74-006', 1); return [undefined, true].map(noPrevent => FX_ACTIONS.DESTROY.cands({ p: P, opp: O, src, ctx: { noPrevent } }, { do: 'DESTROY', nexus: true }).length);`, [0, 1]);
});
test('"can\'t be prevented" does not stop an effect that remains on the Field (official Q&A)', async () => {
  await is(`const s = put(O, def({ effects: [{ trigger: 'STATIC', flag: 'REMAIN_DESTROY', to: 'self' }] })); G.fxBy = 'player'; G.fxUnprev = true; removeSpirit(O, s, 'destroyed', true); return [on(O), s.exhausted];`, [1, true]);
});
test('BS74-X13 counts the symbols a Spirit has now', async () => {
  await is(`const s = put(O, def({ symbols: 2 })), b = mkInst(def({ type: 'Brave', symbols: 2, brave: { bp: 1000, costGe: 0 } })); s.brave = b; const src = put(P, 'BS74-X13', 1); return FX_ACTIONS.DESTROY_SYMBOLS.can({ p: P, opp: O, src, ctx: {} }, { do: 'DESTROY_SYMBOLS', n: 2, symbols: 3 });`, false);
});
test('BS69-011 set: every Primordial Spirit gets +5000 in the own Attack Step; the Flash pays one cost, in an Attack Step only', async () => {
  await is(`${STEP} const m = mkInst('BS69-011'); m.mirage = true; P.mirage = m; const a = put(P, def({ families: ['Primordial'] })), b = put(P, plain), r = [];
    for (const [s, w] of [['MAIN', 'player'], ['ATTACK', 'player'], ['ATTACK', 'opponent']]) { step(s, w); r.push(bpOf(a) - 2000, bpOf(b) - 2000); } return r;`, [0, 0, 5000, 0, 0, 0]);
  await is(`${STEP} const e = CARDS['BS69-011'].effects[1], r = []; for (const s of ['MAIN', 'ATTACK']) { step(s, 'player'); r.push(fxIf(P, O, e.if, {})); }
    const m = mkInst('BS69-011'); m.mirage = true; P.mirage = m; put(P, def({ type: 'Nexus', families: ['Primordial'] })); P.reserve.n = 2; P.trashCores.n = 0; put(O, plain); await runActions({ p: P, opp: O, src: m, ctx: {} }, e, 'ACTIVATE'); return [...r, on(P), P.trashCores.n, P.reserve.n, on(O)];`, [false, true, 1, 1, 1, 0]);
});
test('BS54-021 fills one reduction symbol with one counter or more', async () => {
  await is(`const r = []; for (const n of [0, 1]) { P.count = n; r.push(hsCost(P, CARDS['BS54-021'])); } return r;`, [2, 1]);
});
test('BS37-031 summons a Gale-Phoenix during Seal, only via High Speed', async () => {
  await is(`const r = []; for (const [seal, hs] of [[true, true], [false, true], [true, false]]) { P.spirits = []; P.hand = [mkInst('BS35-X03')]; P.reserve.n = 8; P.lifeSoul = seal; const s = put(P, 'BS37-031', 1); s.viaHS = hs; await fireFx(P, 'SUMMONED', s, {}); r.push(on(P)); } return r;`, [2, 1, 1]);
});
test('Life caps per opposing Spirit per turn: BS73-025 (attacks), BS73-070 (attacks and effects, two or more symbols)', async () => {
  await is(`${STEP} step('ATTACK', 'opponent'); const a = put(O, def({ symbols: 3 })), b = put(O, plain), r = []; at(P, 'BS73-025', 2); r.push(lifeEachLeft(P, a), lifeEachLeft(P, b)); lifeDealt(a, 1); r.push(lifeEachLeft(P, a), lifeEachLeft(P, b)); G.turnNo++; r.push(lifeEachLeft(P, a)); step('ATTACK', 'player'); r.push(lifeEachLeft(P, a)); return r;`, [1, 1, 0, 1, 1, 99]);
  await is(`${STEP} step('ATTACK', 'opponent'); const a = put(O, def({ symbols: 2 })), b = put(O, plain), r = []; at(P, 'BS73-070', 2); r.push(lifeEachLeft(P, b)); P.life = 5; G.fxBy = 'opponent'; G.fxSrc = a; await lifeTakeAsk(P, 2, 'reserve'); G.fxBy = null; r.push(P.life, lifeEachLeft(P, a)); return r;`, [99, 4, 0]);
});
test('BS53-067: the second Nexus needs three, and draws one card', async () => {
  await is(`const r = []; for (const n of [2, 3]) { O.nexus = []; P.hand = []; for (let j = 0; j < n; j++) put(O, def({ type: 'Nexus' })); await cast('BS53-067', {}); r.push(O.nexus.length, P.hand.length); } return r;`, [1, 1, 1, 1]);
});
test('a "you can" in the middle of an effect can be declined on its own', async () => {
  const no = d => { const b = (d.buttons || []).find(x => /Skip/.test(x.label || '')); return b && /Optional/.test(d.html || '') && /decktop|Trash/.test(d.html) ? b.value : undefined; };
  const code = `const h = mkInst(Object.keys(CARDS).find(k => CARDS[k].name.includes('Contractor Hades'))); P.trash = [h]; await fireFx(P, 'SUMMONED', at(P, 'BS68-016', 1), {}); return P.deck.length;`;
  assert.equal(await run(code), 18); assert.equal(await run(code, no), 20);
  const L = { 'BS58-036': ['effects', 0], 'BS70-034': ['effects', 0], 'BS68-016': ['effects', 0] };
  await is(`return ${JSON.stringify(Object.keys(L))}.map(i => [!!CARDS[i].effects[0].optional, CARDS[i].effects[0].actions[0].may]);`, Object.keys(L).map(() => [false, true]));
});
test('BS70-002 set: no return to the Hand in an Attack Step only', async () => {
  await is(`${STEP} const m = mkInst('BS70-002'); m.mirage = true; P.mirage = m; const s = put(P, def({ families: ['Scarlet Flame'] })), r = []; for (const x of ['MAIN', 'ATTACK']) { step(x, 'opponent'); r.push(flagActive(P, 'NO_RETURN', s)); } return r;`, [false, true]);
});
test('attack taxes are paid one by one; "pay a cost" may use Field cores, the Reserve tax may not', async () => {
  const go = (id, lv, n, brave) => `for (let j = 0; j < ${n}; j++) { const x = at(P, '${id}', ${lv}); ${brave ? `const b = mkInst('BS72-066'); x.brave = b;` : ''} }`;
  const code = (put1, res, field) => `${STEP} step('ATTACK', 'opponent'); ${put1} const a = put(O, plain, 1); if (${field}) put(O, plain, 3); O.reserve.n = ${res}; O.trashCores.n = 0; return [await payAtkTax(O, P, a), O.trashCores.n];`;
  await is(code(go('BS69-078', 2, 2), 3, false), [true, 2]); await is(code(go('BS69-078', 2, 1), 0, true), [false, 0]);
  await is(code(go('26RSD06-011', 2, 2), 3, false), [true, 1]); await is(code(go('26RSD06-011', 2, 1), 0, true), [true, 1]);
});
test('BS73-075: the draw can be declined', async () => {
  const code = `await cast('BS73-075', 'main'); P.hand = []; G.fxBy = 'player'; removeSpirit(O, put(O, plain), 'depleted', false); G.fxBy = null; await flushBursts(); return P.hand.length;`;
  await is(code, 1); await is(code, 0, d => /Muddy/.test(d.title || '') ? false : undefined);
});
test('BS74-040 enters Soul State once per event and only for Contractor Mitra', async () => {
  await is(`const r = []; for (const id of ['BS74-CX03', 'BS72-CX02']) { P.soulState = []; P.trash = []; P.deck = ['BS74-040', 'BS74-040', plain].map(i => mkInst(i)); await FX_ACTIONS.DECK_TO_TRASH_CORES.run({ p: P, opp: O, src: put(P, id, 1), ctx: {} }, { do: 'DECK_TO_TRASH_CORES', n: 3, match: { type: 'Spirit' } }); r.push(P.soulState.length); } return r;`, [1, 0]);
});
test('BS74-081 is offered too when BS74-071 is declined', async () => {
  await is(`P.tokens = { 'BS73-T001': 5 }; P.trash = ['BS74-071', 'BS74-081'].map(i => mkInst(i)); await FX_ACTIONS.SEND_TOKEN.run({ p: P, opp: O, src: put(P, plain), ctx: {} }, { do: 'SEND_TOKEN', token: 'BS73-T001', n: 1 }); return [P.hand.map(i => i.id), P.nexus.length];`, [['BS74-081'], 0], d => /deploy/.test(d.html || '') ? 0 : /to your Hand/.test(d.html || '') ? 1 : undefined);
});
