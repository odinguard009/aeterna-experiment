// v0.286.0 (owner review 2026-12-28): pictures sit on their card on a phone too, a Brave moves with its Spirit, one shield per colour, quiet frequent sounds, movement between pages
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open(vp = { width: 390, height: 780 }, mob = true) {
  const cx = await (await getBrowser()).newContext({ viewport: vp, isMobile: mob, hasTouch: mob }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.closeModal(null); BS.SETTINGS.anim = 'off'; const G = BS.testSetup(); window.G = G; window.w = ms => new Promise(r => setTimeout(r, ms)); const id = f => Object.values(CARDS).find(c => !c.token && f(c)).id;
    window.SP = id(c => c.type === 'Spirit' && c.rcode === 'C'); window.BV = id(c => c.type === 'Brave'); window.put = (k, i = SP) => { const a = BS.mkInst(i); a.cores = 1; G.p[k].spirits.push(a); return a; };
    window.mid = e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }; window.full = () => { BS.render(); BS.fxCueReset(); BS.render(); BS.aeQueueReset(); BS.SETTINGS.anim = 'full'; BS.render(); BS.aeQueueReset(); }; return 1; });
  return { cx, page, errors };
}
test('AN-01 the canvas has the size of the page area, also where 100vh is taller (a phone with its address bar), and follows a resize', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { put('player'); full(); const real = innerHeight; Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => real - 60 }); cvPlay(700, () => {}); await w(150); const c = document.querySelector('.ae-cv'), a = c.getBoundingClientRect(), k = Math.min(devicePixelRatio, 1.4);
    const o = [a.width === innerWidth, a.height === real - 60, c.height === Math.round((real - 60) * k)]; Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => real }); dispatchEvent(new Event('resize')); o.push(c.getBoundingClientRect().height === real); return o; });
  assert.deepEqual(r, [true, true, true, true]); assert.deepEqual(errors, []); await cx.close();
});
test('AN-02 a strike is drawn between the cards where they are in this frame, also after the row has moved', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const A = put('player'), B = put('opponent'); put('opponent'); full(); const L = [], old = STRIKE_DRAW.plain, keep = { ...STRIKE_DRAW }; for (const k in STRIKE_DRAW) STRIKE_DRAW[k] = (x, g, ms) => { const a = mid(fieldEl(A.uid)), b = mid(fieldEl(B.uid)); L.push(Math.max(Math.abs(g.ax - a[0]), Math.abs(g.ay - a[1]), Math.abs(g.bx - b[0]), Math.abs(g.by - b[1]))); };
    const at = u => rectOf(fieldEl(u)); strikeView({ side: 'player', uid: A.uid, foes: [B.uid], down: [], fall: false, life: 0, bp: 3000 }, at, u => CARDS[(u === A.uid ? A : B).id], G.turnNo); await w(60); document.getElementById('app').style.transform = 'translateX(30px)'; await w(330); Object.assign(STRIKE_DRAW, keep); await w(900); return [L.length > 5, Math.max(...L) < 14, Math.round(Math.max(...L))]; });
  assert.deepEqual(r.slice(0, 2), [true, true], String(r)); assert.deepEqual(errors, []); await cx.close();
});
test('AN-03 a Brave stays on its Spirit while the row slides (the distance between them never changes)', async () => {
  for (const style of ['strip', undefined]) {
    const { cx, page, errors } = await open();
    const r = await page.evaluate(async style => { if (style) BS.SETTINGS.braveLook = style; put('player'); const A = put('player'); A.brave = BS.mkInst(BV); full(); const S = () => fieldEl(A.uid), slot = S().closest('.fslot,.slot'), bro = [...slot.querySelectorAll('*')].filter(e => e !== S() && !S().contains(e) && !e.contains(S()) && e.getBoundingClientRect().width > 20)[0]; if (!bro) return ['no brave element'];
      const d0 = (() => { const a = mid(S()), q = mid(bro); return [q[0] - a[0], q[1] - a[1]]; })(), x0 = mid(S())[0]; G.p.player.spirits.shift(); BS.render(); let off = 0, moved = 0; for (let i = 0; i < 60; i++) { await new Promise(requestAnimationFrame); const s2 = S(), sl = s2.closest('.fslot,.slot'), b2 = [...sl.querySelectorAll('*')].filter(e => e !== s2 && !s2.contains(e) && !e.contains(s2) && e.getBoundingClientRect().width > 20)[0], a = mid(s2), q = mid(b2); off = Math.max(off, Math.abs(q[0] - a[0] - d0[0]), Math.abs(q[1] - a[1] - d0[1])); moved = Math.max(moved, Math.abs(a[0] - x0)); await w(18); } return [off < 1.5, moved > 5, off, moved]; }, style);
    assert.deepEqual(r.slice(0, 2), [true, true], String(style) + ' ' + r); assert.deepEqual(errors, []); await cx.close();
  }
});
test('AN-04 a card comes into a full row on a phone with its address bar: the light is on the screen where the card is, in every frame while the row slides', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const real = innerHeight; Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => real - 60 }); for (let i = 0; i < 6; i++) put('player'); full();
    const L = [], S = [], keep = tierDraw, X = Object.values(CARDS).find(c => c.rcode === 'M' && c.type === 'Spirit'); let u = 0;
    window.tierDraw = (t, x, g, p) => { const e = fieldEl(u), c = x.canvas, a = c.getBoundingClientRect(), m = x.getTransform(); if (e) { const s = mid(e.closest('.fslot,.slot')); S.push(s[0]); L.push(Math.hypot(a.x + (m.a * g.x + m.e) * a.width / c.width - s[0], a.y + (m.d * g.y + m.f) * a.height / c.height - s[1])); } keep(t, x, g, p); };
    const c = put('player', X.id); u = c.uid; BS.render(); await w(1800); return [L.length > 5, Math.max(...L) < 6, Math.round(Math.max(...L)), Math.round(Math.max(...S) - Math.min(...S))]; });
  assert.deepEqual(r.slice(0, 2), [true, true], String(r)); assert.deepEqual(errors, []); await cx.close();
});
test('SH-01 one shield per colour, none of them like another; an Ultimate has the gold form; several colours: the first; no colour: steel', async () => {
  const { cx, page, errors } = await open({ width: 1000, height: 760 }, false);
  const r = await page.evaluate(() => { const px = (k, u) => { const c = shieldImg(k, u), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = ''; for (let i = 0; i < d.length; i += 4 * 3079) s += [d[i] >> 5, d[i + 1] >> 5, d[i + 2] >> 5, d[i + 3] >> 6]; return s; }; const all = SHIELD_KEYS.flatMap(k => [px(k, false), px(k, true)]);
    return [SHIELD_KEYS.length, new Set(all).size, shieldKey({ colors: ['blue', 'red'] }), shieldKey({ colors: [] }), shieldKey({ symbol: 'green' }), shieldKey(null), strikeGeo({ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }, null, { type: 'Ultimate', colors: ['white'] }).ult]; });
  assert.deepEqual(r, [7, 14, 'blue', 'none', 'green', 'none', true]); assert.deepEqual(errors, []); await cx.close();
});
test('SN-01 the sound of a moved card or core keeps a pause of 150 ms, a large effect 90 ms; Page sounds Off is silent', async () => {
  const { cx, page } = await open({ width: 1000, height: 760 }, false);
  const r = await page.evaluate(async () => { BS.SETTINGS.sound = true; switchView('view-lobby'); const run = async n => { BS.SND.log = []; for (let i = 0; i < 10; i++) { snd(n); await w(30); } return BS.SND.log.length; }; const a = await run('turncard'), b = await run('destroy'); PAGE_FX.test = true; BS.SND.log = []; switchView('view-play'); await w(200); switchView('view-lobby'); const on = BS.SND.log.filter(x => /page/.test(x)); await w(200); BS.SETTINGS.pageSound = false; BS.SND.log = []; switchView('view-play'); return [a > 0 && a <= 4, b >= a && b > 0, on, BS.SND.log.length]; });
  assert.deepEqual(r, [true, true, ['(page)', '(pageback)'], 0]); await cx.close();
});
test('PG-01 pages: the new page moves in from its side and is complete at once, the old one leaves; the Deck Builder only fades; Reduced and Off: nothing moves', async () => {
  const { cx, page, errors } = await open({ width: 1200, height: 800 }, false);
  const r = await page.evaluate(async () => { BS.SETTINGS.anim = 'full'; PAGE_FX.test = true; const A = id => document.getElementById(id).getAnimations().filter(a => a.id === 'page').map(a => a.effect.getKeyframes()[0].translate).filter(Boolean); const o = [];
    PAGE_FX.test = false; switchView('view-lobby'); PAGE_FX.test = true; switchView('view-library'); o.push(A('view-library')[0], document.getElementById('view-library').classList.contains('active'), document.getElementById('view-lobby').classList.contains('leaving')); await w(500); o.push(document.querySelectorAll('.leaving').length, document.getElementById('view-lobby').offsetParent === null);
    switchView('view-lobby'); o.push(A('view-lobby')[0]); switchView('view-deckbuilder'); o.push(String(A('view-deckbuilder')[0])); await w(500); BS.SETTINGS.anim = 'reduced'; switchView('view-decks'); o.push(document.getElementById('view-decks').getAnimations().filter(a => a.id === 'page').length); switchView('view-decks'); return o; });
  assert.deepEqual(r, ['22px', true, true, 0, true, '-22px', 'undefined', 0]); assert.deepEqual(errors, []); await cx.close();
});

test('PG-02 between two pages the screen is never empty, and the cards are read in small slices before the Library is opened', async () => {
  const p = await (await getBrowser()).newPage({ viewport: { width: 390, height: 780 } }); await p.goto(GAME_URL); await p.waitForFunction(() => !!window.BS);
  const r = await p.evaluate(async () => {
    BS.closeModal(null); BS.SETTINGS.anim = 'full'; PAGE_FX.test = true; const w = ms => new Promise(q => setTimeout(q, ms)); switchView('view-lobby'); await w(700); switchView('view-play'); let low = 1;
    const A = document.getAnimations().filter(a => a.id === 'page'); A.forEach(a => a.pause()); const o = document.getElementById('view-lobby'), v = document.getElementById('view-play'), op = e => Number(getComputedStyle(e).opacity);
    for (let t = 0; t <= 200; t += 20) { A.forEach(a => { a.currentTime = t; }); low = Math.min(low, 1 - (1 - op(o)) * (1 - op(v))); }
    const R = e => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight].join(), both = [R(v), R(o)];
    A.forEach(a => a.finish()); await w(50); both.push(R(v)); let worst = 0; const ob = new PerformanceObserver(l => l.getEntries().forEach(e => { worst = Math.max(worst, e.duration); })); ob.observe({ type: 'longtask' }); warmCards(); for (let i = 0; i < 200 && !PAGE_FX.warm; i++) await w(100);
    const left = Object.keys(CARDS).filter(k => { const d = Object.getOwnPropertyDescriptor(CARDS, k); return d && d.get; }).length; return { low, both, worst, warm: PAGE_FX.warm, left };
  });
  assert.ok(r.low > .45, JSON.stringify(r)); assert.ok(r.both.every(q => q === r.both[2]) && !/,0$/.test(r.both[0]), JSON.stringify(r)); assert.ok(r.warm && r.left === 0 && r.worst < 120, JSON.stringify(r)); await p.close();
});
