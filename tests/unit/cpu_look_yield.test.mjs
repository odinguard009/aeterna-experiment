// 2026-12-23: the Hard lookahead yields to the page between play-outs; yielding changes no decision.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

test('a Hard match ends the same with and without yields', async () => {
  const game = async on => {
    let E;
    const r = await playHeadless({ seed: 23, deckA: 'std01', deckB: 'std02', format: 'standard', smart: true, timeoutMs: 120000,
      onEngine: e => { E = e; e.__eval(`CPU_LOOK.yield = ${on}; CPU_LOOK.slice = 0; CPU_CANDIDATE_SEAT = 'both';`); } });
    return { hash: r.hash, over: r.over, errors: r.errors.length, yields: E.__eval('CPU_LOOK.yields'), lookErrors: E.__eval('CPU_LOOK.errors') };
  };
  const a = await game(false), b = await game(true);
  assert.equal(a.yields, 0); assert.ok(b.yields > 0, 'it yielded');
  assert.deepEqual([b.hash, b.over, b.errors, b.lookErrors], [a.hash, a.over, a.errors, a.lookErrors]);
});
