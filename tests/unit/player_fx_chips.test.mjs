// v0.228.0 (CrossOver gap plan, D1/D2): effects on a player show as chips and in the Active Effects sheet (display only).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open(w = 390, h = 844, mobile = true) {
  const ctx = await (await getBrowser()).newContext(mobile ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  return { ctx, page, errors };
}
test('PF-01 chips follow the engine flags, only while they hold', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent;
    const none = BS.playerFx('player').length + BS.playerFx('opponent').length;
    P.lifeCapAll = G.turnNo; const cap = BS.playerFx('player').map(x => x.k);
    P.noMagicB = { no: G.battleNo, color: 'Red' }; const outside = BS.playerFx('player').some(x => x.k === 'nomagic');
    G.attacker = O.spirits[0] || {}; const inside = BS.playerFx('player').find(x => x.k === 'nomagic');
    P.lifeCapAll = G.turnNo - 1; const gone = BS.playerFx('player').some(x => x.k === 'lifecap');
    return { none, cap, outside, inside: inside && inside.t, gone }; });
  assert.equal(r.none, 0); assert.ok(r.cap.includes('lifecap')); assert.equal(r.outside, false); assert.equal(r.inside, 'No Red Magic'); assert.equal(r.gone, false);
  assert.deepEqual(errors, []); await ctx.close();
});
test('PF-02 phone: the chip row renders, fits the width and opens Active Effects', async () => {
  const { ctx, page, errors } = await open();
  await page.evaluate(() => { BS.testSetup(); BS.G.p.player.lifeCapAll = BS.G.turnNo; BS.G.p.opponent.noAccelB = BS.G.battleNo; BS.G.attacker = BS.G.p.player.spirits[0] || {}; BS.render(); });
  const m = await page.evaluate(() => { const row = document.querySelector('.pfx-row'); if (!row) return null; const b = row.getBoundingClientRect(); return { w: b.width, right: b.right, vw: innerWidth, n: row.querySelectorAll('.pfx-chip').length, h: row.querySelector('.pfx-chip').getBoundingClientRect().height }; });
  assert.ok(m && m.n >= 1 && m.right <= m.vw + 1 && m.h >= 26, JSON.stringify(m));
  await page.click('.pfx-chip');
  assert.match(await page.evaluate(() => document.body.innerText), /player effects/i);
  assert.deepEqual(errors, []); await ctx.close();
});
