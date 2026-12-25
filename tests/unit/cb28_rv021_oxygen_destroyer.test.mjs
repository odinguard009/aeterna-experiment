// CB28-RV021 Oxygen Destroyer, Flash: "Destroy any number of opposing Spirits/Ultimates, up to a BP total of 15000." (its set and Mirage clauses are still open)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

after(closeBrowser);

test('CB28-RV021 destroys opposing Spirits and Ultimates up to a BP total of 15000', async () => {
  const g = await openGame('');
  const r = await g.page.evaluate(`(async () => {
    BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent; G.active = P.key; P.cpu = true; O.cpu = true;
    const go = async (...L) => { O.spirits = []; for (const [type, bp] of L) { const k = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === type && !(BS.CARDS[k].effects || []).length && !BS.CARDS[k].token); const i = BS.mkInst(k); i.cores = 9; O.spirits.push(i); i.bpMod = bp - BS.bpOf(i); }
      const all = O.spirits.slice(); await BS.runActions({ p: P, opp: O, src: BS.mkInst('CB28-RV021'), ctx: {} }, { actions: BS.CARDS['CB28-RV021'].magic.actions }); return all.filter(x => !O.spirits.includes(x)).length; };
    return [await go(['Ultimate', 10000], ['Spirit', 5000]), await go(['Spirit', 8000], ['Spirit', 8000]), await go(['Spirit', 16000])];
  })()`);
  assert.deepEqual(r, [2, 1, 0]);
});
