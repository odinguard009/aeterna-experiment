// D1: tools/cardstore.py is the one reader/writer of data/cards, and it reproduces every file byte for byte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/node_board.mjs';

const py = (code) => JSON.parse(execFileSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools")\nimport cardstore as S\n' + code], { cwd: ROOT, encoding: 'utf8' }));

test('CS01 every file in data/cards is exactly what cardstore writes (no format drift)', () => {
  const files = readdirSync(join(ROOT, 'data/cards')).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 20);
  const bad = py(`out = []
import os
for f in sorted(os.listdir(S.CARD_DIR)):
    if not f.endswith('.json'): continue
    p = os.path.join(S.CARD_DIR, f)
    raw = open(p, encoding='utf-8', newline='').read()
    if S.dumps(S.load(p), raw.endswith('\\n')) != raw: out.append(f)
print(json.dumps(out))`);
  assert.deepEqual(bad, []);
});

test('CS02 save() keeps a file without a final newline and a file with one (negative case: not forced)', () => {
  const r = py(`import tempfile, os
d = tempfile.mkdtemp()
a = os.path.join(d, 'a.json'); b = os.path.join(d, 'b.json')
open(a, 'w', newline='').write('[]'); open(b, 'w', newline='').write('[]\\n')
S.save(a, [{'id': 'x'}]); S.save(b, [{'id': 'x'}])
print(json.dumps([open(a, newline='').read().endswith('\\n'), open(b, newline='').read().endswith('\\n')]))`);
  assert.deepEqual(r, [false, true]);
});

test('CS03 all_cards() is the flat list of the Saga files', () => {
  const n = py(`print(json.dumps(len(S.all_cards())))`);
  const total = readdirSync(join(ROOT, 'data/cards')).filter((f) => /^saga-\d\d\.json$/.test(f)).reduce((s, f) => s + JSON.parse(readFileSync(join(ROOT, 'data/cards', f), 'utf8')).length, 0);
  assert.equal(n, total);
});

test('CS04 the line layout of the staging files round-trips, and style_of tells the two layouts apart', () => {
  const r = py(`cards = [{'id': 'a', 'n': 1}, {'id': 'b', 'n': 2}]
line = S.dumps(cards, True, 'line'); ind = S.dumps(cards, True, 'indent')
print(json.dumps([S.style_of(line), S.style_of(ind), line.count('\\n'), S.dumps(json.loads(line), True, 'line') == line]))`);
  assert.deepEqual(r, ['line', 'indent', 4, true]);
});

test('CS05 tools do not write data/cards by hand: no tool does (the list of exceptions is empty and stays empty)', () => {
  const baseline = [];
  const now = readdirSync(join(ROOT, 'tools')).filter((f) => f.endsWith('.py')).filter((f) => {
    const t = readFileSync(join(ROOT, 'tools', f), 'utf8');
    return /data\/cards/.test(t) && /open\([^)]*'w'/.test(t) && !/import cardstore/.test(t);
  });
  assert.deepEqual(now.filter((f) => !baseline.includes(f)), [], 'a tool writes next to data/cards without cardstore');
  assert.deepEqual(baseline.filter((f) => !now.includes(f)), [], 'baseline must stay empty');
});

test('CS06 every card field is in exactly one group, and split/join keeps a card whole (D2)', () => {
  const r = py(`g = S.groups()
allf = [f for k in g for f in g[k]]
seen = set()
for c in S.all_cards(): seen |= set(c)
cards = S.all_cards()
bad_join = [c['id'] for c in cards if S.join(S.split(c)) != c][:5]
try: S.group_of('zz_not_a_field'); neg = 'no error'
except KeyError: neg = 'KeyError'
print(json.dumps({'missing': sorted(seen - set(allf)), 'dups': sorted({f for f in allf if allf.count(f) > 1}), 'unused': sorted(set(allf) - seen), 'badJoin': bad_join, 'neg': neg}))`);
  assert.deepEqual(r, { missing: [], dups: [], unused: [], badJoin: [], neg: 'KeyError' });
});
