// v0.229.0: alternative art as the main picture (Settings option), "keep original" marker, Library filter + ALT badge, Deck Builder badge, audit tool.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
const V = JSON.parse(readFileSync(new URL('../../data/index/art-variants.json', import.meta.url), 'utf8'));

test('AA01 the audit tool finds no data errors in the alt-art index', () => {
  const out = execFileSync('python3', ['tools/audit_alt_art.py', '--check'], { cwd: new URL('../../', import.meta.url).pathname }).toString();
  assert.match(out, /errors=0/);
});

test('AA02 the setting puts the first variant on every card that has one; keep-original and own images win; cards without variants are unchanged', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => window.BS && typeof BS.artVEff === 'function');
  const id = Object.keys(V)[0], f = V[id][0][0];
  const r = await page.evaluate(([id, f]) => {
    const o = {}; const none = Object.keys(CARDS).find(k => !BS.artAltCount(k));
    o.off = BS.artVEff(id); SETTINGS.altArt = true;
    o.on = BS.artVEff(id); o.url = cardImgSrc(id); o.noneOn = BS.artVEff(none);
    BS.setArtOrig(id); o.kept = BS.artVEff(id); o.keptUrl = cardImgSrc(id);
    BS.setArtV(id, V0(id)); o.pick = BS.artVEff(id);
    delete ARTV[id]; IMG[id] = 'data:image/png;base64,AAAA'; o.own = cardImgSrc(id); delete IMG[id]; SETTINGS.altArt = false; delete ARTV[id];
    o.offAgain = BS.artVEff(id);
    return o;
    function V0(i) { return BS.artVariants(i)[BS.artVariants(i).length - 1][0]; }
  }, [id, f]);
  assert.equal(r.off, ''); assert.equal(r.on, f); assert.ok(r.url.startsWith('https://static.wikia.nocookie.net/battle-spirits/images/'), r.url); assert.equal(r.noneOn, '');
  assert.equal(r.kept, ''); assert.ok(!r.keptUrl.includes('static.wikia.nocookie.net'), r.keptUrl);
  assert.equal(r.pick, V[id][V[id].length - 1][0]); assert.ok(r.own.startsWith('data:'));
  assert.equal(r.offAgain, '');
  await ctx.close();
});

test('AA03 Library: Alt art chip filters to cards with alt art and tiles carry the ALT badge; Settings select flips the setting', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => window.BS && typeof BS.artVEff === 'function');
  const r = await page.evaluate(() => {
    const o = {}; LIBF.alt = true; LIBV.key = ''; const l = libFilter().map(e => typeof e === 'string' ? e : e.id); o.n = l.length; o.allAlt = l.every(i => BS.artAltCount(i) > 0);
    o.badge = libCardHTML(l[0]).includes('alt-badge'); o.plain = libCardHTML(Object.keys(CARDS).find(k => !BS.artAltCount(k))).includes('alt-badge');
    LIBF.alt = false; LIBV.key = ''; return o;
  });
  assert.ok(r.n > 1000, r.n); assert.ok(r.allAlt); assert.ok(r.badge); assert.ok(!r.plain);
  await page.evaluate(() => { const s = document.getElementById('set-altart'); s.value = 'on'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.equal(await page.evaluate(() => !!SETTINGS.altArt), true);
  await ctx.close();
});

test('AA04 owner report 2026-11-12: variants use the static CDN path (Special:FilePath answers 403 in browsers); a picked variant that fails falls back to the card picture', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => window.BS && typeof BS.artVEff === 'function');
  const r = await page.evaluate(() => {
    const o = {}, id = '26RBS01-011', f = '26RBS01-011-SCR.png';
    o.url = BS.variantUrl(f); BS.setArtV(id, f); o.face = cardImgSrc(id);
    o.sty = imgSty(id);      // hand / field cards in battle draw their picture through imgSty
    IMG_BAD.add(o.url); o.fallback = cardImgSrc(id); IMG_BAD.delete(o.url); delete ARTV[id];
    return o;
  });
  assert.equal(r.url, 'https://static.wikia.nocookie.net/battle-spirits/images/7/76/26RBS01-011-SCR.png/revision/latest');
  assert.equal(r.face, r.url); assert.ok(r.sty.includes(r.url), r.sty);
  assert.notEqual(r.fallback, r.url);      // own picture, or the text face where no image origin is set (tests)
  await ctx.close();
});

test('AA05 owner report 2026-11-12 (glitch): with a variant picked, the original thumbnail still shows the original, and a variant that fails leaves with the Art count following', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  await page.route('https://static.wikia.nocookie.net/**', r => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') }));
  await page.goto(GAME_URL); await page.waitForFunction(() => window.BS && typeof BS.artVEff === 'function');
  const r = await page.evaluate(() => {
    const id = '26RBS01-011', f = '26RBS01-011-SCR.png', u = BS.variantUrl(f); BS.setArtV(id, f); openCardPage(id);
    const w = document.querySelector('#view-card .cp-arts'), first = w.children[0], o = {};
    o.origShowsVariant = [...first.querySelectorAll('img')].some(i => i.getAttribute('src') === u);
    o.n0 = w.children.length; o.h0 = w.previousElementSibling.textContent;
    cpArtGone(w.querySelector('button[data-a="cpview"] img')); o.n1 = w.children.length; o.h1 = w.previousElementSibling.textContent;
    delete ARTV[id]; return o;
  });
  assert.equal(r.origShowsVariant, false);
  assert.equal(r.h0, `Art · ${r.n0} available`);
  assert.equal(r.n1, r.n0 - 1); assert.equal(r.h1, r.n1 > 1 ? `Art · ${r.n1} available` : 'Art');
  await ctx.close();
});

test('AA06 owner 2026-11-12: the Library shows the normal picture and only previews other arts; the art is picked for a card in the deck and shows in the deck and in battle', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  await page.route('https://static.wikia.nocookie.net/**', r => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') }));
  await page.goto(GAME_URL); await page.waitForFunction(() => window.BS && typeof BS.artPick === 'function');
  const r = await page.evaluate(async () => {
    const id = '26RBS01-011', f = '26RBS01-011-SCR.png', u = BS.variantUrl(f), o = {}, tick = () => new Promise(res => setTimeout(res, 30)), q = async sel => { for (let i = 0; i < 60; i++) { const e = document.querySelector(sel); if (e) return e; await tick(); } return null; };
    BS.setArtV(id, f);
    o.lib = libCardHTML(id).includes(u); o.deckRow = cardFaceHTML(CARDS[id], false).includes(u); o.battle = imgSty(id).includes(u);
    openCardPage(id); o.big = document.querySelector('#cp-page .cibig').innerHTML.includes(u); o.pickOnPage = !!document.querySelector('#cp-page [data-a="artv"], #cp-page [data-a="dbart"]');
    document.querySelector('#cp-page [data-a="cpview"][data-v="v:' + f + '"]').click();
    o.view = document.querySelector('#cp-page .cibig').innerHTML.includes(u); o.viewKeepsPick = BS.artVEff(id) === f;
    BS.setArtOrig(id); PLAYER_DECK[id] = 0;
    switchView('view-deckbuilder'); showCardDetail(id, 'deck'); await q('#action-modal.active');
    o.noPickerOutsideDeck = !document.querySelector('#action-modal [data-a="dbart"]'); closeModal(null);
    PLAYER_DECK[id] = 1; showCardDetail(id, 'deck');
    (await q('#action-modal [data-a="dbart"][data-v="v:' + f + '"]')).click();
    o.picked = BS.artVEff(id) === f; o.marked = !!(await q('#action-modal [data-a="dbart"][aria-pressed="true"][data-v="v:' + f + '"]'));
    (await q('#action-modal [data-a="dbart"][data-v="r:' + id + '"]')).click();
    o.back = BS.artVEff(id) === ''; closeModal(null); delete PLAYER_DECK[id]; delete ARTV[id];
    return o;
  });
  assert.deepEqual(r, { lib: false, deckRow: true, battle: true, big: false, pickOnPage: false, view: true, viewKeepsPick: true, noPickerOutsideDeck: true, picked: true, marked: true, back: true });
  await ctx.close();
});
