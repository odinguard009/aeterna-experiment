// v0.228.0 (CrossOver gap plan, D3): log lines with a known pattern open a short explanation; unknown lines stay plain.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
test('LW-01 whyFor matches the engine log shapes and nothing else', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(() => ({
    summon: !!BS.whyFor('Sim B summons Boogilugar (paid 4).'), block: !!BS.whyFor('Sim A blocks with Mola Moula (5000 BP).'), skip: !!BS.whyFor('Effect · Defensive Gate effect skipped: condition not met (lifeReduced)'),
    life: !!BS.whyFor('Boogilugar is not blocked: Sim A loses 1 Life.'), none: BS.whyFor('Some line nobody wrote a rule for'), lose: !!BS.whyFor("Sim B wins: Sim A's Life reached 0.") }));
  assert.deepEqual(r, { summon: true, block: true, skip: true, life: true, none: '', lose: true });
  await page.evaluate(() => { BS.testSetup(); BS.G.history.push('Sim B summons Boogilugar (paid 4).', 'plain line'); BS.openLogModal(); });
  assert.equal(await page.evaluate(() => document.querySelectorAll('.log-list .why').length) >= 1, true);
  await page.click('.log-list .why');
  assert.equal(await page.evaluate(() => !document.querySelector('.log-list .why p').hidden), true);
  assert.deepEqual(errors, []); await ctx.close();
});
