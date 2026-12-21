// CPU plan P1 (packages/engine/src/cpu/09c-cpu-policy.js): a CPU seat gets the smart policy unless it is the legacy profile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

test('P1-01 cpuPolicy picks smart for a smart CPU seat and legacy for a seat set to the legacy profile', async () => {
  let seen = null;
  await playHeadless({ seed: 3, deckA: 'red', deckB: 'mitra', format: 'eternal', timeoutMs: 60000, smart: true,
    onEngine: E => { E.__eval(`CPU_LEGACY['opponent'] = true;`); },
    onBoard: E => {
      if (seen) return;
      seen = E.__eval(`cpuPolicy(G.p.player).name + '|' + cpuPolicy(G.p.opponent).name`);
    } });
  assert.equal(seen, 'smart|legacy');
});
