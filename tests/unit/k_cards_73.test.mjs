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
  for (const x of r) assert.deepEqual(x.slice(1), [true, true, true, true, false, 1], JSON.stringify(x));      // Q2649: one symbol that is both colours
});

test('K-1831 a two-colour symbol fills one reduction of either colour, never both (official Q2648); a combined Brave gets the colour too (Q2659)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(() => {
    BS.testSetup(); const P = BS.G.p.player; P.nexus = []; P.soulState = [];
    const red = (col, n) => Object.keys(BS.CARDS).find(k => { const c = BS.CARDS[k], q = c.reduction || {}; return c.type === 'Spirit' && !(c.effects || []).length && Object.keys(q).filter(x => q[x]).length === 1 && q[col] === n; });
    const both = Object.keys(BS.CARDS).find(k => { const c = BS.CARDS[k], q = c.reduction || {}; return c.type === 'Spirit' && Object.keys(q).filter(x => q[x]).sort().join() === 'green,white' && !(c.effects || []).some(e => e.trigger === 'STATIC'); });
    const cut = (id, ids) => { P.spirits = []; const b0 = BS.effCost(P, BS.CARDS[id]); P.spirits = ids.map(x => { const i = BS.mkInst(x); i.cores = 1; return i; }); return b0 - BS.effCost(P, BS.CARDS[id]); };
    const g = red('green', 1), w = red('white', 1), one = [cut(g, ['BS09-019']), cut(w, ['BS09-019']), both ? cut(both, ['BS09-019']) : 1, cut(w, ['BS09-046'])];
    const s = BS.mkInst('BS09-023'); s.cores = BS.CARDS['BS09-023'].levels[1].cores; s.brave = BS.mkInst('SD03-010'); P.spirits = [s];
    return { found: [!!g, !!w, !!both], one, syms: BS.symbolsOn(P) };
  });
  assert.deepEqual(r.one, [1, 1, 1, 0], JSON.stringify(r));
  assert.deepEqual([r.syms.green, r.syms.white, r.syms.red], [1, 2, 1], JSON.stringify(r));
});
