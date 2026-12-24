// Owner 2026-11-15: one loading screen for every wait. In tests (navigator.webdriver) the boot screen is removed at once;
// showLoading(label) brings a copy back with the label, hideLoading() fades it out and removes it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser, getBrowser, GAME_URL } from './lib/game.mjs';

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

test('LOAD-3: at a real start the logo build runs only after boot and ends before the loading screen goes', async () => {
  const b = await getBrowser(), page = await b.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    new MutationObserver(() => {
      if (document.querySelector('#cotd .cfw') && window.__logo == null) { const l = document.getElementById('loader'); window.__logo = l ? l.getAnimations({ subtree: true }).filter(a => a.effect.target instanceof SVGElement && a.effect.getTiming().iterations !== Infinity && a.playState === 'running').length : 0; }
      const d = document.getElementById('loader');
      if (d && d.classList.contains('done') && !window.__left) window.__left = d.getAnimations({ subtree: true }).filter(a => a.effect.target instanceof SVGElement && a.effect.getTiming().iterations !== Infinity).map(a => a.playState);
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await page.goto(GAME_URL);
  await page.waitForFunction(() => window.__left, null, { timeout: 20000 });
  const left = await page.evaluate(() => window.__left);
  assert.ok(left.length > 5, 'the build animated');
  assert.ok(left.every(s => s === 'finished'), 'nothing cut off: ' + left.join());
  await page.waitForFunction(() => window.__logo != null, null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => window.__logo), 0, 'the Card of the Day is not built while the logo plays');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#play-cpu option').length), 0, 'the CPU deck list waits for the Play page');
  assert.ok(await page.evaluate(() => { BS.switchView('view-play'); return document.querySelectorAll('#play-cpu option').length; }) > 50);
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => { BS.showLoading('x'); return document.getElementById('loader').classList.contains('play'); }), true, 'later waits show the built logo');
  await page.close();
});
