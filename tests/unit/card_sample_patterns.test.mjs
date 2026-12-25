// Mistakes found by the December 2026 audit and searched in every complete card (docs/reports/card-sample-2026-12.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, decide) => assert.deepEqual(await run(code, decide), want);
// a destroyed card really leaves the Field, destroyed by an opposing effect
const fire = trg => trg === 'DESTROYED' ? `G.fxBy = 'opponent'; await kill(P, me); G.fxBy = null;` : `await fireFx(P, '${trg}', me, { attacker: me });`;
const ULT = `const u = put(O, def({ type: 'Ultimate', cost: 1, bp: 1000 }), 4);`;

test('a sentence that names Spirits only leaves an opposing Ultimate alone', async () => {
  for (const [id, trg] of [['SD24-002', 'DESTROYED'], ['P14-01', 'ATTACKS'], ['BS15-013', 'DESTROYED'], ['BS24-009', 'SUMMONED'], ['BS33-015', 'ATTACKS'], ['BS33-035', 'SUMMONED'], ['BS38-009', 'DESTROYED'], ['BS38-013', 'SUMMONED'], ['SD36-001', 'SUMMONED'], ['BS28-011', 'DESTROYED'], ['BS64-061', 'SUMMONED'], ['BS60-021', 'ATTACKS']])
    await is(`${ULT} u.exhausted = ${id === 'BS60-021'}; const me = at(P, '${id}', CARDS['${id}'].levels.length); G.step = STEPS.indexOf('ATTACK'); G.attacker = me; const ex = u.exhausted; ${fire(trg)} return ['${id}', O.spirits.includes(u), u.cores, u.exhausted === ex];`, [id, true, 4, true]);
});
test('the same cards still hit a Spirit', async () => {
  for (const [id, trg] of [['SD24-002', 'DESTROYED'], ['P14-01', 'ATTACKS'], ['BS24-009', 'SUMMONED'], ['BS33-035', 'SUMMONED'], ['BS60-021', 'ATTACKS']])
    await is(`const u = put(O, def({ cost: 1, bp: 1000 }), 4); u.exhausted = true; const me = at(P, '${id}', CARDS['${id}'].levels.length); G.attacker = me; ${fire(trg)} return ['${id}', on(O)];`, [id, 0]);
});
test('the seven that move a core or exhaust also still reach a Spirit', async () => {
  for (const [id, trg] of [['BS15-013', 'DESTROYED'], ['BS33-015', 'ATTACKS'], ['BS38-009', 'DESTROYED'], ['BS38-013', 'SUMMONED'], ['SD36-001', 'SUMMONED'], ['BS28-011', 'DESTROYED'], ['BS64-061', 'SUMMONED']])
    await is(`const u = put(O, def({ cost: 1, bp: 1000 }), 4); const me = at(P, '${id}', CARDS['${id}'].levels.length); G.step = STEPS.indexOf('ATTACK'); G.attacker = me; ${fire(trg)} return ['${id}', !O.spirits.includes(u) || u.cores < 4 || !!u.exhausted];`, [id, true]);
});
test('BS28-011 with a Burst set may exhaust an Ultimate', async () => {
  await is(`${ULT} P.burst = mkInst(plain); const me = at(P, 'BS28-011', 1); ${fire('DESTROYED')} return !!u.exhausted;`, true);
});
test('BS12-084 and the Burst of BS60-021 name Spirits only', async () => {
  await is(`${ULT} const s = put(O, def({ cost: 5 }), 1); await cast('BS12-084', 'flash'); const a = [O.spirits.includes(u), O.spirits.includes(s)]; u.cores = 1; P.reserve.n = 9; P.burst = mkInst('BS60-021'); await maybeBurst(P, 'OPP_SUMMON_FX', {}); return [...a, O.spirits.includes(u)];`, [true, false, true]);
});
test('BS12-008 cannot target an Ultimate for its attack', async () => {
  await is(`${ULT} const me = at(P, 'BS12-008', 1), a = CARDS['BS12-008'].effects[1].actions[0]; return FX_ACTIONS[a.do].cands({ p: P, opp: O, src: me, spiritOnly: true, ctx: { attacker: me } }, a).length;`, 0);
});
test('"if you control a Spirit" does not count an Ultimate', async () => {
  await is(`const r = []; for (const type of ['Ultimate', 'Spirit']) { P.spirits = []; O.spirits = []; put(P, def({ type, symbols: 2 })); put(O, plain); await cast('BS04-091', 'main'); r.push(on(O)); } return r;`, [1, 0]);
});
test('BP and cost limits hold next to another limit (BS60-003, SD29-013, SD29-015, BS08-002, SD33-012)', async () => {
  await is(`const r = []; for (const [id, a, o] of [['SD29-015', { do: 'DESTROY', bpLe: 8000, match: { type: 'Spirit' } }, {}], ['SD29-015', { do: 'DESTROY', bpLe: 20000, ultimate: true }, { type: 'Ultimate' }]]) for (const bp of [a.bpLe, a.bpLe + 1000]) { O.spirits = []; const t = put(O, def({ bp, ...o })); r.push(FX_ACTIONS.DESTROY.cands({ p: P, opp: O, src: mkInst(id), ctx: {} }, a).includes(t)); } return r;`, [true, false, true, false]);
  await is(`const e = [{ trigger: 'SUMMONED', actions: [{ do: 'DRAW', n: 1 }] }]; const big = put(O, def({ bp: 9000, effects: e })), small = put(O, def({ bp: 3000, effects: e })), none = put(O, plain); await attack(at(P, 'BS08-002', 1)); return [big, small, none].map(x => O.spirits.includes(x));`, [true, false, true]);
});
test('"return two Spirits" with one there returns that one (official Q&A BS06-094)', async () => {
  await is(`put(O, plain); await attack(at(P, 'BSC19-036', 2)); return [on(O), O.hand.length];`, [0, 1]);
});
test('"including Soul State" conditions see a Contractor in the Soul State', async () => {
  for (const [id, name, trg] of [['BS62-029', 'The PartnerBug Gataru', 'SUMMONED']])
    await is(`const n = Object.keys(CARDS).find(k => CARDS[k].name.includes(${JSON.stringify(name)})), r = []; for (const inSoul of [false, true]) { P.spirits = []; O.spirits = []; P.soulState = inSoul ? [mkInst(n)] : []; const t = put(O, plain); await fireFx(P, '${trg}', at(P, '${id}', 1), {}); r.push(!!t.exhausted); } return r;`, [false, true]);
  await is(`const con = Object.keys(CARDS).find(k => CARDS[k].name.includes('Contractor Yum-Kaax')), r = []; for (const inSoul of [false, true]) { P.nexus = []; P.tokens = { 'BS73-T001': 5 }; P.soulState = inSoul ? [mkInst(con)] : []; await fireFx(P, 'SUMMONED', at(P, 'BS74-035', 1), {}); r.push(P.nexus.length); } return r;`, [0, 1]);
});
test('BS60-003 silences what it destroys only with Glow, also from the Soul State', async () => {
  await is(`const glow = Object.keys(CARDS).find(k => CARDS[k].name === 'The PartnerDragon Glow'), r = []; for (const inSoul of [false, true]) { O.spirits = []; O.hand = []; P.soulState = inSoul ? [mkInst(glow)] : []; put(O, def({ effects: [{ trigger: 'DESTROYED', actions: [{ do: 'DRAW', n: 1 }] }] })); await fireFx(P, 'SUMMONED', at(P, 'BS60-003', 1), {}); await flushBursts(); r.push([on(O), O.hand.length]); } return r;`, [[0, 1], [0, 0]]);
});
test('BS74-056 is unaffected while it is set, not on the Field', async () => {
  await is(`const con = Object.keys(CARDS).find(k => CARDS[k].name.includes('Contractor Morrigan')); const f = at(P, 'BS74-056', 1), b = mkInst('BS74-056'); P.burst = b; const a = burstSetSafe(P); P.soulState = [mkInst(con)]; return [a, burstSetSafe(P), !!flagActive(P, 'UNAFFECTED', f)];`, [false, true, false]);
});
test('BS46-RV001 locks the Attack Step for its own attack only', async () => {
  await is(`const ant = Object.keys(CARDS).find(k => CARDS[k].name.includes('Antarc') && ['Ultimate', 'Nexus'].includes(CARDS[k].type)); put(P, ant, 5); const me = at(P, 'BS46-RV001', 2), other = put(P, def({ families: ['Investigator'] })); return [me, other].map(a => { G.attacker = a; return !!endAttackLocked(O, null); });`, [true, false]);
});
test('BS74-052 stops the opponent from ending the Attack Step also when an Ultimate attacks', async () => {
  await is(`const con = Object.keys(CARDS).find(k => CARDS[k].name.includes('Contractor Morrigan')); at(P, 'BS74-052', 2); const u = put(P, def({ type: 'Ultimate' })); G.step = STEPS.indexOf('ATTACK'); G.attacker = u; const a = !!endAttackLocked(O, null); put(P, con, 2); return [a, !!endAttackLocked(O, null)];`, [false, true]);
});
test('True Release: the Soul Core alone gives LV2, on every card that prints it (113 cards missed the marker)', async () => {
  await is(`const r = []; for (const id of ['26RBS03-044', '26RBS02-086']) for (const soul of [true, false]) { const s = mkInst(id); s.cores = 1; s.soul = soul; (CARDS[id].type === 'Nexus' ? P.nexus : P.spirits).push(s); r.push(lvNo(s)); } return r;`, [2, 1, 2, 1]);
  const jp = JSON.parse(readFileSync('data/sources/official-fields.json', 'utf8')), O = jp.cards || jp;
  const flag = new Set(await run(`return Object.keys(CARDS).filter(k => CARDS[k].trueRelease);`));
  const printed = await run(`return Object.keys(CARDS).filter(k => CARDS[k].levels && CARDS[k].levels.length > 1);`);
  assert.deepEqual(printed.filter(id => O[id] && /\[Lv[0-9-]+\]《真界放》/.test((O[id].textJp || []).join(' ')) && !flag.has(id)), []);
});
