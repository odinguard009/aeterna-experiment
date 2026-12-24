// Lane K tests, file 73 (rule 1b: at most 25 tests per file, sharedBoard from lib/game.mjs).
// Next cycle bundle 9 (v0.203.0+): colour treatments (an effect since v0.269.0, not a second printed colour).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard, closeBrowser } from './lib/node_board.mjs';

after(async () => { await closeBrowser(); });

test('K-532 the seven colour-treatment Spirits answer a colour check for both colours and keep one printed colour', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(() => {
    BS.testSetup(); const P = BS.G.p.player;
    return [['BS09-001', 'red', 'blue'], ['BS09-019', 'green', 'white'], ['BS09-028', 'white', 'yellow'], ['BS09-037', 'yellow', 'purple'], ['BS09-046', 'blue', 'green'], ['BS10-021', 'green', 'purple'], ['BS10-051', 'blue', 'yellow']].map(([id, own, also]) => {
      const c = BS.CARDS[id], i = BS.mkInst(id); i.cores = 1; P.spirits = [i];
      const other = ['red', 'purple', 'green', 'white', 'yellow', 'blue'].filter(x => x !== own && x !== also);
      return [id, c.implemented === true, !c.colors && c.symbol === own, BS.fxMatch(c, { color: own }, i), BS.fxMatch(c, { color: also }, i), other.some(x => BS.fxMatch(c, { color: x }, i)), BS.symbolsOn(P)[also] || 0];
    });
  });
  for (const x of r) assert.deepEqual(x.slice(1), [true, true, true, true, false, 0], JSON.stringify(x));      // the symbol keeps its printed colour
});
