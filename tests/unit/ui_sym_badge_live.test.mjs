// Owner report 2026-11-12: a Field Spirit with extra symbols showed its printed count on the symbol badge.
// The Field badge now shows the symbols the card has right now (attackSymbols for Spirits); the Hand badge stays printed.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

let ctx = null;
after(async () => { if (ctx) await ctx.close(); await closeBrowser(); });

test('SB-01 the Field symbol badge counts active extra symbols (BS29-001 LV3: 2 while it attacks, 1 otherwise)', async () => {
  ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(() => {
    BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key;
    const s = BS.mkInst('BS29-001'); s.cores = 7; P.spirits = [s]; P.hand = [BS.mkInst('BS29-001')];
    const badge = () => { BS.render(); const f = document.querySelector('.fslot .sym-badge'), h = document.querySelector('[data-a="hand"] .sym-badge'); return [f && f.textContent, h && h.textContent]; };
    G.step = 5; G.attacker = s; const atk = badge(); G.attacker = null; const idle = badge(); G.step = 4; const main = badge();
    return [atk, idle, main];
  });
  assert.deepEqual(r, [['2', '1'], ['1', '1'], ['1', '1']]);
  assert.deepEqual(errors, []);
});
