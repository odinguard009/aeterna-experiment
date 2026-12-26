// v0.282.0, cards whose symbols count as another colour: every printed sentence acts when its condition holds and stays silent when it does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
import { PRE } from './lib/card_pre.mjs';
const X = ` const OPP = (o = {}, n = 1) => Array.from({ length: n }, () => put(O, def(o))), ex = L => { L.forEach(s => { s.exhausted = true; }); return L; };
  const cols = id => CARDS[id].colors || [CARDS[id].symbol], cost = id => effCost(P, CARDS[id]), blk = (att, o, c = 1) => { O.spirits = []; const b = put(O, def(o), c); G.blocker = null; return canBlockState(O, b) && !blockedByMark(att, b) && !noBlockLv(P, att, b) && !unblockableLow(P, att, b); };
  const both = async (id, prep, get, lv = 1) => { for (const f of [sum, atk]) { clr(); prep(); await (f === sum ? sum(id) : atk(id, lv)); r.push(get()); } };`;
const T = (name, code, want, decide) => test(name, async () => { const got = await run(PRE + X + 'const r = []; ' + code + '; return r;', decide); assert.deepEqual(got, want, JSON.stringify(got)); });

const SUMALSO = [['CB24-003', 'Kamen Rider Grease'], ['CB24-053', 'Kamen Rider Rogue'], ['CB24-015', 'Kamen Rider Build'], ['CB24-020', 'Kamen Rider Cross-Z'], ['CB24-049', 'Kamen Rider Build'], ['CB24-052', 'Kamen Rider Build'],
  ['CB24-058', 'Kamen Rider Build'], ['CB24-063', 'Kamen Rider Build'], ['CB26-010', 'NEXT'], ['CB26-035', 'NEXT'], ['CB26-045', 'NEXT'], ['CB26-055', 'NEXT']];
T('when summoning this card, the symbols of the named Spirits also count as the printed colours: one symbol for one reduction symbol, a symbol of a third colour too; other Spirits and other cards not',
  `for (const [id, n] of ${JSON.stringify(SUMALSO)}) { const k = CARDS[id], red = Object.keys(k.reduction), third = COLORS.find(c => !red.includes(c) && !k.effects[0].colors.includes(c)), o = n === 'NEXT' ? { families: ['NEXT'] } : { name: n };
     clr(); const full = cost(id); put(P, def({ ...o, color: third })); const one = full - cost(id); P.spirits = []; put(P, def({ color: third })); const no = full - cost(id); P.spirits = []; put(P, def({ ...o, color: third })); const other = CARDS[def({ cost: 5, color: red[0], reduction: { [red[0]]: 3 } })], oth = other.cost - effCost(P, other);
     if ([one, no, oth].join() !== '1,0,0') r.push(id + ' ' + [one, no, oth]); }`, []);
T('also treated: names that only look alike in English do not count, the ones that carry the Japanese name do',
  `for (const name of ['Gundam Aerial (Rebuild)', 'The PanzerBuild Maus', 'The OceanicFan Greaseticola', 'The Rogue Sha-Zoo', 'The Valkyrie Schwertlaute', 'Night Rogue', 'Evil Draw']) { clr(); const f = cost('CB24-015'); put(P, def({ name, color: 'green' })); r.push(f - cost('CB24-015')); }`,
  [0, 0, 0, 0, 0, 1, 1]);
const ME = [['CB30-023', 'red'], ['CB34-048', 'red'], ['CB30-029', 'red'], ['CB30-044', 'purple'], ['CB30-045', 'red'], ['CB30-048', 'red'], ['CB31-004', 'yellow'], ['CB31-008', 'yellow'], ['CB31-RV004', 'yellow'], ['CB34-047', 'red'], ['CB34-051', 'red'], ['SD64-RV003', 'yellow'], ['SD64-RV003', 'blue']];
T('this card/Spirit\'s symbol and reduction symbols are also treated as the printed colour; the colour of the card stays (official Q&A CB30-023)',
  `for (const [id, col] of ${JSON.stringify(ME)}) { clr(); const third = COLORS.find(c => c !== col && !CARDS[id].reduction[c] && !(CARDS[id].symbolColors || cols(id)).flat().includes(c)), f = cost(id); put(P, def({ color: col })); const a = f - cost(id); P.spirits = []; put(P, def({ color: third })); const b = f - cost(id);
     P.spirits = []; const s = at(P, id, 1), n = CARDS[def({ cost: 5, reduction: { [col]: 3 } })], m = CARDS[def({ cost: 5, reduction: { [third]: 3 } })], v = [a, b, 5 - effCost(P, n), 5 - effCost(P, m), ccolors(CARDS[id], s).join() === cols(id).join()];
     if (v.join() !== '1,0,' + CARDS[id].symbols + ',0,true') r.push(id + ' ' + v); }`, []);
T('BS63-011, BS61-X07: every other colour pays for the reduction symbols; one symbol pays for one',
  `for (const id of ['BS63-011', 'BS61-X07']) for (const c of COLORS) { clr(); const f = cost(id); put(P, def({ color: c })); if (f - cost(id) !== 1) r.push(id + c); }`, []);
T('SD62-007: it can\'t attack or block; its symbol counts as Red/Green only for a NERV card',
  `clr(); const s = at(P, 'SD62-007', 1); step('ATTACK'); r.push(!cantAttack(P, s)); step('ATTACK', 'opponent'); r.push(canBlockState(P, s)); step('MAIN');
   for (const [f, c] of [['NERV', 'red'], ['NERV', 'green'], ['NERV', 'blue'], ['Sample', 'red']]) r.push(5 - effCost(P, CARDS[def({ cost: 5, families: [f], reduction: { [c]: 3 } })]));`,
  [false, false, 1, 1, 0, 0]);
T('CB24-003: summoned, a core to itself and one to a Cross-Z/Grease/Rogue Spirit; LV2 a Red symbol in your Main Step only',
  `for (const n of ['Kamen Rider Rogue', 'Kamen Rider Build']) { clr(); const o = put(P, nm(n)), s = await sum('CB24-003'); r.push([s.cores - CARDS['CB24-003'].levels[0].cores, o.cores]); }
   for (const [lv, st, w] of [[2, 'MAIN', 'player'], [1, 'MAIN', 'player'], [2, 'ATTACK', 'player'], [2, 'MAIN', 'opponent']]) { clr(); at(P, 'CB24-003', lv); step(st, w); r.push(symbolsOn(P).red); }`,
  [[1, 2], [1, 1], 1, null, null, null]);
T('CB24-053: it attacks a Spirit: a card, and once a turn it refreshes at the end of battle; without a target nothing; LV2 the Attack Step can\'t be ended in your turn',
  `for (const n of [1, 0]) { clr(); OPP({ bp: 1000 }, n); const s = at(P, 'CB24-053', 1); for (let i = 0; i < 2; i++) { s.exhausted = true; await atk(s); await end(); r.push([P.hand.length, s.exhausted]); G.battleNo++; } }
   for (const lv of [2, 1]) { clr(); r.push(nend(at(P, 'CB24-053', lv))); }`,
  [[1, false], [2, true], [0, true], [0, true], true, false]);
T('CB26-010: a NEXT Spirit card back from the Trash, once a turn for the name; LV2 your NEXT Spirits are not returned in an Attack Step',
  `clr(); P.trash = [mkInst(fam('NEXT')), mkInst(fam('NEXT')), mkInst(def({ families: ['NEXT'], type: 'Magic' })), mkInst(plain)]; await sum('CB26-010'); r.push(P.hand.length); await sum('CB26-010'); r.push(P.hand.length); clr(); P.trash = [mkInst(plain)]; await sum('CB26-010'); r.push(P.hand.length);
   for (const [lv, st, f] of [[2, 'ATTACK', 'NEXT'], [1, 'ATTACK', 'NEXT'], [2, 'MAIN', 'NEXT'], [2, 'ATTACK', 'Sample']]) { clr(); at(P, 'CB26-010', lv); const t = put(P, fam(f)); step(st, 'opponent'); r.push(flagActive(P, 'NO_RETURN', t)); }`,
  [1, 1, 0, true, false, false, false]);
T('CB26-035: High Speed; summoned and attacking share one exhaust a turn', `r.push(!!CARDS['CB26-035'].highSpeed); clr(); const L = OPP({}, 3), s = await sum('CB26-035'); r.push(L.filter(x => x.exhausted).length); await atk(s); r.push(L.filter(x => x.exhausted).length);`, [true, 1, 1]);
T('CB30-023 Burst: after your Spirit is destroyed by the opponent three cores to the Reserve, also from a Spirit unaffected by purple, then summoned; LV2 attacking it destroys a Spirit with three cores or less and is purple again',
  `const arm = () => def({ effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { colors: ['purple'], types: ['Spirit'] } }] });
   clr(); let t = put(O, arm(), 3); P.reserve.n = 6; r.push(await burst('CB30-023', 'ALLY_DESTROYED'), O.spirits.length, O.reserve.n); r.push(ccolors(CARDS['CB30-023'], P.spirits[0]));
   for (const [lv, n, a] of [[2, 3, 0], [2, 4, 0], [1, 3, 0], [2, 3, 1]]) { clr(); put(O, a ? arm() : plain, n); await atk('CB30-023', lv); r.push(O.spirits.length); }`,
  [true, 0, 3, ['purple'], 0, 1, 1, 1]);
T('CB30-023: a Contract Advent of your Agito activates the set card at once, before the (When Advents) effects; another card or a plain Advent does not',
  `for (const [name, desc] of [['Kamen Rider Agito', 'Contract Advent'], ['Sample Rider', 'Contract Advent'], ['Kamen Rider Agito', 'Advent']]) { clr(); const src = put(P, plain, 3), id = def({ name, desc, contractAdvent: { family: '*', turn: 'YOURS' }, effects: [{ trigger: 'ADVENT', actions: [{ do: 'DRAW', n: 1 }] }] }), h = mkInst(id);
     P.hand = [h]; P.reserve.soul = true; P.burst = mkInst('CB30-023'); let seen = null; const old = FX_ACTIONS.DRAW.run; FX_ACTIONS.DRAW.run = async (...a) => { seen = P.spirits.some(s => s.id === 'CB30-023'); return old(...a); }; await doContractAdvent(P, h, src, 'main'); await flushBursts(); FX_ACTIONS.DRAW.run = old; r.push([P.spirits.some(s => s.id === 'CB30-023'), seen]); }`,
  [[true, true], [false, false], [false, false]]);
T('CB34-048, CB34-047: Contract Advent on an Agito with two counters; CB34-048 in your turn, CB34-047 in either Attack Step',
  `for (const id of ['CB34-048', 'CB34-047']) for (const [n, c] of [['Kamen Rider Agito', 2], ['Kamen Rider Agito', 1], ['Sample Rider', 2]]) { clr(); const q = []; for (const [st, w, wh] of [['MAIN', 'player', 'main'], ['ATTACK', 'player', 'flash'], ['ATTACK', 'opponent', 'flash']]) { step(st, w); P.count = c; P.reserve.soul = true; const h = mkInst(id); P.hand = [h]; P.spirits = [put(P, nm(n))].slice(0, 1); q.push(contractAdventTargets(P, h, wh).length); } r.push(q.join('')); }`,
  ['110', '000', '000', '011', '000', '000']);
T('CB34-048: destroys a Spirit up to its own cost; with three counters and advented the attack gives a counter, two cards, two discarded',
  `for (const c of [5, 6]) { clr(); OPP({ cost: c }); await atk('CB34-048', 1); r.push([O.spirits.length, P.count, P.trash.length]); } clr(); OPP({ cost: 5 }); await advs('CB34-048'); r.push(O.spirits.length);
   for (const [c, a] of [[3, 1], [2, 1], [3, 0]]) { clr(); P.count = c; const s = at(P, 'CB34-048', 1); if (a) adv(s); await atk(s); r.push([P.count, P.trash.length, P.hand.length, P.deck.length]); }`,
  [[0, 0, 0], [1, 0, 0], 0, [4, 2, 0, 10], [2, 0, 0, 12], [3, 0, 0, 12]]);
T('CB24-015: summoned from the Hand in a Flash of either Attack Step for its cost, then a Spirit of 10000 BP or less is destroyed: two cards; not blocked by Spirits up to its own BP from LV2',
  `for (const [st, w, bp, n] of [['ATTACK', 'player', 10000, 9], ['ATTACK', 'opponent', 11000, 9], ['MAIN', 'player', 5000, 9], ['ATTACK', 'player', 5000, 3]]) { clr(); step(st, w); P.reserve.n = n; OPP({ bp }); const ok = await hand('CB24-015'); r.push([ok, P.spirits.length, O.spirits.length, P.hand.length, P.reserve.n < n]); }
   for (const lv of [2, 1]) { clr(); const s = at(P, 'CB24-015', lv); step('ATTACK'); G.attacker = s; const b = bpOf(s); r.push([blk(s, { bp: b }), blk(s, { bp: b + 1000 })]); }`,
  [[true, 1, 0, 2, true], [true, 1, 1, 0, true], [false, 0, 1, 0, false], [false, 0, 1, 0, false], [false, true], [true, true]]);
T('CB24-020: a Build/Cross-Z/Grease/Rogue card back, not one named exactly Kamen Rider Rogue ([2] is the same name); effects of the opponent don\'t destroy it, a battle does',
  `for (const name of ['Kamen Rider Rogue', 'Kamen Rider Rogue［2］', '50th Kamen Rider Rogue', 'Build Up', 'Sample Z']) { clr(); P.trash = [mkInst(nm(name, name === 'Build Up' ? { type: 'Magic' } : {}))]; await sum('CB24-020'); r.push(P.hand.length); }
   clr(); const s = at(P, 'CB24-020', 1); r.push(flagActive(P, 'NO_DESTROY_OPP', s));`, [0, 0, 1, 1, 0, true]);
T('CB24-049: two cards, two discarded, one with a Build/Grease/Rogue Spirit; LV2 attacking a Blue symbol more',
  `for (const n of ['Sample Rider', 'Kamen Rider Grease', 'Kamen Rider Cross-Z']) { clr(); put(P, nm(n)); await atk('CB24-049', 1); r.push([P.hand.length, P.trash.length]); } for (const lv of [1, 2]) { clr(); const s = at(P, 'CB24-049', lv); step('ATTACK'); const a = symbolsOn(P).blue; G.attacker = s; r.push(symbolsOn(P).blue - a); }`,
  [[0, 2], [1, 1], [0, 2], 0, 1]);
T('CB24-052: cost 6 or less can\'t block it this battle; with a Cross-Z/Grease/Rogue a core',
  `for (const n of ['Kamen Rider Rogue', 'Kamen Rider Build']) { clr(); put(P, nm(n)); const s = at(P, 'CB24-052', 1), c = s.cores; await atk(s); r.push([s.cores - c, blk(s, { cost: 6 }), blk(s, { cost: 7 })]); }`, [[1, false, true], [0, false, true]]);
T('CB24-058: Burst summons it when the opposing Hand grew; six Grandwalker cores to the Void, one Spirit of printed cost 6 or less destroyed for every two',
  `clr(); P.reserve.n = 6; r.push(await burst('CB24-058', 'OPP_HAND_UP')); for (const [n, c] of [[6, 6], [5, 6], [1, 6], [9, 6], [6, 7]]) { clr(); const g = put(O, gw('GW'), n); OPP({ cost: c }, 5); await sum('CB24-058'); r.push([g.cores, O.spirits.length]); }`,
  [true, [0, 2], [0, 3], [0, 5], [3, 2], [0, 5]]);
T('CB24-063: at the start of your Attack Step every Trash core but the Soul Core goes to the named Spirits; LV2 it destroys up to its own BP',
  `for (const n of ['Kamen Rider Build', 'Sample']) { clr(); const o = put(P, nm(n)); P.trashCores = { n: 9, soul: true }; const s = at(P, 'CB24-063', 1), c = s.cores; await fire('START_ATTACK', null); r.push([o.cores - 1 + s.cores - c, P.trashCores.n, P.trashCores.soul]); if (n === 'Sample') r.push(o.cores); }
   for (const [lv, d] of [[2, 0], [2, 1000], [1, 0]]) { clr(); const s = at(P, 'CB24-063', lv); OPP({ bp: bpOf(s) + d }); await atk(s); r.push(O.spirits.length); }`,
  [[9, 0, true], [9, 0, true], 1, 0, 1, 1]);
T('CB26-045: a card from the deckbottom, two with an advented NEXT Spirit; LV2 LV1 Spirits can\'t block your NEXT Spirits',
  `for (const [f, a] of [['NEXT', 1], ['NEXT', 0], ['Sample', 1]]) { clr(); const o = put(P, fam(f)); if (a) adv(o); P.deck[11] = mkInst(nm('Last')); await sum('CB26-045'); r.push([P.hand.length, P.hand.some(h => CARDS[h.id].name === 'Last')]); }
   const L2 = { levels: [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 2, bp: 2000 }] }; for (const [lv, f] of [[2, 'NEXT'], [1, 'NEXT'], [2, 'Sample']]) { clr(); at(P, 'CB26-045', lv); const s = put(P, fam(f)); step('ATTACK'); G.attacker = s; r.push([blk(s, L2, 1), blk(s, L2, 2)]); }`,
  [[2, true], [1, true], [1, true], [false, true], [true, true], [true, true]]);
T('CB26-055: summoned or blocking it discards the opposing Burst; LV2 NEXT Spirits are unaffected by opposing Nexuses, not by Spirits',
  `for (const t of ['SUMMONED', 'BLOCKS', 'ATTACKS']) { clr(); O.burst = mkInst(plain); await fire(t, at(P, 'CB26-055', 1)); r.push(!!O.burst); }
   for (const [lv, f, ty] of [[2, 'NEXT', 'Nexus'], [2, 'NEXT', 'Spirit'], [1, 'NEXT', 'Nexus'], [2, 'Sample', 'Nexus']]) { clr(); at(P, 'CB26-055', lv); const t = put(P, fam(f)), src = put(O, ty === 'Nexus' ? nx() : plain); r.push(!!fxImmune(P, t, { p: O, src })); }`,
  [false, false, true, true, false, false, false]);
T('CB30-029: with an Agito Contract Spirit (Field, Soul State or under a card) a counter and two cores; LV2 no opposing Burst while Agito/G3/Gills attacks',
  `const K = (n, c) => mkInst(nm(n, { contract: c })); for (const [n, c, z] of [['Kamen Rider Agito', true, 'f'], ['Kamen Rider Agito', true, 's'], ['Kamen Rider Agito', true, 'u'], ['Kamen Rider Agito', false, 'f'], ['Sample', true, 'f']]) { clr(); const k = K(n, c); k.cores = 1; if (z === 'f') P.spirits.push(k); else if (z === 's') P.soulState.push(k); else put(P, plain).under = [k]; const s = await sum('CB30-029'); r.push([P.count, s.cores - CARDS['CB30-029'].levels[0].cores]); }
   for (const [lv, n] of [[2, 'Kamen Rider G3-X'], [1, 'Kamen Rider G3-X'], [2, 'Sample']]) { clr(); at(P, 'CB30-029', lv); const s = put(P, nm(n)); step('ATTACK'); r.push(burstLocked(O)); G.attacker = s; r.push(burstLocked(O)); }`,
  [[1, 2], [1, 2], [1, 2], [0, 0], [0, 0], false, true, false, false, false, false]);
T('CB30-044: colorless while it resolves (a Spirit unaffected by yellow is hit), four Spirits/Ultimates keep one core; from six counters an LV1 Spirit or LV3 Ultimate goes to the deckbottom; LV3 attacking a Life',
  `await both('CB30-044', () => { const a = def({ effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { colors: ['yellow'], types: ['Spirit'] } }] }); for (const id of [a, plain, plain, ult(), plain]) put(O, id, 3); }, () => [O.spirits.map(s => s.cores).sort().join(''), O.reserve.n, P.life]);
   for (const [c, id, k] of [[6, plain, 1], [5, plain, 1], [6, ult({ lvBase: 3, levels: [{ lv: 3, cores: 1, bp: 5000 }] }), 1], [6, ult({ lvBase: 4, levels: [{ lv: 4, cores: 1, bp: 5000 }] }), 1]]) { clr(); P.count = c; put(O, id, k); await sum('CB30-044'); r.push(O.spirits.length); }
   clr(); await atk('CB30-044', 3); r.push(P.life); clr(); const s = at(P, 'CB30-044', 1); await fire('SUMMONED', s); r.push(ccolors(CARDS[s.id], s)); await atk(s); r.push(ccolors(CARDS[s.id], s)); G.attacker = null; r.push(ccolors(CARDS[s.id], s));`,
  [['11113', 8, 5], ['11113', 8, 5], 0, 1, 0, 1, 6, ['yellow', 'purple'], [], ['yellow', 'purple']]);
T('CB30-045: a counter, then three cards revealed: an Agito/G3-X/Gills to the Hand, the rest discarded; Kamen Rider G4 counts as G3-X; LV2 up to three Grandwalker cores to the Void',
  `for (const id of [nm('Kamen Rider Gills'), 'CB34-051', nm('Kamen Rider G3'), plain]) { clr(); P.deck.unshift(mkInst(id)); await sum('CB30-045'); r.push([P.count, P.hand.length, P.trash.length]); } for (const lv of [2, 1]) { clr(); const g = put(O, gw('GW'), 5); await atk('CB30-045', lv); r.push(g.cores); }`,
  [[1, 1, 2], [1, 1, 2], [1, 0, 3], [1, 0, 3], 2, 5]);
T('CB30-048: a counter each time, one Spirit of cost 5 or less destroyed once a turn; LV2 a Nexus from the Trash',
  `clr(); OPP({ cost: 5 }, 3); const s = await sum('CB30-048'); r.push([P.count, O.spirits.length]); await atk(s); r.push([P.count, O.spirits.length]); clr(); OPP({ cost: 6 }); await sum('CB30-048'); r.push([P.count, O.spirits.length]);
   for (const [lv, id] of [[2, nx()], [1, nx()], [2, plain]]) { clr(); P.trash = [mkInst(id)]; await atk('CB30-048', lv); r.push([P.nexus.length, P.trash.length]); }`,
  [[1, 2], [2, 2], [1, 1], [1, 0], [0, 1], [0, 1]]);
T('CB31-004: a Nexus destroyed; with two colours among your Arms/Baron a counter and a card (one card of six colours is enough); LV2 they are not returned',
  `for (const L of [[], [['Kamen Rider Gaim Orange Arms', ['yellow']]], [['Blue-Arms', ['red']]], [['The Moonlight Barone', ['yellow']]]]) { clr(); for (const [n, colors] of L) put(P, nm(n, { colors })); put(O, nx()); await sum('CB31-004'); r.push([O.nexus.length, P.count, P.hand.length]); }
   clr(); const six = put(P, nm('Kamen Rider Gaim Kiwami Arms', { colors: COLORS.slice(0, 6) })); r.push(FX_COND2.ownColorsGe.is(P, CARDS['CB31-004'].effects[1].actions[1].if.ownColorsGe));
   for (const [lv, n] of [[2, 'Kamen Rider Baron'], [1, 'Kamen Rider Baron'], [2, 'The Moonlight Barone']]) { clr(); at(P, 'CB31-004', lv); r.push(flagActive(P, 'NO_RETURN', put(P, nm(n)))); }`,
  [[0, 0, 0], [0, 1, 1], [0, 0, 0], [0, 0, 0], true, true, false, false]);
T('CB31-008: a counter and a card, two with a Gaim Spirit; LV2 the Attack Step can\'t be ended while your Arms/Baron attacks',
  `for (const n of ['Kamen Rider Gaim', 'Gaimimus', 'Sample']) { clr(); put(P, nm(n)); await sum('CB31-008'); r.push([P.count, P.hand.length]); } for (const [lv, n] of [[2, 'Kamen Rider Baron'], [1, 'Kamen Rider Baron'], [2, 'Sample']]) { clr(); at(P, 'CB31-008', lv); r.push(nend(put(P, nm(n)))); }`,
  [[1, 2], [1, 1], [1, 1], true, false, false]);
T('CB31-RV004: Burst after an opposing (When Summoned); once a turn two exhausted or an exhausted one to the deckbottom; LV2 its attack takes one more Life',
  `clr(); P.reserve.n = 6; r.push(await burst('CB31-RV004', 'OPP_SUMMON_FX')); clr(); const L = OPP({}, 3), s = await sum('CB31-RV004'), n = () => [O.spirits.length, O.spirits.filter(x => x.exhausted).length].join(''); const a = n(); await atk(s); r.push(a, n() === a);
   for (const [lv, me] of [[2, 1], [1, 1], [2, 0]]) { clr(); const t = at(P, 'CB31-RV004', lv), o = put(P, plain); step('ATTACK'); G.attacker = me ? t : o; await fire('ALLY_LIFE_HIT', null, { attacker: G.attacker }); r.push(O.life); }`,
  [true, '32', true, 4, 5, 5]);
T('CB31-RV004: the other choice returns an exhausted Spirit', `clr(); P.cpu = false; const [a, b] = OPP({}, 2); a.exhausted = true; const s = await sum('CB31-RV004'); r.push(O.spirits.length, O.spirits.includes(a), O.deck.length);`, [1, false, 13],
  d => { const b = (d.buttons || []).find(x => /bottom/i.test(x.label)); return b ? b.value : undefined; });
T('CB34-047: BP-10000, at 0 BP to the deckbottom; from five counters and advented one Spirit or Nexus is LV1 for the turn, once a turn',
  `await both('CB34-047', () => OPP({ bp: 10000 }), () => [O.spirits.length, O.deck.length]); r.shift(); clr(); OPP({ bp: 11000 }); await atk('CB34-047', 1); r.push([O.spirits.length, bpOf(O.spirits[0])]);
   const L2 = { levels: [{ lv: 1, cores: 0, bp: 1000 }, { lv: 2, cores: 2, bp: 2000 }] }; for (const [c, a, ty, st] of [[5, 1, 'Spirit', 'ATTACK'], [5, 1, 'Nexus', 'ATTACK'], [4, 1, 'Spirit', 'ATTACK'], [5, 0, 'Spirit', 'ATTACK'], [5, 1, 'Spirit', 'MAIN']]) { clr(); step(st, 'opponent'); P.count = c; const s = at(P, 'CB34-047', 1), t = put(O, def({ ...L2, type: ty }), 3); if (a) adv(s); r.push([await use(s), lvNo(t), await use(s)]); }`,
  [[0, 13], [1, 1000], [true, 1, false], [true, 1, false], [false, 2, false], [false, 2, false], [false, 2, false]]);
T('CB34-051: Burst: four cards discarded, Spirits up to a printed cost of 6 together destroyed, then summoned; LV2 it destroys any Spirit/Ultimate and itself at the end of battle, without a target it stays',
  `clr(); OPP({ cost: 3 }, 3); P.reserve.n = 6; r.push(await burst('CB34-051', 'OPP_SUMMON_FX'), P.trash.length, O.spirits.length); clr(); P.reserve.n = 6; r.push(await burst('CB34-051', 'OPP_ADVENT_FX')); clr(); const b = put(O, def({ cost: 6 })); b.brave = mkInst(def({ type: 'Brave', cost: 4, brave: { bp: 0, lv: 1 } })); P.reserve.n = 6; await burst('CB34-051', 'OPP_SUMMON_FX'); r.push(O.spirits.includes(b));
   for (const [lv, id] of [[2, ult({ bp: 30000, cost: 12 })], [1, plain], [2, null]]) { clr(); if (id) put(O, id); const s = at(P, 'CB34-051', lv); await atk(s); const n = O.spirits.length, h = P.spirits.includes(s); await end(); r.push([n, h, P.spirits.includes(s)]); }`,
  [true, 4, 1, true, false, [0, true, false], [1, true, true], [0, true, true]]);
T('BS63-011: set as a Mirage your Judgment Spirits have a Red symbol more that pays any colour, one at a time; summoned or attacking a Contract Advent Spirit or another Judgment card back, once a turn',
  `for (const [f, set] of [['Judgment', 1], ['Sample', 1], ['Judgment', 0]]) { clr(); put(P, fam(f)); if (set) await mir('BS63-011'); r.push([symbolsOn(P).red, symbolsOn(P).white || 0, 5 - effCost(P, CARDS[def({ cost: 5, reduction: { white: 1, blue: 1, green: 1 } })])]); }
   clr(); P.trash = [mkInst('BS63-011'), mkInst(plain)]; await sum('BS63-011'); r.push(P.hand.length); for (const id of [fam('Judgment', { type: 'Magic' }), 'CB34-048']) { clr(); P.trash = [mkInst(id), mkInst(id)]; const s = await sum('BS63-011'); r.push(P.hand.length); await atk(s); r.push(P.hand.length); }`,
  [[2, 1, 1], [1, 0, 0], [1, 0, 0], 0, 1, 1, 1, 1]);
T('BS61-X07: Burst: a core for each card the Hand grew by, with five cards in the opposing Hand three of cost 7 or less destroyed; LV2 an Astroblazer & Galaxian attacker destroys one with the lowest cost',
  `for (const [n, hd] of [[1, 5], [3, 4]]) { clr(); OPP({ cost: 7 }, 4); O.hand = cards(hd); P.burst = mkInst('BS61-X07'); G.evQ.push({ type: 'HAND_UP', key: 'opponent', k: n, byOppFx: true }); await flushBursts(); r.push([P.reserve.n + P.spirits[0].cores, O.spirits.length, P.spirits.length]); }
   for (const [lv, f] of [[2, ['Astroblazer', 'Galaxian']], [2, ['Astroblazer']], [1, ['Astroblazer', 'Galaxian']]]) { clr(); at(P, 'BS61-X07', lv); const s = put(P, fam(f)), a = put(O, def({ cost: 3 })), b = put(O, def({ cost: 4 })); await atk(s); r.push([O.spirits.includes(a), O.spirits.includes(b)]); }
   clr(); P.burst = mkInst('BS61-X07'); r.push(burstSetSafe(P, true), burstSetSafe(P, false));`, [[1, 1, 1], [3, 4, 1], [false, true], [true, true], [true, true], true, false]);
T('SD64-RV003: in your Main Step a Red symbol more for an Incarnate Spirit/Ultimate; attacking it can take BP+3000',
  `for (const [f, ty, st] of [['Incarnate', 'Ultimate', 'MAIN'], ['Incarnate', 'Spirit', 'MAIN'], ['Sample', 'Ultimate', 'MAIN'], ['Incarnate', 'Nexus', 'MAIN'], ['Incarnate', 'Spirit', 'ATTACK']]) { clr(); at(P, 'SD64-RV003', 1); step(st); r.push(8 - effCost(P, CARDS[def({ cost: 8, type: ty, families: [f], reduction: { yellow: 4 } })])); }
   clr(); const s = at(P, 'SD64-RV003', 1), b = bpOf(s); await atk(s); r.push(bpOf(s) - b);`, [2, 2, 1, 1, 1, 3000]);
T('"X [2]" has the name X during the game: (Once per Turn: Same Name) is shared by both cards, a year in brackets is part of the name (official Q&A CB24-053)',
  `const e = [{ trigger: 'SUMMONED', once: true, sameName: true, actions: [{ do: 'DRAW', n: 1 }] }]; for (const [a, b] of [['Tst Rider', 'Tst Rider［2］'], ['Tst King［1954］', 'Tst King［1965］']]) { clr(); await fire('SUMMONED', put(P, nm(a, { effects: e }))); await fire('SUMMONED', put(P, nm(b, { effects: e }))); r.push(P.hand.length); }`, [1, 2]);
T('CB30-020: the two cores may come from two opposing Spirits, four after an own Spirit is destroyed',
  `for (const f of [advs, atk]) { clr(); OPP({}, 2); await f('CB30-020'); r.push([O.reserve.n, O.spirits.length]); }`, [[2, 0], [2, 0]]);
T('names: BS66-025 asks for Petit Lampo, BS63-X09 not for a Pteradia, CB26-068 not for a GOLDEN RYAN, CB32-017 does not discard Zero\'s Barrier; BSC46-018 does not raise Muusha',
  `const ha = (id, L) => { const c = JSON.stringify(CARDS[id].effects).match(/"hasNameAny":(\\[[^\\]]*\\]|"[^"]*")/)[1]; return L.map(n => { clr(); put(P, nm(n)); return fxIf(P, O, { hasNameAny: JSON.parse(c) }, {}); }); };
   r.push(ha('BS66-025', ['Petit Lampo', 'The PartnerWolf Lampo']), ha('BS63-X09', ['The PartnerWingedDragon Terad', 'The WingDragman Pteradia', 'Terror Dragon']), ha('CB26-068', ['Ryan Goldsmith', 'HERO GOLDEN RYAN', 'Karina Lyle']));
   const m = CARDS['CB32-017'].effects[0].actions[0].cost.match; r.push(["Zero's Barrier", 'Commander Zero', 'The DragonKnight Hexette'].map(n => fxMatch(CARDS[nm(n, { color: 'purple' })], m)));
   for (const n of ['Muu', 'Muusha Kokko']) { clr(); P.count = 4; at(P, 'BSC46-018', 1); const s = put(P, nm(n)); step('ATTACK'); r.push(ccost(CARDS[s.id], s) - 2); }`,
  [[true, false], [true, false, true], [true, false, true], [false, true, true], 1, 0]);
T('SD36-006 Evil Draw: two cards; paid with the Soul Core a Spirit of 4000 BP or less too; Flash BP+2000',
  `for (const soulPaid of [true, false]) { clr(); OPP({ bp: 4000 }); const m = mkInst('SD36-006'); m.soulPaid = soulPaid; P.hand.push(m); P.reserve.n = soulPaid ? 0 : 9; P.reserve.soul = soulPaid; if (soulPaid) P.reserve.n = 3; await castMagic(P, { inst: m, target: null, plan: null, ctx: 'main', soul: soulPaid }); r.push(P.hand.length, O.spirits.length); }`, [2, 0, 2, 1]);
T('sentences that name only Spirits leave an opposing Ultimate alone, on cards that name Ultimates elsewhere: BS61-X07 LV2, CB34-051 Burst; the BS61-X07 Burst and CB34-051 attack reach it',
  `const u = () => { clr(); put(O, ult({ cost: 3 })); }; u(); at(P, 'BS61-X07', 2); await atk(put(P, fam(['Astroblazer', 'Galaxian']))); r.push(O.spirits.length); u(); P.reserve.n = 6; await burst('CB34-051', 'OPP_SUMMON_FX'); r.push(O.spirits.length);
   u(); O.hand = cards(5); P.burst = mkInst('BS61-X07'); G.evQ.push({ type: 'HAND_UP', key: 'opponent', k: 1, byOppFx: true }); await flushBursts(); r.push(O.spirits.length); u(); await atk('CB34-051', 2); r.push(O.spirits.length);`, [1, 1, 0, 0]);
T('BS75-062: only the Soul Core on the Contractor Ometeotl pays for its Flash',
  `const om = Object.keys(CARDS).find(k => /Contractor Ometeotl/.test(CARDS[k].name) && CARDS[k].type === 'Nexus'), a = CARDS['BS75-062'].effects[0].actions[0].cost, c = () => ({ p: P, opp: O, src: mkInst('BS75-062'), ctx: {} });
   for (const id of [om, Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && !CARDS[k].partial)]) { clr(); const n = at(P, id, 1); n.soul = true; r.push(FX_ACTIONS[a.do].can(c(), a)); await FX_ACTIONS[a.do].run(c(), a); r.push(n.soul); }`, [true, false, false, true]);
T('BS72-034 LV2: only the Machine Beast pick gives the counter; the Imagine/Olym pick alone does not (official Q&A)',
  `const m = f => mkInst(Object.keys(CARDS).find(k => f(CARDS[k].families || []) && CARDS[k].type === 'Spirit')), pick = () => m(f => f.includes('Machine Beast') && (f.includes('Devotee') || f.includes('Concluser'))), oly = () => mkInst(Object.keys(CARDS).find(k => (CARDS[k].families || []).includes('Olym') && !(CARDS[k].families || []).includes('Machine Beast')));
   for (const [mk, lv] of [[[pick, oly], 2], [[oly], 2], [[pick, oly], 1]]) { clr(); P.hand = []; P.count = 0; P.deck = cards(6); P.deck.unshift(...mk.map(f => f())); await fireFx(P, 'BLOCKS', at(P, 'BS72-034', lv), {}); r.push([P.hand.length, P.count]); }`, [[2, 1], [1, 0], [1, 1]]);
const immune = (kw, types) => `put(O, def({ mechanics: ${JSON.stringify(kw ? [kw] : [])}, effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', from: { ${types ? `types: ${JSON.stringify(types)}, ` : ''}colors: COLORS } }] }))`, HA = ['Spirit', 'Brave', 'Nexus', 'Magic'], UA = ['Spirit', 'Ultimate', 'Nexus', 'Magic'], AR = ['Spirit', 'Nexus', 'Magic'];
const ARMORS = [['Heavy Armor', HA], ['Ultra Heavy Armor', null], ['Ultra Armor', UA], ['Armor', AR], ['Count Armor', null], [null, null]];
T('"can only be prevented by Heavy Armor/Ultra Heavy Armor": CB31-X05, CB30-X04 (with a DGP only); Ultra Armor, Armor, Count Armor and a plain "unaffected" do not stop it',
  `const onC = (id, fx) => { const s = at(P, id, 1); s.under = [mkInst('BS01-001')]; return fx(s); };
   ${ARMORS.map(([k, t]) => `clr(); { const e = ${immune(k, t)}, x = []; await onC('CB31-X05', atk); x.push(O.spirits.includes(e)); clr(); const f = ${immune(k, t)}; await onC('CB30-X04', atk); x.push(O.spirits.includes(f)); put(P, def({ name: 'DGP' })); await onC('CB30-X04', atk); x.push(O.spirits.includes(f)); r.push(x.join()); }`).join(' ')}`,
  ['true,true,true', 'true,true,true', 'false,true,false', 'false,true,false', 'false,true,false', 'false,true,false']);
T('the other two kinds: BS72-077 stops at every Armor-named effect, BS66-027 "can not be prevented" at none',
  `${ARMORS.map(([k, t]) => `clr(); { const e = ${immune(k, t)}; const c = { p: P, opp: O, src: put(P, plain), ctx: {} }, q = b => { const a = { do: 'EXHAUST_OPP', n: 1, pierce: b }; return actCan(c, a); }; r.push([q('armor'), q('all'), q('ultra')].join()); }`).join(' ')}`,
  ['false,true,false', 'false,true,true', 'false,true,false', 'false,true,true', 'false,true,true', 'true,true,true']);
