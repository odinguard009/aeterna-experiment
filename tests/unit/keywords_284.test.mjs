// Keyword readiness (v0.284.0, owner: "the platform first"): each keyword of the older sets is proven on one real complete card: it acts when it should and stays silent when it should not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const T = (n, code, want, decide) => test(n, async () => assert.deepEqual(await run(code, decide), want));

T('KW01 Super Evolution (CB02-013): this Spirit goes to the Hand, a Purple Ultimate family Spirit comes free; without one nothing moves', `
  const big = def({ color: 'purple', families: ['Ultimate'], cost: 6 }), red = def({ color: 'red', families: ['Ultimate'], cost: 6 });
  const a = at(P, 'CB02-013', 1); P.hand = cards(1, red); await attack(a); const no = P.spirits.includes(a);
  P.hand.push(mkInst(big)); await attack(a); return [no, P.spirits.map(s => s.id === big), P.hand.map(h => h.id === 'CB02-013'), P.spirits[0].cores];`, [true, [true], [false, true], 1]);
T('KW02 Evolution (CB02-002 Lv2) works at the start of the Attack Step only from Lv2', `
  const ch = def({ color: 'red', families: ['Champion'], cost: 4 }); P.hand = cards(1, ch); G.step = STEPS.indexOf('ATTACK');
  const a = at(P, 'CB02-002', 1); await fireFx(P, 'START_ATTACK', null, {}); const lv1 = P.spirits[0] === a; a.cores = CARDS['CB02-002'].levels[1].cores;
  await fireFx(P, 'START_ATTACK', null, {}); return [lv1, P.spirits.map(s => s.id === ch), P.hand.map(h => h.id)];`, [true, [true], ['CB02-002']]);
T('KW03 Armor Evolution (CB05-025): returns a Rookie and pays 1, also with the cores of that Rookie; no Rookie, no summon', `
  const rk = def({ families: ['Rookie'] }), me = mkInst('CB05-025'); P.hand = [me]; const e = CARDS['CB05-025'].effects[0], c = { p: P, opp: O, src: me, ctx: {} };
  put(P, plain, 3); const no = actCan(c, e.actions[0]); const r = put(P, rk, 2); P.spirits[0].cores = 1; const yes = actCan(c, e.actions[0]); await runActions(c, e, 'ACTIVATE');
  return [no, yes, P.spirits.map(s => s.id === 'CB05-025'), P.hand.map(h => h.id === rk), P.trashCores.n];`, [false, true, [false, true], [true], 1]);
T('KW04 True-Clash (BSC19-009) binds Ultimates, Clash (BS07-004) does not', `
  const a = at(P, 'BSC19-009', 1), b = at(P, 'BS07-004', 1), q = s => flagActive(P, 'MUST_BLOCK', s, (e, h) => !!h && clashBindsUlt(h.id)); return [q(a), q(b), flagActive(P, 'MUST_BLOCK', b)];`, [true, false, true]);
T('KW05 A.T. Field (SD62-001): while attacking or blocking only a Spirit with the Soul Core reaches it', `
  const a = at(P, 'SD62-001', 1), s = put(O, plain), q = () => fxImmune(P, a, { p: O, src: s }), m = mkInst('BS01-129');
  const idle = q(); G.attacker = a; const atk = q(), mag = fxImmune(P, a, { p: O, src: m }); s.soul = true; const soul = q(); s.soul = false; G.attacker = null; G.blocker = a; return [idle, atk, mag, soul, q()];`, [false, true, true, false, true]);
T('KW06 A.T. Field card (SD62-001 Lv3): the end of an "Evangelion" battle draws, another Spirit does not', `
  const a = at(P, 'SD62-001', 3), o = put(P, plain); G.step = STEPS.indexOf('ATTACK'); await fireFx(P, 'ALLY_BATTLE_END', null, { subject: o }); const n0 = P.hand.length; await fireFx(P, 'ALLY_BATTLE_END', null, { subject: a }); return [n0, P.hand.length];`, [0, 1]);
T('KW07 Friend (BSC28-036): a Diva of cost 3/5/7 comes exhausted, another card is discarded', `
  const d5 = def({ families: ['Diva'], cost: 5 }), d4 = def({ families: ['Diva'], cost: 4 }), a = at(P, 'BSC28-036', 1); P.reserve.n = 2;
  P.deck.unshift(mkInst(d4)); await attack(a); const no = [on(P), P.trash.length]; P.deck.unshift(mkInst(d5)); await attack(a); return [no, on(P), P.spirits[1].exhausted, P.trash.length];`, [[1, 1], 2, true, 1]);
T('KW08 My Unit (BSC23-031): one other refreshed Diva refreshes it, once per turn; an exhausted one or none does not', `
  const dv = def({ families: ['Diva'] }), a = at(P, 'BSC23-031', 1), d = put(P, dv); a.exhausted = d.exhausted = true; await attack(a); const no = a.exhausted; d.exhausted = false; await attack(a); const yes = a.exhausted; a.exhausted = true; await attack(a); return [no, yes, a.exhausted, d.exhausted];`, [true, false, true, false]);
T('KW09 Catalyze (BS34-014 Lv2): the Soul Core opens a Purple Soul Burst; a normal Burst or another colour stays set and keeps the Soul Core', `
  const B = (color, s) => { const id = def({ color }); CARDS[id].burst = { when: 'LIFE_DECREASE', actions: [{ do: 'DRAW', n: 2 }] }; CARDS[id].desc = '{{Burst|' + (s ? 's|' : '') + 'After your Life is reduced}} Draw two cards.'; return mkInst(id); };
  const a = at(P, 'BS34-014', 2); a.soul = true; P.reserve.soul = false; const out = [];
  for (const b of [B('purple', false), B('red', true), B('purple', true)]) { P.burst = b; await attack(a); out.push([P.burst === b, a.soul, P.hand.length]); } return out;`, [[true, true, 0], [true, true, 0], [false, false, 2]]);
T('KW10 Catalyze on a Brave (BS32-057): any colour, and the Burst knows it came by Catalyze', `
  const id = def({ color: 'green' }); CARDS[id].burst = { when: 'LIFE_DECREASE', actions: [{ do: 'DRAW', n: 1 }, { do: 'DRAW', n: 1, if: { viaCatalyze: true } }] }; CARDS[id].desc = '{{Burst|s|After your Life is reduced}} Draw.';
  const h = put(P, plain); h.brave = mkInst('BS32-057'); await attack(h); const none = P.hand.length; h.soul = true; P.reserve.soul = false; P.burst = mkInst(id); await attack(h); return [none, P.hand.length];`, [0, 2]);
T('KW11 Double Ultimate Trigger (BS30-046): +5000 BP per hit, two hits also refresh it', `
  const lo = def({ cost: 1 }), hi = def({ cost: 9 }), out = []; for (const L of [[hi, hi], [lo, hi], [lo, lo]]) { P.spirits = []; const u = at(P, 'BS30-046', 1); u.exhausted = true; O.deck = [...L.map(i => mkInst(i)), ...cards(3)]; const b0 = bpOf(u); G.attacker = put(O, plain); G.blocker = u; await fireFx(P, 'BLOCKS', u, { blocker: u }); out.push([bpOf(u) - b0, u.exhausted, O.deck.length]); } return out;`, [[0, true, 3], [5000, true, 3], [10000, false, 3]]);
T('KW12 Trigger Counter (SD28-013): pays its cost and guards a Green hit; a Red hit or no cores leave it in the Hand', `
  const g = def({ color: 'green', cost: 1 }), r = def({ color: 'red', cost: 1 }), out = [];
  for (const [i, n] of [[r, 5], [g, 0], [g, 5]]) { P.spirits = []; O.spirits = []; const u = at(P, 'BS30-046', 1); O.hand = cards(1, 'SD28-013'); O.reserve.n = n; O.reserve.soul = false; O.trash = []; O.deck = [mkInst(i), mkInst(def({ cost: 9 })), ...cards(2)]; const b0 = bpOf(u); G.attacker = put(O, plain); G.blocker = u; await fireFx(P, 'BLOCKS', u, { blocker: u }); out.push([bpOf(u) - b0, O.hand.length, n - O.reserve.n]); } return out;`, [[5000, 1, 0], [5000, 1, 0], [0, 0, 2]]);
T('KW13 Zero Counter (BS44-096): answers a free summon before its When Summoned effect and returns for 1; a paid summon or a Burst summon does not wake it', `
  const s = def({ cost: 1, effects: [] }), out = []; const go = async f => { P.spirits = []; P.hand = cards(1, s); P.reserve.n = 6; O.hand = cards(1, 'BS44-096'); O.reserve.n = 1; O.reserve.soul = false; O.trash = []; await f(P.hand[0]); out.push([on(P), O.hand.length, O.reserve.n]); };
  await go(i => summonFree(P, i)); await go(i => summonPaid(P, i)); await go(async i => { FX_CUR = { p: P, opp: O, src: i, burst: true, ctx: {} }; await summonFree(P, i); FX_CUR = null; }); return out;`, [[0, 1, 0], [1, 1, 1], [1, 1, 1]]);
T('KW14 Summon Bolt (BS27-041): at the end of its battle it is destroyed for a cost 3/4 Spirit of the same family; no such card, it stays', `
  const k = def({ cost: 4, families: ['Fighting Spirit'] }), x = def({ cost: 4 }), a = at(P, 'BS27-041', 1); P.hand = cards(1, x); G.battleNo = 1; await attack(a); await endOfBattle(); const no = P.spirits.includes(a); P.hand = cards(1, k); G.battleNo = 2; await attack(a); await endOfBattle(); return [no, P.spirits.map(s => s.id === k)];`, [true, [true]]);
T('KW15 Armed Intervention (CB13-041): 4 minus up to three Blue symbols; summoned that way it destroys a second Spirit', `
  const me = mkInst('CB13-041'), a = CARDS['CB13-041'].effects[0].actions[0], c = { p: P, opp: O, src: me, ctx: {} }; P.hand = [me]; const n0 = FX_ACTIONS.SUMMON_THIS.costN(c, a); put(P, def({ color: 'blue' })); const n1 = FX_ACTIONS.SUMMON_THIS.costN(c, a);
  const e5 = def({ cost: 5 }), e3 = def({ cost: 3 }); put(O, e5); put(O, e3); P.reserve.n = 5; await runActions(c, CARDS['CB13-041'].effects[0], 'ACTIVATE'); const armed = on(O);
  put(O, e5); put(O, e3); const m2 = mkInst('CB13-041'); P.hand = [m2]; P.reserve.n = 9; await summonPaid(P, m2); return [n0, n1, armed, on(O)];`, [4, 3, 0, 1]);
T('KW16 Unsheathe (BS23-002): a BP win while attacking summons an Exalted Sword Brave that fits; a win as blocker does not', `
  const br = Object.keys(CARDS).find(i => CARDS[i].type === 'Brave' && (CARDS[i].families || []).includes('Exalted Sword') && !(CARDS[i].effects || []).length && braveFits(mkInst(i), mkInst('BS23-002'))), a = at(P, 'BS23-002', 1); P.hand = cards(1, br); P.reserve.n = 3; G.attacker = put(O, plain); G.blocker = a; await fireFx(P, 'BATTLE_WIN', a, {}); const no = P.hand.length; G.attacker = a; G.blocker = null; await fireFx(P, 'BATTLE_WIN', a, { attacker: a }); return [!!br, no, P.hand.length];`, [true, 1, 0]);
T('KW17 Excite (BS64-033): a Zero Contract Spirit hits the Life with 3 counters: one copy returns from the Trash; with 2 counters or another Spirit none', `
  const z = def({ families: ['Zero Contract'] }), out = [], s = put(P, z), o = put(P, plain); for (const [x, n] of [[s, 2], [o, 3], [s, 3]]) { P.hand = []; P.trash = cards(2, 'BS64-033'); P.count = n; await fireFx(P, 'ALLY_LIFE_HIT', null, { subject: x, attacker: x, n: 1 }); out.push(P.hand.length); } return out;`, [0, 0, 1]);
T('KW18 Appeal (SD50-010 Lv2): the Soul Core to the Trash sends an opposing Life to the Reserve; without it the Life stays', `
  const a = at(P, 'SD50-010', 2), n = O.life; await attack(a); const no = O.life; a.soul = true; P.reserve.soul = false; await attack(a); return [n - no, n - O.life, P.trashCores.soul];`, [0, 1, true]);
