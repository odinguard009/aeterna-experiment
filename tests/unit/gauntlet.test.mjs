// v0.228.0 (CrossOver gap plan, D10): the Gauntlet opponents, saved progress and the unlock after a win.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
test('GA-01 eight opponents, win unlocks the next, loss does not, a game counts once', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(async () => {
    localStorage.removeItem('aeterna.gauntlet.v1'); BS.SETTINGS.speed = 'instant';
    const out = { n: BS.GAUNTLET.length, levels: BS.GAUNTLET.map(o => o.lv).join(), start: BS.gauntletLoad().next };
    BS.gauntletStart(); await new Promise(r => setTimeout(r, 800));
    out.cpu = BS.G && BS.G.meta && BS.G.meta.cpu; out.lvl = BS.G && BS.G.lvl;
    BS.G.over = true; BS.G.winner = 'opponent'; BS.gauntletOver(); out.afterLoss = BS.gauntletLoad().next;
    BS.gauntletStart(); await new Promise(r => setTimeout(r, 800));
    BS.G.over = true; BS.G.winner = 'player'; BS.gauntletOver(); BS.gauntletOver(); out.afterWin = BS.gauntletLoad().next;
    out.html = BS.gauntletHTML().includes('Quiet Tide') && BS.gauntletHTML().includes('Boss: +1 Life, +1 core');
    localStorage.setItem('aeterna.gauntlet.v1', JSON.stringify({ next: 7, clears: 0 }));
    BS.gauntletStart(); await new Promise(r => setTimeout(r, 800));
    out.boss = [BS.G.p.opponent.life, BS.G.p.opponent.reserve.n - BS.G.p.player.reserve.n, BS.G.meta.cpu];
    return out;
  });
  assert.equal(r.n, 8); assert.equal(r.start, 0); assert.match(r.cpu, /Ember Scout/); assert.equal(r.lvl, 'easy'); assert.equal(r.afterLoss, 0);
  assert.equal(r.afterWin, 1); assert.ok(r.html);
  assert.deepEqual(r.boss.slice(0, 2), [6, 1]); assert.match(r.boss[2], /Aeterna Sovereign · Refined Wing/);
  assert.deepEqual(errors, []); await ctx.close();
});
