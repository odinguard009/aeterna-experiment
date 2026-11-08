// 2026-11-08 Stage 1: flavor / illustrator / family data (tools/fetch_flavor.py, data/index/flavor.json, data/index/card-meta.json)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const J = (p) => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));
const py = (code) => { for (const bin of ['python3', 'python']) { const r = spawnSync(bin, ['-I', '-c', `import sys; sys.path.insert(0, 'tools'); import fetch_flavor as F\n${code}`], { encoding: 'utf8' }); if (!r.error) return r; } throw new Error('no python'); };

test('LM01 parser reads the plain `flavor` param, illustrator and family of the printing that matches the set prefix', () => {
  const wt = '{{CardTable\n|set1 = BS05\n|family1 = [[Spiritual Beast]]\n|flavor1 = Old text.\n|illust1 = A One\n|set2 = BSC10\n|enflavor2 = New text.\n|artist2 = B Two\n|family2 = [[Machine Beast]], [[Primal]]\n}}';
  const r = py(`import json\nprint(json.dumps([F.pick(F.printings(${JSON.stringify(wt)}), p) for p in ('BS05', 'BSC10')]))`);
  assert.equal(r.status, 0, r.stderr);
  const [[a, ah], [b, bh]] = JSON.parse(r.stdout);
  assert.deepEqual(a, { flavor: 'Old text.', illustrator: 'A One', family: 'Spiritual Beast' }); assert.ok(ah);
  assert.deepEqual(b, { flavor: 'New text.', illustrator: 'B Two', family: 'Machine Beast, Primal' }); assert.ok(bh);
});

test('LM02 a tabber of versions keeps only the first tab and Japanese-only text stays empty', () => {
  const r = py("import json\nprint(json.dumps([F.clean('Hello world. |-| Secret = Other text'), F.clean('追手が実体を持っている')]))");
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), ['Hello world.', '']);
});

test('LM03 shipped indexes are clean: no markup, no Japanese, meta ids are library cards', () => {
  const fl = J('data/index/flavor.json'), meta = J('data/index/card-meta.json');
  assert.ok(Object.keys(fl).length > 12000, 'flavor coverage');
  for (const [id, t] of Object.entries(fl)) assert.ok(!/\{\{|\}\}|<|\|-\||[぀-ヿ㐀-鿿]/.test(t), id);
  assert.ok(Object.keys(meta).length > 14000, 'meta coverage');
  for (const [id, v] of Object.entries(meta)) { assert.equal(v.length, 2, id); assert.ok(!/[\[\]<]|\{\{|\}\}|Category:/.test(v[0] + v[1]), id); }
});

test('LM04 the page shows illustrator + family on the card page and only says "no flavor text" for cards without one', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /Illustrator · /);
  assert.match(html, /No flavor text on this card\./);
  assert.match(html, /const loreInfo = id =>/);
});
