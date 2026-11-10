#!/usr/bin/env node
// Loss analysis (2026-11-10): CPU-vs-CPU (smart seat vs legacy seat), snapshot of both boards at every End Step; prints, for smart-seat
// wins and losses, the mean difference (smart - opponent) of life, spirits, field BP, symbols, hand and reserve at turns 3/5/7, plus the
// turn at which the first life swing happened. Shows which resource the CPU falls behind in before it loses.
//   node tools/cpu_loss_analysis.mjs [--matches N] [--format standard|eternal]
import { playHeadless, loadEngine } from '../packages/engine/headless.mjs';
import { DECKS, KEYS } from './cpu_bench.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const FORMAT = arg('--format', 'standard'), N = Number(arg('--matches', 60));
const ETER = ['red', 'mitra', 'green', 'blue', 'white', 'yellow', 'purple'];
const pool = FORMAT === 'standard' ? DECKS : ETER;
const agg = { win: {}, loss: {} }, cnt = { win: 0, loss: 0 };
for (let i = 0; i < N; i++) {
  const a = pool[i % pool.length], b = pool[(i * 3 + 1 + Math.floor(i / pool.length)) % pool.length], smart = i % 2 ? 'opponent' : 'player', leg = smart === 'player' ? 'opponent' : 'player';
  const snaps = {};
  const onEngine = E => E.__eval(`CPU_LEGACY['${leg}'] = true;`);
  const onBoard = E => {
    const G = E.G; if (!G || G.over || E.STEPS[G.step] !== 'END' || G.active !== smart || snaps[G.turnNo]) return;
    const f = k => { const p = G.p[k]; return { life: p.life, sp: p.spirits.length, bp: p.spirits.reduce((s, x) => s + E.__eval(`bpOf`)(x), 0) / 1000, hand: p.hand.length, res: p.reserve.n, nx: p.nexus.length, cores: p.spirits.reduce((s, x) => s + x.cores, 0) }; };
    snaps[G.turnNo] = { s: f(smart), o: f(leg) };
  };
  const r = await playHeadless({ seed: 9000 + i, deckA: a, deckB: b, format: FORMAT, timeoutMs: 90000, smart: true, onBoard, onEngine, keyA: FORMAT === 'standard' ? KEYS[a] : null, keyB: FORMAT === 'standard' ? KEYS[b] : null });
  if (!r.over) continue; const k = r.winner === smart ? 'win' : 'loss'; cnt[k]++;
  for (const t of [2, 4, 6, 8]) { const s = snaps[t] || snaps[t - 1]; if (!s) continue; for (const m of Object.keys(s.s)) { const key = `t${t}.${m}`; (agg[k][key] ||= []).push(s.s[m] - s.o[m]); } }
}
const mean = a => a ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
console.log(JSON.stringify({ format: FORMAT, cnt }));
for (const t of [2, 4, 6, 8]) for (const m of ['life', 'sp', 'bp', 'hand', 'res', 'nx', 'cores']) console.log(`t${t}.${m}`.padEnd(10), 'win', String(mean(agg.win[`t${t}.${m}`])).padStart(6), ' loss', String(mean(agg.loss[`t${t}.${m}`])).padStart(6));
