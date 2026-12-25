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

T('K-1954 BSC42-042: +2000 for Green and White in the Attack Step; on your turn a destroyed Silver Zero or High Speed Spirit comes back for one core', `
  at(P, 'BSC42-042', 2); const g = put(P, def({ color: 'green' })), r = put(P, plain), b = [bpOf(g), bpOf(r)]; G.step = STEPS.indexOf('ATTACK'); const out = [bpOf(g) - b[0], bpOf(r) - b[1]];
  const go = async (fam, n, turn) => { G.active = turn; P.hand = []; P.reserve.n = n; const x = put(P, def({ families: [fam] })); G.fxBy = 'opponent'; await kill(P, x); G.fxBy = null; const v = [P.hand.includes(x), P.reserve.n]; return v; };
  out.push(await go('Silver Zero', 2, 'player'), (await go('Silver Zero', 2, 'opponent'))[0], (await go('Sample', 2, 'player'))[0]); G.active = 'player'; P.hand = []; P.reserve.n = 2; const self = P.spirits.find(x => x.id === 'BSC42-042'); G.fxBy = 'opponent'; await kill(P, self); G.fxBy = null; return out.concat(P.hand.includes(self));`, [2000, 0, [true, 2], false, false, true]);

T('K-1955 reductions fulfilled: BS69-037 two for White Devotee Spirits, BSC43-032 one per level for the 10th Diva, BSC40-058 one for On Stage / Show Up (and its own symbol), BS66-087 all with 6 counters', `
  const red = { white: 3, red: 3 }, c = (o) => CARDS[def({ cost: 6, reduction: { white: 3 }, ...o })], d = k => 6 - effCost(P, k), out = [];
  const a = c({ color: 'white', families: ['Devotee'] }), b = c({ color: 'red', families: ['Devotee'], reduction: { red: 3 } }), v = c({ name: '［10th Diva］Sample', color: 'red', reduction: { red: 3 } }), os = CARDS['BSC46-RV010'], z = effCost(P, os);
  const s = at(P, 'BS69-037', 2), w = d(b); out.push(d(a) - 1, d(b)); P.spirits = []; at(P, 'BSC43-032', 1); const l1 = d(v); P.spirits = []; at(P, 'BSC43-032', 2); const l2 = d(v), other = d(b); out.push(l2 - l1, other < l2); P.spirits = []; at(P, 'BSC40-058', 1); out.push(z - effCost(P, os), d(b));
  P.nexus = []; const m = CARDS['BS66-087'], tot = Object.values(m.reduction).reduce((x, y) => x + y, 0); P.count = 5; out.push(m.cost - effCost(P, m)); P.count = 6; out.push(m.cost - effCost(P, m) === tot && tot > 0); return out;`, [2, 0, 1, true, 2, 0, 0, true]);

T('K-1956 CB32-057 and CB29-020 are discarded from the Hand against a Life reduction by an opposing effect: none, or one less', `
  const go = async (id, m) => { P.hand = [mkInst(id)]; P.trash = []; const left = await lifeGuardFx(P, m); return [left, P.hand.length, P.trash.length]; }; return [await go('CB32-057', 2), await go('CB29-020', 2), await lifeGuardFx(P, 0)];`, [[0, 0, 1], [1, 0, 1], 0]);

T('K-1957 CB34-016: also Evolto with 4 counters; discards an Enemy card for a counter and, once per turn, a card', `
  P.count = 3; const s = put(P, 'CB34-016'), m = { name: ['Evolto'] }, f = () => fxMatch(CARDS[s.id], m, s), out = [f()]; P.count = 4; out.push(f()); P.count = 0; const e = def({ families: ['Enemy'] });
  P.hand = cards(1, e); await attack(s); out.push(P.count, P.hand.length); P.hand = cards(1, e); await attack(s); out.push(P.count, P.hand.length); P.hand = cards(1); await attack(s); out.push(P.count, P.hand.length); G.turnNo++; P.hand = cards(1, e); await attack(s); return out.concat(P.count, P.hand.length);`, [false, true, 1, 1, 2, 0, 2, 1, 3, 1]);

T('K-1958 BSC49-081: Nexuses are safe on the opposing turn while all are Yellow only; a Holy Life Spirit removed by the opponent gives a Life in an Attack Step', `
  const n = at(P, 'BSC49-081', 2), safe = () => flagActive(P, 'NO_DESTROY_OPP', n), out = [safe()]; G.active = 'opponent'; out.push(safe()); put(P, def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }), 0); out.push(safe());
  const go = async (id, step) => { G.step = STEPS.indexOf(step); P.life = 3; const x = put(P, id); G.fxBy = 'opponent'; await kill(P, x); G.fxBy = null; return P.life; }; return out.concat(await go('BS07-040', 'ATTACK'), await go('BS07-040', 'MAIN'), await go(plain, 'ATTACK'));`, [false, true, false, 4, 3, 3]);

T('K-1959 BSC42-079: Crush discards three more in an Attack Step (once with two copies), an ordinary discard does not', `
  const s = put(P, plain), go = async a => { O.deck = cards(20); await FX_ACTIONS[a.do].run({ p: P, opp: O, src: s, ctx: {} }, a); return 20 - O.deck.length; }; const out = [await go({ do: 'CRUSH', n: 2 })]; at(P, 'BSC42-079', 1); out.push(await go({ do: 'CRUSH', n: 2 })); G.step = STEPS.indexOf('ATTACK'); out.push(await go({ do: 'CRUSH', n: 2 }), await go({ do: 'MILL_OPP', n: 2 })); at(P, 'BSC42-079', 1); return out.concat(await go({ do: 'CRUSH', n: 2 }));`, [2, 2, 5, 2, 5]);

T('K-1960 LV_COMPARE: the lower LV loses whatever the BP, both leave with the same LV; it ends with the battle (BSC42-087)', `
  const big = def({ levels: [{ lv: 1, cores: 1, bp: 9000 }, { lv: 2, cores: 3, bp: 9500 }], effects: [{ trigger: 'STATIC', flag: 'MUST_BLOCK' }] }), small = def({ levels: [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 2, bp: 1100 }] });
  const go = async (a, b, on) => { P.spirits = []; O.spirits = []; G.step = STEPS.indexOf('ATTACK'); const x = at(P, big, a), y = at(O, small, b); G.lvBattle = on ? { turn: G.turnNo } : null; await doBattle('player', x); return [P.spirits.length, O.spirits.length]; };
  const out = [await go(1, 2, false), await go(1, 2, true), await go(2, 2, true), await go(2, 1, true)]; G.lvBattle = null; G.battleNo = 40; await FX_ACTIONS.LV_COMPARE.run({ p: P, opp: O, src: mkInst('BSC42-087'), ctx: {} }, { do: 'LV_COMPARE' }); out.push(!!lvCompare()); G.battleNo = 41; out.push(!!lvCompare()); return out;`, [[1, 0], [0, 1], [0, 0], [1, 0], true, false]);

T('K-1961 BS70-014: summoned instead of banished; Hera gets a core when it is destroyed; an attack discards a Cost 4 Magic from the opposing Field', `
  const h = put(P, 'BS46-X10', 0), s = at(P, 'BS70-014', 2); await kill(P, s); const out = [h.cores]; return out.concat(CARDS['BS70-014'].banishTo.to, CARDS['BS70-014'].effects[1].actions[0].costLe);`, [1, 'summon', 4]);

T('K-1962 BS68-028 and CB29-011: from the Hand only in the opposing Attack Step with the family Nexus; the summon banishes one card and exhausts a Spirit', `
  const fam = { 'BS68-028': 'Judgment', 'CB29-011': 'Orb' }, out = [];
  for (const id of Object.keys(fam)) { P.nexus = []; P.reserve.n = 12; const h = mkInst(id); P.hand = [h]; G.step = STEPS.indexOf('ATTACK'); G.active = 'opponent'; const r = [highSpeedOK(P, h)]; put(P, def({ type: 'Nexus', families: [fam[id]], levels: [{ lv: 1, cores: 0 }] }), 0); r.push(highSpeedOK(P, h)); G.active = 'player'; r.push(highSpeedOK(P, h)); out.push(r); }
  const t = put(O, plain), s = put(P, 'BS68-028'); await fireFx(P, 'SUMMONED', s); out.push(!!t.exhausted); O.trash = cards(2); await fireFx(P, 'SUMMONED', s); out.push(!!t.exhausted, O.trash.length); const a = put(P, 'CB29-011'); await fireFx(P, 'BLOCKS', a); return out.concat(P.spirits.concat(P.nexus).reduce((n, x) => n + x.cores, 0));`, [[false, true, false], [false, true, false], false, true, 1, 3]);

T('K-1963 BSC49-025 gives one core per level, two when the opponent destroyed it', `
  const go = async (lv, opp) => { P.spirits = []; P.nexus = []; P.reserve.n = 0; const s = at(P, 'BSC49-025', lv), k = s.cores; G.fxBy = opp ? 'opponent' : 'player'; removeSpirit(P, s, 'destroyed', opp); await flushBursts(); G.fxBy = null; return P.reserve.n - k; };
  return [await go(1, false), await go(2, false), await go(3, false), await go(1, true), await go(3, true)];`, [1, 2, 3, 2, 6]);

T('K-1964 BSC42-085 is safe in the Hand, can lock the Life for this battle and is banished', `
  const h = mkInst('BSC42-085'); P.hand = [h]; const out = [handSafe(h, P, { p: O, opp: P, src: mkInst(plain) })]; P.hand = []; G.battleNo = 2; await FX_ACTIONS.LIFE_LOCK_BATTLE.run({ p: P, opp: O, src: h, ctx: {} }); out.push(await lifeGuardFx(P, 2)); G.battleNo = 3; out.push(await lifeGuardFx(P, 2)); await cast('BSC42-085', 'flash'); return out.concat(P.trash.length, P.banished.length);`, [true, 0, 2, 0, 1]);

T('K-1965 PC08-004 returns to the Hand; with Oozora Akari one more to the deckbottom; with Hoshimiya Ichigo unaffected Spirits too', `
  const go = async (names, safe) => { P.spirits = []; O.spirits = []; O.hand = []; for (const n of names) put(P, def({ name: n })); for (let i = 0; i < 3; i++) put(O, safe ? def({ effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { types: ['Magic'] } }] }) : plain); const d = O.deck.length; await cast('PC08-004', 'flash'); return [O.spirits.length, O.hand.length, O.deck.length - d]; };
  return [await go([]), await go(['Oozora Akari']), await go(['Oozora Akari'], true), await go(['Oozora Akari', 'Hoshimiya Ichigo'], true)];`, [[2, 1, 0], [1, 1, 1], [3, 0, 0], [1, 1, 1]]);

T('K-1966 BSC49-092 destroys a Cost 3 Spirit of yours for three cores; not a Cost 2 one', `
  const go = async cost => { P.spirits = []; P.reserve.n = 0; P.onceUsed = {}; put(P, def({ cost })); await cast('BSC49-092', 'flash'); return [P.spirits.length, P.reserve.n]; }; const m = CARDS['BSC49-092'], out = [(await go(3))[0], (await go(3))[1] >= 3, (await go(2))[0]]; P.onceUsed = { [magicOnceKey(m, 'flash')]: G.turnNo }; return out.concat(magicOnceKey(m, 'main') in P.onceUsed, magicOnceKey(CARDS['BS31-109'], 'main') === magicOnceKey(CARDS['BS31-109'], 'flash'));`, [0, true, 1, false, true]);

T('K-1967 BS67-020 and BS72-076 come to the Hand when a matching effect reveals them; BS72-076 one copy; a destroyed BP 5000 target returns the Magic', `
  const go = async (id, src, hand = 0, n = 1) => { P.hand = cards(hand); P.deck = cards(n, id).concat(cards(5)); FX_CUR = null; const s = put(P, def(src)); await runActions({ p: P, opp: O, src: s, ctx: {} }, { trigger: 'ATTACKS', actions: [{ do: 'REVEAL_PICK', n: 3, match: { name: ['No Such Card'] }, rest: 'bottom' }] }, 'ATTACKS'); P.spirits = []; return P.hand.filter(x => x.id === id).length; };
  const out = [await go('BS67-020', { color: 'green' }), await go('BS67-020', { color: 'red' }), await go('BS67-020', { color: 'green' }, 6), await go('BS72-076', { families: ['Martial'] }, 0, 2), await go('BS72-076', { families: ['Sample'] })];
  for (const bp of [5000, 6000]) { O.spirits = []; P.hand = []; put(O, def({ bp })); await cast('BS72-076', 'flash'); out.push(O.spirits.length, P.hand.length); } return out;`, [1, 0, 0, 1, 0, 0, 1, 0, 0]);

T('K-1968 SD66-009 draws two and can summon Top Buddy, Aibou from Soul State; the flash strengthens a Sieg', `
  P.reserve.n = 12; P.soulState = [mkInst('SD66-CX01')]; await cast('SD66-009', 'main'); const out = [P.hand.length, P.spirits.some(x => x.id === 'SD66-CX01')]; P.spirits = []; const a = put(P, def({ name: 'Siegwurm Sample' })), b = put(P, plain), v = [bpOf(a), bpOf(b)]; await cast('SD66-009', 'flash'); return out.concat(bpOf(a) - v[0], bpOf(b) - v[1]);`, [2, true, 10000, 0]);

T('K-1969 PB44-RV006 can only shield against Cost 4 or more with Hoshimiya Ichigo', `
  P.costShield = null; const L = CARDS['PB44-RV006'].magic.actions, ok = () => L.map(a => fxIf(P, O, a.if, {})); const out = [ok()]; P.soulState = [mkInst(def({ name: '［Sample Coord］Hoshimiya Ichigo' }))]; return out.concat([ok()]);`, [[false, true], [true, false]]);

T('K-1970 every card-level condition (summonIf, highSpeedIf, reduceIf, ...) is one the engine knows: an unknown Nexus count kept BS68-028 in the Hand for ever', `
  const bad = []; for (const id of Object.keys(CARDS)) { const c = CARDS[id]; if (c.fxComplete === false) continue; for (const f of ['highSpeedIf', 'colorlessIf', 'reduceIf', 'trashSymbolsIf']) if (c[f]) { const q = Object.assign({}, c[f]); delete q.coresOnGe; delete q.attacksGe; if (!Object.keys(q).length) continue; const r = parseCond(q); if (r.error) bad.push(id + '.' + f + ': ' + r.error.slice(0, 60)); } } return bad;`, []);

const SHOW = `const D = (o = {}) => def({ families: ['Diva', 'Stage Style'], ...o }), show = async (f, i) => { G.step = STEPS.indexOf('ATTACK'); const L = activatable(P, f, 'ATTACK'); if (!L.length) return false; return activateFx(P, f, i == null ? L[0].idx : i); };`;

T('K-1971 Show Up (BSC40-024): the Spirit returns to the Hand and a Stage Style card of that name is summoned free; no attack; not exhausted, not on turn 1, not in the Main Step, not with another family', `${SHOW}
  const t = D({ name: '［Sample］Magnolilia Meiser', cost: 9 }), no = def({ name: '［Sample］Magnolilia Meiser', families: ['Diva', 'Private Wear'] }), f = at(P, 'BSC40-024', 2), h = mkInst(no); P.hand = [h];
  const out = [await show(f)]; const x = mkInst(t); P.hand = [h, x]; f.exhausted = true; out.push(await show(f)); f.exhausted = false; G.turnNo = 1; out.push(await show(f)); G.turnNo = 5; G.step = STEPS.indexOf('MAIN'); out.push(activatable(P, f, 'MAIN').length, activatable(P, f, 'FLASH').length);
  const b = G.battleNo || 0; out.push(await show(f)); return out.concat(P.spirits.includes(x), P.hand.includes(f), P.spirits.includes(f), x.exhausted, (G.battleNo || 0) - b);`, [false, false, false, 0, 0, true, true, true, false, false, 0]);

T('K-1972 Show Up targets added by an effect: own LV (BSC40-001, BSC43-059), from the Trash for the whole team (BSC40-009), a set Burst (BSC46-003)', `${SHOW}
  const go = async (id, lv, card, zone = 'hand', extra) => { P.spirits = []; P.hand = []; P.trash = []; P.burst = null; P.reserve.n = 5; if (extra) at(P, extra, 1); const f = at(P, id, lv), x = mkInst(card); if (zone === 'burst') P.burst = x; else P[zone].push(x); await show(f); return P.spirits.includes(x); };
  const sh = D({ text: '[Team: Shiny Hearts]' }), hr7 = D({ text: '[Team: Hyakka Ryouran]', cost: 7 }), q = D({ name: 'Queenstel Merduk' }), bd = D({ name: 'Basha Dulles' });
  return [await go('BSC40-001', 1, sh), await go('BSC40-001', 2, sh), await go('BSC43-059', 2, hr7), await go('BSC43-059', 3, hr7), await go('BSC46-003', 2, q, 'trash'), await go('BSC46-003', 2, q, 'trash', 'BSC40-009'), await go('BSC40-001', 2, q, 'trash', 'BSC40-009'), await go('BSC46-003', 1, bd, 'burst'), await go('BSC46-003', 2, bd, 'burst')];`, [false, true, false, true, false, true, false, false, true]);

T('K-1973 Show Up of An, Choco and Muu: the extra target gives a core, a card or a Private Wear Spirit back', `${SHOW}
  const go = async (id, name) => { P.spirits = []; P.hand = [mkInst(D({ name, levels: [{ lv: 1, cores: 0, bp: 1000 }] }))]; P.reserve.n = 0; const w = mkInst(def({ families: ['Private Wear'] })); P.trash = [w]; const f = at(P, id, 2), k = f.cores, d = P.deck.length; await show(f); return [P.reserve.n - k, d - P.deck.length, P.hand.includes(w)]; };
  return [await go('BSC40-031', '［X］Muu'), await go('BSC40-031', '［X］An'), await go('BSC40-033', '［X］An'), await go('BSC40-033', '［X］Choco'), await go('BSC40-035', '［X］Choco'), await go('BSC40-035', '［X］Muu')];`, [[1, 0, false], [0, 0, false], [0, 1, false], [0, 0, false], [0, 0, true], [0, 0, false]]);

T('K-1974 Show Up without returning: BSC40-023 once per turn for a Witch Quartet, BSC43-008 for its Soul Core', `${SHOW}
  const im = () => mkInst(D({ name: '［Sample］Illma Image', levels: [{ lv: 1, cores: 0, bp: 1000 }] })); P.hand = [im(), im()]; P.reserve.n = 5; const f = at(P, 'BSC40-023', 2), out = []; await show(f); out.push(P.spirits.includes(f), P.spirits.length); await show(f); out.push(P.spirits.includes(f), P.spirits.length);
  P.spirits = []; P.hand = [mkInst(D({ name: '［Sample］Magnolilia Meiser' }))]; const r = at(P, 'BSC43-008', 1), g = at(P, 'BSC40-024', 2); r.cores = 3; r.soul = true; P.trashCores.soul = false; await show(g); return out.concat(P.spirits.includes(g), r.soul, P.trashCores.soul);`, [true, 2, false, 2, true, false, true]);

T('K-1975 "if summoned via Show Up": BSC40-X03 gets three cores only then; BSC46-RV001 gives a core for a Shiny Hearts Spirit that came so', `${SHOW}
  const go = async via => { P.spirits = []; P.reserve.n = 5; const x = mkInst('BSC40-X03'); P.hand = [x]; if (via) { const f = put(P, def({ effects: [{ trigger: 'ACTIVATE', timing: ['ATTACK'], once: false, actions: [{ do: 'SHOW_UP', match: { name: ['Rose Berry'] } }] }] })); await show(f); } else await summonFree(P, x); return x.cores - CARDS[x.id].levels[0].cores; };
  const out = [await go(true), await go(false)]; P.spirits = []; const w = at(P, 'BSC46-RV001', 1), sh = D({ text: '[Team: Shiny Hearts]', name: '［S］Laura Byakuran' }), n = () => P.spirits.reduce((a, s) => a + s.cores, 0) + P.reserve.n; const s = mkInst(sh), f = at(P, 'BSC40-001', 1); P.hand = [s]; const a = n(); await show(f); out.push(n() - a); const s2 = mkInst(sh); P.hand = [s2]; const b = n(); await summonFree(P, s2); return out.concat(n() - b);`, [3, 0, 1, 0]);

T('K-1976 the CPU uses Show Up for a dearer card and stops; the summoned Spirit can attack', `${SHOW}
  const f = at(P, 'BSC40-024', 2), x = mkInst(D({ name: '［S］Magnolilia Meiser', cost: 9, bp: 9000 })); P.hand = [x]; P.reserve.n = 5; G.step = STEPS.indexOf('ATTACK'); const c = !!cpuShowUp(P); O.life = 5; await cpuAttack(P); const out = [c, P.hand.includes(f), O.life < 5]; P.spirits = []; const g = at(P, 'BSC40-024', 2); P.hand = [mkInst(D({ name: '［S］Magnolilia Meiser', cost: 1 }))]; return out.concat(!!cpuShowUp(P));`, [true, true, true, false]);

T('K-1977 BSC40-003 bounces only beside another Shiny Hearts Spirit; BSC40-044 draws two with three CoZ12; BSC40-047 takes the CoZ12 cards; BSC40-049 draws once per step', `
  const sh = def({ text: '[Team: Shiny Hearts]' }), cz = def({ text: '[Team: CoZ12]' }), hr = def({ text: '[Team: Hyakka Ryouran]' }), out = []; put(O, plain); let s = at(P, 'BSC40-003', 1); await fireFx(P, 'SUMMONED', s); out.push(O.spirits.length); put(P, sh); await fireFx(P, 'SUMMONED', s); out.push(O.spirits.length);
  P.spirits = []; P.hand = []; s = at(P, 'BSC40-044', 1); await fireFx(P, 'SUMMONED', s); out.push(P.hand.length); put(P, cz); put(P, cz); P.hand = []; await fireFx(P, 'SUMMONED', s); out.push(P.hand.length); P.hand = []; P.deck = [mkInst(cz), mkInst(plain)].concat(cards(5)); s = at(P, 'BSC40-047', 1); await fireFx(P, 'SUMMONED', s); out.push(P.hand.length, P.trash.length);
  P.spirits = []; P.hand = []; s = at(P, 'BSC40-049', 2); const go = async () => { const x = put(P, hr); await fireFx(P, 'SUMMONED', x); return P.hand.length; }; out.push(await go(), await go()); G.step = STEPS.indexOf('ATTACK'); return out.concat(await go());`, [1, 0, 1, 2, 1, 1, 1, 1, 2]);

T('K-1978 BSC46-RV007 comes free from the Hand when the opponent removes a Twilight Gothic Spirit; PB27-001 is also Rei-Ohba; BSC43-008 protects cheap Absolutes at two Life', `
  const go = async txt => { P.spirits = []; P.onceUsed = {}; P.reserve.n = 5; const h = mkInst('BSC46-RV007'); P.hand = [h]; const x = put(P, def({ text: txt })); G.fxBy = 'opponent'; await kill(P, x); G.fxBy = null; return P.spirits.includes(h); }; const out = [await go('[Team: Twilight Gothic]'), await go('[Team: CoZ12]')];
  const j = put(P, 'PB27-001'); out.push(fxMatch(CARDS[j.id], { name: ['Rei-Ohba'] }, j)); P.spirits = []; at(P, 'BSC43-008', 2); const a = put(P, def({ text: '[Team: Absolutes]', cost: 3 })), b = put(P, def({ text: '[Team: Absolutes]', cost: 4 })), src = { p: O, opp: P, src: mkInst(plain) }, im = x => fxImmune(P, x, src); P.life = 3; out.push(im(a)); P.life = 2; return out.concat(im(a), im(b));`, [true, false, true, false, true, false]);

T('K-1979 every trigger has a text for the log and the prompts', `return FX_TRIGGERS.filter(t => !FX_TRIGGER_TEXT[t]);`, []);
