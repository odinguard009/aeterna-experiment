// B1: delta debugging of a failing answer list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minimizeSequence } from '../../tools/lib/minimize.mjs';
import { minimizeCase } from '../../tools/fuzz_min.mjs';

test('FM01 minimizeSequence keeps exactly the items the failure needs', async () => {
  const items = Array.from({ length: 40 }, (_, i) => i);
  const min = await minimizeSequence(items, async (c) => c.includes(7) && c.includes(31));
  assert.deepEqual(min, [7, 31]);
});

test('FM02 minimizeSequence returns the list unchanged when no smaller list fails, and respects the attempt limit (negative cases)', async () => {
  assert.deepEqual(await minimizeSequence([1, 2, 3], async (c) => c.length === 3), [1, 2, 3]);
  let n = 0;
  await minimizeSequence(Array.from({ length: 200 }, (_, i) => i), async () => { n++; return false; }, 10);
  assert.equal(n, 10);
});

test('FM03 minimizeCase shrinks a port record through the replay and refuses a record that does not fail', async () => {
  const rec = { port: { v: 2, answers: ['a', 'X', 'b', 'c', 'Y', 'd'] } };
  const replay = async (r) => ({ errors: r.port.answers.includes('X') && r.port.answers.includes('Y') ? ['boom'] : [], over: true });
  const still = async (r) => r.errors.length > 0;
  const r = await minimizeCase(rec, still, { replay });
  assert.deepEqual([r.ok, r.before, r.after, r.answers], [true, 6, 2, ['X', 'Y']]);
  const none = await minimizeCase({ port: { v: 2, answers: ['a'] } }, still, { replay });
  assert.equal(none.ok, false);
});
