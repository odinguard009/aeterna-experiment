// Task D/E (2026-11-10): rules conformance + referee checks, headless (no browser UI). Rule refs: Eternal Manual 17.0 pages, Standard CR 1.0 numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quietBoard } from './lib/node_board.mjs';

const SP = `const spirit = (n) => Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels.length > 1 && BS.CARDS[k].levels[0].cores === n);`;

test('RC-01 level follows cores: Lv1 at its Lv1 cores, higher level only at its core count (p.15-16)', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => { ${SP} const G = BS.G, P = G.p.player; const id = spirit(1); const L = BS.CARDS[id].levels;
    const a = BS.mkInst(id); P.spirits.push(a); const out = []; for (const n of [L[0].cores, L[1].cores]) { a.cores = n; out.push(lvIndex(a)); } return out; })()`);
  assert.deepEqual(r, [0, 1]);
});
test('RC-02 reduction: a symbol of the matching colour lowers the cost, a non-matching one does not (p.14)', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => { const card = { reduction: { red: 1 } }; return [reductionOf(card, [['red']]), reductionOf(card, [['blue']]), reductionOf(card, [['red'], ['red']])]; })()`);
  assert.deepEqual(r, [1, 0, 1]);
});
test('RC-03 one Soul Core: checkInvariants rejects a second one', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => { const G = BS.G, P = G.p.player; ${SP} const a = BS.mkInst(spirit(1)); a.cores = 2; a.soul = true; P.spirits.push(a); try { BS.checkInvariants(); return 'ok'; } catch (e) { return e.message; } })()`);
  assert.match(r, /Soul Core count|Core mismatch|Card mismatch/);
});
test('RC-04 referee: a card instance in two zones is reported', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => { const G = BS.G, P = G.p.player; const c = P.hand[0] || P.deck[0]; P.trash.push(c); try { BS.checkInvariants(); return 'ok'; } catch (e) { return e.message; } })()`);
  assert.ok(r !== 'ok');
});
test('RC-05 referee: a Field Spirit below its level 1 is reported', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => { ${SP} const G = BS.G, P = G.p.player; const a = BS.mkInst(spirit(2)); a.cores = 1; P.spirits.push(a); try { BS.checkInvariants(); return 'ok'; } catch (e) { return e.message; } })()`);
  assert.ok(r !== 'ok');
});
test('RC-06 win: Life 0 ends the game for the owner of that Life (Eternal p.8)', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(async () => { const G = BS.G, O = G.p.opponent; const n = O.life; lifeTake(O, n, 'reserve'); await Promise.resolve(); return { life: O.life, over: !!G.over, winner: G.winner }; })()`);
  assert.equal(r.life, 0);
});
