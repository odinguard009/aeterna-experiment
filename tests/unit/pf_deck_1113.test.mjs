// PF2 (pro-player report 2026-11-12): printed deck limits ("any number" / "up to N copies" / "only one copy") override the 3-copy rule,
// the official restriction list wins over card text, and the colour filter has an "Exactly these colours" mode.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame(''); });
after(async () => { await g.page.close(); await closeBrowser(); });
const mc = (id, f = 'eternal') => g.page.evaluate(([i, x]) => BS.maxCopies(i, x), [id, f]);

test('PF-11 "any number of copies" cards have no copy limit; a plain card stays at 3', async () => {
  assert.equal(await mc('BS68-024'), Infinity);
  assert.equal(await mc('CB12-017'), Infinity);
  assert.equal(await mc('BS01-013'), 3);
});
test('PF-12 "up to N copies" and "only one copy" texts set the limit', async () => {
  assert.equal(await mc('BS46-058'), 20);
  assert.equal(await mc('CB13-048'), 29);
  assert.equal(await mc('CB27-007'), 5);
  assert.equal(await mc('P21-G01'), 1);
});
test('PF-13 the official list wins over card text: banned is 0, P16-26 is Limited<20>', async () => {
  assert.equal(await mc('BS72-019'), 0);
  assert.equal(await mc('P16-26'), 20);
});
test('PF-14 "Exactly these colours" keeps only cards whose colours equal the selection', async () => {
  const r = await g.page.evaluate(() => {
    const ok = (cols, sel, mode) => BS.dbFilterOK({ colors: cols, symbol: cols[0], cost: 1, type: 'Spirit' }, new Set(sel), new Set(), new Set(), mode);
    return [ok(['red'], ['red', 'blue'], 'x'), ok(['red', 'blue'], ['red', 'blue'], 'x'), ok(['red', 'blue', 'green'], ['red', 'blue'], 'x'), ok(['red', 'blue', 'green'], ['red', 'blue'], true), ok(['red'], ['red', 'blue'], false)];
  });
  assert.deepEqual(r, [false, true, false, true, true]);
});

test('PF2b "any number" cards: 40 copies are legal, saved and read back; other cards stay at three', async () => {
  const { loadEngine } = await import('../../packages/engine/headless.mjs'); const E = loadEngine({ format: 'eternal' }), q = c => JSON.parse(E.__eval(`JSON.stringify(${c})`));
  assert.deepEqual(q(`[cleanDeck({ 'BS28-020': 40, 'BS01-001': 9, 'CB15-012': 9 }), validateDeck({ 'BS28-020': 40 }, 'eternal').ok]`), [{ 'BS28-020': 40, 'BS01-001': 3, 'CB15-012': 5 }, true]);
  assert.equal(q(`validateDeck({ 'BS28-020': 36, 'BS01-001': 4 }, 'eternal').ok`), false); assert.equal(q(`validateDeck({ 'BS28-020': 37, 'P21-G01': 3 }, 'eternal').ok`), false);
});
