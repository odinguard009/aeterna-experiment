// C1: the verdict logic of tools/rules_source_check.py (offline; the real download runs in the weekly workflow).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const py = (code) => spawnSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools")\nfrom rules_source_check import verdict\n' + code], { encoding: 'utf8' });
const run = (m, sha, st) => JSON.parse(py(`print(json.dumps(verdict(*json.loads(${JSON.stringify(JSON.stringify([m, sha, st]))}))))`).stdout)[0];

test('RC01 same hash is unchanged, another hash is changed (negative case)', () => {
  assert.equal(run({ pdf_sha256: 'abc' }, 'abc', 200), 'unchanged');
  assert.equal(run({ pdf_sha256: 'abc' }, 'abd', 200), 'changed');
});

test('RC02 no download is unreachable, a web manual without a hash is no-baseline', () => {
  assert.equal(run({ pdf_sha256: 'abc' }, null, null), 'unreachable');
  assert.equal(run({}, 'x', 200), 'no-baseline');
});

test('RC03 the workflow exists and runs the tool weekly', async () => {
  const { readFileSync } = await import('node:fs');
  const y = readFileSync('.github/workflows/rules-source-check.yml', 'utf8');
  assert.match(y, /cron:/);
  assert.match(y, /tools\/rules_source_check\.py/);
});
