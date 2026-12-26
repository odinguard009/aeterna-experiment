// Auto Build page (owner 2026-12-26; apps/web/src/13hb-autobuild.js): wishes, result, keep / replace / build another, save, phone and PC
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, PRODUCT_URL } from './lib/game.mjs';
after(closeBrowser);
const KEY = '26RBS02-X01';
async function open(w, h) {
  const b = await getBrowser(), p = await b.newPage({ viewport: { width: w, height: h } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(PRODUCT_URL); await p.waitForFunction(() => typeof openAutoBuild === 'function' && document.getElementById('ab-page')); await p.evaluate(() => { const l = document.getElementById('boot-loader'); if (l) l.remove(); }); return { p, errors };
}
const act = (p, a, v = '') => p.evaluate(([a, v]) => { abAct(a, v); }, [a, v]), ready = p => p.waitForFunction(() => AB.face === 'show', null, { timeout: 60000 });

test('UA-01 New Deck offers Auto Build; a finished deck is saved only after Use This Deck and can be edited', async () => {
  const { p, errors } = await open(1366, 768);
  await p.evaluate(() => { switchView('view-decks'); dkAct('dk-new'); }); await p.waitForFunction(() => MODAL && MODAL.cfg.title === 'New deck'); assert.ok(await p.evaluate(() => MODAL.cfg.buttons.some(b => b.value === 'auto'))); await p.evaluate(() => closeModal('auto'));
  await p.waitForFunction(() => document.getElementById('view-autobuild').classList.contains('active')); assert.ok(await p.isDisabled('[data-a="ab-build"]'));
  await act(p, 'ab-key', KEY); const before = await p.evaluate(() => JSON.stringify(SLOTS)); await act(p, 'ab-build'); await ready(p); assert.equal(await p.evaluate(() => JSON.stringify(SLOTS)), before, 'nothing saved yet');
  await act(p, 'ab-use'); await p.waitForFunction(() => MODAL && MODAL.cfg.title === 'Deck saved'); const s = await p.evaluate(() => ({ n: SLOTS[ACTIVE_SLOT].name, k: SLOTS[ACTIVE_SLOT].key, t: deckTotal(PLAYER_DECK), ok: validateDeck(PLAYER_DECK, 'standard', SLOTS[ACTIVE_SLOT].key).ok })); assert.deepEqual(s, { n: 'Gene-Rose', k: KEY, t: 40, ok: true });
  await p.evaluate(() => closeModal('edit')); await p.waitForFunction(() => document.getElementById('view-deckbuilder').classList.contains('active')); assert.deepEqual(errors, []); await p.close();
});
test('UA-02 Keep stays, Replace changes one card, Build Another differs, Previous comes back', async () => {
  const { p, errors } = await open(1366, 768); await p.evaluate(k => openAutoBuild(k), KEY); await act(p, 'ab-build'); await ready(p);
  const cards = () => p.evaluate(() => AB.list[AB.at].cards), a = await cards(), other = Object.keys(a).filter(x => x !== KEY); await act(p, 'ab-swap', other[0]); await ready(p); const b = await cards();
  assert.ok(!b[other[0]]); assert.equal(other.slice(1).filter(x => b[x]).length, other.length - 1, 'the other cards stay'); assert.equal(await p.evaluate(() => deckTotal(AB.list[AB.at].cards)), 40);
  await act(p, 'ab-keep', other[1]); await act(p, 'ab-again'); await ready(p); const c = await cards(); assert.equal(c[other[1]], a[other[1]]); assert.ok(!c[other[0]], 'a replaced card does not come back'); assert.notDeepEqual(c, b);
  await act(p, 'ab-at', '-1'); assert.deepEqual(await cards(), b); assert.deepEqual(errors, []); await p.close();
});
test('UA-03 the wishes are kept for the next visit, the cards you named are not; Reset clears them', async () => {
  const { p } = await open(1366, 768); await p.evaluate(k => openAutoBuild(k), KEY); for (const v of ['style:fast', 'magic:1', 'colors:mono']) await act(p, 'ab-set', v); await act(p, 'ab-lock', '26RBS01-006');
  assert.equal(await p.evaluate(() => abChanged()), 3); await p.reload(); await p.waitForFunction(() => typeof openAutoBuild === 'function' && document.getElementById('ab-page')); await p.evaluate(() => openAutoBuild(''));
  assert.deepEqual(await p.evaluate(() => [AB.prefs.style, AB.prefs.magic, AB.prefs.colors, Object.keys(AB.prefs.lock).length]), ['fast', 1, 'mono', 0]); await act(p, 'ab-reset'); assert.equal(await p.evaluate(() => abChanged()), 0); await p.close();
});
test('UA-04 a card that is not legal in the chosen format is dropped; the search finds names and families', async () => {
  const { p } = await open(1366, 768); await p.evaluate(() => { openAutoBuild(''); abAct('ab-set', 'fmt:eternal'); abAct('ab-key', 'BS69-023'); }); assert.equal(await p.evaluate(() => AB.key), 'BS69-023'); await act(p, 'ab-set', 'fmt:standard'); assert.equal(await p.evaluate(() => AB.key), '');
  assert.ok(await p.evaluate(() => abFind('gene-r', 'standard', 24).includes('26RBS02-X01') && abFind('red cloud', 'standard', 24).length > 9 && !abFind('zzzz', 'standard', 24).length && !abFind('medon', 'standard', 24).includes('BS69-023'))); await p.close();
});
for (const [w, h] of [[360, 740], [412, 860], [768, 1024], [1366, 768]]) test(`UA-05 nothing overflows at ${w} px, with larger text too`, async () => {
  const { p, errors } = await open(w, h); await p.evaluate(k => { openAutoBuild(k); abAct('ab-more', ''); abAct('ab-set', 'colors:pick'); abAct('ab-lock', '26RBS01-006'); }, KEY);
  const bad = () => p.evaluate(() => { const e = document.getElementById('ab-page'); return [e.scrollWidth > e.clientWidth + 1 ? 'page' : '', ...[...e.querySelectorAll('.btn,.seg button,.chip,.opt b,.tag')].filter(x => x.offsetParent && x.scrollWidth > x.clientWidth + 1).map(x => x.textContent.slice(0, 30))].filter(Boolean); });
  assert.deepEqual(await bad(), []); await act(p, 'ab-build'); await ready(p); await act(p, 'ab-again'); await p.waitForFunction(() => AB.list.length === 2 && AB.face === 'show'); assert.deepEqual(await bad(), []); assert.equal(await p.evaluate(() => new Set([...document.querySelectorAll('#ab-page [data-a="ab-edit"],#ab-page [data-a="ab-at"]')].map(x => x.offsetTop)).size), 1, 'the top buttons stay on one line');
  await p.evaluate(() => { document.documentElement.style.setProperty('--t', '1.25'); document.documentElement.style.fontSize = '125%'; }); assert.deepEqual(await bad(), []); assert.deepEqual(errors, []); await p.close();
});
test('UA-06 opened from the Deck Builder: the deck you had stays exactly as it was, the new one gets its own slot', async () => {
  const { p, errors } = await open(1366, 768); await p.evaluate(() => switchView('view-deckbuilder'));
  const old = await p.evaluate(() => { return { at: ACTIVE_SLOT, s: JSON.stringify(SLOTS[ACTIVE_SLOT]), d: JSON.stringify(PLAYER_DECK) }; });
  await p.click('.dact [data-a="ab-open"]'); await p.waitForFunction(() => document.getElementById('view-autobuild').classList.contains('active')); await act(p, 'ab-key', KEY); await act(p, 'ab-build'); await ready(p);
  assert.equal(await p.evaluate(() => JSON.stringify(PLAYER_DECK)), old.d); await act(p, 'ab-use'); await p.waitForFunction(() => MODAL && MODAL.cfg.title === 'Deck saved');
  const now = await p.evaluate(i => ({ s: JSON.stringify(SLOTS[i].cards), at: ACTIVE_SLOT }), old.at); assert.equal(now.s, JSON.stringify(JSON.parse(old.s).cards)); assert.notEqual(now.at, old.at); assert.deepEqual(errors, []); await p.close();
});
test('UA-07 no free slot: a message, nothing is overwritten and the built deck stays on the screen', async () => {
  const { p, errors } = await open(1366, 768); await p.evaluate(k => openAutoBuild(k), KEY); await act(p, 'ab-build'); await ready(p);
  const before = await p.evaluate(() => { const c = { '26RBS01-006': 3 }; for (let i = 0; i < 2000 && dkFree() >= 0; i++) SLOTS[dkFree()] = { name: 'Full ' + i, cards: { ...c }, used: true }; return JSON.stringify([SLOTS, ACTIVE_SLOT]); });
  await act(p, 'ab-use'); await p.waitForFunction(() => MODAL && MODAL.cfg.title === 'No free deck slot'); await p.evaluate(() => closeModal(null));
  assert.equal(await p.evaluate(() => JSON.stringify([SLOTS, ACTIVE_SLOT])), before); assert.ok(await p.evaluate(() => AB.face === 'show' && AB.list.length === 1 && !!document.querySelector('[data-a="ab-use"]'))); assert.deepEqual(errors, []); await p.close();
});
