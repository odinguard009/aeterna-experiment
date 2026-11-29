// 2026-11-29 (Aegis function E3): the pure match clock (05e-clock.js). Time is passed in, so every case is exact.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ sim: true });
// run a script against one clock and return plain JSON
const run = body => JSON.parse(E.__eval(`JSON.stringify((() => { const c = clockNew({ bank: 100, bonus: 10 }); ${body} })())`));

test('E3 the running seat loses time, the other seat keeps its bank', () => {
  const r = run(`clockStart(c, 'player', 0); return [clockLeft(c, 'player', 30), clockLeft(c, 'opponent', 30)];`);
  assert.deepEqual(r, [70, 100]);
});
test('E3 ending a turn adds the bonus, bounded by the cap', () => {
  assert.equal(run(`clockStart(c, 'player', 0); clockEndTurn(c, 20); return c.bank.player;`), 90);
  assert.equal(run(`const d = clockNew({ bank: 100, bonus: 10, cap: 105 }); clockStart(d, 'player', 0); clockEndTurn(d, 0); return d.bank.player;`), 105);
});
test('E3 pause freezes the bank and resume continues from there', () => {
  const r = run(`clockStart(c, 'player', 0); clockPause(c, 10); const mid = clockLeft(c, 'player', 500); clockResume(c, 500); return [mid, clockLeft(c, 'player', 520)];`);
  assert.deepEqual(r, [90, 70]);
});
test('E3 expired names the seat at zero and the bank never goes negative', () => {
  assert.equal(run(`clockStart(c, 'opponent', 0); return clockExpired(c, 99);`), null);
  assert.equal(run(`clockStart(c, 'opponent', 0); return clockExpired(c, 100);`), 'opponent');
  assert.equal(run(`clockStart(c, 'opponent', 0); clockSettle(c, 500); return c.bank.opponent;`), 0);
});
test('E3 no bonus once the bank is empty; invalid options give an empty clock', () => {
  assert.equal(run(`clockStart(c, 'player', 0); clockEndTurn(c, 150); return c.bank.player;`), 0);
  assert.equal(run(`const d = clockNew({ bank: -5 }); return clockExpired(d, 0);`), 'player');
});
