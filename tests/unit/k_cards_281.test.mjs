// v0.282.0, first card batch (35 cards; Change, returning a Mirage to its zone, "remains by discarding"): every printed sentence acts when its condition holds and stays silent when it does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const PRE = `const step = (s, who = 'player') => { G.step = STEPS.indexOf(s); G.active = who; }, fam = (f, o = {}) => def({ families: [].concat(f), ...o }), nm = (name, o = {}) => def({ name, ...o });
  const gw = (name, o = {}) => def({ name, type: 'Nexus', families: ['Grandwalker'], levels: [{ lv: 1, cores: 0 }], ...o }), nx = (o = {}) => def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }], ...o }), ult = (o = {}) => def({ type: 'Ultimate', ...o });
  const clr = () => { G.turnNo++; G.battleNo = (G.battleNo || 0) + 1; for (const x of [P, O]) { x.spirits = []; x.nexus = []; x.hand = []; x.trash = []; x.soulState = []; x.removed = []; x.deck = cards(12); x.reserve.n = 0; x.reserve.soul = false; x.trashCores = { n: 0, soul: false }; x.count = 0; x.life = 5; x.burst = null; x.mirage = null; x.mirageSetThisTurn = false; } P.tokens = { 'SD69-TOKEN-RAD': 1 }; G.eob = []; G.attacker = null; G.blocker = null; step('MAIN'); };
  const soul = name => P.soulState.push(mkInst(nm(name))), adv = s => { s.under = [mkInst(plain)]; return s; };
  const fire = async (t, s, x = {}) => { await fireFx(P, t, s, x); await flushBursts(); };
  const sum = async (id, x = {}) => { const s = at(P, id, 1); Object.assign(s, x); await fire('SUMMONED', s); return s; }, advs = async (id, lv = 1) => { const s = adv(at(P, id, lv)); await fire('ADVENT', s, { adventer: s, advented: s, target: s, inst: s }); return s; };
  const atk = async (id, lv = 1) => { const s = typeof id === 'string' ? at(P, id, lv) : id; step('ATTACK'); G.attacker = s; turnGrantsOn(P, s); await fireFxMulti([{ owner: P, trigger: 'ATTACKS', src: s, ctx: { attacker: s } }, { owner: P, trigger: 'ALLY_ATTACKS', src: s, ctx: { attacker: s } }]); await flushBursts(); return s; };
  const lost = async (s, fx) => { G.fxBy = fx ? 'opponent' : null; removeSpirit(P, s, 'destroyed', fx ? true : 'battle'); G.fxBy = null; await flushBursts(); };
  const burst = async (id, when, x = {}) => { P.burst = mkInst(id); await maybeBurst(P, when, x); await flushBursts(); return P.spirits.some(s => s.id === id || (s.brave && s.brave.id === id)); };
  const mir = async (id, set) => { const m = mkInst(id); setBurst(P, m, true); if (set) { await fireFx(P, 'MIRAGE_SET', m, {}); await flushBursts(); } return m; }, mok = (id, col) => { P.reserve.n = 9; const m = mkInst(id); P.hand.push(m); const v = mirageUsable(P, m); P.hand.pop(); P.reserve.n = 0; return !!v; };
  const can = (id, name) => ['player', 'opponent'].flatMap(w => { step('ATTACK', w); const h = mkInst(id); P.hand = [h]; P.reserve.soul = true; P.spirits = [put(P, nm(name)), put(P, plain)]; const L = contractAdventTargets(P, h, 'flash'); return [L.length]; });
  const nend = s => { step('ATTACK'); G.attacker = s; const v = !!endAttackLocked(O, null); return v; };
  const end = async () => { await endOfBattle(); await flushBursts(); }, use = async (s, t = 'FLASH') => { const L = activatable(P, s, t === 'ATTACK' ? undefined : t); if (!L.length) return false; await activateFx(P, s, L[0].idx); return true; };
  const hand = async id => { const h = mkInst(id); P.hand.push(h); const ok = await use(h); if (!ok) P.hand.splice(P.hand.indexOf(h), 1); return ok; };
  const cores = p => p.spirits.concat(p.nexus).reduce((a, s) => a + s.cores, 0) + p.reserve.n;`;
const T = (name, code, want, decide) => test(name, async () => { const got = await run(PRE + 'const r = []; ' + code + '; return r;', decide); assert.deepEqual(got, want, JSON.stringify(got)); });

T('SD64-RV007: During Set an attacking Incarnate Spirit/Ultimate gives a counter; on the Field, at the start of your Attack Step a counter up to Count 5, from 6 on the Incarnate cards cost 1 more this turn; Can\'t Stack',
  `clr(); await mir('SD64-RV007'); for (const id of [fam('Incarnate'), ult({ families: ['Incarnate'] }), plain]) { P.spirits = []; P.count = 0; await atk(put(P, id)); r.push(P.count); }
   for (const [c, n] of [[5, 2], [6, 1], [0, 1]]) { clr(); P.count = c; for (let i = 0; i < n; i++) put(P, 'SD64-RV007', 0); const a = put(P, fam('Incarnate')), u = put(P, ult({ families: ['Incarnate'] })), b = put(P, plain), o = put(O, fam('Incarnate')); step('ATTACK'); await fire('START_ATTACK', null); r.push([P.count, ...[a, u, b, o].map(x => ccost(CARDS[x.id], x) - CARDS[x.id].cost)]); G.turnNo++; r.push(ccost(CARDS[a.id], a) - CARDS[a.id].cost); }`,
  [1, 1, 0, [6, 0, 0, 0, 0], 0, [6, 1, 1, 0, 0], 0, [1, 0, 0, 0, 0], 0]);
T('BS67-002: a counter; sets a revealed Scarlet Flame Mirage, the old one returns to the Hand, the rest is discarded; LV2 a discarded card gives a counter',
  `for (const f of ['Scarlet Flame', 'Sample']) { clr(); const old = await mir('BS71-027'), m = mkInst(fam(f, { mirage: { cost: 2 } })); P.deck.unshift(mkInst(plain), m); await sum('BS67-002'); r.push(P.count, P.mirage === m, P.hand.includes(old), P.trash.length); }
   for (const [lv, h] of [[2, 1], [1, 1], [2, 0]]) { clr(); P.hand = cards(h); await atk('BS67-002', lv); r.push(P.count, P.hand.length); }`,
  [1, true, true, 2, 1, false, false, 3, 1, 0, 0, 1, 0, 0]);
const KR = `fam(['Kamen', 'Roaring Azure'])`;
T('CB24-001: During Set only an attacking Kamen & Roaring Azure Spirit gets 5000 BP and the opponent can\'t end the Attack Step; attacking it takes 3 cores of a Grandwalker Nexus and is set as the Mirage after the battle',
  `clr(); r.push(mok('CB24-001')); await mir('CB24-001'); const a = put(P, ${KR}), b = put(P, fam('Kamen')); const base = bpOf(a); await atk(b); r.push(nend(b), bpOf(b) - base); G.battleNo++; await atk(a); r.push(nend(a), bpOf(a) - base, bpOf(b) - base);
   clr(); const old = await mir('BS71-027'), g = put(O, gw('Sample GW'), 5), x = put(O, nx(), 5), s = await atk('CB24-001'); r.push(g.cores, x.cores, P.mirage === s); await end(); r.push(P.mirage === s, P.spirits.length, P.hand.includes(old), P.hand.length, P.reserve.n);`,
  [true, false, 0, true, 5000, 0, 2, 5, false, true, 0, true, 1, 1]);
T('SD69-002: During Set in your Attack Step Ancient Dragon Spirits get 3000 BP; from Count 4 a Concluser/Creation Spirit attacks an opposing Spirit/Ultimate, protected or not; attacking: a counter and a card',
  `clr(); r.push(mok('SD69-002')); await mir('SD69-002'); const a = put(P, fam('Ancient Dragon')), b = put(P, plain), v = bpOf(b); r.push(bpOf(a) - v); step('ATTACK'); r.push(bpOf(a) - v, bpOf(b) - v); step('ATTACK', 'opponent'); r.push(bpOf(a) - v);
   for (const [c, f, o] of [[4, 'Creation', ult({ effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self' }] })], [4, 'Concluser', plain], [3, 'Creation', plain], [4, 'Sample', plain]]) { clr(); P.count = c; await mir('SD69-002'); const t = put(O, o), s = await atk(put(P, fam(f))); r.push(!!s.atkT && s.atkT.s === t); }
   clr(); await atk('SD69-002'); r.push(P.count, P.hand.length);`,
  [true, 0, 3000, 0, 0, true, true, false, false, 1, 1]);
T('BS73-020: Manifest from Contractor Nyx at Count 4, from Count 8 once a turn without the Soul Core; returns a Nyx card and a Darkling card, then takes 2 cores; LV2 a discarded card moves 2 Reserve cores to the Trash',
  `for (const [c, soulC, name] of [[4, 1, 'Contractor Nyx'], [3, 1, 'Contractor Nyx'], [4, 0, 'Contractor Nyx'], [8, 0, 'Contractor Nyx'], [8, 1, 'Contractor Hades']]) { clr(); P.count = c; P.reserve.n = 5; P.reserve.soul = !!soulC; const n = put(P, gw(name), 3), h = mkInst('BS73-020'), h2 = mkInst('BS73-020'); P.hand = [h, h2]; step('ATTACK', 'opponent'); const L = manifestTargets(P, h, 'flash').length; r.push(L); if (L) { r.push(await doManifest(P, h, n, 'flash'), P.reserve.soul, manifestTargets(P, h2, 'flash').length); } }
   for (const [nyx, dark] of [[1, 1], [0, 1], [1, 0], [0, 0]]) { clr(); if (nyx) P.trash.push(mkInst(nm('Contractor Nyx'))); if (dark) P.trash.push(mkInst(fam('Darkling'))); put(O, plain, 2); put(O, nx(), 2); const s = at(P, 'BS73-020', 1); await fire('MANIFEST', s); r.push([P.hand.length, O.reserve.n]); }
   for (const [lv, h] of [[2, 1], [1, 1], [2, 0]]) { clr(); P.hand = cards(h); O.reserve.n = 3; await atk('BS73-020', lv); r.push(O.reserve.n, O.trashCores.n); }`,
  [1, true, false, 0, 0, 0, 1, true, false, 0, 0, [2, 2], [1, 2], [1, 2], [0, 0], 1, 2, 3, 0, 3, 0]);
T('BS72-039: the revealed card: Devotee/Concluser bounces a Spirit/Ultimate, Machine Beast/Imagine/Olym goes to the Hand, else the deckbottom; LV2 refreshes once a turn',
  `for (const f of [['Devotee'], ['Concluser', 'Machine Beast'], ['Olym'], ['Sample']]) { clr(); const m = mkInst(fam(f)); P.deck.unshift(m); put(O, ult()); await sum('BS72-039'); r.push([O.spirits.length, P.hand.includes(m), P.deck[P.deck.length - 1] === m]); }
   for (const lv of [2, 1]) { clr(); const s = at(P, 'BS72-039', lv); for (let i = 0; i < 2; i++) { s.exhausted = true; await atk(s); r.push(s.exhausted); } }
   clr(); P.count = 4; P.reserve.n = 5; P.reserve.soul = true; put(P, gw('Contractor Artemis'), 2); const h = mkInst('BS72-039'); P.hand = [h]; step('ATTACK'); r.push(manifestTargets(P, h, 'flash').length); P.count = 3; r.push(manifestTargets(P, h, 'flash').length);`,
  [[0, false, true], [0, true, false], [1, true, false], [1, false, true], false, true, true, true, 1, 0]);
T('BS72-034: adds a Devotee/Concluser & Machine Beast card and then a counter; at LV2 an Imagine/Olym card too, which alone gives no counter',
  `for (const [lv, L] of [[1, [['Devotee', 'Machine Beast'], ['Olym']]], [2, [['Concluser', 'Machine Beast'], ['Imagine']]], [2, [['Olym']]], [1, [['Machine Beast'], ['Devotee']]]]) for (const t of ['SUMMONED', 'BLOCKS']) { clr(); P.deck.unshift(...L.map(f => mkInst(fam(f)))); const s = at(P, 'BS72-034', lv); await fire(t, s); r.push([P.hand.length, P.count]); }`,
  [[1, 1], [1, 1], [2, 1], [2, 1], [1, 0], [1, 0], [0, 0], [0, 0]]);
T('BS72-033: leaving by an opposing effect it reveals 3 and summons a Cost 5 or less Machine Beast for 1 cost, not after a battle; LV2 a counter and a core on an Artemis Nexus',
  `for (const [o, fx, n] of [[{ cost: 5 }, 1, 3], [{ cost: 6 }, 1, 3], [{ cost: 5 }, 0, 3], [{ cost: 5 }, 1, 0]]) { clr(); const m = mkInst(fam('Machine Beast', o)); P.deck.unshift(m); P.reserve.n = n; const s = at(P, 'BS72-033', 1); await lost(s, fx); r.push([P.spirits.includes(m), P.trashCores.n]); }
   clr(); const m = mkInst(def({ type: 'Brave', cost: 3, families: ['Machine Beast'], brave: { bp: 1000, costGe: 0 } })); P.deck.unshift(m); P.reserve.n = 3; await lost(at(P, 'BS72-033', 1), 1); r.push(P.spirits.includes(m), P.trashCores.n);
   for (const [lv, name] of [[2, 'Contractor Artemis'], [1, 'Contractor Artemis'], [2, 'Contractor Hades']]) { clr(); const g = put(P, gw(name), 1); await atk('BS72-033', lv); r.push([P.count, g.cores]); }`,
  [[true, 1], [false, 0], [false, 0], [false, 0], true, 1, [1, 2], [0, 1], [1, 1]]);
T('BS71-010: Burst after an opposing attack, or at once when a Creation Spirit leaves by an opposing effect; with Contractor Brahma a Token and a destruction for each of your Spirits; LV2 draws 2',
  `for (const b of [1, 0]) { clr(); if (b) soul('Contractor Brahma'); P.reserve.n = 9; put(P, plain); for (const bp of [12000, 12000, 12000, 13000]) put(O, def({ bp })); const a = put(O, plain); step('ATTACK', 'opponent'); G.attacker = a; r.push(await burst('BS71-010', 'OPP_ATTACK', { attacker: a }), P.spirits.filter(s => s.token).length, O.spirits.length); }
   for (const [f, fx] of [['Creation', 1], ['Sample', 1], ['Creation', 0]]) { clr(); P.reserve.n = 9; P.burst = mkInst('BS71-010'); await lost(put(P, fam(f)), fx); r.push(P.spirits.some(s => s.id === 'BS71-010')); }
   for (const lv of [2, 1]) { clr(); await atk('BS71-010', lv); r.push(P.hand.length); }`,
  [true, 1, 3, true, 0, 5, true, false, false, 2, 0]);
T('BS75-021: Cost 1 once a turn with Contractor Ra-Harakhti; any number in a deck; when set: a core on that Nexus, then 1 cost exhausts an opposing Spirit',
  `for (const g of ['Contractor Ra-Harakhti', 'Contractor Hades']) { clr(); put(P, gw(g), 0); P.reserve.n = 20; for (let i = 0; i < 2; i++) { const h = mkInst('BS75-021'); P.hand = [h]; r.push(effCost(P, CARDS['BS75-021'])); summon(P, h); } }
   r.push(maxCopies('BS75-021') > 90 && cleanDeck({ 'BS75-021': 40, 'BS75-022': 9 })['BS75-021'] === 40 && cleanDeck({ 'BS75-022': 9 })['BS75-022'] === 3 && validateDeck({ 'BS75-021': 40 }, 'eternal').ok, mok('BS75-021'));
   for (const [g, n] of [['Contractor Ra-Harakhti', 1], ['Contractor Ra-Harakhti', 0], ['Contractor Hades', 1]]) { clr(); const x = put(P, gw(g), 0), t = put(O, plain); P.reserve.n = n; await mir('BS75-021', 1); r.push([x.cores, !!t.exhausted, P.reserve.n]); }`,
  [1, 2, 3, 2, true, true, [1, true, 0], [1, false, 0], [0, true, 0]]);
const IMM = `{ effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self' }], levels: [{ cores: 1, bp: 1000 }, { cores: 2, bp: 2000 }] }`;
T('PB42-005: after its Advent it returns a LV2/3 Spirit to the deckbottom; for 2 counters a protected one too, Heavy Armor still stops it; from Count 8 it refreshes once a turn in either Attack Step',
  `const L2 = { levels: [{ cores: 1, bp: 1000 }, { cores: 2, bp: 2000 }] }; for (const [o, k, c] of [[def(L2), 2, 0], [def(L2), 1, 5], [def(${IMM}), 2, 5], [def(${IMM}), 2, 1], [ult(L2), 2, 5]]) { clr(); P.count = c; put(O, o, k); await advs('PB42-005'); r.push([O.spirits.length, P.count]); }
   clr(); put(O, def(L2), 2); await atk('PB42-005'); r.push(O.spirits.length); await atk(adv(at(P, 'PB42-005', 1))); r.push(O.spirits.length);
   for (const [c, w] of [[8, 'opponent'], [7, 'player']]) { clr(); P.count = c; step('ATTACK', w); const s = at(P, 'PB42-005', 1); s.exhausted = true; r.push(await use(s), s.exhausted); s.exhausted = true; r.push(await use(s)); }
   P.count = 6; r.push(...can('PB42-005', 'Kamen Rider Gavv')); clr(); P.count = 7; r.push(...can('PB42-005', 'Kamen Rider Gavv'));`,
  [[0, 0], [1, 5], [0, 3], [1, 1], [1, 5], 1, 0, true, false, false, false, true, false, 0, 0, 1, 1]);
T('PC01-CX01: from the Soul State, stacked under or on the Field: a counter by an Incarnate effect puts a core on an Incarnate Spirit once a turn; attacking (also under the Advent): 2 counters, then a Cost 4 or less Spirit/Ultimate is destroyed without its Brave cost',
  `for (const [w, f] of [['soul', 'Incarnate'], ['under', 'Incarnate'], ['field', 'Incarnate'], ['soul', 'Sample']]) { clr(); const t = put(P, fam('Incarnate')), src = put(P, fam(f)); if (w === 'soul') P.soulState.push(mkInst('PC01-CX01')); if (w === 'under') { const s = put(P, plain); s.under = [mkInst('PC01-CX01')]; s.caSrc = s.under[0]; } if (w === 'field') at(P, 'PC01-CX01', 1); const n = cores(P); for (let i = 0; i < 2; i++) { await runActions({ p: P, opp: O, src, ctx: {} }, { actions: [{ do: 'COUNTER', n: 1 }] }); await flushBursts(); } r.push(cores(P) - n); }
   for (const [c, u] of [[4, 0], [4, 1], [5, 0]]) { clr(); const o = put(O, u ? ult({ cost: c }) : def({ cost: c })); if (!u) o.brave = mkInst(def({ type: 'Brave', cost: 3, brave: { bp: 0, costGe: 0 } })); await atk('PC01-CX01'); r.push([P.count, O.spirits.includes(o)]); }`,
  [1, 1, 1, 0, [2, false], [2, false], [2, true]]);
T('CB31-010 / CB31-017 / CB26-039: Contract Advent onto the named Spirit only (Wizard and Blades are other riders)',
  `for (const [id, name] of [['CB31-010', 'Kamen Rider W CycloneJoker'], ['CB31-010', 'Kamen Rider Wizard Flame Style'], ['CB31-012', 'Kamen Rider Woz'], ['CB31-017', 'Kamen Rider Blade'], ['CB31-017', 'Kamen Rider Blades Lion Senki'], ['CB26-039', 'Antonio Lopez'], ['CB26-039', 'ROCK BISON']]) { clr(); P.count = 9; r.push(can(id, name)); }`,
  [[1, 0], [0, 0], [0, 0], [1, 0], [0, 0], [1, 1], [1, 1]]);
T('CB31-010: a counter, a Void core, an exhausted Spirit while the opposing Hand has 4 cards; from Count 1 no opposing Burst in this battle, also when its own counter reaches it (Q&A BS60-054, CB34-037)',
  `for (const [h, c] of [[4, 0], [3, 1]]) { clr(); P.count = c; O.hand = cards(h); const t = put(O, plain), n = 1; const s = await atk('CB31-010'); r.push([P.count, cores(P), !!t.exhausted, G.noBurst === 'opponent']); G.noBurst = null; }`,
  [[1, 2, true, true], [2, 2, false, true]]);
T('CB31-017: a Kamen card from the Hand to the Removed Zone draws a card; from Count 2 an attack gives -5000 BP and a Spirit at 0 goes to the deckbottom',
  `for (const f of ['Kamen', 'Sample']) { clr(); const h = mkInst(fam(f)); P.hand = [h]; await sum('CB31-017'); r.push([P.removed.includes(h), P.hand.length]); } clr(); P.hand = [mkInst(fam('Kamen'))]; await advs('CB31-017'); r.push(P.removed.length);
   for (const [c, bp] of [[2, 5000], [2, 6000], [1, 5000]]) { clr(); P.count = c; const t = put(O, def({ bp })); await atk('CB31-017'); r.push([O.spirits.length, O.deck.includes(t)]); }`,
  [[true, 1], [false, 1], 1, [0, true], [1, false], [1, false]]);
T('CB26-039: heavy exhausts a Spirit and brings ORIGAMI CYCLONE from the Hand once a turn; LV2 attacks an exhausted Spirit and takes a Life after winning',
  `clr(); P.reserve.n = 5; const t = put(O, plain), t2 = put(O, plain), h = mkInst(nm('ORIGAMI CYCLONE', { cost: 9 })), h2 = mkInst(nm('ORIGAMI CYCLONE')); P.hand = [h, h2]; const s = await advs('CB26-039'); await atk(s); r.push(+!!t.heavy + +!!t2.heavy, P.hand.length);
   for (const [lv, ex] of [[2, 1], [1, 1], [2, 0]]) { clr(); const o = put(O, plain); const s = at(P, 'CB26-039', lv); s.fxUsed = {}; o.exhausted = !!ex; step('ATTACK'); G.attacker = s; const e = CARDS['CB26-039'].effects.filter(x => x.actions[0].do === 'ATTACK_SPIRIT')[0]; r.push(!!e.lv.includes(lv) && FX_ACTIONS.ATTACK_SPIRIT.can({ p: P, opp: O, src: s, ctx: { attacker: s } }, e.actions[0])); const l = O.life; await fire('BATTLE_WIN', s, { attacker: s, attacking: true }); r.push(l - O.life); }
   clr(); const b = at(P, 'CB26-039', 2); step('ATTACK', 'opponent'); G.attacker = put(O, plain); G.blocker = b; await fire('BATTLE_WIN', b, { attacker: G.attacker }); r.push(O.life);`,
  [1, 1, true, 1, false, 0, false, 1, 5]);
T('BS70-063: Manifest from Contractor Hephaestus at Count 3; adds a Devotee & Artificial Soldier card; LV2 those Spirits get 3000 BP',
  `clr(); P.count = 3; P.reserve.n = 5; P.reserve.soul = true; put(P, gw('Contractor Hephaestus'), 1); const h = mkInst('BS70-063'); P.hand = [h]; step('ATTACK', 'opponent'); r.push(manifestTargets(P, h, 'flash').length); P.count = 2; r.push(manifestTargets(P, h, 'flash').length);
   for (const f of [['Devotee', 'Artificial Soldier'], ['Devotee']]) { clr(); P.deck.unshift(mkInst(fam(f))); const s = at(P, 'BS70-063', 1); await fire('MANIFEST', s); r.push(P.hand.length, P.trash.length); }
   for (const lv of [2, 1]) { clr(); const a = put(P, fam(['Devotee', 'Artificial Soldier'])), b = put(P, fam('Devotee')); at(P, 'BS70-063', lv); r.push(bpOf(a) - bpOf(b)); }`,
  [1, 0, 1, 2, 0, 3, 3000, 0]);
T('BS63-008: During Set, a summoned Scarlet Flame Spirit in an Attack Step lets a Blade Contract card Contract Advent without the Soul Core, once a turn; destroys 2000 BP, 1000 more for each of your Spirits',
  `for (const [f, st] of [['Scarlet Flame', 'ATTACK'], ['Scarlet Flame', 'MAIN'], ['Sample', 'ATTACK']]) { clr(); await mir('BS63-008'); const h = mkInst(fam('Blade Contract', { contractAdvent: { family: '*', counterGe: 0, turn: 'EITHER' } })); P.hand = [h]; put(P, plain); step(st, 'opponent'); const s = put(P, fam(f)); await fire('SUMMONED', s); r.push(P.spirits.includes(h)); }
   for (const [bp, n] of [[3000, 0], [4000, 0], [4000, 1]]) { clr(); for (let i = 0; i < n; i++) put(P, plain); put(O, def({ bp })); await sum('BS63-008'); r.push(O.spirits.length); }`,
  [true, false, false, 0, 1, 0]);
T('BS66-025: revealed by a green Spirit it goes to the Hand up to 5 cards; from the Hand for 2 cost with Lampo at Count 4 in either Attack Step, exhausting a Spirit/Ultimate, once a turn; a counter, then an exhausted one to the deckbottom',
  `for (const [c, h] of [['green', 5], ['green', 6], ['red', 0]]) { clr(); const m = mkInst('BS66-025'); P.hand = cards(h); P.deck.unshift(m); await runActions({ p: P, opp: O, src: put(P, def({ color: c })), ctx: {} }, { actions: [{ do: 'REVEAL_PICK', n: 2, match: { name: ['zzz'] }, rest: 'trash' }] }); await flushBursts(); r.push(P.hand.includes(m)); }
   for (const [w, c, l, st] of [['opponent', 4, 1, 'ATTACK'], ['player', 3, 1, 'ATTACK'], ['player', 4, 0, 'ATTACK'], ['player', 4, 1, 'MAIN']]) { clr(); if (l) soul('The Leaf Partner Lampo'); P.count = c; P.reserve.n = 9; put(O, ult()); step(st, w); const ok = await hand('BS66-025'); r.push([ok, P.trashCores.n, O.spirits.length, P.count, await hand('BS66-025')]); }
   clr(); const t = put(O, plain); await atk('BS66-025'); r.push(O.spirits.length);`,
  [true, false, false, [true, 2, 0, 5, false], [false, 0, 1, 3, false], [false, 0, 1, 4, false], [false, 0, 1, 4, false], 1]);
T('BSC47-006: Burst after a Spirit is lost to the opponent, or at once when an Ice Princess Spirit attacks at Count 2; reveals 2 and summons/deploys another Ice Princess card, once a turn',
  `clr(); P.reserve.n = 9; r.push(await burst('BSC47-006', 'ALLY_LOST', { lost: put(P, plain) }));
   for (const [f, c] of [['Ice Princess', 2], ['Ice Princess', 1], ['Sample', 2]]) { clr(); P.reserve.n = 9; P.count = c; const s = put(P, fam(f)); step('ATTACK'); G.attacker = s; r.push(await burst('BSC47-006', 'ALLY_ATTACK', { subject: s })); }
   for (const id of [fam('Ice Princess'), fam('Ice Princess', { type: 'Nexus', levels: [{ cores: 0 }] }), 'BSC47-006', plain]) { clr(); P.reserve.n = 9; const m = mkInst(id); P.deck.unshift(m); const s = await sum('BSC47-006'); r.push(fieldList(P).includes(m), P.trash.length); P.deck.unshift(mkInst(fam('Ice Princess'))); await atk(s); r.push(fieldList(P).length); }`,
  [true, true, false, false, true, 1, 2, true, 1, 2, false, 2, 1, false, 2, 1]);
T('CB28-RV021: revealed by a red Spirit it is set and the old Mirage returns; During Set an attacking opposing Spirit reveals 2 cards to the deckbottom, once a turn; Flash destroys up to 15000 BP of Spirits/Ultimates',
  `for (const c of ['red', 'blue']) { clr(); const old = await mir('BS71-027'), m = mkInst('CB28-RV021'); P.deck.unshift(m); await runActions({ p: P, opp: O, src: put(P, def({ color: c })), ctx: {} }, { actions: [{ do: 'REVEAL_PICK', n: 2, match: { name: ['zzz'] }, rest: 'trash' }] }); await flushBursts(); r.push(P.mirage === m, P.hand.includes(old)); }
   for (const id of [plain, ult()]) { clr(); await mir('CB28-RV021'); const [a, b, c] = P.deck; step('ATTACK', 'opponent'); const s = put(O, id); G.attacker = s; for (let i = 0; i < 2; i++) await fireFx(O, 'ATTACKS', s, { attacker: s }), await fireFx(P, 'OPP_ATTACKS', s, { attacker: s }); r.push(P.deck[0] === c, P.deck[0] === a, P.trash.length); }
   clr(); for (const x of [def({ bp: 9000 }), ult({ bp: 6000 }), def({ bp: 1000 })]) put(O, x); await cast('CB28-RV021', 'flash'); r.push(O.spirits.length); r.push(mok('CB28-RV021'));`,
  [true, true, false, false, true, false, 0, false, true, 0, 1, true]);
T('CB33-031: During Set a used Persona Magic fixes the symbols of one of your Spirits as two blue ones in your turn; adds another Persona/Justice Arcana card',
  `for (const [f, w] of [['Persona', 'player'], ['Sample', 'player'], ['Persona', 'opponent']]) { clr(); await mir('CB33-031'); step('MAIN', w); const s = put(P, def({ color: 'red', symbols: 1 })); await fire('MAGIC_USED', null, { magic: mkInst(def({ type: 'Magic', families: [f] })), subject: mkInst(def({ type: 'Magic', families: [f] })) }); r.push([attackSymbols(s), symbolsOn(P).blue || 0, symbolsOn(P).red || 0, hasSymbolColor(s, 'blue')]); }
   for (const id of [fam('Persona'), fam('Justice Arcana'), 'CB33-031']) { clr(); P.deck.unshift(mkInst(id)); await sum('CB33-031'); r.push(P.hand.length, P.trash.length); }`,
  [[2, 2, 0, true], [1, 0, 1, false], [1, 0, 1, false], 1, 2, 1, 2, 0, 3]);
T('BS63-X09: from the Hand with all reductions when the opponent reduces your Life and a named partner is there, then a Life; destroys a one-symbol Spirit/Ultimate and from Count 6 a two-symbol one, once a turn',
  `const full = CARDS['BS63-X09'].cost - Object.values(CARDS['BS63-X09'].reduction).reduce((a, b) => a + b, 0); for (const [n, by, p] of [['The Winged Partner, Terad', 1, 'Raon'], ['Sample X', 1], ['Oboro', 0]]) { clr(); soul(n); const h = mkInst('BS63-X09'); P.hand = [h, mkInst('BS63-X09')]; P.reserve.n = 20; await fire('OWN_LIFE_HIT', null, { byOpp: !!by }); r.push([P.spirits.length, P.life, P.trashCores.n === (P.spirits.length ? full : 0)]); }
   for (const c of [6, 5]) { clr(); P.count = c; for (const k of [1, 2, 3]) put(O, def({ symbols: k })); const s = await sum('BS63-X09'); r.push(O.spirits.length); await atk(s); r.push(O.spirits.length); }
   clr(); put(O, def({ symbols: 2 })); await sum('BS63-X09'); r.push(O.spirits.length);`,
  [[1, 6, true], [0, 5, true], [0, 5, true], 1, 1, 2, 2, 1]);
const CHG = `const chg = async (id, t, ctx = 'flash') => { const old = put(P, t, 2); old.exhausted = true; const m = await cast(id, ctx); return [P.spirits.includes(m), P.trash.includes(old), P.trash.includes(m), m.cores, !!m.exhausted]; };`;
T('Change (CB24-007, -009, -010, -016, CB30-005, CB34-RV008): replaces only a Cost 6 or less Spirit of the printed families, refreshed and with its cores; else the card is discarded; used at the printed Change cost',
  CHG + `for (const id of ['CB24-007', 'CB24-009', 'CB24-010', 'CB24-016', 'CB30-005', 'CB34-RV008']) for (const [f, c] of [[['Kamen', 'Roaring Azure'], 6], [['Kamen', 'Roaring Azure'], 7], [['Sample'], 3]]) { clr(); const v = await chg(id, fam(f, { cost: c }), id === 'CB24-007' ? 'main' : 'flash'); r.push(v.map(Number).join('')); }
   for (const id of ['CB24-007', 'CB24-009', 'CB24-010', 'CB24-016', 'CB30-005', 'CB34-RV008']) { clr(); r.push(effCostM(P, CARDS[id])); }`,
  [...Array(6).fill(['11020', '00100', '00100']).flat(), 4, 3, 5, 7, 5, 4]);
T('Change effects: CB24-007 returns a Kamen & Roaring Azure Spirit card once a turn; CB24-009 destroys a Brave; CB24-010 a one-symbol Spirit; CB24-016 three Spirits up to 12000 BP; CB30-005 a 20000 BP Spirit and a card; CB34-RV008 a Kamen partner from the top 2',
  `clr(); const k = ${KR}; P.trash = [mkInst(k), mkInst(k), mkInst(plain)]; await cast('CB24-007', 'main'); r.push(P.hand.length); await cast('CB24-007', 'main'); r.push(P.hand.length);
   clr(); const t = put(O, plain), t0 = put(O, plain); t.brave = mkInst(def({ type: 'Brave', brave: { bp: 0, costGe: 0 } })); await cast('CB24-009', 'flash'); r.push(!!t.brave, O.spirits.length, O.trash.length);
   for (const n of [1, 2]) { clr(); put(O, def({ symbols: n })); await cast('CB24-010', 'flash'); r.push(O.spirits.length); }
   clr(); for (const bp of [12000, 12000, 12000, 12000, 13000]) put(O, def({ bp, effects: [{ trigger: 'DESTROYED', actions: [{ do: 'DRAW', n: 1 }] }] })); await cast('CB24-016', 'flash'); r.push(O.spirits.length, O.hand.length);
   for (const bp of [20000, 19000]) { clr(); put(O, def({ bp })); await cast('CB30-005', 'flash'); r.push(O.spirits.length, P.hand.length); }
   for (const [name, f, c] of [['Kamen Rider Vulcan', 'Kamen', 7], ['Kamen Rider Vulcan', 'Kamen', 8], ['Vulcan X', 'Sample', 3], ['Kamen Rider Gaim Jinber', 'Kamen', 3]]) { clr(); P.reserve.n = 5; const m = mkInst(nm(name, { families: [f], cost: c })); P.deck.unshift(m); await cast('CB34-RV008', 'flash'); r.push(P.spirits.includes(m)); }`,
  [1, 1, false, 2, 1, 0, 1, 2, 0, 0, 1, 1, 0, true, false, false, false]);
T('the Spirit side of the Change cards: Ultra Clash at the printed level, CB24-010 LV2 one card per turn while attacking, CB24-016 back from the Trash when a Kamen & Roaring Azure Spirit is blocked, CB34-RV008 LV2 no opposing Burst',
  `for (const [id, lv] of [['CB24-007', 2], ['CB24-007', 1], ['CB24-009', 2], ['CB24-009', 1], ['CB30-005', 1]]) { clr(); const s = await atk(id, lv); r.push(s.ultraB === G.battleNo); }
   for (const [lv, a] of [[2, 1], [1, 1], [2, 0]]) { clr(); const s = at(P, 'CB24-010', lv); step('ATTACK'); G.attacker = a ? s : put(P, plain); r.push(await use(s), await use(s), P.hand.length); }
   for (const f of [['Kamen', 'Roaring Azure'], ['Kamen']]) { clr(); const m = mkInst('CB24-016'), m2 = mkInst('CB24-016'); P.trash = [m, m2]; const s = put(P, fam(f)); step('ATTACK'); G.attacker = s; G.blocker = put(O, plain); await fire('ALLY_BLOCKED', null, { attacker: s, blocker: G.blocker, subject: s }); r.push(P.hand.length); }
   for (const lv of [2, 1]) { clr(); G.noBurst = null; await atk('CB34-RV008', lv); r.push(G.noBurst === 'opponent'); G.noBurst = null; }`,
  [true, false, true, false, true, true, false, 1, false, false, 0, false, false, 0, 1, 0, true, false]);
T('CB30-006 / CB32-002: once a turn it stays exhausted by discarding a card when an opposing effect would make it leave; not without a card, not after a battle, CB30-006 only from Count 6 in an Attack Step',
  `for (const id of ['CB30-006', 'CB32-002']) for (const [c, h, fx, st, how] of [[6, 1, 1, 'ATTACK', 'd'], [6, 1, 1, 'ATTACK', 'b'], [6, 0, 1, 'ATTACK', 'd'], [6, 1, 0, 'ATTACK', 'd'], [5, 1, 1, 'ATTACK', 'd'], [6, 1, 1, 'MAIN', 'd']]) { clr(); P.count = c; P.hand = cards(h); step(st, 'opponent'); const s = at(P, id, 1); if (how === 'd') await lost(s, fx); else { G.fxBy = 'opponent'; bounceCard(P, s, 'deckBottom'); G.fxBy = null; await flushBursts(); } r.push([P.spirits.includes(s), !!s.exhausted && P.spirits.includes(s), P.hand.length].map(Number).join('')); }
   clr(); P.hand = cards(3); const s = at(P, 'CB32-002', 1); await lost(s, 1); await lost(s, 1); r.push(P.spirits.length, P.hand.length);`,
  ['110', '110', '000', '001', '001', '001', '110', '110', '000', '001', '110', '110', 0, 2]);
T('CB30-006 destroys a 20000 BP or less Spirit when it advents, and attacking only after its Advent; CB32-002 draws, with Belial on the Field a counter',
  `for (const [bp, w] of [[20000, 'adv'], [21000, 'adv'], [20000, 'atk'], [20000, 'both']]) { clr(); put(O, def({ bp })); if (w === 'adv') await advs('CB30-006'); else await atk(w === 'atk' ? 'CB30-006' : adv(at(P, 'CB30-006', 1))); r.push(O.spirits.length); }
   for (const w of ['f', 's', '']) { clr(); if (w === 'f') put(P, nm('Ultraman Belial')); if (w === 's') soul('Belial'); await atk('CB32-002'); r.push([P.hand.length, P.count]); }
   clr(); P.count = 4; r.push(can('CB30-006', 'Kamen Rider Agito')); clr(); P.count = 3; r.push(can('CB30-006', 'Kamen Rider Agito'));`,
  [0, 1, 1, 0, [1, 1], [1, 0], [1, 0], [1, 1], [0, 0]]);
T('CB30-X04: returns a Spirit/Ultimate, with DGP a protected one too; from Count 10 after the battle a Life and, with DGP, 9 cards from the deck refresh it, once a turn',
  `for (const [d, im] of [[1, 1], [0, 1], [0, 0]]) { clr(); if (d) put(P, nx({ name: 'DGP' }), 0); put(O, im ? ult({ effects: [{ trigger: 'STATIC', flag: 'UNAFFECTED', to: 'self' }] }) : ult()); await atk(adv(at(P, 'CB30-X04', 1))); r.push(O.spirits.length); }
   for (const [c, d, a, k] of [[10, 1, 1, 12], [10, 0, 1, 12], [9, 1, 1, 12], [10, 1, 0, 12], [10, 1, 1, 8]]) { clr(); P.count = c; P.deck = cards(k); if (d) put(P, nx({ name: 'DGP' }), 0); const s = at(P, 'CB30-X04', 1); if (a) adv(s); s.exhausted = true; await atk(s); await end(); r.push([O.life, !!s.exhausted, P.deck.length]); }`,
  [0, 1, 0, [4, false, 3], [4, true, 12], [5, true, 12], [5, true, 12], [4, true, 8]]);
T('CB34-053: set it is unaffected; Burst: destroys Cost 6 or less, 1 more for each of your Spirits, and summons itself; LV2 instead of attacking it returns to the Hand and a Cost 5 or less Kamen card comes free',
  `clr(); P.burst = mkInst('CB34-053'); r.push(burstSetSafe(P, true), burstSetSafe(P, false)); for (const [c, n] of [[6, 0], [7, 0], [7, 1]]) { clr(); P.reserve.n = 5; for (let i = 0; i < n; i++) put(P, plain); const a = put(O, def({ cost: c })); step('ATTACK', 'opponent'); G.attacker = a; r.push(await burst('CB34-053', 'OPP_ATTACK', { attacker: a }), O.spirits.length); }
   for (const [lv, c, ex] of [[2, 5, 0], [2, 6, 0], [1, 5, 0], [2, 5, 1]]) { clr(); const h = mkInst(fam('Kamen', { cost: c })); P.hand = [h]; const s = at(P, 'CB34-053', lv); s.exhausted = !!ex; step('ATTACK'); await use(s, 'ATTACK'); r.push([P.spirits.includes(h), P.hand.includes(s)]); }`,
  [true, true, true, 0, true, 1, true, 0, [true, true], [false, false], [false, false], [false, false]]);
T('CB26-068: BLUE ROSE / GOLDEN RYAN adventing: draw a card, then discard one; LV2 with Karina or Ryan one opposing Spirit can\'t attack/block this turn, once a turn',
  `for (const name of ['BLUE ROSE', 'GOLDEN RYAN X', 'Sample Y']) { clr(); put(P, 'CB26-068', 0); const s = adv(put(P, nm(name))); await fire('ADVENT', s, { adv: true, subject: s }); r.push([P.hand.length, P.trash.length]); }
   for (const [lv, n, st] of [[2, 'Karina Lyle', 'ATTACK'], [1, 'Karina Lyle', 'ATTACK'], [2, 'Sample Z', 'ATTACK'], [2, 'Ryan Goldsmith', 'MAIN']]) { clr(); soul(n); const t = put(O, plain), x = at(P, 'CB26-068', lv); step(st, 'opponent'); r.push(await use(x), !!t.noAB || t.noABTurn === G.turnNo, await use(x)); }`,
  [[0, 1], [0, 1], [0, 0], true, true, false, false, false, false, false, false, false, false, false, false]);
T('BSC42-061: Accel -3000 BP destroys at 0; when summoned 2 cards from the deckbottom, then a Cost 6 or less Golden Cloud/Divine Spirit Spirit from the Hand or the Removed Zone',
  `for (const bp of [3000, 4000]) { clr(); put(O, def({ bp })); await runActions({ p: P, opp: O, src: mkInst('BSC42-061'), ctx: {} }, CARDS['BSC42-061'].effects[0]); await flushBursts(); r.push(O.spirits.length); }
   for (const [z, f, c] of [['hand', 'Golden Cloud', 6], ['removed', 'Divine Spirit', 6], ['removed', 'Golden Cloud', 7], ['hand', 'Sample', 3], ['trash', 'Golden Cloud', 3]]) { clr(); P.reserve.n = 5; const h = mkInst(fam(f, { cost: c })); P[z].push(h); await sum('BSC42-061'); r.push([P.spirits.includes(h), P[z].includes(h), P.deck.length]); }`,
  [0, 1, [true, false, 10], [true, false, 10], [false, true, 10], [false, true, 10], [false, true, 10]]);
T('BS73-041: for every 2 counters a Spirit/Ultimate to the deckbottom and a Void core for each; LV2 winning a battle takes 2 Life, attacking or blocking',
  `for (const [c, n] of [[5, 3], [1, 2], [6, 1]]) { clr(); P.count = c; for (let i = 0; i < n; i++) put(O, i ? plain : ult()); const s = at(P, 'BS73-041', 1), k = cores(P); await fire('SUMMONED', s); r.push([O.spirits.length, cores(P) - k]); }
   for (const lv of [2, 1]) { clr(); const s = at(P, 'BS73-041', lv); step('ATTACK', 'opponent'); G.attacker = put(O, plain); G.blocker = s; await fire('BATTLE_WIN', s, { attacker: G.attacker }); r.push(O.life); }`,
  [[1, 2], [2, 0], [0, 1], 3, 5]);
T('26RBS03-023 (and BS75-021): a cost printed "once per turn, same name" is used up by the summon',
  `clr(); P.reserve.n = 40; P.ownDestroyedT = 0; const k = CARDS['26RBS03-023'], a = k.costAlt; k.costAlt = Object.assign({}, a, { if: { counterGe: 0 } }); try { const h = mkInst('26RBS03-023'); P.hand = [h]; r.push(effCost(P, k)); summon(P, h); r.push(effCost(P, k) > 6); } finally { k.costAlt = a; }`,
  [6, true]);
