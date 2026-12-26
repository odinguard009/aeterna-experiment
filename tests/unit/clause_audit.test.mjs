// Clause audit (tools/clause_audit.py): checks that find printed-text vs data defects, and the fixes it led to.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { openGame, closeBrowser, ROOT } from './lib/node_board.mjs';

const py = (code) => JSON.parse(execFileSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools")\nimport clause_audit as A\n' + code], { cwd: ROOT, encoding: 'utf8' }));
let g;
before(async () => { g = await openGame(''); });
after(async () => { await g.page.close(); await closeBrowser(); });

test('CL01 no card is flagged beyond the baseline (the baseline may only shrink)', () => {
  const r = spawnSync('python3', ['tools/clause_audit.py', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout);
});
test('CL02 OPTIONAL and BATTLE flag a missing flag, and stay quiet when it is there', () => {
  const r = py(`mk = lambda raw, **e: {'effects': [dict({'trigger': 'SUMMONED', 'raw': raw, 'actions': [{'do': 'DESTROY'}]}, **e)]}
bp = lambda raw, battle: {'effects': [{'trigger': 'BLOCKS', 'raw': raw, 'actions': [dict({'do': 'BP_MINUS', 'n': 1000}, **({'battle': True} if battle else {}))]}]}
print(json.dumps([A.audit_card(mk('[LV1] (When Summoned) You can destroy a Spirit.')), A.audit_card(mk('[LV1] (When Summoned) You can destroy a Spirit.', optional=True)),
  A.audit_card(mk('[LV1] (When Summoned) Destroy a Spirit.')), A.audit_card(bp('(When Blocks) During this battle, give it -1000 BP.', False)), A.audit_card(bp('(When Blocks) During this battle, give it -1000 BP.', True))]))`);
  assert.deepEqual(r, [[['OPTIONAL', 'SUMMONED']], [], [], [['BATTLE', 'BLOCKS']], []]);
});
test('CL03 the two cards that printed "During this battle" now carry battle:true; the Blocks one targets the attacker only', () => {
  const r = py(`import cardstore as S
by = {c['id']: c for c in S.all_cards()}
get = lambda i: [a for e in by[i]['effects'] for a in e.get('actions', []) if a.get('do') == 'BP_MINUS'][0]
print(json.dumps({'a': get('26RBS02-082').get('battle'), 'b': get('26RDB01-030').get('battle'), 'att': get('26RDB01-030').get('attackingOnly'), 'opt': by['26RBS02-022']['effects'][0].get('optional')}))`);
  assert.deepEqual(r, { a: true, b: true, att: true, opt: true });
});
test('CL04 BP_MINUS attackingOnly offers the attacking Spirit only; without the flag every opposing Spirit is offered', async () => {
  const r = await g.page.evaluate(`(() => { BS.testSetup(); const G = BS.G, O = G.p.opponent; O.spirits = [];
    const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0]);
    const a = BS.mkInst(id), b = BS.mkInst(id); a.cores = 1; b.cores = 1; O.spirits.push(a, b); G.attacker = a;
    const c = { opp: O, ctx: {} }, cand = (act) => BS.FX_ACTIONS.BP_MINUS.cands(c, act).length;
    return { only: cand({ n: 2000, attackingOnly: true }), all: cand({ n: 2000 }), chk: BS.FX_ACTIONS.BP_MINUS.chk({ n: 2000, battle: true, attackingOnly: true }), bad: BS.FX_ACTIONS.BP_MINUS.chk({ n: 2000, attackingOnly: 'x' }) }; })()`);
  assert.deepEqual(r, { only: 1, all: 2, chk: true, bad: false });
});
test('CL05 NUMBER flags a BP number the card never prints; printed values, boundaries and "no limit" pass', () => {
  const r = py(`mk = lambda v: {'text': 'Destroy an opposing 5,000 BP or less Spirit.', 'effects': [{'trigger': 'SUMMONED', 'actions': [{'do': 'DESTROY', 'bpLe': v}]}]}
print(json.dumps([A.audit_card(mk(7000)), A.audit_card(mk(5000)), A.audit_card(mk(5001)), A.audit_card(mk(100000))]))`);
  assert.deepEqual(r, [[['NUMBER', 'SUMMONED']], [], [], []]);
});
test('CL06 TREATED flags a colour the text grants and the data does not', () => {
  const r = py(`mk = lambda **k: dict({'color': 'purple', 'text': "This Spirit's color and symbol are also treated as Red."}, **k)
print(json.dumps([A.treated_missing(mk()), A.treated_missing(mk(colors=['purple', 'red'])), A.treated_missing(mk(effects=[{'flag': 'ALSO_TREATED', 'colors': ['red']}]))]))`);
  assert.deepEqual(r, [[['TREATED', 'red']], [], []]);
});
test('CL07 ONCE flags a printed limit with no data; SAMENAME flags a by-name limit counted per card', () => {
  const r = py(`t = '(Once per Turn: Same Name) You can draw a card.'
mk = lambda **e: {'text': t, 'effects': [dict({'trigger': 'SUMMONED', 'actions': []}, **e)]}
print(json.dumps([A.once_missing(mk()), A.once_missing(mk(once=True)), A.once_missing(mk(once=True, sameName=True)), A.once_missing(dict(mk(), highSpeedOnce=True))]))`);
  assert.deepEqual(r, [[['ONCE', 'card']], [['SAMENAME', 'once']], [], []]);
});
test('CL08 LEVEL flags an effect that misses a level its heading gives; a per-level split passes', () => {
  const r = py(`t = '[LV1][LV2] (When Summoned) Draw a card.'
mk = lambda *lv: {'text': t, 'effects': [{'trigger': 'SUMMONED', 'lv': x, 'actions': []} for x in lv]}
print(json.dumps([A.level_unheaded(mk([1])), A.level_unheaded(mk([1, 2])), A.level_unheaded(mk([1], [2]))]))`);
  assert.deepEqual(r, [[['LEVEL', 'SUMMONED']], [], []]);
});
test('CL09 ULTIMATE flags a Spirit-only clause that reaches Ultimates on a card naming an Ultimate elsewhere', () => {
  const r = py(`t = '[LV1] (When Attacks) Exhaust an opposing Spirit. If you control any Ultimate, draw a card.'
mk = lambda t, **e: {'text': t, 'effects': [dict({'trigger': 'ATTACKS', 'actions': [{'do': 'EXHAUST_OPP', 'n': 1}]}, **e)]}
print(json.dumps([A.ultimate_reach(mk(t)), A.ultimate_reach(mk(t, spiritOnly=True)), A.ultimate_reach(mk('Exhaust an opposing Spirit/Ultimate.')), A.ultimate_reach(mk('Exhaust an opposing Spirit.'))]))`);
  assert.deepEqual(r, [[['ULTIMATE', 'EXHAUST_OPP']], [], [], []]);
});
