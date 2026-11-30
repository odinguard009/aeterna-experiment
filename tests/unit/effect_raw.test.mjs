// A1: every effect that can be tied to a printed clause carries it as `raw`; the game never ships it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { shipCard } from '../../tools/build.mjs';
import { cardErrors } from '../../tools/fx_validate.mjs';
import { buildSchema } from '../../tools/fx_schema.mjs';
import { ROOT } from './lib/node_board.mjs';

const cards = () => JSON.parse(readFileSync(join(ROOT, 'build/all-cards.json'), 'utf8'));

test('ER01 a simple card keeps its printed clause on the effect, and most effects are tied', () => {
  const c = cards().find((x) => x.id === 'BS19-072');
  assert.match(c.effects[0].raw, /\(When Summoned\) Put a core from the Void each to every Spirit with Rush/);
  const withRaw = cards().flatMap((k) => k.effects || []).filter((e) => e.raw).length;
  assert.ok(withRaw > 2500, 'most effects are tied to a clause: ' + withRaw);
});

test('ER02 the game pack drops raw and note; the validator accepts raw as a string only (negative case)', () => {
  const c = cards().find((x) => x.id === 'BS19-072');
  const s = shipCard(c);
  assert.equal('note' in s, false);
  assert.equal(s.effects.some((e) => 'raw' in e), false);
  const S = buildSchema();
  assert.deepEqual(cardErrors(c, S), []);
  assert.match(cardErrors({ ...c, effects: [{ ...c.effects[0], raw: 5 }] }, S).join(), /raw must be a string/);
});

test('ER03 the mapping does not tie an effect to a clause of another level (negative case)', () => {
  const out = execFileSync('python3', ['-c', `import sys; sys.path.insert(0,'tools'); import effect_raw as R
c={'id':'X','text':'[LV1] (When Summoned) Draw 2 cards.\\n\\n[LV2] (When Attacks) Destroy a 3000 BP or less Spirit.','effects':[{'trigger':'SUMMONED','lv':[2],'actions':[{'do':'DRAW','n':2}]}]}
ps,pairs,taken=R.map_card(c,{'(When Summoned)':{'SUMMONED'},'(When Attacks)':{'ATTACKS'}}); print(pairs)`], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(out.trim(), '{}');
});

const py = (code) => JSON.parse(execFileSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools")\nimport effect_raw as R\n' + code], { cwd: ROOT, encoding: 'utf8' }));
const twoClause = `{'id':'T','text':'[LV1] (When Summoned) Draw a card.\\n\\n[LV2] This Spirit gets +2000 BP.','effects':[{'trigger':'SUMMONED','lv':[1],'actions':[{'do':'DRAW','n':1}]},{'trigger':'STATIC','lv':@@,'flag':'BP_PLUS'}]}`;

test('ER04 an effect no heading identifies is tied by position when effects and clauses are equally many', () => {
  const r = py(`c = ${twoClause.replace('@@', '[2]')}\nps, pairs, taken = R.map_card(c, {'(When Summoned)': {'SUMMONED'}})\nprint(json.dumps(sorted(pairs.items())))`);
  assert.deepEqual(r, [[0, 0], [1, 1]]);
});

test('ER05 the positional tie is refused when the level markers disagree (negative case)', () => {
  const r = py(`c = ${twoClause.replace('@@', '[1]')}\nR.POSITIONAL = True\nps, pairs, taken = R.map_card(c, {'(When Summoned)': {'SUMMONED'}})\nprint(json.dumps(sorted(pairs.items())))`);
  assert.equal(r.some(([i]) => i === 1), false);
});
