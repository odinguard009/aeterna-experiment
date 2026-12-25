// Ultimates are not Spirits (Standard manual p. 40, Q&A of BS67-018 and BS20-X02): a clause that names opposing Spirits ignores an opposing Ultimate, in battles, blocks, triggers and Burst conditions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, decide) => { const r = await run(code, decide); assert.deepEqual(r, want, JSON.stringify(r)); };
const STEP = `const step = (s, who) => { G.step = STEPS.indexOf(s); G.active = who; }; const both = ['Spirit', 'Ultimate'];`;
const EACH = body => `${STEP} const r = []; for (const type of both) { P.spirits = []; O.spirits = []; P.nexus = []; O.nexus = []; P.hand = []; G.attacker = null; G.blocker = null; ${body} } return r;`;

test('"only the opposing Spirit is destroyed" (BS01-047) does not answer an Ultimate, BS46-037 "Spirit/Ultimate" does', async () => {
  for (const [id, lv, want] of [['BS03-101', 1, [true, false]], ['BS46-037', 2, [true, true]]])
    await is(`${STEP} const v = both.map(type => def({ type })), me = at(P, '${id}', ${lv}); G.attacker = me; return v.map(x => { const L = CARDS['${id}'].effects.map((e, idx) => ({ e, idx })).filter(y => y.e.trigger === 'BATTLE_WIN' && (!y.e.lv || y.e.lv.includes(${lv}))); if ('${id}' === 'BS46-037') me.exhausted = true; return L.some(({ e, idx }) => fxValid({ owner: P, opp: O, f: me, idx, e: { ...e, if: undefined, braved: undefined, actions: [{ do: 'DRAW', n: 1 }] }, trg: 'BATTLE_WIN', ctx: { subject: me, attacking: true, victimId: x } })); });`, want);
});
test('Clash binds Spirits, not Ultimates; BS75-001 and BS01-098 bind both', async () => {
  await is(`return ['BS07-004', '26RBS01-002', 'BS75-001', 'BS01-098'].map(clashBindsUlt);`, [false, false, true, true]);
});
test('Curse destroys a blocking Spirit, not a blocking Ultimate', async () => {
  await is(EACH(`step('ATTACK', 'player'); const me = at(P, 'BS02-015', 2), b = put(O, def({ type }), 5); G.attacker = me; G.blocker = b; G.battleResolved = true; G.eob = [{ p: P, opp: O, src: me, ctx: {}, curse: true }]; await endOfBattle(); r.push(on(O));`), [0, 1]);
});
test('"can\'t block opposing Spirits" may block an Ultimate; "can\'t block Spirits with inferior BP" too', async () => {
  await is(EACH(`step('ATTACK', 'opponent'); const a = put(O, def({ type, bp: 1000 }), 5), x = at(P, 'BS01-003', 1), y = at(P, 'BS01-012', 2); G.attacker = a; r.push(canBlockState(P, x), blockedInferior(P, a, y));`), [false, true, true, false]);
});
test('"can\'t be blocked by ... Spirits" leaves an Ultimate free to block (BS01-083, BS24-068, 26RBS03-060 kind); P25-04 names both', async () => {
  await is(EACH(`step('ATTACK', 'player'); G.battleNo = 7; const b = put(O, def({ type, color: 'red' }), 5); for (const id of ['BS01-083', 'P25-04']) { const me = at(P, id, 1); FX_ACTIONS.CANT_BE_BLOCKED_BY.run({ p: P, opp: O, src: me, ctx: { attacker: me } }, id === 'P25-04' ? { do: 'CANT_BE_BLOCKED_BY', levels: [1, 2, 3, 4, 5] } : CARDS[id].effects[0].actions[0]); r.push(blockedByMark(me, b)); }`), [true, true, false, true]);
  await is(EACH(`step('ATTACK', 'player'); at(P, 'BS21-045', CARDS['BS21-045'].levels.length); const a = put(P, def({ families: ['Astral Soul'] })), b = put(O, def({ type, bp: 1000 }), 5); b.bpMod = -1000; r.push(unblockableLow(P, a, b));`), [true, false]);
});
test('"when you destroy an opposing Spirit by an effect" (26RSD01-010) ignores a destroyed Ultimate', async () => {
  await is(EACH(`step('MAIN', 'player'); const f = put(P, '26RSD01-010', 4), e = CARDS['26RSD01-010'].effects, i = e.findIndex(x => x.trigger === 'OPP_DESTROYED_FX'); r.push(fxValid({ owner: P, opp: O, f, idx: i, e: { ...e[i], if: undefined, lv: undefined, actions: [{ do: 'DRAW', n: 1 }] }, trg: 'OPP_DESTROYED_FX', ctx: { victim: mkInst(def({ type })), fxSrc: f } }));`), [true, false]);
});
test('Burst conditions name card types: BS17-022 Spirit, BS33-039 Spirit/Ultimate, BS69-009 Spirit/Nexus, SD32-007 attack, BS14-094 summon', async () => {
  const lost = id => `${STEP} const r = []; for (const type of ['Spirit', 'Ultimate', 'Nexus']) { P.spirits = []; P.nexus = []; O.spirits = []; P.burst = mkInst('${id}'); P.reserve.n = 9; put(O, plain); const x = put(P, def({ type }), 5); G.fxBy = 'opponent'; if (type === 'Nexus') removeNexus(P, x, 'destroyed'); else removeSpirit(P, x, 'destroyed', true); G.fxBy = null; await flushBursts(); r.push(!P.burst); } return r;`;
  await is(lost('BS17-022'), [true, false, false]); await is(lost('BS33-039'), [true, true, false]); await is(lost('BS69-009'), [true, false, true]);
  await is(EACH(`P.burst = mkInst('SD32-007'); const s = put(P, plain); s.exhausted = true; r.push(await maybeBurst(P, 'OPP_ATTACK', { attacker: put(O, def({ type }), 5) }) !== false && !P.burst);`), [true, false]);
  await is(`${STEP} const r = []; for (const type of ['Spirit', 'Ultimate', 'Nexus', 'Brave']) { P.burst = mkInst('BS14-094'); O.nexus = []; for (let j = 0; j < 2; j++) put(O, def({ type: 'Nexus' })); const x = mkInst(def({ type })); await maybeBurst(P, 'OPP_SUMMON_FX', { summoned: x }); r.push(!P.burst); } return r;`, [true, false, false, true]);
});
test('opposing attack, refresh and exhaust triggers that name Spirits carry noUlt', async () => {
  await is(`return ['BS10-088', 'BS35-037', 'BS53-037', 'BSC49-034', 'BS09-033', 'BS13-066', 'BS14-075', '26RCB02-061', 'BS24-057', '26RBS02-037'].filter(i => !CARDS[i].effects.some(e => e.match && e.match.noUlt));`, []);
});
test('BS73-043 answers an opposing Spirit brought to 0 BP (not destroyed), once, and not a smaller BP loss or an Ultimate', async () => {
  await is(`${STEP} const r = []; for (const [type, n] of [['Spirit', 2000], ['Spirit', 1000], ['Ultimate', 2000]]) { P.spirits = []; O.spirits = []; O.nexus = []; step('ATTACK', 'player'); at(P, 'BS73-043', 2); const b = put(O, def({ type, bp: 2000 }), 5), g = put(O, def({ type: 'Nexus', families: ['Grandwalker'] }), 5); b.bpMod = -n; await flushBursts(); r.push(5 - g.cores); await flushBursts(); r.push(5 - g.cores, O.spirits.length); } return r;`, [2, 2, 1, 0, 0, 1, 0, 0, 1]);
});
test('back faces: BS73-TX02B lifts an opposing "can\'t summon" effect and reveals once per turn per name; its Flash lock stops Accel; BS73-028B gives its two cores to two different Beds', async () => {
  await is(`${STEP} step('ATTACK', 'player'); at(O, 'BS61-008', 1); const x = mkInst(plain), r = [freeSummonLocked(P, x)]; const f = at(P, 'BS73-TX02B', 2), c = { p: P, opp: O, src: f, ctx: {} }; await FX_ACTIONS.CAN_SUMMON_TURN.run(c, {}); r.push(freeSummonLocked(P, x), freeSummonLocked(O, mkInst(plain)));
    P.deck = cards(9); r.push(FX_ACTIONS.REVEAL_BED_SUMMON.can(c)); await FX_ACTIONS.REVEAL_BED_SUMMON.run(c, { n: 4, match: { family: ['Fungal Tree'] } }); r.push(FX_ACTIONS.REVEAL_BED_SUMMON.can(c), P.deck.length);
    const id = Object.keys(CARDS).find(k => (CARDS[k].effects || []).some(e => e.trigger === 'ACCEL' && e.timing.includes('FLASH') && !e.if)), h = mkInst(id); O.hand = [h]; O.reserve.n = 20; const i = CARDS[id].effects.findIndex(e => e.trigger === 'ACCEL'); P.count = 0; const free = flashCostLocked(CARDS[id]); P.count = 30; r.push(free, flashCostLocked(CARDS[id]), accelOK(O, h, i, 'FLASH')); return r;`, [true, false, true, true, false, 9, false, true, false]);
  await is(`const e = CARDS['BS73-028B'].effects[0].actions; return [e.map(a => a.do), e[1].n];`, [['SEND_TOKEN', 'VOID_TO_BEDS'], 2]);
});
