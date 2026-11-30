// B2: records carry the engine code fingerprint; a divergence under another fingerprint is named as such.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, replayPort, firstAnswer } from '../../packages/engine/headless.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/node_board.mjs';

const rec = async () => (await playHeadless({ seed: 7, deckA: 'red', deckB: 'mitra', timeoutMs: 60000 })).port;

test('FP01 a record carries a 12 hex fingerprint and replays clean under the same engine', async () => {
  const p = await rec();
  assert.match(p.fp, /^[0-9a-f]{12}$/);
  const r = await replayPort(p);
  assert.equal(r.ok, true, r.reason);
  assert.equal(r.fp, p.fp);
  assert.equal(r.recFp, p.fp);
});

test('FP02 a diverging record from another engine says so; the same engine does not (negative case); a clean replay is never penalized', async () => {
  const p = (await playHeadless({ seed: 7, deckA: 'red', deckB: 'mitra', human: true, answer: firstAnswer, timeoutMs: 60000 })).port;
  const broken = JSON.parse(JSON.stringify(p));
  broken.answers[broken.answers.findIndex((a) => a.s === 'player')].k = 'bogus';      // the record no longer matches what the engine asks
  const same = await replayPort(broken);
  assert.equal(same.ok, false);
  assert.match(same.reason, /^diverged at answer/);
  assert.doesNotMatch(same.reason, /engine code changed/);
  const older = await replayPort({ ...broken, fp: '000000000000' });
  assert.equal(older.ok, false);
  assert.match(older.reason, /^the engine code changed since this record \(000000000000 -> [0-9a-f]{12}\): diverged at answer/);
  const clean = await replayPort({ ...p, fp: '000000000000' });
  assert.equal(clean.ok, true, clean.reason);
});

test('FP03 the fingerprint ignores the UI parts and the card pack: it is the hash of the protocol and engine parts only', async () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.equal((html.match(/const ENGINE_FP = '([0-9a-f]{12})'/) || [])[1], (await rec()).fp);
});
