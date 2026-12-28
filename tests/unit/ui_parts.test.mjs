// Owner 2026-12-28: every part of the page has its own key and keeps its size, place and look when something else changes. tools/lib/ui_parts.mjs, tests/visual/parts.json.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBrowser, closeBrowser, PRODUCT_URL } from './lib/game.mjs';
import { BASE, PART_VIEWS, readParts, partsPage, compareParts, parts } from '../../tools/lib/ui_parts.mjs';
before(getBrowser); after(closeBrowser);
const base = JSON.parse(readFileSync(BASE, 'utf8'));
describe('UP-01 no part moved or changed its look', { concurrency: 3 }, () => { for (const v of PART_VIEWS) test('UP-01 ' + v.name, async () => {
  const { ctx, page } = await partsPage(await getBrowser(), v, PRODUCT_URL), now = await readParts(page), bad = []; await ctx.close();
  for (const n of new Set([...Object.keys(now), ...Object.keys(base[v.name])])) for (const x of compareParts(base[v.name][n], now[n])) bad.push(`${n}: ${x}`);
  assert.deepEqual(bad, [], 'A part you did not mean to change: scope your CSS to your own part. A change you want: node tools/ui_parts.mjs --write <only the screens you changed>');
}); });
test('UP-02 a rule that reaches another part is named with the part and what changed', async () => {
  const { ctx, page } = await partsPage(await getBrowser(), PART_VIEWS[0], PRODUCT_URL); await page.evaluate(() => { BS.switchView('view-howto'); }); await page.waitForTimeout(300); const a = await page.evaluate(parts);
  await page.addStyleTag({ content: 'h2{font-size:41px!important}' }); const bad = compareParts(a, await page.evaluate(parts)); assert.ok(bad.length && bad.some(x => /^#view-howto>div\.card\.hdcard: height \d+ -> \d+/.test(x)), bad.join('\n')); await ctx.close();
});
