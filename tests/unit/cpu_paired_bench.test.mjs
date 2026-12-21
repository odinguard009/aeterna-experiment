// P0 paired-seat bench (tools/cpu_paired_bench.mjs): the statistics must be right before any win rate is believed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wilson, pairScore, summarize, pairAt } from '../../tools/cpu_paired_bench.mjs';

test('P0-01 Wilson interval: 50 of 100 is 40.4% to 59.6%; 0 of 0 is the empty interval', () => {
  const [lo, hi] = wilson(50, 100);
  assert.ok(Math.abs(lo - 0.4038) < 1e-3 && Math.abs(hi - 0.5962) < 1e-3, `${lo} ${hi}`);
  assert.deepEqual(wilson(0, 0), [0, 0]);
  const [l2, h2] = wilson(100, 100);
  assert.ok(h2 <= 1 && l2 > 0.96);
});

test('P0-02 a pair scores 1 for two smart wins, 0.5 for a split, 0 for two legacy wins', () => {
  assert.equal(pairScore('smart', 'smart'), 1);
  assert.equal(pairScore('smart', 'legacy'), 0.5);
  assert.equal(pairScore('legacy', 'legacy'), 0);
  assert.equal(pairScore('timeout', 'smart'), 0.75);
});

test('P0-03 pairs are the same matchups as the older smart bench (seed and deck pick)', () => {
  const pool = ['a', 'b', 'c'];
  assert.deepEqual(pairAt(pool, 0), { a: 'a', b: 'b', seed: 9000 });
  assert.equal(pairAt(pool, 4).seed, 9004);
});

test('P0-04 summary counts timeouts and error games, and keeps the paired interval inside [0, 100]', () => {
  const g = (pair, smartSeat, winner, errors = 0) => ({ format: 'standard', pair, smartSeat, winner, errors, hash: 'h' });
  const s = summarize([g(0, 'player', 'smart'), g(0, 'opponent', 'smart'), g(1, 'player', 'legacy', 1), g(1, 'opponent', 'timeout')]);
  assert.equal(s.games, 4); assert.equal(s.pairs, 2);
  assert.equal(s.smartWins, 2); assert.equal(s.legacyWins, 1); assert.equal(s.timeouts, 1); assert.equal(s.errorGames, 1);
  assert.ok(s.pairedCi95Pct[0] >= 0 && s.pairedCi95Pct[1] <= 100);
});
