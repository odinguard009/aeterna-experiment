// Cards an old import had copied from another card of the same name (docs/reports/card-sample-4-2026-12.md), with the four engine pieces they needed, and the Count condition of Rebirth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';

test('C8-01 SELF_SOUL_TO: BSC22-034 pays with the Soul Core on it (to the Trash) and draws two; without the Soul Core on it nothing happens', async () => {
  const r = await run(`const a = at(P, 'BSC22-034', 2); a.cores--; a.soul = true; P.trashCores.soul = false; P.reserve.soul = false; await attack(a); const h = P.hand.length, t = !!P.trashCores.soul, s = !!a.soul;
    const b = at(P, 'BSC22-034', 2); await attack(b); return { h, t, s, h2: P.hand.length };`);
  assert.deepEqual(r, { h: 2, t: true, s: false, h2: 2 });
});

test('C8-02 SELF_SOUL_TO ally / reserve: the Soul Core lands on the other Spirit; with no other Spirit the cost cannot be paid', async () => {
  const r = await run(`const go = async (x, to) => { const c = { p: P, opp: O, src: x, ctx: {} }; await FX_ACTIONS.SELF_SOUL_TO.run(c, { do: 'SELF_SOUL_TO', to }); return c.ctx.did; };
    P.reserve.soul = false; const a = put(P, plain, 1); a.soul = true; const alone = await go(a, 'ally'), b = put(P, plain, 1), ally = await go(a, 'ally'), on1 = !!b.soul, res = await go(b, 'reserve'); return { alone, ally, on1, res, back: !!P.reserve.soul, gone: !b.soul };`);
  assert.deepEqual(r, { alone: false, ally: true, on1: true, res: true, back: true, gone: true });
});

test('C8-03 BSC22-015: after paying, a Spirit with effect text cannot block it, a Spirit without text can', async () => {
  const r = await run(`const me = at(P, 'BSC22-015', 1), v = put(O, plain), t = put(O, def({ text: '[LV1] (When Blocks)\\nDraw a card.', desc: '[LV1] (When Blocks) Draw a card.', effects: [{ trigger: 'BLOCKS', actions: [{ do: 'DRAW', n: 1 }] }] }));
    const can = () => [v, t].map(x => !blockedByMark(me, x)); const before = can(); me.soul = true; await attack(me); return { before, after: can() };`);
  assert.deepEqual(r, { before: [true, true], after: [true, false] });
});

test('C8-04 BSC22-124: the opponent destroys their own Spirit, or their Ultimate when the Soul Core paid; then you destroy yours', async () => {
  const r = await run(`const ult = def({ type: 'Ultimate' }), f = async soulPaid => { P.spirits = []; O.spirits = []; put(P, plain); put(O, plain); put(O, ult); await runActions({ p: P, opp: O, src: Object.assign(mkInst('BSC22-124'), { soulPaid }), ctx: {} }, { actions: CARDS['BSC22-124'].magic.actions || CARDS['BSC22-124'].magic.by.FLASH.actions }, 'FLASH'); return [on(P), O.spirits.map(x => CARDS[x.id].type).join()]; };
    return [await f(false), await f(true)];`);
  assert.deepEqual(r, [[0, 'Ultimate'], [0, 'Spirit']]);
});

test('C8-05 BSC22-007: when summoned, one core of your Trash goes to the Void; the Soul Core is never taken', async () => {
  const r = await run(`P.trashCores.n = 2; const v = P.void, a = at(P, 'BSC22-007', 1); await fireFx(P, 'SUMMONED', a, {}); const one = [P.trashCores.n, P.void - v];
    P.trashCores.n = 0; P.trashCores.soul = true; P.spirits = []; P.nexus = []; const c = { p: P, opp: O, src: a, ctx: {} }; await FX_ACTIONS.FIELD_CORE_TO_VOID.run(c, { do: 'FIELD_CORE_TO_VOID' }); return { one, did: c.ctx.did, soul: P.trashCores.soul };`);
  assert.deepEqual(r, { one: [1, 1], did: false, soul: true });
});

test('C8-06 BSC22-017: 2000 BP without the Soul Core, 10000 BP with it', async () => {
  const r = await run(`const big = def({ bp: 9000 }), f = async soulPaid => { O.spirits = []; put(O, big); const a = at(P, 'BSC22-017', 1); a.soulPaid = soulPaid; await fireFx(P, 'SUMMONED', a, {}); return on(O); }; return [await f(false), await f(true)];`);
  assert.deepEqual(r, [1, 0]);
});

test('C8-07 Rebirth needs its Count: BS73-048 flips on an attack with 3 counters, not with 2; the same for leaving the Field', async () => {
  const r = await run(`const f = async n => { P.spirits = []; P.count = n; G.battleNo = (G.battleNo || 0) + 1; const a = at(P, 'BS73-048', 1), b = put(P, plain); G.step = STEPS.indexOf('ATTACK'); G.attacker = b; await fireFx(P, 'ALLY_ATTACKS', b, { attacker: b }); return !!a.baseId; };
    const leave = n => { P.spirits = []; P.count = n; const a = at(P, 'BS73-048', 1); G.fxBy = 'opponent'; G.rbFx = null; const v = rebirthLeave(P, a); G.fxBy = null; return v; };
    return { two: await f(2), three: await f(3), l2: leave(2), l3: leave(3) };`);
  assert.deepEqual(r, { two: false, three: true, l2: false, l3: true });
});

test('C8-08 only one Rebirth at a time: two BS73-048 and one attack flip one; the next attack flips the other; one opposing effect saves one', async () => {
  const r = await run(`P.count = 5; const a = at(P, 'BS73-048', 1), b = at(P, 'BS73-048', 1), x = put(P, plain); G.step = STEPS.indexOf('ATTACK'); G.attacker = x; const n = () => [a, b].filter(s => s.baseId).length;
    G.battleNo = 1; await fireFx(P, 'ALLY_ATTACKS', x, { attacker: x }); const one = n(); G.battleNo = 2; await fireFx(P, 'ALLY_ATTACKS', x, { attacker: x }); const two = n();
    P.spirits = []; const c = at(P, 'BS73-048', 1), d = at(P, 'BS73-048', 1); G.fxBy = 'opponent'; G.rbFx = null; const l = [rebirthLeave(P, c), rebirthLeave(P, d)]; G.fxBy = null; return { one, two, l };`);
  assert.deepEqual(r, { one: 1, two: 2, l: [true, false] });
});

test('C8-09 SD57-006 flips with 3 counters or less only; every Rebirth card marked complete checks its Count', async () => {
  const r = await run(`const free = Object.values(CARDS).filter(c => c.rebirthTo && c.fxComplete && (c.effects || []).some(e => (e.flag === 'REBIRTH_ON_LEAVE' && !/counterGe/.test(JSON.stringify(e.if || {}))) || (e.actions || []).some(a => a.do === 'REBIRTH_FLIP' && a.ask && !/counterGe|countLe/.test(JSON.stringify(a))))).map(c => c.id);
    const f = async n => { P.nexus = []; P.spirits = []; P.count = n; P.reserve.soul = true; const a = put(P, 'SD57-006', 0), x = put(P, def({ colors: ['red', 'blue'] })); G.battleNo = n + 1; G.attacker = x; await fireFx(P, 'ALLY_ATTACKS', x, { attacker: x }); return !!a.baseId; };
    return { free, four: await f(4), three: await f(3) };`);
  assert.deepEqual(r, { free: [], four: false, three: true });
});

test('C8-10 BSC22-145 ends the battle and still returns a Spirit when the Soul Core paid', async () => {
  const r = await run(`const a = CARDS['BSC22-145'].magic, f = async soulPaid => { O.spirits = []; O.hand = []; put(O, plain); G.battleNo = 4; await runActions({ p: P, opp: O, src: Object.assign(mkInst('BSC22-145'), { soulPaid }), ctx: {} }, { actions: a.actions }, 'FLASH'); return [on(O), G.battleCut === 4]; }; return [await f(false), await f(true)];`);
  assert.deepEqual(r, [[1, true], [0, true]]);
});

test('C8-11 CB28-RV005 advents onto a Spirit named Dorat or Ghidorah only', async () => {
  const r = await run(`P.count = 2; P.reserve.soul = true; const a = put(P, def({ name: 'The Future Pet, Dorat' })), b = put(P, plain), h = mkInst('CB28-RV005'); P.hand = [h]; return [a, b].map(x => contractAdventTargets(P, h, 'fx').includes(x));`);
  assert.deepEqual(r, [true, false]);
});
