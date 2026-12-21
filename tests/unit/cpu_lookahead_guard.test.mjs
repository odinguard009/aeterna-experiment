// CPU plan P4 guard (packages/engine/src/cpu/09c-cpu-policy.js, cpuPlayPickEval): a lookahead whose result is discarded
// must leave the game, the log hash and the module globals exactly as they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

const GAMES = [
  { seed: 5, deckA: 'red', deckB: 'mitra', format: 'eternal', timeoutMs: 90000, smart: true },
  { seed: 7, deckA: 'green', deckB: 'blue', format: 'eternal', timeoutMs: 90000, smart: true },
];
const GLOBALS = `JSON.stringify([DELAYS, FX_NOW, fxLockBusy, heavyBusy, SEAT_LOOP ? SEAT_LOOP.key : null, MODAL, REPLAY])`;

for (const g of GAMES) {
  test(`P4-G1 seed ${g.seed} ${g.deckA} vs ${g.deckB}: a discarded lookahead at every 4th board view leaves hash and globals unchanged`, async () => {
    const base = await playHeadless(g);
    assert.ok(base.over && base.errors.length === 0);
    let k = 0, drift = 0, probes = 0;
    const r = await playHeadless({ ...g,
      onBoard: E => {
        if (++k % 4) return;
        const pl = E.__eval(`G && G.p && G.p.player && !G.over`);
        if (!pl) return;
        const before = E.__eval(GLOBALS), beforeMatch = E.__eval('JSON.stringify(matchSnapshot())');
        E.__eval(`(function(){ const p = G.p.player; cpuPlayPickEval(p, summonableOpts(p)); })()`);   // result discarded
        probes++;
        if (E.__eval(GLOBALS) !== before) drift++;
        if (E.__eval('JSON.stringify(matchSnapshot())') !== beforeMatch) drift++;
      } });
    assert.ok(probes > 0, 'the guard ran');
    assert.equal(drift, 0, 'globals or match state changed by a discarded lookahead');
    assert.deepEqual(r.errors, []);
    assert.equal(r.hash, base.hash, 'the game result changed');
  });
}

test('P4-H1 during a discarded lookahead io.view is silent and the host is restored afterwards', async () => {
  let res = null;
  await playHeadless({ ...GAMES[0],
    onBoard: E => {
      if (res) return;
      res = E.__eval(`(function(){
        const p = G.p.player; const host = io.host; let views = 0;
        io.host = Object.assign({}, host, { view() { views++; } });
        try { cpuPlayPickEval(p, summonableOpts(p)); } finally { io.host = host; }
        return { views, restored: io.host === host };
      })()`);
    } });
  assert.ok(res, 'probe ran');
  assert.equal(res.views, 0, 'io.view leaked during the lookahead');
  assert.equal(res.restored, true, 'io.host not restored');
});
