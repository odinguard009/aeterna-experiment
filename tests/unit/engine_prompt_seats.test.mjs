// 2026-11-29 (Aegis parity P0): a prompt (ask / pickFromField / info) must name the seat it is for, so a second human
// seat is asked about its own cards. The call sites that still fall back to 'player' are the shrink-only baseline below:
// each is a human-only entry point (the UI calls it for the human seat) or a pre-game prompt. Fix one, delete its line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listJs } from '../../tools/src_parts.mjs';

const DIR = new URL('../../packages/engine/src/', import.meta.url);
const CALL = /(?<![\w.$])(ask|pickFromField|info)\(/g;

function callEnd(s, open) {
  let d = 0;
  for (let j = open; j < s.length; j++) {
    const c = s[j];
    if (c === '\'' || c === '"') { const q = c; for (j++; j < s.length && s[j] !== q; j += s[j] === '\\' ? 2 : 1); }
    else if (c === '`') { for (j++; j < s.length && s[j] !== '`'; j++) { if (s[j] === '\\') j++; else if (s[j] === '$' && s[j + 1] === '{') { let k = j + 2, dd = 1; while (k < s.length && dd) { if (s[k] === '{') dd++; else if (s[k] === '}') dd--; k++; } j = k - 1; } } }
    else if ('([{'.includes(c)) d++;
    else if (')]}'.includes(c) && --d === 0) return j;
  }
  return -1;
}
function hasTopComma(inner) {
  let d = 0, top = 0;
  for (let k = 0; k < inner.length; k++) {
    const c = inner[k];
    if (c === '\'' || c === '"') { const q = c; for (k++; k < inner.length && inner[k] !== q; k += inner[k] === '\\' ? 2 : 1); }
    else if (c === '`') { for (k++; k < inner.length && inner[k] !== '`'; k++) { if (inner[k] === '\\') k++; else if (inner[k] === '$' && inner[k + 1] === '{') { let x = k + 2, dd = 1; while (x < inner.length && dd) { if (inner[x] === '{') dd++; else if (inner[x] === '}') dd--; x++; } k = x - 1; } } }
    else if ('([{'.includes(c)) d++;
    else if (')]}'.includes(c)) d--;
    else if (c === ',' && d === 0) top++;
  }
  return top;
}
function seatless() {
  const out = [];
  for (const f of listJs(fileURLToPath(DIR))) {
    const s = readFileSync(new URL(f, DIR), 'utf8');
    for (const m of s.matchAll(CALL)) {
      const ls = s.lastIndexOf('\n', m.index) + 1, pre = s.slice(ls, m.index);
      if (/function\s+$/.test(pre) || /^\s*(\/\*\*|\*|\/\/)/.test(s.slice(ls, s.indexOf('\n', ls)))) continue;
      const open = m.index + m[0].length - 1, end = callEnd(s, open);
      if (end < 0) continue;
      const commas = hasTopComma(s.slice(open + 1, end));
      const needs = m[1] === 'info' ? 2 : 1;      // info(title, html, seat); ask(cfg, seat); pickFromField(cfg, seat)
      if (commas < needs) out.push(`${f.split("/").pop()}: ${s.slice(m.index, m.index + 48).replace(/\s+/g, ' ')}`);
    }
  }
  return out;
}

const BASELINE = [
  "02d-effects-resolve.js: ask({ title: `✨ ${CARDS[inst.id].name}`, peek: t",
  "02d-effects-resolve.js: info('Manifest not possible', 'You need the name",
  "02d-effects-resolve.js: ask({ title: `✨ ${CARDS[inst.id].name}`, peek: t",
  "15-match.js: info(`Your deck is not legal in ${fmtName(FORMAT",
  "15-match.js: ask({ title: '🪙 Coin Toss', html: '<div class=\"",
  "15-match.js: ask({ title: `Coin: ${heads ? 'HEAD' : 'TAIL'} —",
  "15-match.js: ask({ title: '📜 Contract card', html: 'Your Dec",
  "15-match.js: ask({ title: '🎴 Starting Hand', cards: cardIds(",
];

test('prompts name their seat; the seatless ones are only the recorded human-only entry points', () => {
  const now = seatless();
  const fresh = now.filter(x => !BASELINE.includes(x));
  assert.deepEqual(fresh, [], 'a prompt without a seat falls back to the first human seat; pass the acting player key');
});
