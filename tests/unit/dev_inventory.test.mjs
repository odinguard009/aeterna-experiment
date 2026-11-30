// Phase E: the generated animation and prompt inventories are current and not empty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { animationInventory, promptInventory, OUT } from '../../tools/dev_inventory.mjs';

test('DI01 the committed inventories are the ones the sources give (run node tools/dev_inventory.mjs --write)', () => {
  assert.equal(readFileSync(OUT.anim, 'utf8'), animationInventory());
  assert.equal(readFileSync(OUT.prompt, 'utf8'), promptInventory());
});

test('DI02 the inventories find real content (negative case: an empty scan would fail)', () => {
  assert.match(animationInventory(), /CSS keyframes: ([5-9]\d|\d{3,})/);
  assert.match(animationInventory(), /\| coin-turn \|/);
  const p = promptInventory();
  assert.match(p, /Order Pending Effects/);
  assert.match(p, /'choice', 'pick', 'payment', 'info', 'action'/);
});
