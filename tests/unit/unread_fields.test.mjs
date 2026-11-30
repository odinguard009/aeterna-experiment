// Data fields that no engine code runs (tools/unread_fields.mjs): the list may only shrink.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findings, BASELINE } from '../../tools/unread_fields.mjs';
import { stripChk } from '../../tools/fx_schema.mjs';

const flat = () => Object.entries(findings()).flatMap(([a, l]) => l.map((f) => `${a}.${f}`)).sort();

test('UF01 no card uses a field that only a validator mentions, beyond the reviewed baseline', () => {
  const old = new Set(JSON.parse(readFileSync(BASELINE, 'utf8')).fields);
  assert.deepEqual(flat().filter((x) => !old.has(x)), [], 'a new unread field: either the engine must read it or the card is wrong');
});

test('UF02 the baseline has no stale entry (it only shrinks)', () => {
  const now = new Set(flat());
  assert.deepEqual(JSON.parse(readFileSync(BASELINE, 'utf8')).fields.filter((x) => !now.has(x)), [], 'run node tools/unread_fields.mjs --write');
});

test('UF03 stripChk removes the validator and keeps the code that runs (negative case: a field only in chk is dropped)', () => {
  const t = "X: { chk: a => a.only === 1 && Object.keys(a).every(k => ['do'].includes(k)), run: async (c, a) => { use(a.real); } }";
  const r = stripChk(t);
  assert.ok(!r.includes('a.only'));
  assert.ok(r.includes('a.real'));
});
