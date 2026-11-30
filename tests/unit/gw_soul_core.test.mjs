// @rule ETR:cores.soul-core, ETR:faq.soul-core
// Soul Core on a Grandwalker Nexus (Eternal manual, Grandwalker Nexus features + "Cores and the Soul Core"): nothing is moved
// onto or off a Grandwalker Nexus except by effects that target one; its cores, the Soul Core included, never pay costs; the
// Soul Core still counts as a core on that card, so it counts toward the Nexus' Lv.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

let g;
const FIX = [
  { id: 'T-GWS-N', name: 'Soul Test Walker', type: 'Nexus', color: 'red', cost: 3, families: ['Grandwalker'], levels: [{ cores: 0 }, { cores: 3 }] },
  { id: 'T-GWS-S', name: 'Soul Test Spirit', type: 'Spirit', color: 'red', cost: 2, symbols: 1, levels: [{ cores: 1, bp: 1000 }] },
];
before(async () => {
  g = await openGame('');
  const r = await g.page.evaluate(fix => BS.importCards(JSON.stringify(fix)), FIX);
  assert.equal(r.ok, FIX.length, JSON.stringify(r));
});
after(async () => { if (g) await g.page.close(); await closeBrowser(); });
const ev = body => g.page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; P.spirits = []; P.nexus = [];
  const n = BS.mkInst('T-GWS-N'); P.nexus.push(n); const s = BS.mkInst('T-GWS-S'); s.cores = 2; P.spirits.push(s);\n${body} })()`);

test('GWS-01 the Soul Core on a Grandwalker Nexus counts toward its Lv but never pays a cost', async () => {
  const r = await ev(`n.cores = 2; n.soul = true; P.reserve.soul = false; return [BS.lvIndex(n), BS.freeCores(n)];`);
  assert.deepEqual(r, [1, 0]);
});
test('GWS-02 negative: neither a core nor the Soul Core can be moved onto a Grandwalker Nexus by the player', async () => {
  const r = await ev(`s.soul = true; P.reserve.soul = false; return [BS.moveCore(P, s, n), BS.swapSoul(P, s, n), n.cores, !!n.soul, s.cores, !!s.soul];`);
  assert.deepEqual(r, [false, false, 0, false, 2, true]);
});
