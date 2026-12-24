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

test('PL-01 every stat pill is whole and on screen, portrait and landscape', async () => {
  for (const [w, h] of [[320, 640], [360, 640], [375, 812], [390, 780], [393, 851], [412, 915], [568, 320], [640, 360]]) {
    const { ctx, page } = await board(w, h);
    const bad = await page.evaluate(() => [...document.querySelectorAll('#view-playmat .stat-pill')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width) return false;
      const bar = e.parentElement.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.left < Math.max(0, bar.left) - 2 || r.right > Math.min(innerWidth, bar.right) + 2; }).map(e => e.innerText));
    assert.deepEqual(bad, [], `${w}x${h}`); await ctx.close();
  }
});

test('PL-02 Burst and Soul State stay inside their field, and the Burst tag inside its card, on a low screen', async () => {
  for (const [w, h] of [[640, 360], [812, 375], [915, 412]]) {
    const { ctx, page } = await board(w, h);
    const out = await page.evaluate(() => { BS.G.p.player.burst = BS.mkInst(Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Magic')); BS.render();
      const bad = [...document.querySelectorAll('#view-playmat .burst-area, #view-playmat .soul-area')].filter(e => e.getBoundingClientRect().width).filter(e => {
        const r = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return r.top < b.top - 1 || r.bottom > b.bottom + 1; }).map(e => e.className);
      const tags = [...document.querySelectorAll('#view-playmat .ba-card .btag')];
      for (const t of tags) { const r = t.getBoundingClientRect(), c = t.parentElement.getBoundingClientRect(); if (t.scrollWidth > t.clientWidth + 1 || r.left < c.left - 3 || r.right > c.right + 3) bad.push(`tag ${t.scrollWidth}/${t.clientWidth}`); }
      const labs = [...document.querySelectorAll('#view-playmat .ba-lab.empty')];
      for (const l of labs) { const r = l.getBoundingClientRect(), c = l.parentElement.querySelector('.ba-card').getBoundingClientRect(); if (!r.width || !/EMPTY/.test(l.innerText) || l.scrollWidth > l.clientWidth + 2 || Math.abs((r.top + r.bottom) - (c.top + c.bottom)) > 8) bad.push(`label ${l.innerText} ${l.scrollWidth}/${l.clientWidth} ${Math.round(r.top)}/${Math.round(c.top)}`); }
      const M = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Magic');
      for (const burst of [false, true]) { const P = BS.G.p.player; P.mirage = BS.mkInst(M); P.burst = burst ? BS.mkInst(M) : null; BS.render();
        for (const t of document.querySelectorAll('#view-playmat .ba-card .btag')) { const r = t.getBoundingClientRect(), c = t.parentElement.getBoundingClientRect(); if (t.scrollWidth > t.clientWidth + 1 || r.left < c.left - 3 || r.right > c.right + 3) bad.push(`${t.textContent} ${t.scrollWidth}/${t.clientWidth}`); } }
      return tags.length && labs.length ? bad : ['no tag or label']; });
    assert.deepEqual(out, [], `${w}x${h}`); await ctx.close();
  }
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

test('PL-07 in landscape every Deck Builder tab shows its pane, clear of the Save row; the search box stays usable', async () => {
  for (const [w, h] of [[812, 375], [1024, 640]]) {
    const { ctx, page } = await board(w, h);
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms)), out = { search: 0, panes: [] };
      BS.closeModal(null); BS.switchView('view-deckbuilder'); await wait(300);
      out.search = document.getElementById('db-search').getBoundingClientRect().width;
      const edge = document.getElementById('db-deck').getBoundingClientRect().left;
      out.spill = [...document.querySelectorAll('#view-deckbuilder button')].filter(e => !e.closest('#db-deck')).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.left < edge && r.right > edge + 1; }).length
        + [...document.querySelectorAll('#db-types button, #db-costs button')].filter(e => e.getBoundingClientRect().right > edge + 1).length;
      for (const t of ['list', 'curve', 'look']) {
        document.querySelector(`#db-deck [data-a="db-tab"][data-v="${t}"]`)?.click(); await wait(200);
        const pane = document.querySelector(`#db-deck .dpane[data-pane="${t}"]`); pane.scrollIntoView({ block: 'center' }); await wait(100);
        const p = pane.getBoundingClientRect(), x = p.left + p.width / 2;
        const shown = [.15, .5, .85].every(f => pane.contains(document.elementFromPoint(x, p.top + p.height * f)));
        out.panes.push({ t, h: Math.round(p.height), shown });
      }
      return out;
    });
    assert.ok(r.search >= 135, `${w}x${h} ${r.search}`); assert.equal(r.spill, 0, `${w}x${h} chips over the deck panel`);
    assert.ok(r.panes.every(p => p.h >= 150 && p.shown), `${w}x${h} ${JSON.stringify(r.panes)}`);
    await page.screenshot({ path: `build/pilot/pl07-${w}.png` }); await ctx.close();
  }
});

test('PL-08 two drawn copies of a card never share a gradient id (a hidden first copy left black skies)', async () => {
  const { ctx, page } = await board(360, 740);
  const dup = await page.evaluate(() => {
    BS.closeModal(null); BS.render();
    const seen = {}; for (const g of document.querySelectorAll('svg [id]')) seen[g.id] = (seen[g.id] || 0) + 1;
    const broken = [...document.querySelectorAll('svg [fill^="url(#"]')].filter(e => !e.closest('svg').querySelector(`[id="${e.getAttribute('fill').slice(5, -1)}"]`) && /^url\(#m?g?a/.test(e.getAttribute('fill')));
    return { dup: Object.keys(seen).filter(k => /^(ga|ma)\d/.test(k) && seen[k] > 1), broken: broken.length, ids: Object.keys(seen).length };
  });
  assert.deepEqual([dup.dup, dup.broken], [[], 0]); assert.ok(dup.ids > 0); await ctx.close();
});
