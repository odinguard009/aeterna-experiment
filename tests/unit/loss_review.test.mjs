// v0.262 loss review: only facts from the turn notes (biggest Life loss, turns without an attack, turns ending with spare cores).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/14s-review.js', import.meta.url), 'utf8');
const c = vm.createContext({}); vm.runInContext(src, c);
const facts = L => JSON.parse(vm.runInContext(`JSON.stringify(reviewFacts(${JSON.stringify(L)}))`, c));

test('biggest hit, idle turns and spare cores are read from the notes', () => {
  const L = [
    { t: 1, mine: true, me: 5, foe: 5, atk: 0, ready: 1, cores: 0 },
    { t: 2, mine: false, me: 5, foe: 5 },
    { t: 3, mine: true, me: 5, foe: 4, atk: 0, ready: 2, cores: 4 },
    { t: 4, mine: false, me: 2, foe: 4 },
    { t: 5, mine: true, me: 2, foe: 3, atk: 1, ready: 0, cores: 1 },
    { t: 6, mine: false, me: 0, foe: 3 }];
  assert.deepEqual(facts(L), { from: 1, worst: { t: 4, lost: 3 }, idle: [3], spare: [3] });
});

test('notes that start late count no Life lost before them, and no loss means no worst turn', () => {
  assert.deepEqual(facts([{ t: 7, mine: true, me: 3, foe: 3, atk: 1, ready: 0, cores: 0 }]), { from: 7, worst: null, idle: [], spare: [] });
});
