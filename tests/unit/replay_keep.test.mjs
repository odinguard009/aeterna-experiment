// 2026-11-29 (Aegis function U13): the kept-replay library (Settings > History > KEEP).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(() => { localStorage.removeItem(KEEP_KEY); const H = BS.HISTORY(); H.length = 0;
  const mk = (n, port) => ({ t: 1000 + n, fmt: 'standard', you: 'Red', cpu: 'Mitra', won: n % 2 === 0, turns: 5 + n, port: port === false ? undefined : { v: 1, seed: n } });
  ${body} })()`);

test('U13 keep adds a match once; keeping it again says it is already there', async () => {
  const r = await run(`H.push(mk(1)); return [replayKeepAdd(0), replayKeepAdd(0), replayKeepLoad().length];`);
  assert.deepEqual(r, ['added', 'have', 1]);
});
test('U13 a match without its record cannot be kept', async () => {
  const r = await run(`H.push(mk(1, false)); return [replayKeepAdd(0), replayKeepLoad().length];`);
  assert.deepEqual(r, ['none', 0]);
});
test('U13 at most 30 are kept, the oldest are dropped', async () => {
  const r = await run(`for (let i = 0; i < 33; i++) { H.push(mk(i)); replayKeepAdd(H.length - 1); } const L = replayKeepLoad(); return [L.length, L[0].port.seed, L[29].port.seed];`);
  assert.deepEqual(r, [30, 3, 32]);
});
test('U13 remove takes one out; damaged storage reads as an empty list', async () => {
  const r = await run(`H.push(mk(1)); H.push(mk(2)); replayKeepAdd(0); replayKeepAdd(1); replayKeepRemove(0); const a = replayKeepLoad().map(x => x.port.seed);
    localStorage.setItem(KEEP_KEY, '{not json'); return [a, replayKeepLoad().length];`);
  assert.deepEqual(r, [[2], 0]);
});
test('U13 Settings shows KEEP on a match with a record and lists the kept ones', async () => {
  const t = await run(`H.push(mk(1)); replayKeepAdd(0); return histHTML();`);
  assert.match(t, /data-a="rv-keep"/); assert.match(t, /Kept replays \(1\/30\)/); assert.match(t, /data-a="rvk-watch"/);
});

test('U13 notes: set, trimmed to 200 characters, cleared by an empty text, shown in the list; a bad index changes nothing', async () => {
  const r = await run(`H.push(mk(1)); replayKeepAdd(0);
    const a = replayKeepSetNote(0, '  good   opening  '), n1 = replayKeepLoad()[0].note;
    replayKeepSetNote(0, 'x'.repeat(500)); const n2 = replayKeepLoad()[0].note.length; const html = histHTML();
    replayKeepSetNote(0, ''); const n3 = replayKeepLoad()[0].note; const bad = replayKeepSetNote(5, 'no');
    return { a, n1, n2, shown: /rv-note/.test(html), n3, bad };`);
  assert.deepEqual(r, { a: true, n1: 'good opening', n2: 200, shown: true, n3: undefined, bad: false });
});
