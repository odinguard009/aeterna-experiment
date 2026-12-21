// P2 gate (2026-12-21): restore the match to its own snapshot at every board view of three games and check that the
// snapshot does not change and the final hash equals the baseline run. Usage: node tools/match_restore_check.mjs
import { playHeadless } from '../packages/engine/headless.mjs';
const seeds = [5, 11, 23];
const base = {}, out = {};
for (const seed of seeds) base[seed] = (await playHeadless({ seed, deckA: 'red', deckB: 'mitra', format: 'eternal', timeoutMs: 90000, smart: true })).hash;
for (const seed of seeds) {
  let views = 0, mism = 0, errs = 0, ms = 0;
  const r = await playHeadless({ seed, deckA: 'red', deckB: 'mitra', format: 'eternal', timeoutMs: 90000, smart: true,
    onEngine: E => { E.__eval('globalThis.__snapOK = typeof matchSnapshot === "function" && typeof matchRestore === "function"'); },
    onBoard: E => {
      views++;
      const t = Date.now();
      const before = E.__eval('JSON.stringify(matchSnapshot())');
      E.__eval('globalThis.__b = matchSnapshot()');
      E.__eval('matchRestore(globalThis.__b)');
      const after = E.__eval('JSON.stringify(matchSnapshot())');
      ms += Date.now() - t;
      if (before !== after) mism++;
    } });
  out[seed] = { hash: r.hash, same: r.hash === base[seed], views, snapshotMismatch: mism, errors: r.errors.length, firstError: r.errors[0] ? String(r.errors[0]).slice(0,200) : null, over: r.over, msPerView: +(ms / Math.max(1, views)).toFixed(2) };
}
console.log(JSON.stringify({ base, out }, null, 1));
