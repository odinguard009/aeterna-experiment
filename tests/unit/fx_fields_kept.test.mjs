// Every field of a card's effect data, and every key of its match / from / if, reaches the engine: a key the parser drops silently makes the effect too wide (found with BS66-044, v0.287.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { run } from './lib/card_sample.mjs';
import { PRE } from './lib/card_pre.mjs';

const lost = (raw, got) => {
  const out = [];
  for (const [id, L] of Object.entries(raw)) L.forEach((e, i) => { const q = (got[id] || [])[i]; if (!q) { out.push(`${id}: effect ${i}`); return; }
    for (const k of Object.keys(e)) { if (k === 'raw' || e[k] === false || e[k] === null || (Array.isArray(e[k]) && !e[k].length)) continue; if (q[k] === undefined) out.push(`${id}: ${k}`);
      else if (['match', 'from', 'if'].includes(k) && typeof e[k] === 'object') for (const j of Object.keys(e[k])) if (q[k][j] === undefined) out.push(`${id}: ${k}.${j}`); } });
  return out;
};
test('no field of a complete card is dropped by the effect parser', async () => {
  const raw = {}; for (const f of readdirSync('data/cards').filter(x => /^saga-.*\.json$/.test(x))) for (const c of JSON.parse(readFileSync('data/cards/' + f, 'utf8'))) if (c.fxComplete !== false && c.effects && c.effects.length) raw[c.id] = c.effects;
  const got = JSON.parse(await run(PRE + 'const o = {}; for (const [k, c] of Object.entries(CARDS)) if (c && c.effects) o[k] = c.effects; return JSON.stringify(o);'));
  assert.ok(Object.keys(raw).length > 3000); assert.deepEqual(lost(raw, got), []);
});
test('the check sees a dropped key and a missing effect', () => assert.deepEqual(lost({ A: [{ match: { type: 'Spirit', x: 1 }, lv: [1] }, {}] }, { A: [{ match: { type: 'Spirit' } }] }), ['A: match.x', 'A: lv', 'A: effect 1']));
