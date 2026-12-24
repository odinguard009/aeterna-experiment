// v0.111.0 (card images): the Library browse grid — every card in a searchable, windowed grid (the player's card
// images show where they were added), filtered by set/type, and a tap zooms the card. Reuses the deck builder's card
// index and grid CSS, so it is UI-only: no engine or rules change.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, openGame, GAME_URL } from './lib/game.mjs';

let ctx = null;
after(async () => { if (ctx) await ctx.close(); await closeBrowser(); });

test('CIMG-1 the Library browse grid shows every card, filters by search and zooms a card', async () => {
  const b = await getBrowser(); ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const g = await openGame();
  const page = g.page;
  await page.click('#app-nav [data-a="go-lib"]');
  await page.waitForFunction(() => document.querySelectorAll('#lib-grid .tile').length > 0);
  const initial = await page.evaluate(() => ({
    cards: document.querySelectorAll('#lib-grid .tile').length,
    sets: document.querySelectorAll('#lib-set option').length,
    types: [...document.querySelectorAll('#lib-types .chip')].map(o => o.textContent),
    count: document.getElementById('lib-count').textContent,
  }));
  assert.ok(initial.cards > 0, 'the grid renders a window of cards');
  assert.ok(initial.sets > 10, 'the set selector is populated');
  assert.deepEqual(initial.types, ['Spirit', 'Ultimate', 'Brave', 'Nexus', 'Magic', 'Contract', 'Mirage', 'Rebirth']);
  assert.match(initial.count, /\d[\d,]* card\(s\) shown/, 'the count note reports how many cards are shown');

  // search narrows the grid to the one card (its id is the unique search key)
  await page.click('#lib-complete');   // the page starts on "Complete Effects Only"; the card below may be a "!" card
  await page.fill('#lib-search', 'BS44-001');
  await page.waitForFunction(() => /1 card\(s\) shown/.test(document.getElementById('lib-count').textContent));
  await page.waitForFunction(() => document.querySelectorAll('#lib-grid .tile').length <= 2, null, { timeout: 5000 }).catch(() => {});      // v0.164: the count note updates before the grid has re-rendered
  const narrowed = await page.evaluate(() => document.querySelectorAll('#lib-grid .tile').length);
  assert.ok(narrowed <= 2, 'search narrowed the grid to the matching card');

  // the set filter also narrows, then clearing restores the full grid
  await page.fill('#lib-search', '');
  await page.selectOption('#lib-set', 'BS44');
  await page.waitForFunction((before) => {
    const t = document.getElementById('lib-count').textContent;
    return /card\(s\) shown/.test(t) && t !== before;
  }, initial.count);
  await page.selectOption('#lib-set', '');
  await page.waitForFunction(() => document.querySelectorAll('#lib-grid .tile').length > 0);

  // toolbar: a type chip narrows, "Clear" restores, the Complete-only chip widens to the "!" cards
  const all = await page.evaluate(() => document.getElementById('lib-count').textContent);
  await page.click('#lib-types [data-v="types:Magic"]');
  await page.waitForFunction(b => document.getElementById('lib-count').textContent !== b, all);
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('#lib-grid .tile')].length > 0), 'Magic cards listed');
  await page.click('#lib-clear [data-a="lib-clear"]');
  await page.waitForFunction(b => document.getElementById('lib-count').textContent === b, all);

  // tapping a card opens the card page (v0.137.0) with the card face
  await page.click('#lib-grid .tile');
  await page.waitForFunction(() => document.getElementById('view-card').classList.contains('active'));
  const zoom = await page.evaluate(() => ({
    active: document.getElementById('view-card').classList.contains('active'),
    hasFace: !!document.querySelector('#cp-page .cface, #cp-page .ph'),
  }));
  assert.equal(zoom.active, true, 'the card page opened');
  assert.equal(zoom.hasFace, true, 'the page shows the card face');
  assert.deepEqual(g.errors, [], 'no page errors while browsing the Library grid');
});

test('CIMG-2 phone: a swipe that starts on the filter rows scrolls the page (it was locked to sideways)', async () => {
  const b = await getBrowser(), cx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true }), page = await cx.newPage(); await page.goto(GAME_URL); await page.waitForFunction(() => window.BS);
  await page.evaluate(() => { BS.closeModal(null); BS.switchView('view-library'); }); await page.waitForTimeout(300);
  const cdp = await cx.newCDPSession(page), at = () => page.evaluate(() => { const r = document.querySelector('#lib-tbar .r2').getBoundingClientRect(); return [Math.round(document.querySelector('#view-library .pg').scrollTop), Math.round(r.left + 40), Math.round(r.top + r.height / 2)]; });
  const swipe = async d => {
    const [, x, y] = await at(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let k = 1; k <= 12; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + d * k / 12 }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400); return (await at())[0];
  };
  const down = await swipe(-150), up = await swipe(100); assert.ok(down > 80, 'down ' + down); assert.ok(up < down - 60, 'up ' + up);
  await page.addStyleTag({ content: '#lib-tbar .r2{touch-action:pan-x!important}' }); assert.equal(await swipe(-100), up, 'the old rule locks the page'); await cx.close();
});
