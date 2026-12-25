// Second reading of every complete card, by kind of clause (docs/reports/card-clauses-2026-12.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const T = (name, code, want) => test(name, async () => assert.deepEqual(await run(code), want));

T('"(Your Main Step)" summon symbols and discounts stop outside it', `const ids = ['BS23-046', 'BS24-014', '26RBS03-082', '26RBS03-083', '26RDB01-030', '26RSD02-009', '26RSD04-009', 'SD33-001', 'SD42-001'], bad = [];
  for (const id of ids) { const e = CARDS[id].effects.find(x => x.flag === 'SUMMON_SYMBOL' || x.flag === 'SUMMON_DISCOUNT'), c = Object.assign({}, e.if); delete c.oppDepleted;
    const at2 = (s, a) => { G.step = STEPS.indexOf(s); G.active = a; return !!fxIf(P, O, c, {}); };
    if (!at2('MAIN', 'player') || at2('ATTACK', 'player') || at2('ATTACK', 'opponent')) bad.push(id); } return bad;`, []);
T('SD33-001 costs one less in the own Main Step only', `at(P, 'SD33-001', 1); const g = mkInst(def({ families: ['God-King'], cost: 6 })); P.hand = [g]; const c = () => effCost(P, CARDS[g.id], g); const a = c(); G.step = STEPS.indexOf('ATTACK'); return c() - a;`, 1);
T('26RDB01-X06 LV2: blocking costs the whole two, also from the Field', `const r = []; const b = at(P, '26RDB01-X06', 2); G.step = STEPS.indexOf('ATTACK');
  for (const [res, extra] of [[1, 0], [2, 0], [1, 2]]) { O.spirits = []; O.reserve.n = res; O.reserve.soul = false; const s = put(O, plain, 1); if (extra) put(O, plain, 1 + extra); r.push(await payBlockTax(O, b, s)); } return r;`, [false, true, true]);
T('BS69-049 LV2: the Primordial Nexus counts in Soul State too', `const id = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && (CARDS[k].families || []).includes('Primordial')), c = CARDS['BS69-049'].effects.find(e => e.trigger === 'LEAVES').if, n = mkInst(id), r = [fxIf(P, O, c, {})]; P.soulState = [n]; r.push(fxIf(P, O, c, {})); P.soulState = []; P.nexus = [n]; r.push(fxIf(P, O, c, {})); return r;`, [false, true, true]);
T('BS73-CX02 / BS75-008 answer in the printed step only', `return ['BS73-CX02', 'BS75-008'].map(id => CARDS[id].effects.find(e => e.trigger === 'OWN_RETURNED' || e.flag === 'CORES_DRAW').if.step);`, ['ATTACK', 'ATTACK']);
T('a real summon reaches cards in the Hand, the Trash and the set Mirage', `const r = {}, spiritOf = f => def({ families: [f], cost: 5 });
  const go = async (zone, id, sub, trig = 'SUMMONED') => { P.hand = []; P.trash = []; P.spirits = []; P.nexus = []; P.mirage = null; P.soulState = []; P.reserve.n = 6; P.reserve.soul = false; G.turnNo += 2; const m = mkInst(id);
    if (zone === 'mirage') { m.mirage = true; P.mirage = m; } else P[zone].push(m); const c0 = P.count, x = put(P, sub); await fireFx(P, trig, x); await flushBursts(); return [P.hand.includes(m), P.spirits.includes(m), P.count - c0]; };
  r.hand5 = await go('hand', 'BS55-036', spiritOf('Plant Spirit')); r.other = await go('hand', 'BS55-036', spiritOf('Other'));
  G.step = STEPS.indexOf('ATTACK'); r.hand1 = await go('hand', 'BS69-026', spiritOf('Blade Beast')); G.step = STEPS.indexOf('MAIN'); r.main = await go('hand', 'BS69-026', spiritOf('Blade Beast'));
  const gs = def({}); CARDS[gs].name = 'God-Sechs'; r.trash = await go('trash', 'BSC48-021', gs); r.trashAdvent = await go('trash', 'BSC48-021', gs, 'ADVENT');
  r.mirage = (await go('mirage', 'BS74-027', spiritOf('Fungal Tree')))[2]; return r;`,
  { hand5: [false, true, 0], other: [true, false, 0], hand1: [false, true, 1], main: [true, false, 0], trash: [true, false, 0], trashAdvent: [true, false, 0], mirage: 1 });
T('an Advent is not a summon: BS42-RV009 stays silent, BS44-XX02 (summoned/advented) answers both, once per turn', `const n = at(P, 'BS44-XX02', 1), c0 = n.cores, x = put(P, def({ cost: 3 })); await fireFx(P, 'ADVENT', x); const a = n.cores - c0; await fireFx(P, 'SUMMONED', x); G.turnNo += 2; await fireFx(P, 'SUMMONED', put(P, def({ cost: 3 })));
  P.spirits = []; at(P, 'BS42-RV009', 1); const aa = def({}); CARDS[aa].name = 'ArcAngelia Test'; const y = put(P, aa), l0 = P.life; await fireFx(P, 'ADVENT', y); const b = P.life - l0; await fireFx(P, 'SUMMONED', y); return [a, n.cores - c0, b, P.life - l0];`, [1, 2, 0, 1]);
