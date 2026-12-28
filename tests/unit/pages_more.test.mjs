// v0.289.0 (docs/ai/battle-fx-plan.md section 11): the tapped picture grows into the card page, a sheet closes when it is pulled down, the result counts up, the marker of a tab row slides
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open(mob = false, vp = mob ? { width: 390, height: 780 } : { width: 1100, height: 760 }) {
  const cx = await (await getBrowser()).newContext({ viewport: vp, isMobile: mob, hasTouch: mob }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.closeModal(null); BS.SETTINGS.anim = 'full'; PAGE_FX.test = true; window.w = ms => new Promise(r => setTimeout(r, ms)); window.mbox = () => document.querySelector('#action-modal .modal-box');
    window.pull = async (dy, slow = 0) => { const b = mbox(), r = b.getBoundingClientRect(), x = r.left + 40, y = r.top + 20, ev = (t, yy) => b.dispatchEvent(new TouchEvent(t, { bubbles: true, cancelable: true, touches: t === 'touchend' ? [] : [new Touch({ identifier: 1, target: b, clientX: x, clientY: yy })] })); ev('touchstart', y); for (let i = 1; i <= 6; i++) { ev('touchmove', y + dy * i / 6); await w(8 + slow); } const mid = b.style.translate; ev('touchend', y + dy); await w(420); return mid; }; });
  return { cx, page, errors };
}
test('PM-01 the picture tapped in the Library is where the large one starts; opened by a link nothing grows', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { switchView('view-library'); await w(600); const t = document.querySelector('#lib-grid .tile'), pic = [...t.querySelectorAll('.cface')].find(e => e.getBoundingClientRect().width), a = pic.getBoundingClientRect(); t.click();
    const big = document.querySelector('#cp-tilt'), A = big.getAnimations().find(x => x.id === 'page'); if (!A) return ['no animation']; A.pause(); A.currentTime = 0; const b = big.querySelector('.cibig').getBoundingClientRect(), near = Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) < 4 && Math.abs(a.width - b.width) < 3; A.finish(); await w(20);
    const done = getComputedStyle(big).translate; switchView('view-library'); openCardPage(Object.keys(CARDS)[40]); return [near, done, document.querySelector('#cp-tilt').getAnimations().some(x => x.id === 'page' && x.effect.getKeyframes()[0].scale)]; });
  assert.deepEqual(r, [true, 'none', false]); assert.deepEqual(errors, []); await cx.close();
});
test('PM-02 a sheet pulled down closes like Escape; a short pull, a PC window and a question of the match do not close', async () => {
  const { cx, page, errors } = await open(true);
  const r = await page.evaluate(async () => { const o = [], up = () => document.querySelector('#action-modal').classList.contains('active'); let got = 'open'; const ask = c => { got = 'open'; BS.modal(c).then(v => { got = v; }); }; const info = { uiOnly: true, title: 'A', html: '<p>x</p>', buttons: [{ label: 'Close', value: null }] };
    ask(info); await w(400); o.push(await pull(160), got, up(), mbox().style.translate); ask(info); await w(400); await pull(30, 30); o.push(got, up()); BS.closeModal(null); await w(20);
    ask({ title: 'Question', html: '<p>x</p>', buttons: [{ label: 'Yes', value: 1 }, { label: 'No', value: 0 }] }); await w(400); const m = parseFloat((await pull(200)).split(' ')[1]); o.push(m < 27, got, up(), mbox().style.translate); BS.closeModal(null);
    BS.SETTINGS.anim = 'off'; ask(info); await w(60); await pull(160); o.push(got, up()); return o; });
  assert.deepEqual(r, ['0px 160px', null, false, '', 'open', true, true, 'open', true, '', null, false]); assert.deepEqual(errors, []); await cx.close();
  const pc = await open(); const q = await pc.page.evaluate(async () => { BS.modal({ uiOnly: true, title: 'A', html: 'x', buttons: [{ label: 'Close', value: null }] }); await w(300); await pull(200); return document.querySelector('#action-modal').classList.contains('active'); }); assert.equal(q, true); await pc.cx.close();
});
test('PM-03 the numbers of the result count up once; a tap shows the true ones at once; with Animations Off they never move', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const G = BS.testSetup(); window.G = G; G.meta = { fmt: 'standard', you: 'A', cpu: 'B' }; G.over = true; G.winner = 'player'; G.turnNo = 23; const N = () => [...document.querySelectorAll('.rs-tile b')].map(e => e.textContent).join(), o = [];
    BS.closeModal(null); showGameOver(); const t = N(); await w(180); o.push(N() !== t); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); o.push(N() === t); await w(80); o.push(N() === t); BS.closeModal('board'); showGameOver(); await w(120); o.push(N() === t); BS.closeModal('board');
    const g2 = window.G = BS.testSetup(); g2.meta = G.meta; g2.over = true; g2.winner = 'opponent'; g2.turnNo = 9; showGameOver(); const t2 = N(); await w(1900); o.push(N() === t2); BS.closeModal('board'); const g3 = BS.testSetup(); g3.meta = G.meta; g3.over = true; g3.turnNo = 9; BS.SETTINGS.anim = 'off'; showGameOver(); const t3 = N(); await w(200); o.push(N() === t3); return o; });
  assert.deepEqual(r, [true, true, true, true, true, true]); assert.deepEqual(errors, []); await cx.close();
});
test('PM-03b the counting numbers write to the page a few times only, never in every frame; a phone that was slow in the match gets the plain result', async () => {
  const { cx, page } = await open();
  const r = await page.evaluate(async () => { const go = async low => { const G = window.G = BS.testSetup(); G.meta = { fmt: 'standard', you: 'A', cpu: 'B' }; G.over = true; G.winner = 'player'; G.turnNo = 60; CV.low = low; let n = 0; showGameOver(); const m = new MutationObserver(() => n++); m.observe(document.querySelector('.rs-tiles'), { childList: true, subtree: true, characterData: true }); await w(1500); m.disconnect(); BS.closeModal('board'); return n; }; return [await go(0), await go(1)]; });
  assert.ok(r[0] > 2 && r[0] <= 20, String(r[0])); assert.equal(r[1], 0); await cx.close();
});
test('PM-04 the marker of a tab row and the sheet of a lobby tile move and are gone again; the Deck Builder has none', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const o = [], n = () => document.querySelectorAll('.pg-ghost').length; switchView('view-settings'); await w(400); const s = [...document.querySelectorAll('#set-mode button')], b = s.find(x => x.getAttribute('aria-pressed') !== 'true'); b.click(); await w(40); o.push(n()); await w(700); o.push(n(), getComputedStyle(b).opacity);
    switchView('view-lobby'); await w(300); document.querySelector('#home-tiles .tile2').click(); o.push(n()); await w(800); o.push(n(), document.querySelector('.app-view.active').id !== 'view-lobby'); BS.SETTINGS.anim = 'off'; switchView('view-lobby'); document.querySelector('#home-tiles .tile2').click(); await w(30); o.push(n()); return o; });
  assert.deepEqual(r, [1, 0, '1', 1, 0, true, 0]); assert.deepEqual(errors, []); await cx.close();
});
