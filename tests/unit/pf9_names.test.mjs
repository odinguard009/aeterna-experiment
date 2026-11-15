// PF9 item 5: long joined card names on the card page (owner screenshot 2: "The" alone on a line, joined word not broken).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame(''); });
after(async () => { if (g) await g.page.close(); await closeBrowser(); });

test('5a card page title at 300 px: no overflow, "The" shares its line, the joins carry soft hyphens', async () => {
  const vp = g.page.viewportSize();
  await g.page.setViewportSize({ width: 300, height: 800 });
  try {
    const r = await g.page.evaluate(async () => {
      const out = [];
      for (const id of ['BS69-X01', 'BS15-009', 'KF-10']) {
        openCardPage(id); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const h = [...document.querySelectorAll('h2.cp-name')].find(e => e.offsetParent), t = h.firstChild;
        const a = document.createRange(); a.setStart(t, 0); a.setEnd(t, 3);
        const b = document.createRange(); b.setStart(t, 4); b.setEnd(t, 5);
        out.push({ id, over: h.scrollWidth > h.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth + 1,
          lone: t.textContent.startsWith('The ') && a.getBoundingClientRect().top !== b.getBoundingClientRect().top, shy: h.textContent.includes('­') });
      }
      return out;
    });
    for (const x of r) { assert.ok(!x.over && !x.page, x.id + ' overflows'); assert.ok(!x.lone, x.id + ' leaves "The" alone'); }
    assert.ok(r[0].shy, 'camel-case joins get a soft hyphen');
    assert.ok(!r[2].shy, 'a name without a camel-case join gets none (negative)');
  } finally { await g.page.setViewportSize(vp); }
});

test('4a Deck Builder Look tab at 360 px, larger text: colour labels fit their buttons, no chip or action button is cut at the edge', async () => {
  const vp = g.page.viewportSize();
  await g.page.setViewportSize({ width: 360, height: 800 });
  try {
    const bad = await g.page.evaluate(async () => {
      const html = document.documentElement, ts = html.dataset.ts; html.dataset.ts = 'larger';
      BS.switchView('view-deckbuilder'); await new Promise(r => setTimeout(r, 200)); dbSheet('deck'); await new Promise(r => setTimeout(r, 200));
      [...document.querySelectorAll('[data-a="db-tab"][data-v="look"]')].find(e => e.offsetParent).click(); await new Promise(r => setTimeout(r, 200));
      const bad = [];
      for (const b of document.querySelectorAll('#db-look .db-lkb')) { const r = b.getBoundingClientRect(), s = b.querySelector('span').getBoundingClientRect(); if (s.right > r.right + 1) bad.push('look ' + b.textContent); }
      for (const b of document.querySelectorAll('.dact .btn, #db-status .vc')) if (b.offsetParent && b.getBoundingClientRect().right > innerWidth + 1) bad.push('edge ' + b.textContent.trim());
      dbSheet(''); if (ts) html.dataset.ts = ts; else delete html.dataset.ts;
      return bad;
    });
    assert.deepEqual(bad, []);
  } finally { await g.page.setViewportSize(vp); }
});
