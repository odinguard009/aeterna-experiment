// Phone widths (360, 390): no top-level view scrolls the page sideways.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);

test('phone: no view overflows horizontally at 360 and 390 px', async () => {
  const bad = [];
  for (const w of [360, 390]) {
    const ctx = await (await getBrowser()).newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true }), page = await ctx.newPage();
    await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
    for (const v of ['view-play', 'view-decks', 'view-library', 'view-deckbuilder', 'view-howto', 'view-settings', 'view-profile', 'view-lobby', 'view-recipe', 'view-autobuild']) {
      await page.evaluate(async x => { BS.switchView(x); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 200))); }, v);
      const o = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
      if (o > 1) bad.push(`${w}px ${v} +${o}`);
    }
    await ctx.close();
  }
  assert.deepEqual(bad, []);
});
