// 2026-11-29 (Aegis function E2): take back the last board action of the human seat. The match is replayed from its port
// record up to the action before the last one and the live host takes over: the board, the log hash and the open decision
// are exactly those the player had before the dropped action.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

function run({ seed, takeAt, deckA = 'red', deckB = 'mitra' }) {
  let E = null, n = 0, saved = null, tb = null, after = null;
  const snap = () => JSON.stringify({ b: E.boardSnapshot(), hh: E.G.hh, hn: E.G.hn, turn: E.G.turnNo, step: E.G.step });
  const p = playHeadless({ seed, deckA, deckB, human: true, timeoutMs: 60000, onEngine: e => { E = e; },
    answer: async (seat, d) => {
      if (d.kind !== 'action') return undefined;
      n++;
      if (tb && !after) { after = snap(); return undefined; }          // the first human action decision after the take-back
      if (n === takeAt - 1) saved = snap();                                      // the state of the decision whose action will be dropped
      if (n === takeAt && !tb) { tb = E.takeBack(); return new Promise(() => {}); }
      return undefined;
    } });
  return p.then(r => ({ r, saved, tb, after, n }));
}

test('E2 take back: the re-asked decision has the same board and log hash as the one before the dropped action', async () => {
  const x = await run({ seed: 3, takeAt: 8 });
  assert.deepEqual(x.r.errors, []);
  assert.ok(x.tb && x.tb.ok, 'take back accepted: ' + JSON.stringify(x.tb));
  assert.ok(x.tb.dropped >= 1);
  assert.ok(x.saved && x.after, 'both states were captured');
  assert.equal(x.after, x.saved, 'identical state at the re-asked decision');
  assert.equal(x.r.over, true, 'the match plays on to its end after the take back');
});

test('E2 take back works on several seeds and decks', async () => {
  for (const [seed, a, b] of [[1, 'red', 'mitra'], [5, 'mitra', 'red'], [9, 'red', 'red']]) {
    const x = await run({ seed, takeAt: 7, deckA: a, deckB: b });
    assert.deepEqual(x.r.errors, [], 'seed ' + seed);
    assert.ok(x.tb && x.tb.ok, 'seed ' + seed + ' ' + JSON.stringify(x.tb));
    assert.equal(x.after, x.saved, 'seed ' + seed + ' state restored');
    assert.equal(x.r.over, true, 'seed ' + seed + ' ended');
  }
});

test('E2 take back refuses when there is nothing to take back or no human decision is open', async () => {
  let E = null, first = null, none = null;
  await playHeadless({ seed: 2, human: true, timeoutMs: 20000, onEngine: e => { E = e; },
    answer: async (seat, d) => {
      if (d.kind === 'action' && !first) first = E.takeBack();          // the very first action decision: no earlier action
      return d.kind === 'action' ? { type: 'end' } : undefined;
    } });
  assert.equal(first.ok, false); assert.match(first.reason, /nothing to take back/);
  none = E.takeBack();                                                  // the match is over: no open decision
  assert.equal(none.ok, false); assert.match(none.reason, /no open decision/);
});

test('E2 browser: the board shows an UNDO button wired to takeBack; with no open decision it explains instead of changing the match', async () => {
  const { quietBoard, closeBrowser } = await import('./lib/game.mjs');
  const { page, errors } = await quietBoard();
  try {
    const r = await page.evaluate(() => { BS.testSetup(); renderBoard(); const b = document.querySelector('[data-a="takeback"]'); return { has: !!b, label: b && b.getAttribute('aria-label'), turn: G.turnNo }; });
    assert.equal(r.has, true, 'the toolbar has the take back button');
    assert.match(r.label, /Take back/);
    await page.evaluate(() => { uiTakeBack(); return 1; });
    await page.waitForFunction(() => /take a move back while it is your turn/i.test(document.body.innerText), null, { timeout: 5000 });
    const off = await page.evaluate(() => { SETTINGS.takeBack = false; renderBoard(); const b = !!document.querySelector('[data-a="takeback"]'); delete SETTINGS.takeBack; return b; });
    assert.equal(off, false, 'the setting hides the button');
    assert.deepEqual(errors, []);
  } finally { await closeBrowser(); }
});
