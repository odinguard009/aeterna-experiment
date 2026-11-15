// v0.189.0 (R3): official Block icon, Rarity and Collab filters in the Deck Builder and the Library.
// The three card fields come from data/sources/official-fields.json (tools/apply_official.py).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame(''); });
after(async () => { if (g) await g.page.close(); await closeBrowser(); });

const grid = '#db-card-list .tile';

test('R3-01 rarity filter keeps only the picked rarity (full-width Ｃ is normalised to C)', async () => {
  const r = await g.page.evaluate((grid) => {
    BS.switchView('view-deckbuilder'); BS.dbResetFilters();
    const all = Object.values(BS.CARDS), want = all.filter(c => c.rcode === 'R').length;
    BS.DBF.rars = new Set(['R']); BS.renderDeckBuilder();
    const ids = [...document.querySelectorAll(grid)].map(c => c.dataset.v);
    BS.dbResetFilters();
    return { want, shown: ids.length, ok: ids.every(id => BS.CARDS[id].rcode === 'R'), fullwidth: all.filter(c => /[Ａ-Ｚ]/.test(c.rcode || '')).length };
  }, grid);
  assert.ok(r.want > 0 && r.ok);
  assert.equal(r.fullwidth, 0);
});

test('R3-02 block icon: an icon keeps only its cards, "No icon" only the cards without one', async () => {
  const r = await g.page.evaluate((grid) => {
    BS.dbResetFilters();
    const ids = v => { BS.DBF.icons = new Set([v]); BS.renderDeckBuilder(); return [...document.querySelectorAll(grid)].map(c => c.dataset.v); };
    const a = ids('A'), none = ids('none');
    BS.dbResetFilters();
    return { a: a.length, aOk: a.every(id => (BS.CARDS[id].bicon || []).includes('A')), none: none.length, noneOk: none.every(id => !(BS.CARDS[id].bicon || []).length) };
  }, grid);
  assert.ok(r.a > 0 && r.aOk && r.none > 0 && r.noneOk);
});

test('R3-03 collab filter, the Library menu and Clear follow', async () => {
  const r = await g.page.evaluate(() => {
    BS.dbResetFilters();
    const c = Object.values(BS.CARDS).find(x => (x.collab || []).length), name = c.collab[0];
    const want = Object.values(BS.CARDS).filter(x => (x.collab || []).includes(name)).length;
    BS.DBF.collabs = new Set([name]); BS.renderDeckBuilder();
    const n = document.querySelectorAll('#db-card-list .tile').length;
    const btn = document.querySelector('#db-groups [data-v="collab"]').textContent;
    BS.dbResetFilters();
    const libBtns = ['icon', 'rarity', 'collab'].map(k => { BS.switchView('view-library'); return !!document.querySelector(`#lib-groups [data-v="${k}"]`); });
    return { want, n, btn, cleared: BS.DBF.collabs.size === 0 && BS.DBF.rars.size === 0 && BS.DBF.icons.size === 0, libBtns };
  });
  assert.ok(r.want > 0 && r.n > 0 && r.n <= r.want);
  assert.match(r.btn, /Collab: /);
  assert.ok(r.cleared);
  assert.deepEqual(r.libBtns, [true, true, true]);
});

test('R3-04 "No data" in Rarity keeps exactly the cards without an official rarity', async () => {
  const r = await g.page.evaluate((grid) => {
    BS.switchView('view-deckbuilder'); BS.dbResetFilters();
    const want = Object.values(BS.CARDS).filter(c => !c.rcode).length;
    BS.DBF.rars = new Set(['none']); BS.DBF.only = false; BS.renderDeckBuilder();
    const ids = [...document.querySelectorAll(grid)].map(c => c.dataset.v);
    BS.dbResetFilters();
    return { want, ok: ids.length > 0 && ids.every(id => !BS.CARDS[id].rcode) };
  }, grid);
  assert.ok(r.want > 0 && r.ok);
});

test('R3-05 on a 390 px phone every filter menu stays inside the screen (menu width is forced by the phone CSS)', async () => {
  await g.page.setViewportSize({ width: 390, height: 780 });
  const bad = await g.page.evaluate(async () => {
    const bad = [];
    for (const view of ['view-deckbuilder', 'view-library']) {
      BS.switchView(view); await new Promise(r => setTimeout(r, 200));
      for (const kind of ['rarity', 'collab', 'sort', 'icon', 'family']) {
        const b = /** @type {HTMLElement|null} */ (document.querySelector(`#${view} button.ddb[data-v="${kind}"]`)); if (!b) { bad.push(view + ':' + kind + ' missing'); continue; }
        b.click(); await new Promise(r => setTimeout(r, 120));
        const m = document.querySelector('.ddmenu'); const r = m && m.getBoundingClientRect();
        if (!r || r.left < 0 || r.right > innerWidth + 1) bad.push(view + ':' + kind + ' ' + (r ? Math.round(r.left) + '..' + Math.round(r.right) : 'no menu'));
        document.body.click();
      }
    }
    return bad;
  });
  await g.page.setViewportSize({ width: 1280, height: 720 });
  assert.deepEqual(bad, []);
});

test('R3-08 phone: a filter dropdown shows a long list, not ~5 rows (PF9 item 8: max-height was 55% of the short toolbar)', async () => {
  const vp = g.page.viewportSize();
  await g.page.setViewportSize({ width: 410, height: 860 });
  try {
    const h = await g.page.evaluate(async () => {
      BS.switchView('view-library'); BS.dbResetFilters();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      document.querySelector('#lib-groups .ddb[data-v="family"]').click();
      const m = document.querySelector('#lib-tbar .ddmenu'), r = m.getBoundingClientRect();
      document.body.click();
      return { h: r.height, right: r.right, w: innerWidth };
    });
    assert.ok(h.h >= 380, `dropdown height ${h.h}`);
    assert.ok(h.right <= h.w, 'inside the screen');
  } finally { await g.page.setViewportSize(vp); }
});
