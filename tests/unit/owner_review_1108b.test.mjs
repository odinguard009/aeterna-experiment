// 2026-11-08 owner review (b): card text repairs, effect confirm / order dialogs, card option buttons, status markers, Brave stack,
// reveal view, result screen, phone lobby, battle tidiness, livelier animations (docs/ai/owner-review-2026-11-08b.md)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
async function open(w = 1366, h = 768, mobile = false) {
  const ctx = await (await getBrowser()).newContext(mobile ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL);
  await page.waitForFunction(() => !!window.BS);
  return { ctx, page, errors };
}

test('RB-01 the card status line shows the symbols the card has now, effect symbols included', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => { BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; BS.setStep(4); P.life = 2;
    const nx = BS.mkInst('26RSD09-010'); P.nexus = [nx]; const a = BS.liveStatusHTML(nx); P.life = 5; const b = BS.liveStatusHTML(nx); return { a, b }; });
  assert.match(r.a, /2 symbols \(\+1 from effects\)/); assert.match(r.b, /1 symbol(?!s)/);
  assert.deepEqual(errors, []); await ctx.close();
});
