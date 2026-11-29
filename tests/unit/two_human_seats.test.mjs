// 2026-11-29 (Aegis parity P0): both seats can be human, so a decision belongs to the seat it concerns.
// Found by running red vs mitra seed 6 with the opponent flagged non-CPU: soulDeployOffer asked the PAYMENT of the
// opponent's Soul State deploy from the 'player' seat, the answer was a plan built from the player's Reserve, and
// the opponent's Reserve went to -1 ("Negative core zone"). askPayment now takes the paying player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

const bothHuman = E => E.__eval('{ const _ng = newGame; newGame = function (...a) { const g = _ng(...a); g.p.opponent.cpu = false; return g; }; }');
const run = (seed, deckA, deckB) => playHeadless({ seed, deckA, deckB, human: true, answer: () => undefined, timeoutMs: 30000, onEngine: bothHuman });

test('two human seats: red vs mitra seed 6 finishes and keeps the cores consistent', async () => {
  const r = await run(6, 'red', 'mitra');
  assert.deepEqual(r.errors, []);
  assert.equal(r.over, true);
  assert.ok(r.decisions.some(d => d.seat === 'opponent' && !d.cpu), 'the opponent seat is asked as a human');
});

test('two human seats: every payment decision is asked of a seat that exists and the opponent pays as itself', async () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const r = await run(seed, 'mitra', 'red');
    assert.deepEqual(r.errors, [], 'seed ' + seed);
    for (const d of r.decisions) assert.ok(d.seat === 'player' || d.seat === 'opponent');
  }
});
