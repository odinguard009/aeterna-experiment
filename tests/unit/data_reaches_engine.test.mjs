// A card file can hold a field that the parser drops without a word (BS72-062 lost its left / right side) or a filter that no code reads (CB12-X02 "notFamily"): the card then does something else than its text says.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadEngine } from '../../packages/engine/headless.mjs';
const files = fs.readdirSync('data/cards').map(f => JSON.parse(fs.readFileSync('data/cards/' + f, 'utf8')));
test('DR01 every field of an effect in the card files is still there in the engine', () => {
  const E = loadEngine({ format: 'eternal' }), C = JSON.parse(E.__eval('JSON.stringify(Object.fromEntries(Object.entries(CARDS).map(([k, c]) => [k, c.effects || []])))')), lost = [];
  const cmp = (r, p, path, id) => {
    if (Array.isArray(r)) { if (!r.length) return; if (!Array.isArray(p) || p.length !== r.length) lost.push(`${id} ${path}`); else r.forEach((x, i) => cmp(x, p[i], path, id)); }
    else if (r && typeof r === 'object') { if (!p || typeof p !== 'object') lost.push(`${id} ${path}`); else for (const k of Object.keys(r)) if (k !== 'raw' && r[k] !== false && r[k] != null) cmp(r[k], p[k], path + '.' + k, id); }
    else if (r !== p) lost.push(`${id} ${path}`);
  };
  for (const L of files) for (const c of L) if (c.effects && C[c.id]) cmp(c.effects, C[c.id], 'effects', c.id);
  assert.deepEqual(lost, []);
});
test('DR02 every key of a "match" filter in the card files is read by the engine', () => {
  const src = fs.readdirSync('packages/engine/src/effects').map(f => fs.readFileSync('packages/engine/src/effects/' + f, 'utf8')).join(''), bad = [];
  const walk = (o, id) => { if (Array.isArray(o)) o.forEach(x => walk(x, id)); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'match' && v && !Array.isArray(v)) for (const m of v.anyOf || [v]) for (const q of Object.keys(m)) if (!new RegExp(`\\bm\\.${q}\\b`).test(src)) bad.push(`${id} ${q}`); walk(v, id); } };
  for (const L of files) for (const c of L) walk(c, c.id);
  assert.deepEqual([...new Set(bad)], []);
});
