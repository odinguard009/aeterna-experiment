// 2026-11-29 (Aegis function E1): exact draw odds. Hand-computed anchors and a Monte-Carlo cross-check of the same rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ sim: true });
const odds = o => JSON.parse(E.__eval(`JSON.stringify(deckOdds(${JSON.stringify(o)}))`));
const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);

test('E1 one key card: 4 of 40 copies; hand and turn anchors match the closed form', () => {
  const r = odds({ deckSize: 40, copies: [4] });
  // P(miss in m cards) = C(36,m)/C(40,m); hand (m = 4): 36*35*34*33/(40*39*38*37)
  close(r.rows[0][0], 1 - (36 * 35 * 34 * 33) / (40 * 39 * 38 * 37), 1e-12, 'opening hand');
  close(r.rows[0][1], 1 - (36 * 35 * 34 * 33 * 32) / (40 * 39 * 38 * 37 * 36), 1e-12, 'turn 1 (5 cards)');
  for (let i = 1; i < r.rows[0].length; i++) assert.ok(r.rows[0][i] > r.rows[0][i - 1], 'more cards seen, higher chance');
  assert.equal(r.rows[0].length, 7, 'hand + 6 turns');
});

test('E1 one copy: the chance is exactly cards seen / deck size', () => {
  const r = odds({ deckSize: 40, copies: [1] });
  for (let t = 0; t <= 6; t++) close(r.rows[0][t], (4 + t) / 40, 1e-12, 'turn ' + t);
});

test('E1 redraw raises every value and equals 1 - miss(4) * miss(4+n)', () => {
  const a = odds({ deckSize: 40, copies: [3] }), b = odds({ deckSize: 40, copies: [3], redraw: true });
  const miss = m => { let p = 1; for (let i = 0; i < m; i++) p *= (37 - i) / (40 - i); return p; };
  for (let t = 0; t <= 6; t++) { assert.ok(b.rows[0][t] > a.rows[0][t]); close(b.rows[0][t], 1 - miss(4) * miss(4 + t), 1e-12, 'redraw turn ' + t); }
});

test('E1 all key cards: never above the weakest single card, equals it for one card; Monte-Carlo agrees with and without a redraw', () => {
  const one = odds({ deckSize: 40, copies: [4] });
  const r1 = odds({ deckSize: 40, copies: [4], redraw: true }), r1n = odds({ deckSize: 40, copies: [4] });
  for (let t = 0; t <= 6; t++) { close(one.all[t], one.rows[0][t], 1e-12, 'single = all'); close(r1.all[t], r1.rows[0][t], 1e-12, 'single = all (redraw)'); }
  void r1n;
  const cs = [4, 3, 2], r = odds({ deckSize: 40, copies: cs }), rr = odds({ deckSize: 40, copies: cs, redraw: true });
  for (let t = 0; t <= 6; t++) { assert.ok(r.all[t] <= Math.min(...r.rows.map(x => x[t])) + 1e-12); assert.ok(rr.all[t] >= r.all[t] - 1e-12); }
  let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const deck = []; cs.forEach((c, k) => { for (let i = 0; i < c; i++) deck.push(k + 1); }); while (deck.length < 40) deck.push(0);
  const shuffled = () => { const d = deck.slice(); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
  const N = 60000, T = 3, hit = [0, 0];
  for (let k = 0; k < N; k++) for (const redraw of [false, true]) {
    let d = shuffled();
    if (redraw && !d.slice(0, 4).some(x => x > 0)) d = shuffled();
    const seen = new Set(d.slice(0, 4 + T).filter(x => x > 0));
    if (seen.size === 3) hit[redraw ? 1 : 0]++;
  }
  close(hit[0] / N, r.all[T], 0.012, 'MC all, no redraw'); close(hit[1] / N, rr.all[T], 0.012, 'MC all, redraw');
});

test('E1 invalid input returns an empty result instead of throwing', () => {
  assert.deepEqual(odds({ deckSize: 3, copies: [1] }).rows, []);
  assert.deepEqual(odds({ deckSize: 40, copies: [] }).rows, []);
  assert.deepEqual(odds({ deckSize: 40, copies: [41] }).rows, []);
});
