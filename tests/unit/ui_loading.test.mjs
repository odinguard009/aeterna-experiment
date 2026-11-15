// Owner 2026-11-15: one loading screen for every wait. In tests (navigator.webdriver) the boot screen is removed at once;
// showLoading(label) brings a copy back with the label, hideLoading() fades it out and removes it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

/*AFTER*/after(closeBrowser);

test('LOAD-1: boot screen gone in tests; showLoading shows the label, hideLoading removes it', async () => {
  const { page, errors } = await openGame();
  assert.equal(await page.$('#loader'), null, 'boot loader removed under webdriver');
  await page.evaluate(() => BS.showLoading('Connecting'));
  const r = await page.evaluate(() => { const l = document.getElementById('loader'); return l && { lbl: l.querySelector('.lbl').textContent, aria: l.getAttribute('aria-label'), done: l.classList.contains('done') }; });
  assert.deepEqual(r, { lbl: 'Connecting', aria: 'Connecting', done: false });
  await page.evaluate(() => BS.hideLoading());
  assert.equal(await page.evaluate(() => document.getElementById('loader').classList.contains('done')), true);
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 3000 });
  assert.deepEqual(errors, []);
  await page.close();
});

test('LOAD-2 (negative): hideLoading with no loading screen does nothing', async () => {
  const { page, errors } = await openGame();
  await page.evaluate(() => BS.hideLoading());
  assert.equal(await page.$('#loader'), null);
  assert.deepEqual(errors, []);
  await page.close();
});
