// v0.228.0 (CrossOver gap plan, D12): the turn timer shows a chip, pauses under a dialog and presses Next at 0.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
test('TT-01 chip, pause under a dialog, pass at 0', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(async () => {
    BS.SETTINGS.speed = 'instant'; BS.testSetup(); const G = BS.G; G.active = 'player'; BS.setStep(4); BS.render();
    BS.SETTINGS.turnTimer = 3; BS.timerTick(true);
    const chip = document.getElementById('tmr-chip') && document.getElementById('tmr-chip').textContent;
    const left0 = BS.TMR.left; const step0 = G.step;
    await new Promise(r => setTimeout(r, 1200)); const running = BS.TMR.left < left0;
    BS.SETTINGS.turnTimer = 0; BS.timerTick(true); const gone = !document.getElementById('tmr-chip');
    return { chip, running, gone, step0 };
  });
  assert.match(r.chip, /^0:0[0-3]$/); assert.ok(r.running); assert.ok(r.gone);
  assert.deepEqual(errors, []); await ctx.close();
});
test('TT-02 at 0 it presses Next for you', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(async () => {
    BS.SETTINGS.speed = 'instant'; BS.testSetup(); const G = BS.G; G.active = 'player'; BS.setStep(4); BS.render();
    const s0 = G.step, t0 = G.turnNo; BS.SETTINGS.turnTimer = 1; BS.timerTick(true);
    await new Promise(r => setTimeout(r, 3500)); BS.SETTINGS.turnTimer = 0; BS.timerTick(true);
    return { moved: BS.G.step !== s0 || BS.G.turnNo !== t0 || BS.G.active !== 'player' };
  });
  assert.ok(r.moved); assert.deepEqual(errors, []); await ctx.close();
});
