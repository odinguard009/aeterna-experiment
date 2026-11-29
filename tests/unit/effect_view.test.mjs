// S1: data/effects/<SET>.json is the generated per-set effect view of data/cards/saga-*.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/node_board.mjs';

test('EV01 data/effects is up to date with the Saga files', () => {
  assert.doesNotThrow(() => execFileSync('python3', ['tools/effect_view.py', '--check'], { cwd: ROOT, stdio: 'pipe' }), 'run python3 tools/effect_view.py');
});

test('EV02 every card in the view keeps its effect data and carries no printed field', () => {
  const dir = join(ROOT, 'data/effects'), all = JSON.parse(readFileSync(join(ROOT, 'build/all-cards.json'), 'utf8')), by = new Map(all.map((c) => [c.id, c]));
  let n = 0;
  for (const f of readdirSync(dir)) for (const e of JSON.parse(readFileSync(join(dir, f), 'utf8'))) {
    n++; const c = by.get(e.id); assert.ok(c, e.id);
    assert.equal(e.id.split('-')[0] + '.json', f, e.id);
    for (const k of ['name', 'text', 'cost', 'levels', 'image']) assert.equal(k in e, false, `${e.id} has printed field ${k}`);
    for (const [k, v] of Object.entries(e)) if (k !== 'id') assert.deepEqual(c[k], v, `${e.id}.${k}`);
  }
  assert.ok(n > 3000);
});
