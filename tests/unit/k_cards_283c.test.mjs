// v0.283.0, third batch: every printed sentence acts and stays silent. Helpers as in k_cards_283b.test.mjs.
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

T('BS64-003: summoned and attacking a counter, and once per turn "The Eagle Partner, Gut" from Hand or Soul State; from LV2 a red 6000 BP Spirit of yours that attacks draws, two copies once',
  `for (const [z, n] of [['hand', 'The Eagle Partner, Gut'], ['soulState', 'The Eagle Partner, Gut'], ['hand', 'Other']]) { clr(); P.reserve.n = 3; P[z].push(mkInst(nm(n)), mkInst(nm(n))); const s = await sum('BS64-003'); const a = P.spirits.length; await atk(s); r.push([P.count, a, P.spirits.length].join()); }
   for (const [lv, c, b, k] of [[2, 'red', 6000, 1], [2, 'red', 5000, 1], [2, 'white', 6000, 1], [1, 'red', 6000, 1], [2, 'red', 6000, 2]]) { clr(); for (let i = 0; i < k; i++) at(P, 'BS64-003', lv); await atk(def({ ...cs(c), ...bp(b) })); r.push(P.hand.length); }`,
  ['2,2,2', '2,2,2', '2,1,1', 1, 0, 0, 0, 1]);
T('BS66-081: End Step from the Trash to the Hand with your "Petit Lampo", one copy; Flash returns an exhausted Spirit/Ultimate, with a green Contract Spirit six cores of an opposing Grandwalker go to the Void',
  `for (const n of ['Petit Lampo', 'Other']) for (const w of ['player']) { clr(); step('END', w); P.trash = cards(2, 'BS66-081'); put(P, nm(n)); await fireFx(P, 'END_STEP', null, {}); r.push(P.hand.length); }
   for (const [g, e] of [['green', 1], ['red', 1], ['green', 0]]) { clr(); P.soulState.push(mkInst(def({ contract: true, ...cs(g) }))); const t = put(O, ult()); t.exhausted = !!e; const n = put(O, gw('X'), 7); await cast('BS66-081', 'flash'); r.push([O.deck.includes(t), n.cores].join()); }`,
  [1, 0, 'true,1', 'true,7', 'false,1']);
T('BS71-043: Burst after an opposing effect raised the opposing Hand returns up to two Nexuses, a core to the Reserve, then summons; LV2: in your Attack Step a white symbol for Silver / Machine Contract Spirits of printed Cost 8',
  `clr(); P.reserve.n = 3; const a = put(O, nx()), b = put(O, nx()), c = put(O, nx()); r.push(await burst('BS71-043', 'OPP_HAND_UP'), O.hand.length, cores(P)); clr(); P.reserve.n = 3; r.push(await burst('BS71-043', 'LIFE_DECREASE'));
   for (const [lv, f, k, st, w] of [[2, 'Silver Contract', 8, 'ATTACK', 'player'], [2, 'Machine Contract', 8, 'ATTACK', 'player'], [2, 'Other', 8, 'ATTACK', 'player'], [2, 'Silver Contract', 7, 'ATTACK', 'player'], [1, 'Silver Contract', 8, 'ATTACK', 'player'], [2, 'Silver Contract', 8, 'MAIN', 'player'], [2, 'Silver Contract', 8, 'ATTACK', 'opponent']]) { clr(); at(P, 'BS71-043', lv); const s = put(P, fam(f, { cost: k })); step(st, w); r.push(attackSymbols(s)); }`,
  [true, 2, 4, false, 2, 2, 1, 1, 1, 1, 1]);
T('CB28-011: attack gives two counters and destroys a 10000 BP Spirit; from LV2 it draws two, then returns to the deckbottom for "Godzilla Ultima" from the Hand',
  `for (const [lv, n, b] of [[2, 'Godzilla Ultima', 10000], [2, 'Other', 11000], [1, 'Godzilla Ultima', 10000]]) { clr(); P.reserve.n = 3; P.hand = [mkInst(nm(n))]; const t = pl(bp(b)); const s = await atk('CB28-011', lv); r.push([P.count, inn(t), P.hand.length, P.deck.includes(s), has(P.spirits, 'Godzilla Ultima')].join()); }`,
  ['2,false,2,true,true', '2,true,3,false,false', '2,false,1,false,false']);
T('BSC43-017: "Queenstel Merduk" is not returned to Hand or Deck by opposing effects; from LV2 two cores of a Spirit go to the Reserve and, unless it is depleted, a yellow symbol for the turn (also with no Spirit)',
  `for (const to of ['hand', 'deckBottom']) { clr(); const s = at(P, 'BSC43-017', 1), x = put(P, nm('Other')); await oppDo({ do: 'BOUNCE_OPP', kind: 'spirit', to, n: 2, all: undefined }); r.push(mine(s, x)); }
   for (const [lv, c] of [[2, 4], [2, 2], [2, 0], [1, 4]]) { clr(); const t = c ? pl() : null; if (t) t.cores = c; const s = await atk('BSC43-017', lv); r.push([t ? t.cores : '-', t ? inn(t) : '-', attackSymbols(s) - CARDS[s.id].symbols].join()); G.turnNo++; r.push(attackSymbols(s) - CARDS[s.id].symbols); }`,
  ['true,false', 'true,false', '2,true,1', 0, '0,false,0', 0, '-,-,1', 0, '4,true,0', 0]);
T('BS72-006: as a Mirage a Devotee / Martial Saga Brave summoned in your turn draws, once per turn; summoned a counter and a Cost 4 Nexus destroyed',
  `for (const [f, ty, w] of [[['Devotee', 'Saga'], 'Brave', 'player'], [['Martial', 'Saga'], 'Brave', 'player'], [['Saga'], 'Brave', 'player'], [['Martial'], 'Brave', 'player'], [['Martial', 'Saga'], 'Spirit', 'player'], [['Martial', 'Saga'], 'Brave', 'opponent']]) { clr(); await mir('BS72-006'); step('MAIN', w); await subj(null, { type: ty, families: f }); await subj(null, { type: ty, families: f }); r.push(P.hand.length); }
   for (const c of [4, 5]) { clr(); const n = put(O, nx({ cost: c })); await sum('BS72-006'); r.push([P.count, inn(n)].join()); } r.push(mok('BS72-006', 'red'));`,
  [1, 1, 0, 0, 0, 0, '1,false', '1,true', true]);
T('BS72-015: Cost -3 for each Spirit of yours with Manifest, at most -9; summoned from the Hand when a "-Z-" is manifested; summoned and attacking it destroys a one-symbol Spirit/Ultimate/Nexus',
  `const M = Object.keys(CARDS).find(k => CARDS[k].manifest && CARDS[k].type === 'Spirit'); for (const n of [0, 1, 3, 4]) { clr(); for (let i = 0; i < n; i++) put(P, M); put(P, plain); P.reserve.n = 0; r.push(CARDS['BS72-015'].cost - effCost(P, CARDS['BS72-015'])); }
   for (const [n, k] of [['Thunder-Z-A', 'mani'], ['Thunder-Z-A', null], ['Other', 'mani']]) { clr(); P.reserve.n = 15; P.hand = [mkInst('BS72-015')]; await subj(n, {}, { viaKind: k }); r.push([has(P.spirits, 'Thunder-Z-Naumann'), P.reserve.n < 15].join()); }
   for (const [o, y] of [[{}, 1], [{ symbols: 2 }, 1], [{ type: 'Ultimate' }, 1], [{ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }, 1]]) for (const m of ['s', 'a']) { clr(); const t = put(O, def(o)); m === 's' ? await sum('BS72-015') : await atk('BS72-015', 1); r.push(inn(t)); }`,
  [0, 3, 9, 9, 'true,true', 'false,false', 'false,false', 'false', 'false', 'true', 'true', 'false', 'false', 'false', 'false']);
T('BSC45-075: exhausted in the Main Step it reveals a card: a Nexus or a Vanity Deity / Deified General goes to the Hand, another to the Trash; LV3 those Spirits count as their highest LV',
  `for (const o of [{ type: 'Nexus' }, { families: ['Vanity Deity'] }, { families: ['Deified General'] }, {}]) { clr(); top(def(o)); const s = at(P, 'BSC45-075', 1); const ok = await use(s, 'MAIN'); r.push([ok, s.exhausted, P.hand.length, P.trash.length, (await use(s, 'MAIN'))].join()); }
   const two = f => fam(f, { levels: [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 5, bp: 9000 }] }); for (const [lv, f] of [[3, 'Vanity Deity'], [3, 'Deified General'], [3, 'Other'], [2, 'Vanity Deity']]) { clr(); at(P, 'BSC45-075', lv); r.push(lvNo(put(P, two(f)))); }`,
  ['true,true,1,0,false', 'true,true,1,0,false', 'true,true,1,0,false', 'true,true,0,1,false', 2, 2, 1, 1]);
T('CB34-018: from the Trash, banished, your Life is not reduced by an opposing effect while you have a "Faiz" (a card under an Advent counts, the Soul State does not); summoned one draw, two with Snake / Horse Orphnoch',
  `const loss = async (own, f) => { clr(); P.trash = [mkInst('CB34-018')]; if (f === 1) put(P, nm('Faiz')); if (f === 2) put(P, plain).under = [mkInst(nm('Faiz'))]; if (f === 3) soul('Faiz'); G.fxBy = own ? 'player' : 'opponent'; const n = await lifeGuardFx(P, 2, G.fxBy); G.fxBy = null; r.push([n, P.banished.some(x => x.id === 'CB34-018')].join()); P.banished = []; };
   for (const f of [1, 2, 3, 0]) await loss(false, f);
   for (const n of ['Snake Orphnoch', 'Horse Orphnoch', 'Other']) { clr(); put(P, nm(n)); await sum('CB34-018'); r.push(P.hand.length); }`,
  ['0,true', '0,true', '2,false', '2,false', 2, 2, 1]);
T('BS66-029: two cores to your Spirits, at three counters three cards of the opposing Trash removed; from LV2 with "Petit Lampo" Jade Thunder Spirits keep two cores against opposing effects',
  `for (const c of [3, 2]) { clr(); P.count = c; O.trash = cards(5); await sum('BS66-029'); r.push([cores(P), O.trash.length].join()); }
   for (const [lv, n, f] of [[2, 'Petit Lampo', 'Jade Thunder'], [2, 'Other', 'Jade Thunder'], [2, 'Petit Lampo', 'Other'], [1, 'Petit Lampo', 'Jade Thunder']]) { clr(); at(P, 'BS66-029', lv).cores = 0; const g = P.spirits.pop(); soul(n); const x = put(P, fam(f)); x.cores = 5; g.cores = CARDS[g.id].levels[lv - 1].cores; P.spirits.push(g); P.spirits = [x, g]; await oppDo({ do: 'OPP_CORES_TO_RESERVE', targets: 2, each: 4 }); r.push(x.cores); }`,
  ['3,2', '3,5', 2, 1, 1, 1]);
T('BS71-041: from the Hand for one cost when an opposing effect reduces your Life (the reduction still happens); in the opposing Attack Step effects take one Life per turn only; from LV2 Ultra Armor red/white/yellow',
  `for (const [n, own] of [[3, 0], [0, 0]]) { clr(); step('MAIN', 'opponent'); P.reserve.n = n; P.hand = [mkInst('BS71-041')]; G.fxBy = own ? 'player' : 'opponent'; const k = await lifeGuardFx(P, 2, G.fxBy); G.fxBy = null; r.push([k, P.spirits.length, P.trashCores.n].join()); }
   for (const [st, w] of [['ATTACK', 'opponent'], ['MAIN', 'opponent'], ['ATTACK', 'player']]) { clr(); step(st, w); at(P, 'BS71-041', 1); G.fxBy = 'opponent'; const L = [await lifeGuardFx(P, 2, 'opponent'), await lifeGuardFx(P, 1, 'opponent')]; G.turnNo++; L.push(await lifeGuardFx(P, 3, 'opponent')); G.fxBy = null; r.push(L.join()); }
   for (const lv of [2, 1]) { clr(); const s = at(P, 'BS71-041', lv); r.push(imm(s), imm(s, 'Brave')); }`,
  ['2,1,1', '2,0,0', '1,0,1', '2,1,3', '2,1,3', '100110', '000000', '000000', '000000']);
T('PC08-002: two cores to your Idol Spirits; from LV2 an Idol Spirit that leaves by an opposing effect brings an Idol Spirit card from the Hand',
  `clr(); const o = put(P, fam('Other')); const s = await sum('PC08-002'); r.push(s.cores, o.cores);
   for (const [lv, f, fx, h] of [[2, 'Idol', true, 'Idol'], [2, 'Other', true, 'Idol'], [2, 'Idol', false, 'Idol'], [1, 'Idol', true, 'Idol'], [2, 'Idol', true, 'Other']]) { clr(); P.reserve.n = 3; at(P, 'PC08-002', lv); const x = put(P, fam(f)); P.hand = [mkInst(fam(h))]; await lost(x, fx); r.push(P.hand.length); }`,
  [3, 1, 0, 1, 1, 1, 1]);
T('BS72-040: one Spirit/Ultimate to the deckbottom for every three counters, at nine also a Nexus; from LV2 Heavy Armor red/green/blue',
  `for (const [c, m] of [[2, 's'], [3, 's'], [6, 'a'], [8, 's'], [9, 'a']]) { clr(); P.count = c; pl(); put(O, ult()); put(O, nx()); m === 's' ? await sum('BS72-040') : await atk('BS72-040', 1); r.push([O.spirits.length, O.nexus.length].join()); }
   for (const lv of [2, 1]) { clr(); const s = at(P, 'BS72-040', lv); r.push(imm(s), imm(s, 'Ultimate')); }`,
  ['2,1', '1,1', '0,1', '0,1', '0,0', '101001', '000000', '000000', '000000']);
T('BS68-006: a Judgment card discarded gives a counter and destroys a Nexus; at LV2 its own attack or that of a Cost 7 Judgment Spirit destroys a 10000 BP Spirit',
  `for (const f of ['Judgment', 'Other']) { clr(); P.hand = [mkInst(fam(f))]; const n = put(O, nx()); await sum('BS68-006'); r.push([P.hand.length, P.count, inn(n)].join()); }
   for (const [lv, b, who] of [[2, 10000, 'me'], [2, 11000, 'me'], [1, 10000, 'me'], [2, 10000, 7], [2, 10000, 6], [2, 10000, 'x']]) { clr(); const t = pl(bp(b)), t2 = pl(bp(9000)); t2.gone = 1; const s = at(P, 'BS68-006', lv); await atk(who === 'me' ? s : fam(who === 'x' ? 'Other' : 'Judgment', { cost: who === 'x' ? 7 : who })); r.push(O.spirits.length); }`,
  ['0,1,false', '1,0,true', 1, 1, 2, 1, 2, 2]);
T('BS73-003: your Rekka Spirits do not return to Hand or Deck by opposing effects; at four counters a Hand of five or less is unaffected; LV2 with your Burst set the Attack Step gives a counter and a card',
  `clr(); at(P, 'BS73-003', 1); const x = put(P, fam('Other')); await oppDo({ do: 'BOUNCE_OPP', kind: 'spirit', to: 'hand', n: 2 }); r.push(P.spirits.length, mine(x));
   for (const [h, c] of [[5, 4], [6, 4], [5, 3]]) { clr(); at(P, 'BS73-003', 1); P.count = c; P.hand = cards(h); await oppDo({ do: 'OPP_DISCARD', n: 1 }); r.push(P.hand.length); }
   for (const [lv, b] of [[2, 1], [2, 0], [1, 1]]) { clr(); at(P, 'BS73-003', lv); if (b) P.burst = mkInst('BS71-043'); step('ATTACK'); await fireFx(P, 'START_ATTACK', null, {}); r.push([P.count, P.hand.length].join()); }`,
  [1, 'false', 5, 5, 4, '1,1', '0,0', '0,0']);
T('BS61-053: Burst after an opposing summon / deploy effect of a Spirit or Nexus; a Spirit -10000 BP is destroyed at 0; from LV2 it refreshes when either player uses a Magic',
  `for (const ty of ['Spirit', 'Nexus', 'Ultimate']) { clr(); P.reserve.n = 3; const t = put(O, def({ type: ty, ...bp(20000) })); r.push(await burst('BS61-053', 'OPP_SUMMON_FX', { inst: t, summoned: t })); }
   for (const [b, m] of [[10000, 's'], [11000, 'a'], [10000, 'a']]) { clr(); const t = pl(bp(b)); m === 's' ? await sum('BS61-053') : await atk('BS61-053', 1); r.push([inn(t), bpOf(t)].join()); }
   for (const [lv, t] of [[2, 'MAGIC_USED'], [2, 'OPP_MAGIC_USED'], [1, 'MAGIC_USED']]) { clr(); const s = at(P, 'BS61-053', lv); s.exhausted = true; await fireFx(P, t, null, { subject: mkInst('BS66-081'), magic: mkInst('BS66-081') }); r.push(s.exhausted); }`,
  [true, true, false, 'false,0', 'true,1000', 'false,0', false, false, true]);
T('BS61-059: up to two Incarnate Nexuses from Hand / Trash; at five counters two cores to Incarnate Spirits; LV2 "Ian" from the Hand for one cost',
  `const N = f => mkInst(fam(f, { type: 'Nexus', levels: [{ lv: 1, cores: 0 }] })); for (const c of [5, 4]) { clr(); P.count = c; P.hand = [N('Incarnate'), N('Other')]; P.trash = [N('Incarnate'), N('Incarnate')]; const x = put(P, fam('Incarnate')); await sum('BS61-059'); r.push([P.nexus.length, P.hand.length, P.trash.length, x.cores].join()); }
   for (const [lv, n] of [[2, 'Ian'], [2, 'Other'], [1, 'Ian']]) { clr(); P.reserve.n = 2; P.hand = [mkInst(nm(n))]; await atk('BS61-059', lv); r.push([P.hand.length, P.trashCores.n].join()); }`,
  ['2,1,1,3', '2,1,1,1', '0,1', '1,0', '1,0']);
T('BS64-049: Burst after an attack: a counter, "The PartnerCat Fermat" from Hand / Soul State, then summoned; summoned and attacking a Spirit can not attack or block this turn',
  `for (const [z, n] of [['hand', 'The PartnerCat Fermat'], ['soulState', 'The PartnerCat Fermat'], ['hand', 'Other']]) { clr(); step('ATTACK', 'opponent'); P.reserve.n = 5; P[z].push(mkInst(nm(n))); const a = pl(); G.attacker = a; r.push([await burst('BS64-049', 'OPP_ATTACK', { attacker: a }), P.count, P.spirits.length].join()); }
   for (const m of ['s', 'a']) { clr(); const t = pl(); m === 's' ? await sum('BS64-049') : await atk('BS64-049', 1); r.push([canBlockState(O, t), cantAttack(O, t)].join()); }`,
  ['true,1,2', 'true,1,2', 'true,1,1', 'false,true', 'false,true']);
T('PB41-001: as a Mirage a white Contract "Zett" from the Soul State or under an Advent is summoned for one cost in your Main Step; summoned a counter, at four a core to the Trash',
  `for (const [n, c, k, st] of [['Zett', 'white', true, 'MAIN'], ['Zett', 'red', true, 'MAIN'], ['Zett', 'white', false, 'MAIN'], ['Other', 'white', true, 'MAIN']]) { clr(); const m = await mir('PB41-001'); step(st); P.reserve.n = 3; P.soulState.push(mkInst(nm(n, { ...cs(c), contract: k }))); await use(m, 'MAIN').catch(() => 0); r.push([P.spirits.length, P.trashCores.n].join()); }
   for (const c of [3, 2]) { clr(); P.count = c; await sum('PB41-001'); r.push([P.count, P.trashCores.n].join()); }`,
  ['1,1', '0,0', '0,0', '0,0', '4,1', '3,0']);
T('BS70-030: a core to itself and one to another Gaudy Trooper; LV2 attack returns another Gaudy Trooper to the Hand and refreshes one, one copy per turn',
  `for (const f of ['Gaudy Trooper', 'Other']) { clr(); const x = put(P, fam(f)), y = put(P, fam(f)); const s = await sum('BS70-030'); r.push([s.cores, x.cores + y.cores].join()); }
   for (const [lv, f] of [[2, 'Gaudy Trooper'], [2, 'Other'], [1, 'Gaudy Trooper']]) { clr(); put(P, fam(f)); put(P, fam(f)); const s = at(P, 'BS70-030', lv); s.exhausted = true; await atk(s); const a = [P.hand.length, s.exhausted]; s.exhausted = true; const s2 = at(P, 'BS70-030', lv); s2.exhausted = true; await atk(s2); r.push(a.concat(P.hand.length).join()); }`,
  ['2,3', '2,2', '1,false,1', '0,true,1', '0,true,0']);
T('BS76-036: exhausted in Flash it reveals three cards and takes every "Contractor Brigit", the reveal once per turn; from LV2 Ultra Armor white/yellow',
  `const B = nm('The Contractor Brigit'); clr(); top(B, plain, B); step('ATTACK'); const s = at(P, 'BS76-036', 1); r.push(await use(s), s.exhausted, P.hand.length, P.deck.length); s.exhausted = false; top(B); await use(s); r.push(P.hand.length); for (const lv of [2, 1]) { clr(); const x = at(P, 'BS76-036', lv); r.push(imm(x), imm(x, 'Brave')); }`,
  [true, true, 2, 7, 2, '000110', '000000', '000000', '000000']);
T('PC08-005: as a Mirage one reduction symbol of the three named Idols is filled in your Main Step; Flash refreshes an Idol Spirit and ends the battle, then it is set',
  `for (const [n, st, w, set] of [['Hoshimiya Ichigo', 'MAIN', 'player', 1], ['Kiriya Aoi', 'MAIN', 'player', 1], ['Shibuki Ran', 'MAIN', 'player', 1], ['Other', 'MAIN', 'player', 1], ['Shibuki Ran', 'ATTACK', 'player', 1], ['Shibuki Ran', 'MAIN', 'opponent', 1], ['Shibuki Ran', 'MAIN', 'player', 0]]) { clr(); if (set) await mir('PC08-005'); step(st, w); r.push(effCost(P, CARDS[nm(n, { cost: 5, reduction: { yellow: 2 }, ...cs('yellow') })])); }
   for (const f of ['Idol', 'Other']) { clr(); step('ATTACK'); const s = put(P, fam(f)); s.exhausted = true; G.attacker = s; const m = await cast('PC08-005', 'flash'); r.push([s.exhausted, G.battleCut === G.battleNo].join()); G.battleCut = null; }`,
  [4, 4, 4, 5, 5, 5, 5, 'false,true', 'true,true']);
T('BSC49-036: summoned and destroyed it takes a white/yellow Devotee / Concluser / Galaxian besides "Pomeran" of three; attack and block BP +3000 for each of your Braves, combined or not',
  `for (const [t, f, c, n] of [['s', 'Devotee', 'white', 'A'], ['d', 'Galaxian', 'yellow', 'A'], ['s', 'Concluser', 'white', 'A'], ['s', 'Devotee', 'red', 'A'], ['s', 'Other', 'white', 'A'], ['s', 'Devotee', 'white', 'The StarDog Pomeran X']]) { clr(); top(nm(n, { families: [f], ...cs(c) })); if (t === 's') await sum('BSC49-036'); else await lost(at(P, 'BSC49-036', 1), true); r.push([P.hand.length, P.deck.length].join()); }
   for (const k of [0, 1, 2]) for (const t of ['ATTACKS', 'BLOCKS']) { clr(); step('ATTACK'); const s = at(P, 'BSC49-036', 1), b0 = bpOf(s); if (k) put(P, def({ type: 'Brave' })); if (k > 1) put(P, plain).brave = mkInst('BSC46-042'); G.attacker = s; const b1 = bpOf(s); await fireFx(P, t, s, { attacker: s, blocker: s }); r.push(bpOf(s) - b1); G.battleNo++; }`,
  ['1,6', '1,6', '1,6', '0,7', '0,7', '0,7', 0, 0, 3000, 3000, 6000, 6000]);
T('BSC50-014: it and your white Astral Deities are unaffected by Braves; in either Attack Step with "Barone" the opponent can not destroy it; a white Astral Deity that attacks or blocks sends three Grandwalker cores to the Void',
  `clr(); const s = at(P, 'BSC50-014', 1), a = put(P, fam('Astral Deity', cs('white'))), b = put(P, fam('Astral Deity', cs('red'))), c = put(P, fam('Other', cs('white'))); r.push([s, a, b, c].map(x => +!!fxImmune(P, x, from({ type: 'Brave' }))).join(''), [s, a].map(x => +!!fxImmune(P, x, from())).join(''));
   for (const [n, st] of [['The Barone', 'ATTACK'], ['Other', 'ATTACK'], ['The Barone', 'MAIN']]) { clr(); step(st, 'opponent'); put(P, nm(n, { cost: 9 })); const x = at(P, 'BSC50-014', 1); G.fxBy = 'opponent'; removeSpirit(P, x, 'destroyed', true); G.fxBy = null; await flushBursts(); r.push([mine(x), !!bpCompareLocked(x)].join()); }
   for (const [t, f, k, w] of [['ALLY_ATTACKS', 'Astral Deity', 'white', 'player'], ['ALLY_BLOCKS', 'Astral Deity', 'white', 'opponent'], ['ALLY_ATTACKS', 'Astral Deity', 'red', 'player'], ['ALLY_ATTACKS', 'Other', 'white', 'player']]) { clr(); step('ATTACK', w); at(P, 'BSC50-014', 1); const y = put(P, fam(f, cs(k))), g = put(O, gw('G'), 5); await fireFx(P, t, null, { attacker: y, blocker: y, subject: y }); r.push(g.cores); }`,
  ['1100', '00', 'true,true', 'false,false', 'false,false', 2, 2, 5, 5]);
T('BS70-042: returns a Spirit/Ultimate; from LV2 Ultra Armor purple/yellow; LV3 combined with "Silverwheel" red/green/white too',
  `for (const m of ['s', 'a']) { clr(); const t = put(O, ult()); m === 's' ? await sum('BS70-042') : await atk('BS70-042', 1); r.push(O.deck.includes(t)); }
   const W = Object.keys(CARDS).find(k => CARDS[k].name.includes('SilverRingSword Silverwheel')); r.push(!!W); for (const [lv, w] of [[1, null], [2, W], [3, null], [3, W], [3, 'BSC46-042']]) { clr(); const s = at(P, 'BS70-042', lv); if (w) s.brave = mkInst(w); r.push(imm(s)); }`,
  [true, true, true, '000000', '010010', '010010', '111110', '010010']);
T('BSC49-059: from the Trash to the Hand for a discarded card when your Dark Snake Spirit leaves by an opposing effect, one copy; summoned it destroys one of your Spirits, then the opponent destroys one, Armor does not stop it',
  `for (const [f, fx, h] of [['Dark Snake', true, 1], ['Other', true, 1], ['Dark Snake', false, 1], ['Dark Snake', true, 0]]) { clr(); P.trash = cards(2, 'BSC49-059'); P.hand = cards(h); const s = put(P, fam(f)); await lost(s, fx); r.push(P.trash.filter(x => x.id === 'BSC49-059').length); }
   for (const [own, u] of [[1, 0], [1, 1], [0, 0]]) { clr(); if (own) put(P, plain); const t = put(O, def(u ? { effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self', keyword: 'Ultra Armor', from: { colors: ['purple'], types: ['Brave', 'Spirit'] } }] } : {})); await sum('BSC49-059'); r.push([inn(t), P.spirits.filter(x => x.id === plain).length].join()); }`,
  [1, 2, 2, 2, 'false,0', 'false,0', 'true,0']);
T('BS76-058: from the Hand for one cost when "Talos-Golem" / "Azeztulite-Golem" is summoned, then the cheapest Spirit is destroyed, two copies only one; LV2 their attack draws three and discards two',
  `for (const [n, k, c] of [['Talos-Golem', 3, 1], ['Azeztulite-Golem X', 3, 2], ['Other', 3, 1], ['Talos-Golem', 0, 1]]) { clr(); P.reserve.n = k; P.hand = cards(c, 'BS76-058'); const a = pl({ cost: 3 }), b = pl({ cost: 5 }); await subj(n); r.push([P.hand.length, inn(a, b), P.trashCores.n].join()); }
   for (const [lv, n] of [[2, 'Talos-Golem'], [2, 'Other'], [1, 'Talos-Golem']]) { clr(); at(P, 'BS76-058', lv); await atk(nm(n)); r.push([P.hand.length, P.trash.length].join()); }`,
  ['0,false,true,1', '1,false,true,1', '1,true,true,0', '1,true,true,0', '1,2', '0,0', '0,0']);
T('BSC45-078: a card revealed for every two symbols on your Field, one Deity / General / Artificial Soldier to the Hand, the rest to the Trash; LV2 Assault 1',
  `for (const [k, f] of [[0, 'Vanity Deity'], [1, 'Vanity Deity'], [3, 'Artificial Soldier'], [3, 'Other']]) { clr(); top(...Array(6).fill(fam(f))); const s = at(P, 'BSC45-078', 1), y = symbolsOn(P); for (let i = 0; i < k; i++) put(P, plain); await atk(s); r.push([P.hand.length, P.trash.length].join()); }
   for (const [lv, n] of [[2, 1], [1, 1], [2, 0]]) { clr(); if (n) put(P, nx()); if (n) put(P, nx()); const s = at(P, 'BSC45-078', lv); s.exhausted = true; await atk(s); const a = s.exhausted; s.exhausted = true; await atk(s); r.push([a, s.exhausted].join()); }`,
  ['0,0', '1,0', '1,1', '0,2', 'false,true', 'true,true', 'true,true']);
T('BSC49-004: Burst after your Life is reduced draws and summons; its attack destroys a Spirit of the same BP; attack and block give BP +1000 for the battle',
  `clr(); P.reserve.n = 3; r.push(await burst('BSC49-004', 'LIFE_DECREASE'), P.hand.length);
   for (const d of [0, 1000, 2000]) { clr(); const s = at(P, 'BSC49-004', 1), t = pl(bp(bpOf(s) + d)), b0 = bpOf(s); await atk(s); r.push([inn(t), bpOf(s) - b0].join()); } clr(); step('ATTACK', 'opponent'); const s = at(P, 'BSC49-004', 1), a = pl(bp(20000)), b0 = bpOf(s); G.attacker = a; G.blocker = s; await fireFx(P, 'BLOCKS', s, { attacker: a, blocker: s }); r.push(bpOf(s) - b0); G.battleNo++; r.push(bpOf(s) - b0);`,
  [true, 1, 'false,1000', 'true,1000', 'true,1000', 1000, 0]);
T('CB24-069: one of three: the card named "Tridoron" or a "Kamen Rider Drive", the rest to the Trash; LV2 in your Attack Step your Spirits have BP +4000, two copies once, and a blocked one draws',
  `for (const n of ['Tridoron', 'Tridoron X', 'Kamen Rider Drive Type Speed', 'Other']) { clr(); top(nm(n)); const x = put(P, 'CB24-069', 0); await fire('SUMMONED', x); r.push([P.hand.length, P.trash.length].join()); }
   for (const [lv, k, st, w] of [[2, 1, 'ATTACK', 'player'], [2, 2, 'ATTACK', 'player'], [1, 1, 'ATTACK', 'player'], [2, 1, 'MAIN', 'player'], [2, 1, 'ATTACK', 'opponent']]) { clr(); for (let i = 0; i < k; i++) at(P, 'CB24-069', lv); const s = put(P, plain), u = put(P, ult()); step(st, w); r.push([bpOf(s), bpOf(u)].join()); G.attacker = s; await fireFx(P, 'ALLY_BLOCKED', null, { attacker: s, subject: s, blocker: pl() }); r.push(P.hand.length); }`,
  ['1,2', '0,3', '1,2', '0,3', '6000,2000', 1, '6000,2000', 1, '2000,2000', 0, '2000,2000', 0, '2000,2000', 0]);
T('CB32-004: also "Kaiju"; summoned it destroys a Nexus and with a Grandwalker "Belial" (Soul State counts) gives a counter; from LV2 a 7000 BP Spirit destroyed draws',
  `clr(); r.push(fxMatch(CARDS['CB32-004'], { name: ['Kaiju'] }, at(P, 'CB32-004', 1)));
   for (const [n, z, g] of [['Belial', 'nexus', 1], ['Belial', 'soulState', 1], ['Other', 'nexus', 1], ['Belial', 'nexus', 0]]) { clr(); P[z].push(mkInst(g ? gw(n) : nm(n, { type: 'Nexus' }))); const t = put(O, nx()); await sum('CB32-004'); r.push([inn(t), P.count].join()); }
   for (const [lv, b] of [[2, 7000], [2, 8000], [1, 7000]]) { clr(); const t = pl(bp(b)); await atk('CB32-004', lv); r.push([inn(t), P.hand.length].join()); }`,
  [true, 'false,1', 'false,1', 'false,0', 'false,0', 'false,1', 'true,0', 'true,0']);
T('BSC48-060: put from the Deck into the Trash by the Grandwalker "Gunjou Souun" it goes to the Hand and a Grandwalker gets a core; Flash destroys a Cost 8 Spirit/Ultimate, up to three when paid with the Soul Core',
  `for (const [n, g] of [['Gunjou Souun', 1], ['Other', 1]]) { clr(); const w = put(P, gw(n), 1); top('BSC48-060'); await actRun({ p: P, opp: O, src: w, ctx: {} }, { do: 'MILL', n: 1 }); await flushBursts(); r.push([P.hand.length, w.cores].join()); }
   for (const so of [0, 1]) { clr(); pl({ cost: 8 }); pl({ cost: 8 }); put(O, ult({ cost: 5 })); pl({ cost: 9 }); const m = mkInst('BSC48-060'); P.hand.push(m); P.reserve.n = so ? 6 : 9; P.reserve.soul = !!so; await castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); r.push(O.spirits.length); }`,
  ['1,2', '0,1', 3, 1]);
T('CBX01-004: from the Hand for one cost in your Main Step with "Freedom Gundam" / "Kira Yamato" (Soul State counts); from LV2 attack / block: another Compass Spirit or Brave to the deckbottom draws',
  `for (const [n, st, k] of [['Freedom Gundam', 'MAIN', 3], ['Kira Yamato', 'MAIN', 3], ['Other', 'MAIN', 3], ['Kira Yamato', 'MAIN', 0]]) { clr(); step(st); P.reserve.n = k; soul(n); const h = mkInst('CBX01-004'); P.hand = [h]; await use(h, 'MAIN').catch(() => 0); r.push([mine(h), P.trashCores.n].join()); }
   for (const [lv, f, kind, t] of [[2, 'Compass', 's', 'ATTACKS'], [2, 'Compass', 's', 'BLOCKS'], [2, 'Compass', 'b', 'ATTACKS'], [2, 'Other', 's', 'ATTACKS'], [1, 'Compass', 's', 'ATTACKS']]) { clr(); step('ATTACK'); const s = at(P, 'CBX01-004', lv); if (kind === 's') put(P, fam(f)); else put(P, plain).brave = mkInst(fam(f, { type: 'Brave' })); const d = P.deck.length; await fireFx(P, t, s, { attacker: s, blocker: s }); r.push([P.hand.length, P.deck.length - d, P.spirits.length].join()); }`,
  ['true,1', 'true,1', 'false,0', 'false,0', '1,0,1', '1,0,1', '1,0,2', '0,0,2', '0,0,2']);
T('CB29-039: Contract Advent on "Exia" with two counters in your turn; attack destroys a Cost 7 Spirit/Ultimate without counting Braves, two CB / Federation cards of Cost 5 to the deckbottom give two counters; in OC (7) with Advent Flash refresh once per turn in an Attack Step',
  `r.push(adve('CB29-039', nm('Gundam Exia'), 'ATTACK', 'player', 2), adve('CB29-039', nm('Gundam Exia'), 'ATTACK', 'player', 1), adve('CB29-039', nm('Gundam Exia'), 'ATTACK', 'opponent', 2), adve('CB29-039', nm('Other'), 'ATTACK', 'player', 2));
   for (const [c, k, f, z] of [[7, 5, 'CB', 2], [8, 5, 'Federation', 1], [7, 4, 'CB', 2]]) { clr(); const t = pl({ cost: c }); t.brave = mkInst('BSC46-042'); P.trash = cards(z, fam(f, { cost: k })); await atk('CB29-039', 1); r.push([inn(t), P.count, P.trash.length].join()); }
   for (const [n, a, st] of [[7, 1, 'ATTACK'], [6, 1, 'ATTACK'], [7, 0, 'ATTACK'], [7, 1, 'MAIN']]) { clr(); P.count = n; const s = at(P, 'CB29-039', 1); if (a) adv(s); s.exhausted = true; step(st); r.push([await use(s), s.exhausted, await use(s)].join()); }`,
  [1, 0, 0, 0, 'false,2,0', 'true,0,1', 'false,0,2', 'true,false,false', 'false,true,false', 'false,true,false', 'false,true,false']);
const pickSet = d => { const b = (d.buttons || d.options || []), i = b.findIndex(x => /set this card/i.test(x.label || x.text || '')); return i >= 0 ? (b[i].value !== undefined ? b[i].value : i) : undefined; };
T('BS61-045: Burst after your Life is reduced returns a Spirit/Ultimate and is summoned; Heavy Armor purple/yellow; from LV2 it blocks exhausted in the opposing Attack Step',
  `clr(); P.reserve.n = 3; const t = put(O, ult()); r.push(await burst('BS61-045', 'LIFE_DECREASE'), O.deck.includes(t)); clr(); const s = at(P, 'BS61-045', 1); r.push(imm(s), imm(s, 'Ultimate'));
   for (const [lv, w] of [[2, 'opponent'], [1, 'opponent'], [2, 'player']]) { clr(); step('ATTACK', w); const x = at(P, 'BS61-045', lv); x.exhausted = true; r.push(canBlockState(P, x)); }`,
  [true, true, '010010', '000000', true, false, false]);
T('BS61-045: "or, by paying two costs, set this card": it lies in the Burst Area again; without two cores it goes to the Trash; set again it can answer the next loss of Life',
  `for (const k of [3, 1]) { clr(); P.reserve.n = k; const b = mkInst('BS61-045'); P.burst = b; await actRun({ p: P, opp: O, src: b, ctx: {}, burst: true }, { do: 'COUNTER', n: 1 }); P.burst = null; const c = { p: P, opp: O, src: b, ctx: {}, burst: true }; const ok = await actRun(c, { do: 'PAY_COST', n: 2 }); if (c.ctx.did !== false) await actRun(c, { do: 'SET_BURST_SELF' }); r.push([P.burst === b, P.trashCores.n, !!b.burstHold].join()); }
   clr(); P.reserve.n = 3; const b = mkInst('BS61-045'); P.burst = b; const cy = actRun; await maybeBurst(P, 'LIFE_DECREASE', {}); r.push(P.burst === b || mine(b) === 'true');`,
  ['true,2,false', 'false,0,false', true]);
T('BS64-046: set, neither Life is reduced by attacks of LV1 Spirits and LV3 Ultimates in an Attack Step; other Levels and an unset card do',
  `const L2 = { levels: [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 2, bp: 2000 }] }, U3 = ult({ lvBase: 3, levels: [{ lv: 3, cores: 1, bp: 1000 }, { lv: 4, cores: 3, bp: 2000 }] });
   for (const w of ['player', 'opponent']) for (const set of [1, 0]) { clr(); if (set) await mir('BS64-046'); step('ATTACK', w); const o = G.p[w]; r.push([put(o, def(L2), 1), put(o, def(L2), 2), put(o, U3, 1), put(o, U3, 3)].map(x => +attackLifeOff(x)).join('')); }
   clr(); at(P, 'BS64-046', 1); step('ATTACK'); r.push(attackLifeOff(put(P, def(L2), 1))); r.push(mok('BS64-046', 'yellow'));`,
  ['1010', '0000', '1010', '0000', false, true]);
T('BS68-005: in your End Step a core of your Grandwalker "Apollon" brings it from the Trash to the Hand, one copy; attack draws and with "Apollon" (Soul State counts) a Cost 4 Magic on the opposing Field is discarded',
  `for (const [n, c, w] of [['Apollon', 2, 'player'], ['Other', 2, 'player'], ['Apollon', 0, 'player']]) { clr(); step('END', w); P.trash = cards(2, 'BS68-005'); const g = put(P, gw(n), c); await fireFx(P, 'END_STEP', null, {}); r.push([P.hand.length, g.cores].join()); }
   for (const [n, z, c] of [['Apollon', 'nexus', 4], ['Apollon', 'soulState', 4], ['Other', 'nexus', 4], ['Apollon', 'nexus', 5]]) { clr(); P[z].push(mkInst(gw(n))); O.fieldMag = [mkInst(def({ type: 'Magic', cost: c }))]; await atk('BS68-005', 1); r.push([P.hand.length, O.fieldMag.length].join()); O.fieldMag = []; }`,
  ['1,1', '0,2', '0,0', '1,0', '1,0', '1,1', '1,1']);
T('CB24-005: in your turn one reduction symbol of cards with both Kamen and Roaring Azure is filled; from LV2 Ultra Clash',
  `for (const [f, w] of [[['Kamen', 'Roaring Azure'], 'player'], [['Kamen'], 'player'], [['Roaring Azure'], 'player'], [['Kamen', 'Roaring Azure'], 'opponent']]) { clr(); at(P, 'CB24-005', 1); step('MAIN', w); r.push(effCost(P, CARDS[fam(f, { cost: 5, reduction: { green: 2 }, ...cs('green') })])); }
   for (const lv of [2, 1]) { clr(); const s = await atk('CB24-005', lv); r.push(s.ultraB === G.battleNo); }`,
  [4, 5, 5, 5, true, false]);
T('BS62-048: an opposing card revealed: odd cost gives every opposing Spirit -7000 BP and destroys those at 0; even gives one -10000 BP, destroys it at 0 and refreshes this Spirit; the card goes to the deckbottom',
  `for (const [c, b] of [[3, 7000], [3, 8000], [4, 10000], [4, 11000]]) { clr(); const top1 = mkInst(def({ cost: c })); O.deck.unshift(top1); const a = pl(bp(b)), d = pl(bp(b)); const s = at(P, 'BS62-048', 1); s.exhausted = true; await atk(s); r.push([O.spirits.length, s.exhausted, O.deck[O.deck.length - 1] === top1 || O.deck.indexOf(top1) > 0].join()); }
   clr(); O.deck.unshift(mkInst(def({ cost: 4 }))); const k = pl({ ...bp(9000), effects: [{ trigger: 'STATIC', flag: 'NO_DESTROY_OPP', to: 'self' }] }); const s = at(P, 'BS62-048', 1); s.exhausted = true; await atk(s); r.push(inn(k), s.exhausted);`,
  ['0,true,true', '2,true,true', '1,false,true', '2,true,true', 'true', false]);
T('BS61-032: Cost -1 for each counter with "The PartnerBug Gataru" (Soul State counts); High Speed; summoned and attacking it heavily exhausts a Spirit/Ultimate or returns an exhausted one',
  `for (const [n, c] of [['The PartnerBug Gataru', 3], ['The PartnerBug Gataru', 0], ['Other', 3]]) { clr(); P.count = c; soul(n); r.push(CARDS['BS61-032'].cost - effCost(P, CARDS['BS61-032'])); } r.push(!!CARDS['BS61-032'].highSpeed);
   for (const m of ['s', 'a']) { clr(); const t = put(O, ult()); m === 's' ? await sum('BS61-032') : await atk('BS61-032', 1); r.push(!!t.heavy || O.deck.includes(t)); } clr(); const t = pl(); t.exhausted = t.heavy = true; await sum('BS61-032'); r.push(O.deck.includes(t));`,
  [3, 0, 0, true, true, true, true]);
T('names inside other names (v0.283.1): Tartargar knows every "Crimson" card, "Ian" is not "Giant", "Exia" is not "Zexia", "Asia" is not "Fantasia"',
  `const N = i => CARDS[i].name, real = n => Object.keys(CARDS).find(k => N(k) === n), M = (id, e, a) => { const f = CARDS[id].effects[e]; return a == null ? f.match : f.actions[a].match; }, ok = (n, m) => +fxMatch(CARDS[real(n)], m, mkInst(real(n)));
   for (const n of ['The CrimsonDragonStar Goradon', 'The CrimsonDragonStar Tartargar', 'The CrimsonThunderEmperorDragon Siegwurm', 'The CrimsonSacredHorse Execeed-Red', 'Giant-Panguard']) r.push([0, 1].map(e => ok(n, M('BS76-003', e))).join(''));
   for (const n of ['Ian', 'Ryan Goldsmith', 'Drian', 'Diana Fleur', 'Bianco-Tiger', 'The FiveGoodDragonEmperors Hadrianus'].filter(real)) r.push(ok(n, M('BS61-059', 1, 0)));
   for (const n of ['［10th Diva］Asia', '［Monochrome Fantasia］Noa Fleur', '［Asian Night Coord］Kasumi Yozora']) r.push(ok(n, M('BSC46-036', 1)));
   r.push(adve('CB29-039', nm('Gundam Exia'), 'ATTACK', 'player', 2), adve('CB29-039', real('［10th Diva］Zexia Tenma'), 'ATTACK', 'player', 2));
   clr(); step('ATTACK'); at(P, 'BS76-003', 2); P.trashCores.n = 3; const a = put(P, 'BS75-001'), k = a.cores; await atk(a); r.push(a.cores - k); clr(); step('MAIN', 'opponent'); at(P, 'BS76-003', 1); const b = put(P, 'BS75-001'), c = put(P, plain); G.fxSrc = mkInst(plain); await oppDo({ do: 'BOUNCE_OPP', kind: 'spirit', to: 'hand', n: 3 }); G.fxSrc = null; r.push(mine(b, c));`,
  ['11', '11', '11', '00', '00', 1, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 2, 'true,false']);
