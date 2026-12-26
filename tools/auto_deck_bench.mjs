#!/usr/bin/env node
// How strong are the decks of the auto deck builder (packages/engine/src/core/04b-auto-deck.js)?
// One Key Card after the other; each contestant deck plays the same opponents with the same seeds, both seats:
//   auto    the builder's deck; the official recipes that hold the Key Card are hidden from it (it must not copy the answer)
//   recipe  the official deck whose Key Card it is (group "in a recipe" only)
//   naive   3x the Key Card and random legal cards of its colour in the official shape
// Opponents: official decks (Standard) or official starters and the Contract test decks (Eternal) that do not hold the Key Card.
//   node tools/auto_deck_bench.mjs run --format standard --from 0 --keys 10 --out a.jsonl     (env CPU_WEIGHTS: JSON over AD_W, "only":1 plays the builder's deck alone, "show":1 lets it see the official recipe; --style fast)
//   node tools/auto_deck_bench.mjs summary a.jsonl b.jsonl
import { readFileSync, appendFileSync } from 'node:fs';
import { playHeadless, loadEngine } from '../packages/engine/headless.mjs';
import { wilson } from './cpu_paired_bench.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const rng = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return ((s >>> 8) & 0xffff) / 65536; };

/** the Key Cards in a fixed mixed order: Standard alternates "in a recipe" and "not in a recipe" */
export function benchKeys(E, format, pool) {
  const r = rng(77), mix = L => L.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const rec = E.PREBUILT.filter(d => !d.hidden && d.format === format && d.kind === 'ready' && d.key), keyed = new Set(rec.map(d => d.key));
  const other = mix(pool.filter(id => !keyed.has(id) && E.CARDS[id].type !== 'Magic' && E.CARDS[id].cost >= 4));
  if (format !== 'standard') return other.map(key => ({ key, group: 'eternal' }));
  const A = mix(rec).map(d => ({ key: d.key, group: 'in a recipe', recipe: d.id })), out = [];
  for (let i = 0; i < 400; i++) out.push(A[i % A.length], { key: other[i], group: 'not in a recipe' });
  return out;
}

async function run() {
  const format = arg('--format', 'standard'), from = Number(arg('--from', 0)), n = Number(arg('--keys', 4)), opp = Number(arg('--opp', 4)), out = arg('--out', null), style = arg('--style', 'balanced');
  const E = loadEngine({ sim: true, format, fixtures: true }), w = process.env.CPU_WEIGHTS || '{}';
  E.__eval(`globalThis.POOL=(()=>{const it=adPoolSteps('${format}');let s=it.next();while(!s.done)s=it.next();return s.value})()`);
  const pool = JSON.parse(E.__eval('JSON.stringify(globalThis.POOL.map(f=>f.id))')), keys = benchKeys(E, format, pool);
  const field = E.PREBUILT.filter(d => (format === 'standard' ? !d.hidden && d.format === 'standard' && d.kind === 'ready' : (d.hidden && d.id !== 'train') || /^sd(56|59|64|70|71|72|67|61|62|63)$/.test(d.id)));
  for (let i = from; i < from + n; i++) {
    const { key, group, recipe } = keys[i % keys.length], K = E.CARDS[key], r = rng(1000 + i), hide = E.PREBUILT.filter(d => d.cards[key]).map(d => d.id);
    const d = JSON.parse(E.__eval(`JSON.stringify(autoDeck('${key}',{format:'${format}',pool:globalThis.POOL,skip:${JSON.stringify(JSON.parse(w).show ? [] : hide)},w:${w},prefs:{style:'${style}'}}))`));
    if (d.error || !d.ok) { console.error('no deck', key, d.error || d.notes); process.exitCode = 1; continue; }
    const naive = { [key]: 3 }, want = { Spirit: 27 - (K.type === 'Spirit' ? 3 : 0), Nexus: 4, Magic: 9 }, L = pool.filter(id => id !== key && E.CARDS[id].symbol === K.symbol).map(id => [r(), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    let tot = 3; const names = new Set([K.name]); let con = !!K.contract;
    for (const id of L) { const c = E.CARDS[id], m = Math.min(3, want[c.type] || 0, 40 - tot); if (m < 1 || names.has(c.name) || (c.contract && con) || E.__eval(`maxCopies('${id}','${format}')`) < m) continue; names.add(c.name); con = con || !!c.contract; naive[id] = m; want[c.type] -= m; tot += m; }
    let decks = { auto: d.cards, naive }; if (tot < 40) delete decks.naive; if (recipe) decks.recipe = E.PREBUILT.find(x => x.id === recipe).cards;
    if (JSON.parse(w).only) decks = { auto: d.cards };
    const foes = field.filter(x => !hide.includes(x.id)).map(x => [r(), x]).sort((a, b) => a[0] - b[0]).slice(0, opp).map(x => x[1]);
    for (const who in decks) for (const f of foes) for (const seat of ['player', 'opponent']) {
      const me = seat === 'player', g = await playHeadless({ seed: 5000 + i, format, smart: true, timeoutMs: 90000, deckA: me ? decks[who] : f.cards, deckB: me ? f.cards : decks[who], keyA: me ? key : f.key || null, keyB: me ? f.key || null : key });
      const row = JSON.stringify({ format, group, style, key, half: i % 4 < 2 ? 'a' : 'b', who, foe: f.id, seat, win: g.over ? (g.winner === seat ? 1 : g.winner === 'player' || g.winner === 'opponent' ? 0 : .5) : null, turn: g.turn ?? null, errors: g.errors.length, e: g.errors[0] || undefined });
      if (out) appendFileSync(out, row + '\n'); else console.log(row);
    }
  }
}
function summary() {
  const rows = process.argv.slice(3).filter(f => !f.startsWith('--')).flatMap(f => readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))), t = {};
  for (const r of rows) for (const g of [r.group, r.group + ' (' + r.half + ')']) { const k = `${r.format} | ${r.style} | ${g} | ${r.who}`, x = t[k] = t[k] || { games: 0, win: 0, open: 0, errors: 0, turn: 0, keys: new Set() }; x.keys.add(r.key); if (r.errors) x.errors++; if (r.win == null) { x.open++; continue; } x.games++; x.win += r.win; x.turn += r.turn || 0; }
  for (const k of Object.keys(t).sort()) { const x = t[k], ci = wilson(x.win, x.games); console.log(`${k.padEnd(62)} ${(100 * x.win / x.games).toFixed(1).padStart(5)}%  [${ci.map(v => (100 * v).toFixed(0)).join('-')}]  ${x.games} games, ${x.keys.size} keys, turn ${(x.turn / x.games).toFixed(1)}, ${x.errors} errors, ${x.open} unfinished`); }
}
if (process.argv[1] && process.argv[1].endsWith('auto_deck_bench.mjs')) { if (process.argv[2] === 'summary') summary(); else { await run(); process.exit(process.exitCode || 0); } }
