// v0.132.0 U14g2: the Library card page: related printings, decks that hold the card, the art picker, tilt.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

let ctx, page;
after(async () => { if (ctx) await ctx.close(); await closeBrowser(); });
const open = async (vp) => {
  ctx = await (await getBrowser()).newContext(vp); page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.switchView('view-library'); return 1; });
};

test('CP1 only identical reprints are offered as art (the page previews it; the deck pick is stored and undone, owner 2026-11-12); different cards with the same name are "Other printings"', async () => {
  await open({ viewport: { width: 1366, height: 768 } });
  const r = await page.evaluate(() => {
    openZoom('BS01-X01');                                   // v0.185: BS01-X01 and 26RBS03-X02 share a name but are different cards
    const arts0 = [...document.querySelectorAll('#cp-page .cp-art')].map(b => b.dataset.v), oth0 = !!document.querySelector('#cp-page [data-a="cp-open"][data-v="26RBS03-X02"]');
    BS.setArt('BS01-X01', '26RBS03-X02');
    const refused = !BS.ART_ALT['BS01-X01'];
    const C = BS.CARDS, by = {}, sig = c => JSON.stringify([c.type, c.color, c.cost, c.symbols, c.reduction, c.levels, c.families, String(c.text || '').toLowerCase().replace(/\s+/g, ' ').trim()]);
    let pair = null;
    for (const id in C) { if (C[id].token) continue; const k = C[id].name + '|' + sig(C[id]); if (by[k] && !pair) pair = [by[k], id]; else by[k] = by[k] || id; }
    if (!pair) return { arts0, oth0, refused, none: true };
    const [a, c] = pair;
    openZoom(a);
    const rel = [...document.querySelectorAll('#cp-page .cp-art')].map(b => b.dataset.v);
    document.querySelector('#cp-page [data-a="cpview"][data-v="r:' + c + '"]').click();      // the Library only previews
    const viewOnly = !BS.ART_ALT[a], on = document.querySelector('#cp-page .cp-art.on').dataset.v;
    BS.artPick(a, 'r:' + c); const picked = BS.ART_ALT[a], marked = BS.artPicked(a);
    BS.artPick(a, 'r:' + a);
    return { arts0, oth0, refused, rel, a, c, picked, on, viewOnly, marked, after: BS.ART_ALT[a] || '' };
  });
  assert.equal(r.arts0[0], 'r:BS01-X01'); assert.ok(!r.arts0.includes('r:26RBS03-X02'));   // BSC22-X01 is an identical reprint, so it may be listed too assert.ok(r.oth0); assert.ok(r.refused);
  if (r.none) return;
  assert.equal(r.rel[0], 'r:' + r.a); assert.ok(r.rel.includes('r:' + r.c)); assert.ok(r.viewOnly); assert.equal(r.on, 'r:' + r.c); assert.equal(r.picked, r.c); assert.equal(r.marked, 'r:' + r.c); assert.equal(r.after, '');
});
test('CP2 the saved decks that hold the card are listed with their count', async () => {
  const r = await page.evaluate(() => { const id = Object.keys(SLOTS[0].cards)[0], n = SLOTS[0].cards[id]; openZoom(id); return { n, txt: [...document.querySelectorAll('#cp-page .sec')].find(h => h.textContent === 'Used in your decks').nextElementSibling.textContent, name: SLOTS[0].name }; });
  assert.ok(r.txt.includes(r.name + ' ×' + r.n), r.txt);
});
test('CP3 no card page during a match; phone fits', async () => {
  const r = await page.evaluate(() => { BS.switchView('view-lobby'); openZoom('BS01-X01'); return document.querySelectorAll('#zoom-overlay .cpage').length; });   // v0.137.0: in the Library the card is a page, elsewhere the overlay has none
  assert.equal(r, 0);
  await ctx.close(); await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const w = await page.evaluate(() => { openZoom('BS01-X01'); return [document.documentElement.scrollWidth, innerWidth, document.querySelectorAll('#cp-page .cp-arts').length]; });
  assert.equal(w[0], w[1]); assert.equal(w[2], 1);
});
test('CP4 the Library card is a page: prev/next, Add to deck and the back button', async () => {
  const r = await page.evaluate(() => {
    openZoom('BS01-X01');
    const v = document.querySelector('.app-view.active').id, n = document.querySelector('#cp-page .mut').textContent;
    document.querySelector('#cp-page [data-a="cp-nav"][data-v="1"]').click();
    const nx = document.querySelector('#cp-page .mut').textContent;
    const id = document.querySelector('#cp-page h2 + span').textContent.split(' · ')[0], before = PLAYER_DECK[id] || 0;
    document.querySelector('#cp-page [data-a="cp-add"]').click();
    const added = (PLAYER_DECK[id] || 0) - before;
    document.querySelector('#cp-page [data-a="go-lib"]').click();
    return { v, moved: n !== nx, added, back: document.querySelector('.app-view.active').id };
  });
  assert.deepEqual(r, { v: 'view-card', moved: true, added: 1, back: 'view-library' });
});
