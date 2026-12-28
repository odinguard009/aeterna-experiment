// PF8 (owner 2026-11-15): m) keywords never shortened in card text (wiki template short names spelled out);
// i) the coin toss: a black BS mark on white, a white one on black (owner 2026-12-28), "BLACK or WHITE" with no bracketed words.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getBrowser, closeBrowser, GAME_URL, ROOT } from './lib/game.mjs';

let pg;
async function page() {
  if (pg) return pg;
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }); pg = await ctx.newPage();
  await pg.goto(GAME_URL); await pg.waitForFunction(() => !!window.BS); return pg;
}
after(closeBrowser);
const marks = id => page().then(p => p.evaluate(id => { const d = document.createElement('div'); d.innerHTML = BS.effectTextHTML(BS.CARDS[id], false); return [...d.querySelectorAll('.fx-tpl')].map(e => e.textContent); }, id));

test('PF8-m1 {{Mani|...}} reads "Manifest" and opens the Manifest glossary note', async () => {
  const p = await page();
  const r = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = BS.effectTextHTML(BS.CARDS['BS69-CP02'], false); const t = d.querySelector('.fx-tpl'); return [t.textContent, t.dataset.v || '']; });
  assert.deepEqual(r, ['Manifest', 'Manifest']);
});
test('PF8-m2 other short template names are spelled out (Spirit Soul, Summon/Advent Condition, Ultra Manifest)', async () => {
  const p = await page();
  const ids = await p.evaluate(() => { const find = re => Object.values(BS.CARDS).find(c => re.test(c.desc || '')); return ['{{SSoul|', '{{SuAdcon|', '{{UMani|'].map(s => (find(new RegExp(s.replace(/[{|]/g, '\\$&'))) || {}).id); });
  const got = await Promise.all(ids.map(marks));
  assert.ok(got[0].includes('Spirit Soul'), got[0].join());
  assert.ok(got[1].includes('Summon/Advent Condition'), got[1].join());
  assert.ok(got[2].includes('Ultra Manifest'), got[2].join());
});
test('PF8-m3 no card shows a known short template name as its marker (all cards)', async () => {
  const p = await page();
  const bad = await p.evaluate(() => { const SHORT = /^(Mani|UMani|SSoul|Spdigiv|Digiv|ArmDigiv|Myu|SuAdcon|CHen|Resn|Exg|TopG|TPa|Mt|RC|Uadvent|UTadvent|CoA|Aua|Mdrain|FT|Advent2|Rb|Gs|Cs|Ww|Ha|Ua|Uha|Tk|N Im|Resn Blast|F Wind|Arm Int|(Yo|Ka|I|T|F|SA|IN|CF) Unleash|[GD] Assault|SF Advent|B Engag(e)|F Change|C Count Brea(k)|T?W Catalyz(e))$/i, out = []; let n = 0;
    for (const c of Object.values(BS.CARDS)) { if (!c.desc || c.desc.indexOf('{{') < 0) continue; n++; const d = document.createElement('div'); d.innerHTML = BS.effectTextHTML(c, false);
      for (const e of d.querySelectorAll('.fx-tpl')) if (SHORT.test(e.textContent)) out.push(c.id + ':' + e.textContent); }
    return [n > 1000, out.slice(0, 10)]; });
  assert.deepEqual(bad, [true, []]);   // n: the scan really saw the template cards
});
test('PF8-m5 template chips with a rule note are tappable (Grand Skill, Whirlwind, "Core Charge:" without its colon); a chip with no note stays plain', async () => {
  const p = await page();
  const r = await p.evaluate(() => { const d = document.createElement('div'), chip = t => { d.innerHTML = BS.effectTextHTML({ desc: t }, false); const e = d.querySelector('.fx-tpl'); return e && (e.dataset.v || ''); };
    return [chip('{{tk|Grand Skill}} effect'), chip('{{tk|Whirlwind}} effect'), chip('{{tk|Core Charge:}} effect'), chip('{{tk|Not A Keyword}} effect'), chip('{{tk|Ice Wall}} effect')]; });   // 2026-11-15: every real chip has a note now, so the plain case uses an invented name
  assert.deepEqual(r, ['Grand Skill', 'Whirlwind', 'Core Charge', '', 'Ice Wall']);
});
test('PF8-i1 coin text says BLACK or WHITE with no bracketed words', () => {
  const s = readFileSync(join(ROOT, 'packages/engine/src/match/15-match.js'), 'utf8'), m = s.match(/Pick a side:[^<'`]*/);
  assert.ok(m && /BLACK or WHITE/.test(m[0]) && !/[()]/.test(m[0]), m && m[0]);
});
test('PF8-i2 the coin has the BS mark on both faces: black on the white one, white on the black one', async () => {
  const p = await page();
  const r = await p.evaluate(() => { const c = document.createElement('div'); c.className = 'coin-d coin-h'; document.body.appendChild(c);
    const a = getComputedStyle(c, '::before'), b = getComputedStyle(c, '::after'), o = [a.backgroundImage.includes('svg'), b.backgroundImage.includes('svg'), /rgb\(255, 255, 255\)/.test(a.backgroundImage), /rgb\(0, 0, 0\)/.test(b.backgroundImage), /%23111/.test(a.backgroundImage), /%23fff/.test(b.backgroundImage)]; c.remove(); return o; });
  assert.equal(r[0], true); assert.equal(r[1], true);
  assert.deepEqual(r.slice(2), [true, true, true, true]);
});
test('PF8-m4 a number right after a keyword is part of its link ("Rumble 2", "Grand Skill 4"); a word without a number is unchanged', async () => {
  const p = await page();
  const r = await p.evaluate(() => { const h = s => { const d = document.createElement('div'); d.innerHTML = BS.effectTextHTML({ desc: s }, false); return [...d.querySelectorAll('.fx-term,.fx-tpl')].map(e => e.textContent); };
    const gs = Object.values(BS.CARDS).find(c => /\{\{gs\|\d+\}\}/.test(c.desc || '')), d = document.createElement('div'); d.innerHTML = BS.effectTextHTML(gs, false);
    return [h('This Spirit gets Rumble 2 this turn.'), h('This Spirit gets Rumble this turn.'), [...d.querySelectorAll('.fx-tpl')].some(e => /^Grand Skill \d+$/.test(e.textContent))]; });
  assert.deepEqual(r[0], ['Rumble 2']);
  assert.deepEqual(r[1], ['Rumble']);
  assert.equal(r[2], true);
});
