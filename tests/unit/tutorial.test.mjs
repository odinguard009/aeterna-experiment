// v0.228.0 (CrossOver gap plan, D5): the guided first match shows a coach bar, advances by itself, can be skipped and exited.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
test('TU-01 coach bar: start, skip, exit', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.SETTINGS.speed = 'instant'; BS.tutStart(); });
  await page.waitForSelector('#tut-bar', { timeout: 8000 });
  assert.match(await page.innerText('#tut-bar'), /Lesson 1 \/ 7/);
  const m = await page.evaluate(() => { const r = document.querySelector('#tut-bar').getBoundingClientRect(); return { r: r.right, w: innerWidth, h: r.height }; });
  assert.ok(m.r <= m.w + 1 && m.h < 170, JSON.stringify(m));
  await page.click('.modal-overlay.active button:has-text("Keep Hand")');
  await page.click('[data-a="tut-skip"]');
  assert.match(await page.innerText('#tut-bar'), /Lesson [2-3] \/ 7/);
  const done = await page.evaluate(() => { BS.G.step = BS.G.steps.indexOf('MAIN'); BS.G.active = 'player'; BS.render(); return BS.TUT.i; });
  assert.ok(done >= 1);
  await page.click('[data-a="tut-exit"]');
  assert.equal(await page.evaluate(() => !document.getElementById('tut-bar') && BS.TUT === null), true);
  assert.deepEqual(errors, []); await ctx.close();
});
