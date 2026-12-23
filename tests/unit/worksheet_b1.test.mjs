// 2026-12-23: first cards written from tools/card_worksheet.py. One behaviour check per card.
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

test('CB28-RV005 destroys three opposing small Spirits', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB28-RV005', 1); for (let i = 0; i < 4; i++) put(O, vanilla, 1); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.spirits.length]);`), [1]);
});
test('CB28-RV013: +5000 only while blocking; blocks while exhausted only in the opposing Attack Step', async () => {
  const r = await run(`const me = put(P, 'CB28-RV013', 1); const a = bpOf(me); G.blocker = me; const b = bpOf(me); G.blocker = null;
    me.cores = 2; G.step = 4; G.active = 'player'; const c = flagActive(P, 'BLOCK_EXHAUSTED', me); G.active = 'opponent'; G.step = STEPS.indexOf('ATTACK'); const d = flagActive(P, 'BLOCK_EXHAUSTED', me);
    return JSON.stringify([b - a, c, d]);`);
  assert.deepEqual(r, [5000, false, true]);
});
test('CB28-RV011 returns an opposing Spirit when summoned', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB28-RV011', 1); put(O, vanilla, 1); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.spirits.length, O.hand.length > 0]);`), [0, true]);
});
test('CB28-RV004 is also green and draws when attacking at LV2', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB28-RV004', 2); const h = P.hand.length; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([P.hand.length - h, alsoTreated(me, 'color').includes('green')]);`), [1, true]);
});
test('BSC49-056 draws when summoned', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC49-056', 1); const h = P.hand.length; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([P.hand.length - h]);`), [1]);
});
test('BSC45-018 draws when summoned and when destroyed', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC45-018', 1); const h = P.hand.length; await fireFx(P, 'SUMMONED', me, {}); P.spirits = []; me.lostLv = lvIndex(me); P.trash.push(me); await fireFx(P, 'DESTROYED', me, {}); return JSON.stringify([P.hand.length - h]);`), [2]);
});
test('BSC42-055 takes other colours by level', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-055', 1); const a = alsoTreated(me, 'color').slice().sort(); me.cores = 2; return JSON.stringify([a, alsoTreated(me, 'color').slice().sort()]);`), [['purple', 'white'], ['green', 'red']]);
});
test('BSC42-050 draws when destroyed only at LV3', async () => {
  assert.deepEqual(await run(`const out = []; for (const cores of [1, 3]) { const me = mkInst('BSC42-050'); me.cores = cores; me.lostLv = lvIndex(me); P.trash.push(me); const h = P.hand.length; await fireFx(P, 'DESTROYED', me, {}); out.push(P.hand.length - h); } return JSON.stringify(out);`), [0, 1]);
});
test('BSC42-033 exhausts on summon and gains a core when attacking at LV2', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-033', 2), t = put(O, vanilla, 1); await fireFx(P, 'SUMMONED', me, {}); await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([t.exhausted === true, me.cores]);`), [true, 3]);
});
test('BSC42-014 draws when destroyed', async () => {
  assert.deepEqual(await run(`const me = mkInst('BSC42-014'); me.cores = 1; me.lostLv = lvIndex(me); P.trash.push(me); const h = P.hand.length; await fireFx(P, 'DESTROYED', me, {}); return JSON.stringify([P.hand.length - h]);`), [1]);
});
test('BSC49-010 data: immortality costs and leave effect (data check only)', () => {
  const c = E.CARDS['BSC49-010'];
  assert.deepEqual([JSON.parse(JSON.stringify(c.effects.find(e => e.flag === 'IMMORTALITY').costIn)), c.effects.some(e => e.trigger === 'LEAVES')], [[1, 3, 5], true]);
});
test('BSC42-039 data: Accel cost and action (data check only)', () => {
  const a = E.CARDS['BSC42-039'].effects.find(e => e.trigger === 'ACCEL');
  assert.deepEqual([a.cost, a.reduction.white, a.actions[0].do], [3, 2, 'REFRESH_SPIRIT']);
});

test('BSC45-035 gains a core when attacking and exhausts when destroyed at LV2', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC45-035', 1), t = put(O, vanilla, 1); const before = me.cores + P.reserve.n; await fireFx(P, 'ATTACKS', me, { attacker: me }); const c = me.cores + P.reserve.n - before;
    P.spirits = []; me.cores = 2; me.lostLv = lvIndex(me); P.trash.push(me); await fireFx(P, 'DESTROYED', me, {}); return JSON.stringify([c, t.exhausted === true]);`), [1, true]);
});
test('BSC42-043 refreshes after winning a block at LV2', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-043', 2); me.exhausted = true; await fireFx(P, 'BATTLE_WIN', me, { subject: me, attacking: true }); const a = !me.exhausted; await fireFx(P, 'BATTLE_WIN', me, { subject: me, attacking: false }); return JSON.stringify([a, !me.exhausted]);`), [false, true]);
});
test('BSC42-004 cannot block only on the opposing turn', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-004', 1); const a = flagActive(P, 'CANT_BLOCK', me); G.active = 'opponent'; return JSON.stringify([a, flagActive(P, 'CANT_BLOCK', me)]);`), [false, true]);
});
test('BSC49-030 shields the Astral Soul family on the opposing turn only', async () => {
  assert.deepEqual(await run(`put(P, 'BSC49-030', 2); const me = P.spirits[0]; G.active = 'player'; const a = flagActive(P, 'UNAFFECTED', me); G.active = 'opponent'; return JSON.stringify([a, flagActive(P, 'UNAFFECTED', me)]);`), [false, true]);
});
test('BSC42-060 returns a Magic card when summoned', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-060', 1); const m = Object.keys(CARDS).find(k => CARDS[k].type === 'Magic'); P.hand = []; P.trash = [mkInst(m)]; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([P.hand.length, P.trash.length]);`), [1, 0]);
});
test('BSC45-033 Accel returns only an exhausted Spirit', async () => {
  assert.deepEqual(await run(`const a = CARDS['BSC45-033'].effects.find(e => e.trigger === 'ACCEL').actions[0]; const me = mkInst('BSC45-033'); const t = put(O, vanilla, 1);
    const c = { p: P, opp: O, src: me, ctx: {} }; const n0 = FX_ACTIONS.BOUNCE_OPP.cands(c, a).length; t.exhausted = true; return JSON.stringify([n0, FX_ACTIONS.BOUNCE_OPP.cands(c, a).length]);`), [0, 1]);
});
test('BSC42-016 data: attack an exhausted Spirit (data check only)', () => {
  assert.equal(E.CARDS['BSC42-016'].effects.find(e => e.actions?.[0]?.do === 'ATTACK_SPIRIT').actions[0].state, 'exhausted');
});

const named = `const by = n => Object.keys(CARDS).find(k => CARDS[k].name === n && CARDS[k].type === 'Spirit'); const fam = f => Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && (CARDS[k].families || []).includes(f) && !(CARDS[k].effects || []).length);`;
test('CB30-013 summons an El of the Wind from the Trash for one cost', async () => {
  assert.deepEqual(await run(`${named} const me = put(P, 'CB30-013', 1); const id = Object.keys(CARDS).find(k => CARDS[k].name.includes('El of the Wind') && CARDS[k].type === 'Spirit'); P.trash = [mkInst(id)]; P.hand = []; P.reserve.n = 6; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([P.spirits.length, P.trash.some(c => c.id === id)]);`), [2, false]);
});
test('SD70-006 gives +3000 to the S.E.E.S. family on your Attack Step only', async () => {
  assert.deepEqual(await run(`const me = put(P, 'SD70-006', 1); G.step = 1; const a = bpOf(me); G.step = STEPS.indexOf('ATTACK'); return JSON.stringify([bpOf(me) - a]);`), [3000]);
});
test('SD70-002 adds a matching card and discards the rest, never its own name', async () => {
  assert.deepEqual(await run(`const me = put(P, 'SD70-002', 1); P.hand = []; P.trash = []; P.deck = ['SD70-002', 'SD70-006', vanilla].map(mkInst); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([P.hand.map(c => c.id), P.trash.length]);`), [['SD70-006'], 2]);
});
test('BSC43-069 returns a 10th Diva when attacking at LV2', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC43-069', 3); P.hand = []; P.trash = [mkInst('BSC43-069'), mkInst(vanilla)]; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([P.hand.map(c => c.id)]);`), [['BSC43-069']]);
});
test('SD67-RV005 draws then discards, and is at top level only beside an Ultimate', async () => {
  assert.deepEqual(await run(`const me = put(P, 'SD67-RV005', 1); P.hand = []; P.trash = []; await fireFx(P, 'SUMMONED', me, {}); const a = lvNo(me);
    const u = Object.keys(CARDS).find(k => CARDS[k].type === 'Ultimate'); put(P, u, 5); return JSON.stringify([P.trash.length, a, lvNo(me)]);`), [1, 1, 3]);
});
test('BSC45-052 gives white Spirits +3000 at LV2 and not before', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC45-052', 1); const a = bpOf(me); me.cores = 3; const lv = CARDS['BSC45-052'].levels; return JSON.stringify([bpOf(me) - lv[lvIndex(me)].bp, a - lv[0].bp]);`), [3000, 0]);
});
test('CB25-014 destroys a one-core Spirit to draw', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB25-014', 1), t = put(O, vanilla, 1), big = put(O, vanilla, 3); const h = P.hand.length; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([O.spirits.length, P.hand.length - h]);`), [1, 1]);
});
