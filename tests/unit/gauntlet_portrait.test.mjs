// 2026-11-29 (Aegis function E5): a portrait slot per Gauntlet opponent: the owner's image if set, else a stable emblem.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(() => { ${body} })()`);

test('E5 no portrait: an emblem with the initials, the same colour every time', async () => {
  const [a, b] = await run(`const o = { n: 'Ember Scout' }; return [gauntletPortrait(o), gauntletPortrait(o)];`);
  assert.equal(a, b); assert.match(a, /gnt-em/); assert.match(a, />ES</);
});
test('E5 a portrait URL becomes an image; a script URL is refused and falls back to the emblem', async () => {
  const [img, bad] = await run(`return [gauntletPortrait({ n: 'A B', portrait: 'https://example.org/p.png' }), gauntletPortrait({ n: 'A B', portrait: 'javascript:alert(1)' })];`);
  assert.match(img, /<img class="gnt-pt" src="https:\/\/example.org\/p.png"/);
  assert.match(bad, /gnt-em/); assert.ok(!/javascript/.test(bad));
});
test('E5 every Gauntlet row shows a portrait slot', async () => {
  const h = await run(`return gauntletHTML();`);
  assert.equal((h.match(/gnt-pt/g) || []).length, 8);
});
