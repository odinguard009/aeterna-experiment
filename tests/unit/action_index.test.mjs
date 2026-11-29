// S5: docs/reports/action-index.md lists every action with the part that defines it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexText } from '../../tools/action_index.mjs';
import { buildSchema } from '../../tools/fx_schema.mjs';
import { ROOT } from './lib/node_board.mjs';

test('AI01 the action index is up to date and names every action once', () => {
  const t = indexText();
  assert.equal(readFileSync(join(ROOT, 'docs/reports/action-index.md'), 'utf8'), t, 'run node tools/action_index.mjs');
  for (const a of Object.keys(buildSchema().actions)) assert.equal(t.split(`| ${a} |`).length, 2, a);
  assert.ok(!t.includes('(not found)'));
});

import { indexText as mechText } from '../../tools/mechanics_index.mjs';
test('MI01 the mechanics index is up to date', () => {
  assert.equal(readFileSync(join(ROOT, 'docs/reports/mechanics-index.md'), 'utf8'), mechText(), 'run node tools/mechanics_index.mjs');
});
