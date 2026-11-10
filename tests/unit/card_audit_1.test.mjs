// Task C audit: colour qualifiers that the effect data had dropped (data-level, no browser).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const card = (f, id) => JSON.parse(readFileSync(new URL(`../../data/cards/${f}.json`, import.meta.url), 'utf8')).find(c => c.id === id);
const walk = (o, f) => { if (o && typeof o === 'object') { f(o); Object.values(o).forEach(v => walk(v, f)); } };
const colors = (c, key) => { const r = []; walk(c.effects, o => { if (o[key] && o[key].color) r.push(o[key].color); }); return r; };

test('CA-01 Medon only reacts to Green Spirits', () => {
  const c = card('saga-15', 'BS69-023'); assert.ok(/Green/i.test(c.text));
  assert.ok(colors(c, 'match').includes('green'));
});
test('CA-02 Autolycus only reacts to Green attackers', () => {
  const c = card('saga-15', 'BS69-030'); assert.ok(/Green/i.test(c.text));
  assert.ok(colors(c, 'match').includes('green'));
});
test('CA-03 Armadidragon is also treated as Red', () => {
  const c = card('saga-03', 'BS18-032');
  let hit = false; walk(c.effects, o => { if (o.flag === 'ALSO_TREATED' && (o.colors || []).includes('red')) hit = true; });
  assert.ok(hit);
});
