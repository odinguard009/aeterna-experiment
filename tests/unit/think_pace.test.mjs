// 2026-11-29 (Aegis function E5, think range): a match can scale its pauses; every other match runs at 1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(async () => { ${body} })()`);

test('E5 think: startNewGame sets the pace, clamps it and a later match without it is back at 1', async () => {
  const r = await run(`BS.SETTINGS.speed = 'instant'; const out = [];
    for (const t of [0.7, 5, 0.01, undefined, -3]) { BS.startNewGame(t === undefined ? { seed: 2 } : { seed: 2, think: t }).catch(() => {}); await new Promise(r => setTimeout(r, 60)); out.push(THINK); }
    return out;`);
  assert.deepEqual(r, [0.7, 2, 0.3, 1, 1]);
});
test('E5 every Gauntlet opponent has a think pace between 0.3 and 2 and the match gets it', async () => {
  const r = await run(`const paces = GAUNTLET.map(o => o.think); localStorage.removeItem(GAUNTLET_KEY); BS.SETTINGS.speed = 'instant'; gauntletStart(); await new Promise(r => setTimeout(r, 100));
    return { paces, now: THINK, first: GAUNTLET[0].think };`);
  assert.ok(r.paces.every(p => p >= 0.3 && p <= 2), JSON.stringify(r.paces)); assert.equal(r.now, r.first);
});
