// PF9 item 9 (owner 2026-11-15): effect text is never dimmed, no wiki short names ("Sumcon", "CSOPT"), no wiki version labels,
// and rule words with a glossary note are tappable, also inside a chip's arguments. Found by rendering every card's text.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame(''); });
after(async () => { if (g) await g.page.close(); await closeBrowser(); });

const render = (id) => g.page.evaluate((id) => {
  const d = document.createElement('div'); d.className = 'fx-probe'; document.body.appendChild(d);
  d.innerHTML = effectTextHTML(BS.CARDS[id], false);
  const ta = d.querySelector('.fx-ta'), line = ta && ta.closest('.fx-line');
  const r = { text: d.textContent, html: d.innerHTML, gloss: [...d.querySelectorAll('[data-a="gloss"]')].map(e => e.dataset.v),
    nested: d.querySelectorAll('[data-a="gloss"] [data-a="gloss"]').length,
    ta: ta ? { style: getComputedStyle(ta).fontStyle, same: getComputedStyle(ta).color === getComputedStyle(line).color } : null };
  d.remove(); return r;
}, id);

test('PF9-9a a chip argument (Burst condition) is plain text, not grey italic', async () => {
  const r = await render('BS14-010');
  assert.deepEqual(r.ta, { style: 'normal', same: true });
});
test('PF9-9b "Sumcon" reads Summon Condition and opens its note', async () => {
  const r = await render('BS24-070');
  assert.ok(!/Sumcon/.test(r.text), r.text.slice(0, 120));
  assert.ok(r.gloss.includes('Summon Condition'));
});
test('PF9-9c rule words inside chip arguments link to the glossary; the verb "Change" does not', async () => {
  assert.ok((await render('BS39-XX01')).gloss.includes('Either Attack Step'));
  const ch = await render('BS04-080');
  assert.ok(/Change the text/.test(ch.text) && !ch.gloss.includes('Change'));
});
test('PF9-9d [Can\'t Stack] and line-start Grand Field open notes, never one link inside another', async () => {
  const cs = await render('BS49-X07'), gf = await render('BS44-CP02');
  assert.ok(cs.gloss.includes("Can't Stack") && cs.nested === 0);
  assert.ok(gf.gloss.includes('Grand Field') && gf.nested === 0);
});
test('PF9-9e wiki version labels are dropped (English kept) and CSOPT is spelled out', async () => {
  const a = await render('BS01-065'), b = await render('BS01-106'), c = await render('26RBS01-095');
  assert.ok(!/Version/.test(a.text) && /Gain 1 core/.test(a.text) && !/from the Void/.test(a.text));
  assert.ok(!/Version|Original/.test(b.text) && /exhausted Spirit/.test(b.text));
  assert.ok(/Can't Stack, Once Per Turn/.test(c.text) && !/CSOPT/.test(c.text));
});
test('PF9-9f a missing "[" in a level run is restored and the "Not implemented yet" list shows readable text, not wiki templates', async () => {
  const r = await g.page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = effectTextHTML(BS.CARDS['BS14-010'], false) + residualHTML(BS.CARDS['BS14-010']); return d.textContent; });
  assert.ok(!/(^|[^[])LV\d\]/.test(r), r.slice(0, 300));
  assert.ok(!/\{\{|\}\}|⟦/.test(r), r.slice(-300));
});
