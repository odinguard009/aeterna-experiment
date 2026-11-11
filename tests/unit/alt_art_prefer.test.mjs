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
  assert.equal(r.off, ''); assert.equal(r.on, f); assert.ok(r.url.includes('Special:FilePath/'), r.url); assert.equal(r.noneOn, '');
  assert.equal(r.kept, ''); assert.ok(!r.keptUrl.includes('Special:FilePath/'), r.keptUrl);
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
