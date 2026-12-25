// Cards completed for v0.279.0 (Lane K, BS60+), each read against its official Japanese text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run } from './lib/card_sample.mjs';
const T = (name, code, want, decide) => test(name, async () => assert.deepEqual(await run(code, decide), want));

T('K-1935 the Bravers stop one kind of effect of one colour: BSC45-050 red destruction, BSC45-019 green exhaustion, BSC45-003 white returns, BSC45-038 purple core moves', `
  const br = n => def({ name: 'Sample Braver ' + n }), out = [];
  const hit = async (guard, color, act) => { O.spirits = []; put(O, guard, 1); const t = put(O, br(1), 3), src = put(P, def({ color, colors: [color], symbol: color })), h0 = O.hand.length; const c = { p: P, opp: O, src, ctx: { only: [t] } }; O.spirits = O.spirits.filter(x => x === t || CARDS[x.id].name.includes('Braver')); 
    const keep = O.spirits.length; await runActions(c, { trigger: 'ATTACKS', actions: [act] }, 'ATTACKS'); P.spirits = []; return !O.spirits.includes(t) || t.exhausted || t.cores < 3; };
  const X = [['BSC45-050', 'red', { do: 'DESTROY', bpLe: 90000 }], ['BSC45-019', 'green', { do: 'EXHAUST_OPP', n: 1 }], ['BSC45-003', 'white', { do: 'BOUNCE_OPP', to: 'hand', kind: 'spirit' }], ['BSC45-038', 'purple', { do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 1 }]];
  for (const [g, col, a] of X) out.push([await hit(g, col, a), await hit(g, 'yellow', a), await hit(g, col, a.do === 'DESTROY' ? X[1][2] : X[0][2])]);
  out.push([await hit('BSC45-050', 'red', { do: 'BP_MINUS', n: 9000, zeroDestroy: true }), await hit('BSC45-050', 'yellow', { do: 'BP_MINUS', n: 9000, zeroDestroy: true })]); return out;`, [[false, true, true], [false, true, true], [false, true, true], [false, true, true], [false, true]]);

T('K-1936 the Bravers answer an attack of a Braver only; BSC45-063 asks for LV2 or LV3 of the attacker', `
  const L = [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 2, bp: 2000 }], b = def({ name: 'Sample Braver', levels: L, cost: 4 }), out = [];
  const go = async (id, lv, who, cores = 1) => { P.spirits = []; O.spirits = []; P.hand = []; at(P, id, lv); const t = put(O, def({ cost: 4, bp: 1000 }), 3); await attackAs(put(P, who, cores)); const r = [P.hand.length, O.spirits.includes(t), t.cores]; return r; };
  const attackAs = async a => { G.step = STEPS.indexOf('ATTACK'); G.attacker = a; await fireFx(P, 'ALLY_ATTACKS', a, { attacker: a, subject: a }); return a; };
  out.push(await go('BSC45-063', 2, b, 1), await go('BSC45-063', 2, b, 2), await go('BSC45-063', 2, plain), (await go('BSC45-019', 3, b))[2], (await go('BSC45-019', 2, b))[2], (await go('BSC45-003', 2, b))[1], (await go('BSC45-050', 2, b))[1], (await go('BSC45-050', 2, def({ name: 'Low Braver', cost: 3 })))[1]);
  P.spirits = []; at(P, 'BSC45-038', 2); const v = await attackAs(put(P, b)); out.push(v.cores); return out;`, [[0, true, 3], [1, true, 3], [0, true, 3], 2, 3, false, false, true, 2]);

T('K-1937 CB34-001 comes from the Hand when an opposing effect removes a Cost 3+ Kuuga, not after a battle or for a Cost 2 one', `
  const go = async (cost, fx) => { P.spirits = []; P.trash = []; P.hand = [mkInst('CB34-001')]; P.reserve.n = 9; const k = put(P, def({ name: 'Kamen Rider Kuuga X', cost })); if (fx) { G.fxBy = 'opponent'; G.fxSrc = mkInst(plain); } removeSpirit(P, k, 'destroyed', fx ? true : 'battle'); G.fxBy = null; await flushBursts(); return P.spirits.length; };
  return [await go(3, true), await go(3, false), await go(2, true)];`, [1, 0, 0]);

T('K-1938 BSC49-022 returns the Brave of an opposing Brave Spirit to the Hand, then exhausts a Spirit', `
  const br = def({ type: 'Brave', brave: { bp: 1000 } }), s = put(O, plain); s.brave = mkInst(br); const k = put(P, 'BSC49-022'); await fireFx(P, 'SUMMONED', k); return [!!s.brave, O.hand.map(x => x.id === br), s.exhausted];`, [false, [true], true]);

T('K-1939 BSC43-053: originally Cost 2/3/5/7/11 cannot block in your Attack Step; a destroyed 10th Diva comes back to the Hand', `
  at(P, 'BSC43-053', 2); const L = [2, 3, 4, 5, 6, 7, 11].map(c => put(O, def({ cost: c }))); const f = () => L.map(x => canBlockState(O, x)); G.step = STEPS.indexOf('MAIN'); const a = f().every(Boolean); G.step = STEPS.indexOf('ATTACK'); const out = [a, f()];
  const d = put(P, def({ name: '［10th Diva］ Sample' })), n = put(P, plain); G.fxBy = 'opponent'; await kill(P, d); await kill(P, n); G.fxBy = null; const me = P.spirits[0]; G.fxBy = 'opponent'; await kill(P, me); G.fxBy = null; return out.concat(P.hand.includes(d), P.hand.includes(n), P.hand.includes(me));`, [true, [false, false, true, false, true, false, false], true, false, true]);

T('K-1940 BS61-050 looks at the Burst: an odd Cost gives a counter, an even Cost makes it unblockable, no Burst does nothing', `
  const go = async cost => { P.count = 0; P.spirits = []; O.spirits = [];const bl = put(O, plain); O.burst = cost ? mkInst(def({ cost, burst: { when: 'LIFE_DECREASE', actions: [{ do: 'SUMMON_SELF' }] } })) : null; const s = at(P, 'BS61-050', 2); G.battleNo = (G.battleNo || 0) + 1; await attack(s); return [P.count, canBlockState(O, bl) && !blockedByMark(s, bl)]; };
  return [await go(3), await go(4), await go(0)];`, [[1, true], [0, false], [0, true]]);

T('K-1941 BS61-058 destroys a Cost 4 Spirit and then brings The PartnerShark Shack from below any Spirit; a blue symbol while the opponent has a Burst', `
  const sh = Object.keys(CARDS).find(k => CARDS[k].name === 'The PartnerShark Shack'), go = async foe => { P.spirits = []; O.spirits = []; P.reserve.n = 5; put(O, def({ cost: foe })); const h = put(P, plain); h.under = [mkInst(sh)]; const s = put(P, 'BS61-058'); await fireFx(P, 'SUMMONED', s); return [O.spirits.length, P.spirits.some(x => x.id === sh), h.under.length]; };
  const out = [await go(4), await go(5)]; const s = at(P, 'BS61-058', 2), c = () => csymbols(CARDS[s.id], s); out.push(c()); O.burst = mkInst(plain); return out.concat(c());`, [[0, true, 0], [1, false, 1], 1, 2]);

T('K-1942 BS61-035 brings The PartnerMachine Stark from Hand, Soul State or below a Spirit; a Burst set by a Silver Zero effect returns a Spirit or gives a counter', `
  const st = Object.keys(CARDS).find(k => CARDS[k].name === 'The PartnerMachine Stark'), out = [];
  for (const z of ['hand', 'soulState', 'under']) { P.spirits = []; P.hand = []; P.soulState = []; P.reserve.n = 5; const h = put(P, plain); (z === 'under' ? h.under = [] : P[z]).push(mkInst(st)); const s = put(P, 'BS61-035'); await fireFx(P, 'SUMMONED', s); out.push(P.spirits.some(x => x.id === st)); }
  const go = async fam => { P.spirits = []; O.spirits = []; P.count = 0; put(O, plain); at(P, 'BS61-035', 2); P.burst = null; P.hand = [mkInst(def({ burst: { when: 'LIFE_DECREASE', actions: [{ do: 'DRAW', n: 1 }] } }))]; await fireFx(P, 'SUMMONED', put(P, def({ families: [fam], effects: [{ trigger: 'SUMMONED', actions: [{ do: 'SET_BURST_HAND' }] }] }))); if (!P.burst) return 'no Burst set'; return O.spirits.length === 0 || P.count === 1; };
  return out.concat(await go('Silver Zero'), await go('Sample'));`, [true, true, true, true, false]);

T('K-1943 PB39-RV001: counter and a card when the opponent removes it; two cores from the Trash only while all your Spirits are Pentan', `
  P.count = 0; const s = at(P, 'PB39-RV001', 2); P.trashCores.n = 3; await fireFx(P, 'OPP_START_STEP', null); const out = [P.reserve.n]; put(P, plain); await fireFx(P, 'OPP_START_STEP', null); out.push(P.reserve.n); P.spirits = [s]; P.soulState = [mkInst(plain)]; await fireFx(P, 'OPP_START_STEP', null); out.push(P.reserve.n);
  G.fxBy = 'opponent'; removeSpirit(P, s, 'destroyed', true); G.fxBy = null; await flushBursts(); return out.concat(P.count, P.hand.length);`, [2, 2, 2, 1, 1]);

T('K-1944 PB39-RV003 is also The Kaiser Empereur on the Field, not in the Hand; summons a Pentan Spirit for free', `
  const p = def({ name: 'Sample Pentan', cost: 7 }); P.hand = [mkInst(p)]; P.reserve.n = 3; const s = put(P, 'PB39-RV003'), h = mkInst('PB39-RV003'), m = { name: ['The Kaiser Empereur'] }; const out = [fxMatch(CARDS[s.id], m, s)]; await fireFx(P, 'SUMMONED', s); out.push(P.spirits.some(x => x.id === p)); P.hand.push(h); return out.concat(fxMatch(CARDS[h.id], m, h));`, [true, true, false]);

T('K-1945 BSC49-101 deploys every Ancient Battleship Nexus from the Trash after discarding four cards', `
  const nx = Object.keys(CARDS).filter(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Ancient Battleship')).slice(0, 2); P.trash = nx.map(k => mkInst(k)); await cast('BSC49-101', 'main'); const out = [P.nexus.length, P.deck.length]; const s = put(P, plain), b = bpOf(s); await cast('BSC49-101', 'flash'); return out.concat(bpOf(s) - b);`, [2, 16, 5000]);

T('K-1946 CB33-024 reveals one card per S.E.E.S./Persona Spirit and takes every Contract Advent card; the rest go below', `
  const ca = Object.keys(CARDS).find(k => cardHasKeyword(CARDS[k], 'Contract Advent')); P.deck = [mkInst(plain), mkInst(ca), mkInst(ca), mkInst(ca)]; put(P, def({ families: ['Persona'] })); put(P, plain); const s = put(P, 'CB33-024'); await fireFx(P, 'SUMMONED', s); return [P.hand.map(x => x.id === ca), P.deck.map(x => x.id === ca)];`, [[true], [true, true, false]]);

T('K-1947 BSC49-045: discard a card, then only a Magic or Accel card leaves the opposing Hand', `
  const go = async L => { P.hand = cards(1); O.hand = L.map(k => mkInst(k)); O.trash = []; const s = put(P, 'BSC49-045'); await fireFx(P, 'SUMMONED', s); return [P.hand.length, O.hand.length, O.trash.map(x => CARDS[x.id].type)]; };
  return [await go([def({ cost: 9 }), def({ type: 'Magic', cost: 1 })]), await go([plain])];`, [[0, 1, ['Magic']], [0, 1, []]]);

T('K-1948 BS71-006 draws two cards when Zeus is your only kind of Nexus', `
  const z = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Zeus')), go = async L => { P.hand = []; P.spirits = []; P.nexus = []; L.forEach(k => put(P, k, 0)); G.turnNo++; await attack(at(P, 'BS71-006', 2)); return P.hand.length; };
  return [await go([z]), await go([z, def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] })]), await go([])];`, [2, 0, 0]);

T('K-1949 CB30-001 takes the Nexus, and at LV2 a Tridoron too', `
  const d = 'CB24-CP03', t = 'CB24-066', go = async lv => { P.hand = []; P.deck = [plain, t, plain, d, plain, plain].map(k => mkInst(k)); await fireFx(P, 'SUMMONED', at(P, 'CB30-001', lv)); return P.hand.map(x => x.id).sort(); };
  return [await go(1), await go(2)];`, [['CB24-CP03'], ['CB24-066', 'CB24-CP03']]);

T('K-1950 CBX01-001 and BSC43-068 come from the Hand without paying; CBX01-001 counts at the opposing end with a Compass Brave, Nexus or Mirage', `
  P.hand = [mkInst('CBX01-001')]; P.reserve.n = 1; const c = put(P, def({ families: ['Compass'] })); await fireFx(P, 'SUMMONED', c); const out = [P.spirits.length]; await fireFx(P, 'ALLY_SUMMONED', c, { subject: c, adv: true }); out.push(P.spirits.length); c.caSrc = true; await fireFx(P, 'ALLY_SUMMONED', c, { subject: c, adv: true }); out.push(P.spirits.length, P.reserve.n);
  P.count = 0; await fireFx(P, 'OPP_END_STEP', null); out.push(P.count); c.brave = mkInst(def({ type: 'Brave', families: ['Compass'], brave: { bp: 0 } })); await fireFx(P, 'OPP_END_STEP', null); out.push(P.count);
  P.spirits = []; P.hand = [mkInst('BSC43-068')]; P.reserve.n = 1; const p = put(P, def({ name: 'Sample Pentan' })); await fireFx(P, 'SUMMONED', p); return out.concat(P.spirits.length, P.spirits.reduce((n, x) => n + x.cores, 0));`, [1, 1, 2, 0, 0, 1, 2, 3]);

T('K-1951 BSC49-009 Accel destroys or returns a one-core Spirit; BSC45-037 gives two cores when a card advents onto it', `
  const a = CARDS['BSC49-009'].effects.find(e => e.trigger === 'ACCEL'), two = put(O, plain, 2), one = put(O, plain, 1), src = mkInst('BSC49-009'); await runActions({ p: P, opp: O, src, ctx: {} }, a, 'ACCEL'); const out = [O.spirits.includes(one), O.spirits.includes(two), a.cost, a.reduction];
  const s = put(P, 'BSC45-037'); await fireFx(P, 'ADVENT_SOURCE', s); return out.concat(s.cores + P.reserve.n);`, [false, true, 4, { purple: 1, white: 1, all: 1 }, 3]);

T('K-1952 a Brave that asks for two families takes a Spirit with both only (CB09-066, CB16-054)', `
  const f = (b, ...x) => braveFits(CARDS[b], CARDS[def({ families: x })]); return [f('CB09-066', 'Kamen', 'Armed Machine'), f('CB09-066', 'Kamen'), f('CB09-066', 'Armed Machine'), f('CB16-054', 'MS', 'Tekkadan'), f('CB16-054', 'MS'), f('CB16-054', 'Tekkadan')];`, [true, false, false, true, false, false]);

test('K-1953 no complete card loses a written part of its effects while loading (a dropped match key made BSC43-053 stop every Spirit from blocking)', async () => {
  const eng = await run(`return Object.fromEntries(Object.keys(CARDS).map(k => [k, CARDS[k].effects || []]));`), lost = [];
  const empty = v => v == null || v === false || (Array.isArray(v) && !v.length);
  const cmp = (a, b, path) => { if (a == null || typeof a !== 'object') return; for (const q of Object.keys(a)) { if (['raw', 'note', 'text'].includes(q) || empty(a[q])) continue; if (b == null || b[q] === undefined) lost.push(path + '.' + q); else cmp(a[q], b[q], path + '.' + q); } };
  let n = 0; for (const f of fs.readdirSync('data/cards').filter(f => /^saga-.*json$/.test(f))) for (const c of JSON.parse(fs.readFileSync('data/cards/' + f, 'utf8'))) if (c.fxComplete && c.effects && eng[c.id]) { n++; cmp(c.effects, eng[c.id], c.id); }
  assert.ok(n > 2000, 'cards compared: ' + n); assert.deepEqual(lost, []);
});
