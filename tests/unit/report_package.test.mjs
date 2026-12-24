// v0.226.0 task A: the Report button's package (engine reportPackage) replays with tools/replay_report.mjs to the same board.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, firstAnswer } from '../../packages/engine/headless.mjs';
import { replayReport } from '../../tools/replay_report.mjs';

test('RP-01 a package made while a decision is open replays to the same board', async () => {
  let E = null, pkg = null, n = 0;
  await playHeadless({ seed: 11, deckA: 'red', deckB: 'mitra', human: true, timeoutMs: 12000, onEngine: e => { E = e; },
    answer: async (seat, d) => {
      if (++n === 12) { pkg = JSON.parse(JSON.stringify(E.reportPackage('wrong BP?', { w: 390, h: 844 }))); return new Promise(() => {}); }
      return firstAnswer(seat, d);
    } });
  assert.ok(pkg, 'package made'); assert.equal(pkg.kind, 'aeterna-report'); assert.equal(pkg.note, 'wrong BP?'); assert.deepEqual(pkg.device, { w: 390, h: 844 });
  assert.ok(pkg.log.length > 0 && pkg.log.length <= 30); assert.ok(pkg.port.cut, 'cut at the open decision'); assert.ok(pkg.build && pkg.format && pkg.payMode);
  const r = await replayReport(pkg);
  assert.ok(r.ok, r.reason); assert.ok(r.same, 'same final board'); assert.ok(r.sameCut, 'same log count and hash');
});

test('RP-02 a package of a finished match replays to the same result; a foreign file is refused', async () => {
  let E = null;
  const m = await playHeadless({ seed: 5, deckA: 'purple', deckB: 'red', human: true, timeoutMs: 30000, onEngine: e => { E = e; } });
  assert.ok(m.over);
  const pkg = JSON.parse(JSON.stringify(E.reportPackage('', {})));
  assert.equal(pkg.over, true);
  const r = await replayReport(pkg); assert.ok(r.ok && r.same, JSON.stringify(r));
  assert.equal((await replayReport({ v: 1 })).ok, false);
});
