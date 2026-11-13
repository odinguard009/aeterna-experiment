// PF5.5 RA-DURING-ATTACK: 26RSD06-X02 "[LV2] (During Attack) When this Spirit's attack would reduce the opposing Life, reduce +1 core"
// is read when the Life is reduced (STATIC LIFE_HIT_PLUS to self), not at attack declaration (Text Changes Q9, p. 74).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

after(closeBrowser);
let g;
before(async () => {
  g = await openGame('');
  const r = await g.page.evaluate(fix => BS.importCards(JSON.stringify(fix)), [{ id: 'TRDA-DROP', name: 'TRDA-DROP', type: 'Spirit', color: 'red', cost: 2, symbols: 1, levels: [{ cores: 1, bp: 1000 }],
    effects: [{ trigger: 'OPP_ATTACKS', actions: [{ do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 3 }] }] }]);
  assert.equal(r.ok, 1, JSON.stringify(r));
});
const ev = (cores, drop) => g.page.evaluate(`(async () => { BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent; G.active = P.key; G.step = 3; P.cpu = true; O.cpu = true;
  for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.burst = null; q.mirage = null; q.hand = []; }
  if (${drop}) { const d = BS.mkInst('TRDA-DROP'); d.cores = 1; d.exhausted = true; O.spirits.push(d); }
  const a = BS.mkInst('26RSD06-X02'); a.cores = ${cores}; P.spirits.push(a); const life = O.life;
  await BS.doBattle(P.key, a); return [life - O.life, a.cores]; })()`);

test('RDA-01 Elephas LV2: the unblocked attack reduces the Life by 2; LV1: by 1', async () => {
  assert.deepEqual(await ev(4, false), [2, 4]);
  assert.deepEqual(await ev(1, false), [1, 1]);
});
test('RDA-02 Elephas declared at LV2 but at LV1 when the Life is reduced: only 1 (the level is read then, not at the attack)', async () => {
  assert.deepEqual(await ev(4, true), [1, 1]);
});
