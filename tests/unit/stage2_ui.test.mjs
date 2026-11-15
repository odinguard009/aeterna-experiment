// 2026-11-08 Stage 2: pay-your-own-cores validation (engine), the original SVG icon set, stacked dialog buttons, HEAD/TAIL coin faces,
// the played-card queue and the 5 s effect timer bar.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
import { sharedBoard } from './lib/node_board.mjs';

after(closeBrowser);
async function open(w = 1366, h = 768) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(GAME_URL);
  await page.waitForFunction(() => !!window.BS && typeof playedReveal === 'function' && typeof iconize === 'function');
  return { ctx, page };
}

test('S2-01 a payment plan is valid only when it pays exactly the cost with cores that exist', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => {
    const p = G.p.player, n = p.reserve.n, ok = validPayPlan(p, 2, { reserve: 2, by: {} });
    return { ok, short: validPayPlan(p, 2, { reserve: 1, by: {} }), over: validPayPlan(p, n + 5, { reserve: n + 5, by: {} }),
      ghost: validPayPlan(p, 1, { reserve: 0, by: { 999999: 1 } }), junk: validPayPlan(p, 1, null), neg: validPayPlan(p, 1, { reserve: -1, by: {} }) };
  })()`);
  assert.deepEqual(r, { ok: true, short: false, over: false, ghost: false, junk: false, neg: false });
});

test('S2-02 the "played" view record is known to the protocol and the CPU never gets a payment prompt', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`({ known: VIEW_TYPES.includes('played'), cpuAsk: wantPayChoice(Object.assign({}, G.p.player, { cpu: true }), 3, 0) })`);
  assert.deepEqual(r, { known: true, cpuAsk: false });
});

test('S2-03 dialog titles and buttons use the original SVG icons, not system emoji; unknown text stays as text', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => ({ t: iconize('🪙 Coin Toss'), b: iconize('⚡ Use Flash'), plain: iconize('Pass'), n: ['✨', '⚡', '🛡', '🪙', '📜', '🔎', '💎', '🗡'].every(k => /<svg class="ic"/.test(iconize(k))) }));
  assert.match(r.t, /^<svg class="ic"[^>]*><path fill-rule="evenodd" d="[^"]+"\/><\/svg>Coin Toss$/); assert.ok(!/🪙/.test(r.t));   // 2026-11-08: filled silhouettes; the icon eats the space after it
  assert.ok(!/⚡/.test(r.b)); assert.equal(r.plain, 'Pass'); assert.ok(r.n);
  await ctx.close();
});

for (const [name, w, h] of [['pc', 1366, 768], ['phone', 390, 844]]) {
  test(`S2-04 dialog buttons are one stacked column of equal width (${name}) and the coin faces are HEAD / TAIL drawings`, async () => {
    const { ctx, page } = await open(w, h);
    await page.evaluate(() => { window.__mr = Math.random; Math.random = () => 0.37; window.__gr = window.__gr || crypto.getRandomValues; crypto.getRandomValues = a => { a[0] = 0x9e3779b9; return a; }; BS.testSetup(); document.querySelector('[data-a="start"]').click(); return 1; });
    await page.waitForFunction(() => document.querySelector('#action-modal.active #modal-actions .modal-btn'));
    const r = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('#modal-actions .modal-btn')].map(b => b.getBoundingClientRect());
      const mk = side => { const d = document.createElement('div'); d.className = 'coin-d coin-h'; document.body.appendChild(d); const bg = getComputedStyle(d, side).backgroundImage; d.remove(); return bg; };   // PF8 i: the HEAD / TAIL faces are the coin's two sides
      return { n: bs.length, left: bs.map(b => Math.round(b.left)), w: bs.map(b => Math.round(b.width)), top: bs.map(b => Math.round(b.top)), h: mk('::before'), t: mk('::after'),
        title: document.getElementById('modal-card-title').innerHTML };
    });
    assert.equal(r.n, 2); assert.equal(new Set(r.left).size, 1); assert.equal(new Set(r.w).size, 1); assert.ok(r.top[1] > r.top[0]);
    assert.match(r.h, /data:image\/svg\+xml/); assert.match(r.t, /data:image\/svg\+xml/); assert.notEqual(r.h, r.t);
    assert.match(r.title, /<svg class="ic"/);
    await ctx.close();
  });
}

test('S2-05 played cards show one at a time (queue), centred, never blocking a tap; the effect panel has a 5 s timer bar', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(async () => {
    SETTINGS.anim = 'full';
    const ids = Object.values(CARDS).filter(c => !c.token && c.type === 'Spirit').slice(0, 3).map(c => c.id);
    ids.forEach(id => playedReveal({ side: 'player', id }, 'SUMMON'));
    const one = document.querySelectorAll('.ae-magic').length, pe = getComputedStyle(document.querySelector('.ae-magic')).pointerEvents, queued = PLAYED_Q.length;
    effectPanel({ side: 'player', id: ids[0], magic: false });
    const bar = document.querySelector('.ae-eff-bar'), d = bar && getComputedStyle(bar).animationDuration;
    return { one, pe, queued, d, ms: PLAYED_MS, eff: EFF_MS };
  });
  assert.equal(r.one, 1); assert.equal(r.pe, 'none'); assert.equal(r.queued, 2); assert.equal(r.d, '5s'); assert.equal(r.ms, 2000); assert.equal(r.eff, 5000);
  await page.waitForFunction(() => !document.querySelector('.ae-magic') && !PLAYED_Q.length, null, { timeout: 8000 });
  await ctx.close();
});
