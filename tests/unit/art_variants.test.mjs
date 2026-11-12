// 2026-11-08 Stage 3: alternative art by official number (tools/fetch_art_variants.py, data/index/art-variants.json), picker, save and export / import.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
const V = JSON.parse(readFileSync(new URL('../../data/index/art-variants.json', import.meta.url), 'utf8'));

test('AV01 the index lists wiki gallery files only, per card id, every entry [file, label] without markup', () => {
  const ids = Object.keys(V); assert.ok(ids.length > 4000, ids.length);
  for (const id of ids) for (const [f, l] of V[id]) { assert.match(f, /\.(jpe?g|png|webp)$/i, id); assert.ok(!/[<>|[\]{}]|https?:/.test(l), id + ' ' + l); }
});

test('AV02 pick, save, drop on reload, export and import of art choices; a reprint pick and a variant pick exclude each other', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => typeof setArtV === 'function');
  const id = Object.keys(V)[0], f = V[id][0][0];
  const r = await page.evaluate(([id, f]) => {
    const out = {};
    setArtV(id, f); out.picked = artVOf(id); out.url = cardImgSrc(id);
    out.saved = JSON.parse(localStorage.getItem('bse.artv.v1'))[id];
    out.exp = JSON.stringify({ aeternaArt: 1, same: ART_ALT, variant: ARTV });
    setArtV(id, ''); out.cleared = artVOf(id);
    out.bad = [artImport('nope'), artImport('{"aeternaArt":1,"variant":{"' + id + '":"nothing.png"}}')];
    out.good = artImport(out.exp); out.back = artVOf(id);
    ARTV[id] = 'gone.png'; out.stale = artVOf(id);
    return out;
  }, [id, f]);
  assert.equal(r.picked, f); assert.ok(r.url.startsWith('https://static.wikia.nocookie.net/battle-spirits/images/'), r.url);      // 2026-11-12: Special:FilePath answers 403 to browsers assert.equal(r.saved, f); assert.equal(r.cleared, '');
  assert.deepEqual(r.bad, [-1, 0]); assert.equal(r.good, 1); assert.equal(r.back, f); assert.equal(r.stale, '');
  await ctx.close();
});

test('AV03 the card page shows the variants next to the reprints for viewing; the one viewed is marked, a deck pick is not (owner 2026-11-12)', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => typeof openCardPage === 'function');
  const id = Object.keys(V)[0], f = V[id][0][0];
  const r = await page.evaluate(([id, f]) => {
    openCardPage(id); const n = document.querySelectorAll('#cp-page [data-a="cpview"][data-v^="v:"]').length;
    setArtV(id, f); renderCardPage(); const own = !!document.querySelector('#cp-page [data-a="cpview"][data-v="r:' + id + '"][aria-pressed="true"]');
    document.querySelector('#cp-page [data-a="cpview"][data-v="v:' + f + '"]').click(); const on = document.querySelector('#cp-page [data-a="cpview"][data-v="v:' + f + '"][aria-pressed="true"]');
    delete ARTV[id]; return { n, on: !!on, own };
  }, [id, f]);
  assert.ok(r.n >= 1); assert.ok(r.on); assert.ok(r.own, 'the Library page marks the normal art even while a variant is the deck pick');
  await ctx.close();
});
