// CPU plan P4 guard (packages/engine/src/cpu/09d-cpu-lookahead.js): a lookahead must leave the match, the log hash,
// the host and the module globals exactly as they were, and it must not crash a play-out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

const GAMES = [
  { seed: 5, deckA: 'red', deckB: 'mitra', format: 'eternal', timeoutMs: 90000, smart: true },
  { seed: 7, deckA: 'green', deckB: 'blue', format: 'standard', timeoutMs: 90000, smart: true },
];
/* every lookahead of the candidate seat is wrapped: snapshot and globals before and after */
const PROBE = `
  CPU_CANDIDATE_SEAT = 'player';
  globalThis.__probe = { calls: 0, drift: [] };
  const state = () => JSON.stringify([matchSnapshot(), DELAYS, FX_NOW, fxLockBusy, heavyBusy, SEAT_LOOP ? SEAT_LOOP.key : null, MODAL, REPLAY, CPU_LOOKING, CPU_CANDIDATE_SEAT]);
  const real = cpuLookAttack;
  cpuLookAttack = async p => {
    const before = state(), host = io.host, r = await real(p);
    __probe.calls++;
    if (state() !== before) __probe.drift.push('state');
    if (io.host !== host) __probe.drift.push('host');
    return r;
  };
`;

for (const g of GAMES) {
  test(`P4-G1 seed ${g.seed} ${g.deckA} vs ${g.deckB}: the attack lookahead leaves nothing behind and the game repeats`, async () => {
    const run = async () => {
      let E0;
      const r = await playHeadless({ ...g, onEngine: E => { E0 = E; E.__eval(PROBE); } });
      return { r, probe: JSON.parse(E0.__eval('JSON.stringify(__probe)')), look: JSON.parse(E0.__eval('JSON.stringify(CPU_LOOK)')) };
    };
    const a = await run(), b = await run();
    assert.ok(a.r.over, 'the game ended');
    assert.deepEqual(a.r.errors, []);
    assert.ok(a.probe.calls > 0 && a.look.runs > 0, 'the lookahead ran');
    assert.deepEqual(a.probe.drift, []);
    assert.equal(a.look.errors, 0, 'a play-out threw');
    assert.equal(a.r.hash, b.r.hash, 'the same seed gave another game');
  });
}
