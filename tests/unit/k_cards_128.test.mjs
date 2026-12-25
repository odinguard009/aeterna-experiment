// v0.279: the "when not blocked" trigger (ALLY_UNBLOCKED), "X"-named effects (keyword '~X') and the cards they opened. Card text: official Japanese card list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, msg) => assert.deepEqual(await run(code), want, msg);
const BATTLE = `const fight = async (a, blk = true) => { G.step = STEPS.indexOf('ATTACK'); G.active = 'player'; if (!blk) for (const s of O.spirits) s.exhausted = true; await doBattle('player', a); return O.life; };
  const tall = def({ bp: 900000 }), wall = lv => { const id = def({ bp: 900000 }); CARDS[id].levels = [1, 2, 3].map(n => ({ lv: n, cores: n, bp: 900000 })); return put(O, id, lv); };
  const kin = () => put(P, 'BS68-CX03', 1);`;

test('K-2014 ALLY_UNBLOCKED: answers when no block is declared, also when the attack cannot reduce Life; not when blocked', async () => {
  await is(BATTLE + `const r = []; for (const [blk, shield] of [[false, false], [false, true], [true, false]]) { P.spirits = []; O.spirits = []; O.life = 5; P.life = 3; const a = at(P, 'BS68-047', 3); if (blk) { put(O, def({ bp: 1000 })); a.ultraB = (G.battleNo || 0) + 1; }
    O.symShield = shield ? { turn: G.turnNo, ge: 0 } : null; const d = P.hand.length; await fight(a); r.push([P.life, O.life, P.hand.length - d]); } return r;`,
    [[4, 4, 0], [4, 5, 0], [3, 5, 1]]);
});

test('K-2015 "Holy Life"-named effects: Ultra Holy Life counts for keyword ~Holy Life, not for Holy Life', async () => {
  await is(`return ['BS69-052', 'BS68-047', 'BS69-X07', 'BS09-064'].map(k => [cardHasKeyword(CARDS[k], 'Holy Life'), cardHasKeyword(CARDS[k], '~Holy Life')]);`, [[true, true], [false, true], [false, true], [false, false]]);
});

test('K-2016 BSC45-067 all Holy Life-named Spirits cannot be blocked by LV2/LV3 Spirits; LV1 can block; other Spirits are not covered', async () => {
  await is(BATTLE + `const r = []; for (const [id, lv] of [['BS68-047', 2], ['BS68-047', 1], [plain, 2]]) { P.spirits = []; O.spirits = []; P.noBlockTurn = null; const s = at(P, 'BSC45-067', 2); G.step = STEPS.indexOf('ATTACK'); await fireFx(P, 'START_ATTACK', null, {}); const a = put(P, id), w = wall(lv); r.push(noBlockLv(P, a, w)); } return r;`, [true, false, false]);
});

test('K-2017 BS68-054 one Puppet Beast Spirit can only be blocked by LV2 Spirits; the mark stays when the source leaves', async () => {
  await is(BATTLE + `const s = at(P, 'BS68-054', 2); G.step = STEPS.indexOf('ATTACK'); await fireFx(P, 'START_ATTACK', null, {}); const w = [1, 2, 3].map(wall); const r = w.map(x => noBlockLv(P, s, x)); G.turnNo++; return [r, noBlockLv(P, s, w[0])];`, [[true, false, true], false]);
});

test('K-2018 BSC45-070 Braver Spirits cannot be blocked by LV1 Spirits only while it is LV2+ in your own Attack Step', async () => {
  await is(BATTLE + `const s = at(P, 'BSC45-070', 2), b = put(P, 'BS07-005'), n = put(P, plain), w = wall(1), w2 = wall(2); G.step = STEPS.indexOf('ATTACK'); const r = [noBlockLv(P, b, w), noBlockLv(P, b, w2), noBlockLv(P, n, w)]; s.cores = 1; r.push(noBlockLv(P, b, w)); return r;`, [true, false, false, false]);
});

test('K-2019 Contract Advent onto a purple/yellow "Braver" (BSC45-070): not onto a red one or a Spirit without the name', async () => {
  await is(`P.reserve.soul = true; const h = mkInst('BSC45-070'); P.hand = [h]; const L = ['BS07-041', 'BS07-014', 'BS07-005', plain].map(k => { const x = put(P, k, 3); return x; }); G.step = STEPS.indexOf('ATTACK'); return L.map(x => contractAdventTargets(P, h, 'flash').includes(x));`, [true, true, false, false]);
});

test('K-2020 BS69-046 draws from the deckbottom: one card, two when it was summoned by Manifest', async () => {
  await is(`const r = []; for (const m of [false, true]) { P.hand = []; const s = at(P, 'BS69-046', 1); if (m) s.viaKind = 'mani'; await fireFx(P, 'SUMMONED', s, {}); r.push(P.hand.length); } return r;`, [1, 2]);
});

test('K-2021 BS69-050 is unaffected during this battle only, with the opposing Life at two/three and Kinich-Ahau', async () => {
  await is(BATTLE + `const r = []; for (const [l, k] of [[3, 1], [4, 1], [2, 0]]) { P.onceUsed = {}; P.spirits = []; P.nexus = []; O.life = l; if (k) kin(); const s = at(P, 'BS69-050', 1), c = P.count; await attack(s); r.push([P.count - c, fxImmune(P, s, { p: O, src: put(O, plain) })]); } P.onceUsed = {}; P.nexus = []; kin(); O.life = 3; const s = at(P, 'BS69-050', 1); O.spirits = []; await fight(s); r.push(fxImmune(P, s, { p: O, src: put(O, plain) })); return r;`,
    [[1, true], [1, false], [1, false], false]);
});

test('K-2022 BS71-047 -5000 BP: at 0 BP the target goes to the deckbottom and you draw one from yours; no draw when it lives; needs Life 3', async () => {
  await is(`const r = []; for (const [bp, l] of [[4000, 3], [9000, 3], [4000, 2]]) { O.spirits = []; P.hand = []; P.life = l; const d = O.deck.length; put(O, def({ bp })); await fireFx(P, 'SUMMONED', at(P, 'BS71-047', 1), {}); r.push([on(O), O.deck.length - d, P.hand.length]); } return r;`, [[0, 1, 1], [1, 0, 0], [1, 0, 0]]);
});

test('K-2023 BS68-058 Burst: summons itself, then returns one LV1, one LV3 and one LV5 card; LV2 stays', async () => {
  await is(BATTLE + `const w = [1, 2, 3, 1].map(wall); const u = Object.keys(CARDS).find(k => CARDS[k].type === 'Ultimate' && CARDS[k].levels.length === 3 && !(CARDS[k].effects || []).length); const x = at(O, u, 3); if (lvNo(x) !== 5) return 'level ' + lvNo(x); const s = mkInst('BS68-058'); await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: CARDS['BS68-058'].burst.actions.slice(1) }); return [O.spirits.includes(x), O.spirits.map(lvNo).sort()];`, [false, [1, 2]]);
});

test('K-2024 BS68-051 set Mirage: a Holy Life-named attack draws and stops every LV1 opposing Nexus during this battle only', async () => {
  await is(BATTLE + `kin(); const m = mkInst('BS68-051'); m.mirage = true; P.mirage = m; const nx = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && (CARDS[k].effects || []).some(e => e.lv && e.lv.includes(1) && e.lv.includes(2)) && CARDS[k].levels.length > 1 && CARDS[k].levels[1].cores > 0 && !(CARDS[k].families || []).includes('Grandwalker'));
    const n1 = at(O, nx, 1), n2 = at(O, nx, 2), a = at(P, 'BS68-047', 1); O.spirits = []; const bef = [fxEntries(n1).length > 0]; P.hand = []; G.step = STEPS.indexOf('ATTACK'); G.battleNo = 9; G.attacker = a; await fireFx(P, 'ALLY_ATTACKS', a, { attacker: a }); const mid = [P.hand.length, fxEntries(n1).length, fxEntries(n2).length > 0]; G.attacker = null; return [bef, mid, fxEntries(n1).length > 0];`, [[true], [1, 0, true], true]);
});

test('K-2025 BSC46-036 an unblocked Diva Marika is Cost 3 during that battle; another Diva is not', async () => {
  await is(`const s = at(P, 'BSC46-036', 2), o = put(P, 'BSC43-014', 1); G.step = STEPS.indexOf('ATTACK'); const c = x => ccost(CARDS[x.id], x); const r = []; for (const x of [s, o]) { G.battleNo = (G.battleNo || 0) + 1; G.attacker = x; await fireFx(P, 'ALLY_UNBLOCKED', null, { attacker: x, subject: x }); r.push(c(x)); G.attacker = null; r.push(c(x)); } return r;`, [3, 8, 6, 6]);
});

test('K-2026 CB31-RV002 from the Hand when a Kamen Spirit is not blocked, for one cost; Clock Up lets only Clock Up-named Spirits block', async () => {
  await is(BATTLE + `P.reserve.n = 5; P.hand = [mkInst('CB31-RV002')]; const a = put(P, 'CB09-009'); await fight(a); const inPlay = P.spirits.some(x => x.id === 'CB31-RV002'), left = P.reserve.n;
    P.spirits = []; O.spirits = []; const s = at(P, 'CB31-RV002', 1); s.soul = true; await attack(s); const v = put(O, plain), k = put(O, 'CB09-X01'); return [inPlay, left < 5, s.soul, blockedByMark(s, v), blockedByMark(s, k)];`, [true, true, false, true, false]);
});

test('K-2027 CB34-044 returns every opposing Nexus with DGP; without it none', async () => {
  await is(`const dgp = Object.keys(CARDS).find(k => /^DGP/.test(CARDS[k].name) && CARDS[k].type === 'Nexus'), r = []; for (const y of [0, 1]) { P.nexus = []; O.nexus = []; put(O, 'BS68-CX03'); put(O, 'BS26-064'); if (y) put(P, dgp); if (O.nexus.length !== 2) return O.nexus.length; const s = at(P, 'CB34-044', 1); await fireFx(P, 'ADVENT', s, {}); r.push(O.nexus.length); } return r;`, [2, 0]);
});

test('K-2028 BSC45-055 neither Life falls to the attack of a Cost 4 or less Spirit; Cost 5 does', async () => {
  await is(BATTLE + `const r = []; for (const side of ['P', 'O']) for (const cost of [4, 5]) { P.spirits = []; O.spirits = []; O.life = 5; const b = at(side === 'P' ? P : O, 'BSC45-055', 1); b.exhausted = true; r.push(await fight(put(P, def({ cost })))); } return r;`, [5, 4, 5, 4]);
});

test('K-2029 BSC45-082 Great Assault 2: twice per turn, five cards from the opposing deck each time', async () => {
  await is(`put(P, 'BS68-CX03'); put(P, 'BS68-CX03'); put(P, 'BS68-CX03'); const s = at(P, 'BSC45-082', 2), d = O.deck.length, r = []; for (let i = 0; i < 3; i++) { s.exhausted = true; await attack(s); r.push([s.exhausted, d - O.deck.length]); } return r;`, [[false, 5], [false, 10], [true, 10]]);
});

test('K-2030 BSC45-027 a core per LV (Nexus cores too) and one exhausted Spirit destroyed for each Braver Spirit', async () => {
  await is(`const s = at(P, 'BSC45-027', 2); put(P, 'BS07-005'); const L = [1, 2, 3].map(() => { const x = put(O, plain, 4); x.exhausted = true; return x; }); put(O, plain, 4); const t = () => O.spirits.reduce((n, x) => n + x.cores, 0); await attack(s); return [on(O), O.reserve.n];`, [2, 10]);
});

test('K-2031 BS69-024 deploys a Hermes Nexus from the Hand; a Spirit named Hermes is not summoned', async () => {
  await is(`const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && /Hermes/.test(CARDS[k].name)), nx = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && /Hermes/.test(CARDS[k].name)), r = []; for (const k of [sp, nx]) { P.hand = [mkInst(k)]; P.spirits = []; P.nexus = []; await fireFx(P, 'SUMMONED', at(P, 'BS69-024', 1), {}); r.push(P.hand.length); } return r;`, [1, 0]);
});

test('K-2032 PC09-X03 swaps with a Cost 4/7 Shinjou Hinaki and returns two Luminas Spirits; not with a plain Spirit', async () => {
  await is(`const hi = Object.keys(CARDS).find(k => k !== 'PC09-X03' && CARDS[k].type === 'Spirit' && /Shinjou Hinaki/.test(CARDS[k].name) && CARDS[k].cost === 4), lu = Object.keys(CARDS).filter(k => CARDS[k].type === 'Spirit' && fxMatch(CARDS[k], { team: 'Luminas' })).slice(0, 2); const r = [];
    for (const k of [plain, hi]) { P.spirits = []; P.trash = lu.map(x => mkInst(x)); const h = mkInst('PC09-X03'); P.hand = [h]; const t = put(P, k, 2); r.push(accelOK(P, h, 0, 'MAIN')); if (r[r.length - 1]) { await useAccel(P, h, 0, null, 'MAIN'); r.push([P.spirits[0].id, P.spirits[0].cores, P.hand.length, P.trash.length]); } } return r;`, [false, true, ['PC09-X03', 2, 3, 0]]);
});

test('K-2033 Advent printed (Either Attack Step) is not usable in the Main Step; (Your Turn) is', async () => {
  await is(`P.reserve.soul = true; P.count = 9; const r = []; for (const [k, t] of [['BSC45-070', 'BS07-041'], ['CB31-005', 'CB09-009']]) { const h = mkInst(k), x = put(P, t, 3); P.hand = [h]; for (const [st, w] of [['MAIN', 'main'], ['ATTACK', 'flash']]) { G.step = STEPS.indexOf(st); r.push(contractAdventTargets(P, h, w).includes(x)); } } return r;`, [false, true, true, true]);
});

test('K-2034 a Brave effect "when this Spirit is destroyed / leaves the Field" runs although the Brave is taken off first (BS21-057, BSC49-058); not in the opposing turn when the text says (Your Turn)', async () => {
  await is(`const r = []; for (const [b, turn] of [['BS21-057', 'player'], ['BSC49-058', 'player'], ['BSC49-058', 'opponent']]) { P.spirits = []; O.spirits = []; G.active = turn; const h = put(P, 'BS60-008', 3); h.brave = mkInst(b); put(O, plain, 2); put(O, plain, 2); G.fxBy = O.key; removeSpirit(P, h, 'destroyed', true); await flushBursts(); G.fxBy = null; r.push([O.spirits.length, O.spirits.filter(x => x.exhausted).length]); } return r;`, [[2, 2], [1, 0], [2, 0]]);
});

test('K-2035 a condition before the first sentence also gates the sentence after "then" (official Q&A BS64-088): BS76-028, BS69-028', async () => {
  await is(`const gn = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && fxMatch(CARDS[k], { family: ['Flag'], color: 'green' })), hm = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Contractor Hermes')), r = [];
    for (const nx of [null, gn]) { P.spirits = []; P.nexus = []; if (nx) put(P, nx); const s = at(P, 'BS76-028', 1), n = s.cores; await fireFx(P, 'SUMMONED', s, {}); r.push(s.cores - n); }
    for (const nx of [null, hm]) { P.spirits = []; P.nexus = []; if (nx) put(P, nx); O.trash = [mkInst(plain), mkInst(plain)]; await fireFx(P, 'SUMMONED', at(P, 'BS69-028', 1), {}); r.push(O.trash.length); } return r;`, [0, 1, 2, 0]);
});

test('K-2036 BS69-002 lets an ally attack an opposing Ultimate too', async () => {
  await is(`put(P, 'BS69-068'); const a = at(P, 'BS69-002', 2), u = put(O, Object.keys(CARDS).find(k => CARDS[k].type === 'Ultimate'), 5); u.exhausted = true; G.attacker = a; await fireFx(P, 'ALLY_ATTACKS', null, { attacker: a, subject: a }); const t = !!(a.atkT && a.atkT.s === u); G.attacker = null; return t;`, true);
});
