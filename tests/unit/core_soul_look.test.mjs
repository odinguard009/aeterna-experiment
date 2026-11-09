// 2026-11-09 B1/B2: the Soul Core is visible on its card (it is NOT counted in `cores`), and the Core / Soul Core look reaches
// every gem (both board sides, flying gems) and is reachable at the top of the Deck look tab on a phone.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, PRODUCT_URL } from './lib/game.mjs';

const SCREENS = { pc: { viewport: { width: 1366, height: 768 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } };
const ctxs = [];
async function open(screen) {
  const ctx = await (await getBrowser()).newContext(SCREENS[screen]); ctxs.push(ctx);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.goto(PRODUCT_URL + '?test=1'); await page.waitForFunction(() => typeof testSetup === 'function');
  return { page, errors };
}
after(async () => { for (const c of ctxs) await c.close(); await closeBrowser(); });

for (const screen of ['pc', 'phone']) {
  test(`CS-1 ${screen}: a Soul Core alone on a Nexus or Spirit shows a Soul gem; plain gems are not lost`, async () => {
    const { page, errors } = await open(screen);
    const r = await page.evaluate(() => {
      testSetup(); const p = G.p.player;
      const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost <= 3 && CARDS[k].levels && CARDS[k].levels[0]);
      const nx = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus');
      const a = mkInst(sp); a.cores = 2; a.soul = false; p.spirits.push(a);
      const n = mkInst(nx); n.cores = 0; n.soul = false; p.nexus.push(n);
      p.reserve.soul = true; moveSoulTo(p, n); render();
      const tag = u => { const e = document.querySelector(`[data-v$=":${u}"] .core-tag`); return e && { none: e.classList.contains('none'), soul: e.querySelectorAll('.g-soul').length, plain: e.querySelectorAll('.g-core').length, shown: getComputedStyle(e).display, title: e.title }; };
      const nexus = tag(n.uid); p.reserve.soul = true; moveSoulTo(p, a); render();
      return { nexus, spirit: tag(a.uid) };
    });
    assert.deepEqual([r.nexus.none, r.nexus.soul, r.nexus.plain, r.nexus.title], [false, 1, 0, '1 core (Soul Core included)']);
    assert.notEqual(r.nexus.shown, 'none');
    assert.deepEqual([r.spirit.soul, r.spirit.plain, r.spirit.title], [1, 2, '3 cores (Soul Core included)']);
    assert.deepEqual(errors, []);
  });

  test(`CS-2 ${screen}: the chosen core / Soul Core look reaches the CPU side and flying gems; Soul glow is set`, async () => {
    const { page, errors } = await open(screen);
    const r = await page.evaluate(() => {
      SLOTS[ACTIVE_SLOT].look = { core: 'green', soul: 'purple', glow: 'strong' }; testSetup(); applyLook();
      const v = (sel, p) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).getPropertyValue(p).trim() : null; };
      const fx = document.getElementById('ae-fx'); const f = document.createElement('i'); f.className = 'ae-a-fly soul'; fx.appendChild(f);
      return { you: v('#view-playmat .side-you .g-core', '--ae-core2'), cpu: v('#view-playmat .side-cpu .g-core', '--ae-core2'), fly: getComputedStyle(f).getPropertyValue('--ae-soul2').trim(), glow: v('#view-playmat .side-you .g-soul', '--ae-glow') };
    });
    assert.equal(r.you, '#2fbf71'); assert.equal(r.cpu, '#2fbf71'); assert.equal(r.fly, '#9b6bff'); assert.equal(r.glow, '8px');
    assert.deepEqual(errors, []);
  });

  test(`CS-3 ${screen}: the Core and Soul Core pickers are the first things in the Deck look tab and on screen`, async () => {
    const { page, errors } = await open(screen);
    await page.evaluate(() => { switchView('view-deckbuilder'); renderDeckBuilder(); });
    await page.evaluate(() => { document.querySelector('[data-a="db-tab"][data-v="look"], [data-v="look"]')?.click(); renderDbLook(); });
    const q = await page.evaluate(() => {
      const first = document.querySelector('#db-look .dgrp span')?.textContent;
      const b = document.querySelector('#db-look [data-v="core:red"]'); if (b) b.click();
      return { first, core: SLOTS[ACTIVE_SLOT].look.core, glowBtns: document.querySelectorAll('#db-look [data-v^="glow:"]').length };
    });
    assert.equal(q.first, 'Core'); assert.equal(q.core, 'red'); assert.equal(q.glowBtns, 3);
    assert.deepEqual(errors, []);
  });
}
