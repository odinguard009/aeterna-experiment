// v0.279.0 card input, part 10: 33 BS60+ cards and the small engine parts they needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const T = (name, code, want, decide) => test(name, async () => assert.deepEqual(await run(code, decide), want));
const SHOW = `const D = (o = {}) => def({ families: ['Diva', 'Stage Style'], levels: [{ lv: 1, cores: 0, bp: 1000 }], ...o }), show = async f => { G.step = STEPS.indexOf('ATTACK'); const L = activatable(P, f, 'ATTACK'); return L.length ? activateFx(P, f, L[0].idx) : false; };`;

T('K-1980 CB32-042 destroys by the Count after its own +1; its Ultraman ally cannot be blocked by costs up to the Count', `
  const c1 = put(O, def({ cost: 3 })), c2 = put(O, def({ cost: 4 })), s = at(P, 'CB32-042', 2); P.count = 2; await fireFx(P, 'SUMMONED', s); const out = [O.spirits.includes(c1), O.spirits.includes(c2)];
  const u = put(P, def({ name: 'Ultraman Sample' })), n = put(P, plain), b5 = put(O, def({ cost: 5 })); const atk = async x => { G.step = STEPS.indexOf('ATTACK'); G.attacker = x; await fireFx(P, 'ALLY_ATTACKS', null, { attacker: x }); }; await atk(u); out.push(blockedByMark(u, c2), blockedByMark(u, b5)); P.count = 5; out.push(blockedByMark(u, b5)); await atk(n); return out.concat(blockedByMark(n, c2));`, [false, true, false, false, true, false]);

T('K-1981 BS70-015: once per turn for summon and destruction together; the attack takes a core per three purple cards of the two families', `
  const s = at(P, 'BS70-015', 2), f = def({ color: 'purple', families: ['Devotee'] }), r = def({ color: 'red', families: ['Devotee'] }), e = put(O, plain, 5); await fireFx(P, 'SUMMONED', s); const out = [P.count]; P.trash = cards(5, f).concat(cards(3, r)); await attack(s); out.push(e.cores); P.trash = cards(6, f); await attack(s); out.push(e.cores);
  await kill(P, s); return out.concat(P.count);`, [1, 4, 2, 1]);

T('K-1982 SD70-010 hears another High School Uniform card (a Nexus too) once in the own Main Step, not itself', `
  const n = at(P, 'SD70-010', 1); await fireFx(P, 'SUMMONED', n); const out = [P.reserve.n], o = put(P, plain); await fireFx(P, 'SUMMONED', o); out.push(P.reserve.n); const u = put(P, 'SD70-010', 0); P.nexus = [n, u]; await fireFx(P, 'SUMMONED', u); out.push(P.reserve.n); const v = put(P, def({ name: '［Gekkoukan High School Uniform］ S' })); await fireFx(P, 'SUMMONED', v); return out.concat(P.reserve.n);`, [0, 0, 1, 1]);

T('K-1983 BSC42-005: +2000 for red and purple in the own Attack Step; a destroyed Spirit draws only beside a purple one', `
  const s = at(P, 'BSC42-005', 1), r = put(P, plain), g = put(P, def({ color: 'green' })), b = [bpOf(r), bpOf(g)]; G.step = STEPS.indexOf('ATTACK'); const out = [bpOf(r) - b[0], bpOf(g) - b[1]]; await kill(P, r); out.push(P.hand.length); put(P, def({ color: 'purple' })); await kill(P, g); out.push(P.hand.length); await kill(P, s); return out.concat(P.hand.length);`, [2000, 0, 0, 1, 2]);

T('K-1984 BSC43-042 bounces only when an effect summoned it', `
  const e = put(O, plain), s = at(P, 'BSC43-042', 1); s.viaFx = false; await fireFx(P, 'SUMMONED', s); const out = [O.spirits.length]; s.viaFx = true; await fireFx(P, 'SUMMONED', s); return out.concat(O.spirits.length);`, [1, 0]);

T('K-1985 set Mirages: BS76-053 needs both families, CB34-023 deploys from the Trash and hears an Orphnoch discard, BS61-002 draws by Scarlet Flame counters in any Attack Step', `
  const set = id => { const m = mkInst(id); m.mirage = true; P.mirage = m; return m; }, lv = [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 5, bp: 2000 }];
  const one = put(P, def({ families: ['Soldier'], levels: lv })), m1 = set('BS76-053'); await fireFx(P, 'MIRAGE_SET', m1); const out = [lvNo(one)]; const two = put(P, def({ families: ['Soldier', 'Primordial'], levels: lv })); await fireFx(P, 'MIRAGE_SET', m1); out.push(lvNo(one), lvNo(two));
  const nx = Object.keys(CARDS).find(k => CARDS[k].name === 'Smart Brain, Inc.'); P.trash = [mkInst(nx)]; P.reserve.n = 9; const m2 = set('CB34-023'); await fireFx(P, 'MIRAGE_SET', m2); out.push(P.nexus.some(n => n.id === nx));
  const e = put(O, plain, 3), src = put(P, plain), disc = async c => { P.hand = [mkInst(c)]; await runActions({ p: P, opp: O, src, ctx: {} }, { trigger: 'ATTACKS', actions: [{ do: 'DISCARD_HAND', n: 1 }] }, 'ATTACKS'); return e.cores; }; out.push(await disc(plain), await disc(def({ name: 'Sample Orphnoch' })));
  const od = mkInst(def({ name: 'Sample Orphnoch' })); P.trash.push(od); await handDiscardedFx(P, od); out.push(e.cores);
  set('BS61-002'); P.hand = []; const f = put(P, def({ families: ['Scarlet Flame'] })), cnt = async (s, st) => { G.step = STEPS.indexOf(st); await FX_ACTIONS.COUNTER.run({ p: P, opp: O, src: s, ctx: {} }, { n: 1 }); return P.hand.length; }; return out.concat(await cnt(f, 'MAIN'), await cnt(src, 'ATTACK'), await cnt(f, 'ATTACK'));`, [1, 1, 2, true, 3, 2, 1, 0, 0, 1]);

T('K-1986 SD66-003 brings a Scarlet Flame Brave or Nexus, not a Spirit; BS65-001 pays for Terad from the Soul State; BS61-002 takes Glow back from the Soul State', `
  const go = async o => { P.hand = [mkInst(def({ families: ['Scarlet Flame'], ...o }))]; P.reserve.n = 5; const s = at(P, 'SD66-003', 1), n = fieldList(P).length; await fireFx(P, 'SUMMONED', s); return P.hand.length; };
  const nex = { type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }, out = [await go({}), await go(nex)]; const id = n => Object.keys(CARDS).find(k => CARDS[k].name === n), t = id('The PartnerWingedDragon Terad'); P.hand = []; P.spirits = [];
  P.soulState = [mkInst(t)]; P.reserve.n = 9; await fireFx(P, 'SUMMONED', at(P, 'BS65-001', 1)); out.push(P.spirits.some(x => x.id === t), P.trashCores.n > 0);
  P.soulState = [mkInst(id('The PartnerDragon Glow'))]; await fireFx(P, 'SUMMONED', at(P, 'BS61-002', 1)); return out.concat(P.hand.length, P.soulState.length);`, [1, 0, true, true, 1, 0]);

T('K-1987 BS64-053 set as a Mirage: WBS Spirits are one level higher in the own Attack Step only', `
  const m = mkInst('BS64-053'); m.mirage = true; P.mirage = m; const lv = [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 5, bp: 2000 }], w = put(P, def({ name: 'The WBS Sample', levels: lv })), n = put(P, def({ levels: lv })); const out = [lvNo(w)]; G.step = STEPS.indexOf('ATTACK'); out.push(lvNo(w), lvNo(n)); G.active = 'opponent'; return out.concat(lvNo(w));`, [1, 2, 1, 1]);

T('K-1988 BSC45-023 Accel in the Main Step summons a purple Spirit of Cost 3 or less from the Trash', `
  const e = CARDS['BSC45-023'].effects.find(x => x.trigger === 'ACCEL'), go = async o => { P.spirits = []; P.trash = [mkInst(def(o))]; P.reserve.n = 5; const s = mkInst('BSC45-023'); P.hand = [s]; for (const a of e.actions) await FX_ACTIONS[a.do].run({ p: P, opp: O, src: s, ctx: {} }, a); return P.spirits.length; };
  return [e.timing, e.once, await go({ color: 'purple', cost: 3 }), await go({ color: 'purple', cost: 4 }), await go({ color: 'red', cost: 3 })];`, [['MAIN'], true, 1, 0, 0]);

T('K-1989 CB23-044 pays one of its own cores at the end of the turn; without a target or core nothing is paid', `
  const n = at(P, 'CB23-044', 2), k = Object.keys(CARDS).find(x => CARDS[x].name === 'Ikari Shinji'); P.trash = [mkInst(k)]; await fireFx(P, 'END_STEP', null); return [n.cores, P.trashCores.n, P.hand.length, FX_ACTIONS.SELF_CORES_TO_TRASH.can({ p: P, opp: O, src: put(P, 'CB23-044', 0), ctx: {} }, { n: 1 })];`, [1, 1, 1, false]);

T('K-1990 CB32-053: one symbol exactly; with eight counters three more with three cores or less', `
  const mk = () => { O.spirits = []; put(O, def({ symbols: 2 }), 5); put(O, def({ symbols: 1 }), 5); for (let i = 0; i < 4; i++) put(O, def({ symbols: 2 }), 3); return O.spirits.length; }; mk(); P.count = 7; await cast('CB32-053', 'flash'); const out = [O.spirits.length]; mk(); P.count = 8; await cast('CB32-053', 'flash'); return out.concat(O.spirits.length);`, [5, 2]);

T('K-1991 CB30-041: heavy armour and no block only while DGP is there', `
  const s = at(P, 'CB30-041', 2), src = { p: O, opp: P, src: put(O, def({ color: 'purple' })), ctx: {} }, red = { ...src, src: put(O, plain) }, e = put(O, plain); await attack(s); const out = [fxImmune(P, s, src), blockedByMark(s, e)]; put(P, Object.keys(CARDS).find(k => CARDS[k].name === 'DGP'), 0); return out.concat(fxImmune(P, s, src), fxImmune(P, s, red), blockedByMark(s, e));`, [false, false, true, false, true]);

T('K-1992 BS61-009 set as a Mirage: discarded, then each side loses a Spirit; not from the Hand', `
  const m = mkInst('BS61-009'); m.mirage = true; P.mirage = m; put(P, plain); put(P, plain); put(O, plain); put(O, plain); const e = CARDS['BS61-009'].effects.find(x => x.trigger === 'ACTIVATE'), c = { p: P, opp: O, src: m, ctx: {} }; const can = FX_ACTIONS.DISCARD_THIS_MIRAGE.can(c); await activateFx(P, m, CARDS['BS61-009'].effects.indexOf(e));
  return [can, P.mirage === null, P.trash.includes(m), P.spirits.length, O.spirits.length, FX_ACTIONS.DISCARD_THIS_MIRAGE.can(c)];`, [true, true, true, 1, 1, false]);

T('K-1993 BS67-081 becomes Cost 5 with a Curse Spirit in the Soul State, is colourless, and returns once per turn', `
  const h = mkInst('BS67-081'); P.hand = [h]; const cost = () => handCostSet(P, CARDS[h.id]) == null ? CARDS[h.id].cost : handCostSet(P, CARDS[h.id]), out = [cost()]; const cu = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && fxMatch(CARDS[k], { keywordAny: ['True-Curse'] })); P.soulState = [mkInst(cu)]; out.push(cost()); P.hand = [];
  put(O, def({ effects: [{ trigger: 'STATIC', lv: [1], flag: 'UNAFFECTED', to: 'self', from: { colors: ['purple'], types: ['Magic'] } }] }), 6); await cast('BS67-081', 'flash'); out.push(O.spirits[0].cores, P.hand.length); P.hand = []; await cast('BS67-081', 'flash'); return out.concat(O.spirits[0].cores, P.hand.length);`, [7, 5, 4, 1, 2, 0]);

T('K-1994 BS76-082 counts Amon on the Field, in the Trash and under Spirits', `
  const a = Object.keys(CARDS).find(k => CARDS[k].name === 'The DemonArmyFlagbearer Amon'), e = put(O, plain, 9), s = put(P, a); await cast('BS76-082', 'flash'); const out = [e.cores]; P.trash = [mkInst(a)]; await cast('BS76-082', 'flash'); out.push(e.cores, handCostSet(P, CARDS['BS76-082'])); s.under = [mkInst(a)]; return out.concat(handCostSet(P, CARDS['BS76-082']));`, [8, 5, null, 3]);

T('K-1995 BS71-034 moves a core from the Trash to the Count Area only with Brigit; the Soul Core stays', `
  const s = at(P, 'BS71-034', 1), i = CARDS['BS71-034'].effects.findIndex(x => x.trigger === 'ACTIVATE'); P.trashCores.n = 1; P.count = 0; await activateFx(P, s, i); const out = [s.exhausted, P.count, P.trashCores.n]; s.exhausted = false; put(P, Object.keys(CARDS).find(k => CARDS[k].name === 'The SilverWheelContractor Brigit'), 1); await activateFx(P, s, i); return out.concat(P.count, P.trashCores.n, FX_ACTIONS.TRASH_CORE_TO_COUNT.can({ p: P }));`, [true, 0, 1, 1, 0, false]);

T('K-1996 BS61-013: +2 each time, the card from the Trash once per turn for the name', `
  const b = def({ families: ['Blood Crystal'] }), x = at(P, 'BS61-013', 1), y = at(P, 'BS61-013', 1); P.trash = cards(3, b); await kill(P, x); const out = [P.count, P.hand.length]; await kill(P, y); return out.concat(P.count, P.hand.length);`, [2, 1, 4, 1]);

T('K-1997 BS69-080: the lowest BP, then back to the Hand for a Primordial Nexus once per turn; Gaia gives the core to a red Grandwalker only', `
  const lo = put(O, plain), hi = put(O, def({ bp: 9000, levels: [{ lv: 1, cores: 1, bp: 9000 }] })), nx = () => put(P, def({ type: 'Nexus', families: ['Primordial'], levels: [{ lv: 1, cores: 0 }] }), 0); await cast('BS69-080', 'flash'); const out = [O.spirits.includes(lo), O.spirits.includes(hi), P.hand.length];
  put(O, plain); put(O, plain); nx(); nx(); await cast('BS69-080', 'flash'); out.push(P.hand.length, P.nexus.length); P.hand = []; await cast('BS69-080', 'flash'); out.push(P.hand.length, P.nexus.length);
  const gaia = Object.keys(CARDS).find(k => CARDS[k].name === 'The AstralMaterContractor Gaia'), w = Object.keys(CARDS).find(k => isGW({ id: k }) && ccolors(CARDS[k]).length === 1 && ccolors(CARDS[k])[0] !== 'red'); P.nexus = []; const wn = put(P, w, 1), x = mkInst('BS69-080'); P.trash = [x]; const c = { p: P, opp: O, src: mkInst(gaia), ctx: {} }; await sentToTrashFx(c, [x], 'deck'); const r = [wn.cores]; const g = put(P, gaia, 1); await sentToTrashFx(c, [x], 'deck'); return out.concat(r, wn.cores, g.cores, P.trash.includes(x));`, [false, true, 0, 1, 1, 0, 1, 1, 1, 2, true]);

T('K-1998 BSC50-029: discard five, destroy up to the Cost of the Spirit; only a SunDragon refreshes, once per turn', `
  const go = async name => { P.spirits = []; O.spirits = []; P.deck = cards(20); const s = put(P, def({ name, cost: 5 })); s.brave = mkInst('BSC50-029'); s.exhausted = true; put(O, def({ cost: 11 })); await attack(s); const r = [P.trash.length, O.spirits.length, s.exhausted]; put(O, def({ cost: 1 })); O.spirits.splice(0, 1); s.exhausted = true; await attack(s); return r.concat(O.spirits.length, s.exhausted); };
  const a = await go('The SunDragonDeity Rising-Apollodragon'); P.trash = []; return [a, await go('The SunDragon Sieg-Apollodragon')];`, [[5, 1, true, 0, true], [5, 1, false, 0, true]]);

T('K-1999 Show Up is heard by the set Mirage BSC40-012 (+10000, two symbols) and by BSC46-RV004 (three cores, no block by Spirits)', `${SHOW}
  const m = mkInst('BSC40-012'); m.mirage = true; P.mirage = m; P.reserve.n = 9; const x = mkInst(D({ name: '［S］Rose Berry', text: '[Team: Absolutes]', cost: 7 })); P.hand = [x]; const rv = at(P, 'BSC46-RV004', 1), f = at(P, 'BSC40-012', 1), n = () => P.spirits.reduce((a, s) => a + s.cores, 0) + P.reserve.n, k = n(); await show(f);
  const out = [P.spirits.includes(x), bpOf(x), attackSymbols(x), n() - k, blockedByMark(x, put(O, plain))]; P.mirage = null; P.onceUsed = {}; const y = put(P, D({ name: '［S］Rose Berry', cost: 7 })); await fireFx(P, 'SUMMONED', y); return out.concat(blockedByMark(y, O.spirits[0]), bpOf(y));`, [true, 11000, 2, 3, true, false, 1000]);

T('K-2000 BSC46-RV005 exhausts one Spirit of each level', `
  const lv = [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 3, bp: 2000 }], d = def({ levels: lv }); put(O, d, 1); put(O, d, 1); put(O, d, 3); await fireFx(P, 'SUMMONED', at(P, 'BSC46-RV005', 1)); return O.spirits.map(s => [lvNo(s), s.exhausted]).filter(x => x[1]).map(x => x[0]).sort();`, [1, 2]);

T('K-2001 BSC43-X08: the opponent cannot end the Attack Step this turn; cores only after a Hyakka Ryouran Show Up; the Soul Core takes a Life after a destruction', `
  const s = at(P, 'BSC43-X08', 2); const at0 = endAttackLocked(O, null); P.trashCores.n = 5; await fireFx(P, 'SUMMONED', s); const out = [at0, endAttackLocked(O, null), endAttackLocked(P, null), s.cores]; s.viaKind = 'show'; s.showBy = def({ text: '[Team: Hyakka Ryouran]' }); await fireFx(P, 'SUMMONED', s); out.push(s.cores); G.turnNo++; out.push(endAttackLocked(O, null)); G.turnNo--;
  O.life = 5; s.soul = true; await attack(s); out.push(O.life, s.soul); put(O, plain); await attack(s); return out.concat(O.life, s.soul);`, [false, true, false, 2, 5, false, 5, true, 4, false]);

T('K-2002 BSC40-CX01 hears Show Up from the Soul State and on the Field, once per turn; BSC43-CX01 takes 5000 BP, 12000 with a Brave', `${SHOW}
  const go = async z => { P.spirits = []; P.soulState = []; P.hand = [mkInst(D({ name: '［S］Rose Berry' })), mkInst(D({ name: '［S］Rose Berry' }))]; P.count = 0; P.reserve.n = 9; if (z === 'soul') P.soulState = [mkInst('BSC40-CX01')]; if (z === 'field') at(P, 'BSC40-CX01', 1); await show(at(P, 'BSC40-012', 1)); await show(at(P, 'BSC40-012', 1)); return P.count; };
  const out = [await go('none'), await go('soul'), await go('field')]; P.count = 0; O.spirits = []; const e = put(O, def({ levels: [{ lv: 1, cores: 1, bp: 11000 }] })), c = at(P, 'BSC43-CX01', 1); await attack(c); out.push(P.count, bpOf(e)); e.bpMod = 0; c.brave = mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Brave' && !(CARDS[k].effects || []).length)); await attack(c); return out.concat(O.spirits.length);`, [0, 1, 1, 2, 6000, 0]);

T('K-2003 a card that names an Ultimate elsewhere still leaves Ultimates out where its text says only Spirit (52 effects corrected in v0.279)', `
  const bad = [], lv = [{ lv: 1, cores: 1, bp: 3000 }], act = async (id, i, acts, src) => { const r = []; for (const type of ['Ultimate', 'Spirit']) { P.spirits = []; O.spirits = []; const me = put(P, id, 9), b = put(O, def({ type, levels: lv }), 1); await runActions({ p: P, opp: O, src: me, ctx: { utHit: true } }, { trigger: 'ATTACKS', actions: acts, spiritOnly: true }, 'ATTACKS'); r.push(O.spirits.includes(b) && !b.exhausted && b.cores === 1); } return r; };
  for (const [id, t, a] of [['BS24-017', 'DESTROYED', 'OPP_CORES_TO_RESERVE'], ['BS24-065', 'ATTACKS', 'EXHAUST_OPP'], ['BS28-063', 'ATTACKS', 'DESTROY'], ['BS25-058', 'BLOCKS', 'BOUNCE_OPP'], ['BSC45-040', 'ALLY_BLOCKED', 'EXHAUST_OPP']]) { const e = CARDS[id].effects.find(x => x.trigger === t && x.actions.some(y => y.do === a)), i = e.actions.findIndex(y => y.do === a), so = e.spiritOnly === true || (e.spiritOnly || []).includes(i), y = { ...e.actions[i] }; delete y.if; const r = await act(id, i, [y]); if (!so || String(r) !== 'true,false') bad.push([id, so, r]); }
  const own = {}; for (const type of ['Ultimate', 'Spirit']) { P.spirits = []; P.sealed = false; const s = put(P, 'BS31-011', 3); s.soul = true; const w = put(P, def({ type, families: ['War Dragon'] })); const g = put(P, def({ type, families: ['Blade Beast'], bp: 2000 })); const b0 = bpOf(g); await runActions({ p: P, opp: O, src: mkInst('BS46-037'), ctx: {} }, { ...CARDS['BS46-037'].burst, actions: CARDS['BS46-037'].burst.actions.filter(a => a.do === 'BP_PLUS'), spiritOnly: true }, 'BURST'); own[type] = [bpOf(w), bpOf(g) - b0]; }
  return [bad, own.Ultimate, own.Spirit];`, [[], [2000, 0], [12000, 10000]]);

T('K-2004 "destroy a Brave on an opposing Brave Spirit" leaves a combined Ultimate alone, "an opposing braved Brave" does not; Awaken takes no core from an Ultimate', `
  const br = Object.keys(CARDS).find(k => CARDS[k].type === 'Brave'), out = []; for (const id of ['SD25-007', 'BS31-098']) for (const type of ['Ultimate', 'Spirit']) { O.spirits = []; const t = put(O, def({ type })); t.brave = mkInst(br); out.push(FX_ACTIONS.DESTROY_BRAVE.can({ p: P, opp: O, src: mkInst(id), ctx: {} }, { do: 'DESTROY_BRAVE' })); }
  const s = put(P, 'BSC45-008', 1), u = put(P, def({ type: 'Ultimate' }), 5); out.push(FX_ACTIONS.AWAKEN.can({ p: P, opp: O, src: s, ctx: {} })); put(P, plain, 5); return out.concat(FX_ACTIONS.AWAKEN.can({ p: P, opp: O, src: s, ctx: {} }));`, [false, true, true, true, false, true]);

const no = d => JSON.stringify(d).includes('Optional') ? false : undefined;
T('K-2005 what a card only "can" do may be declined: BS72-076 and BS67-081 stay in the Trash, BS76-082 takes one core, BSC40-031 and BSC46-RV004 give nothing', `
  const e = put(O, plain, 9); await cast('BS67-081', 'flash'); const out = [P.hand.length]; O.spirits = []; put(O, plain); await cast('BS72-076', 'flash'); out.push(P.hand.length);
  const a = Object.keys(CARDS).find(k => CARDS[k].name === 'The DemonArmyFlagbearer Amon'); P.trash = [mkInst(a), mkInst(a)]; O.spirits = []; const f = put(O, plain, 9); await cast('BS76-082', 'flash'); out.push(f.cores); return out;`, [0, 0, 8], no);
T('K-2006 the same effects when accepted', `
  const e = put(O, plain, 9); await cast('BS67-081', 'flash'); const out = [P.hand.length]; P.hand = []; O.spirits = []; put(O, plain); await cast('BS72-076', 'flash'); return out.concat(P.hand.length);`, [1, 1]);
T('K-2007 Weapons Draw: "add as many as you like" lets the player stop after one card', `
  put(P, Object.keys(CARDS).find(k => CARDS[k].name === 'The Eagle Partner, Gut' && CARDS[k].type === 'Spirit')); const b = Object.keys(CARDS).find(k => CARDS[k].type === 'Brave' && (CARDS[k].families || []).includes('Scarlet Flame'));
  P.deck = [mkInst(plain), mkInst(plain), mkInst(b), mkInst(b), mkInst(b), ...P.deck]; const d0 = P.deck.length; await cast('BS64-084', 'main'); return [P.hand.filter(x => x.id === b).length, d0 - P.deck.length];`, [1, 3], d => /\(2\/3\)/.test(JSON.stringify(d)) ? null : undefined);
T('K-2008 Flightfeather Snake: the opponent chooses which Spirit loses a core (their strongest one keeps its level)', `
  const big = put(O, def({ bp: 9000 }), 1), small = put(O, plain, 5); put(P, 'BS44-017', 1); const s = at(P, 'BS44-017', 1); await runActions({ p: P, opp: O, src: s, ctx: {} }, CARDS['BS44-017'].effects[0], 'SUMMONED'); return [big.cores, small.cores, O.reserve.n];`, [1, 4, 1]);
T('K-2009 a raised LV cost depletes what is below LV1 at once, lowers levels, and makes a summon need more cores (BS72-024); the summon cost itself stays', `
  const a = put(O, plain, 1), b = put(O, def({ levels: [{ lv: 1, cores: 1, bp: 1000 }, { lv: 2, cores: 3, bp: 5000 }] }), 3), nx = mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && !(CARDS[k].effects || []).length) || 'BS01-097'); O.nexus = [nx]; const c0 = effCost(O, CARDS[plain]);
  await runActions({ p: P, opp: O, src: at(P, 'BS72-024', 1), ctx: {} }, CARDS['BS72-024'].effects[0], 'SUMMONED'); const h = mkInst(plain); O.hand = [h]; O.reserve.n = 9; O.reserve.soul = false; const out = [O.spirits.includes(a), lvNo(b), O.nexus.length, effCost(O, CARDS[plain]) - c0]; await summonFree(O, h); out.push(h.cores); O.reserve.n = 1; b.cores = 0; b.soul = false; O.spirits = []; out.push(canPlaceFree(O, mkInst(plain))); G.turnNo++; return out.concat(canPlaceFree(O, mkInst(plain)));`, [false, 1, 1, 0, 2, false, true]);
T('K-2010 BS72-021: +3 for six-colour cards of cost 4 or less, Nexuses too', `
  const six = ['red', 'purple', 'green', 'white', 'yellow', 'blue'], mk = o => def({ colors: six, cost: 4, ...o }), s = put(O, mk({}), 4), t = put(O, mk({}), 3), big = put(O, mk({ cost: 5 }), 1), one = put(O, plain, 1), n = mkInst(mk({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] })), m = mkInst(n.id); m.cores = 3; O.nexus = [n, m];
  const e = CARDS['BS72-021'].effects.find(x => x.actions.some(y => y.do === 'BY')); await runActions({ p: P, opp: O, src: at(P, 'BS72-021', 2), ctx: {} }, { actions: e.actions[0].then }, 'ATTACKS'); return [[s, t, big, one].map(x => O.spirits.includes(x)), O.nexus.map(x => x === m)];`, [[true, false, true, true], [true]]);
T('K-2011 BS72-024 LV2: attackers with 3 or more cores take no Life in the opposing Attack Step, also when it reaches LV2 during that step', `
  const me = at(P, 'BS72-024', 1), a = put(O, plain, 3), b = put(O, plain, 2), step = w => { G.active = w; G.step = STEPS.indexOf('ATTACK'); }; step('opponent'); const out = [lifeSafeCores(P, a)]; me.cores = 9; out.push(lifeSafeCores(P, a), lifeSafeCores(P, b)); step('player'); return out.concat(lifeSafeCores(P, a));`, [false, true, false, false]);
T('K-2012 Judgment Flare counts Spirits only: an Ultimate is not counted and stays', `
  put(P, plain); put(P, plain); const u = put(O, def({ type: 'Ultimate' })); for (let i = 0; i < 3; i++) put(O, plain); await cast('BS08-069', 'flash'); return [O.spirits.length, O.spirits.includes(u)];`, [3, true]);
T('K-2013 The Forgotten Headspring LV2: a core the player moves by hand exhausts the Spirit too, the Soul Core as well; not at LV1, not an unaffected one', `
  const h = mkInst('BS73-066'); O.nexus = [h]; P.reserve.n = 9; const out = [], imm = Object.keys(CARDS).find(k => (CARDS[k].effects || []).some(e => e.flag === 'UNAFFECTED' && !e.if && (!e.from || !Object.keys(e.from).length) && (!e.lv || e.lv.includes(1)) && e.to === 'self'));
  for (const [cores, op, id] of [[9, 'add', plain], [9, 'soul', plain], [9, 'remove', plain], [0, 'add', plain]].concat(imm ? [[9, 'add', imm]] : [])) { h.cores = cores; P.spirits = []; P.reserve.soul = true; const s = put(P, id, 3); s.exhausted = false; await intentCore(P, s, op); out.push(s.exhausted); } return out.slice(0, 4).concat(!!out[4]);`, [true, true, false, false, false]);
