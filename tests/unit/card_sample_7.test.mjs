// Fourth sample of 100 (docs/reports/card-sample-4-2026-12.md): "this turn, when your Spirit attacks" Magics, and cards an old import had copied from another card of the same name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';

test('S4-01 BS03-143: a Crush Spirit summoned after the Magic has the effect too; one without Crush does not, nor the next turn', async () => {
  const r = await run(`const crush = def({ keywords: ['Crush'], mechanics: ['Crush'], text: 'Crush', desc: 'Crush' });
    const m = 'BS03-143', trash0 = () => P.trashCores ?? 0;
    P.cpu = true; await cast(m); const n = (P.turnGrants || []).length;
    const a = put(P, crush), b = put(P, plain), ok = fxMatch(CARDS[crush], { keyword: 'Crush' }, a);
    G.battleNo = 9; turnGrantsOn(P, a); turnGrantsOn(P, b); const now = [(a.grantFx || []).length, (b.grantFx || []).length];
    G.turnNo++; const c = put(P, crush); turnGrantsOn(P, c); return { n, ok, now, next: (c.grantFx || []).length };`);
  assert.deepEqual(r, { n: 1, ok: true, now: [1, 0], next: 0 });
});

test('S4-02 BS06-102: with no Spirit on the field the Magic still works for the attack that follows', async () => {
  const r = await run(`await cast('BS06-102'); const a = put(P, plain); G.battleNo = 3; turnGrantsOn(P, a);
    return fxEntries(a).filter(x => x.e.trigger === 'ALLY_LIFE_HIT').length;`);
  assert.equal(r, 1);
});

test('S4-03 SD01-017 exhausts every Cost 1 or less Spirit of both players, not a Cost 2 one; SD01-025 has no effect', async () => {
  const r = await run(`const one = def({ cost: 1 }), a = put(P, one), b = put(O, one), c = put(O, plain), me = at(P, 'SD01-017', 1);
    await fireFx(P, 'SUMMONED', me, {}); return { a: a.exhausted, b: b.exhausted, c: !!c.exhausted, v: (CARDS['SD01-025'].effects || []).length };`);
  assert.deepEqual(r, { a: true, b: true, c: false, v: 0 });
});

test('S4-04 SD43-RV001: deploying a Grandwalker Nexus in the Main Step draws one card, with two copies too; a normal Nexus does not', async () => {
  const r = await run(`at(P, 'SD43-RV001', 1); at(P, 'SD43-RV001', 1);
    const gw = def({ type: 'Nexus', families: ['Grandwalker'] }), nx = def({ type: 'Nexus', families: [] });
    const n = put(P, nx); await fireFx(P, 'ALLY_SUMMONED', n, { subject: n }); const h0 = P.hand.length;
    const g = put(P, gw); await fireFx(P, 'ALLY_SUMMONED', g, { subject: g }); return [h0, P.hand.length];`);
  assert.deepEqual(r, [0, 1]);
});

test('S4-05 SD59-RV001 has Immortality for Cost 3 and 6; SD20-002 is also Red', async () => {
  const r = await run(`const s = at(P, 'SD20-002', 1); return { im: CARDS['SD59-RV001'].effects[0].costIn, red: fxMatch(CARDS['SD20-002'], { color: 'red' }, s), sym: symbolsOn(P).red || 0 };`);
  assert.deepEqual(r, { im: [3, 6], red: true, sym: 1 });
});

test('S4-06 SD60-RV001: draws two only with two cards set', async () => {
  const r = await run(`const out = []; for (const both of [false, true]) { P.hand = []; P.burst = mkInst(plain); P.mirage = both ? mkInst(plain) : null;
      const me = at(P, 'SD60-RV001', 1); G.fxBy = 'opponent'; await kill(P, me); G.fxBy = null; out.push(P.hand.length); } return out;`);
  assert.deepEqual(r, [0, 2]);
});

test('S4-07 SD57-RV005 Flash: the draw needs a Red/Purple/Yellow symbol, the core a Green/White/Blue one, and an Attack Step', async () => {
  const r = await run(`const out = []; for (const [c, st] of [['red', 'ATTACK'], ['blue', 'ATTACK'], ['red', 'MAIN']]) { P.hand = []; P.spirits = []; O.spirits = []; G.step = STEPS.indexOf(st);
      const s = put(P, def({ color: c })); put(O, plain); await cast('SD57-RV005', undefined, O.spirits[0]); out.push([P.hand.length, s.cores, O.spirits.length]); } return out;`);
  assert.deepEqual(r, [[1, 1, 0], [0, 2, 0], [0, 1, 0]]);
});
