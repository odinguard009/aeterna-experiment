// Random audit of complete cards, batch 1 (cards 1-25 of data/kb/card-sample.json). Expected values come from the official text, not from the card data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, decide) => assert.deepEqual(await run(code, decide), want);

test('BS26-046 lifts the condition of cost 7 Ultimates, reds the Ultimate symbols, draws 2 on a hit at LV4', async () => {
  await is(`const u7 = CARDS[def({ type: 'Ultimate', cost: 7, color: 'blue', summonIf: { ctrl: { n: 5, type: 'Spirit' } } })], u8 = CARDS[def({ type: 'Ultimate', cost: 8, color: 'blue', summonIf: { ctrl: { n: 5, type: 'Spirit' } } })], self = CARDS['BS26-046'];
    const a = [summonOK(P, self), summonOK(P, u7)]; put(P, plain); const b = summonOK(P, self); at(P, 'BS26-046', 1); return [...a, b, summonOK(P, u7), summonOK(P, u8)];`, [false, false, true, true, false]);
  await is(`const r = []; for (const [lv, cost] of [[1, 1], [2, 1], [2, 9]]) { O.deck = cards(5, def({ cost })); const me = at(P, 'BS26-046', lv); P.hand = []; await attack(me); r.push(P.hand.length); } return r;`, [0, 2, 0]);
});
test('26RCB01-022 swaps a ZEZTZ card for a draw, 2 after Form Change; destroys an exhausted cost 3 at LV2 only', async () => {
  await is(`const z = def({ families: ['ZEZTZ'] }), r = []; for (const [id, fc] of [[z, false], [z, true], [plain, false]]) { P.hand = cards(1, id); const me = at(P, '26RCB01-022', 1); await fireFx(P, 'SUMMONED', me, { viaFC: fc }); r.push([P.hand.length, P.deck[P.deck.length - 1].id === z]); P.deck = cards(20); } return r;`, [[1, true], [2, true], [1, false]]);
  await is(`const c3 = put(O, def({ cost: 3 })), c4 = put(O, def({ cost: 4 })), fresh = put(O, def({ cost: 1 })); c3.exhausted = c4.exhausted = true; await attack(at(P, '26RCB01-022', 1)); const a = on(O); await attack(at(P, '26RCB01-022', 2)); return [a, on(O), O.spirits.includes(c3)];`, [3, 2, false]);
});
test('BS06-102 gives 2 cores per attack that reduces the opposing Life, this turn only', async () => {
  await is(`const s = put(P, plain); await cast('BS06-102', 'main'); const hit = async () => { const n = P.reserve.n; G.battleNo = (G.battleNo || 0) + 1; turnGrantsOn(P, s); await fireFx(P, 'ALLY_LIFE_HIT', null, { attacker: s }); return P.reserve.n - n; }; const a = [await hit(), await hit()]; G.turnNo += 2; return [...a, await hit()];`, [2, 2, 0]);
  await is(`const s = put(P, plain); await cast('BS06-102', 'flash', s); return bpOf(s);`, 5000);
});
test('26RSD10-010 cores the Trash with 3 exhausted; LV2 answers an Abyssen death in the Attack Step', async () => {
  await is(`const r = []; for (const n of [2, 3]) { O.spirits = []; for (let i = 0; i < n; i++) put(O, plain).exhausted = true; P.trashCores.n = 0; await fireFx(P, 'SUMMONED', at(P, '26RSD10-010', 1), {}); r.push(P.trashCores.n); } return r;`, [0, 1]);
  await is(`const ab = def({ families: ['Abyssen'] }), r = []; for (const [lv, id, step, tired] of [[2, ab, 'ATTACK'], [1, ab, 'ATTACK'], [2, plain, 'ATTACK'], [2, ab, 'MAIN'], [2, ab, 'ATTACK', true]]) { P.nexus = []; O.spirits = []; const n = at(P, '26RSD10-010', lv), t = put(O, def({ cost: 4 })); n.exhausted = !!tired; G.step = STEPS.indexOf(step); await kill(P, put(P, id)); r.push(t.exhausted === true); } return r;`, [true, false, false, false, false]);
  await is(`P.nexus = []; const n = at(P, '26RSD10-010', 2), t = put(O, def({ cost: 5 })); G.step = STEPS.indexOf('ATTACK'); await kill(P, put(P, def({ families: ['Abyssen'] }))); return t.exhausted === true;`, false);
});
test('BS12-076 destroys the Brave and leaves the Spirit', async () => {
  await is(`const br = Object.keys(CARDS).find(k => CARDS[k].type === 'Brave' && !(CARDS[k].effects || []).length); const o = put(O, plain, 3), m = put(P, plain, 3); o.brave = mkInst(br); m.brave = mkInst(br); await cast('BS12-076', 'flash'); return [!!o.brave, !!m.brave, on(O), O.trash.filter(x => x.id === br).length];`, [false, true, 1, 1]);
});
test('26RSD10-002 trades a Hand card for a Swordish Token at LV2 only', async () => {
  await is(`const r = []; for (const [lv, h] of [[2, 1], [1, 1], [2, 0]]) { P.spirits = []; P.tokens = { '26RSD10-T001': 3 }; P.reserve.n = 3; P.hand = cards(h); const me = at(P, '26RSD10-002', lv); await kill(P, me); r.push([P.spirits.map(x => CARDS[x.id].name), P.hand.length]); } return r;`, [[['Swordish'], 0], [[], 1], [[], 0]]);
});
test('BSC42-007 summons a Purple cost 5-7 from the Trash; LV2 attack draws and takes a core with a Purple Spirit', async () => {
  await is(`const r = []; for (const o of [{ cost: 5, color: 'purple' }, { cost: 7, color: 'purple' }, { cost: 4, color: 'purple' }, { cost: 8, color: 'purple' }, { cost: 5, color: 'red' }]) { P.spirits = []; P.trash = cards(1, def(o)); P.reserve.n = 5; await kill(P, at(P, 'BSC42-007', 1)); r.push(on(P)); } return r;`, [1, 1, 0, 0, 0]);
  await is(`const r = []; for (const [lv, purple] of [[2, true], [2, false], [1, true]]) { P.spirits = []; O.spirits = []; P.hand = []; O.reserve.n = 0; const t = put(O, plain, 3); if (purple) put(P, def({ color: 'purple' })); await attack(at(P, 'BSC42-007', lv)); r.push([P.hand.length, t.cores, O.reserve.n]); } return r;`, [[1, 2, 1], [1, 3, 0], [0, 3, 0]]);
});
test('26RBS03-090 exhausts a one-core Spirit, not a two-core one', async () => {
  await is(`const two = put(O, plain, 2), own = put(P, plain, 1); await cast('26RBS03-090', 'flash'); const a = !!two.exhausted; const one = put(O, plain, 1); await cast('26RBS03-090', 'flash'); return [a, !!two.exhausted, !!one.exhausted, !!own.exhausted];`, [false, false, true, false]);
});
test('BS19-086 refreshes own Green at the End Step; a Winged Beast attack exhausts one at LV2', async () => {
  await is(`at(P, 'BS19-086', 1); const g = put(P, def({ color: 'green' })), r = put(P, plain), o = put(O, def({ color: 'green' })); g.exhausted = r.exhausted = o.exhausted = true; await fireFx(P, 'END_STEP', null, {}); return [!!g.exhausted, !!r.exhausted, !!o.exhausted];`, [false, true, true]);
  await is(`const wb = def({ families: ['Winged Beast'] }), r = []; for (const [lv, id] of [[2, wb], [1, wb], [2, plain]]) { P.nexus = []; O.spirits = []; at(P, 'BS19-086', lv); const t = put(O, plain), s = put(P, id); G.step = STEPS.indexOf('ATTACK'); G.attacker = s; await fireFx(P, 'ALLY_ATTACKS', s, { attacker: s }); r.push(!!t.exhausted); } return r;`, [true, false, false]);
});
test('BS74-010 burst clears 12000 BP or less, draws only when something died, summons itself', async () => {
  await is(`const r = []; for (const bp of [12000, 13000]) { P.spirits = []; O.spirits = []; P.hand = []; P.reserve.n = 5; const b = mkInst('BS74-010'); P.burst = b; put(O, def({ bp })); await maybeBurst(P, 'OPP_SUMMON_FX', {}); r.push([on(O), P.hand.length, P.spirits.some(x => x.id === 'BS74-010')]); } return r;`, [[0, 2, true], [1, 0, true]]);
});
test('BS74-010 LV2 with Contractor Ometeotl: no opposing effect ends the Attack Step, whoever attacks', async () => {
  await is(`const om = Object.keys(CARDS).find(k => CARDS[k].name.includes('Contractor Ometeotl')); const s = put(P, plain), u = put(P, def({ type: 'Ultimate' })); at(P, 'BS74-010', 2); G.step = STEPS.indexOf('ATTACK'); const lock = a => { G.attacker = a; return !!endAttackLocked(O, null); }; const a = lock(s); put(P, om, 3); return [a, lock(s), lock(u)];`, [false, true, true]);
});
test('BS06-060 exhausts itself; opposing summons arrive exhausted while it is exhausted at LV2', async () => {
  await is(`const r = []; for (const [lv, ex] of [[2, true], [1, true], [2, false]]) { P.spirits = []; const me = at(P, 'BS06-060', lv); await fireFx(P, 'SUMMONED', me, {}); const self = !!me.exhausted; me.exhausted = ex; r.push([self, flagActive(O, 'SUMMON_EXHAUSTED', put(O, plain)), flagActive(P, 'SUMMON_EXHAUSTED', put(P, plain))]); } return r;`, [[true, true, false], [true, false, false], [true, false, false]]);
});
test('BSC22-091 gives own White Spirits +5000 at LV2', async () => {
  await is(`const w = def({ color: 'white' }); const r = []; for (const lv of [1, 2]) { P.spirits = []; at(P, 'BSC22-091', lv); r.push([bpOf(put(P, w)), bpOf(put(P, plain)), bpOf(put(O, w))]); } return r;`, [[2000, 2000, 2000], [7000, 2000, 2000]]);
});
test('26RBS01-005 has Clash at LV2 only', async () => {
  await is(`return [1, 2].map(lv => { const me = at(P, '26RBS01-005', lv); G.attacker = me; return !!flagActive(P, 'MUST_BLOCK', me); });`, [false, true]);
});
test('BS33-083 destroys one Spirit each of cost 0, 3 and 5 and cores the Reserve', async () => {
  await is(`for (const cost of [0, 0, 3, 3, 3, 5, 4]) put(O, def({ cost })); await cast('BS33-083', 'flash'); return [O.spirits.map(x => CARDS[x.id].cost).sort(), P.reserve.n];`, [[0, 3, 3, 4], 3]);
});
test('BS39-052 never exhausts, cannot attack or block alone, returns an exhausted Spirit, cores its host', async () => {
  await is(`const me = put(P, 'BS39-052', 1); me.exhausted = true; const a = [!!me.exhausted, cantAttack(P, me), canBlockState(P, me)]; const fresh = put(O, plain), tired = put(O, plain); tired.exhausted = true; await fireFx(P, 'SUMMONED', me, {}); return [...a, O.spirits.includes(fresh), O.spirits.includes(tired), O.hand.length];`, [false, true, false, true, false, 1]);
  await is(`const s = put(P, def({ cost: 6 }), 2), b = put(P, 'BS39-052', 0); combineBrave(P, b, s); await attack(s); return [s.brave === b, s.cores];`, [true, 3]);
});
test('BS30-051 lifts Fusion Beast conditions, blues Blue Ultimates, returns 2 Nexuses on a hit at LV4', async () => {
  await is(`const mk = f => CARDS[def({ type: 'Ultimate', cost: 9, families: [f], summonIf: { ctrl: { n: 5, type: 'Spirit' } } })]; const fb = mk('Fusion Beast'), other = mk('Sample'), self = CARDS['BS30-051']; const a = summonOK(P, self); at(P, 'BS30-051', 1); return [a, summonOK(P, fb), summonOK(P, other)];`, [false, true, false]);
  await is(`const nx = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus'), r = []; for (const [lv, cost] of [[1, 1], [2, 1], [2, 9]]) { O.deck = cards(5, def({ cost })); P.trash = cards(3, nx); P.hand = []; await attack(at(P, 'BS30-051', lv)); r.push(P.hand.length); } return r;`, [0, 2, 0]);
});
test('26RCB01-026 takes a RYUKI Spirit with another name from the top 3', async () => {
  await is(`const good = def({ families: ['RYUKI'] }), same = '26RCB01-026', mag = Object.keys(CARDS).find(k => CARDS[k].type === 'Magic'), r = []; for (const top of [[plain, good, plain], [same, plain, mag], [plain, plain, plain, good]]) { P.hand = []; P.deck = top.map(mkInst0 => mkInst(mkInst0)).concat(cards(5)); const n = P.deck.length; await fireFx(P, 'SUMMONED', at(P, '26RCB01-026', 1), {}); r.push([P.hand.map(x => x.id === good), n - P.deck.length]); } return r;`, [[[true], 1], [[], 0], [[], 0]]);
});
test('BS04-114 trades own Nexuses for opposing Spirits, only with an own two-symbol Spirit (not an Ultimate)', async () => {
  await is(`const nx = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && !(CARDS[k].effects || []).length), r = []; for (const o of [{ symbols: 2 }, { symbols: 1 }, { type: 'Ultimate', symbols: 2 }]) { P.spirits = []; P.nexus = []; O.spirits = []; put(P, def(o)); put(P, nx, 0); put(P, nx, 0); put(O, plain); put(O, plain); put(O, plain); await cast('BS04-114', 'main'); r.push([P.nexus.length, on(O)]); } return r;`, [[0, 1], [2, 3], [2, 3]]);
  await is(`const s = put(P, def({ symbols: 2 })); await cast('BS04-114', 'flash', s); return bpOf(s);`, 7000);
});
test('BS74-049 cores its Spirits per 2 opposing Hand cards, returns one with 2+, once a turn, only with Contractor Mitra', async () => {
  await is(`const mi = Object.keys(CARDS).find(k => CARDS[k].name.includes('Contractor Mitra')), r = []; for (const [n, c] of [[4, true], [3, true], [4, false]]) { P.onceUsed = {}; G.turnNo++; P.spirits = []; P.nexus = []; O.spirits = []; O.hand = cards(n); put(O, plain); if (c) put(P, mi, 2); const me = at(P, 'BS74-049', 1); const total = () => P.spirits.reduce((s, x) => s + x.cores, 0); const t0 = total(); await fireFx(P, 'SUMMONED', me, {}); r.push([total() - t0, on(O)]); if (n === 4 && c) { put(O, plain); const me2 = at(P, 'BS74-049', 1), t1 = total(); await fireFx(P, 'SUMMONED', me2, {}); r.push([total() - t1, on(O)]); } } return r;`, [[2, 0], [0, 1], [1, 1], [0, 1]]);
  await is(`P.reserve.n = 5; P.burst = mkInst('BS74-049'); await maybeBurst(P, 'OPP_HAND_UP', {}); return P.spirits.map(x => x.id);`, ['BS74-049']);
});
test('SD19-007 destroys 3000 BP or less when it attacks or blocks and draws with an Ultimate', async () => {
  await is(`const r = []; for (const [bp, ult] of [[3000, true], [3000, false], [4000, true]]) { P.spirits = []; O.spirits = []; P.hand = []; put(O, def({ bp })); if (ult) put(P, def({ type: 'Ultimate' })); await attack(at(P, 'SD19-007', 1)); r.push([on(O), P.hand.length]); } return r;`, [[0, 1], [0, 0], [1, 1]]);
});
test('BS01-107 draws when the own Life is reduced and cores the Reserve at LV2', async () => {
  await is(`const r = []; for (const lv of [1, 2]) { P.nexus = []; P.hand = []; P.reserve.n = 0; at(P, 'BS01-107', lv); await fireFx(P, 'OWN_LIFE_HIT', null, { attacker: put(O, plain), byOpp: true }); r.push([P.hand.length, P.reserve.n]); } return r;`, [[1, 0], [1, 1]]);
});
test('BS76-060 counts up and destroys a Nexus whose own effects stay silent', async () => {
  await is(`const nx = def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }], effects: [{ trigger: 'DESTROYED', actions: [{ do: 'DRAW', n: 1 }] }] }); put(O, nx, 0); P.count = 0; await fireFx(P, 'SUMMONED', put(P, 'BS76-060', 1), {}); await flushBursts(); return [P.count, O.nexus.length, O.hand.length];`, [1, 0, 0]);
});
test('BS76-060 on a Brahma Nexus sends a Rig Avatar Dragon for 3 cores in the Attack Step', async () => {
  await is(`const br = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Contractor Brahma')); P.tokens = { 'SD69-TOKEN-RAD': 3 }; P.reserve.n = 3; const n = put(P, br, 3); n.brave = mkInst('BS76-060'); G.step = STEPS.indexOf('ATTACK'); const b = activatable(P, n, 'FLASH').map(x => x.idx).filter(i => i >= 100); n.cores = 2; const c = activatable(P, n, 'FLASH').map(x => x.idx).filter(i => i >= 100).length; n.cores = 3; await activateFx(P, n, b[0]); return [b.length, c, n.cores, P.spirits.map(x => CARDS[x.id].name)];`, [1, 0, 0, ['Rig Avatar Dragon']]);
});
test('BS01-138 discards the Hand and draws the opposing count', async () => {
  await is(`P.hand = cards(4); O.hand = cards(2); await cast('BS01-138', 'main'); const s = put(P, plain); const h = P.hand.length; await cast('BS01-138', 'flash', s); return [h, P.trash.length >= 5, bpOf(s)];`, [2, true, 5000]);
});
test('BS09-003 gains 2000 attacking; LV2 gives two-colour reducers 2000 in the own Attack Step', async () => {
  await is(`const two = def({ reduction: { red: 1, blue: 1 } }); const r = []; for (const [lv, step, act] of [[2, 'ATTACK', 'player'], [1, 'ATTACK', 'player'], [2, 'MAIN', 'player'], [2, 'ATTACK', 'opponent']]) { P.spirits = []; at(P, 'BS09-003', lv); G.step = STEPS.indexOf(step); G.active = act; r.push([bpOf(put(P, two)), bpOf(put(P, plain))]); } G.active = 'player'; const me = at(P, 'BS09-003', 1); const b = bpOf(me); await attack(me); r.push(bpOf(me) - b); return r;`, [[4000, 2000], [2000, 2000], [2000, 2000], [2000, 2000], 2000]);
});
test('BS26-079 stops Life loss from Brave Spirits only', async () => {
  await is(`const r = []; for (const braved of [true, false]) { P.spirits = []; const s = put(O, plain, 3); if (braved) s.brave = mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Brave' && !(CARDS[k].effects || []).length)); P.life = 5; await cast('BS26-079', 'flash'); G.active = 'opponent'; G.step = STEPS.indexOf('ATTACK'); await doBattle('opponent', s); r.push(5 - P.life); } return r;`, [0, 1]);
});
test('SD19-007 and BS33-083 name Spirits: an opposing Ultimate is not hit', async () => {
  await is(`const u = put(O, def({ type: 'Ultimate', cost: 3, bp: 1000 })); await cast('BS33-083', 'flash'); const a = on(O); await attack(at(P, 'SD19-007', 1)); return [a, on(O)];`, [1, 1]);
});
test('26RSD10-010 counts exhausted Spirits, not Ultimates', async () => {
  await is(`for (let i = 0; i < 3; i++) put(O, def({ type: 'Ultimate' })).exhausted = true; P.trashCores.n = 0; await fireFx(P, 'SUMMONED', at(P, '26RSD10-010', 1), {}); return P.trashCores.n;`, 0);
});
