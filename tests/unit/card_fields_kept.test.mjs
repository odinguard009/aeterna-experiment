// Every field of a complete card's effect data must survive the import: a field the parser drops is a rule that never runs
// (found in the December 2026 audit: BSC48-CX02 and BS77-005 never paid their cost, BS71-057 answered for every Spirit, BS72-058 did nothing on a Nexus).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadEngine } from '../../packages/engine/headless.mjs';
const dir = new URL('../../data/cards/', import.meta.url), KEYS = ['effects', 'magic', 'burst', 'brave', 'mirage', 'contractAdvent', 'manifest', 'costAlt'];
const raw = readdirSync(dir).filter(f => /^(saga-\d+|rebirth-b)\.json$/.test(f)).flatMap(f => { const j = JSON.parse(readFileSync(new URL(f, dir), 'utf8')); return Array.isArray(j) ? j : j.cards; }).filter(c => c.fxComplete);
const NOTES = new Set(['raw', 'text']);      // the printed clause kept next to the data, not a rule

test('no effect field of a complete card is dropped by the parser', async () => {
  const E = loadEngine({ format: 'eternal' });
  const got = JSON.parse(await E.__eval(`JSON.stringify(Object.fromEntries(${JSON.stringify(raw.map(c => c.id))}.map(i => [i, CARDS[i] && Object.fromEntries(${JSON.stringify(KEYS)}.map(k => [k, CARDS[i][k]]))])))`));
  const bad = []; let n = 0;
  const walk = (a, b, at) => { if (Array.isArray(a)) return a.forEach((x, i) => x && typeof x === 'object' && walk(x, b && b[i], `${at}[${i}]`));
    for (const [k, v] of Object.entries(a)) { if (v === null || v === false || NOTES.has(k) || (Array.isArray(v) && !v.length)) continue; n++;
      const w = b && b[k]; if (w === undefined || w === null) bad.push(`${at}.${k} = ${JSON.stringify(v).slice(0, 80)}`); else if (typeof v === 'object') walk(v, w, `${at}.${k}`); } };
  for (const c of raw) for (const k of KEYS) if (c[k]) walk(c[k], got[c.id] && got[c.id][k], `${c.id}.${k}`);
  assert.ok(n > 10000); assert.deepEqual(bad, []);
});
