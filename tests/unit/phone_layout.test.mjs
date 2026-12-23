// 2026-12-24 owner report: board parts misplaced on phones. Each test failed on v0.264.2.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
async function board(width, height) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => {
    BS.closeModal(null); BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; G.active = 'player'; BS.setStep(4);
    const of = (t, n) => Object.keys(BS.CARDS).filter(k => BS.CARDS[k].type === t && !BS.CARDS[k].token).slice(0, n);
    for (const q of [P, O]) { q.spirits = of('Spirit', 5).map(id => { const c = BS.mkInst(id); c.cores = 3; return c; }); q.nexus = of('Nexus', 2).map(id => BS.mkInst(id)); q.reserve.n = 14; }
    P.hand = of('Spirit', 8).map(id => BS.mkInst(id));
    BS.switchView('view-playmat'); BS.render();
  });
  await page.waitForTimeout(600);
  return { ctx, page, errors };
}

test('PL-01 no stat pill cuts its words, portrait and landscape', async () => {
  for (const [w, h] of [[390, 780], [412, 915], [640, 360]]) {
    const { ctx, page } = await board(w, h);
    const cut = await page.evaluate(() => [...document.querySelectorAll('#view-playmat .stat-pill')].filter(e => e.getBoundingClientRect().width && e.scrollWidth > e.clientWidth + 1).map(e => e.innerText));
    assert.deepEqual(cut, [], `${w}x${h}`); await ctx.close();
  }
});

test('PL-02 the Burst and Soul State areas stay inside their field on a low screen', async () => {
  const { ctx, page } = await board(640, 360);
  const out = await page.evaluate(() => [...document.querySelectorAll('#view-playmat .burst-area, #view-playmat .soul-area')].filter(e => e.getBoundingClientRect().width).filter(e => {
    const r = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return r.top < b.top - 1 || r.bottom > b.bottom + 1; }).map(e => e.className));
  assert.deepEqual(out, []); await ctx.close();
});

test('PL-03 the Field effects button lies on no card of your Field', async () => {
  const { ctx, page } = await board(360, 640);
  const hit = await page.evaluate(() => {
    const b = document.getElementById('fe-btn').getBoundingClientRect();
    return [...document.querySelectorAll('#app .field-row-wrapper [data-scroll^="player-"]')].some(row => {
      const w = row.getBoundingClientRect();
      return [...row.querySelectorAll('[data-a="field"]')].some(c => { const r = c.getBoundingClientRect(), right = Math.min(r.right, w.right); return right > b.left + 1 && r.left < b.right - 1 && r.bottom > b.top + 1 && r.top < b.bottom - 1; });
    });
  });
  assert.equal(hit, false); await ctx.close();
});

test('PL-04 on a low screen the dialog buttons leave the question visible', async () => {
  const { ctx, page } = await board(640, 360);
  await page.evaluate(() => { BS.modal({ uiOnly: true, title: 'Choose', html: '<p>Pick one.</p><p id="pl-body">The thing you are choosing about.</p>', buttons: ['One', 'Two', 'Three', 'Four'].map(l => ({ label: l, value: l })) }); });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({ body: document.getElementById('pl-body').getBoundingClientRect().bottom, foot: document.getElementById('modal-actions').getBoundingClientRect().top }));
  assert.ok(r.body <= r.foot + 1, JSON.stringify(r)); await ctx.close();
});

test('PL-05 the emoticon picker and the turn ribbon do not stay over a dialog or another screen', async () => {
  const { ctx, page, errors } = await board(360, 740);
  const r = await page.evaluate(async () => {
    const open = () => { document.querySelector('#view-playmat [data-a="emote"]').click(); return !!document.getElementById('emote-pop'); };
    const a = open(); BS.modal({ uiOnly: true, title: 'x', html: 'x', buttons: [{ label: 'OK', value: 1 }] }); const b = !!document.getElementById('emote-pop'); BS.closeModal(null);
    const c = open(); BS.aeRibbon('PLAYER TURN 2'); BS.switchView('view-settings'); await new Promise(res => setTimeout(res, 100));
    return [a, b, c, !!document.getElementById('emote-pop'), !!document.querySelector('#ae-fx .ae-rib')];
  });
  assert.deepEqual(r, [true, false, true, false, false]); assert.deepEqual(errors, []); await ctx.close();
});

test('PL-06 a refused "+" in the Deck Builder opens the card, instead of doing nothing', async () => {
  const { ctx, page } = await board(360, 740);
  const r = await page.evaluate(async () => {
    BS.closeModal(null); BS.setFormat('standard'); BS.switchView('view-deckbuilder'); await new Promise(res => setTimeout(res, 300));
    const b = [...document.querySelectorAll('[data-a="db-row"]')].find(e => /:1$/.test(e.dataset.v) && BS.legalityOf(e.dataset.v.slice(0, -2), BS.FORMAT));
    if (!b) return 'no illegal card listed';
    b.click(); await new Promise(res => setTimeout(res, 300));
    return document.getElementById('action-modal').classList.contains('active') || !!document.querySelector('#zoom-overlay.active');
  });
  assert.equal(r, true); await ctx.close();
});
