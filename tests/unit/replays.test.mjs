// B3: every file in tests/replays/ is a frozen port record with the result it must keep giving (tools/replay_scaffold.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { replayPort } from '../../packages/engine/headless.mjs';
import { REPLAY_DIR, scaffold, checkExpect, expectOf } from '../../tools/replay_scaffold.mjs';

const files = readdirSync(REPLAY_DIR).filter((f) => f.endsWith('.json'));

test('RS01 there is at least one frozen replay', () => assert.ok(files.length >= 1));

for (const f of files) {
  test(`RS02 replay ${f} keeps its recorded result`, async () => {
    const j = JSON.parse(readFileSync(REPLAY_DIR + f, 'utf8'));
    assert.equal(f, j.name + '.json');
    const r = await replayPort({ port: j.port });
    assert.equal(checkExpect(r, j.expect), '', j.note);
  });
}

test('RS03 checkExpect fails a changed result and an error that went away (negative cases)', () => {
  const ok = { ok: true, same: true, over: true, final: { w: 0 } };
  const expect = expectOf(ok, null);
  assert.equal(checkExpect(ok, expect), '');
  assert.match(checkExpect({ ...ok, same: false }, expect), /differs/);
  assert.match(checkExpect({ ...ok, final: { w: 1 } }, expect), /final/);
  assert.match(checkExpect({ ok: false, reason: 'x' }, expect), /replay failed/);
  assert.match(checkExpect({ ok: true }, { error: 'boom' }), /expected an error/);
  assert.equal(checkExpect({ ok: false, reason: 'error: boom' }, { error: 'boom' }), '');
});

test('RS04 scaffold refuses a bad name, a non-record and a record that does not replay', async () => {
  assert.equal((await scaffold({ port: { v: 2 } }, { name: 'Bad Name' })).ok, false);
  assert.equal((await scaffold({ v: 1 }, { name: 'ok' })).ok, false);
  const fail = async () => ({ ok: false, reason: 'diverged' });
  const r = await scaffold({ port: { v: 2, answers: [] } }, { name: 'ok', replay: fail });
  assert.equal(r.ok, false);
  assert.match(r.why, /diverged/);
});
