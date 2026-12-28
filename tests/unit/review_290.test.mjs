// v0.290.0 owner review: back button (13zf), themed list picker (13zg), own decks for the CPU, player name, favourite deck, Auto Build search and card size, the magnifier, long names
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open(mob = false, vp = mob ? { width: 390, height: 780 } : { width: 1280, height: 760 }) {
  const cx = await (await getBrowser()).newContext({ viewport: vp, isMobile: mob, hasTouch: mob }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.closeModal(null); BS.SETTINGS.anim = 'off'; }); return { cx, page, errors };
}
const view = p => p.evaluate(() => document.querySelector('.app-view.active').id), back = async p => { await p.evaluate(() => history.back()); await p.waitForTimeout(120); };

test('R290-08a the back button goes to the page before, closes what is open first, and says so on Home before it leaves', async () => {
  for (const mob of [true, false]) {
    const { cx, page, errors } = await open(mob), nav = v => page.locator(`[data-nav="${v}"]:visible`).first().click(); page.setDefaultTimeout(8000);
    await nav('view-play'); await nav('view-decks'); await nav('view-library'); await back(page); assert.equal(await view(page), 'view-decks');
    await page.evaluate(() => { uiInfo('Hello', 'x'); }); await page.mouse.click(5, 5); await page.evaluate(() => { if (!MODAL) uiInfo('Hello', 'x'); }); await back(page);
    assert.deepEqual([await view(page), await page.evaluate(() => !!MODAL)], ['view-decks', false], 'a dialog closes, the page stays');
    await back(page); assert.equal(await view(page), 'view-play'); await back(page); assert.equal(await view(page), 'view-lobby');
    await back(page); assert.equal(await page.evaluate(() => document.querySelector('#back-say').className), 'on'); await page.waitForTimeout(150);
    assert.deepEqual([await view(page), await page.evaluate(() => BACK.n)], ['view-lobby', 0], 'nothing of ours is left: the next press is the browser\'s own'); assert.deepEqual(errors, []); await cx.close();
  }
});
test('R290-08b back in a match asks first and never answers a question of the engine', async () => {
  const { cx, page, errors } = await open(true);
  const r = await page.evaluate(async () => { const w = ms => new Promise(z => setTimeout(z, ms)), o = []; window.G = BS.testSetup(); switchView('view-playmat'); BS.render(); goBack(); await w(50); o.push(MODAL && MODAL.cfg.title); goBack(); await w(50); o.push(!!MODAL, document.querySelector('.app-view.active').id, G.over);
    let got = 'open'; modal({ title: 'Choose a target', html: '', buttons: [{ label: 'A', value: 1 }, { label: 'No', value: null }] }).then(v => { got = v; }); goBack(); goBack(); await w(50); o.push(got, !!MODAL); return o; });
  assert.deepEqual(r, ['Concede the match?', false, 'view-playmat', false, 'open', true]); assert.deepEqual(errors, []); await cx.close();
});
test('R290-08c Backspace goes back on a PC, but not while typing and not on Home', async () => {
  const { cx, page } = await open(); await page.evaluate(() => { switchView('view-library'); }); await page.focus('#lib-search').catch(() => page.evaluate(() => document.querySelector('#view-library input').focus()));
  await page.keyboard.type('ab'); await page.keyboard.press('Backspace'); assert.equal(await view(page), 'view-library'); await page.evaluate(() => /** @type {any} */ (document.activeElement).blur()); await page.keyboard.press('Backspace'); assert.equal(await view(page), 'view-lobby'); await page.keyboard.press('Backspace'); assert.equal(await view(page), 'view-lobby'); await cx.close();
});
test('R290-02a every list opens in the look of Aeterna, sets the same value and tells the page; keys work', async () => {
  for (const mob of [true, false]) {
    const { cx, page, errors } = await open(mob); await page.evaluate(() => { switchView('view-settings'); setSection('anim'); });
    await page.click('#set-speed'); assert.equal(await page.getAttribute('#pkr', 'class'), mob ? 'ph' : 'pc'); await page.click('#pkr .pk-o:has-text("Fast")');
    assert.deepEqual(await page.evaluate(() => [!!document.querySelector('#pkr'), BS.SETTINGS.speed, document.querySelector('#set-speed').value]), [false, 'fast', 'fast']);
    if (!mob) { await page.focus('#set-speed'); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); assert.equal(await page.evaluate(() => BS.SETTINGS.speed), 'normal'); await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); assert.deepEqual(await page.evaluate(() => [!!document.querySelector('#pkr'), document.activeElement.id]), [false, 'set-speed']); }
    const box = await page.evaluate(() => { switchView('view-play'); pickerOpen(document.querySelector('#play-cpu'), false); const q = document.querySelector('.pk-box').getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight + 1 && document.querySelector('.pk-l').scrollWidth <= document.querySelector('.pk-l').clientWidth; }); assert.ok(box);
    assert.deepEqual(errors, []); await cx.close();
  }
});
test('R290-02b the CPU can play one of your own decks; a deck that is not legal is not offered and is not used', async () => {
  const { cx, page } = await open();
  const r = await page.evaluate(() => { const o = [], legal = PREBUILT.find(d => !d.hidden && !d.missing && validateDeck(d.cards, 'standard').ok); setFormat('standard'); SLOTS[2] = { name: 'Mine Three', cards: { ...legal.cards }, used: true }; SLOTS[3] = { name: 'Broken', cards: { [Object.keys(legal.cards)[0]]: 1 }, used: true }; switchView('view-play'); renderLobby();
    const v = [...document.querySelectorAll('#play-cpu option')].map(x => x.value); o.push(v.includes('slot:2'), v.includes('slot:3')); BS.SETTINGS.cpuDeck = 'slot:2'; const d = cpuDeckFor('standard', 5); o.push(CPU_DECK_NAME, JSON.stringify(d) === JSON.stringify(legal.cards)); BS.SETTINGS.cpuDeck = 'slot:3'; const e = cpuDeckFor('standard', 5); o.push(CPU_DECK_NAME !== 'Broken' && validateDeck(e, 'standard').ok); return o; });
  assert.deepEqual(r, [true, false, 'Mine Three', true, true]); await cx.close();
});
test('R290-04 a tap on the name edits it: Enter saves, Escape keeps the old one, HTML is text, it survives a reload', async () => {
  const { cx, page, errors } = await open(true); await page.evaluate(() => switchView('view-profile')); assert.equal((await page.textContent('#pf-name')).trim(), 'Player');
  await page.click('#pf-name'); await page.fill('#pf-namein', '  <b>Dan</b>  Bashin '); await page.keyboard.press('Enter'); assert.equal((await page.textContent('#pf-name')).trim(), '<b>Dan</b> Bashin'); await page.click('#pf-name'); await page.fill('#pf-namein', 'Other'); await page.keyboard.press('Escape'); assert.equal((await page.textContent('#pf-name')).trim(), '<b>Dan</b> Bashin');
  await page.reload(); await page.waitForFunction(() => !!window.BS); assert.deepEqual(await page.evaluate(() => [pfName(), document.querySelector('#pc-name').textContent]), ['<b>Dan</b> Bashin', '<b>Dan</b> Bashin'], 'also in the bar of the page'); assert.deepEqual(errors, []); await cx.close();
});
test('R290-05 a long favourite deck name is cut with dots inside its box and opens My Decks', async () => {
  for (const mob of [true, false]) {
    const { cx, page } = await open(mob);
    const r = await page.evaluate(() => { const n = 'Revolutionary Gallet The Superlongdeckname', h = Array.from({ length: 3 }, () => ({ t: 1, fmt: 'standard', won: true, turns: 9, you: n, cpu: 'B' })); HISTORY.length = 0; HISTORY.push(...h); switchView('view-profile'); const c = document.querySelector('.kp-deck'); if (!c) return document.querySelector('#pf-page .kpi').textContent; const b = c.querySelector('b'), o = [getComputedStyle(b).textOverflow, b.scrollWidth > b.clientWidth, c.scrollWidth <= c.clientWidth, c.title === n]; c.click(); o.push(document.querySelector('.app-view.active').id); return o; });
    assert.deepEqual(r, ['ellipsis', true, true, true, 'view-decks']); await cx.close();
  }
});
test('R290-10 Auto Build finds a card with a letter missing, doubled or changed, with words in any order; nonsense finds nothing; a card of the other format is offered', async () => {
  const { cx, page } = await open();
  const r = await page.evaluate(() => { const has = (q, re, f = 'eternal') => (abFind(q, f, 24) || []).some(id => re.test(CARDS[id].name)); return [has('Sagito', /Sagitto/), has('sagitto-apollo', /Sagitto-Apollo/), has('apollodragon sagito', /Sagitto-Apollo/), has('Sagitto Apolodragn', /Sagitto-Apollo/), (abFind('zzqqxxv', 'eternal', 24) || []).length, abFind('  ', 'eternal', 24)]; });
  assert.deepEqual(r, [true, true, true, true, 0, null]); await cx.close();
});
test('R290-09 Auto Build has S, M and L cards: three sizes, kept after a reload', async () => {
  const { cx, page } = await open(true); await page.evaluate(() => { switchView('view-autobuild'); renderAutoBuild(); }); const W = [];
  for (const v of ['s', 'm', 'l']) { await page.click(`[data-a="ab-size"][data-v="${v}"]`); W.push(await page.evaluate(() => Math.round(document.querySelector('.ab-tile').getBoundingClientRect().width))); }
  assert.ok(W[0] + 8 < W[1] && W[1] + 8 < W[2], W.join()); await page.reload(); await page.waitForFunction(() => !!window.BS); assert.equal(await page.evaluate(() => abSize()), 'l'); await cx.close();
});
test('R290-12 the magnifier stands in the lower left corner of a card, on the phone and on a PC, also in the Hand', async () => {
  for (const mob of [true, false]) {
    const { cx, page } = await open(mob);
    const r = await page.evaluate(() => { const G = window.G = BS.testSetup(), id = Object.values(CARDS).find(c => c.type === 'Spirit' && !c.token).id, a = BS.mkInst(id); a.cores = 1; G.p.player.spirits.push(a); G.p.player.hand.push(BS.mkInst(id)); switchView('view-playmat'); BS.render(); document.querySelectorAll('#view-playmat .hand-area .tcg-card').forEach(e => e.classList.add('sel'));
      return [...document.querySelectorAll('#view-playmat .mag-btn')].filter(b => b.getClientRects().length).map(b => { const q = b.getBoundingClientRect(), c = b.closest('.card,.hand-card,[data-uid]') || b.parentElement, p = c.getBoundingClientRect(); return q.left - p.left < p.width / 3 && p.bottom - q.bottom < p.height / 3; }); });
    assert.ok(r.length && r.every(Boolean), (mob ? 'phone ' : 'PC ') + r); await cx.close();
  }
});

const ART = `(() => { const c = document.createElement('canvas'); c.width = 675; c.height = 983; const x = c.getContext('2d'); x.fillStyle = '#2040a0'; x.fillRect(0, 0, 675, 983); x.fillStyle = '#d02020'; x.fillRect(200, 120, 160, 160); return c.toDataURL('image/png'); })()`;      // a made-up picture: blue with one red square
test('R290-03a every pixel art avatar is a real card with its own window inside the picture: one for each of the six colors in the eight series, thirteen Zodiac X Rares, twelve TwelveGodKings', async () => {
  const { cx, page, errors } = await open(true), r = await page.evaluate(() => { const o = ['red', 'purple', 'green', 'white', 'yellow', 'blue'], bad = [], ids = new Set();
    BS.PIXELS.forEach(([, L], e) => L.forEach(([id, who], i) => { ids.add(id); const c = BS.CARDS[id], k = c && (c.colors || [c.symbol]), b = BS.PX_BOX[id]; if (!c || !who || (e < 8 && !k.includes(o[i])) || (e === 8 && !/Galaxian/.test(c.families)) || (e === 9 && !c.name.includes('TwelveGodKing')) || !b || BS.pxKey(id) !== [id, ...b].join()) bad.push(id); }));
    return { n: BS.PIXELS.map(e => e[1].length), bad, cards: ids.size, unused: Object.keys(BS.PX_BOX).filter(id => !ids.has(id)) }; });
  assert.deepEqual(r, { n: [6, 6, 6, 6, 6, 6, 6, 6, 13, 12], bad: [], cards: 68, unused: [] }); assert.deepEqual(errors, []); await cx.close();
});
test('R290-03b any card can be the avatar: search, a tap on the picture, the sliders; the dots come from the card picture, and without a picture a letter stays', async () => {
  const { cx, page, errors } = await open(true), r = await page.evaluate(async art => {
    const w = ms => new Promise(x => setTimeout(x, ms)), q = s => document.querySelector(s), out = {}, set = (s, v, t) => { const e = q(s); e.value = v; e.dispatchEvent(new Event(t, { bubbles: true })); };
    BS.switchView('view-profile'); q('#pf-page [data-a="pf-avatars"]').click(); await w(60); set('#px-era', 'Brave', 'change');
    q('#av-dlg [data-v="px:BS10-X04"]').click(); out.preset = BS.AVATAR; out.letter = [q('.av-me b').textContent, !!q('.av-me i')]; BS.setAvatar('px:NOPE'); BS.setAvatar('pixel'); out.refused = BS.AVATAR;
    IMG['BS01-X01'] = eval(art); q('[data-a="px-open"]').click(); set('#px-q', 'odin', 'input'); out.word = /\bOdin/.test(q('.px-hit').textContent); set('#px-q', 'BS01-X01', 'input'); q('.px-hit').click();
    out.own = [BS.AVATAR, BS.PX_MINE]; set('#px-z', 40, 'change'); out.size = BS.PX_MINE.split(',')[3];
    const m = q('#px-map'), b = m.getBoundingClientRect(); m.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: b.left + b.width * 280 / 675, clientY: b.top + b.width * 200 / 675 })); out.tap = [21, 10, 40].every((v, i) => Math.abs(BS.PX_MINE.split(',')[i + 1] - v) <= 1);
    for (let i = 0; i < 60 && !BS.PX_DONE[BS.PX_MINE]; i++) await w(50); const im = new Image(); im.src = BS.PX_DONE[BS.PX_MINE]; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const P = (a, d) => { const v = x.getImageData(a, d, 1, 1).data; return v[0] > v[2] ? 'red' : 'blue'; };
    out.dots = [im.naturalWidth, P(32, 32), P(4, 32), P(32, 4), P(60, 60)]; out.shown = /pixelated/.test(q('.av-me i').style.cssText); out.kept = [localStorage.getItem('bse.avatar.v1'), localStorage.getItem('bse.avatar.pixel.v1') === BS.PX_MINE, localStorage.getItem('bse.avatar.dots.v1') === BS.PX_MINE + '|' + BS.PX_DONE[BS.PX_MINE]]; BS.closeModal(null); return out;
  }, ART);
  assert.deepEqual(r, { preset: 'px:BS10-X04', letter: ['M', false], refused: 'px:BS10-X04', word: true, own: ['pixel', 'BS01-X01,42,33,40'], size: '40', tap: true, dots: [64, 'red', 'blue', 'blue', 'blue'], shown: true, kept: ['pixel', true, true] });
  const back = async () => { await page.reload(); await page.waitForFunction(() => !!window.BS); return page.evaluate(() => { const i = document.querySelector('.av-me i'); return [BS.AVATAR, BS.PX_MINE.split(',')[0], !!i && /pixelated/.test(i.style.cssText)]; }); };
  assert.deepEqual(await back(), ['pixel', 'BS01-X01', true], 'the own one is there after a restart, without the card picture');
  await page.evaluate(async art => { IMG['BS10-X04'] = eval(art); BS.setAvatar('px:BS10-X04'); for (let i = 0; i < 60 && !(localStorage.getItem('bse.avatar.dots.v1') || '').startsWith('BS10-X04'); i++) await new Promise(r => setTimeout(r, 50)); }, ART);
  assert.deepEqual(await back(), ['px:BS10-X04', 'BS01-X01', true], 'and so is a ready-made one'); assert.deepEqual(errors, []); await cx.close();
});
test('R290-03c a stored window with foreign text is refused, and one outside the picture is moved inside', async () => {
  const { cx, page, errors } = await open(true), r = await page.evaluate(() => ['<img src=x>,1,2,3', 'toString,1,2,3', 'BS01-X01', 'BS01-X01,"onload=1,x,y', 'BS01-X01,95,999,40', 'BS01-X01,-5,3,500'].map(BS.pxRead).concat(String(Object.keys(BS.PX_DONE))));
  assert.deepEqual(r, ['', '', '', 'BS01-X01,0,0,16', 'BS01-X01,60,105,40', 'BS01-X01,0,3,90', '']); assert.deepEqual(errors, []); await cx.close();
});
