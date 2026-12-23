// v0.261: a group that was opened but booked no cue must not keep an early start, which let its later cue play over the group before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/13g-anim.js', import.meta.url), 'utf8');
const queue = src.slice(src.indexOf('let AE_END = 0'), src.indexOf('/** tests: drop the queue'));
test('a later cue of an early-opened group starts after the group booked in between', () => {
  const c = { performance: { now: () => 1000 }, queueMicrotask, Math, Map, Promise, CUE_TRACE: null };
  vm.createContext(c); vm.runInContext(queue, c);
  assert.deepEqual(JSON.parse(vm.runInContext(`aeGroup('a'); aeGroup('b'); const b = aeSlot(500); aeGroup('a'); const a = aeSlot(300); const again = aeSlot(100); JSON.stringify([b, a, again])`, c)), [0, 500, 500]);
});
