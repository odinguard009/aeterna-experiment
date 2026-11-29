// 2026-11-29 (Aegis function U12): per-deck results and CSV export of the match history.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });

const H = [
  { t: Date.UTC(2026, 10, 1), fmt: 'standard', you: 'Red Rush', cpu: 'Mitra', won: true, turns: 6 },
  { t: Date.UTC(2026, 10, 2), fmt: 'standard', you: 'Red Rush', cpu: 'Indra', won: false, turns: 9 },
  { t: Date.UTC(2026, 10, 3), fmt: 'eternal', you: 'Blue "Sea", deck', cpu: '=SUM(A1)', won: true, turns: 4 },
  { t: Date.UTC(2026, 10, 4), fmt: 'standard', you: 'Red Rush', cpu: 'Mitra', won: true, turns: 7 }];
const run = body => g.page.evaluate(`(() => { const H = ${JSON.stringify(H)}; ${body} })()`);

test('U12 per-deck stats: counts, win rate, average turns, most played first', async () => {
  const r = await run(`return histDeckStats(H);`);
  assert.deepEqual(r, [{ deck: 'Red Rush', n: 3, won: 2, rate: 67, turns: 7.3 }, { deck: 'Blue "Sea", deck', n: 1, won: 1, rate: 100, turns: 4 }]);
});
test('U12 empty history gives no rows and a header-only CSV', async () => {
  assert.deepEqual(await run(`return histDeckStats([]);`), []);
  assert.equal(await run(`return histCSV([]);`), 'date,format,your deck,opponent deck,result,turns\n');
});
test('U12 CSV: one line per match, quotes doubled, formula guard on a leading =', async () => {
  const lines = (await run(`return histCSV(H);`)).trim().split('\n');
  assert.equal(lines.length, 5);
  assert.equal(lines[1], '2026-11-01T00:00:00.000Z,standard,Red Rush,Mitra,win,6');
  assert.equal(lines[3], `2026-11-03T00:00:00.000Z,eternal,"Blue ""Sea"", deck",'=SUM(A1),win,4`);
});
test('U12 the settings history shows the per-deck table and the export button', async () => {
  await g.page.evaluate(`(() => { BS.HISTORY().length = 0; BS.HISTORY().push(...${JSON.stringify(H)}); document.getElementById('set-hist').innerHTML = histHTML(); })()`);
  const t = await g.page.evaluate(() => document.getElementById('set-hist').innerHTML);
  assert.match(t, /hist-decks/); assert.match(t, /data-a="hist-export"/);
});
