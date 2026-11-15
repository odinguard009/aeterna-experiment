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

test('6a contrast: Learn zone tags and the CPU fill text read at 4.5:1 for every player colour; caption above the board; phone bug button in the top bar', async () => {
  const vp = g.page.viewportSize();
  await g.page.setViewportSize({ width: 410, height: 860 });
  try {
    const r = await g.page.evaluate(async () => {
      const keep = { ...THEME }, rgb = s => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
      const lum = c => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }; const [R, G, B] = rgb(c); return .2126 * f(R) + .7152 * f(G) + .0722 * f(B); };
      const cr = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
      BS.switchView('view-howto'); learnOpen(0); await new Promise(r => setTimeout(r, 150));
      const low = [];
      for (const mode of ['dark', 'light']) for (const c of THEME_COLS) {
        setTheme('mode', mode); setTheme('color', c.id);
        for (const t of document.querySelectorAll('.ls-tag')) { const s = getComputedStyle(t); const x = cr(s.color, s.backgroundColor); if (x < 4.5) low.push(`${mode}/${c.id} ${t.textContent} ${x.toFixed(2)}`); }
      }
      const cap = document.querySelector('.ls-cap'), stage = document.querySelector('.lstage');
      const capFirst = !!(cap && stage && (cap.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING));
      document.querySelector('.modal-btn.cancel')?.click();
      setTheme('mode', keep.mode); setTheme('color', keep.color);
      const fab = getComputedStyle(document.getElementById('mk-bugfab')).display, bar = document.querySelector('.phonebar .pb-bug');
      return { low, capFirst, fab, bar: !!(bar && bar.offsetParent) };
    });
    assert.deepEqual(r.low, []);
    assert.ok(r.capFirst, 'caption sits above the board');
    assert.equal(r.fab, 'none'); assert.ok(r.bar, 'the phone top bar has the bug button');
  } finally { await g.page.setViewportSize(vp); }
});

test('PF9-10a the page sends no Referer, so the art CDN does not swap alt art for a hotlink stand-in', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html.slice(0, 2000), /<meta name="referrer" content="no-referrer">/);
});

test('PF9-7a Learn: the heading counts the real chapters, a Formats chapter with its animation exists, deck rules say "at least 40"', async () => {
  const r = await g.page.evaluate(async () => {
    BS.switchView('view-howto'); await new Promise(res => setTimeout(res, 50));
    const n = LEARN_CHAPS.length, f = LEARN_CHAPS.findIndex(c => c[0] === 'Formats');
    void learnOpen(f); await new Promise(res => setTimeout(res, 50)); await learnAnimPlay(f);
    const err = document.querySelector('.ls-host') ? '' : 'no stage'; document.querySelector('.modal [data-v="null"], .modal .cancel')?.click();
    return { title: document.getElementById('learn-title').textContent, n, f, anim: !!LEARN_ANIM[f], err, deck: LEARN_CHAPS.find(c => c[0] === 'Deck rules')[1] };
  });
  assert.equal(r.title, `Learn the game in ${r.n} short chapters`);
  assert.ok(r.f >= 0 && r.anim && !r.err);
  assert.match(r.deck, /at least 40 cards/);
});
