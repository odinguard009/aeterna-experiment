// 2026-11-12 owner: 10 deck slots to start, +10 each time all are used, up to 100 as a guest; signed in up to 1,000. Old 8-slot saves keep their decks.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
async function fresh(init) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS); return { ctx, page };
}
const fill = () => { for (let i = 0; i < SLOTS.length; i++) if (!dkUsed(i)) SLOTS[i] = { name: 'Mine ' + i, cards: {}, used: true }; };

test('DS01 a new player has 10 slots; no growth while a slot is free (negative)', async () => {
  const { ctx, page } = await fresh();
  const r = await page.evaluate(() => { const n0 = SLOTS.length; SLOTS[0].used = true; const g = dkGrow(); return { n0, g, n1: SLOTS.length }; });
  assert.deepEqual(r, { n0: 10, g: false, n1: 10 });
  await ctx.close();
});

test('DS02 all slots used -> 10 more open; a guest stops at 100 with a sign-in hint; signed in goes on to 1,000', async () => {
  const { ctx, page } = await fresh();
  const r = await page.evaluate(`(() => { const fill = ${fill}; fill(); const free = dkFree(); const n1 = SLOTS.length;
    for (let k = 0; k < 20; k++) { fill(); dkGrow(); } const guest = SLOTS.length; fill(); const freeAt100 = dkFree();
    ONL_ACCOUNT = { email: 'x@example.com' }; const g = dkGrow(); const signed = SLOTS.length;
    for (let k = 0; k < 120; k++) { fill(); dkGrow(); } const top = SLOTS.length; ONL_ACCOUNT = null;
    const saved = JSON.parse(localStorage.getItem('bse.slots.v1')).slots.length; return { free, n1, guest, freeAt100, g, signed, top, saved }; })()`);
  assert.deepEqual(r, { free: 10, n1: 20, guest: 100, freeAt100: -1, g: true, signed: 110, top: 1000, saved: 1000 });
  await ctx.close();
});

test('DS03 an 8-slot save from before keeps its decks and is padded to 10; pickers list the first 10 and used slots only', async () => {
  const save = { active: 7, slots: Array.from({ length: 8 }, (_, i) => ({ name: 'Old ' + i, cards: {}, used: true })) };
  const { ctx, page } = await fresh(`try { localStorage.setItem('bse.slots.v1', ${JSON.stringify(JSON.stringify(save))}); } catch (e) {}`);
  const r = await page.evaluate(`(() => { const fill = ${fill}; const o = { n: SLOTS.length, active: ACTIVE_SLOT, names: SLOTS.slice(0, 8).map(s => s.name).join(',') };
    fill(); dkGrow(); o.grown = SLOTS.length; o.listed = SLOTS.map((s, i) => i).filter(dkListed).length; return o; })()`);
  assert.equal(r.n, 10); assert.equal(r.active, 7); assert.equal(r.names, save.slots.map(s => s.name).join(','));
  assert.equal(r.grown, 20); assert.equal(r.listed, 10);      // 10 used + 10 new empty: only the used ones (the first 10) are listed
  await ctx.close();
});
