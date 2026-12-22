#!/usr/bin/env node
// P0 paired-seat CPU benchmark (engine plan step P0, 2026-12-21).
// Every (deck pair, seed) is played twice with the seats swapped, so the smart CPU and the legacy CPU
// meet the same deck, seed and opening on both sides. Each pair scores 1 (smart won both), 0.5 (one each
// or a draw) or 0. Reports the pooled win rate of the decisive games with a Wilson 95% interval, the
// paired mean with its standard error, errors, timeouts, and a determinism check (replayed games must
// give the same log hash).
//   node tools/cpu_paired_bench.mjs run  --format standard --from 0 --pairs 125 --out shard-0.jsonl [--check 3]
//   node tools/cpu_paired_bench.mjs summary shard-0.jsonl shard-1.jsonl ...
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { playHeadless, loadEngine } from '../packages/engine/headless.mjs';
import { DECKS, KEYS } from './cpu_bench.mjs';

const ETERNAL = ['red', 'mitra', 'green', 'blue', 'white', 'yellow', 'purple'];
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

/** the deck list for a format: starter decks (standard) or the prebuilt colours that exist in the engine (eternal) */
export function poolFor(format) {
  if (format === 'standard') return DECKS;
  const E = loadEngine({ sim: true, format: 'eternal', fixtures: true });
  const ids = E.PREBUILT.map(x => x.id);
  return ETERNAL.filter(x => ids.includes(x));
}

/** the same pairing rule as tools/cpu_smart_bench.mjs, so the two benches cover the same matchups */
export function pairAt(pool, i) {
  return { a: pool[i % pool.length], b: pool[(i * 3 + 1 + Math.floor(i / pool.length)) % pool.length], seed: 9000 + i };
}

/** one game. vs 'legacy' (default): the smart CPU sits in `smartSeat`, the legacy CPU in the other seat.
    vs 'candidate': the candidate CPU policy (CPU_CANDIDATE_SEAT, engine 09c) sits in `smartSeat`, the plain smart CPU in the other seat.
    vs 'weights' (plan step P5): both seats play the lookahead policy; `smartSeat` uses the weights of env CPU_WEIGHTS (JSON, over
    'balanced'), the other seat 'balanced'. */
export async function playGame({ format, pool, i, smartSeat, vs = 'legacy', timeoutMs = 90000 }) {
  const { a, b, seed } = pairAt(pool, i);
  const otherSeat = smartSeat === 'player' ? 'opponent' : 'player';
  const tune = vs === 'weights' ? JSON.parse(process.env.CPU_WEIGHTS || '{}') : null;
  const setup = vs === 'candidate' ? `CPU_CANDIDATE_SEAT = '${smartSeat}';`
    : tune ? `CPU_CANDIDATE_SEAT = 'both'; CPU_PROFILES.tune = Object.assign({}, CPU_PROFILES.balanced, ${JSON.stringify(tune)});` : `CPU_LEGACY['${otherSeat}'] = true;`;
  const r = await playHeadless({
    seed, deckA: a, deckB: b, format, timeoutMs, smart: true, profiles: tune ? { [smartSeat]: 'tune', [otherSeat]: 'balanced' } : null,
    keyA: format === 'standard' ? KEYS[a] : null, keyB: format === 'standard' ? KEYS[b] : null,
    onEngine: E => { E.__eval(setup); },
  });
  let winner = 'draw';
  if (!r.over) winner = 'timeout';
  else if (r.winner === smartSeat) winner = 'smart';
  else if (r.winner === otherSeat) winner = 'legacy';
  return { pair: i, seed, a, b, smartSeat, vs, winner, turn: r.turn ?? null, hash: r.hash ?? null, errors: r.errors.length, firstError: r.errors[0] ? String(r.errors[0]).slice(0, 160) : null };
}

/** points for the smart CPU in one pair: 1 win, 0.5 draw-ish, 0 loss; a timeout counts as 0.5 and is reported */
export function pairScore(g1, g2) {
  const pts = w => (w === 'smart' ? 1 : w === 'legacy' ? 0 : 0.5);
  return (pts(g1) + pts(g2)) / 2;
}

/** Wilson score interval for k successes out of n (z = 1.96 for 95%) */
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

export function summarize(games) {
  const pairs = new Map();
  for (const g of games) { if (!pairs.has(g.pair)) pairs.set(g.pair, []); pairs.get(g.pair).push(g); }
  let smart = 0, legacy = 0, draws = 0, timeouts = 0, errors = 0;
  const scores = [];
  for (const gs of pairs.values()) {
    for (const g of gs) {
      if (g.winner === 'smart') smart++; else if (g.winner === 'legacy') legacy++; else if (g.winner === 'timeout') timeouts++; else draws++;
      if (g.errors) errors++;
    }
    if (gs.length === 2) scores.push(pairScore(gs[0].winner, gs[1].winner));
  }
  const n = smart + legacy, [lo, hi] = wilson(smart, n);
  const m = scores.reduce((s, x) => s + x, 0) / Math.max(1, scores.length);
  const v = scores.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, scores.length - 1);
  const se = Math.sqrt(v / Math.max(1, scores.length));
  return {
    games: games.length, pairs: scores.length,
    smartWins: smart, legacyWins: legacy, draws, timeouts, errorGames: errors,
    winRatePct: n ? +(100 * smart / n).toFixed(2) : null,
    wilson95Pct: n ? [+(100 * lo).toFixed(2), +(100 * hi).toFixed(2)] : null,
    pairedMeanPct: +(100 * m).toFixed(2), pairedSePct: +(100 * se).toFixed(2),
    pairedCi95Pct: [+(100 * Math.max(0, m - 1.96 * se)).toFixed(2), +(100 * Math.min(1, m + 1.96 * se)).toFixed(2)],
    clearOf50: lo > 0.5 ? 'above' : hi < 0.5 ? 'below' : 'no',
  };
}

async function runMode() {
  const format = arg('--format', 'standard'), from = Number(arg('--from', 0)), pairs = Number(arg('--pairs', 10));
  const check = Number(arg('--check', 0)), out = arg('--out', null);
  const pool = poolFor(format), vs = arg('--vs', 'legacy');
  const rows = [];
  for (let i = from; i < from + pairs; i++) {
    for (const smartSeat of ['player', 'opponent']) rows.push(await playGame({ format, pool, i, smartSeat, vs }));
  }
  // determinism: replay the first `check` pairs and compare the log hash of every game
  let mismatches = 0;
  for (let i = from; i < from + Math.min(check, pairs); i++) {
    for (const smartSeat of ['player', 'opponent']) {
      const again = await playGame({ format, pool, i, smartSeat, vs });
      const first = rows.find(g => g.pair === i && g.smartSeat === smartSeat);
      if (again.hash !== first.hash || again.winner !== first.winner) mismatches++;
    }
  }
  const lines = rows.map(g => JSON.stringify({ format, ...g })).join('\n') + '\n';
  if (out) appendFileSync(out, lines); else process.stdout.write(lines);
  console.error(JSON.stringify({ shard: { format, from, pairs }, determinismChecked: check, determinismMismatches: mismatches, ...summarize(rows) }));
}

function summaryMode() {
  const argv = process.argv.slice(3), oi = argv.indexOf('--out');   // the file after --out is the output, not an input
  const files = argv.filter((f, i) => !f.startsWith('--') && i !== oi + 1);
  const games = files.flatMap(f => readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)));
  const formats = [...new Set(games.map(g => g.format))];
  const res = Object.fromEntries(formats.map(f => [f, summarize(games.filter(g => g.format === f))]));
  const out = arg('--out', null), json = JSON.stringify(res, null, 1);
  if (out) writeFileSync(out, json);
  console.log(json);
}

if (process.argv[1] && process.argv[1].endsWith('cpu_paired_bench.mjs')) {
  if (process.argv[2] === 'summary') summaryMode(); else await runMode();
}
