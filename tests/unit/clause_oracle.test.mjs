// A4: tests derived from the PRINTED clause, not from the effect data. For every complete card whose single unconditional effect is a plain
// "Draw N cards" "Discard N cards from the opposing decktop", "counter +N" or "Put N cores from the Void to this Spirit" (tools/effect_raw.py ties the effect to its clause), the amount N is read
// from the printed words and the engine must move exactly that many cards when the effect fires.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sharedBoard, closeBrowser, ROOT } from './lib/node_board.mjs';
import { oracleCases } from './lib/clause_oracle.mjs';

after(async () => { await closeBrowser(); });
test('CO01 the clause oracle covers a fair number of complete cards', () => {
  const cases = oracleCases(JSON.parse(readFileSync(join(ROOT, 'build/all-cards.json'), 'utf8')));
  assert.ok(cases.length >= 25, 'cases: ' + cases.length);
  assert.deepEqual(cases.filter((x) => x.mismatch !== null), [], 'the printed amount differs from the effect amount');
});

test('CO02 firing the effect moves exactly the printed number of cards', async () => {
  const cases = oracleCases(JSON.parse(readFileSync(join(ROOT, 'build/all-cards.json'), 'utf8')));
  const { page } = await sharedBoard();
  const res = await page.evaluate(`(async (cases) => {
    const out = [];
    for (const k of cases) {
      BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
      const filler = Object.values(BS.CARDS).filter(c => /^BS0/.test(c.id) && c.type === 'Spirit').slice(0, 30).map(c => c.id);
      P.deck = filler.map(id => BS.mkInst(id)); O.deck = filler.map(id => BS.mkInst(id)); P.hand = []; O.trash = [];
      const src = BS.mkInst(k.id), lvs = BS.CARDS[k.id].levels; const lv = (k.lv && k.lv[0]) || 1; src.cores = Math.max(1, (lvs[lv - 1] || lvs[0]).cores);
      P.spirits = [src]; P.count = 0; P.void = 6; const h0 = P.hand.length, d0 = O.deck.length, c0 = src.cores;
      try { await BS.fireFx(P, k.trigger, src, k.trigger === 'ATTACKS' ? { attacker: src } : {}); } catch (e) { out.push({ id: k.id, err: String(e).slice(0, 80) }); continue; }
      out.push({ id: k.id, kind: k.kind, n: k.n, drew: P.hand.length - h0, crushed: d0 - O.deck.length, counter: P.count, cores: src.cores - c0 });
    }
    return out; })(${JSON.stringify(cases)})`);
  const got = (r) => ({ draw: r.drew, crush: r.crushed, counter: r.counter, cores: r.cores })[r.kind];
  const bad = res.filter((r) => r.err || got(r) !== r.n);
  assert.deepEqual(bad, [], 'effects that move a different number of cards than their clause says');
  assert.equal(res.length, cases.length);
});

test('CO03 the oracle reads words and digits and refuses a conditional clause (negative cases)', () => {
  const card = (raw, extra = {}) => ({ id: 'X', type: 'Spirit', fxComplete: true, text: raw, effects: [{ trigger: 'SUMMONED', raw, actions: [{ do: 'DRAW', n: 2 }], ...extra }] });
  assert.deepEqual(oracleCases([card('[LV1] (When Summoned) Draw two cards.')]).map((x) => x.n), [2]);
  assert.deepEqual(oracleCases([card('[LV1] (When Summoned) Draw 3 cards.')]).map((x) => [x.n, x.mismatch]), [[3, 2]]);
  assert.deepEqual(oracleCases([card('[LV1] (When Summoned) Draw two cards.', { if: { handLe: 2 } })]), []);
});
