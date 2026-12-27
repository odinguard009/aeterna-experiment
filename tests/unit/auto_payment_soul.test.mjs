// v0.284.0: the automatic payment counts the Soul Core of the Reserve. Without it the port asked for the same summon hundreds of times and refused it each time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
test('AP01 one core short: the Soul Core goes onto the new card, or pays when nothing must stay; two short = no plan', async () => {
  assert.deepEqual(await run(`const go = (n, soul, cost, keep) => { P.reserve.n = n; P.reserve.soul = soul; const q = cpuPaymentPlan(P, cost, keep); return q && [q.reserve, !!q.rsoul]; };
    return [go(2, true, 2, 1), go(2, false, 2, 1), go(1, true, 2, 0), go(3, true, 2, 1), go(1, true, 3, 0)];`), [[2, false], null, [1, true], [2, false], null]);
});
