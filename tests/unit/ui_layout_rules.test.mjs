// Owner 2026-12-28 (long deck name made the page wider than the phone; slanted panels of different shapes): every page and window is measured with the longest names on
// phone, landscape, tablet and PC, normal and largest text. Rules and pages: tools/lib/ui_measure.mjs; `node tools/ui_audit.mjs --shots DIR` shows the pictures.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, PRODUCT_URL } from './lib/game.mjs';
import { SCREENS, VIEWPORTS, KNOWN, measure } from '../../tools/lib/ui_measure.mjs';

before(getBrowser); after(closeBrowser);      // one browser before the parallel tests start
async function open(v) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.w < 900, hasTouch: v.w < 900 }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PRODUCT_URL); await p.waitForFunction(() => !!window.BS); await p.evaluate(t => { BS.closeModal(null); if (t) document.documentElement.dataset.ts = t; }, v.text || ''); return { ctx, p, errs };
}
describe('UL', { concurrency: 4 }, () => { for (const v of VIEWPORTS) test(`UL ${v.name}: no page is wider than the screen, no text leaves its panel, one slant, no two controls on each other`, async () => {
  const { ctx, p, errs } = await open(v), bad = [];
  for (const [n, act] of Object.entries(SCREENS)) {
    await p.evaluate(() => { BS.closeModal(null); document.querySelectorAll('.modal-overlay.active,#zoom-overlay.active').forEach(e => e.classList.remove('active')); }); await p.evaluate(act); await p.waitForTimeout(350);
    for (const f of await p.evaluate(measure)) { const s = `${f.rule} ${n} ${f.what}`; if (!KNOWN.some(k => k.test(s))) bad.push(`${s} ${f.n || ''}`); }
  }
  assert.deepEqual(bad, []); assert.deepEqual(errs, []); await ctx.close();
}); });
test('UL the rules see the faults they are for: a wide page, a leaning panel, text out of its panel', async () => {
  const { ctx, p } = await open(VIEWPORTS[1]); await p.evaluate(SCREENS.learn); await p.waitForTimeout(300);
  await p.addStyleTag({ content: '#view-howto h2.hd{white-space:nowrap;font-size:60px!important}#view-howto .tile2::before,#view-howto .tile2::after{clip-path:polygon(40px 0,100% 0,calc(100% - 40px) 100%,0 100%)!important}' });
  const got = new Set((await p.evaluate(measure)).map(f => f.rule)); for (const r of ['WIDE', 'SLANT']) assert.ok(got.has(r), r); assert.ok(got.has('OUT') || got.has('SPILL'), [...got].join()); await ctx.close();
});
