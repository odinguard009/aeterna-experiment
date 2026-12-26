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

test('LOAD-3: at a real start the logo builds from the first picture on, only with movements the browser runs beside the script, and stands before the lobby opens; the Library is not counted at the start', async () => {
  const b = await getBrowser(), page = await b.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    new MutationObserver(() => {
      const d = document.getElementById('loader'); if (!d) return;
      if (!window.__props && d.querySelector('.l-pop')) window.__props = [...new Set(d.getAnimations({ subtree: true }).flatMap(a => a.effect.getKeyframes().flatMap(k => Object.keys(k))))].filter(k => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)).sort();
      if (d.classList.contains('tap')) document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      if (d.classList.contains('done') && !window.__left) { window.__left = d.getAnimations({ subtree: true }).filter(a => a.effect.target instanceof SVGElement && a.effect.getTiming().iterations !== Infinity).map(a => a.playState); window.__home = !!document.querySelector('#cotd .cfw'); window.__count = document.getElementById('lib-imgcount').textContent; }
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await page.goto(GAME_URL);
  await page.waitForFunction(() => window.__left, null, { timeout: 30000 });
  const r = await page.evaluate(() => [window.__left, window.__props, window.__home, window.__count]);
  assert.ok(r[0].length > 5, 'the build animated'); assert.ok(r[0].every(s => s === 'finished'), 'nothing cut off: ' + r[0].join());
  assert.deepEqual(r[1], ['opacity', 'transform'], 'only transform and opacity move');
  assert.equal(r[2], true, 'Home is filled behind the loading screen'); assert.equal(r[3], '', 'the card count waits for Settings');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#play-cpu option').length), 0, 'the CPU deck list waits for the Play page');
  assert.ok(await page.evaluate(() => { BS.switchView('view-play'); return document.querySelectorAll('#play-cpu option').length; }) > 50);
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 5000 });
  assert.ok(await page.evaluate(() => { BS.showLoading('x'); return document.getElementById('loader').getAnimations({ subtree: true }).length; }) > 5, 'later waits show the built logo');
  assert.match(await page.evaluate(() => { BS.switchView('view-settings'); return document.getElementById('lib-imgcount').textContent; }), /card\(s\) known/);
  await page.close();
});
