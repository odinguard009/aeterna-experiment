// Phone layout: "Hide filters" in the Library and the Deck Builder must hide every filter row (a `display:grid!important`
// container rule used to keep them visible while only the button text changed).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);

for (const [view, btn, tb] of [['view-library', '#lib-min', '#lib-tbar'], ['view-deckbuilder', '#db-min', '#db-tbar']]) {
  test(`phone: Hide filters hides all ${view} filter rows and Show filters restores them`, async () => {
    const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
    await page.evaluate(async v => { BS.switchView(v); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); }, view);
    const rows = () => page.evaluate(t => [...document.querySelectorAll(t + ' .r2')].map(e => Math.round(e.getBoundingClientRect().height)), tb);
    assert.ok((await rows()).some(h => h > 0), 'filter rows visible before hiding');
    await page.click(btn);
    assert.deepEqual((await rows()).filter(h => h > 0), [], 'all filter rows hidden');
    await page.click(btn);
    assert.ok((await rows()).some(h => h > 0), 'filter rows back after Show filters');
    await ctx.close();
  });
}

test('Library remembers Hide filters across a reload, like the Deck Builder', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(async () => { BS.switchView('view-library'); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); });
  await page.click('#lib-min');
  await page.reload(); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(async () => { BS.switchView('view-library'); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 200))); });
  assert.equal(await page.evaluate(() => document.getElementById('view-library').classList.contains('lib-min')), true);
  await ctx.close();
});
