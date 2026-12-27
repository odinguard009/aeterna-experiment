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
  assert.equal(hit, false);
  // owner 2026-12-25: your row of cards is as wide as the row of the CPU
  const w = await page.evaluate(() => ['player', 'opponent'].map(k => Math.round(document.querySelector(`#app .field-row[data-scroll^="${k}-"]`).clientWidth)));
  assert.equal(w[0], w[1]); await ctx.close();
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
    BS.closeModal(null); BS.switchView('view-deckbuilder'); document.querySelector('#db-dfmt [data-v="standard"]').click(); BS.DBF.fmt = 'any'; BS.renderDeckBuilder(); await new Promise(res => setTimeout(res, 300));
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

test('PL-09 your Field, the result title and the Key Card banner are centred', async () => {
  const { ctx, page, errors } = await board(360, 740);
  const r = await page.evaluate(async () => {
    const wait = ms => new Promise(res => setTimeout(res, ms)), mid = e => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; };
    const P = BS.G.p.player, O = BS.G.p.opponent; P.spirits = []; P.nexus = []; P.burst = null; BS.render(); await wait(200);
    const empty = [...document.querySelectorAll('#view-playmat [data-scroll^="player-"] *')].find(e => /^empty$/i.test(e.textContent.trim()) && e.getBoundingClientRect().width);
    const field = Math.abs(mid(empty) - innerWidth / 2);
    const caps = [...document.querySelectorAll('#view-playmat .row-header-badge span:first-child')].filter(e => e.getBoundingClientRect().width).map(e => e.getBoundingClientRect().left), labels = Math.max(...caps) - Math.min(...caps);
    O.spirits = [O.spirits[0] || BS.mkInst(Object.keys(BS.CARDS)[0])]; BS.render(); await wait(200);
    BS.win('player', 'test'); await wait(1200);
    const big = document.querySelector('.rs-big'); big.textContent = 'MATCH OVER'; big.style.width = '200px'; big.style.whiteSpace = 'normal'; big.style.marginInline = 'auto';   /* the owner's phone wraps it (larger system font) */
    const tl = document.querySelectorAll('.rs-tile small')[1]; tl.textContent = 'Player Life'; tl.style.width = '60px'; const tr = document.createRange(); tr.selectNodeContents(tl); const tile = Math.max(...[...tr.getClientRects()].map(q => Math.abs(q.left + q.width / 2 - mid(tl))));
    const range = document.createRange(); range.selectNodeContents(big);
    const lines = [...range.getClientRects()].map(q => Math.abs(q.left + q.width / 2 - mid(big)));
    const k = document.createElement('div'); k.className = 'ae-a-keycut'; k.style.cssText = 'left:0;top:100px;width:' + innerWidth + 'px;height:150px;animation:none'; k.innerHTML = '<i class="kc-art"></i><span class="kc-tx"><small>KEY CARD</small><b>Name</b></span>'; document.getElementById('ae-fx').appendChild(k);
    const art = k.querySelector('.kc-art'), name = k.querySelector('b');
    return { field, labels, tile, wrapped: lines.length, title: Math.max(...lines), art: Math.abs(mid(art) - innerWidth / 2), name: Math.abs(mid(name) - innerWidth / 2), below: name.getBoundingClientRect().top >= art.getBoundingClientRect().bottom };
  });
  assert.ok(r.labels <= 2 && r.tile <= 4 && r.wrapped >= 2 && r.field <= 3 && r.title <= 4 && r.art <= 4 && r.name <= 4 && r.below, JSON.stringify(r)); assert.deepEqual(errors, []); await ctx.close();
});

test('PL-10 Resume and Backup work with no match open', async () => {
  const { ctx, page, errors } = await board(360, 740);
  await page.evaluate(() => { BS.G = null; });
  await page.reload(); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.closeModal(null); window.__hit = []; window.resumeSeen = 0; BS.switchView('view-settings'); });
  const dl = page.waitForEvent('download', { timeout: 5000 });
  await page.evaluate(() => document.querySelector('[data-a="backup-save"]').click());
  assert.match((await dl).suggestedFilename(), /\.json$/);
  await page.evaluate(() => { BS.closeModal(null); localStorage.setItem('aeterna.resume.v1', JSON.stringify({ build: document.querySelector('#home-ver').textContent.split('v').pop(), t: Date.now(), turn: 1, rec: { v: 2 } })); BS.switchView('view-lobby'); });
  await page.evaluate(() => document.querySelector('[data-a="resume-go"]').click());
  await page.waitForTimeout(400);
  assert.match(await page.evaluate(() => document.querySelector('#action-modal.active')?.innerText || ''), /cannot be resumed|not an unfinished/i);   // the handler ran and refused the stub record
  assert.deepEqual(errors, []); await ctx.close();
});

test('PL-11 on a phone the tutorial text uses the width of its bar', async () => {
  const { ctx, page, errors } = await board(360, 740);
  const r = await page.evaluate(() => {
    const b = document.createElement('div'); b.id = 'tut-bar'; b.innerHTML = '<small>Lesson 1 / 7</small><p>Welcome. You go first. Choose Keep Hand when asked, then press NEXT to walk through your steps.</p><span><button class="btn">Skip Step</button><button class="btn">Exit</button></span>'; document.body.appendChild(b);
    const p = b.querySelector('p').getBoundingClientRect(), s = b.querySelector('span').getBoundingClientRect();
    return { ratio: p.width / b.getBoundingClientRect().width, below: s.top >= p.bottom - 1 };
  });
  assert.ok(r.ratio > 0.85 && r.below, JSON.stringify(r)); assert.deepEqual(errors, []); await ctx.close();
});

test('PL-13 the match result fits one page without scrolling, its button rows have no hole, and a watched match names its decks', async () => {
  for (const [w, h, ts] of [[360, 640, ''], [412, 797, 'larger'], [360, 520, 'larger'], [640, 360, 'larger']]) {
    const { ctx, page, errors } = await board(w, h);
    const r = await page.evaluate(async ts => {
      if (ts) document.documentElement.dataset.ts = ts;
      const G = BS.G; G.meta = null; G.watch = true; G.rand = PREBUILT[0].id; G.winner = 'opponent'; G.over = true; G.last = "CPU wins: Your deck's Life reached 0.";
      showGameOver(); await new Promise(res => setTimeout(res, 700));
      const box = document.querySelector('#action-modal .modal-box'), act = document.getElementById('modal-actions').getBoundingClientRect(), rows = {};
      for (const b of document.querySelectorAll('#modal-actions .modal-btn')) { const q = b.getBoundingClientRect(), k = Math.round(q.top); rows[k] = Math.max(rows[k] || 0, q.right); }
      const ends = Object.values(rows), q = box.getBoundingClientRect();
      return { scroll: box.scrollHeight - box.clientHeight, inside: q.top >= 0 && q.bottom <= innerHeight + 1 && act.bottom <= innerHeight + 1, even: Math.max(...ends) - Math.min(...ends), name: document.querySelector('.rs-dk-tx b').textContent, title: document.querySelector('.rs-big').getClientRects().length,
        cut: [...box.querySelectorAll('.modal-btn')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent) };
    }, ts);
    assert.ok(r.scroll <= 1 && r.inside && r.even <= 2 && r.name.length > 2, `${w}x${h}: ${JSON.stringify(r)}`); assert.deepEqual(r.cut, []); assert.deepEqual(errors, []); await ctx.close();
  }
});

test('PL-14 the summon caption: who acts on line one, the card name on line two, both centred', async () => {
  const { ctx, page, errors } = await board(360, 740);
  const r = await page.evaluate(async () => {
    BS.G.watch = true; SETTINGS.anim = 'full'; const out = [];      // also in a watched match (owner, 2026-12-24), where the sides are CPU 1 and CPU 2 (owner, 2026-12-26)
    for (const [side, kind] of [['player', 'SUMMON'], ['opponent', 'MAGIC']]) {
      for (let i = 0; i < 200 && document.querySelector('.ae-magic'); i++) await new Promise(res => setTimeout(res, 50));
      playedReveal({ id: '26RCB01-041', side }, kind); for (let i = 0; i < 200 && !document.querySelector('.ae-magic-h'); i++) await new Promise(res => setTimeout(res, 50));
      const [a, b] = document.querySelectorAll('.ae-magic-h > *'), mid = e => { const g = document.createRange(); g.selectNodeContents(e); return Math.max(...[...g.getClientRects()].map(q => Math.abs(q.left + q.width / 2 - innerWidth / 2))); };
      out.push([a.textContent, b.textContent === BS.CARDS['26RCB01-041'].name, b.getBoundingClientRect().top >= a.getBoundingClientRect().bottom, mid(a) <= 4 && mid(b) <= 4]);
    }
    return out;
  });
  assert.deepEqual(r, [['CPU 1 Summons:', true, true, true], ['CPU 2 Casts:', true, true, true]], JSON.stringify(r)); assert.deepEqual(errors, []); await ctx.close();
});
