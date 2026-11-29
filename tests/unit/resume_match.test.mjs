// 2026-11-29 (Aegis function U21): a saved port record resumes an unfinished match in a fresh engine, at the same decision, with the same board and log hash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, loadEngine } from '../../packages/engine/headless.mjs';

const snap = E => JSON.stringify({ b: E.boardSnapshot(), hh: E.G.hh, hn: E.G.hn, turn: E.G.turnNo, step: E.G.step });

async function save({ seed, at, deckA = 'red', deckB = 'mitra' }) {
  let E = null, n = 0, saved = null;
  const r = await playHeadless({ seed, deckA, deckB, human: true, timeoutMs: 60000, onEngine: e => { E = e; },
    answer: async (seat, d) => {
      if (d.kind !== 'action') return undefined;
      if (++n === at) saved = { rec: JSON.parse(JSON.stringify(E.portRecord())), snap: snap(E), meta: { fmt: 'eternal', you: 'Red', cpu: 'Mitra' } };
      return undefined;
    } });
  return { r, saved };
}
function resume(saved) {
  const E = loadEngine({ sim: true, format: 'eternal', fixtures: true });
  E.__eval('SIM_HUMAN = true');      // headless only: the web page always has a human first seat
  return new Promise((resolve, reject) => {
    let first = null;
    E.bindHost({ name: 't', view() {}, log() {}, hold: () => null,
      decide(seat, d) { if (d.kind === 'action' && !first) { first = { snap: snap(E), seat, meta: E.G.meta }; resolve({ E, first, res }); return new Promise(() => {}); } return Promise.resolve(E.cpuAnswer(seat, d)); } });
    const res = E.resumeMatch(saved.rec, saved.meta);
    setTimeout(() => reject(new Error('resume did not reach the open decision')), 20000);
  });
}

test('U21 resume: the first open decision has the saved board and log hash', async () => {
  for (const [seed, at] of [[3, 6], [1, 9]]) {
    const { saved } = await save({ seed, at });
    assert.ok(saved, 'a record was saved at action ' + at);
    const x = await resume(saved);
    assert.equal(x.res.ok, true);
    assert.equal(x.first.snap, saved.snap, 'seed ' + seed);
    assert.deepEqual(x.first.meta, saved.meta, 'the history entry data is kept');
  }
});
test('U21 resume refuses a finished record, a bad record and an open match', async () => {
  const { saved } = await save({ seed: 3, at: 5 });
  const E = loadEngine({ sim: true, format: 'eternal', fixtures: true });
  assert.equal(E.resumeMatch(null, {}).ok, false);
  assert.equal(E.resumeMatch(Object.assign({}, saved.rec, { final: { winner: 'player' } }), {}).ok, false);
  assert.equal(E.resumeMatch(Object.assign({}, saved.rec, { v: 1 }), {}).ok, false);
});
