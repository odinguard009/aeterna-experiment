#!/usr/bin/env node
// P1 gate (CPU plan, 2026-12-21): the CpuPolicy split must not change one decision. Plays a fixed set of CPU-vs-CPU matches
// (both formats, smart on both seats, smart against the legacy profile on either seat) and prints the final log hash of
// each. Run before and after a change to the CPU code and diff the two outputs: identical hashes = identical behaviour.
//   node tools/cpu_policy_check.mjs > build/policy-before.txt
import { playHeadless } from '../packages/engine/headless.mjs';

const CASES = [];
for (let seed = 1; seed <= 8; seed++) {
  CASES.push({ seed, format: 'eternal', deckA: 'red', deckB: 'mitra', legacy: null });
  CASES.push({ seed, format: 'eternal', deckA: 'green', deckB: 'blue', legacy: seed % 2 ? 'player' : 'opponent' });
}
for (let seed = 1; seed <= 4; seed++) CASES.push({ seed, format: 'standard', deckA: 'std01', deckB: 'std02', legacy: seed % 2 ? 'player' : 'opponent' });

for (const c of CASES) {
  const r = await playHeadless({ seed: c.seed, deckA: c.deckA, deckB: c.deckB, format: c.format, timeoutMs: 90000, smart: true,
    onEngine: E => { if (c.legacy) E.__eval(`CPU_LEGACY['${c.legacy}'] = true;`); } });
  console.log([c.format, c.seed, c.deckA, c.deckB, c.legacy || '-', r.over ? 'over' : 'open', r.winner || '-', r.turn ?? '-', r.hash, r.errors.length].join(' '));
}
