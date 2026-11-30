// E3: the prompt gallery names real cards and its report lists every sample (the screenshots are made by hand: node tools/prompt_gallery.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/node_board.mjs';

const src = readFileSync(join(ROOT, 'tools/prompt_gallery.mjs'), 'utf8');
test('PG01 every card id in the gallery samples is in the library (negative: a made-up id would be caught)', () => {
  const ids = [...new Set(src.match(/\b\d\dR[A-Z]+\d+-\d+\b/g))];
  assert.ok(ids.length >= 3);
  const all = new Set(JSON.parse(readFileSync(join(ROOT, 'build/all-cards.json'), 'utf8')).map((c) => c.id));
  assert.deepEqual(ids.filter((i) => !all.has(i)), []);
  assert.ok(!all.has('26RZZ99-999'));
});
test('PG02 the report and a PC and phone screenshot exist for every sample key', () => {
  const keys = [...src.matchAll(/key: '([a-z-]+)'/g)].map((m) => m[1]);
  assert.deepEqual(keys, ['choice', 'choice-cards', 'info', 'pick', 'payment']);
  const md = readFileSync(join(ROOT, 'docs/reports/prompt-gallery.md'), 'utf8');
  for (const k of keys) for (const lay of ['pc', 'phone']) {
    assert.ok(existsSync(join(ROOT, `docs/screenshots/prompts/${k}-${lay}.png`)), k + lay);
    assert.ok(md.includes(`${k}-${lay}.png`));
  }
});
