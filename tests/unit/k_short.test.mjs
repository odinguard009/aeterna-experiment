// Card input I3: the short form of `k_sweep apply` (one line per clause) compiles to effect JSON and is schema-checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const py = code => { const r = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', `import sys,json; sys.path.insert(0,'tools'); import k_sweep as K\n${code}`], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout.trim().split('\n').pop()); };

test('two clauses of one card compile to two effects with their fields', () => {
  const r = py(`print(json.dumps(K.parse_short('''# comment
X-1 SUMMONED lv=1,2 once : DESTROY bpLe=5000 ; DRAW n=1 if={"selfLvGe":2}
X-1 ATTACKS : BOUNCE_OPP to=hand''')))`);
  assert.deepEqual(r, { 'X-1': { add: [
    { trigger: 'SUMMONED', lv: [1, 2], once: true, actions: [{ do: 'DESTROY', bpLe: 5000 }, { do: 'DRAW', n: 1, if: { selfLvGe: 2 } }] },
    { trigger: 'ATTACKS', actions: [{ do: 'BOUNCE_OPP', to: 'hand' }] }] } });
});
test('the schema check passes a good line and names a wrong action', () => {
  const r = py(`print(json.dumps([K.schema_errors(K.parse_short('X-1 SUMMONED : DRAW n=1')), K.schema_errors(K.parse_short('X-1 SUMMONED : DRWA n=1'))]))`);
  assert.deepEqual(r[0], []);
  assert.match(r[1][0], /unknown action "DRWA"/);
});
