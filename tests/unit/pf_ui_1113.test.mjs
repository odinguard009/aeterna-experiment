// PF3 (owner 2026-11-13: alternative art still does not show): 42 variant file names hold an apostrophe, which ended the CSS url('...')
// used for battle and deck-builder cards, so those pictures never loaded. The URL builder now escapes ' ( ) as well.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame(''); });
after(async () => { await g.page.close(); await closeBrowser(); });

test("PF-21 a variant file name with an apostrophe or brackets gives a URL that is safe inside CSS url('...')", async () => {
  const u = await g.page.evaluate(() => [BS.variantUrl("Pepper's Beast FA.jpg"), BS.variantUrl('Red Field (PB10-PB11).png')]);
  assert.ok(!/['()]/.test(u[0].split('/images/')[1]) && u[0].includes('Pepper%27s_Beast_FA.jpg'), u[0]);
  assert.ok(u[1].includes('/1/1b/Red_Field_%28PB10-PB11%29.png/'), u[1]);      // hash dir checked against the wiki API (imageinfo) 2026-11-13
});

test('PF-22 Learn has separate "Life" and "Burst" chapters, each with its own animation; old progress moves with them', async () => {
  const ctx = await g.page.context().browser().newContext(), page = await ctx.newPage();
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('pf22')) { sessionStorage.setItem('pf22', '1'); localStorage.removeItem('aeterna.learn.v2'); localStorage.setItem('aeterna.learn.v1', JSON.stringify([0, 8, 12])); } } catch (e) { /* blocked */ } });
  await page.goto(g.page.url()); await page.waitForFunction(() => typeof LEARN_CHAPS !== 'undefined');
  const r = await page.evaluate(() => ({ names: LEARN_CHAPS.slice(8, 10).map(c => c[0]), joined: LEARN_CHAPS.some(c => c[0] === 'Life and Burst'), anims: LEARN_ANIM.length === LEARN_CHAPS.length,
    lifeAnim: LEARN_ANIM[8].steps.join(' ').includes('Life'), burstAnim: LEARN_ANIM[9].steps.join(' ').includes('Burst'), done: learnDone() }));
  await ctx.close();
  assert.deepEqual(r, { names: ['Life', 'Burst'], joined: false, anims: true, lifeAnim: true, burstAnim: true, done: [0, 8, 9, 13] });
});
