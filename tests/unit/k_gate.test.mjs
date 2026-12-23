// k_sweep apply refuses a card whose patch leaves a printed sentence without an effect or invents a family.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib/node_board.mjs';

const gate = q => JSON.parse(execFileSync('python3', ['-c', `import sys, json; sys.path.insert(0, 'tools'); import k_sweep
card = {'id': 'X', 'residual': ['Draw one card.'], 'text': '[LV1] (When Summoned)\\nDraw one card. Destroy an opposing Nexus.'}
print(json.dumps(k_sweep.gate_errors(card, json.loads(sys.argv[1]), {'Armed Machine'}, {'Siegwurm'})))`, JSON.stringify(q)], { cwd: ROOT, encoding: 'utf8' }));
const fx = raw => ({ trigger: 'SUMMONED', actions: [{ do: 'DRAW', n: 1, match: { family: 'Armed Machine' } }], raw });

test('every sentence covered and a real family passes', () => {
  assert.deepEqual(gate({ add: [fx('Draw one card.')], engine: ['Destroy an opposing Nexus.'] }), []);
});
test('a missing sentence and an unknown family are refused', () => {
  const bad = fx('Draw one card.'); bad.actions[0].match.family = 'Monochrome Fantasia';
  assert.equal(gate({ add: [bad] }).length, 2);
});
