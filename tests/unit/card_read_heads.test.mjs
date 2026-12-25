// December 2026 audit, the full read (docs/reports/card-read-2026-12.md): a complete card whose text prints a head must carry the field that makes the head work.
// Nine complete cards had a Mirage head but no Mirage cost (they could not be set), two had no Soul Magic colour, one no summon condition, 18 no Accel reduction.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../../data/cards/', import.meta.url);
const cards = readdirSync(dir).filter(f => /^saga-\d+\.json$/.test(f)).flatMap(f => { const j = JSON.parse(readFileSync(new URL(f, dir), 'utf8')); return Array.isArray(j) ? j : j.cards; }).filter(c => c.fxComplete);
const COL = { Red: 'red', Purple: 'purple', Green: 'green', White: 'white', Yellow: 'yellow', Blue: 'blue', 'Six-Color': 'all', Gold: 'all' };
const icons = s => { const o = {}; for (const m of s.matchAll(/\(([A-Z][A-Za-z-]*) Core\)/g)) if (COL[m[1]]) o[COL[m[1]]] = (o[COL[m[1]]] || 0) + 1; return o; };
const heads = (name, f) => { const bad = []; let n = 0; for (const c of cards) for (const m of (c.text || '').matchAll(new RegExp(`\\{\\{ *${name} *\\|([^}]*)\\}`, 'gi'))) { n++; const e = f(c, m[1]); if (e) bad.push(`${c.id}: ${e}`); } assert.ok(n > 0, 'no card with this head: the pattern is wrong'); assert.deepEqual(bad, []); };
const same = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());

test('Mirage: cost and reduction symbols', () => heads('Mirage', (c, t) => { const want = Number((/Cost (\d+)/i.exec(t) || [])[1]);
  return !c.mirage ? 'no mirage' : c.mirage.cost !== want ? `cost ${c.mirage.cost}, printed ${want}` : Object.keys(icons(t)).length && !same(c.mirage.reduction, icons(t)) ? `reduction ${JSON.stringify(c.mirage.reduction)}, printed ${JSON.stringify(icons(t))}` : ''; }));
test('Accel: cost and reduction symbols', () => heads('Accel', (c, t) => { const e = (c.effects || []).find(x => x.trigger === 'ACCEL'), want = Number((/Cost (\d+)/i.exec(t) || [])[1]);
  return !e ? 'no ACCEL effect' : e.cost !== want ? `cost ${e.cost}, printed ${want}` : !same(e.reduction, icons(t)) ? `reduction ${JSON.stringify(e.reduction)}, printed ${JSON.stringify(icons(t))}` : ''; }));
test('Soul Magic: its colour', () => heads('Soul Magic', c => c.soulMagic ? '' : 'no soulMagic'));
test('Summon Condition', () => heads('Sumcon', (c, t) => c.summonIf || /^\s*None/i.test(t) ? '' : 'no summonIf'));
test('Burst, Manifest and Contract Advent', () => { heads('Burst', c => c.burst ? '' : 'no burst'); heads('Mani', c => c.manifest ? '' : 'no manifest'); heads('Contract Advent', c => c.contractAdvent ? '' : 'no contractAdvent'); });
test('no wiki template code as card text', () => assert.deepEqual(cards.filter(c => /\| *jpeffect/.test(c.text || '')).map(c => c.id), []));
test('"can\'t be used in the Main Step" is in the data', () => assert.deepEqual(cards.filter(c => c.type === 'Magic' && /can't be used (?:during|in) (?:the )?Main Step/i.test(c.text || '') && !(c.magic && c.magic.noMain)).map(c => c.id), []));
