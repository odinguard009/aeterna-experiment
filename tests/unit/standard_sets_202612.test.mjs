// Standard sets 26RSD11, 26RSD12 and 26RCB02: one positive and one negative case for every mechanic they added (02zb-generic-2.js), and the official Q&A of these cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
const own = async (kind, spec) => { const f = E.__eval('globalThis.__decide || null'); return f ? f(kind, spec) : null; };      // a test may answer some questions itself
E.bindHost({ decide: async (kind, spec) => await own(kind, spec) ?? (spec && spec.buttons && spec.buttons.length ? spec.buttons[0].value : (spec && spec.cands ? spec.cands[0] : true)) });
const run = async body => JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = true; O.cpu = true; G.active = 'player'; G.step = 5; G.turnNo = 5;
  for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.burst = null; q.trash = []; q.hand = []; q.removed = []; q.reserve.n = 0; q.reserve.soul = false; }
  const put = (p, id, cores, x) => { const s = mkInst(id); s.cores = cores == null ? 1 : cores; Object.assign(s, x || {}); p[CARDS[id].type === 'Nexus' ? 'nexus' : 'spirits'].push(s); return s; };
  const plain = (cost, bp, n) => Object.keys(CARDS).filter(k => { const c = CARDS[k]; return c.type === 'Spirit' && !(c.effects || []).length && !c.legacy && !c.families.includes('Idol') && c.symbols === 1 && c.cost === cost && (bp == null || (c.levels[0] && c.levels[0].cores === 1 && c.levels[0].bp === bp)); })[n || 0];
  const any = (cost, n) => plain(cost, null, n);
  const deck = (p, ids) => { p.deck = ids.map(i => mkInst(i)); };
  const sum = async (p, id, cores, x) => { const s = put(p, id, cores, x); await fireFx(p, 'SUMMONED', s, {}); await flushBursts(); return s; };
  const magic = async (p, id, t) => { const m = CARDS[id].magic, k = m.by ? m.by[t] : m; await runActions({ p, opp: p === P ? O : P, src: mkInst(id), ctx: {} }, { actions: k.actions }, 'MAGIC'); await flushBursts(); };
  const act = async (p, f, i) => { const e = fxEntries(f).filter(x => x.e.trigger === 'ACTIVATE')[i || 0]; const o = p === P ? O : P; if (!invokeWhenOK(p, f, e.e.when) || !fxIf(p, o, e.e.if, { selfInst: f }) || !invokeCostOK(p, f, e.e.cost)) return false; if (e.e.cost && !(await payInvokeCost(p, f, e.e.cost))) return false; await runActions({ p, opp: o, src: f, ctx: {} }, e.e, 'ACTIVATE'); await flushBursts(); return true; };
  const MB = { mustB: (G.battleNo || 0) + 1 };      // this Spirit has to block the next attack
  const Q = '26RCB02-', D1 = '26RSD11-', D2 = '26RSD12-';
  ${body} })()`));
const ck = async (body, want, msg) => { E.testSetup(); assert.deepEqual(await run(body + ''), want, msg); };
const J = x => `return JSON.stringify(${x});`;

test('SS01 every card of the three sets is in the game, parsed without an error and complete', () => {
  const L = JSON.parse(readFileSync(new URL('../../data/cards/saga-50.json', import.meta.url), 'utf8')), cs = (Array.isArray(L) ? L : L.cards).filter(c => /^26R(SD11|SD12|CB02)-/.test(c.id));
  assert.equal(cs.length, 113);
  const bad = JSON.parse(E.__eval(`JSON.stringify(${JSON.stringify(cs.map(c => c.id))}.filter(i => !CARDS[i] || !CARDS[i].implemented))`));
  assert.deepEqual(bad, []);
});
test('SS02 TARGET_OPP by the opponent: the opponent gives up its weakest Spirit, a Spirit with the Soul Core is not a target', async () => {
  await ck(`const a = put(O, any(5), 3), b = put(O, any(3), 3), k = put(O, any(2), 3, { soul: true }); await sum(P, Q + '009', 1); ${J('[a.cores, b.cores, k.cores]')}`, [3, 2, 3]);
  await ck(`const k = put(O, any(2), 3, { soul: true }); await sum(P, Q + '009', 1); ${J('k.cores')}`, 3);
});
test('SS03 Encore: a core of an exhausted Spirit of that name pays, and a When Summoned effect activates again', async () => {
  await ck(`put(O, any(3), 4); const s = put(P, Q + '009', 4, { exhausted: true }); const ok = await act(P, s); ${J('[ok, s.cores, P.trashCores.n, O.spirits[0].cores]')}`, [true, 3, 1, 3]);
  await ck(`put(O, any(3), 4); const s = put(P, Q + '009', 4); const ok = await act(P, s); ${J('[ok, s.cores, O.spirits[0].cores]')}`, [false, 4, 4], 'not exhausted');
});
test('SS04 the Soul Core goes when it is the only core left, and "besides (Soul Core)" never takes it', async () => {
  await ck(`put(P, Q + '005', 1); const t = put(O, any(3), 0, { soul: true, exhausted: true }); await sum(P, Q + '008', 1); ${J('[O.spirits.length, O.reserve.soul]')}`, [0, true]);
  await ck(`put(P, Q + '005', 1); const t = put(O, any(3), 0, { soul: true }); const s = put(P, Q + '003', 4); G.attacker = s; await fireFx(P, 'ATTACKS', s, { attacker: s }); ${J('[O.spirits.length, O.reserve.soul]')}`, [1, false]);
});
test('SS05 26RSD12-011: an opposing LV1 Spirit cannot block this turn', async () => {
  await ck(`const a = put(O, any(3), 1); await sum(P, D2 + '011', 1); ${J('canBlockState(O, a)')}`, false);
  await ck(`const a = put(O, any(5), 9); await sum(P, D2 + '011', 1); ${J('[lvNo(a) > 1, canBlockState(O, a)]')}`, [true, true]);
});
test('SS06 26RSD12-002: +3000 BP when refreshed, refresh when exhausted', async () => {
  await ck(`const s = await sum(P, D2 + '002', 1); ${J('bpOf(s)')}`, 8000);
  await ck(`const a = put(P, D2 + '001', 1, { exhausted: true }); const s = await sum(P, D2 + '002', 1); ${J('[a.exhausted, bpOf(a), bpOf(s)]')}`, [false, 3000, 5000]);
});
test('SS07 26RCB02-012: one Spirit of each name gets +3000 BP', async () => {
  await ck(`const a = put(P, Q + '014', 1), b = put(P, Q + '014', 1), x = put(P, Q + '001', 1); const s = await sum(P, Q + '012', 1); ${J('[bpOf(s), bpOf(a) + bpOf(b), bpOf(x)]')}`, [6000, 9000, 4000]);
});
test('SS08 26RCB02-013: the given effect sends two cores when that Spirit is blocked', async () => {
  await ck(`const s = await sum(P, Q + '013', 1); const e = put(O, any(5), 5, { exhausted: true }), b = put(O, any(2), 1, MB); await doBattle('player', s); ${J('e.cores')}`, 3);
  await ck(`const s = await sum(P, Q + '013', 1); const e = put(O, any(5), 5, { exhausted: true }); await doBattle('player', s); ${J('e.cores')}`, 5, 'not blocked');
});
test('SS09 26RCB02-063: the given When Destroyed effect works although the card prints none', async () => {
  await ck(`const s = put(P, Q + '001', 1), t = put(O, any(5), 4); await magic(P, Q + '063', 'MAIN'); removeSpirit(P, s, 'destroyed', true); await flushBursts(); ${J('t.cores')}`, 3);
  await ck(`const s = put(P, Q + '001', 1), t = put(O, any(5), 4); removeSpirit(P, s, 'destroyed', true); await flushBursts(); ${J('t.cores')}`, 4);
});
test('SS10 26RCB02-069: three targets are refreshed and may attack; two or fewer cannot attack, also one that was refreshed before (Q31984)', async () => {
  const three = `const a = put(P, D2 + '002', 1, { exhausted: true }), b = put(P, D2 + '004', 1, { exhausted: true }), k = put(P, D2 + '006', 1);`;
  await ck(`${three} await magic(P, Q + '069'); ${J('[a, b, k].map(s => [!!s.exhausted, s.noAtkTurn === G.turnNo])')}`, [[false, false], [false, false], [false, false]]);
  await ck(`${three} P.spirits = [a, k]; await magic(P, Q + '069'); ${J('[a, k].map(s => [!!s.exhausted, s.noAtkTurn === G.turnNo])')}`, [[false, true], [false, true]]);
  await ck(`const a = put(P, D2 + '001', 1, { exhausted: true }); await magic(P, Q + '069'); ${J('!!a.exhausted')}`, true, 'School Style is no target');
});
test('SS11 26RCB02-067: a refreshed attacker returns to the Hand, an exhausted one cannot reduce the Life; a later refresh changes nothing (Q31983)', async () => {
  await ck(`put(P, Q + '037', 1); const t = put(O, any(5), 3); G.active = 'opponent'; G.attacker = t; await magic(P, Q + '067'); ${J('[O.spirits.length, O.hand.length]')}`, [0, 1]);
  await ck(`put(P, Q + '037', 1); const t = put(O, any(5), 3, { exhausted: true }); G.active = 'opponent'; G.attacker = t; await magic(P, Q + '067'); refreshOne(t); ${J('[O.spirits.length, t.lifeShield.key, t.lifeShield.b === G.battleNo]')}`, [1, 'player', true]);
  await ck(`const t = put(O, any(5), 3); G.active = 'opponent'; G.attacker = t; await magic(P, Q + '067'); ${J('O.spirits.length')}`, 1, 'no White Idol');
});
test('SS12 LIFE shield for one battle: the attack of that battle takes no Life, the next one does', async () => {
  await ck(`const t = put(O, any(3), 3); G.active = 'opponent'; const l = P.life; t.lifeShield = { turn: G.turnNo, key: 'player', b: (G.battleNo || 0) + 1 }; await doBattle('opponent', t); const m = P.life; t.exhausted = false; await doBattle('opponent', t); ${J('[l - m, m - P.life > 0]')}`, [0, true]);
});
test('SS13 26RCB02-062: the Soul Core option needs "Toudou Yurika"', async () => {
  await ck(`const t = put(O, any(5), 2, { soul: true }); G.attacker = t; const A = CARDS[Q + '062'].magic.actions[0].options[1][0]; const no = FX_ACTIONS.TARGET_OPP.can({ p: P, opp: O, src: mkInst(Q + '062'), ctx: {} }, A); put(P, Q + '001', 1); const c = { p: P, opp: O, src: mkInst(Q + '062'), ctx: {} }; const yes = FX_ACTIONS.TARGET_OPP.can(c, A); await FX_ACTIONS.TARGET_OPP.run(c, A); ${J('[no, yes, t.soul, O.reserve.soul, t.cores]')}`, [false, true, false, true, 2]);
});
test('SS14 26RSD11-006: only after your effect discarded from the opposing Deck this turn, and the cost may be the Spirit or a Blue Nexus', async () => {
  for (const [mill, ex] of [[true, false], [false, true]]) await ck(`deck(O, [any(3), any(3), any(3)]); const s = put(P, D1 + '006', 3); const n = put(P, D1 + '009', 0); ${mill ? 'await act(P, s);' : ''} const paid = [s.exhausted, n.exhausted].filter(Boolean).length; s.exhausted = true; G.step = 6; await fireFx(P, 'END_STEP', null, {}); ${J('[paid, s.exhausted]')}`, [mill ? 1 : 0, ex]);
});
test('SS15 Rumble: the bonus and +1 card count; a blocker whose cost eats the whole number discards 0, not 1 (Q31968)', async () => {
  const B = c => `deck(O, Array(20).fill(any(3))); put(P, D1 + '009', 5); const s = put(P, D1 + '004', 1), b = put(O, any(${c}), 1, MB); s.bpMod = 20000; const n = O.deck.length; await doBattle('player', s); return JSON.stringify(n - O.deck.length);`;
  await ck(B(2), 3, '4 - 2 + 1'); await ck(B(4), 0);
});
test('SS16 26RSD11-010 LV2: a Rumble Spirit that reduced the Life gets +2 cards for this battle, a Spirit without Rumble does not', async () => {
  await ck(`deck(O, Array(20).fill(any(3))); put(P, D1 + '010', 2); const s = put(P, D1 + '004', 1); const n = O.deck.length; await doBattle('player', s); ${J('n - O.deck.length')}`, 6);
  await ck(`deck(O, Array(20).fill(any(3))); put(P, D1 + '010', 2); const s = put(P, any(4), 1); const n = O.deck.length; await doBattle('player', s); ${J('n - O.deck.length')}`, 0);
});
test('SS17 26RSD11-010: a blocking Spirit cannot be destroyed for the cost', async () => {
  await ck(`G.active = 'opponent'; const n = put(P, D1 + '010', 0), s = put(P, D1 + '002', 1), t = put(O, any(3), 1); G.attacker = t; const ok = await act(P, n); ${J('[ok, P.spirits.length, O.spirits.length]')}`, [true, 0, 0]);
  await ck(`G.active = 'opponent'; const n = put(P, D1 + '010', 0), s = put(P, D1 + '002', 1), t = put(O, any(3), 1); G.attacker = t; G.blocker = s; const ok = await act(P, n); ${J('[ok, P.spirits.length, O.spirits.length]')}`, [false, 1, 1]);
});
test('SS18 26RSD11-X01 and X02 read the discard of this turn', async () => {
  await ck(`const s = put(P, D1 + 'X01', 1); const a = bpOf(s); turnNote(P, 'milled', s); const b = bpOf(s); G.turnNo++; ${J('[a, b, bpOf(s)]')}`, [6000, 7000, 6000]);
  await ck(`put(O, any(6), 3); await sum(P, D1 + 'X02', 1); const a = O.spirits.length; turnNote(P, 'milled', null); await sum(P, D1 + 'X02', 1); ${J('[a, O.spirits.length]')}`, [1, 0]);
});
test('SS19 26RSD11-012: the second Spirit is destroyed only when a Blue Nexus was exhausted', async () => {
  await ck(`put(O, any(3), 1); put(O, any(5), 3); const n = put(P, D1 + '009', 0); await magic(P, D1 + '012'); ${J('[O.spirits.length, n.exhausted]')}`, [0, true]);
  await ck(`put(O, any(3), 1); put(O, any(5), 3); await magic(P, D1 + '012'); ${J('O.spirits.length')}`, 1);
});
test('SS20 26RSD12-007: an extra Yellow symbol for a STAR ANIS Spirit only while exhausted in your Main Step', async () => {
  const c = (x, step) => `G.step = ${step}; put(P, D2 + '007', 3, { exhausted: ${x} }); ${J("summonSymbols ? effCost(P, CARDS[D2 + '004']) : 0")}`;
  E.testSetup(); const no = await run(c(false, 4)); E.testSetup(); const yes = await run(c(true, 4)); assert.equal(no - yes, 1);
  E.testSetup(); assert.equal(await run(c(true, 5)), no, 'not in the Attack Step');
});
test('SS21 26RSD12-012: the Nexus returns a card only if an "Idol" Spirit was destroyed this turn', async () => {
  for (const [die, want] of [[true, [true, 1, 0]], [false, [false, 0, 1]]]) await ck(`G.step = 4; const n = put(P, D2 + '012', 5), s = put(P, D2 + '001', 1); ${die ? "removeSpirit(P, s, 'destroyed', true);" : ''} const ok = await act(P, n, 1); ${J('[ok, P.hand.length, P.nexus.length]')}`, want);
});
test('SS22 26RSD12-014 returns from the Trash with two "Idol" Spirits only', async () => {
  for (const [k, want] of [[2, 1], [1, 0]]) await ck(`for (let i = 0; i < ${k}; i++) put(P, D2 + '001', 1); P.trash.push(mkInst(D2 + '014')); await fireFx(P, 'START_ATTACK', null, {}); ${J('P.hand.length')}`, want);
});
test('SS23 26RSD12-015: one target more for every Yellow "Idol" Spirit', async () => {
  await ck(`put(P, D2 + '001', 1); put(P, Q + '001', 1); for (let i = 0; i < 4; i++) put(O, any(3), 1); await magic(P, D2 + '015'); ${J('O.spirits.filter(s => s.bpMod).length + (4 - O.spirits.length)')}`, 2);
});
test('SS24 26RSD12-005 looks at the card and LV2 weakens a Spirit only after an "Idol" card', async () => {
  for (const [id, lv, hit] of [["D2 + '001'", 3, true], ['any(3)', 3, false], ["D2 + '001'", 1, false]]) await ck(`deck(P, [${id}, any(2)]); const t = put(O, any(5), 9); await sum(P, D2 + '005', ${lv}); ${J('[(t.bpMod || 0) < 0 || !O.spirits.length, P.deck.length, P.hand.length]')}`, [hit, 2, 0]);
});
test('SS25 26RCB02-003 and 006: depletion by an "Idol" effect counts, by another effect not', async () => {
  for (const [src, want] of [["Q + '001'", [false, 1]], ['any(3)', [true, 0]]]) await ck(`deck(P, [any(2), any(2)]); const y = put(P, Q + '003', 1, { exhausted: true }), k = put(P, Q + '006', 4), t = put(O, any(3), 1), x = put(P, ${src}, 1); const c = { p: P, opp: O, src: x, ctx: {} };
    await runActions(c, { actions: [{ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 1 }] }, 'SUMMONED'); await flushBursts(); const mill = P.trash.length; G.step = 6; await fireFx(P, 'END_STEP', null, {}); ${J('[y.exhausted, mill]')}`, want);
});
test('SS26 26RCB02-010 pays the Legacy of an "Idol" card, not of another card', async () => {
  await ck(`P.trash.push(mkInst(Q + '010')); const a = legacyPlan(P, CARDS[Q + 'X01']), b = legacyPlan(P, Object.assign({}, CARDS[Q + 'X01'], { families: ['Imp'] })); ${J('[a ? a.n : 0, b ? b.n : 0]')}`, [1, 0]);
});
test('SS27 26RCB02-011: summoned from the Trash for its cost while a Purple "Idol" Spirit is exhausted', async () => {
  for (const [ex, want] of [[true, 2], [false, 1]]) await ck(`G.step = 6; P.reserve.n = 12; put(P, Q + '001', 1, { exhausted: ${ex} }); P.trash.push(mkInst(Q + '011')); await fireFx(P, 'END_STEP', null, {}); ${J('[P.spirits.length, P.reserve.n < 12]')}`, [want, ex]);
});
test('SS28 26RCB02-031: the exhaust needs 10000 BP or more after the bonus', async () => {
  for (const [m, want] of [[5000, true], [0, false]]) await ck(`const t = put(O, any(3), 1); const s = put(P, Q + '031', 1); s.bpMod = ${m}; await fireFx(P, 'SUMMONED', s, {}); ${J('!!t.exhausted')}`, want);
});
test('SS29 26RCB02-039: the Hand goes down to the size of the opposing Hand, only when a card was added', async () => {
  await ck(`deck(P, [Q + '034', Q + '041', any(3), any(3)]); P.hand = [mkInst(any(2)), mkInst(any(2))]; O.hand = [mkInst(any(2))]; await sum(P, Q + '039', 1); ${J('[P.hand.length, P.deck.length]')}`, [1, 5]);
  await ck(`deck(P, [any(3), any(3), any(3)]); P.hand = [mkInst(any(2)), mkInst(any(2))]; O.hand = [mkInst(any(2))]; await sum(P, Q + '039', 1); ${J('[P.hand.length, P.deck.length]')}`, [2, 3]);
});
test('SS30 26RCB02-039 LV2: a White "Idol" When Summoned effect refreshes a Spirit, a Spirit without one does not', async () => {
  for (const [id, want] of [["Q + '045'", false], ["Q + '037'", true]]) await ck(`G.step = 4; const n = put(P, Q + '039', 9), e = put(P, any(3), 1, { exhausted: true }); await sum(P, ${id}, 1); ${J('e.exhausted')}`, want);
});
test('SS31 26RCB02-036 LV2: banish and draw only after an "Idol" effect returned a card', async () => {
  for (const [a, want] of [[true, [1, 1]], [false, [0, 1]]]) await ck(`G.step = 6; deck(P, [any(2), any(2)]); const s = put(P, Q + '036', 9), t = put(O, any(3), 1); P.hand = [mkInst(Q + '037')]; if (${a}) await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [{ do: 'BOUNCE_OPP', to: 'hand', kind: 'spirit' }] }, 'SUMMONED'); await fireFx(P, 'END_STEP', null, {}); ${J('[P.banished.length, P.hand.length]')}`, want);
});
test('SS32 26RCB02-056 LV2: an "Idol" card with EX Symbol is discarded, another card goes back', async () => {
  for (const [id, want] of [["Q + '002'", 1], ['any(3)', 0]]) await ck(`G.active = 'opponent'; deck(P, [Object.keys(CARDS).find(k => ${want} ? CARDS[k].exSymbols > 0 && CARDS[k].families.includes('Idol') : k === ${id}), any(2)]); put(P, Q + '056', 9); const t = put(O, any(3), 1); await doBattle('opponent', t); ${J('[P.trash.length, P.deck.length]')}`, [want, 2 - want]);
});
test('SS33 26RCB02-057: +2000 BP only for a Spirit summoned from the Deck this turn', async () => {
  await ck(`put(P, Q + '057', 0); const a = put(P, Q + '001', 1, { viaDeck: true, summonedTurn: G.turnNo }), b = put(P, Q + '001', 1); ${J('[bpOf(a), bpOf(b)]')}`, [6000, 4000]);
});
test('SS34 26RCB02-061 LV2: an opposing Spirit that refreshes in its Attack Step gives +4000 BP; an already refreshed one does not', async () => {
  for (const [ex, want] of [[true, 4000], [false, 0]]) await ck(`G.active = 'opponent'; put(P, Q + '061', 9); const s = put(P, D2 + '001', 1), t = put(O, any(3), 1, { exhausted: ${ex} }); refreshOne(t); await flushBursts(); ${J('s.bpMod || 0')}`, want);
});
test('SS35 26RCB02-X03: once, or three times when an "Idol" card was banished by its Legacy', async () => {
  for (const [L, want] of [['[]', 1], ["[Q + '002']", 3]]) await ck(`for (let i = 0; i < 3; i++) put(O, any(3), 4); const s = put(P, Q + 'X03', 1); s.legacyCards = ${L}; s.legacyN = s.legacyCards.length; await fireFx(P, 'SUMMONED', s, {}); ${J('O.spirits.filter(t => t.cores === 1).length')}`, want);
});
test('SS36 26RCB02-X03 LV2: a block costs a core from any Spirit, but not the only core of the blocker (Q31985)', async () => {
  const T = b => `put(P, Q + 'X03', 9, { exhausted: true }); const s = put(P, Q + '001', 1); s.bpMod = 9000; const b = put(O, any(3), ${b}); return JSON.stringify([blockTaxOK(O, s, b), b.cores >= 0 && await payBlockTax(O, s, b), O.reserve.n, b.cores]);`;
  await ck(T(2), [true, true, 1, 1]); await ck(T(1), [false, false, 0, 1]);
  await ck(`put(P, Q + 'X03', 9); const s = put(P, D2 + '001', 1), b = put(O, any(3), 1); ${J('blockTaxOK(O, s, b)')}`, true, 'only Purple "Idol" Spirits');
});
test('SS37 26RCB02-X04 and X11: one target for every three Spirits', async () => {
  for (const [k, want] of [[2, 1], [1, 0]]) await ck(`const s = put(P, Q + 'X04', 9); for (let i = 0; i < ${k}; i++) put(P, Q + '020', 1); const a = put(O, any(3), 1), z = put(O, any(3), 1, { soul: true }); await fireFx(P, 'ATTACKS', s, { attacker: s }); ${J('[+!!a.exhausted, +!!z.exhausted]')}`, [want, 0]);
  for (const [k, want] of [[2, 1], [1, 0]]) await ck(`G.battleNo = 3; const s = put(P, Q + 'X11', 9); for (let i = 0; i < ${k}; i++) put(P, D2 + '001', 1); const a = put(O, any(3), 1), z = put(O, any(3), 1); G.attacker = s; await fireFx(P, 'ATTACKS', s, { attacker: s }); ${J('[a, z].filter(t => !canBlockState(O, t)).length')}`, want);
});
test('SS38 26RCB02-X07: every exhausted White Spirit adds 2000 to the BP limit; three Spirits refresh with both partners', async () => {
  for (const [ex, want] of [[true, 0], [false, 1]]) await ck(`const s = put(P, Q + 'X07', 9), w = put(P, Q + '037', 1, { exhausted: ${ex} }); const t = put(O, plain(4, 5000) || any(3), 1); t.bpMod = 6000 - bpOf(t); await fireFx(P, 'ATTACKS', s, { attacker: s }); ${J('O.spirits.length')}`, want);
  for (const [ids, want] of [["['038', '041']", 0], ["['037', '040']", 2]]) await ck(`G.step = 6; const s = put(P, Q + 'X07', 1, { exhausted: true }); for (const i of ${ids}) put(P, Q + i, 1, { exhausted: true }); await fireFx(P, 'END_STEP', null, {}); ${J('P.spirits.filter(x => x.exhausted).length')}`, want);
});
test('SS39 26RCB02-X08: the revealed "Idol" card returns a Spirit or a Nexus; LV2 with "Oozora Akari" cannot be blocked by 10000 BP or more', async () => {
  const T = (id, r) => `deck(P, [${id}, any(2)]); const s = put(P, Q + 'X08', 9), t = put(O, any(3), 1), big = put(O, any(5), 1); big.bpMod = 12000; G.battleNo = 4; G.attacker = s; await fireFx(P, 'ATTACKS', s, { attacker: s }); return JSON.stringify([O.spirits.length, blockedByMark(s, big), P.deck.length, P.deck[1].id === ${id}]);`;
  await ck(T("Q + '034'"), [1, true, 2, true]); await ck(T("Q + '001'"), [1, false, 2, true]); await ck(T('any(3)'), [2, false, 2, true]);
});
test('SS40 26RCB02-X10: a partner refreshes when a Spirit with 6000 BP or less is destroyed in its attack, once per turn', async () => {
  for (const [bp, want] of [[2000, false], [7000, true]]) await ck(`put(P, Q + 'X10', 1); const s = put(P, D2 + '004', 1); await fireFx(P, 'START_ATTACK', null, {}); s.bpMod = 9000; const b = put(O, any(3), 1, MB); b.bpMod = ${bp} - bpOf(b); await doBattle('player', s); ${J('[O.spirits.length, s.exhausted]')}`, [0, want]);
});
test('SS41 26RSD12-X01: BP for every named Spirit, itself included, only as the attacker', async () => {
  await ck(`const s = put(P, D2 + 'X01', 1); put(P, D2 + '003', 1); put(P, Q + '001', 1); const a = bpOf(s); G.attacker = s; ${J('[a, bpOf(s)]')}`, [6000, 10000]);
});
test('SS42 26RCB02-049: "Hikami Sumire" comes from the Hand after the blocker returned to the Deck', async () => {
  await ck(`G.active = 'opponent'; P.reserve.n = 9; const s = put(P, Q + '049', 9), t = put(O, any(3), 1); P.hand = [mkInst(Q + '037')]; G.attacker = t; const no = await act(P, s); G.blocker = s; const ok = await act(P, s); ${J('[no, ok, P.spirits.map(x => x.id), P.deck[P.deck.length - 1].id]')}`, [false, true, ['26RCB02-037'], '26RCB02-049']);
});
test('SS43 26RCB02-018: Cost 2 with a Green "Idol" Spirit (whose symbol still reduces it by one)', async () => {
  await ck(`const a = effCost(P, CARDS[Q + '018']); put(P, Q + '020', 1); const b = effCost(P, CARDS[Q + '018']); ${J('[a, b]')}`, [4, 1]);
  await ck(`put(P, Q + '037', 1); ${J("effCost(P, CARDS[Q + '018'])")}`, 4, 'no Green "Idol" Spirit');
});
test('SS44 older cards with "(The opponent chooses which cores to send)" reach a Spirit whose only core is the Soul Core; "until one core remains" leaves it there', async () => {
  await ck(`const t = put(O, any(3), 0, { soul: true }); await sum(P, '26RBS01-029', 1); ${J('[O.spirits.length, O.reserve.soul]')}`, [0, true]);
  await ck(`const t = put(O, any(3), 0, { soul: true }), u = put(O, any(4), 0, { soul: true }); t.cores = 2; await sum(P, '26RSD02-X01', 1); ${J('[O.spirits.length, t.cores, t.soul, u.soul]')}`, [2, 0, true, true]);
  await ck(`const t = put(O, any(3), 0, { soul: true }); await sum(P, '26RSD02-010', 0); ${J('[O.spirits.length, t.soul]')}`, [1, true], 'besides (Soul Core)');
});
test('SS45 26RCB02-042 does not return a Nexus that is during True Release', async () => {
  for (const [cores, want] of [[0, 0], [9, 1]]) await ck(`put(P, Q + '037', 1); const tr = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].trueRelease && CARDS[k].cost <= 4); put(O, tr, ${cores}); await sum(P, Q + '042', 1); ${J('O.nexus.length')}`, want);
  await ck(`put(O, D1 + '009', 0); await sum(P, Q + '042', 1); ${J('O.nexus.length')}`, 1, 'no other White "Idol" card');
});
test('SS46 26RCB02-019 and 26RDB01-039: "you can summon it" without "without paying the cost" is paid (official Q31556)', async () => {
  for (const [n, want] of [[0, [1, 1, 0]], [9, [2, 0, 3]]]) await ck(`P.reserve.n = ${n}; deck(P, [Q + '021']); const s = await sum(P, Q + '019', 1); ${J('[P.spirits.length, P.deck.length, P.trashCores.n]')}`, want);
  for (const [n, want] of [[0, 1], [9, 2]]) await ck(`P.reserve.n = ${n}; deck(P, ['26RDB01-033', any(3)]); const s = put(P, '26RDB01-039', 1); await runActions({ p: P, opp: O, src: s, ctx: {} }, CARDS['26RDB01-039'].effects.find(e => e.trigger === 'ATTACKS')); ${J('[P.spirits.length, P.trashCores.n > 0]')}`, [want, want > 1]);
});
test('SS47 26RCB02-X04: two Spirits are paid at the same time, so neither symbol reduces the other (official Q31837)', async () => {
  await ck(`P.reserve.n = 20; deck(P, [Q + '021', Q + '021', any(3)]); const one = effCost(P, CARDS[Q + '021']); const s = put(P, Q + 'X04', 1), each = effCost(P, CARDS[Q + '021']); await fireFx(P, 'SUMMONED', s, {}); ${J('[P.spirits.length, P.trashCores.n === 2 * each, one > each, P.simul]')}`, [3, true, true, null]);
  await ck(`const s = put(P, Q + 'X04', 1); deck(P, [Q + '021', Q + '021', any(3)]); await fireFx(P, 'SUMMONED', s, {}); ${J('[P.spirits.length, P.deck.length]')}`, [1, 3], 'nothing to pay with');
});
test('SS48 26RCB02-049: the reduced cost decides whether the summon is possible', async () => {
  for (const [n, want] of [[0, true], [-1, false]]) await ck(`G.active = 'opponent'; P.reserve.n = 0; const s = put(P, Q + '049', 2), t = put(O, any(3), 1); if (${n} < 0) { s.cores = 1; s.soul = false; } P.hand = [mkInst(Q + '037')]; G.attacker = t; G.blocker = s; if (${n} < 0) { P.reserve.n = 0; await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [{ do: 'SUMMON_HAND', match: { name: ['Hikami Sumire'], type: 'Spirit' }, pay: true, reduceAll: true }] }, 'ACTIVATE'); } else await act(P, s); ${J("P.spirits.some(x => x.id === Q + '037')")}`, want);
});
test('SS49 26RCB02-X09: both Spirits have to be targeted; the BP of LV2 lasts for the Attack Step only', async () => {
  await ck(`put(P, Q + '037', 1); for (let i = 0; i < 3; i++) { const t = put(O, any(3), 1); t.bpMod = 3000 - bpOf(t); } await sum(P, Q + 'X09', 1); ${J('O.spirits.length')}`, 1);
  await ck(`G.step = 5; const s = put(P, Q + 'X09', 9); const b = bpOf(s); await fireFx(P, 'START_ATTACK', null, {}); const m = bpOf(s); G.step = 6; ${J('[m - b, bpOf(s) - b]')}`, [2000, 0]);
});
test('SS50 26RCB02-X04 LV2 targets only Spirits it can exhaust', async () => {
  await ck(`const s = put(P, Q + 'X04', 9); for (let i = 0; i < 2; i++) put(P, Q + '020', 1); const a = put(O, any(5), 1, { exhausted: true }), z = put(O, any(3), 1); await fireFx(P, 'ATTACKS', s, { attacker: s }); ${J('z.exhausted')}`, true);
});
test('SS51 BS16-078 Burst: the Green Spirit from the Hand is paid (no "without paying the cost" in the text)', async () => {
  for (const [n, want] of [[0, 0], [12, 1]]) await ck(`P.reserve.n = ${n}; P.life = 2; P.hand = [mkInst(Object.keys(CARDS).find(k => { const c = CARDS[k]; return c.type === 'Spirit' && !(c.effects || []).length && c.symbol === 'green' && c.cost === 4; }))]; await runActions({ p: P, opp: O, src: mkInst('BS16-078'), ctx: {} }, { actions: CARDS['BS16-078'].burst.actions.filter(a => a.do === 'SUMMON_HAND') }, 'BURST'); ${J('P.spirits.length')}`, want);
});
test('SS52 a reveal inside a reveal (activated effect, not queued): 26RCB02-X04 summons 26RCB02-019, whose own reveal must not lose cards or stop the first effect', async () => {
  for (const how of ["await fireFx(P, 'SUMMONED', s, {});", "await runActions({ p: P, opp: O, src: s, ctx: {} }, CARDS[Q + 'X04'].effects[0], 'ACTIVATE');"])
    await ck(`P.reserve.n = 40; deck(P, [Q + '019', Q + '021', any(3), Q + '020', any(4)]); CARDS[Q + '019'].cost += 20; P.reserve.n = 99; const s = put(P, Q + 'X04', 1), one = effCost(P, CARDS[Q + '019']), two = effCost(P, CARDS[Q + '021']); let nest = 0; const D = FX_ACTIONS.REVEAL_DEPLOY, r0 = D.run; D.run = async (c, a) => { if (c.src.id === Q + '019') nest++; return r0(c, a); };
      try { ${how} await flushBursts(); } finally { D.run = r0; CARDS[Q + '019'].cost -= 20; }
      ${J("[nest, P.spirits.map(x => x.id).sort(), P.deck.length + P.spirits.length + P.hand.length + P.trash.length + P.revealed.length, P.revealed.length, P.simul || null]")}`, [1, ['26RCB02-019', '26RCB02-020', '26RCB02-021', '26RCB02-X04'], 6, 0, null], how);
});
test('SS53 an activated "you can" effect may be declined by a human: Encore (self) and another Spirit', async () => {
  for (const [ans, want] of [[true, 2], [false, 1]]) for (const a of ['{ do: "ACTIVATE_SUMMONED", self: true }', '{ do: "ACTIVATE_SUMMONED", match: { type: "Spirit", family: ["Idol"] } }'])
    await ck(`P.cpu = false; P.reserve.n = 20; let asked = 0; const F = FX_ACTIONS.ACTIVATE_SUMMONED; const s = put(P, Q + '019', 1); deck(P, [Q + '021', any(3)]); const c = { p: P, opp: O, src: s, ctx: {} };
      globalThis.__decide = async (kind, spec) => { if (spec && spec.buttons && spec.buttons.some(b => /Skip/.test(b.label)) && /You can reveal/.test(spec.html || '')) { asked++; return ${ans}; } return null; };
      await F.run(c, ${a}); await flushBursts(); globalThis.__decide = null; ${J('[P.spirits.length, asked, c.ctx.did === false]')}`, [want, 1, !ans], a + ans);
});
test('SS54 REVEAL_SUMMON (free): a reveal by the summoned Spirit does not swallow the other revealed cards', async () => {
  await ck(`P.reserve.n = 40; deck(P, [Q + '019', any(3), any(4), any(5), any(2)]); const s = put(P, Q + 'X04', 1); await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [{ do: 'REVEAL_SUMMON', n: 3, count: 1, match: { name: [CARDS[Q + '019'].name], type: 'Spirit' } }] }, 'ACTIVATE'); await flushBursts(); ${J('[P.spirits.length, P.deck.length, P.revealed.length]')}`, [2, 4, 0]);
});
