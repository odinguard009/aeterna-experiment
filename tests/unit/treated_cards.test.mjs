// I5: cards completed from the printed clause "also treated as <colour>" (round-trip finds of 2026-12-22).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
const treated = (id, cores, kind) => (E.testSetup(), JSON.parse(E.__eval(`(function(){ const s = mkInst('${id}'); s.cores = ${cores}; G.p.player.spirits.push(s); return JSON.stringify(alsoTreated(s, '${kind}')); })()`)));

test('a Lv1-2 card treated as another colour and symbol has both', () => {
  for (const [id, col] of [['BSC05-001', 'red'], ['BSC26-003', 'green'], ['BSC24-015', 'red'], ['SD32-001', 'white'], ['SD57-RV002', 'red']]) {
    const lv1 = id === 'BSC24-015' ? 2 : 1;
    assert.deepEqual(treated(id, lv1, 'color'), [col], id);
    assert.deepEqual(treated(id, lv1, 'symbol'), [col], id);
  }
});
test('"treated as a Red Spirit" gives the colour and its symbols (official Q2649); SJ13-16 only at Lv2', () => {
  assert.deepEqual(treated('BSC05-010', 1, 'color'), ['red']);
  assert.deepEqual(treated('BSC05-010', 1, 'symbol'), ['red']);
  assert.deepEqual(treated('SJ13-16', 1, 'color'), []);
  assert.deepEqual(treated('SJ13-16', 3, 'color'), ['yellow']);
});

test('KF-01 "(When Attacks) this Spirit gains +3000 BP": the attack effect raises its BP by 3000', async () => {
  E.testSetup();
  const d = JSON.parse(await E.__eval(`(async function(){ const s = mkInst('KF-01'); s.cores = 1; G.p.player.spirits.push(s); const a = bpOf(s);
    await fireFx(G.p.player, 'ATTACKS', s, {}); return JSON.stringify([a, bpOf(s)]); })()`));
  assert.equal(d[1] - d[0], 3000);
});
