// Lane K release-date order S-0528 (owner order 2026-11-12): tools/release_order.py and the --scope filter of tools/k_sweep.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const py = (code) => { const r = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, 'tools'); import release_order as R\n${code}`], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
const hasPy = !spawnSync('python3', ['--version']).error;
const skip = !hasPy && 'python3 missing';

const FIX = `
cards = [{'id': i, 'type': 'Spirit', 'text': 'x', 'effects': [{}] if done else None, 'fxComplete': done} for i, done in
         [('AA01-001', False), ('AA02-001', False), ('AA02-002', True), ('AA03-001', False), ('SD09-001', False), ('ZZ01-001', False), ('AA00-001', False)]]
dates = {'cutoff': '2022-05-28', 'products': {'AA01': {'date': '2022-05-27'}, 'AA02': {'date': '2022-05-28'}, 'AA03': {'date': '2022-06-25'},
         'SD09': {'date': '2022-06-25'}, 'AA00': {'date': None, 'before': '2019-01-01'}, 'ZZ01': {'date': None, 'notBefore': '2023-01-01'}}}
d = R.build(cards, dates, {'AA03-001': 'failed twice'})
`;

test('RO01 boundary: a product released on 2022-05-28 is in the scope, one released a day earlier is out', { skip }, () => {
  const r = py(`print(json.dumps([R.status({'date': '2022-05-28'}, '2022-05-28'), R.status({'date': '2022-05-27'}, '2022-05-28'), R.status({'date': '2026-11-21'}, '2022-05-28')]))`);
  assert.deepEqual(r, ['in', 'out', 'in']);
});

test('RO02 a row without a date is never guessed: "before" the cutoff is out, anything else waits as undated', { skip }, () => {
  const r = py(`print(json.dumps([R.status({'date': None, 'before': '2019-01-01'}, '2022-05-28'), R.status({'date': None, 'notBefore': '2023-01-01'}, '2022-05-28'), R.status(None, '2022-05-28'), R.status({'date': None, 'before': '2023-01-01'}, '2022-05-28')]))`);
  assert.deepEqual(r, ['out', 'undated', 'undated', 'undated']);
});

test('RO03 waves by date, then BS, SD, others; complete / open / blocked counted per wave; active = first wave with an open card', { skip }, () => {
  const r = py(FIX + `print(json.dumps({'waves': [(w['code'], w['complete'], w['open'], w['blocked']) for w in d['waves']], 'active': d['activeWave'], 'scope': d['scope'], 'undated': [u['code'] for u in d['undated']], 'ids': sorted(R.scope_ids(d))}))`);
  assert.deepEqual(r.waves, [['AA02', 1, ['AA02-001'], []], ['SD09', 0, ['SD09-001'], []], ['AA03', 0, [], ['AA03-001']]]);
  assert.equal(r.active, 'AA02'); assert.deepEqual(r.ids, ['AA02-001']);
  assert.deepEqual(r.undated, ['ZZ01']);
  assert.equal(r.scope.total, 4); assert.equal(r.scope.complete, 1); assert.equal(r.scope.blocked, 1); assert.equal(r.scope.outOfScope, 2); assert.equal(r.scope.undatedCards, 1);
});

test('RO04 a wave with only blocked cards left counts as done: the active wave moves on', { skip }, () => {
  const r = py(FIX.replace("{'AA03-001': 'failed twice'}", "{'AA02-001': 'x', 'SD09-001': 'y'}") + `print(json.dumps(d['activeWave']))`);
  assert.equal(r, 'AA03');
});

test('RO05 card ids map to the product their number names', { skip }, () => {
  const r = py(`print(json.dumps([R.product_code(i) for i in ['BS60-001', '26RBS01-X01', 'PB39-007', 'EX001', 'X003A', 'P084', 'P22-01', 'BS60-RV001']]))`);
  assert.deepEqual(r, ['BS60', '26RBS01', 'PB39', 'EX', 'X', 'P', 'P22', 'BS60']);
});

test('RO06 the committed release-order files match the data (--check)', { skip }, () => {
  const r = spawnSync('python3', ['tools/release_order.py', '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
});

test('RO07 k_sweep default is s0528all (every post-BS60 wave); --scope s0528 lists only the active wave; --scope all is the old behaviour; a bad value exits', { skip }, () => {
  const d0 = spawnSync('python3', ['tools/k_sweep.py', 'list', '--n', '0'], { encoding: 'utf8' });
  assert.equal(d0.status, 0, d0.stderr); assert.match(d0.stderr, /scope s0528all: every wave/);
  const a = spawnSync('python3', ['tools/k_sweep.py', 'list', '--scope', 's0528', '--n', '400', '--chars', '9999', '--clauses', '99'], { encoding: 'utf8' });
  assert.equal(a.status, 0, a.stderr); assert.match(a.stderr, /scope s0528: \S+ wave/);
  const active = py(`print(json.dumps(R.build()['activeWave']))`);
  const ids = [...a.stdout.matchAll(/^## (\S+)/gm)].map(m => m[1]);
  assert.ok(ids.every(i => i.startsWith(active + '-')), ids.filter(i => !i.startsWith(active + '-')).join(' '));
  const b = spawnSync('python3', ['tools/k_sweep.py', 'list', '--scope', 'all', '--n', '0'], { encoding: 'utf8' });
  assert.equal(b.status, 0); assert.doesNotMatch(b.stderr, /scope s0528/);
  assert.notEqual(spawnSync('python3', ['tools/k_sweep.py', 'list', '--scope', 'x'], { encoding: 'utf8' }).status, 0);
});
