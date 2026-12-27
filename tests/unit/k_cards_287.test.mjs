// v0.287.0, first batch: every printed sentence acts and stays silent. Helpers as in k_cards_283c.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
import { PRE } from './lib/card_pre.mjs';
const X = ` const pl = (o = {}) => put(O, def(o)), inn = (...L) => L.map(s => O.spirits.includes(s) || O.nexus.includes(s)).join(), mine = (...L) => L.map(s => P.spirits.includes(s) || P.nexus.includes(s)).join(), bp = n => ({ levels: [{ lv: 1, cores: 1, bp: n }] });
  const adve = (id, m, st, who, c = 0) => { clr(); step(st, who); P.count = c; P.reserve.soul = true; const h = mkInst(id); P.hand = [h]; put(P, m); return contractAdventTargets(P, h, 'flash').length; };
  const oppDo = async a => { G.fxBy = 'opponent'; const s = put(O, plain); await actRun({ p: O, opp: P, src: s, ctx: {} }, a); G.fxBy = null; await flushBursts(); removeFrom(O.spirits, s); };
  const from = (o = {}) => ({ p: O, opp: P, src: pl(o), ctx: {} }), imm = (s, type = 'Spirit', L = ['red', 'purple', 'green', 'white', 'yellow', 'blue']) => L.map(k => +!!fxImmune(P, s, from({ type, color: k, symbol: k, colors: [k] }))).join('');
  const loud = (o = {}) => def({ effects: [{ trigger: 'DESTROYED', actions: [{ do: 'COUNTER', n: 1 }] }], ...o }), top = (...ids) => { P.deck = ids.map(i => mkInst(i)).concat(cards(6)); }, names = z => z.map(x => CARDS[x.id].name);
  const has = (z, n) => z.some(x => CARDS[x.id].name === n), cs = (...L) => ({ color: L[0], symbol: L[0], colors: L }), nxo = (o = {}) => nx(o);
  const subj = async (n, o = {}, x = {}) => { const s = put(P, typeof n === 'string' ? nm(n, o) : def(o)); Object.assign(s, x); await fireFx(P, 'ALLY_SUMMONED', null, { subject: s, summoned: s }); await flushBursts(); return s; };`;
const T = (name, code, want, decide) => test(name, async () => { const got = await run(PRE + X + 'const r = []; ' + code + '; return r;', decide); assert.deepEqual(got, want, JSON.stringify(got)); });


const EXC = `const exc = async (id, n, how) => { clr(); P.count = n; P.trash = cards(2, id); const f = how[0] === 'Z' ? 'Zero Contract' : 'Other', s = put(P, fam(f, { effects: [{ trigger: 'SUMMONED', actions: [{ do: 'LIFE_TO_RESERVE', n: 1 }] }] })); if (how[1] === 'e') await fire('SUMMONED', s); else { step('ATTACK'); await fireFx(P, 'ALLY_LIFE_HIT', null, { attacker: s }); } await flushBursts(); return P.hand.filter(x => x.id === id).length; };`;
for (const [id, n] of [['BS64-033', 3], ['BS64-087', 5], ['BS65-029', 5], ['BS65-032', 3]]) T(id + ' Excite: a "Zero Contract" Spirit of yours reduces the opposing Life by its attack or its effect, enough counters, one copy',
  EXC + `for (const [k, h] of [[${n}, 'Za'], [${n}, 'Ze'], [${n - 1}, 'Za'], [${n}, 'Oa'], [${n}, 'Oe']]) r.push(await exc('${id}', k, h));`, [1, 1, 0, 0, 0]);
T('CB26-CX04: the Life may also be reduced by an effect of the Spirit it lies under',
  `for (const own of [1, 0]) { clr(); step('ATTACK'); P.hand = [mkInst(fam('NEXT'))]; const e = { effects: [{ trigger: 'ATTACKS', actions: [{ do: 'LIFE_TO_RESERVE', n: 1 }] }] }, s = put(P, def(own ? e : {})), o = put(P, def(own ? {} : e)); s.caSrc = mkInst('CB26-CX04'); s.under = [s.caSrc]; await atk(own ? s : o); r.push(P.hand.length); }`, [0, 1]);
T('BS63-004: back to the Hand when the opponent Core Charges (one copy, also with no matching card, not for your own); attack draws, and with a red Contract Spirit (also pre-advent) four Grandwalker cores go to the Void',
  `const oracle = async (p, m) => { const n = put(p, gw('X')); await FX_ACTIONS.DECK_TO_TRASH_CORES.run({ p, opp: p === P ? O : P, src: n, ctx: {} }, { n: 3, match: m, void: true, fresh: true }); await flushBursts(); };
   for (const [w, c] of [['O', 'red'], ['O', 'blue'], ['P', 'red']]) { clr(); P.trash = cards(2, 'BS63-004'); await oracle(w === 'O' ? O : P, { type: 'Spirit', color: [c] }); r.push(P.hand.length); }
   for (const [col, how] of [['red', 'field'], ['red', 'under'], ['red', 'soul'], ['blue', 'field']]) { clr(); const id = def({ contract: true, ...cs(col) }); if (how === 'field') put(P, id); else if (how === 'under') put(P, plain).under = [mkInst(id)]; else P.soulState.push(mkInst(id)); const a = put(O, gw('A'), 3), b = put(O, gw('B'), 3), d = put(O, nx(), 5); await atk('BS63-004'); r.push([P.hand.length, a.cores + b.cores, d.cores].join()); }`,
  [1, 1, 0, '1,2,5', '1,2,5', '1,6,5', '1,6,5']);
T('BS63-057: set, your "Golden Cloud" Spirit that leaves by an opposing effect draws from the bottom with "The PartnerCat Fermat"; summoned a counter with it, also in Soul State or pre-advent; Mirage cost',
  `for (const [f, n, fx] of [['Golden Cloud', 'The PartnerCat Fermat', 1], ['Golden Cloud', 'The PartnerCat Fermat', 0], ['Golden Cloud', 'Other', 1], ['Other', 'The PartnerCat Fermat', 1]]) { clr(); await mir('BS63-057'); put(P, nm(n)); const s = put(P, fam(f)), b = P.deck[P.deck.length - 1]; await lost(s, fx); r.push(P.hand.length + (P.hand.includes(b) ? 'b' : '')); }
   for (const w of ['field', 'soul', 'under', 'none']) { clr(); const id = nm('The PartnerCat Fermat'); if (w === 'field') put(P, id); if (w === 'soul') P.soulState.push(mkInst(id)); if (w === 'under') put(P, plain).under = [mkInst(id)]; await sum('BS63-057'); r.push(P.count); }
   r.push(CARDS['BS63-057'].mirage.cost, CARDS['BS63-057'].mirage.reduction.yellow);`,
  ['1b', '0', '0', '0', 1, 1, 1, 0, 2, 1]);
T('BS64-026: Contract Advent at three counters, without the Soul Core at four and once per turn; each Life the opponent takes this turn comes back, by attack and by effect, also after it left; from five counters attack and block exhaust heavily',
  `const ca = (n, soul) => { clr(); step('ATTACK', 'opponent'); P.count = n; P.reserve.soul = !!soul; const h = mkInst('BS64-026'); P.hand = [h]; put(P, fam('Flower Contract')); return contractAdventTargets(P, h, 'flash').length; };
   r.push([ca(2, 1), ca(3, 1), ca(3, 0), ca(4, 0)].join()); P.onceUsed = Object.assign(P.onceUsed || {}, { ['cadvfree:' + CARDS['BS64-026'].name]: G.turnNo }); r.push(contractAdventTargets(P, P.hand[0], 'flash').length);
   for (const [by, turn, two] of [['atk', 0, 0], ['fx', 0, 0], ['atk', 1, 0], ['atk', 0, 1], ['own', 0, 0]]) { clr(); const s = await advs('BS64-026'); if (two) await advs('BS64-026'); removeFrom(P.spirits, s); if (turn) G.turnNo++; step('ATTACK', 'opponent');
     if (by === 'atk') { const a = put(O, def({ symbols: 2 })); G.attacker = a; await doBattle('opponent', a); } else { const o = by === 'own' ? P : O, a = put(o, def({ effects: [{ trigger: 'SUMMONED', actions: [{ do: 'LIFE_TO_RESERVE', n: 2 }] }] })); if (by === 'own') { lifeTake(P, 1, 'reserve'); await maybeBurst(P, 'LIFE_DECREASE', { selfCost: true }); } else await fireFx(O, 'SUMMONED', a, {}); await flushBursts(); } r.push(P.life); }
   for (const [n, t] of [[5, 'ATTACKS'], [5, 'BLOCKS'], [4, 'ATTACKS']]) { clr(); P.count = n; const s = at(P, 'BS64-026', 1), o = pl(); step('ATTACK'); await fire(t, s, { attacker: s }); r.push(!!o.heavy); }`,
  ['0,1,0,1', 0, 5, 5, 3, 5, 4, true, true, false]);
T('BS65-029: summoned a counter, a core to itself and one to a "Zero Contract" Spirit',
  `for (const f of ['Zero Contract', 'Other']) { clr(); const a = put(P, fam(f)); const s = await sum('BS65-029'); r.push([P.count, s.cores, a.cores].join()); }`, ['1,2,2', '1,2,1']);
T('BS65-032: Contract Advent on your turn at one counter; advents or attacks a counter, then one opposing Spirit/Ultimate to the deckbottom for every three counters',
  `r.push([adve('BS65-032', fam('Zero Contract'), 'ATTACK', 'player', 1), adve('BS65-032', fam('Zero Contract'), 'ATTACK', 'player', 0), adve('BS65-032', fam('Zero Contract'), 'ATTACK', 'opponent', 1), adve('BS65-032', fam('Other'), 'ATTACK', 'player', 1)].join());
   for (const [n, t] of [[1, 'a'], [2, 'a'], [5, 'a'], [5, 'v']]) { clr(); P.count = n; pl(); put(O, ult()); pl(); put(O, nx()); if (t === 'a') await atk('BS65-032'); else await advs('BS65-032'); r.push([P.count, O.spirits.length, O.nexus.length, O.deck.length].join()); }`,
  ['1,0,0,0', '2,3,1,12', '3,2,1,13', '6,1,1,14', '6,1,1,14']);
T('BS65-043: while advented, a counter and one "Azure Wave" Spirit/Brave of the top two, the rest to the Trash; from eight counters once per turn two opposing cards and it refreshes',
  `for (const [ad, t] of [[1, 'a'], [1, 'v'], [0, 'a']]) { clr(); P.deck = [mkInst(fam('Azure Wave', { type: 'Magic' })), mkInst(fam('Azure Wave'))].concat(cards(5)); if (t === 'v') await advs('BS65-043'); else { const s = at(P, 'BS65-043', 1); if (ad) adv(s); await atk(s); } r.push([P.count, P.hand.length, P.trash.length].join()); }
   for (const n of [8, 7]) { clr(); P.count = n; const s = at(P, 'BS65-043', 1); s.exhausted = true; await atk(s); const a = [O.trash.length, s.exhausted].join(); s.exhausted = true; await atk(s); r.push([a, O.trash.length, s.exhausted].join()); }
   r.push([adve('BS65-043', fam('Artificial Contract'), 'ATTACK', 'player', 2), adve('BS65-043', fam('Artificial Contract'), 'ATTACK', 'player', 1)].join());`,
  ['1,1,1', '1,1,1', '0,0,0', '2,false,2,true', '0,true,0,true', '1,0']);
T('BS65-045: Contract Advent without the Soul Core when the opposing Trash has five cards; destroys Spirits/Ultimates up to its own cost, Brave cost ignored; from four counters attack discards three',
  `for (const [k, soul] of [[5, 0], [4, 0], [4, 1]]) { clr(); step('ATTACK', 'opponent'); P.count = 3; P.reserve.soul = !!soul; O.trash = cards(k); const h = mkInst('BS65-045'); P.hand = [h]; put(P, fam('Artificial Contract')); r.push(contractAdventTargets(P, h, 'flash').length); }
   clr(); const b = pl({ cost: 3 }); b.brave = mkInst(def({ type: 'Brave', cost: 4, brave: { bp: 1000, on: [{ t: 'S', costGe: 0 }] } })); const u = put(O, ult({ cost: 3 })), z = pl({ cost: 2 }); await advs('BS65-045'); r.push(inn(b, u, z)); clr(); const y = pl({ cost: 7 }); await advs('BS65-045'); r.push(inn(y));
   for (const n of [4, 3]) { clr(); P.count = n; await atk('BS65-045'); r.push(O.trash.length); }`,
  [1, 0, 1, 'false,false,true', 'true', 3, 0]);
T('BS65-055: summoned only with no Spirit and no Spirit card in the Trash; a counter and a card from the bottom; at LV5 a "Holies" Magic card returns',
  `for (const w of ['none', 'field', 'trash', 'magic']) { clr(); if (w === 'field') put(P, plain); if (w === 'trash') P.trash = cards(1); if (w === 'magic') P.trash = [mkInst(def({ type: 'Magic' }))]; r.push(!!summonOK(P, CARDS['BS65-055'])); }
   clr(); const b = P.deck[P.deck.length - 1]; await sum('BS65-055'); r.push([P.count, P.hand.includes(b)].join());
   for (const [lv, f, t] of [[3, 'Holies', 'Magic'], [2, 'Holies', 'Magic'], [3, 'Other', 'Magic'], [3, 'Holies', 'Spirit']]) { clr(); P.trash = [mkInst(fam(f, { type: t }))]; await atk('BS65-055', lv); r.push(P.hand.length); }`,
  [true, false, false, true, '1,true', 1, 0, 0, 0]);
T('BS65-060: needs "The ExtremePartner, Zetter" (also Soul State); set it stays; Burst destroys the highest cost and it is summoned; a hit draws two, then the Hand goes down to five, no hit does nothing',
  `for (const w of ['field', 'soul', 'none']) { clr(); const id = nm('The ExtremePartner, Zetter'); if (w === 'field') put(P, id); if (w === 'soul') P.soulState.push(mkInst(id)); r.push(!!summonOK(P, CARDS['BS65-060'])); }
   for (const id of ['BS65-060', def({ burst: { when: 'LIFE_DECREASE', actions: [{ do: 'DRAW', n: 1 }] } })]) { clr(); P.burst = mkInst(id); await oppDo({ do: 'DISCARD_OPP_BURST' }); r.push(!!P.burst); }
   for (const when of ['LIFE_DECREASE', 'OPP_ATTACK']) { clr(); P.reserve.n = 5; put(P, nm('The ExtremePartner, Zetter')); const a = pl({ cost: 3 }), b = put(O, ult({ cost: 6 })); r.push([await burst('BS65-060', when), inn(a, b)].join()); }
   for (const [c, h] of [[7, 5], [7, 1], [8, 5]]) { clr(); P.hand = cards(h); O.deck = cards(3, def({ cost: c })); await sum('BS65-060'); r.push([P.hand.length, P.trash.length].join()); }`,
  [true, true, false, true, false, 'true,true,false', 'false,true,true', '5,2', '3,0', '5,0']);
T('BS66-062: summoned a counter and a "Heat Contract" Spirit card back; braved attack destroys one with BP up to its own, two while on a "Heat Contract" Spirit',
  `for (const [f, t] of [['Heat Contract', 'Spirit'], ['Heat Contract', 'Brave'], ['Other', 'Spirit']]) { clr(); P.trash = [mkInst(fam(f, { type: t }))]; await sum('BS66-062'); r.push([P.count, P.hand.length].join()); }
   for (const [f, on] of [['Heat Contract', 1], ['Scarlet Flame', 1], ['Heat Contract', 0]]) { clr(); const s = put(P, fam(f, bp(3000))); if (on) s.brave = mkInst('BS66-062'); const L = [pl(bp(7000)), pl(bp(7000)), pl(bp(8000))]; await atk(s); r.push(L.filter(x => O.spirits.includes(x)).length); }`,
  ['1,1', '1,0', '1,0', 1, 2, 3]);
T('BS68-008: set, once per turn a red-only "Devotee"/"Concluser" Spirit that attacks draws; from LV2 a red one destroys the lowest BP Spirit/Ultimate',
  `for (const [f, c] of [['Devotee', ['red']], ['Concluser', ['red']], ['Devotee', ['red', 'blue']], ['Other', ['red']], ['Devotee', ['blue']]]) { clr(); await mir('BS68-008'); const s = put(P, fam(f, cs(...c))); await atk(s); const a = P.hand.length; await atk(s); r.push(a + '' + P.hand.length); }
   for (const [lv, f, c] of [[2, 'Devotee', ['red', 'blue']], [2, 'Concluser', ['red']], [1, 'Devotee', ['red']], [2, 'Devotee', ['blue']], [2, 'Other', ['red']]]) { clr(); at(P, 'BS68-008', lv); const a = pl(bp(4000)), b = put(O, ult({ levels: [{ lv: 3, cores: 1, bp: 3000 }] })); await atk(put(P, fam(f, cs(...c)))); r.push(inn(a, b)); }`,
  ['11', '11', '00', '00', '00', 'true,false', 'true,false', 'true,true', 'true,true', 'true,true']);
T('BS68-049: its attack that reduces the Life gives a Life; from LV2 a counter, and with four opposing Life and "Contractor Kinich-Ahau" once per turn it cannot be blocked and is unaffected this battle',
  `clr(); const s0 = at(P, 'BS68-049', 1), o0 = put(P, plain); await fire('ALLY_LIFE_HIT', null, { attacker: s0 }); r.push(P.life); await fire('ALLY_LIFE_HIT', null, { attacker: o0 }); r.push(P.life);
   for (const [lv, l, n, two] of [[2, 4, 'Contractor Kinich-Ahau', 0], [2, 3, 'Contractor Kinich-Ahau', 0], [2, 4, 'Other', 0], [1, 4, 'Contractor Kinich-Ahau', 0], [2, 4, 'Contractor Kinich-Ahau', 1]]) { clr(); O.life = l; put(P, gw(n)); const b = pl(); if (two) await atk('BS68-049', lv); const s = await atk('BS68-049', lv); r.push([P.count, !blockedByMark(s, b), imm(s, 'Magic', ['red'])].join()); }`,
  [6, 6, '1,false,1', '1,true,0', '1,true,0', '0,true,0', '2,true,0']);
T('BS70-066: Burst: opposing Cost 4 or more can not attack, then it is summoned; summoned and attacking a Brave, then Cost 6 or less, with five counters Cost 9 or less',
  `clr(); P.reserve.n = 3; const a = pl({ cost: 4 }), b = pl({ cost: 3 }); r.push(await burst('BS70-066', 'LIFE_DECREASE')); step('ATTACK', 'opponent'); r.push([!cantAttack(O, a), !cantAttack(O, b)].join());
   for (const [n, c, t] of [[0, 6, 's'], [0, 7, 's'], [5, 9, 's'], [5, 10, 'a'], [5, 9, 'a']]) { clr(); P.count = n; const h = pl({ cost: 12 }); h.brave = mkInst(def({ type: 'Brave' })); const x = pl({ cost: c }); if (t === 's') await sum('BS70-066'); else await atk('BS70-066'); r.push([!!h.brave, inn(x)].join()); }`,
  [true, 'false,true', 'false,false', 'false,true', 'false,false', 'false,true', 'false,false']);
T('BS71-026: set, once per turn one "Contractor Ra-Harakhti" or a "Concluser" & "Weapon Insect" Spirit card of the top four, the rest to the bottom; attack banishes three opposing Trash cards',
  `for (const id of [nm('Contractor Ra-Harakhti', { type: 'Nexus' }), fam(['Concluser', 'Weapon Insect']), fam('Concluser'), fam(['Concluser', 'Weapon Insect'], { type: 'Magic' })]) { clr(); P.deck = [mkInst(id)].concat(cards(6)); await mir('BS71-026', 1); r.push([P.hand.length, P.trash.length, P.deck.length].join()); }
   clr(); P.deck = Array.from({ length: 9 }, () => mkInst(nm('Contractor Ra-Harakhti'))); await mir('BS71-026', 1); P.mirage = null; await mir('BS71-026', 1); r.push(P.hand.length);
   clr(); O.trash = cards(5); await atk('BS71-026'); r.push(O.trash.length); clr(); O.trash = cards(5); await sum('BS71-026'); r.push(O.trash.length);`,
  ['1,0,6', '1,0,6', '0,0,7', '0,0,7', 1, 2, 5]);
T('BS71-062: on a Spirit unaffected by red, purple and white Spirit/Ultimate/Nexus/Magic; on the Nexus the Hand is unaffected while it is five or less',
  `clr(); const s = put(P, def({ cost: 5 })); r.push(imm(s)); s.brave = mkInst('BS71-062'); r.push(imm(s), imm(s, 'Magic'), imm(s, 'Brave'));
   for (const [k, on] of [[5, 1], [6, 1], [5, 0]]) { clr(); const n = put(P, gw('SilverWheelContractor')); if (on) n.brave = mkInst('BS71-062'); P.hand = cards(k); r.push(!!handLocked(P, { p: O, opp: P, src: pl(), ctx: {} }, P.hand[0])); }`,
  ['000000', '110100', '110100', '000000', true, false, false]);
T('BS72-041: set it stays; Burst on an opposing attack: your "Machine Beast" Spirits are unaffected this turn (later ones too), then it is summoned; +5000 and exhausted blocks in the opposing Attack Step; blocking from LV2 a core',
  `clr(); P.burst = mkInst('BS72-041'); await oppDo({ do: 'DISCARD_OPP_BURST' }); r.push(!!P.burst);
   clr(); P.reserve.n = 3; const a = put(P, fam('Machine Beast')), b = put(P, plain); r.push(await burst('BS72-041', 'OPP_ATTACK')); const c = put(P, fam('Machine Beast')); fieldList(P); r.push([a, b, c].map(x => imm(x, 'Magic', ['red'])).join(), imm(P.spirits.find(x => x.id === 'BS72-041'), 'Magic', ['red'])); G.turnNo++; r.push(imm(a, 'Magic', ['red']));
   for (const [st, w] of [['ATTACK', 'opponent'], ['ATTACK', 'player'], ['MAIN', 'opponent']]) { clr(); const s = at(P, 'BS72-041', 1); s.exhausted = true; step(st, w); r.push([bpOf(s), flagActive(P, 'BLOCK_EXHAUSTED', s)].join()); }
   for (const lv of [2, 1]) { clr(); const s = at(P, 'BS72-041', lv), n = s.cores; await fire('BLOCKS', s, { blocker: s }); r.push(s.cores - n); }`,
  [true, true, '1,0,1', '1', '0', '11000,true', '6000,false', '6000,false', 1, 0]);
T('BS76-052: summoned and attacking with "Contractor Huracan" a card, then a discard; a discarded "Roaring Azure" card gives a counter; sealed from LV2 a "Roaring Azure" Spirit that attacks discards five',
  `for (const [n, f, t] of [['Contractor Huracan', 'Roaring Azure', 's'], ['Contractor Huracan', 'Other', 's'], ['Other', 'Roaring Azure', 's'], ['Contractor Huracan', 'Roaring Azure', 'a']]) { clr(); put(P, gw(n)); P.deck = cards(5, fam(f)); if (t === 's') await sum('BS76-052'); else await atk('BS76-052'); r.push([P.hand.length, P.trash.length, P.count].join()); }
   for (const [lv, f, se] of [[2, 'Roaring Azure', 1], [2, 'Roaring Azure', 0], [1, 'Roaring Azure', 1], [2, 'Other', 1]]) { clr(); P.lifeSoul = !!se; at(P, 'BS76-052', lv); await atk(put(P, fam(f))); r.push(O.trash.length); } P.lifeSoul = false;`,
  ['0,1,1', '0,1,0', '0,0,0', '0,1,1', 5, 0, 0, 0]);
