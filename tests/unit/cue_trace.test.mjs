// 2026-11-29 (Aegis function E8): the debug cue trace records booked animation slots in queue order and is off by default.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });

test('E8 off by default: no log; on: each booked slot is recorded and slots of different groups do not overlap', async () => {
  const r = await g.page.evaluate(() => {
    const off = BS.cueTraceLog();
    BS.aeQueueReset(); BS.cueTraceOn(true);
    aeGroup('a'); aeSlot(300); aeGroup('b'); aeSlot(200);
    const log = JSON.parse(JSON.stringify(BS.cueTraceLog())); BS.cueTraceOn(false);
    return { off, log, after: BS.cueTraceLog() };
  });
  assert.equal(r.off, null); assert.equal(r.after, null);
  assert.equal(r.log.length, 2); assert.deepEqual(r.log.map(x => x.g), ['a', 'b']);
  assert.ok(r.log[1].start >= r.log[0].start + r.log[0].dur - 1, 'the second group starts after the first ends');
});
