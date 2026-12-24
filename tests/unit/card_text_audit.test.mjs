// S2: complete cards are audited against their printed text (tools/card_text_audit.py); the flagged list is a ratchet that only shrinks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib/node_board.mjs';

test('CA01 no complete card is newly flagged by the text audit (baseline tests/card-text-audit.json)', () => {
  let out = '';
  try { out = execFileSync('python3', ['tools/card_text_audit.py', '--check'], { cwd: ROOT, encoding: 'utf8' }); }
  catch (e) { assert.fail(String(e.stdout)); }
  assert.match(out, /new 0;/);
});

test('CA02 the audit finds a number the effect data never mentions (negative case)', () => {
  const py = `import sys; sys.path.insert(0,'tools'); import card_text_audit as A
print(sorted(A.nums_of('Destroy three opposing 5000 BP or less Spirits. Ten Crown family.')))
a=set(); A.leaves({'n':3,'bpLe':[5000]}, a); print(sorted(a))`;
  const [t, d] = execFileSync('python3', ['-c', py], { cwd: ROOT, encoding: 'utf8' }).trim().split(/\r?\n/);
  assert.equal(t, '[3, 5000]');    // "Ten Crown" is a name, not the number ten
  assert.equal(d, '[3, 5000]');
});
