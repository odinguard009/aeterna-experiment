// v0.288.0, second reading: every printed sentence acts and stays silent. Helpers as in k_cards_287f.test.mjs.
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
const AT = `const atf = (id, lv = 1) => { clr(); const s = at(P, id, lv), a = pl(), b = pl(); b.soul = true; const im = x => fxImmune(P, s, { p: O, opp: P, src: x, ctx: {} }), q = [im(a)]; step('ATTACK'); G.attacker = s; q.push(im(a), im(b)); return q.map(Number).join(''); };
  const act = (s, tm = 'FLASH') => activatable(P, s, tm).length, vr = w => { const id = nm('The PartnerBurai Vrick', { cost: 6 }); if (w === 'field') return put(P, id); if (w === 'hand') { const h = mkInst(id); P.hand.push(h); return h; } if (w === 'soul') { const h = mkInst(id); h.inSoulState = true; P.soulState.push(h); return h; } if (w === 'under') { const h = mkInst(id); put(P, plain).under = [h]; return h; } };
  const ld = v => (v && v.faceDown ? v.faceDown.length : v && v.under ? v.under.length : 0);`;
const NEW = `const rvl = async (id, f, n) => { clr(); P.reserve.n = n; const s = put(P, fam(f)); top(id, id); await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [{ do: 'REVEAL_PICK', n: 2, match: { name: ['zzz'] }, rest: 'bottom' }] }, 'ATTACKS'); await flushBursts(); return [P.spirits.filter(x => x.id === id).length, P.trashCores.n].join(); };
  const vps = (s, ...L) => L.map(c => +!!fxImmune(P, s, from({ cost: c }))).join(''), at1 = async (a, x) => { await actRun({ p: P, opp: O, src: put(P, plain), ctx: {} }, { do: a, ...x }); await flushBursts(); };
  const fm = id => { const m = mkInst(id); P.fieldMag = [m]; return m; }, cnt = { effects: [{ trigger: 'ATTACKS', actions: [{ do: 'COUNTER', n: 1 }] }] };`;
const Q = (n, c, w) => T(n, AT + NEW + c, w);
const WH = `const whr = (w, id) => { if (w === 'field') return put(P, id); if (w === 'soul') { const h = mkInst(id); h.inSoulState = true; P.soulState.push(h); return h; } if (w === 'under') { const h = mkInst(id); put(P, plain).under = [h]; return h; } };
  const hd = 'Contractor Hades', mill = n => ({ do: 'MILL', n });`;
const W = (n, c, w) => Q(n, WH + c, w);
const HD = `const hv = async (id, o = {}, x = {}) => { const h = mkInst(id); P.hand.push(h); const L = activatable(P, h, 'FLASH'); if (!L.length) return 0; await activateFx(P, h, L[0].idx); await flushBursts(); return P.spirits.includes(h) ? 1 : 2; };
  const oppFx = async (a, src) => { const s = src || put(O, plain); await actRun({ p: O, opp: P, src: s, ctx: {} }, a); }, foe = async (a, o = {}) => { const s = pl(o); await runActions({ p: O, opp: P, src: s, ctx: {} }, { actions: [].concat(a) }, 'ATTACKS'); await flushBursts(); removeFrom(O.spirits, s); };
  const own = async (a, o = {}) => { const s = put(P, def(o)); await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [].concat(a) }, 'ATTACKS'); await flushBursts(); removeFrom(P.spirits, s); };
  const life = async f => { const n = P.trash.length, z = P.trash; const s = put(P, fam(f)); P.trash = z; await fireFx(P, 'ALLY_LIFE_HIT', null, { attacker: s, lifeFx: 'by', subject: s }); await flushBursts(); };
  const exc = async (id, n) => { const q = []; for (const [f, c] of [['Zero Contract', n], ['Zero Contract', n - 1], ['Other', n]]) { clr(); P.count = c; P.trash = [mkInst(id), mkInst(id)]; await life(f); q.push(P.hand.length); } return q.join(); };
  const armor = (s, L) => L.map(([t, c]) => +!!fxImmune(P, s, from({ type: t, color: c, symbol: c, colors: [c], ...(t === 'Nexus' ? { levels: [{ lv: 1, cores: 0 }] } : {}) }))).join('');
  const tc = async (id, lv, who, by = 'fx') => { clr(); step('ATTACK', who); const s = at(P, id, lv), a = put(O, plain, 9), z = P.spirits.slice(); G.fxBy = by === 'own' ? 'player' : 'opponent'; if (by === 'bounce') bounceCard(P, s, 'hand'); else if (by === 'battle') { G.fxBy = null; removeSpirit(P, s, 'destroyed', 'battle'); } else removeSpirit(P, s, 'destroyed', by !== 'own'); G.fxBy = null; await flushBursts(); return O.spirits.length ? 0 : 1; };`;
const Z = (n, c, w) => W(n, HD + c, w);
const BV = `const bst = async (id, tr, ctx = {}) => { P.burst = mkInst(id); await maybeBurst(P, tr, ctx); await flushBursts(); return P.burst === null; };
  const strike = async (A, a) => { const D = A === P ? O : P; G.attacker = a; const n = D.life, t = D.trashCores.n; await doBattle(A.key, a); await flushBursts(); return [n - D.life, D.trashCores.n - t].join(); };
  const ab = (x = {}) => fam('Armored Beast', x), cnt1 = { effects: [{ trigger: 'SELF_REMOVED', actions: [{ do: 'COUNTER', n: 1 }] }] }, rin = async (id, how, f = 'Armored Beast', own = 1) => { const s = put(own ? P : O, fam(f)), i = mkInst(id), p = own ? P : O; const c = { p, opp: own ? O : P, src: s, ctx: {} };
    if (how === 'swap') { P.hand = [i]; P.removed.push(mkInst(ab())); await runActions(c, { actions: [{ do: 'SWAP_HAND_REMOVED', match: { family: ['Armored Beast'] } }] }, 'ATTACKS'); } if (how === 'reveal') { P.deck.unshift(i); await runActions(c, { actions: [{ do: 'REVEAL_REMOVE', n: 1, match: { costGe: 0 }, rest: 'bottom' }] }, 'ATTACKS'); }
    if (how === 'hand') { P.hand = [i]; await runActions(c, { actions: [{ do: 'HAND_TO_REMOVED', match: { costGe: 0 } }] }, 'ATTACKS'); } if (how === 'field') { P.spirits.push(i); i.cores = 1; await runActions(c, { actions: [{ do: 'OWN_FIELD_TO_REMOVED', match: { costGe: 0, name: [CARDS[id].name] } }] }, 'ATTACKS'); }
    if (how === 'back') { P.hand = [mkInst(plain)]; P.removed = [i]; await runActions(c, { actions: [{ do: 'SWAP_HAND_REMOVED', match: { family: ['Armored Beast'] } }] }, 'ATTACKS'); } await flushBursts(); removeFrom(P.spirits, s); return i; };
  const HOW = [['swap'], ['reveal'], ['hand'], ['back'], ['swap', 'Other'], ['reveal', 'Other']], flash = async (s, tm = 'FLASH') => { const L = activatable(P, s, tm); if (!L.length) return 0; await activateFx(P, s, L[0].idx); await flushBursts(); return 1; };`;
const Y = (n, c, w) => Z(n, BV + c, w);
const H = (n, c, w, d) => T(n, AT + NEW + WH + HD + BV + c, w, d);
/* the human answers: the first button whose label fits, else the CPU answer */
const say = (...re) => d => { const L = d.buttons || (d.q && d.q.buttons) || (d.spec && d.spec.buttons) || []; for (const x of re) { const b = L.find(q => x.test(q.label || '')); if (b) return b.value; } return undefined; };
Y('BSC45-021 and BSC42-081 (Flash) name only Spirits: neither side loses an Ultimate; the Main effect of BSC42-081 reaches both kinds', `
  const mk = u => (u ? ult : def)({ cost: 1, ...bp(1000) }); for (const [q, u] of [[O, 0], [O, 1], [P, 0], [P, 1]]) { clr(); step('ATTACK'); P.reserve.n = 12; const a = put(q, mk(u), 1), h = mkInst('BSC45-021'); P.hand = [h]; if (accelOK(P, h, 0, 'FLASH')) await useAccel(P, h, 0, null, 'FLASH'); await flushBursts(); r.push(+!q.spirits.includes(a)); }
  { clr(); const L = [put(O, mk(0)), put(O, mk(1)), put(P, mk(0)), put(P, mk(1))]; await cast('BSC42-081', 'flash'); r.push(L.map(x => +![...O.spirits, ...P.spirits].includes(x)).join('')); }
  for (const u of [0, 1]) { clr(); put(O, (u ? ult : def)(bp(12000))); await cast('BSC42-081', 'main'); r.push(O.spirits.length); }`, [1,0,0,0,'1010',0,0]);
Y('BSC49-045: the other cards of the opposing Hand stay counted there while the Magic/Accel card is discarded', `
  clr(); const m = def({ type: 'Magic', magic: { timing: ['MAIN'], effect: 'BP_PLUS', value: 1000 } }); O.hand = [plain, m, plain].map(x => mkInst(x)); const seenN = [], v = io.view; P.hand = cards(1); io.view = e => { seenN.push(O.hand.length); return v.call(io, e); }; await sum('BSC49-045'); await flushBursts(); io.view = v; r.push(Math.min(...seenN), O.hand.length, O.trash.length, CARDS[O.trash[0].id].type);
  clr(); O.hand = [plain, plain].map(x => mkInst(x)); P.hand = cards(1); await sum('BSC49-045'); await flushBursts(); r.push(O.hand.length, O.trash.length);`, [2,2,1,'Magic',2,0]);
Y('v0.288.0: an effect whose text names only Spirits does not reach an opposing Ultimate ("10"); the Spirit/Ultimate ones reach both ("11")', `
  const U = () => put(O, ult({ cost: 1, ...bp(1000) }), 1), S = () => put(O, def({ cost: 1, ...bp(1000) }), 1);
  const by = async (id, f, pre) => { const q = []; for (const mk of [S, U]) { clr(); step('ATTACK'); const a = mk(), k = totalCores(a); if (pre) a.exhausted = true; await f(id, a); q.push(+!(O.spirits.includes(a) && totalCores(a) === k && (pre || !a.exhausted))); } r.push(id + ':' + q.join('')); };
  const att = async id => { P.count = 12; await fire('ATTACKS', at(P, id, 2)); }, smn = async id => { await sum(id); }, fl = async id => { P.reserve.n = 9; await flash(at(P, id, 2)); };
  for (const id of ['BS64-035', 'BS61-044', 'CB26-040', 'BS70-024']) await by(id, att); await by('BS66-022', smn, true); await by('CB24-CP02', smn); await by('CB27-X02', fl); await by('CB29-001', fl); await by('CB32-054', async id => { await cast(id, 'flash'); });
  await by('CB23-016', async id => { O.hand = cards(1); await att(id); }); await by('BSC42-024', async id => { P.hand = cards(2); await att(id); });
  await by('BSC42-024', async id => { P.reserve.n = 12; const h = mkInst(id); P.hand = [h]; await useAccel(P, h, 0, null, 'FLASH'); await flushBursts(); }, true);`, ['BS64-035:10', 'BS61-044:11', 'CB26-040:10', 'BS70-024:11', 'BS66-022:10', 'CB24-CP02:10', 'CB27-X02:10', 'CB29-001:10', 'CB32-054:11', 'CB23-016:10', 'BSC42-024:10', 'BSC42-024:10']);
H('BS61-042: put onto the Removed Zone by an "Armored Beast" effect, the player can say no to its Burst; the card then stays there', `
  put(O, plain); P.cpu = false; const i = await rin('BS61-042', 'reveal'); r.push(P.spirits.includes(i), P.removed.includes(i), P.hand.length, O.spirits.length);`, [false, true, 0, 1], say(/^(No|Skip|Not|Cancel|Keep|Pass|Do not)/i));
