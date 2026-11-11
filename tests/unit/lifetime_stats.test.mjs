// v0.228.0 (CrossOver gap plan, D11): lifetime counters feed the new achievements; a finished match bumps them once.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
test('LS-01 counters, colours and achievements', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(() => {
    localStorage.removeItem('aeterna.stats.v1'); BS.testSetup(); const c = BS.deckColorOf(BS.G.p.player);
    BS.statsBump(true); BS.statsBump(false); BS.statsFlag('guided'); BS.statsFlag('', true);
    const s = BS.profileStats([]), names = BS.ACHIEVEMENTS.filter(a => a.f(s)).map(a => a.n);
    return { c, life: s.life, names, colorsOk: ['', 'red', 'purple', 'green', 'white', 'yellow', 'blue'].includes(c) };
  });
  assert.ok(r.colorsOk, 'colour ' + r.c); assert.equal(r.life.n, 2); assert.equal(r.life.won, 1); assert.equal(r.life.tag, 1);
  assert.ok(r.names.includes('Guided match done') && r.names.includes('Tag Battle won') && !r.names.includes('Perfect quiz round'), r.names.join());
  assert.deepEqual(errors, []); await ctx.close();
});
