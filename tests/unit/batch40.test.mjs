// Batch trial (2026-12-23): one behaviour check per card written from a draft.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ format: 'eternal', fixtures: true });
const run = async code => {
  E.testSetup();
  return JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = 'player';
    const vanilla = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && CARDS[k].levels[0].cores === 1 && CARDS[k].levels[0].bp <= 3000 && CARDS[k].cost <= 2);
    const put = (p, id, cores) => { const x = mkInst(id); x.cores = cores; p.spirits.push(x); return x; };
    ${code} })()`));
};
const t = (name, code, want) => test(name, async () => assert.deepEqual(await run(code), want));
const fire = (id, cores) => `const me = put(P, '${id}', ${cores});`;
const room = `for (let i = 0; i < 10; i++) P.deck.push(mkInst(vanilla));`;
const pickId = expr => `Object.keys(CARDS).find(k => ${expr})`;

t('BSC43-012 gives a core when summoned', `${fire('BSC43-012', 1)} await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([me.cores]);`, [2]);
t('CB34-RV011 draws two by discarding a named card, nothing without one', `const me = mkInst('CB34-RV011'); P.nexus.push(me); ${room} P.hand = [mkInst(vanilla)]; await fireFx(P, 'DRAW_STEP', me, {}); const a = P.hand.length;
  P.hand = [mkInst(${pickId("CARDS[k].name.includes('Faiz')")})]; await fireFx(P, 'DRAW_STEP', me, {}); return JSON.stringify([a, P.hand.length]);`, [1, 2]);
t('CB23-057 main adds one red card and trashes the other', `const red = ${pickId("CARDS[k].symbol === 'red' && CARDS[k].type === 'Spirit'")}; P.hand = []; P.deck = [mkInst(red), mkInst(red)]; P.trash = [];
  await runActions({ p: P, opp: O, src: mkInst('CB23-057'), ctx: {} }, CARDS['CB23-057'].magic.by.MAIN); return JSON.stringify([P.hand.length, P.trash.length]);`, [1, 1]);
t('CB34-031 counts and gives one core; +5000 while attacking at LV2', `${fire('CB34-031', 3)} const c = P.count; await fireFx(P, 'SUMMONED', me, {}); const n = me.cores; const a = bpOf(me); G.attacker = me; return JSON.stringify([P.count - c, n, bpOf(me) - a]);`, [1, 4, 5000]);
t('BSC42-029 refreshes when the opposing Hand grows', `${fire('BSC42-029', 1)} me.exhausted = true; await fireFx(P, 'OPP_HAND_UP', me, {}); return JSON.stringify([me.exhausted]);`, [false]);
t('BSC42-044 is unaffected by opposing red, not by opposing green', `${fire('BSC42-044', 1)} const f = c => !!fxImmune(P, me, { p: O, src: mkInst(${pickId("CARDS[k].symbol === c && CARDS[k].type === 'Spirit'")}) }); return JSON.stringify([f('red'), f('green')]);`, [true, false]);
t('BSC42-045 exhausts and gains two cores once when blocked', `${fire('BSC42-045', 1)} const a = put(O, vanilla, 1), b = put(O, vanilla, 1); for (let i = 0; i < 2; i++) await fireFx(P, 'ALLY_BLOCKED', me, { attacker: me, blocker: a }); return JSON.stringify([me.cores, [a, b].filter(x => x.exhausted).length]);`, [3, 1]);
t('BSC45-032 gives your Spirits +5000 when destroyed at LV2', `const o = put(P, vanilla, 1), me = mkInst('BSC45-032'); me.cores = CARDS['BSC45-032'].levels[1].cores; me.lostLv = lvIndex(me); P.trash.push(me); const a = bpOf(o); await fireFx(P, 'DESTROYED', me, {}); return JSON.stringify([bpOf(o) - a]);`, [5000]);
t('CB34-032 counts and exhausts only once per turn', `${fire('CB34-032', 1)} const a = put(O, vanilla, 1), b = put(O, vanilla, 1); const c = P.count; await fireFx(P, 'SUMMONED', me, {}); await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([P.count - c, [a, b].filter(x => x.exhausted).length]);`, [1, 1]);
t('BSC49-024 gains a core when summoned', `${fire('BSC49-024', 1)} const all = () => me.cores + reserveTotal(P), n = all(); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([all() - n]);`, [1]);
t('BSC43-058 takes one Hyakka Ryouran Spirit and returns the rest to the top', `${fire('BSC43-058', 1)} P.hand = []; P.deck = [mkInst(${pickId("CARDS[k].type === 'Spirit' && cardTeams(CARDS[k]).includes('Hyakka Ryouran')")}), mkInst(vanilla)]; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([P.hand.length, P.deck.length]);`, [1, 1]);
t('BSC46-023 sends two cores and draws for the depleted Spirit', `${fire('BSC46-023', 1)} ${room} put(O, vanilla, 2); const h = P.hand.length; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.spirits.length, P.hand.length - h]);`, [0, 1]);

const acc = id => `await runActions({ p: P, opp: O, src: mkInst('${id}'), ctx: {} }, CARDS['${id}'].effects.find(e => e.trigger === 'ACCEL'));`;
t('CB28-004 counts, adds a Godzilla and refreshes only with four counters', `${fire('CB28-004', 3)} me.exhausted = true; P.count = 0; ${room} await fireFx(P, 'ATTACKS', me, { attacker: me }); const a = me.exhausted; P.count = 4; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([a, me.exhausted]);`, [true, false]);
t('CB28-RV019 gives a core when your white Spirit blocks in the opposing Attack Step', `const me = mkInst('CB28-RV019'); me.cores = 1; P.nexus.push(me); const w = put(P, ${pickId("CARDS[k].symbol === 'white' && CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length")}, 1); G.active = 'opponent'; G.step = STEPS.indexOf('ATTACK'); const a = w.cores; await fireFx(P, 'ALLY_BLOCKS', w, { subject: w, blocker: w, attacker: put(O, vanilla, 1) }); return JSON.stringify([w.cores - a]);`, [1]);
t('BSC45-005 Accel destroys a Nexus', `const n = mkInst('CB28-RV019'); n.cores = 0; O.nexus.push(n); ${acc('BSC45-005')} return JSON.stringify([O.nexus.length]);`, [0]);
t('BSC45-031 puts a core to the Trash when attacking at LV2', `${fire('BSC45-031', 3)} const a = P.trashCores.n; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([P.trashCores.n - a]);`, [1]);
t('BSC45-046 Accel returns an opposing Spirit; a BP win gives a core and refreshes', `put(O, vanilla, 1); ${acc('BSC45-046')} ${fire('BSC45-046', 1)} me.exhausted = true; G.step = STEPS.indexOf('ATTACK'); await fireFx(P, 'BATTLE_WIN', me, {}); return JSON.stringify([O.spirits.length, me.cores, me.exhausted]);`, [0, 2, false]);
t('BSC45-047 gains a core when blocking in the opposing Attack Step only', `${fire('BSC45-047', 3)} G.active = 'player'; await fireFx(P, 'BLOCKS', me, {}); const a = me.cores; G.active = 'opponent'; G.step = STEPS.indexOf('ATTACK'); await fireFx(P, 'BLOCKS', me, {}); return JSON.stringify([a, me.cores]);`, [3, 4]);
t('BSC46-RV010 destroys a Spirit brought to 0 BP', `${fire('BSC46-RV010', 1)} put(O, ${pickId("CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && CARDS[k].levels[0].cores === 1 && CARDS[k].levels[0].bp <= 3000")}, 1); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.spirits.length]);`, [0]);
t('BSC49-007 destroys a small Spirit and draws two', `${fire('BSC49-007', 1)} ${room} put(O, vanilla, 1); const h = P.hand.length; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.spirits.length, P.hand.length - h]);`, [0, 2]);
t('BSC49-058 returns an Astral Soul Spirit card from the Trash', `${fire('BSC49-058', 1)} P.hand = []; P.trash = [mkInst(${pickId("CARDS[k].type === 'Spirit' && (CARDS[k].families || []).includes('Astral Soul')")})]; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([P.hand.length, P.trash.length]);`, [1, 0]);
t('BSC49-002 draws and gains +3000 when it attacks', `${fire('BSC49-002', 1)} ${room} const h = P.hand.length, a = bpOf(me); G.attacker = me; await fireFx(P, 'ATTACKS', me, {}); return JSON.stringify([P.hand.length - h, bpOf(me) - a]);`, [1, 3000]);
t('BS77-020 bottoms an exhausted cheap Spirit, not a refreshed one', `${fire('BS77-020', 3)} const a = put(O, vanilla, 1), b = put(O, vanilla, 1); a.exhausted = true; await fireFx(P, 'ATTACKS', me, {}); return JSON.stringify([O.spirits.includes(a), O.spirits.includes(b)]);`, [false, true]);
t('CB26-001 cores itself and a named Spirit, not another', `${fire('CB26-001', 1)} const w = put(P, ${pickId("CARDS[k].name.includes('WILD TIGER') && CARDS[k].type === 'Spirit'")}, 1), o = put(P, vanilla, 1); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([me.cores, w.cores, o.cores]);`, [2, 2, 1]);
t('CB25-026 refreshes a Flash Spirit only in an Attack Step', `${fire('CB25-026', 1)} const f = put(P, ${pickId("(CARDS[k].families || []).includes('Flash') && CARDS[k].type === 'Spirit' && k !== 'CB25-026'")}, 1); f.exhausted = true; G.step = 3; await fireFx(P, 'SUMMONED', me, {}); const a = f.exhausted; G.step = 5; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([a, f.exhausted]);`, [true, false]);
t('BSC46-025 cores a Spirit only when nothing could be destroyed', `${fire('BSC46-025', 1)} const n = () => P.spirits.reduce((s, x) => s + x.cores, 0); put(O, vanilla, 1); const a = n(); await fireFx(P, 'SUMMONED', me, {}); const b = n(); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.spirits.length, b - a, n() - b]);`, [0, 0, 1]);
const accel = id => `const c = { p: P, opp: O, src: mkInst('${id}'), ctx: {} }, e = CARDS['${id}'].effects.find(x => x.trigger === 'ACCEL');`;
t('BSC45-074 Accel draws three and discards two', `${accel('BSC45-074')} ${room} P.hand = []; await runActions(c, e); return JSON.stringify([P.hand.length]);`, [1]);
t('BSC45-008 Accel destroys a small Spirit, not a big one', `${accel('BSC45-008')} const small = put(O, vanilla, 1), big = put(O, ${pickId("CARDS[k].type === 'Spirit' && CARDS[k].levels[0].bp >= 7000 && !(CARDS[k].effects || []).length")}, 1); await runActions(c, e); return JSON.stringify([O.spirits.includes(small), O.spirits.includes(big)]);`, [false, true]);
t('BSC49-044 Accel destroys a Cost 3 Spirit, not a Cost 1 one; also red', `${accel('BSC49-044')} const of = n => ${pickId("CARDS[k].type === 'Spirit' && CARDS[k].cost === n && !(CARDS[k].effects || []).length")}; const a = put(O, of(3), 1), b = put(O, of(1), 1); await runActions(c, e); const me = put(P, 'BSC49-044', 1); return JSON.stringify([O.spirits.includes(a), O.spirits.includes(b), alsoTreated(me, 'color').includes('red')]);`, [false, true, true]);
