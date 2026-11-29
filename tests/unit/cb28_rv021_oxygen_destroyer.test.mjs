// CB28-RV021 Oxygen Destroyer: "Destroy an opposing 10000 BP or less Spirit/Ultimate. After this effect resolves, return any number of
// "Destoroyah"-named Spirit cards from your Trash to the Hand." Ran complete with no test: this checks the Ultimate target,
// the name match, and that a non-Destoroyah card stays in the Trash. (No test of the BP cap: the CPU picks the target.)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

after(closeBrowser);

test('CB28-RV021 destroys an Ultimate at 10000 BP or less and returns every Destoroyah Spirit from the Trash', async () => {
  const g = await openGame('');
  const r = await g.page.evaluate(`(async () => {
    BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent; G.active = P.key; P.cpu = true; O.cpu = true;
    for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.burst = null; q.trash = []; q.hand = []; }
    const sp = (id, q) => { const i = BS.mkInst(id); i.cores = 1; q.spirits.push(i); return i; };
    const big = BS.CARDS['BS48-066'].levels[0].bp;
    sp('BS48-066', O);
    P.trash = ['CB28-RV001', 'CB28-RV010', 'BS48-065'].map(id => BS.mkInst(id));
    const src = BS.mkInst('CB28-RV021'); const m = BS.CARDS['CB28-RV021'].magic;
    await BS.runActions({ p: P, opp: O, src, ctx: {} }, { actions: m.actions });
    return { big, left: O.spirits.map(x => x.id), hand: P.hand.map(x => x.id).sort(), trash: P.trash.map(x => x.id) };
  })()`);
  assert.equal(r.big <= 10000, true);
  assert.deepEqual(r.hand, ['CB28-RV001', 'CB28-RV010']);
  assert.deepEqual(r.trash, ['BS48-065']);
  assert.equal(r.left.includes('BS48-066'), false, JSON.stringify(r));
});
