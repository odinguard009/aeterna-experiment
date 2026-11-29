// 2026-11-29 (Aegis function E4): the CPU decision audit records why a choice was made and never changes the match.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

const play = async (seed, audit) => {
  let E0 = null;
  const r = await playHeadless({ seed, deckA: 'red', deckB: 'mitra', onEngine: E => { E0 = E; if (audit) E.__eval('cpuAuditOn(true)'); } });
  const log = JSON.parse(E0.__eval('JSON.stringify(cpuAuditLog())'));
  return { r, log };
};

test('E4 audit on: every record names the kind, the pick and its scored candidates', async () => {
  const { r, log } = await play(3, true);
  assert.equal(r.over, true);
  assert.ok(Array.isArray(log) && log.length > 10, 'a whole match records many decisions: ' + (log && log.length));
  for (const e of log) {
    assert.ok(['play', 'attack', 'block'].includes(e.k), e.k);
    assert.ok(e.seat === 'player' || e.seat === 'opponent');
    assert.ok(e.cands.length >= 1 && e.cands.length <= 5);
    for (let i = 1; i < e.cands.length; i++) assert.ok(e.cands[i - 1].sc >= e.cands[i].sc, 'candidates best first');
    if (e.pick && !e.slip) assert.equal(e.cands[0].n, e.pick, 'without a slip the pick is the best candidate (ties: first listed)');
  }
  assert.ok(new Set(log.map(e => e.k)).size >= 2, 'at least two kinds of choice were recorded');
});
test('E4 the match is identical with and without the audit (same hash, same winner, same turn)', async () => {
  for (const seed of [3, 7]) {
    const a = await play(seed, true), b = await play(seed, false);
    assert.equal(a.r.hash, b.r.hash, 'seed ' + seed);
    assert.equal(a.r.winner, b.r.winner);
    assert.equal(a.r.turn, b.r.turn);
  }
});
test('E4 audit off by default: no log is kept', async () => {
  const { log } = await play(3, false);
  assert.equal(log, null);
});
