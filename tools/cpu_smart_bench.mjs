#!/usr/bin/env node
// Smart CPU vs legacy CPU (roadmap A, 2026-11-09): headless CPU-vs-CPU matches, the smart seat alternates, both formats.
//   node tools/cpu_smart_bench.mjs [--matches N] [--format standard|eternal] [--hard] [--out file.json]
// Reports win rate of the smart seat, errors/timeouts, passive turns per CPU turn (both sides), and think time per CPU decision.
import { writeFileSync } from 'node:fs';
import { playHeadless, loadEngine } from '../packages/engine/headless.mjs';
import { DECKS, KEYS } from './cpu_bench.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const FORMAT = arg('--format', 'standard'), N = Number(arg('--matches', 200)), HARD = process.argv.includes('--hard');
const OFF = arg('--off', ''), FROM = Number(arg('--from', 0));   // --from: shard start, so parallel processes cover disjoint seeds
const ETERNAL = ['red', 'mitra', 'green', 'blue', 'white', 'yellow', 'purple'];

export async function run({ format = FORMAT, matches = N, hard = HARD } = {}) {
  const pool = format === 'standard' ? DECKS : (() => { const E = loadEngine({ sim: true, format: 'eternal', fixtures: true }); const ids = E.PREBUILT.map(x => x.id); return ETERNAL.filter(x => ids.includes(x)).length >= 4 ? ETERNAL.filter(x => ids.includes(x)) : ids; })();
  const res = { format, matches, smartWins: 0, legacyWins: 0, draws: 0, timeouts: 0, errors: [], idle: { smart: [0, 0, 0], legacy: [0, 0, 0] }, think: { n: 0, sum: 0, max: 0 } };
  for (let i = FROM; i < FROM + matches; i++) {
    const a = pool[i % pool.length], b = pool[(i * 3 + 1 + Math.floor(i / pool.length)) % pool.length], seed = 9000 + i, smart = i % 2 ? 'opponent' : 'player', legacy = smart === 'player' ? 'opponent' : 'player';
    let cur = null;
    const stat = { player: [0, 0, 0], opponent: [0, 0, 0] };   // idleAttack, idleSummon, own turns
    const onEngine = E => {
      E.__eval(`CPU_LEGACY['${legacy}'] = true;` + (OFF ? OFF.split(',').map(x => `SMART_OFF.${x} = true;`).join('') : ''));
      const f = E.cpuAnswer; E.cpuAnswer = (s, d) => { const t = performance.now(); const r = f(s, d); const dt = performance.now() - t; res.think.n++; res.think.sum += dt; if (dt > res.think.max) res.think.max = dt; return r; };
    };
    const onBoard = E => {
      const G = E.G; if (!G || G.over) return;
      const key = G.active, p = G.p[key];
      if (!cur || cur.key !== key || cur.turn !== G.turnNo) cur = { key, turn: G.turnNo, attacked: false, played: false, done: false, hand: p.hand.length, field: p.spirits.length + p.nexus.length, trash: p.trash.length };
      if (G.attacker) cur.attacked = true;
      if (p.spirits.length + p.nexus.length > cur.field || (p.trash.length > cur.trash && p.hand.length < cur.hand)) cur.played = true;
      cur.field = Math.max(cur.field, p.spirits.length + p.nexus.length);
      if (E.STEPS[G.step] === 'END' && !cur.done && G.turnNo >= 2) {
        cur.done = true; stat[key][2]++;
        if (!cur.attacked && p.spirits.some(s => !s.exhausted && !s.noAB && E.abTaxOK(p, s))) stat[key][0]++;
        if (!cur.played && p.hand.some(h => { try { return E.canPlayCard(p, h); } catch { return false; } })) stat[key][1]++;
      }
    };
    const r = await playHeadless({ seed, deckA: a, deckB: b, format, timeoutMs: 90000, smart: true, onBoard, onEngine, keyA: format === 'standard' ? KEYS[a] : null, keyB: format === 'standard' ? KEYS[b] : null });
    for (let k = 0; k < 3; k++) { res.idle.smart[k] += stat[smart][k]; res.idle.legacy[k] += stat[legacy][k]; }
    if (r.errors.length) res.errors.push(`${seed}: ${r.errors[0]}`.slice(0, 200));
    if (!r.over) res.timeouts++;
    else if (r.winner === smart) res.smartWins++; else if (r.winner === legacy) res.legacyWins++; else res.draws++;
  }
  const fin = res.smartWins + res.legacyWins;
  res.winRate = fin ? Math.round(1000 * res.smartWins / fin) / 10 : 0;
  res.idleRates = Object.fromEntries(['smart', 'legacy'].map(k => [k, { attack: +(res.idle[k][0] / Math.max(1, res.idle[k][2])).toFixed(3), summon: +(res.idle[k][1] / Math.max(1, res.idle[k][2])).toFixed(3) }]));
  res.thinkMs = { avg: +(res.think.sum / Math.max(1, res.think.n)).toFixed(3), max: +res.think.max.toFixed(1), decisions: res.think.n };
  return res;
}
if (process.argv[1] && process.argv[1].endsWith('cpu_smart_bench.mjs')) {
  const r = await run(); const out = arg('--out', null);
  if (out) writeFileSync(out, JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ format: r.format, matches: r.matches, winRate: r.winRate, smartWins: r.smartWins, legacyWins: r.legacyWins, draws: r.draws, timeouts: r.timeouts, errors: r.errors.slice(0, 3), idleRates: r.idleRates, thinkMs: r.thinkMs }, null, 1));
}
