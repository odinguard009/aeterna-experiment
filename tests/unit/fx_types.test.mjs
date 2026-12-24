// S3: packages/engine/types/fx.d.ts is generated from the schema, and a wrong name fails the type checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildSchema } from '../../tools/fx_schema.mjs';
import { typesText, TYPES_PATH } from '../../tools/fx_types.mjs';
import { ROOT } from './lib/node_board.mjs';

test('FT01 the committed fx.d.ts is the one generated from the schema', () => {
  assert.equal(readFileSync(TYPES_PATH, 'utf8'), typesText(buildSchema()), 'run node tools/fx_types.mjs');
});

function tsc(src) {
  const dir = join(ROOT, 'build/fxtypes'); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 't.ts'), `import type { FxCard } from '../../packages/engine/types/fx';\n${src}\n`);
  try { execFileSync(process.execPath, [join(ROOT, 'node_modules/typescript/lib/tsc.js'), '--noEmit', '--strict', 'false', '--skipLibCheck', '--target', 'es2022', join(dir, 't.ts')], { stdio: 'pipe', encoding: 'utf8' }); return ''; }
  catch (e) { return String(e.stdout); }
}

test('FT02 a known trigger and action type-check; an unknown trigger, action and field do not', () => {
  assert.equal(tsc(`export const a: FxCard = { effects: [{ trigger: 'SUMMONED', actions: [{ do: 'DRAW', n: 1 }] }] };`), '');
  assert.match(tsc(`export const a: FxCard = { effects: [{ trigger: 'NOPE', actions: [] }] };`), /NOPE/);
  assert.match(tsc(`export const a: FxCard = { effects: [{ trigger: 'SUMMONED', actions: [{ do: 'NOPE' }] }] };`), /NOPE/);
  assert.match(tsc(`export const a: FxCard = { effects: [{ trigger: 'SUMMONED', actions: [{ do: 'DRAW', bogusField: 1 }] }] };`), /bogusField/);
});

test('FT03 (D3) a wrong kind of value in a known field fails the type check; the right kind passes', () => {
  assert.equal(tsc(`export const a: FxCard = { effects: [{ trigger: 'SUMMONED', actions: [{ do: 'DESTROY', n: 1, match: { bpLe: 5000, color: ['red'] } }] }] };`), '');
  assert.match(tsc(`export const a: FxCard = { effects: [{ trigger: 'SUMMONED', actions: [{ do: 'DRAW', n: 'two' }] }] };`), /string/);
  assert.match(tsc(`export const a: FxCard = { effects: [{ trigger: 'SUMMONED', actions: [{ do: 'DESTROY', match: { bpLe: 'high' } }] }] };`), /string/);
  assert.match(tsc(`export const a: FxCard = { effects: [{ trigger: 'SUMMONED', if: { lifeLe: 'low' }, actions: [] }] };`), /string/);
});
