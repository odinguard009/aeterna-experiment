// 2026-12-23: first cards written from tools/card_worksheet.py. One behaviour check per card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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

test('CB24-033 sends a core to the Void at LV3 only, never to the Reserve', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB24-033', 6), t = put(O, vanilla, 5); O.reserve.n = 0; const v = O.void; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([t.cores, O.reserve.n, O.void - v]);`), [4, 0, 1]);
  assert.deepEqual(await run(`const me = put(P, 'CB24-033', 1), t = put(O, vanilla, 5); await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([t.cores]);`), [5]);
});
test('BSC42-010 gives every own Spirit +1000 for each Spirit', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-010', 1); const a = bpOf(me); put(P, vanilla, 1); return JSON.stringify([a - CARDS['BSC42-010'].levels[0].bp, bpOf(me) - a]);`), [1000, 1000]);
});
test('CB28-015 burst destroys up to four 12000 BP or less and draws two', async () => {
  assert.deepEqual(await run(`put(O, vanilla, 1); put(O, vanilla, 1); const h = P.hand.length; const a = CARDS['CB28-015'].burst.actions[1]; await FX_ACTIONS.DESTROY.run({ p: P, opp: O, src: mkInst('CB28-015'), ctx: {} }, a); return JSON.stringify([O.spirits.length, P.hand.length - h]);`), [0, 2]);
});
test('BSC42-084 discards the Hand and draws one per opposing card', async () => {
  assert.deepEqual(await run(`const m = CARDS['BSC42-084'].magic.by.MAIN.actions; P.hand = [mkInst(vanilla)]; O.hand = [mkInst(vanilla), mkInst(vanilla), mkInst(vanilla)]; for (const a of m) await FX_ACTIONS[a.do].run({ p: P, opp: O, src: mkInst('BSC42-084'), ctx: {} }, a); return JSON.stringify([P.hand.length, P.trash.filter(c => c.id === vanilla).length >= 1]);`), [3, true]);
});
test('CB34-033 exhausts normally, heavily only at six counters', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB34-033', 3), t = put(O, vanilla, 1); P.count = 0; await fireFx(P, 'ATTACKS', me, { attacker: me }); const a = [t.exhausted, !!t.heavy]; const u = put(O, vanilla, 1); O.spirits = [u]; P.count = 6; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([a, !!u.heavy]);`), [[true, false], true]);
});
test('BSC47-RV001 draws once a turn for a Cost 4 Yomi, cores itself for Kamiumi, not for others', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC47-RV001', 1); const q = n => Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].name.includes(n) && CARDS[k].cost >= 4 && k !== 'BSC47-RV001' && !(CARDS[k].effects || []).length);
    const ev = async id => { const x = put(P, id, 8), h = P.hand.length, c = me.cores; P.deck.push(mkInst(vanilla), mkInst(vanilla)); await fireFx(P, 'SUMMONED', x, {}); return [P.hand.length - h, me.cores - c]; };
    return JSON.stringify([await ev(vanilla), await ev(q('Yomi')), await ev(q('Yomi')), await ev(q('Kamiumi'))]);`), [[0, 0], [1, 0], [0, 0], [0, 1]]);
});
test('CB29-010 puts a core on itself when summoned', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB29-010', 1); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([me.cores]);`), [2]);
});
test('CB30-039 counts up and refreshes at the End Step', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB30-039', 3); me.exhausted = true; P.count = 0; await fireFx(P, 'SUMMONED', me, {}); await fireFx(P, 'END_STEP', me, {}); return JSON.stringify([P.count, me.exhausted]);`), [1, false]);
});
test('CB30-039 returns the Spirit only with a DGP and after a Nexus returned', async () => {
  const setup = (dgp, nex) => `const me = put(P, 'CB30-039', 3); const d = Object.keys(CARDS).find(k => CARDS[k].name.includes('DGP')); ${dgp ? 'put(P, d, 3);' : ''} const n = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && !(CARDS[k].effects || []).length); ${nex ? "O.nexus = [Object.assign(mkInst(n), { cores: 0 })];" : ''} put(O, vanilla, 1); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.nexus.length, O.spirits.length]);`;
  assert.deepEqual(await run(setup(false, true)), [1, 1]);
  assert.deepEqual(await run(setup(true, false)), [0, 1]);
  assert.deepEqual(await run(setup(true, true)), [0, 0]);
});
test('CB29-010 bounces only while braved', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB29-010', 3); put(O, vanilla, 1); await fireFx(P, 'ATTACKS', me, { attacker: me }); const a = O.spirits.length, c = me.cores; const br = Object.keys(CARDS).find(k => CARDS[k].type === 'Brave'); me.brave = mkInst(br); await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([a, O.spirits.length, me.cores - c]);`), [1, 0, 1]);
});
test('OPP_CORES_TO_RESERVE rejects toVoid with allTargets', async () => {
  assert.deepEqual(await run(`const a = { do: 'OPP_CORES_TO_RESERVE', allTargets: true, each: 1, toVoid: true }; return JSON.stringify([!!FX_ACTIONS.OPP_CORES_TO_RESERVE.chk(a)]);`), [false]);
});

test('BSC45-015 takes a core only when a Life is three or less', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC45-015', 3), t = put(O, vanilla, 5); G.turn = P.key; const go = async () => { await fireFx(P, 'ATTACKS', me, { attacker: me }); return t.cores; }; const fam = put(P, 'BSC45-015', 3); P.life = 5; O.life = 5; await fireFx(P, 'ALLY_ATTACKS', fam, { attacker: fam }); const a = t.cores; P.life = 3; await fireFx(P, 'ALLY_ATTACKS', fam, { attacker: fam }); return JSON.stringify([a, t.cores < 5]);`), [5, true]);
});
test('BSC48-001 draws two only with the Soul Core and a small Hand', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC48-001', 4); P.hand = []; await fireFx(P, 'ATTACKS', me, { attacker: me }); const a = P.hand.length; me.soul = true; await fireFx(P, 'ATTACKS', me, { attacker: me }); return JSON.stringify([a, P.hand.length]);`), [0, 2]);
});
test('BSC40-057 bounces by exhausting itself, only in the Attack Step', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC40-057', 2); P.spirits = []; P.nexus = [me]; put(O, vanilla, 1); G.step = 1; const a = activatable(P, me, 'FLASH').length; G.step = STEPS.indexOf('ATTACK'); return JSON.stringify([a, activatable(P, me, 'FLASH').length]);`), [0, 1]);
});
test('CBX01-002 puts cores on the Trash and another Compass card', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CBX01-002', 3); const id = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && (CARDS[k].families || []).includes('Compass') && k !== 'CBX01-002'); const o = put(P, id, 1); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([me.cores, o.cores]);`), [3, 2]);
});
test('BSC45-087 refreshes its Spirits at your End Step', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC45-087', 2); const s = put(P, vanilla, 1); s.exhausted = true; await fireFx(P, 'END_STEP', me, {}); return JSON.stringify([s.exhausted]);`), [false]);
});
test('BSC49-076 purple attack takes a core, other colours do not', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC49-076', 2); const by = col => Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !CARDS[k].colors && CARDS[k].symbol === col && !(CARDS[k].effects || []).length); const t = put(O, vanilla, 5); const red = put(P, by('red'), 1); await fireFx(P, 'ALLY_ATTACKS', red, { attacker: red }); const a = t.cores; const pu = put(P, by('purple'), 1); await fireFx(P, 'ALLY_ATTACKS', pu, { attacker: pu }); return JSON.stringify([a, t.cores]);`), [5, 4]);
});
test('BSC42-062 discards one opposing deck card when summoned', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-062', 1); const n = O.deck.length; await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([n - O.deck.length]);`), [1]);
});
test('BSC42-053 draws when a Cost 2 ally dies, not a Cost 3 one', async () => {
  assert.deepEqual(await run(`put(P, 'BSC42-053', 1); const by = n => Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost === n && !(CARDS[k].effects || []).length); const die = async n => { const x = mkInst(by(n)), h = P.hand.length; P.deck.push(mkInst(vanilla)); await fireFx(P, 'ALLY_DIED', null, { subject: x }); return P.hand.length - h; }; return JSON.stringify([await die(3), await die(2)]);`), [0, 1]);
});
test('BSC42-034 stops opposing Bursts only for a 7000 BP attacker', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-034', 3); const e = CARDS['BSC42-034'].effects.find(x => x.flag === 'NO_OPP_BURST'); const small = put(P, vanilla, 1); return JSON.stringify([fxMatch(CARDS[small.id], e.match, small), e.match.bpGe]);`), [false, 7000]);
});
test('BS69-079 deploys a Primordial Nexus only with Contractor Gaia', async () => {
  const go = gaia => `const n = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && (CARDS[k].families || []).includes('Primordial')); const g = Object.keys(CARDS).find(k => CARDS[k].name.includes('Contractor Gaia') && CARDS[k].type !== 'Magic'); ${gaia ? 'put(P, g, 5);' : ''} P.hand = [mkInst(n)]; const src = mkInst('BS69-079'); for (const a of CARDS['BS69-079'].magic.by.MAIN.actions.slice(1)) { const ctx = {}; if (fxIf(P, O, a.if, ctx)) await FX_ACTIONS[a.do].run({ p: P, opp: O, src, ctx }, a); } return JSON.stringify([P.nexus.length]);`;
  assert.deepEqual(await run(go(false)), [0]);
  assert.deepEqual(await run(go(true)), [1]);
});
test('BSC42-034 matches a 7000 BP attacker', async () => {
  assert.deepEqual(await run(`const me = put(P, 'BSC42-034', 3); const e = CARDS['BSC42-034'].effects.find(x => x.flag === 'NO_OPP_BURST'); return JSON.stringify([fxMatch(CARDS[me.id], e.match, me)]);`), [true]);
});
test('no complete Spirit or Nexus names a level it does not have', () => {
  // Gecko-Golem and The HellsoilKnight Corps print [LV3] on a two-level card (checked on the wiki).
  const dir = new URL('../../data/cards/', import.meta.url), bad = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) for (const c of JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))) {
    if (!['Spirit', 'Nexus'].includes(c.type) || !c.fxComplete) continue;
    const m = [...(c.text || '').matchAll(/\[LV(\d)\]/g)].map(x => +x[1]);
    if (m.length && Math.max(...m) > (c.levels || []).length) bad.push(c.id);
  }
  assert.deepEqual(bad.sort(), ['BS25-044', 'BS38-013']);
});
