// v0.228.0 (CrossOver gap plan, D7): the Key Card banner plays once per match and side, only in Full animation mode.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open() {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  return { ctx, page, errors };
}
const setup = (mode) => page => page.evaluate(m => { const G = BS.testSetup(); BS.SETTINGS.anim = m; BS.fxCueReset();
  const id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && BS.isSpiritForm(BS.CARDS[i]) && BS.CARDS[i].levels && !BS.CARDS[i].token);
  G.p.player.keySpirit = id; window.__id = id; BS.render(); BS.aeQueueReset(); return id; }, mode);
test('KC-01 the Key Card entering the Field shows the banner once, Full mode only', async () => {
  const { ctx, page, errors } = await open(); await setup('full')(page);
  await page.evaluate(() => { const f = BS.mkInst(window.__id); f.cores = 1; BS.G.p.player.spirits.push(f); BS.render(); });
  await page.waitForSelector('.ae-a-keycut', { timeout: 3000 });
  const t = await page.evaluate(() => document.querySelector('.ae-a-keycut').innerText); assert.match(t, /KEY CARD/);
  await page.evaluate(() => { BS.aeQueueReset(); document.querySelectorAll('.ae-a-keycut').forEach(e => e.remove()); const f = BS.mkInst(window.__id); f.cores = 1; BS.G.p.player.spirits.push(f); BS.render(); });
  await page.waitForTimeout(400); assert.equal(await page.evaluate(() => document.querySelectorAll('.ae-a-keycut').length), 0, 'only once per match and side');
  assert.deepEqual(errors, []); await ctx.close();
});
test('KC-02 Reduced and Off show no banner', async () => {
  for (const m of ['reduced', 'off']) {
    const { ctx, page, errors } = await open(); await setup(m)(page);
    await page.evaluate(() => { const f = BS.mkInst(window.__id); f.cores = 1; BS.G.p.player.spirits.push(f); BS.render(); });
    await page.waitForTimeout(500); assert.equal(await page.evaluate(() => document.querySelectorAll('.ae-a-keycut').length), 0, m);
    assert.deepEqual(errors, []); await ctx.close();
  }
});
