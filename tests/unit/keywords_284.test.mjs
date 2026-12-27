// Keyword readiness (v0.284.0, owner: "the platform first"): each keyword of the older sets is proven on one real complete card: it acts when it should and stays silent when it should not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const T = (n, code, want, decide) => test(n, async () => assert.deepEqual(await run(code, decide), want));

T('KW01 Super Evolution (CB02-013): this Spirit goes to the Hand, a Purple Ultimate family Spirit comes free; without one nothing moves', `
  const big = def({ color: 'purple', families: ['Ultimate'], cost: 6 }), red = def({ color: 'red', families: ['Ultimate'], cost: 6 });
  const a = at(P, 'CB02-013', 1); P.hand = cards(1, red); await attack(a); const no = P.spirits.includes(a);
  P.hand.push(mkInst(big)); await attack(a); return [no, P.spirits.map(s => s.id === big), P.hand.map(h => h.id === 'CB02-013'), P.spirits[0].cores];`, [true, [true], [false, true], 1]);
T('KW02 Evolution (CB02-002 Lv2) works at the start of the Attack Step only from Lv2', `
  const ch = def({ color: 'red', families: ['Champion'], cost: 4 }); P.hand = cards(1, ch); G.step = STEPS.indexOf('ATTACK');
  const a = at(P, 'CB02-002', 1); await fireFx(P, 'START_ATTACK', null, {}); const lv1 = P.spirits[0] === a; a.cores = CARDS['CB02-002'].levels[1].cores;
  await fireFx(P, 'START_ATTACK', null, {}); return [lv1, P.spirits.map(s => s.id === ch), P.hand.map(h => h.id)];`, [true, [true], ['CB02-002']]);
T('KW03 Armor Evolution (CB05-025): returns a Rookie and pays 1, also with the cores of that Rookie; no Rookie, no summon', `
  const rk = def({ families: ['Rookie'] }), me = mkInst('CB05-025'); P.hand = [me]; const e = CARDS['CB05-025'].effects[0], c = { p: P, opp: O, src: me, ctx: {} };
  put(P, plain, 3); const no = actCan(c, e.actions[0]); const r = put(P, rk, 2); P.spirits[0].cores = 1; const yes = actCan(c, e.actions[0]); await runActions(c, e, 'ACTIVATE');
  return [no, yes, P.spirits.map(s => s.id === 'CB05-025'), P.hand.map(h => h.id === rk), P.trashCores.n];`, [false, true, [false, true], [true], 1]);
T('KW04 True-Clash (BSC19-009) binds Ultimates, Clash (BS07-004) does not', `
  const a = at(P, 'BSC19-009', 1), b = at(P, 'BS07-004', 1), q = s => flagActive(P, 'MUST_BLOCK', s, (e, h) => !!h && clashBindsUlt(h.id)); return [q(a), q(b), flagActive(P, 'MUST_BLOCK', b)];`, [true, false, true]);
T('KW05 A.T. Field (SD62-001): while attacking or blocking only a Spirit with the Soul Core reaches it', `
  const a = at(P, 'SD62-001', 1), s = put(O, plain), q = () => fxImmune(P, a, { p: O, src: s }), m = mkInst('BS01-129');
  const idle = q(); G.attacker = a; const atk = q(), mag = fxImmune(P, a, { p: O, src: m }); s.soul = true; const soul = q(); s.soul = false; G.attacker = null; G.blocker = a; return [idle, atk, mag, soul, q()];`, [false, true, true, false, true]);
T('KW06 A.T. Field card (SD62-001 Lv3): the end of an "Evangelion" battle draws, another Spirit does not', `
  const a = at(P, 'SD62-001', 3), o = put(P, plain); G.step = STEPS.indexOf('ATTACK'); await fireFx(P, 'ALLY_BATTLE_END', null, { subject: o }); const n0 = P.hand.length; await fireFx(P, 'ALLY_BATTLE_END', null, { subject: a }); return [n0, P.hand.length];`, [0, 1]);
T('KW07 Friend (BSC28-036): a Diva of cost 3/5/7 comes exhausted, another card is discarded', `
  const d5 = def({ families: ['Diva'], cost: 5 }), d4 = def({ families: ['Diva'], cost: 4 }), a = at(P, 'BSC28-036', 1); P.reserve.n = 2;
  P.deck.unshift(mkInst(d4)); await attack(a); const no = [on(P), P.trash.length]; P.deck.unshift(mkInst(d5)); await attack(a); return [no, on(P), P.spirits[1].exhausted, P.trash.length];`, [[1, 1], 2, true, 1]);
T('KW08 My Unit (BSC23-031): one other refreshed Diva refreshes it, once per turn; an exhausted one or none does not', `
  const dv = def({ families: ['Diva'] }), a = at(P, 'BSC23-031', 1), d = put(P, dv); a.exhausted = d.exhausted = true; await attack(a); const no = a.exhausted; d.exhausted = false; await attack(a); const yes = a.exhausted; a.exhausted = true; await attack(a); return [no, yes, a.exhausted, d.exhausted];`, [true, false, true, false]);
T('KW09 Catalyze (BS34-014 Lv2): the Soul Core opens a Purple Soul Burst; a normal Burst or another colour stays set and keeps the Soul Core', `
  const B = (color, s) => { const id = def({ color }); CARDS[id].burst = { when: 'LIFE_DECREASE', actions: [{ do: 'DRAW', n: 2 }] }; CARDS[id].desc = '{{Burst|' + (s ? 's|' : '') + 'After your Life is reduced}} Draw two cards.'; return mkInst(id); };
  const a = at(P, 'BS34-014', 2); a.soul = true; P.reserve.soul = false; const out = [];
  for (const b of [B('purple', false), B('red', true), B('purple', true)]) { P.burst = b; await attack(a); out.push([P.burst === b, a.soul, P.hand.length]); } return out;`, [[true, true, 0], [true, true, 0], [false, false, 2]]);
T('KW10 Catalyze on a Brave (BS32-057): any colour, and the Burst knows it came by Catalyze', `
  const id = def({ color: 'green' }); CARDS[id].burst = { when: 'LIFE_DECREASE', actions: [{ do: 'DRAW', n: 1 }, { do: 'DRAW', n: 1, if: { viaCatalyze: true } }] }; CARDS[id].desc = '{{Burst|s|After your Life is reduced}} Draw.';
  const h = put(P, plain); h.brave = mkInst('BS32-057'); await attack(h); const none = P.hand.length; h.soul = true; P.reserve.soul = false; P.burst = mkInst(id); await attack(h); return [none, P.hand.length];`, [0, 2]);
T('KW11 Double Ultimate Trigger (BS30-046): +5000 BP per hit, two hits also refresh it', `
  const lo = def({ cost: 1 }), hi = def({ cost: 9 }), out = []; for (const L of [[hi, hi], [lo, hi], [lo, lo]]) { P.spirits = []; const u = at(P, 'BS30-046', 1); u.exhausted = true; O.deck = [...L.map(i => mkInst(i)), ...cards(3)]; const b0 = bpOf(u); G.attacker = put(O, plain); G.blocker = u; await fireFx(P, 'BLOCKS', u, { blocker: u }); out.push([bpOf(u) - b0, u.exhausted, O.deck.length]); } return out;`, [[0, true, 3], [5000, true, 3], [10000, false, 3]]);
T('KW12 Trigger Counter (SD28-013): pays its cost and guards a Green hit; a Red hit or no cores leave it in the Hand', `
  const g = def({ color: 'green', cost: 1 }), r = def({ color: 'red', cost: 1 }), out = [];
  for (const [i, n] of [[r, 5], [g, 0], [g, 5]]) { P.spirits = []; O.spirits = []; const u = at(P, 'BS30-046', 1); O.hand = cards(1, 'SD28-013'); O.reserve.n = n; O.reserve.soul = false; O.trash = []; O.deck = [mkInst(i), mkInst(def({ cost: 9 })), ...cards(2)]; const b0 = bpOf(u); G.attacker = put(O, plain); G.blocker = u; await fireFx(P, 'BLOCKS', u, { blocker: u }); out.push([bpOf(u) - b0, O.hand.length, n - O.reserve.n]); } return out;`, [[5000, 1, 0], [5000, 1, 0], [0, 0, 2]]);
T('KW13 Zero Counter (BS44-096): answers a free summon before its When Summoned effect and returns for 1; a paid summon or a Burst summon does not wake it', `
  const s = def({ cost: 1, effects: [] }), out = []; const go = async f => { P.spirits = []; P.hand = cards(1, s); P.reserve.n = 6; O.hand = cards(1, 'BS44-096'); O.reserve.n = 1; O.reserve.soul = false; O.trash = []; await f(P.hand[0]); out.push([on(P), O.hand.length, O.reserve.n]); };
  await go(i => summonFree(P, i)); await go(i => summonPaid(P, i)); await go(async i => { FX_CUR = { p: P, opp: O, src: i, burst: true, ctx: {} }; await summonFree(P, i); FX_CUR = null; }); return out;`, [[0, 1, 0], [1, 1, 1], [1, 1, 1]]);
T('KW14 Summon Bolt (BS27-041): at the end of its battle it is destroyed for a cost 3/4 Spirit of the same family; no such card, it stays', `
  const k = def({ cost: 4, families: ['Fighting Spirit'] }), x = def({ cost: 4 }), a = at(P, 'BS27-041', 1); P.hand = cards(1, x); G.battleNo = 1; await attack(a); await endOfBattle(); const no = P.spirits.includes(a); P.hand = cards(1, k); G.battleNo = 2; await attack(a); await endOfBattle(); return [no, P.spirits.map(s => s.id === k)];`, [true, [true]]);
T('KW15 Armed Intervention (CB13-041): 4 minus up to three Blue symbols; summoned that way it destroys a second Spirit', `
  const me = mkInst('CB13-041'), a = CARDS['CB13-041'].effects[0].actions[0], c = { p: P, opp: O, src: me, ctx: {} }; P.hand = [me]; const n0 = FX_ACTIONS.SUMMON_THIS.costN(c, a); put(P, def({ color: 'blue' })); const n1 = FX_ACTIONS.SUMMON_THIS.costN(c, a);
  const e5 = def({ cost: 5 }), e3 = def({ cost: 3 }); put(O, e5); put(O, e3); P.reserve.n = 5; await runActions(c, CARDS['CB13-041'].effects[0], 'ACTIVATE'); const armed = on(O);
  put(O, e5); put(O, e3); const m2 = mkInst('CB13-041'); P.hand = [m2]; P.reserve.n = 9; await summonPaid(P, m2); return [n0, n1, armed, on(O)];`, [4, 3, 0, 1]);
T('KW16 Unsheathe (BS23-002): a BP win while attacking summons an Exalted Sword Brave that fits; a win as blocker does not', `
  const br = Object.keys(CARDS).find(i => CARDS[i].type === 'Brave' && (CARDS[i].families || []).includes('Exalted Sword') && !(CARDS[i].effects || []).length && braveFits(mkInst(i), mkInst('BS23-002'))), a = at(P, 'BS23-002', 1); P.hand = cards(1, br); P.reserve.n = 3; G.attacker = put(O, plain); G.blocker = a; await fireFx(P, 'BATTLE_WIN', a, {}); const no = P.hand.length; G.attacker = a; G.blocker = null; await fireFx(P, 'BATTLE_WIN', a, { attacker: a }); return [!!br, no, P.hand.length];`, [true, 1, 0]);
T('KW17 Excite (BS64-033): a Zero Contract Spirit hits the Life with 3 counters: one copy returns from the Trash; with 2 counters or another Spirit none', `
  const z = def({ families: ['Zero Contract'] }), out = [], s = put(P, z), o = put(P, plain); for (const [x, n] of [[s, 2], [o, 3], [s, 3]]) { P.hand = []; P.trash = cards(2, 'BS64-033'); P.count = n; await fireFx(P, 'ALLY_LIFE_HIT', null, { subject: x, attacker: x, n: 1 }); out.push(P.hand.length); } return out;`, [0, 0, 1]);
T('KW18 Appeal (SD50-010 Lv2): the Soul Core to the Trash sends an opposing Life to the Reserve; without it the Life stays', `
  const a = at(P, 'SD50-010', 2), n = O.life; await attack(a); const no = O.life; a.soul = true; P.reserve.soul = false; await attack(a); return [n - no, n - O.life, P.trashCores.soul];`, [0, 1, true]);
const VR = `const vr = def({ name: 'The PartnerBurai Vrick', families: ['Steel Contract', 'Silver Zero'] });`, LR = `const lr = def({ name: 'The PartnerLion Raon' });`;
T('KW19 Load (BS63-042): a card from the decktop goes face-down under Vrick, on the Field or in the Soul State; without Vrick the Deck stays', `${VR}
  const go = async () => { const a = at(P, 'BS63-042', 1); await fireFx(P, 'SUMMONED', a, {}); return P.deck.length; }; const none = await go(); const v = put(P, vr); const field = [await go(), v.fd.length];
  P.spirits = []; v.fd = []; v.inSoulState = true; P.soulState = [v]; const soul = [await go(), v.fd.length]; return [none, field, soul, P.count];`, [20, [19, 1], [18, 1], 3]);
T('KW20 face-down cards go to the Trash when the card leaves the Field and stay under a card that enters the Soul State', `${VR}
  const a = put(P, plain), b = put(P, vr); CARDS[vr].contract = true; a.fd = cards(2); b.fd = cards(1); await kill(P, a); const n = P.trash.length; await kill(P, b); return [n, P.trash.length, P.soulState.length, (P.soulState[0] || b).fd.length];`, [3, 3, 1, 1]);
T('KW21 Fast Draw (BS63-086): discarding one face-down card gives the Life limit and the discarded copy comes to the Hand; without one no limit', `${VR}
  put(O, plain); await cast('BS63-086', 'flash'); const no = [on(O), !!P.lifeLim, O.deck.length]; const v = put(P, vr); v.fd = cards(1, 'BS63-086'); put(O, plain); await cast('BS63-086', 'flash');
  return [no, on(O), v.fd.length, P.lifeLim && P.lifeLim.left, P.hand.map(h => h.id)];`, [[0, false, 21], 0, 0, 1, ['BS63-086']]);
T('KW22 "Your Life can only be reduced by one this turn" (BS33-079): one more after it, attacks and effects together; only when the Soul Core paid', `
  const m = mkInst('BS33-079'), e = CARDS['BS33-079'].magic, c = s => { m.soulPaid = s; return { p: P, opp: O, src: m, ctx: { selfInst: m } }; }, n = P.life; await runActions(c(false), e, 'MAGIC'); const no = !!P.lifeLim; lifeTake(P, 1, 'reserve');
  await runActions(c(true), e, 'MAGIC'); const x = lifeTake(P, 2, 'reserve'), y = lifeTake(P, 1, 'reserve'), z = n - P.life; G.turnNo++; lifeTake(P, 1, 'reserve'); return [no, z, n - P.life];`, [false, 2, 3]);
T('KW23 Poison Blade (BS27-010): the opposing decktop goes under an opposing Spirit and to the opposing Trash when it leaves; no Spirit, no card', `
  const a = at(P, 'BS27-010', 1); await attack(a); const none = O.deck.length; const s = put(O, plain); await attack(a); const r = [O.deck.length, s.fd.length, O.trash.length]; await kill(O, s); return [none, r, O.trash.length];`, [20, [19, 1, 0], 2]);
T('KW24 Bunshin (BS23-025): the decktop becomes a Green 3000 BP Spirit with a core from the Reserve and goes to the Trash when it leaves; without a core nothing happens', `
  const a = at(P, 'BS23-025', 1); P.reserve.soul = false; await fireFx(P, 'SUMMONED', a, {}); const none = [on(P), P.deck.length]; P.reserve.n = 2; await fireFx(P, 'SUMMONED', a, {}); const b = P.spirits[1];
  const r = [P.deck.length, bpOf(b), CARDS[b.id].families[0], b.cores, P.reserve.n]; const inv = checkInvariants && 1; await kill(P, b); return [none, r, P.trash.length, P.hand.length, on(P)];`, [[1, 20], [19, 3000, 'Bunshin', 1, 1], 1, 0, 1]);
T('KW25 All For One (BS63-073): Raon can block while exhausted, also as the card under an Advent, only while the holder is there and in the opposing Attack Step', `${LR}
  const h = at(P, 'BS63-073', 1), r = put(P, lr), o = put(P, plain); const u = put(P, plain); u.under = [mkInst(lr)]; u.caSrc = u.under[0]; for (const s of [h, r, o, u]) s.exhausted = true; const q = () => [h, r, o, u].map(s => flagActive(P, 'BLOCK_EXHAUSTED', s));
  G.step = STEPS.indexOf('ATTACK'); G.active = 'opponent'; const a = q(); G.active = 'player'; const own = q(); G.active = 'opponent'; P.spirits = [r, o, u]; return [a, own, q()];`, [[true, true, false, true], [false, false, false, false], [false, false, false, false]]);
T('KW26 AFO holder (BS63-073): by exhausting it Raon comes from the Soul State; an exhausted one can not', `${LR}
  const h = at(P, 'BS63-073', 1), v = mkInst(lr), e = CARDS['BS63-073'].effects[1], c = { p: P, opp: O, src: h, ctx: {} }; v.inSoulState = true; P.soulState = [v]; P.reserve.n = 1; h.exhausted = true; const no = fxCan(c, e); h.exhausted = false; const yes = fxCan(c, e); await runActions(c, e, 'ACTIVATE'); return [no, yes, h.exhausted, on(P), P.soulState.length];`, [false, true, true, 2, 0]);
T('KW27 Ultimate Hand (BS28-058): a Green Burst is activated from the Hand, once per turn, also under "can not activate Bursts"; not another colour, not at another moment', `
  const g = def({ color: 'green', burst: { when: 'OPP_ATTACK', actions: [{ do: 'DRAW', n: 1 }] } }), r = def({ color: 'red', burst: { when: 'OPP_ATTACK', actions: [{ do: 'DRAW', n: 1 }] } }), s = put(O, plain), t = async (id, w = 'OPP_ATTACK') => { P.hand = cards(1, id); await maybeBurst(P, w, { attacker: s }); await flushBursts(); return P.hand.some(h => h.id === id); };
  const alone = await t(g); at(P, 'BS28-058', 1); const red = await t(r), when = await t(g, 'LIFE_DECREASE'); G.noBurst = P.key; const ok = await t(g), again = await t(g); return [alone, red, when, ok, again];`, [true, true, true, false, true]);
T('KW28 Kagemusha (BS32-031): summoned when the Spirit with the Soul Core is targeted and takes the effect; a Spirit without it is not protected', `
  const go = async soul => { O.spirits = []; const s = put(O, plain); s.soul = soul; O.hand = cards(1, 'BS32-031'); O.reserve.n = 9; const x = mkInst(plain); await runActions({ p: P, opp: O, src: x, ctx: {} }, { actions: [{ do: 'DESTROY', match: { type: 'Spirit' } }] }, 'ATTACKS'); return [O.spirits.includes(s), O.hand.length]; }; return [await go(false), await go(true), on(O)];`, [[false, 1], [true, 0], 1]);
T('KW29 Kagemusha against "all": only the summoned Spirit is reached', `
  const s = put(O, plain), t = put(O, plain); s.soul = true; O.hand = cards(1, 'BS32-031'); O.reserve.n = 9; await runActions({ p: P, opp: O, src: mkInst(plain), ctx: {} }, { actions: [{ do: 'EXHAUST_ALL_OPP' }] }, 'ATTACKS'); return O.spirits.map(x => x.exhausted).concat(!!G.kageOnly);`, [false, false, true, false]);
T('KW30 Showdown (BS33-004): the lower BP is destroyed, on a win no Cost 4 or less Spirit can be summoned this turn; a tie destroys both without the lock', `
  const lo = def({ bp: 1000 }), eq = def({ bp: CARDS['BS33-004'].levels[0].bp }), c4 = def({ cost: 4 }), c5 = def({ cost: 5 }), go = async id => { P.spirits = []; O.spirits = []; O.sumLock = null; const a = at(P, 'BS33-004', 1); put(O, id); G.active = 'opponent'; await fireFx(P, 'OPP_START_STEP', null, {}); return [on(P), on(O), summonOK(O, CARDS[c4]), summonOK(O, CARDS[c5])]; }; return [await go(eq), await go(lo)];`, [[0, 0, true, true], [1, 0, false, true]]);
T('KW31 Dispersion (BS30-027 Lv2): while it battles a Magic for one target takes two; outside its battle or at Lv1 one', `
  const mag = def({ type: 'Magic', magic: { timing: ['FLASH'], effect: 'ACTIONS', value: 0, actions: [{ do: 'EXHAUST_OPP', n: 1 }] } }); const go = async (lv, fight) => { P.spirits = []; O.spirits = []; for (let i = 0; i < 3; i++) put(O, plain); const a = at(P, 'BS30-027', lv); G.attacker = fight ? a : null; await cast(mag, 'flash'); return O.spirits.filter(s => s.exhausted).length; }; return [await go(1, true), await go(2, false), await go(2, true)];`, [1, 1, 2]);
T('KW32 Equip (SD52-006): changes places with the attacking Strike Gundam, refreshed, once per turn; another attacker is no target', `
  const sg = def({ name: 'Strike Gundam' }), o = put(P, plain); P.hand = cards(1, 'SD52-006'); const go = async s => { s.exhausted = true; G.step = STEPS.indexOf('ATTACK'); G.attacker = s; await fireFx(P, 'ALLY_ATTACKS', null, { attacker: s, subject: s }); return P.hand.map(h => h.id === 'SD52-006'); };
  const no = await go(o), a = put(P, sg, 2), yes = await go(a), e = P.spirits.find(s => s.id === 'SD52-006'); P.hand = cards(1, 'SD52-006'); const twice = await go(put(P, sg)); return [no, yes, e.exhausted, e.cores, twice];`, [[true], [false], false, 2, [true]]);
T('KW33 NT-D (CB13-017): with a two-symbol Spirit on any Field it changes places with a Destroy Mode card; without one it can not', `
  const e = CARDS['CB13-017'].effects[0], a = at(P, 'CB13-017', 2), c = { p: P, opp: O, src: a, ctx: {} }, one = !!fxIf(P, O, e.if, {}); P.hand = cards(1, 'CB13-019'); put(O, def({ symbols: 2 })); const two = !!fxIf(P, O, e.if, {}); a.exhausted = true; await runActions(c, e, 'ACTIVATE'); return [one, two, P.spirits.map(s => s.id), P.hand.map(h => h.id), P.spirits[0].exhausted];`, [false, true, ['CB13-019'], ['CB13-017'], false]);
