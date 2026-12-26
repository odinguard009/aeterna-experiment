// v0.282.0, Contract Advent batch: every printed sentence acts when its condition holds and stays silent when it does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
import { PRE } from './lib/card_pre.mjs';
const X = ` const F = f => put(P, fam(f)), OPP = (o = {}, n = 1) => Array.from({ length: n }, () => put(O, def(o))), ex = L => { L.forEach(s => { s.exhausted = true; }); return L; };
  const ca = (id, o, c, extra = {}) => { const go = (st, who, where, cnt, soulC, tgt) => { clr(); step(st, who); P.count = cnt; P.reserve.n = 6; P.reserve.soul = soulC; const h = mkInst(id); P.hand = [h]; if (tgt) put(P, def(tgt)); return contractAdventTargets(P, h, where).length; };
    const at4 = [['MAIN', 'player', 'main'], ['MAIN', 'player', 'flash'], ['ATTACK', 'player', 'flash'], ['ATTACK', 'opponent', 'flash']], on = at4.map(a => go(...a, c, true, o)), best = at4[on.indexOf(1)] || at4[2];
    const bad = [go(...best, c, true, { families: ['Sample'] }), go(...best, c, false, o)]; if (c) bad.push(go(...best, c - 1, true, o)); return on.join('') + '/' + bad.join('') + (extra.free ? '/' + go(...best, extra.free, false, o) + go(...best, extra.free - 1, false, o) : ''); };
  const both = async (id, prep, get) => { for (const f of [sum, advs]) { clr(); prep(); await f(id); r.push(get()); } };`;
const T = (name, code, want, decide) => test(name, async () => { const got = await run(PRE + X + 'const r = []; ' + code + '; return r;', decide); assert.deepEqual(got, want, JSON.stringify(got)); });

const YOURS = '1110', EITHER = '0011', MAIN = '1000';
const CAD = [['BS61-030', 'Mystery Contract', 3, EITHER], ['BS61-052', 'Cloud Contract', 1, EITHER], ['BS61-052', 'Imaginary Beast', 1, EITHER], ['BS62-022', 'Blood Contract', 1, YOURS], ['BS62-022', 'Nightling', 1, YOURS], ['BS62-024', 'Blood Contract', 4, MAIN], ['BS62-024', 'Spiritual Beast', 4, MAIN],
  ['BS62-033', 'Thunder Contract', 1, YOURS], ['BS62-033', 'Blade Insect', 1, YOURS], ['BS63-013', 'Blade Contract', 1, EITHER], ['BS63-074', 'King Contract', 1, YOURS], ['BS64-009', 'Assault Contract', 2, YOURS], ['BS64-039', 'Zero Contract', 3, EITHER, 4], ['BS64-055', 'King Contract', 4, YOURS, 6], ['BS65-009', 'Sky Contract', 4, EITHER, 5],
  ['BS65-024', 'Mystery Contract', 2, YOURS], ['BS65-025', 'Flower Contract', 1, EITHER], ['BS65-047', 'Artificial Contract', 5, YOURS], ['BS66-010', 'Assault Contract', 3, EITHER], ['BS66-026', 'Jade Contract', 1, EITHER], ['BS66-027', 'Jade Contract', 1, YOURS], ['BS67-033', 'Machine Contract', 3, EITHER], ['BS68-026', 'Thunder Contract', 0, YOURS], ['BS68-026', 'Jade Contract', 0, YOURS],
  ['BS68-029', 'Thunder Contract', 2, EITHER], ['BS68-029', 'Jade Contract', 2, EITHER], ['BS62-007', 'Sky Contract', 0, YOURS], ['BS63-002', 'Blade Contract', 0, YOURS], ['BS63-010', 'Blade Contract', 0, YOURS], ['BS66-005', 'Heat Contract', 0, EITHER], ['BS66-046', 'Wave Contract', 0, MAIN], ['BS68-003', 'Blade Contract', 0, EITHER], ['BS69-038', 'Machine Contract', 0, EITHER], ['BS62-062', 'Azure Contract', 4, YOURS],
  ['CB30-020', 'Enemy', 3, EITHER], ['BS61-XX02', 'Jade Thunder', 4, EITHER], ['BS62-XX02', 'Azure Wave', 4, EITHER], ['CB31-X05', { name: 'Kamen Rider Gaim' }, 7, YOURS], ['BSC46-018', { name: 'Muu' }, 0, YOURS], ['CB25-038', { families: ['School'], cost: 3 }, 0, YOURS], ['CB26-054', { name: 'Sengoku Subaru' }, 0, EITHER], ['CB26-054', { name: 'Mr. BLACK' }, 0, EITHER], ['CB30-038', { name: 'Kamen Rider Geats' }, 2, EITHER],
  ['CB30-051', { name: 'Kamen Rider Gotchard' }, 3, EITHER], ['CB31-014', { name: 'Kamen Rider W' }, 3, EITHER, 6], ['CB32-007', { name: 'Ultraman Arc' }, 2, YOURS], ['CB32-017', { name: 'Ultraman Geed' }, 0, YOURS], ['PB41-005', { name: 'Ultraman Zett' }, 3, EITHER, 4], ['PB46-003', { name: 'Kamen Rider Den-O' }, 2, EITHER], ['PC10-001', { name: 'WILD TIGER' }, 0, EITHER], ['PC10-001', { name: 'Kaburagi T. Kotetsu' }, 0, EITHER],
  ['SD70-001', { families: ['Wild'], color: 'blue', colors: ['blue'] }, 0, YOURS], ['SD70-004', { families: ['Lovers Arcana'], color: 'blue', colors: ['blue'] }, 0, EITHER], ['SD70-009', { families: ['Magician Arcana'], color: 'blue', colors: ['blue'] }, 4, YOURS]];
T('Contract Advent: the printed target, Count and turn; no other target, no lower Count, no advent without the Soul Core except from the printed Count on',
  `for (const [id, o, c, on, free] of ${JSON.stringify(CAD)}) { const got = ca(id, typeof o === 'string' ? { families: [o] } : o, c, { free }), want = on + '/00' + (c ? '0' : '') + (free ? '/10' : ''); if (got !== want) r.push([id, got, want]); }
   for (const [id, o] of [['SD70-001', { families: ['Wild'] }], ['SD70-001', { color: 'blue', colors: ['blue'] }], ['CB25-038', { families: ['School'], cost: 2 }], ['CB31-014', { name: 'Kamen Rider Woz' }], ['PC10-001', { name: 'Kotetsu-Tiger' }]]) r.push(ca(id, o, CARDS[id].contractAdvent.counterGe || 0).slice(0, 4));`,
  ['0000', '0000', '0000', '0000', '0000']);
T('Contract Advent treated as if the Soul Core was sent: once a turn for the same name; PC10-001 only in the opposing Attack Step',
  `for (const [id, o, c] of [['BS65-009', { families: ['Sky Contract'] }, 5], ['PC10-001', { name: 'WILD TIGER' }, 0]]) { clr(); step('ATTACK', 'opponent'); P.count = c; const a = put(P, def(o), 3), b = put(P, def(o), 3), h = mkInst(id), h2 = mkInst(id); P.hand = [h, h2]; const L = contractAdventTargets(P, h, 'flash'); r.push(L.length); await doContractAdvent(P, h, L[0], 'flash'); await flushBursts(); r.push(P.spirits.includes(h), P.trashCores.soul, contractAdventTargets(P, h2, 'flash').length); P.reserve.soul = true; r.push(contractAdventTargets(P, h2, 'flash').length > 0); }
   clr(); step('ATTACK'); put(P, def({ name: 'WILD TIGER' }), 3); const h = mkInst('PC10-001'); P.hand = [h]; r.push(contractAdventTargets(P, h, 'flash').length);`,
  [2, true, false, 0, true, 2, true, false, 0, true, 0]);
const OCREF = [['BS61-030', 5], ['BS61-052', 5]];
T('BS61-030, BS61-052: from the Over Count on, attacking or blocking refreshes the Spirit once a turn',
  `for (const [id, c] of ${JSON.stringify(OCREF)}) for (const [n, t] of [[c, 'ATTACKS'], [c, 'BLOCKS'], [c - 1, 'ATTACKS']]) { clr(); P.count = n; const s = at(P, id, 1); step('ATTACK'); for (let i = 0; i < 2; i++) { s.exhausted = true; await fire(t, s, { attacker: s }); r.push(s.exhausted); } }`,
  [false, true, false, true, true, true, false, true, false, true, true, true]);
T('BS61-030: summoned or advented, an exhausted Spirit/Ultimate goes to the deckbottom; from Count 5 two cards are revealed and a Jade Thunder card is summoned free, the rest discarded',
  `for (const [c, e, f] of [[5, 1, 'Jade Thunder'], [4, 1, 'Jade Thunder'], [5, 0, 'Sample']]) await both('BS61-030', () => { P.count = c; const L = [put(O, ult())]; if (e) ex(L); P.deck.unshift(mkInst(fam(f, { cost: 7 })), mkInst(plain)); P.reserve.n = 2; }, () => [O.spirits.length, P.spirits.length, P.trash.length]);`,
  [[0, 2, 1], [0, 2, 1], [0, 1, 0], [0, 1, 0], [1, 1, 2], [1, 1, 2]]);
T('BS61-052: only when advented, the decktop goes to the Hand; a Golden Cloud card gives a counter',
  `for (const f of ['Golden Cloud', 'Sample']) await both('BS61-052', () => P.deck.unshift(mkInst(fam(f))), () => [P.hand.length, P.count, P.deck.length]);`,
  [[0, 0, 13], [1, 1, 12], [0, 0, 13], [1, 0, 12]]);
T('BS62-022: advented it discards one and sets a Blood Crystal Mirage from the Trash; the old Mirage changes places with it; with an empty Deck too, not when Decks can\'t be discarded; Over Count: two cores of the Field go to the Reserve',
  `for (const [f, n, old] of [['Blood Crystal', 5, 0], ['Blood Crystal', 5, 1], ['Blood Crystal', 0, 0], ['Sample', 5, 0]]) { clr(); const o = old ? await mir('BS71-027') : null; P.deck = cards(n); const m = mkInst(fam(f, { mirage: { cost: 2 } })); P.trash = [m]; await advs('BS62-022'); r.push([P.mirage === m, P.trash.length, !!o && P.trash.includes(o), P.hand.length]); }
   clr(); const m = mkInst(fam('Blood Crystal', { mirage: { cost: 2 } })); P.trash = [m]; await sum('BS62-022'); r.push(P.mirage === m);
   for (const c of [5, 4]) { clr(); P.count = c; put(O, nx(), 3); await atk('BS62-022'); r.push(O.reserve.n); }`,
  [[true, 1, false, 0], [true, 2, true, 0], [true, 0, false, 0], [false, 2, false, 0], false, 2, 0]);
T('BS62-024: discards three, then a Blood Crystal Spirit card returns to the Hand; Over Count: once a turn five Blood Crystal cards of the Trash are banished to refresh, four are not enough',
  `for (const [f, n] of [['Blood Crystal', 12], ['Blood Crystal', 0], ['Sample', 12]]) await both('BS62-024', () => { P.deck = cards(n); P.trash = [mkInst(fam(f))]; }, () => [P.hand.length, P.trash.length]);
   for (const [c, n] of [[5, 11], [5, 4], [4, 5]]) { clr(); P.count = c; P.trash = cards(n, fam('Blood Crystal')).concat(cards(3)); const s = at(P, 'BS62-024', 1); for (let i = 0; i < 2; i++) { s.exhausted = true; await atk(s); r.push([s.exhausted, P.trash.length]); } }`,
  [[1, 3], [1, 3], [1, 0], [1, 0], [0, 4], [0, 4], [false, 9], [true, 9], [true, 7], [true, 7], [true, 8], [true, 8]]);
T('BS62-033: attacking, a counter and a core on a Spirit; Over Count: a Spirit or a Nexus is heavily exhausted and once a turn it refreshes',
  `for (const [c, nex] of [[4, 0], [4, 1], [2, 0]]) { clr(); P.count = c; const o = put(O, nex ? nx() : plain), s = at(P, 'BS62-033', 1), k = s.cores; for (let i = 0; i < 2; i++) { s.exhausted = true; await atk(s); r.push([P.count, s.cores - k, !!o.heavy, s.exhausted]); } }`,
  [[5, 1, true, false], [6, 2, true, true], [5, 1, true, false], [6, 2, true, true], [3, 1, false, true], [4, 2, true, false]]);
T('BS63-013: advented or attacking, a counter and one 10000 BP or less is destroyed; Over Count: another Scarlet Flame Spirit summoned or advented in your Attack Step refreshes it once a turn',
  `for (const bp of [10000, 11000]) { clr(); OPP({ bp }, 2); await advs('BS63-013'); r.push([P.count, O.spirits.length]); await atk('BS63-013'); r.push([P.count, O.spirits.length]); } clr(); OPP(); await sum('BS63-013'); r.push([P.count, O.spirits.length]);
   for (const [c, f, st, adv2] of [[4, 'Scarlet Flame', 'ATTACK', 0], [4, 'Scarlet Flame', 'ATTACK', 1], [3, 'Scarlet Flame', 'ATTACK', 0], [4, 'Sample', 'ATTACK', 0], [4, 'Scarlet Flame', 'MAIN', 0]]) { clr(); P.count = c; const s = at(P, 'BS63-013', 1); step(st); const go = async () => { s.exhausted = true; const x = F(f); await fire('ALLY_SUMMONED', x, { target: x, inst: x, subject: x, ...(adv2 ? { viaAdvent: true, adventer: x } : {}) }); return s.exhausted; }; r.push([await go(), await go()]); }`,
  [[1, 1], [2, 0], [1, 2], [2, 2], [0, 1], [false, true], [false, true], [true, true], [true, true], [true, true]]);
T('BS63-074: two counters, then the lowest cost is destroyed; Over Count: Flash in your turn once, with The PartnerLion Raon also as a pre-advent card, an Azure Wave Spirit of Cost 5 or less from the Trash',
  `clr(); const [a] = OPP({ cost: 3 }), [b] = OPP({ cost: 5 }); await atk('BS63-074'); r.push(P.count, O.spirits.includes(a), O.spirits.includes(b));
   for (const [c, under, f, cost, who] of [[4, 1, 'Azure Wave', 5, 'player'], [4, 2, 'Azure Wave', 5, 'player'], [3, 1, 'Azure Wave', 5, 'player'], [4, 0, 'Azure Wave', 5, 'player'], [4, 1, 'Sample', 5, 'player'], [4, 1, 'Azure Wave', 6, 'player'], [4, 1, 'Azure Wave', 5, 'opponent']]) { clr(); P.count = c; P.reserve.n = 5; const s = at(P, 'BS63-074', 1), R = nm('The PartnerLion Raon'); if (under === 1) s.under = [mkInst(R)]; if (under === 2) put(P, R); P.trash = cards(2, fam(f, { cost })); step('ATTACK', who); await use(s); await use(s); r.push(P.trash.length); }`,
  [2, false, true, 1, 1, 2, 2, 2, 2, 2]);
T('BS64-009: attacking draws one, two during Brave; Over Count and advented: Flash by discarding a card, one with its BP or less is destroyed, in either Attack Step',
  `for (const br of [0, 1]) { clr(); const s = at(P, 'BS64-009', 1); if (br) s.brave = mkInst(def({ type: 'Brave', brave: { bp: 1000, costGe: 0 } })); await atk(s); r.push(P.hand.length); }
   for (const [c, ad, h, bp, who] of [[4, 1, 1, 6000, 'player'], [4, 1, 1, 6000, 'opponent'], [3, 1, 1, 6000, 'player'], [4, 0, 1, 6000, 'player'], [4, 1, 0, 6000, 'player'], [4, 1, 1, 90000, 'player']]) { clr(); P.count = c; const s = at(P, 'BS64-009', 1); if (ad) adv(s); P.hand = cards(h); OPP({ bp }); step('ATTACK', who); await use(s); r.push([P.hand.length, O.spirits.length]); }`,
  [1, 2, [0, 0], [0, 0], [1, 1], [1, 1], [0, 1], [1, 1]]);
T('BS64-039: blocks while exhausted; Over Count: unaffected by Purple, Green and Yellow Spirits, Ultimates, Nexuses and Magic',
  `clr(); const s = at(P, 'BS64-039', 1); s.exhausted = true; step('ATTACK', 'opponent'); r.push(!!canBlockState(P, s)); const p = put(P, plain); p.exhausted = true; r.push(!!canBlockState(P, p));
   for (const c of [4, 3]) { P.count = c; for (const col of ['purple', 'green', 'yellow', 'red']) r.push(['Spirit', 'Ultimate', 'Nexus', 'Magic', 'Brave'].map(type => +!!fxImmune(P, s, { p: O, src: mkInst(def({ type, color: col })) })).join('')); }`,
  [true, false, '11110', '11110', '11110', '00000', '00000', '00000', '00000', '00000']);
T('BS64-055: Over Count and advented: Flash in your turn once: an Azure Wave card returns from the Trash, then an Azure Wave Spirit of Cost 8 or less is summoned for 1 cost',
  `for (const [c, ad, f, cost, who] of [[6, 1, 'Azure Wave', 8, 'player'], [6, 1, 'Azure Wave', 9, 'player'], [5, 1, 'Azure Wave', 8, 'player'], [6, 0, 'Azure Wave', 8, 'player'], [6, 1, 'Sample', 8, 'player'], [6, 1, 'Azure Wave', 8, 'opponent']]) { clr(); P.count = c; P.reserve.n = 5; const s = at(P, 'BS64-055', 1); if (ad) adv(s); P.trash = cards(2, fam(f, { cost })); step('ATTACK', who); await use(s); await use(s); r.push([P.trash.length, P.hand.length, P.spirits.length, P.trashCores.n]); }`,
  [[1, 0, 2, 1], [1, 1, 1, 0], [2, 0, 1, 0], [2, 0, 1, 0], [2, 0, 1, 0], [2, 0, 1, 0]]);
T('BS65-009: advented, a counter and three of 12000 BP or less are destroyed; Over Count: attacking draws two',
  `clr(); OPP({ bp: 12000 }, 4); OPP({ bp: 13000 }); await advs('BS65-009'); r.push(P.count, O.spirits.length); clr(); OPP(); await sum('BS65-009'); r.push(P.count, O.spirits.length); for (const c of [5, 4]) { clr(); P.count = c; await atk('BS65-009'); r.push(P.hand.length); }`,
  [1, 2, 0, 1, 2, 0]);
T('BS65-024: with The PartnerBug Gataru (Soul State and pre-advent too) the whole Hand, at least one card, is discarded to draw three; Over Count: attacking exhausts two',
  `for (const [w, h] of [[1, 2], [2, 2], [0, 2], [1, 0]]) await both('BS65-024', () => { if (w === 1) soul('The PartnerBug Gataru'); if (w === 2) put(P, nm('The PartnerBug Gataru')); P.hand = cards(h); }, () => [P.hand.length, P.trash.length]);
   for (const c of [5, 4]) { clr(); P.count = c; const L = OPP({}, 3); await atk('BS65-024'); r.push(L.filter(s => s.exhausted).length); }`,
  [[3, 2], [3, 2], [3, 2], [3, 2], [2, 0], [2, 0], [0, 0], [0, 0], 2, 0]);
T('BS65-025: a counter, then one exhausted Spirit/Ultimate to the deckbottom for every three counters; Over Count: a Life hit by a Flower Contract Spirit sends one more Life to the Trash, Can\'t Stack',
  `for (const [c, e] of [[2, 1], [5, 1], [1, 1], [2, 0]]) for (const f of [advs, atk]) { clr(); P.count = c; const L = OPP({}, 3); if (e) ex(L); await f('BS65-025'); r.push([P.count, O.spirits.length]); }
   for (const [c, f, n] of [[5, 'Flower Contract', 1], [5, 'Flower Contract', 2], [4, 'Flower Contract', 1], [5, 'Sample', 1]]) { clr(); P.count = c; for (let i = 0; i < n; i++) at(P, 'BS65-025', 1); const a = F(f); step('ATTACK'); G.attacker = a; await fire('ALLY_LIFE_HIT', a, { attacker: a, subject: a }); r.push(O.trashCores.n); }`,
  [[3, 2], [3, 2], [6, 1], [6, 1], [2, 3], [2, 3], [3, 3], [3, 3], 1, 1, 0, 0]);
T('BS65-047: attacking discards three from the opposing Deck; at the end of the battle, with 20 cards in the opposing Trash, two Life go to the Reserve; Over Count: the Spirit with the highest cost is destroyed',
  `for (const n of [17, 16]) { clr(); O.trash = cards(n); await atk('BS65-047'); r.push(O.trash.length, O.life); await end(); r.push(O.life, O.reserve.n); }
   for (const c of [9, 8]) { clr(); P.count = c; const [a] = OPP({ cost: 3 }), [b] = OPP({ cost: 5 }), u = put(O, ult({ cost: 9 })); await atk('BS65-047'); r.push([a, b, u].map(s => +O.spirits.includes(s)).join('')); }`,
  [20, 5, 3, 2, 19, 5, 5, 0, '101', '111']);
T('BS66-010: a counter, then one with 10000 BP + 2000 per counter or less is destroyed; Over Count and advented: Flash once, a destroyed opposing Nexus draws two',
  `for (const bp of [14000, 14001]) await both('BS66-010', () => { P.count = 1; OPP({ bp }); }, () => [P.count, O.spirits.length]);
   for (const [c, ad, n, who] of [[4, 1, 2, 'player'], [4, 1, 2, 'opponent'], [3, 1, 2, 'player'], [4, 0, 2, 'player'], [4, 1, 0, 'player']]) { clr(); P.count = c; for (let i = 0; i < n; i++) put(O, nx()); const s = at(P, 'BS66-010', 1); if (ad) adv(s); step('ATTACK', who); await use(s); await use(s); r.push([O.nexus.length, P.hand.length]); }`,
  [[2, 0], [2, 0], [2, 1], [2, 1], [1, 2], [1, 2], [2, 0], [2, 0], [0, 0]]);
T('BS66-026: a counter and one heavily exhausted; Over Count: in your Attack Step the opponent can\'t end it, whoever attacks',
  `await both('BS66-026', () => OPP({}, 2), () => [P.count, O.spirits.filter(s => s.heavy).length]); for (const c of [6, 5]) { clr(); P.count = c; at(P, 'BS66-026', 1); r.push(nend(put(P, plain))); }`,
  [[1, 1], [1, 1], true, false]);
T('BS66-027: a counter, then one exhausted for every two counters, protected Spirits too; Over Count: attacking returns an exhausted one to the deckbottom',
  `const prot = { effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self' }] }; for (const c of [1, 3, 0]) await both('BS66-027', () => { P.count = c; OPP(prot, 3); }, () => [P.count, O.spirits.filter(s => s.exhausted).length]);
   for (const [c, e] of [[5, 1], [4, 1], [5, 0]]) { clr(); P.count = c; const L = OPP(); if (e) ex(L); await atk('BS66-027'); r.push(O.spirits.length); }`,
  [[2, 1], [2, 1], [4, 2], [4, 2], [1, 0], [1, 0], 0, 1, 1]);
T('BS67-033: a counter, from Count 4 one goes to the deckbottom; Over Count: attacking or blocking 5000 BP and, during Brave, one refresh a turn',
  `for (const c of [3, 2]) await both('BS67-033', () => { P.count = c; OPP(); }, () => [P.count, O.spirits.length]);
   for (const [c, br, t] of [[4, 1, 'ATTACKS'], [4, 1, 'BLOCKS'], [4, 0, 'ATTACKS'], [3, 1, 'ATTACKS']]) { clr(); P.count = c; const s = at(P, 'BS67-033', 1); if (br) s.brave = mkInst(def({ type: 'Brave', brave: { bp: 1000, costGe: 0 } })); step('ATTACK'); if (t === 'ATTACKS') G.attacker = s; else { G.attacker = OPP()[0]; G.blocker = s; } const b = bpOf(s), x = []; for (let i = 0; i < 2; i++) { s.exhausted = true; await fire(t, s, { attacker: G.attacker, blocker: G.blocker }); x.push(bpOf(s) - b, s.exhausted); } r.push(x); }`,
  [[4, 0], [4, 0], [3, 1], [3, 1], [5000, false, 10000, true], [5000, false, 10000, true], [5000, true, 10000, true], [0, true, 0, true]]);
T('BS68-026: exhausts one, summoned from the Deck heavily instead; Over Count: attacking removes up to two cards of the opposing Trash from the game',
  `await both('BS68-026', () => OPP({}, 2), () => [O.spirits.filter(s => s.exhausted).length, O.spirits.filter(s => s.heavy).length]); clr(); OPP({}, 2); await sum('BS68-026', { viaDeck: true }); r.push([O.spirits.filter(s => s.exhausted).length, O.spirits.filter(s => s.heavy).length]);
   for (const c of [3, 2]) { clr(); P.count = c; O.trash = cards(3); await atk('BS68-026'); r.push(O.trash.length); }`,
  [[1, 0], [1, 0], [1, 1], 1, 3]);
T('BS68-029: a counter and two cores on a Spirit; Over Count: Flash in either Attack Step, returning to the Hand exhausts one',
  `await both('BS68-029', () => {}, () => [P.count, P.spirits[0].cores - CARDS['BS68-029'].levels[0].cores]); for (const [c, who, st] of [[5, 'player', 'ATTACK'], [5, 'opponent', 'ATTACK'], [4, 'player', 'ATTACK'], [5, 'player', 'MAIN']]) { clr(); P.count = c; const [o] = OPP(), s = at(P, 'BS68-029', 1); step(st, who); await use(s); r.push([P.hand.includes(s), o.exhausted]); }`,
  [[1, 2], [1, 2], [true, true], [true, true], [false, false], [false, false]]);
T('BS62-007: a core of the Trash (not the Soul Core) on it; once a turn a card for every four counters; Over Count: 5000 BP and it attacks a Spirit',
  `for (const [c, n, so] of [[8, 1, 0], [4, 0, 1], [3, 1, 0]]) { clr(); P.count = c; P.trashCores = { n, soul: !!so }; const s = await advs('BS62-007'), k = s.cores; r.push([k - CARDS[s.id].levels[0].cores, P.hand.length, P.trashCores.soul]); await atk(s); r.push(P.hand.length); }
   for (const [c, u] of [[2, 0], [1, 0], [2, 1]]) { clr(); P.count = c; const o = put(O, u ? ult() : plain), s = at(P, 'BS62-007', 1), b = bpOf(s); await atk(s); r.push([bpOf(s) - b, !!s.atkT && s.atkT.s === o]); }`,
  [[1, 2, false], 2, [0, 1, true], 1, [1, 0, false], 0, [5000, true], [0, false], [5000, false]]);
T('BS63-002: a counter, then a Scarlet Flame Spirit of Cost 3 or less is summoned from the Hand, paid; Over Count: a card and a Spirit of 5000 BP or less destroyed',
  `for (const [f, cost, n] of [['Scarlet Flame', 3, 6], ['Scarlet Flame', 4, 6], ['Sample', 3, 6], ['Scarlet Flame', 3, 0]]) await both('BS63-002', () => { P.reserve.n = n; P.hand = [mkInst(fam(f, { cost, reduction: {} }))]; }, () => [P.count, P.hand.length, P.trashCores.n]);
   for (const [c, bp] of [[2, 5000], [1, 5000], [2, 6000]]) { clr(); P.count = c; OPP({ bp }); await atk('BS63-002'); r.push([P.hand.length, O.spirits.length]); }`,
  [[1, 0, 3], [1, 0, 3], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 0], [0, 1], [1, 1]]);
T('BS63-010: a counter and a Nexus destroyed without its effects; Over Count: a Spirit of 7000 BP or less destroyed, and two cards when a Bladra is among its pre-advent cards',
  `const N = nx({ effects: [{ trigger: 'DESTROYED', actions: [{ do: 'DRAW', n: 1 }] }] }); await both('BS63-010', () => put(O, N), () => [P.count, O.nexus.length, O.hand.length]);
   for (const [c, nme, bp] of [[3, 'Wanderer Dan\\'s Bladra', 7000], [3, 'Bladragon', 7000], [3, 'Sample', 7000], [2, 'Bladra', 7000], [3, 'Bladra', 8000]]) { clr(); P.count = c; OPP({ bp }); const s = at(P, 'BS63-010', 1); s.under = [mkInst(nm(nme))]; await atk(s); r.push([O.spirits.length, P.hand.length]); }`,
  [[1, 0, 0], [1, 0, 0], [0, 2], [0, 2], [0, 0], [1, 0], [1, 2]]);
T('BS66-005: advented, a counter and two of 7000 BP or less destroyed; Over Count and advented: Flash in your turn once, exhausting it draws two',
  `clr(); OPP({ bp: 7000 }, 3); await advs('BS66-005'); r.push(P.count, O.spirits.length); for (const [c, ad, who] of [[2, 1, 'player'], [1, 1, 'player'], [2, 0, 'player'], [2, 1, 'opponent']]) { clr(); P.count = c; const s = at(P, 'BS66-005', 1); if (ad) adv(s); step('ATTACK', who); await use(s); s.exhausted = false; await use(s); r.push(P.hand.length); }`,
  [1, 1, 2, 0, 0, 0]);
T('BS66-046: advented or attacking, as many cards as its level are discarded from the opposing Deck; Over Count: one with its cost or less is destroyed',
  `for (const [f, lv] of [[advs, 1], [advs, 2], [atk, 1], [atk, 2]]) { clr(); await f('BS66-046', lv); r.push(O.trash.length); } for (const [c, cost] of [[3, 4], [2, 4], [3, 5]]) { clr(); P.count = c; OPP({ cost }); await atk('BS66-046'); r.push(O.spirits.length); }`,
  [1, 2, 1, 2, 0, 1, 1]);
T('BS68-003: a counter, one of 5000 BP or less destroyed and a card; Over Count: once in your Main Step a Blade Contract Spirit card is Contract Advented from the Hand, sending the Soul Core',
  `for (const f of [advs, atk]) for (const bp of [5000, 6000]) { clr(); OPP({ bp }); await f('BS68-003'); r.push([P.count, O.spirits.length, P.hand.length]); }
   for (const [c, so, st] of [[5, 1, 'MAIN'], [4, 1, 'MAIN'], [5, 0, 'MAIN'], [5, 1, 'ATTACK']]) { clr(); P.count = c; P.reserve.soul = !!so; P.reserve.n = 5; const s = at(P, 'BS68-003', 1), t = F('Blade Contract'), h = mkInst('BS63-013'); P.hand = [h]; step(st); await use(s, st === 'MAIN' ? 'MAIN' : 'FLASH'); r.push([P.spirits.includes(h), P.trashCores.soul]); }`,
  [[1, 0, 1], [1, 1, 1], [1, 0, 1], [1, 1, 1], [true, true], [false, false], [false, false], [false, false]]);
T('BS69-038: advented and blocking, two counters and a core; Over Count: a Nexus goes to the deckbottom and a core from the Void to the Trash',
  `for (const [c, ad] of [[0, 1], [0, 0], [4, 0], [3, 0]]) { clr(); P.count = c; put(O, nx()); const s = at(P, 'BS69-038', 1), k = s.cores; if (ad) adv(s); step('ATTACK', 'opponent'); G.blocker = s; await fire('BLOCKS', s, { blocker: s }); r.push([P.count, s.cores - k, O.nexus.length, P.trashCores.n]); }`,
  [[2, 1, 1, 0], [0, 0, 1, 0], [4, 0, 0, 1], [3, 0, 1, 0]]);
T('BS62-062: attacking, the opponent can\'t end the Attack Step and it refreshes once a turn; Over Count: in your Attack Step a core of the Reserve sent to the Trash keeps it on the Field, exhausted, when an opposing effect takes it',
  `clr(); const s = at(P, 'BS62-062', 1); for (let i = 0; i < 2; i++) { s.exhausted = true; await atk(s); r.push(s.exhausted, nend(s)); }
   for (const [c, n, who, fx, why] of [[6, 2, 'player', 1, 'destroyed'], [6, 2, 'player', 1, 'returned'], [5, 2, 'player', 1, 'destroyed'], [6, 0, 'player', 1, 'destroyed'], [6, 2, 'opponent', 1, 'destroyed'], [6, 2, 'player', 0, 'destroyed']]) { clr(); P.count = c; P.reserve.n = n; const x = at(P, 'BS62-062', 1); step('ATTACK', who); G.fxBy = fx ? 'opponent' : null; if (why === 'returned') bounceCard(P, x, 'hand'); else removeSpirit(P, x, why, fx ? true : 'battle'); G.fxBy = null; await flushBursts(); r.push([P.spirits.includes(x), x.exhausted, P.trashCores.n]); }`,
  [false, true, true, true, [true, true, 1], [true, true, 1], [false, false, 0], [false, false, 0], [false, false, 0], [false, false, 0]]);
T('CB31-X05: advented or then attacking, one goes to the deckbottom, past protections other than Heavy Armor; Over Count and advented: a Life hit by a Kamen Spirit sends one more to the Reserve',
  `const no = { effects: [{ trigger: 'STATIC', flag: 'NO_RETURN', to: 'self' }] }; clr(); OPP(no, 2); const s = await advs('CB31-X05'); r.push(O.spirits.length); await atk(s); r.push(O.spirits.length); clr(); OPP(no); await atk('CB31-X05'); r.push(O.spirits.length);
   for (const [c, ad, f] of [[9, 1, 'Kamen'], [8, 1, 'Kamen'], [9, 0, 'Kamen'], [9, 1, 'Sample']]) { clr(); P.count = c; const x = at(P, 'CB31-X05', 1); if (ad) adv(x); const a = F(f); step('ATTACK'); G.attacker = a; await fire('ALLY_LIFE_HIT', a, { attacker: a, subject: a }); r.push(O.life, O.reserve.n); }`,
  [1, 0, 1, 4, 1, 5, 0, 5, 0, 5, 0]);
T('BSC46-018: advented or attacking, once a turn a counter and a card; Over Count: in your Attack Step your Muu Spirits cost one more',
  `clr(); const s = await advs('BSC46-018'); r.push(P.count, P.hand.length); await atk(s); r.push(P.count, P.hand.length); G.turnNo++; await atk(s); r.push(P.count, P.hand.length);
   for (const [c, name, st, who] of [[4, 'Muu', 'ATTACK', 'player'], [3, 'Muu', 'ATTACK', 'player'], [4, 'Sample', 'ATTACK', 'player'], [4, 'Muu', 'MAIN', 'player'], [4, 'Muu', 'ATTACK', 'opponent']]) { clr(); P.count = c; at(P, 'BSC46-018', 1); const m = put(P, nm(name)); m.exhausted = true; step(st, who); r.push(ccost(CARDS[m.id], m) - 2); }`,
  [1, 1, 1, 1, 2, 2, 1, 0, 0, 0, 0]);
T('CB25-038: once a turn for the same name three are revealed, a School card is added, the rest discarded; Over Count: at the start of your Attack Step a School Brave or Nexus card is put on the Field free',
  `for (const f of ['School', 'Sample']) await both('CB25-038', () => P.deck.unshift(mkInst(fam(f))), () => [P.hand.length, P.trash.length]); clr(); await sum('CB25-038'); await sum('CB25-038'); r.push(P.trash.length);
   for (const [c, f, type] of [[1, 'School', 'Nexus'], [1, 'School', 'Brave'], [0, 'School', 'Nexus'], [1, 'Sample', 'Nexus'], [1, 'School', 'Spirit']]) { clr(); P.count = c; P.reserve.n = 5; at(P, 'CB25-038', 1); P.hand = [mkInst(fam(f, { type, cost: 6, levels: [{ lv: 1, cores: type === 'Nexus' ? 0 : 1, bp: 1000 }], ...(type === 'Brave' ? { brave: { bp: 1000, costGe: 99 } } : {}) }))]; step('ATTACK'); await fire('START_ATTACK', null); r.push(P.hand.length); }`,
  [[1, 2], [1, 2], [0, 3], [0, 3], 3, 0, 0, 1, 1, 1]);
T('CB26-054: attacking or blocking discards the opposing Burst and refreshes once a turn; LV2 in the opposing Attack Step a battle won by your Spirit sends a Life to the Reserve, never the last',
  `for (const t of ['ATTACKS', 'BLOCKS']) { clr(); O.burst = mkInst('BS71-010'); const s = at(P, 'CB26-054', 1); for (let i = 0; i < 2; i++) { s.exhausted = true; await fire(t, s, { attacker: s }); r.push(!!O.burst, s.exhausted); } }
   for (const [lv, life, who] of [[2, 5, 'opponent'], [2, 1, 'opponent'], [1, 5, 'opponent'], [2, 5, 'player']]) { clr(); O.life = life; at(P, 'CB26-054', lv); const a = put(P, plain); step('ATTACK', who); await fire('ALLY_BATTLE_WIN', a, { subject: a, target: a }); r.push(O.life); }`,
  [false, false, false, true, false, false, false, true, 4, 1, 5, 5]);
T('CB30-020: a counter, then two cores of an opposing Spirit go to the Reserve, four by destroying an own Spirit; Over Count: once a turn a destroyed Enemy Spirit refreshes it',
  `for (const f of [advs, atk]) { clr(); const [o] = OPP(); o.cores = 6; await f('CB30-020'); r.push([P.count, 6 - o.cores, P.trash.length]); }
   for (const [c, f] of [[5, 'Enemy'], [4, 'Enemy'], [5, 'Sample']]) { clr(); P.count = c; const s = at(P, 'CB30-020', 1), a = F(f), b = F(f); step('ATTACK', 'opponent'); s.exhausted = true; await lost(a, 1); r.push(s.exhausted); s.exhausted = true; await lost(b, 1); r.push(s.exhausted); }`,
  [[1, 4, 2], [1, 4, 1], false, true, true, true, true, true]);
T('CB30-038: advented or blocking, once a turn a Spirit returns to the Hand, from Count 4 to the deckbottom instead; Over Count: in the opposing Attack Step it blocks while exhausted',
  `for (const c of [3, 4]) for (const t of [0, 1]) { clr(); P.count = c; OPP({}, 3); const s = t ? at(P, 'CB30-038', 1) : await advs('CB30-038'); if (t) await fire('BLOCKS', s, { blocker: s }); r.push([O.spirits.length, O.hand.length, O.deck.length]); await fire('BLOCKS', s, { blocker: s }); r.push(O.spirits.length); }
   for (const c of [4, 3]) { clr(); P.count = c; const s = at(P, 'CB30-038', 1); s.exhausted = true; step('ATTACK', 'opponent'); r.push(!!canBlockState(P, s)); }`,
  [[2, 1, 12], 2, [2, 1, 12], 2, [2, 0, 13], 2, [2, 0, 13], 2, true, false]);
T('CB30-051: a counter and a Chemy card from the Hand for 1 cost; Over Count during Brave: attacking or blocking, a Nexus card from the Trash for 1 cost',
  `for (const [id, n] of [['CB30-067', 3], ['CB30-059', 3], [plain, 3]]) for (const f of [advs, atk]) { clr(); P.reserve.n = n; P.hand = [mkInst(id)]; await f('CB30-051'); r.push([P.count, P.hand.length, P.trashCores.n]); }
   for (const [c, br, type] of [[5, 1, 'Nexus'], [5, 0, 'Nexus'], [3, 1, 'Nexus'], [5, 1, 'Spirit']]) for (const t of ['ATTACKS', 'BLOCKS']) { clr(); P.count = c; P.reserve.n = 3; P.trash = [mkInst(def({ type, cost: 5, levels: [{ lv: 1, cores: 0 }] }))]; const s = at(P, 'CB30-051', 1); if (br) s.brave = mkInst(def({ type: 'Brave', brave: { bp: 1000, costGe: 0 } })); step('ATTACK'); await fire(t, s, { attacker: s }); r.push([P.trash.length, P.trashCores.n]); }`,
  [[1, 0, 1], [1, 0, 1], [1, 0, 1], [1, 0, 1], [1, 1, 0], [1, 1, 0], [0, 1], [0, 1], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0]]);
T('CB31-014: advented, up to two exhausted ones return to the Hand or the deckbottom; Over Count: attacking or blocking heavily exhausts one',
  `for (const e of [1, 0]) { clr(); const L = OPP({}, 3); if (e) ex(L); await advs('CB31-014'); r.push(O.spirits.length, O.hand.length + O.deck.length); } for (const c of [5, 4]) for (const t of ['ATTACKS', 'BLOCKS']) { clr(); P.count = c; const [o] = OPP(), s = at(P, 'CB31-014', 1); await fire(t, s, { attacker: s }); r.push(!!o.heavy); }`,
  [1, 14, 3, 12, true, true, false, false]);
T('CB32-007: a counter and a Spirit to the Hand, from 20000 BP to the deckbottom instead; Over Count: a Nexus is destroyed',
  `for (const bp of [0, 20000]) { clr(); OPP(); put(O, ult()); const s = at(P, 'CB32-007', 1); if (bp) s.bpMod = bp; await atk(s); r.push([P.count, O.spirits.length, O.hand.length, O.deck.length]); } for (const c of [4, 2]) { clr(); P.count = c; put(O, nx()); await atk('CB32-007'); r.push(O.nexus.length); }`,
  [[1, 1, 1, 12], [1, 1, 0, 13], 0, 1]);
T('CB32-017: a purple Geed/Zero/Zett/Pega card discarded gives a counter and two cards; Over Count: two cores of a Spirit go to the Reserve',
  `for (const [name, color] of [['Ultraman Geed', 'purple'], ['Ultraman Zero', 'purple'], ['Ultraman Geed', 'red'], ['God-Sechs -Type Zero-', 'purple']]) await both('CB32-017', () => { P.hand = [mkInst(nm(name, { color }))]; }, () => [P.count, P.hand.length]);
   for (const c of [2, 1]) { clr(); P.count = c; const [o] = OPP(); o.cores = 4; await atk('CB32-017'); r.push(o.cores); }`,
  [[1, 2], [1, 2], [1, 2], [1, 2], [0, 1], [0, 1], [0, 1], [0, 1], 2, 4]);
T('PB41-005: advented, a Spirit goes to the deckbottom; Over Count: a summoned Special Aircraft sends up to four cores of a Grandwalker Nexus to the Void',
  `clr(); OPP(); put(O, ult()); await advs('PB41-005'); r.push(O.spirits.length, O.deck.length); for (const [c, name, k] of [[5, 'Special Aircraft 1 Sevenger', 6], [5, 'Special Aircraft 1 Sevenger', 3], [4, 'Special Aircraft 1 Sevenger', 6], [5, 'Sample', 6]]) { clr(); P.count = c; const g = put(O, gw('Sample GW'), k); at(P, 'PB41-005', 1); const x = put(P, nm(name)); await fire('ALLY_SUMMONED', x, { target: x, inst: x, subject: x }); r.push(g.cores); }`,
  [1, 13, 2, 0, 6, 6]);
T('PB46-003: a counter and the opposing Burst to the deckbottom; Over Count: attacking or blocking, once a turn it refreshes at the end of the battle',
  `await both('PB46-003', () => { O.burst = mkInst('BS71-010'); }, () => [P.count, !!O.burst, O.deck.length, O.trash.length]); for (const c of [6, 5]) { clr(); P.count = c; const s = at(P, 'PB46-003', 1); for (let i = 0; i < 2; i++) { s.exhausted = true; await atk(s); r.push(s.exhausted); await end(); r.push(s.exhausted); } }`,
  [[1, false, 13, 0], [1, false, 13, 0], true, false, true, true, true, true, true, true]);
T('PC10-001: one Spirit heavily exhausted, one more for each Red symbol up to two; LV2 advented: a Life hit by a NEXT Spirit in your Attack Step sends one more to the Reserve',
  `for (const n of [0, 1, 2, 3]) await both('PC10-001', () => { OPP({}, 4); put(O, ult()); for (let i = 0; i < n; i++) put(P, plain); }, () => O.spirits.filter(s => s.heavy).length); for (const [lv, ad, f, who] of [[2, 1, 'NEXT', 'player'], [1, 1, 'NEXT', 'player'], [2, 0, 'NEXT', 'player'], [2, 1, 'Sample', 'player'], [2, 1, 'NEXT', 'opponent']]) { clr(); const s = at(P, 'PC10-001', lv); if (ad) adv(s); const a = F(f); step('ATTACK', who); await fire('ALLY_LIFE_HIT', a, { attacker: a, subject: a }); r.push(O.life); }`,
  [1, 1, 2, 2, 3, 3, 3, 3, 4, 5, 5, 5, 5]);
T('SD70-001, SD70-004, SD70-009',
  `for (const [lv, cost] of [[1, 4], [2, 4], [2, 5]]) { clr(); OPP({ cost }); await atk('SD70-001', lv); r.push([P.hand.length, P.count, O.spirits.length]); } clr(); const [z] = OPP({ cost: 4 }); z.brave = mkInst(def({ type: 'Brave', cost: 5, brave: { bp: 0, costGe: 0 } })); await atk('SD70-001', 2); r.push(O.spirits.includes(z));
   await both('SD70-004', () => OPP({}, 2), () => [O.spirits.filter(s => s.exhausted).length, P.spirits[0].cores - 1]); for (const lv of [2, 1]) { clr(); OPP(); const s = at(P, 'SD70-004', lv); s.exhausted = true; await fire('BLOCKS', s, { blocker: s }); r.push([O.spirits[0].exhausted, s.exhausted]); }
   for (const cost of [9, 10]) await both('SD70-009', () => OPP({ cost }), () => O.spirits.length); for (const [lv, c, who] of [[2, 5, 'player'], [2, 4, 'player'], [1, 5, 'player'], [2, 5, 'opponent']]) { clr(); P.count = c; const s = at(P, 'SD70-009', lv), b = bpOf(s), y = csymbols(CARDS[s.id], s); step('ATTACK', who); r.push([bpOf(s) - b, csymbols(CARDS[s.id], s) - y, symbolsOn(P).red || 0]); }`,
  [[1, 0, 1], [1, 1, 0], [1, 1, 1], false, [1, 1], [1, 1], [true, false], [false, true], 0, 0, 1, 1, [10000, 1, 1], [10000, 0, 0], [0, 0, 0], [0, 0, 0]]);
T('BS61-XX02: Over Count: two heavily exhausted, or once a turn three cores on it; in your Attack Step an exhausted opposing Spirit makes the opponent discard a card',
  `for (const [c, f] of [[8, advs], [8, atk], [7, advs], [7, atk]]) { clr(); P.count = c; OPP({}, 3); O.hand = []; const s = await f('BS61-XX02'), k = s.cores - CARDS[s.id].levels[0].cores, h = O.spirits.filter(s => s.heavy).length; r.push((h === 2 && !k) || (!h && k === 3) ? 'one' : h + k); }
   for (const [c, who] of [[8, 'player'], [7, 'player'], [8, 'opponent']]) { clr(); P.count = c; O.hand = cards(3); at(P, 'BS61-XX02', 1); step('ATTACK', who); const [o] = OPP(); await FX_ACTIONS.EXHAUST_OPP.run({ p: P, opp: O, src: put(P, plain), ctx: {} }, { do: 'EXHAUST_OPP', n: 1 }); await flushBursts(); r.push(O.hand.length); }`,
  ['one', 'one', 0, 0, 2, 3, 3]);
T('BS62-XX02: Over Count: one of Cost 12 or less destroyed, or once a turn three cores on a Nexus; in your Attack Step the opponent blocks only by discarding a Magic card',
  `for (const [c, f, cost, n] of [[8, advs, 12, 0], [8, atk, 12, 0], [8, advs, 13, 1], [7, advs, 12, 1]]) { clr(); P.count = c; OPP({ cost }); const g = n ? put(P, nx()) : null; await f('BS62-XX02'); r.push([O.spirits.length, g ? g.cores : null]); }
   for (const [c, who] of [[8, 'player'], [7, 'player'], [8, 'opponent']]) { clr(); P.count = c; at(P, 'BS62-XX02', 1); const a = put(P, plain); step('ATTACK', who); G.attacker = a; r.push(!!blockTaxStatic(a, 'magic')); }`,
  [[0, null], [0, null], [1, 4], [1, 1], true, false, false]);
T('CB30-020: without destroying an own Spirit two cores go to the Reserve',
  `for (const f of [advs, atk]) { clr(); const [o] = OPP(); o.cores = 6; await f('CB30-020'); r.push([P.spirits.length, 6 - o.cores]); }`,
  [[1, 2], [1, 2]], d => (/destroy one of your/i.test(JSON.stringify(d)) ? false : undefined));
T('CB23-042, CB23-044: a Brave card named by an effect is summoned from the Hand as a Spirit',
  `for (const [id, name] of [['CB23-042', 'Suzuhara Toji'], ['CB23-044', 'Ikari Shinji']]) { clr(); P.reserve.n = 3; const b = mkInst(nm(name, { type: 'Brave', cost: 3, brave: { bp: 1000, costGe: 0 } })); P.hand = [b]; await sum(id); r.push(P.spirits.includes(b)); }`,
  [true, true]);
