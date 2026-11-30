// B4: the tags in test headers point at real rule ids and keywords.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tagsOf, scan, problems, knownIds, report } from '../../tools/test_tags.mjs';

test('TT01 every @rule and @kw tag in tests/unit names a real rule chunk, obligation or keyword', () => {
  const files = scan();
  assert.ok(Object.keys(files).length >= 5);
  assert.deepEqual(problems(files), []);
});

test('TT02 tagsOf reads header lines only, and problems() flags an unknown id (negative case)', () => {
  assert.deepEqual(tagsOf('// @rule A:b, C\n// @kw X\nconst y = 1; // @kw NOT_A_HEADER'), { rule: ['A:b', 'C'], kw: ['X'] });
  assert.equal(problems({ 'x.test.mjs': { rule: ['NOPE'], kw: ['NOPE'] } }).length, 2);
});

test('TT03 docs/reports/test-coverage.md is the current report (regenerate: node tools/test_tags.mjs --write)', () => {
  const total = 1; // the count line is checked by the tool; here only the tagged part must match
  const want = report(scan(), knownIds(), total).split('\n').slice(4).join('\n');
  const have = readFileSync(new URL('../../docs/reports/test-coverage.md', import.meta.url), 'utf8').split('\n').slice(4).join('\n');
  assert.equal(have, want);
});
