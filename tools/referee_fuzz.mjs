#!/usr/bin/env node
// Task E: CPU-vs-CPU fuzz in the headless engine; playHeadless runs BS.checkInvariants (cores, Soul Core, cards, referee) at every board event.
//   node tools/referee_fuzz.mjs [--matches 200] [--from 0 (first match index)] [--format standard|eternal] [--out file.json]
import { writeFileSync } from 'node:fs';
import { playHeadless, loadEngine } from '../packages/engine/headless.mjs';
import { DECKS, KEYS } from './cpu_bench.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const FORMAT = arg('--format', 'standard'), N = Number(arg('--matches', 200)), BOTH = { player: true, opponent: true };
const ids = FORMAT === 'standard' ? DECKS : loadEngine({ sim: true, format: 'eternal', fixtures: true }).PREBUILT.map(x => x.id);
const bad = [];
for (let i = Number(arg('--from', 0)); i < N; i++) {
  const a = ids[i % ids.length], b = ids[(i * 3 + 1 + Math.floor(i / ids.length)) % ids.length], seed = 40000 + i;
  const r = await playHeadless({ seed, deckA: a, deckB: b, format: FORMAT, timeoutMs: 60000, fuzz: BOTH, keyA: FORMAT === 'standard' ? KEYS[a] : null, keyB: FORMAT === 'standard' ? KEYS[b] : null });
  if (r.errors.length || !r.over) bad.push({ seed, a, b, why: r.errors[0] ? String(r.errors[0]).slice(0, 200) : 'not over' });
}
const out = { format: FORMAT, matches: N, violations: bad.length, bad };
if (arg('--out', null)) writeFileSync(arg('--out'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out));
if (bad.length) process.exitCode = 1;      // PF6: the weekly workflow fails (and opens an issue) on a violation
