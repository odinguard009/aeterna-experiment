#!/usr/bin/env node
// Effect probe (2026-11-10, CPU/card quality): plays headless matches whose decks hold ONLY complete cards (engine flag `implemented`)
// and wraps every effect action (FX_ACTIONS[x].run) to record, per card: how often it ran, how often it reported "could not do anything"
// (ctx.did === false), how often it ran but changed nothing on the board (a stub or a dropped clause), and every exception.
// A complete card whose actions never ran, always do nothing or throw is a candidate for "written complete but not really in the engine".
//   node tools/effect_probe.mjs [--sweeps 3] [--format eternal|standard] [--cpu] [--out file.json]
//   --rich: cards whose effects never ran enter the Field by themselves at their highest level, with extra Life, cores and Count, in decks of one Family;
//           --ids file.json (a list, or an --out file with neverIds) probes only those cards. Not a legal match: use it to reach effects, not to judge play.
//   (default: fuzzed seats = random legal choices, which reaches many more effects than the CPU; --cpu uses the smart CPU on both seats)
import { readFileSync, writeFileSync } from 'node:fs';
import { playHeadless, loadEngine } from '../packages/engine/headless.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SWEEPS = Number(arg('--sweeps', 3)), FORMAT = arg('--format', 'eternal'), CPU = process.argv.includes('--cpu');
const FROM = Number(arg('--from', 0)), TO = Number(arg('--to', 1e9));

const E0 = loadEngine({ sim: true, format: FORMAT, fixtures: true }), C = E0.CARDS;
const pool = Object.keys(C).filter(i => C[i].implemented && !C[i].token && C[i].type !== 'Token');
let sd = 12345; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** decks of 20 distinct cards x2 copies, neighbours share a colour so the decks can actually be played */
function decks(ids = pool, sweeps = SWEEPS) {
  const out = [];
  for (let s = 0; s < sweeps; s++) {
    const by = {};
    for (const id of ids) (by[String(C[id].symbol || C[id].color || C[id].colors || '')] ||= []).push(id);
    const flat = [].concat(...Object.values(by).map(shuffle));
    while (flat.length % 20) flat.push(pool[Math.floor(rnd() * pool.length)]);   // pad the tail with random cards so no id is dropped
    for (let i = 0; i < flat.length; i += 20) { const d = {}; for (const id of flat.slice(i, i + 20)) d[id] = (d[id] || 0) + 2; out.push(d); }
  }
  return out;
}

const stats = {};
const rec = id => (stats[id] ||= { runs: 0, didFalse: 0, noop: 0, errs: [], acts: {} });
/** a cheap fingerprint of everything an effect may change */
// 2026-11-13 (PF6): Count, Void and Trash cores are part of the fingerprint (COUNTER / VOID_TO_TRASH looked like no-ops without them); object marks on a Spirit (noBlockBy, ...) count by presence; player/turn flags (curses, Symbols zero) still do not, so their allNoop rows are expected
function fp(G) {
  const sp = s => { let o = s.uid + ':'; for (const k in s) { const v = s[k]; if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') o += k + v + ','; else if (Array.isArray(v)) o += k + v.length + ','; else if (v && typeof v === 'object') o += k + 'o,'; } return o; };
  let o = '';
  for (const k of ['player', 'opponent']) {
    const p = G.p[k];
    o += `${p.count}/${p.void}/${p.trashCores.n}/${p.life}/${p.hand.length}/${p.deck.length}/${p.trash.length}/${p.reserve.n}/${(p.removed || []).length}/${(p.soulState || []).length}/${p.spirits.map(sp).join(';')}|${p.nexus.map(sp).join(';')}|${p.burst ? 1 : 0}${p.mirage ? 1 : 0}|`;
  }
  return o + (G.turnNo) + G.step + (G.attacker ? G.attacker.uid : '');
}
const probe = {
  fp, boostTurn: -1, seen: id => !!stats[id],
  last: [],
  rec(id, k, did, changed) { probe.last.push(id + ':' + k); if (probe.last.length > 4) probe.last.shift(); if (!id) return; const r = rec(id); r.runs++; const a = (r.acts[k] ||= [0, 0, 0]); a[0]++; if (!did) { r.didFalse++; a[1]++; } else if (!changed) { r.noop++; a[2]++; } },
  err(id, k, x) { if (!id) return; const r = rec(id); if (r.errs.length < 3) r.errs.push(`${k}: ${String(x && x.message || x).slice(0, 160)}`); },
};
const onEngine = E => {
  E.__ctx.__PROBE = probe;
  E.__eval(`(() => { for (const k of Object.keys(FX_ACTIONS)) { const d = FX_ACTIONS[k]; if (!d.run || d.__w) continue; const r = d.run; d.run = async function (c, a) {
    const P = __PROBE, id = c && c.src && c.src.id, f0 = P.fp(G); try { await r.call(this, c, a); } catch (x) { P.err(id, k, x); throw x; }
    P.rec(id, k, c.ctx.did !== false, P.fp(G) !== f0); }; d.__w = 1; } })()`);
};

// --boost: at the start of every turn pull up to 4 cards whose effects never ran from each deck into the hand (random play ends games after 3-4 turns, so
// most cards are otherwise never drawn). The board is still legal (hand size is not capped by the invariants checked here).
const BOOST = process.argv.includes('--boost');
const boost = E => { E.__eval(`(() => { const P = __PROBE; if (P.boostTurn === G.turnNo) return; P.boostTurn = G.turnNo; for (const k of ['player', 'opponent']) { const p = G.p[k]; let n = 0; for (let i = 0; i < p.deck.length && n < 4 && p.hand.length < 10; i++) if (!P.seen(p.deck[i].id)) { p.hand.push(p.deck.splice(i, 1)[0]); n++; i--; } } })()`); };
const RICH = process.argv.includes('--rich');
const rich = E => { E.__eval(`(() => { const P = __PROBE; if (P.boostTurn === G.turnNo) return; P.boostTurn = G.turnNo; for (const k of ['player', 'opponent']) { const p = G.p[k];
  const add = (o, f, to) => { const d = Math.max(0, to - o[f]); o[f] += d; p.made += d; }; add(p, 'life', 5); add(p.reserve, 'n', 12); add(p, 'count', 12); let n = 0;
  for (let i = 0; i < p.deck.length && n < 3; i++) { const f = p.deck[i], c = CARDS[f.id]; if (P.seen(f.id)) continue; n++; p.deck.splice(i--, 1);
    if (['Spirit', 'Ultimate', 'Nexus'].includes(c.type) && p.spirits.length < 8) { f.cores = Math.max(1, ...(c.levels || []).map(l => l.cores || 0)) + 1; p.made += f.cores; f.summonedTurn = 0; (c.type === 'Nexus' ? p.nexus : p.spirits).push(f); } else p.hand.push(f); } } })()`); };
const ROUNDS = Number(arg('--rounds', 1));   // rounds > 1: after each round only the cards that never ran are put into new decks
const hasFx = id => (C[id].effects || []).length || C[id].burst || C[id].type === 'Magic';
const IDS = arg('--ids', null) ? (x => x.neverIds || x)(JSON.parse(readFileSync(arg('--ids'), 'utf8'))).filter(i => C[i]) : null;
/** --rich: decks of cards that share their first Family (most conditions name it), then colour */
function richDecks(ids) { const key = i => ((C[i].families || [])[0] || 'zz') + '|' + (C[i].color || C[i].symbol || ''), l = shuffle([...ids]).sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)), out = []; for (let i = 0; i < l.length; i += 20) { const d = {}; for (const id of l.slice(i, i + 20)) d[id] = 2; while (Object.keys(d).length < 20) d[pool[Math.floor(rnd() * pool.length)]] = 2; out.push(d); } if (out.length % 2) out.push(out[0]); return out; }
const mk = (ids, n) => (RICH ? richDecks(ids || pool) : decks(ids, n));
let D = mk(IDS || undefined);
if (process.argv.includes('--dump')) { console.log(JSON.stringify({ seed: 70000 + FROM, deckA: D[FROM], deckB: D[FROM + 1] })); process.exit(0); }
let matches = 0, bad = []; const cases = [];
const t0 = Date.now();
for (let round = 0; round < ROUNDS; round++) {
  if (round > 0) { const left = (IDS || pool).filter(id => hasFx(id) && !stats[id]); if (!left.length) break; D = mk(left, 1); console.error(`round ${round + 1}: ${left.length} cards left`); }
  for (let i = round ? 0 : FROM; i + 1 < D.length && i < TO; i += 2) {
    probe.last.length = 0;
    probe.boostTurn = -1;
    if (process.env.PROBE_TRACE) console.error(`match ${matches} seed ${70000 + round * 1000 + i} heap ${process.memoryUsage().heapUsed >> 20} MB`);
    const r = await playHeadless({ seed: 70000 + round * 1000 + i, deckA: D[i], deckB: D[i + 1], format: FORMAT, timeoutMs: 60000, fuzz: CPU ? null : { player: true, opponent: true }, smart: CPU ? true : null, onEngine, onBoard: RICH ? rich : BOOST ? boost : null });
    matches++;
    if (r.errors.length) cases.push({ seed: 70000 + round * 1000 + i, deckA: D[i], deckB: D[i + 1], boost: BOOST, rich: RICH });
    if (r.errors.length && process.env.PROBE_TRACE) console.error('ERR ' + String(r.errors[0]).slice(0, 300));
    if (r.errors.length) bad.push(`${70000 + round * 1000 + i}: ${String(r.errors[0]).slice(0, 200)} | last: ${probe.last.join(' ')}`);
    if (matches % 20 === 0) console.error(`${matches} matches, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}

// verdicts over the complete cards that have effects
const withFx = (IDS || pool).filter(hasFx);
const never = [], allNoop = [], errs = [];
for (const id of withFx) {
  const s = stats[id];
  if (!s) { never.push(id); continue; }
  if (s.errs.length) errs.push({ id, name: C[id].name, errs: s.errs });
  if (s.runs >= 4 && s.runs === s.didFalse + s.noop) allNoop.push({ id, name: C[id].name, runs: s.runs, didFalse: s.didFalse, noop: s.noop, acts: s.acts });
}
const out = { format: FORMAT, mode: CPU ? 'cpu' : 'fuzz', matches, poolCards: pool.length, cardsWithFx: withFx.length, ran: withFx.length - never.length, never: never.length, allNoop, errs, matchErrors: bad.slice(0, 20), cases: cases.slice(0, 5), neverIds: never };
if (arg('--out', null)) writeFileSync(arg('--out'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, neverIds: undefined, cases: undefined, allNoop: out.allNoop.length + ' cards', errs: out.errs.length + ' cards' }));
if (process.argv.includes('--fail') && (out.errs.length || bad.length)) { console.error(`probe FAILED: ${out.errs.length} cards threw, ${bad.length} matches had errors`); process.exit(1); }
