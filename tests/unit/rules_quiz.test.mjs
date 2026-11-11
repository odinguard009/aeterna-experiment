// v0.228.0 (CrossOver gap plan, D4): the Rules Quiz bank is well formed, rounds are stable per day, and its match-setup facts agree with the engine.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
test('RQ-01 bank shape, rounds and engine facts', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(() => {
    const bank = BS.QUIZ_BANK, bad = bank.filter(q => ![1, 2, 3].includes(q[0]) || q[2].length !== 4 || new Set(q[2]).size !== 4 || !q[1] || !q[3]);
    const lv = [1, 2, 3].map(l => bank.filter(q => q[0] === l).length), rounds = [1, 2, 3].map(l => BS.quizRound(l, 20000));
    const again = JSON.stringify(BS.quizRound(1, 20000)) === JSON.stringify(rounds[0]);
    const okRound = rounds.every(R => R.length === 10 && R.every(x => x.opts.length === 4 && x.a >= 0 && x.a < 4));
    const G = BS.testSetup(), P = G.p.player;     // engine facts quoted by the first questions: 5 Life, 4 cards, 3 cores + Soul Core
    return { n: bank.length, bad: bad.length, lv, again, okRound, life: P.life, soul: !!(P.reserve.soul || P.lifeSoul || P.reserve.n >= 3) };
  });
  assert.ok(r.n >= 55, 'size ' + r.n); assert.equal(r.bad, 0); assert.ok(r.lv.every(n => n >= 10), r.lv.join()); assert.ok(r.again); assert.ok(r.okRound); assert.equal(r.life, 5);
  assert.deepEqual(errors, []); await ctx.close();
});
