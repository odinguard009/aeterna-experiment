// C4: tools/rule_coverage.py ties obligations and tagged tests to rule chunks and counts gaps honestly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const py = (code) => JSON.parse(spawnSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools")\nfrom rule_coverage import *\n' + code], { encoding: 'utf8' }).stdout);
const ob = (id, source, status = 'enforced', test = 't') => ({ id, source, status, test });
const chunk = (id, manual, page, page_end) => ({ id, manual, page, page_end, title: id });

test('RV01 page lists and CR numbers are read from obligation sources', () => {
  assert.deepEqual(py(`print(json.dumps([sorted(pages_of('Eternal manual pp. 12, 55')), sorted(pages_of('Eternal manual p. 20-21')), sorted(pages_of('CR 7-3-2')), cr_of('CR 7-3-2')]))`), [[12, 55], [20, 21], [], '7-3-2']);
});

test('RV02 classify: tested by an obligation on the page, partial, gap, and tagged (negative cases included)', () => {
  const chunks = [chunk('ETR:a', 'ETR', 12), chunk('ETR:b', 'ETR', 30, 31), chunk('ETR:c', 'ETR', 40), chunk('STD:7-3', 'STD', 5), chunk('ETR:d', 'ETR', 60)];
  const obs = [ob('O1', 'Eternal manual p. 12'), ob('O2', 'Eternal manual p. 31', 'partial'), ob('O3', 'CR 7-3-2'), ob('O4', 'Eternal manual p. 40', 'enforced', '')];
  const r = py(`print(json.dumps([[x['id'], x['status']] for x in classify(${JSON.stringify(chunks)}, ${JSON.stringify(obs)}, {'ETR:d'})]))`);
  assert.deepEqual(r, [['ETR:a', 'tested'], ['ETR:b', 'partial'], ['ETR:c', 'partial'], ['STD:7-3', 'tested'], ['ETR:d', 'tested']]);
});

test('RV03 the report lists every chunk of kb.json and its counts match', () => {
  const kb = JSON.parse(readFileSync('docs/rules/kb.json', 'utf8'));
  const md = readFileSync('docs/reports/rule-coverage.md', 'utf8');
  for (const c of kb.chunks) assert.ok(md.includes(`| ${c.id} |`), c.id);
  const m = md.match(/(\d+) chunks: (\d+) candidate-tested, (\d+) partial only, (\d+) gap/);
  assert.equal(Number(m[1]), kb.chunks.length);
  assert.equal(Number(m[2]) + Number(m[3]) + Number(m[4]), kb.chunks.length);
  assert.equal((md.match(/\| gap \|/g) || []).length, Number(m[4]));
});
