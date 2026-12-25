// Official Rule Manual [Eternal] 17.0 p.40: effects that target Spirits do not affect Ultimates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ format: 'eternal', fixtures: true });
const run = async code => {
  E.testSetup();
  return JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = 'player';
    const ult = Object.keys(CARDS).find(k => CARDS[k].type === 'Ultimate' && !(CARDS[k].effects || []).length && CARDS[k].cost <= 4);
    const put = (p, id, cores) => { const x = mkInst(id); x.cores = cores; p.spirits.push(x); return x; };
    ${code} })()`));
};
// CB28-RV011 targets an "opposing Spirit" (its Ultimate wording only names effect sources); BS72-054 targets "Spirit/Ultimate".
test('an effect that targets opposing Spirits leaves an Ultimate alone', async () => {
  assert.deepEqual(await run(`const me = put(P, 'CB28-RV011', 1); put(O, ult, 5); await fireFx(P, 'SUMMONED', me, {}); return JSON.stringify([O.spirits.length, spiritOnly('CB28-RV011')]);`), [1, true]);
});
test('a card that names Ultimates still reaches them', async () => {
  assert.deepEqual(await run(`const x = put(O, ult, 5); const L = id => FX_ACTIONS.DESTROY.cands({ p: P, opp: O, src: mkInst(id), ctx: {} }, { do: 'DESTROY', bpLe: 99000 }).includes(x); return JSON.stringify([L('BS72-054'), L('CB28-RV011'), spiritOnly('BS72-054')]);`), [true, false, false]);
});
// BSC42-034: "all your "Jade Thunder"/"Shellman" family Spirits gain +3000 BP" - an Ultimate never gets it. BS72-054 names "Spirit/Ultimate".
test('a bonus for your Spirits skips your Ultimate, a card naming Ultimates does not', async () => {
  assert.deepEqual(await run(`const u = put(P, ult, 5), a = mkInst('BSC42-034'), b = mkInst('BS72-054'); return JSON.stringify([notForUlt(a, u), notForUlt(b, u), notForUlt(a, a)]);`), [true, false, false]);
});
// BS70-002 (Mirage): "Your "Scarlet Flame" family Spirits can't be returned" - a Scarlet Flame Ultimate is not covered.
test('a Mirage that protects your Spirits does not protect your Ultimate', async () => {
  assert.deepEqual(await run(`const fam = t => Object.keys(CARDS).find(k => CARDS[k].type === t && (CARDS[k].families || []).includes('Scarlet Flame'));
    const s = put(P, fam('Spirit'), 1), u = put(P, ult, 5); CARDS[ult].families = ['Scarlet Flame']; const m = mkInst('BS70-002'); P.mirage = m; m.mirage = true; G.step = STEPS.indexOf('ATTACK'); return JSON.stringify([flagActive(P, 'NO_RETURN', s), flagActive(P, 'NO_RETURN', u)]);`), [true, false]);
});
// BS31-012 prints "Destroy two opposing 8000 BP or less Spirits" next to wording that names Ultimates: its effect carries spiritOnly.
test('a mixed card is judged by the resolving effect flag', async () => {
  assert.deepEqual(await run(`const c = { p: P, opp: O, src: mkInst('BS31-012'), ctx: {} }, x = put(O, ult, 5);
    const L = f => FX_ACTIONS.DESTROY.cands(Object.assign(c, { spiritOnly: f }), { do: 'DESTROY', bpLe: 99000 }).includes(x);
    return JSON.stringify([L(CARDS['BS31-012'].effects[0].spiritOnly), L(false)]);`), [false, true]);
});
// actions that walk the opposing Spirits themselves call fxImmune without a context
test('a resolving Spirit effect sees an Ultimate as out of reach, not a Spirit', async () => {
  assert.deepEqual(await run(`const u = put(O, ult, 5), s = put(O, 'CB28-RV011', 1); FX_CUR = { p: P, opp: O, src: mkInst('CB28-RV011'), ctx: {} };
    const r = [fxImmune(O, u), fxImmune(O, s)]; FX_CUR = null; return JSON.stringify(r.concat(fxImmune(O, u)));`), [true, false, false]);
});
// v0.259: wording without "opposing" or "your" ("Destroy a 5000 BP or less Spirit", "a Spirit you control") is Spirit-only too.
test('"a Spirit" wording does not reach an Ultimate on either side', async () => {
  assert.deepEqual(await run(`const u = put(O, ult, 5), m = put(P, ult, 5);
    const L = (id, t) => FX_ACTIONS.DESTROY.cands({ p: P, opp: O, src: mkInst(id), spiritOnly: (CARDS[id].effects.find(e => e.trigger === t) || {}).spiritOnly, ctx: {} }, { do: 'DESTROY', bpLe: 99000 }).includes(u);
    return JSON.stringify([L('BSC45-008', 'ACCEL'), L('BSC42-009', 'ATTACKS'), notForUlt(mkInst('CB25-026'), m), notForUlt(mkInst('BS72-054'), m)]);`), [false, false, true, false]);
});
// v0.259: the per-effect flag of a mixed card, through the real resolver: the flagged effect skips the Ultimate, the other reaches it.
test('spiritOnly is per effect: the next effect of the same card reaches an Ultimate', async () => {
  assert.deepEqual(await run(`const u = put(O, ult, 5), src = put(P, 'BS31-012', 1), out = [];
    FX_ACTIONS.PROBE = { run: async c => { out.push(FX_ACTIONS.DESTROY.cands(c, { do: 'DESTROY', bpLe: 99000 }).includes(u)); } };
    for (const e of [{ actions: [{ do: 'PROBE' }], spiritOnly: true }, { actions: [{ do: 'PROBE' }] }]) await runActions({ p: P, opp: O, src, ctx: {} }, e, 'ATTACKS');
    return JSON.stringify(out);`), [false, true]);
});
// v0.260: the flag of an effect also covers what it queues for the end of the battle.
test('spiritOnly is kept by an end-of-battle block', async () => {
  assert.deepEqual(await run(`const src = put(P, 'BS31-012', 1), out = [];
    FX_ACTIONS.PROBE = { run: async c => { out.push(!!c.spiritOnly); } };
    G.battleNo = 1; const c = { p: P, opp: O, src, ctx: {} };
    G.eob = []; await runActions(c, { actions: [{ do: 'END_BATTLE', then: [{ do: 'PROBE' }] }], spiritOnly: true }, 'ATTACKS'); await endOfBattle();
    return JSON.stringify(out);`), [true]);
});
// v0.261: BS69-026 "exhaust an opposing Spirit/Ultimate, and put a core ... to any of your Spirits": only the second part is Spirit-only.
test('spiritOnly can cover one action of an effect', async () => {
  assert.deepEqual(await run(`const src = put(P, 'BS31-012', 1), out = [];
    FX_ACTIONS.PROBE = { run: async c => { out.push(!!c.spiritOnly); } };
    await runActions({ p: P, opp: O, src, ctx: {} }, { actions: [{ do: 'PROBE' }, { do: 'PROBE' }], spiritOnly: [1] }, 'ATTACKS');
    return JSON.stringify([out, CARDS['BS69-026'].effects[1].spiritOnly]);`), [[false, true], [1]]);
});

// v0.263: Magic and Burst blocks of cards that also name Ultimates carry the flag too.
const blocks = `const c = id => ({ p: P, opp: O, src: mkInst(id), ctx: {} }), u = put(O, ult, 5), s = put(O, 'CB28-RV011', 1);`;
test('a mixed Magic card that says "opposing Spirit" leaves the Ultimate alone', async () => {
  assert.deepEqual(await run(`${blocks} const m = CARDS['BS24-104'].magic; await MAGIC_FX.ACTIONS.apply(P, O, null, 0, m, c('BS24-104').src); return JSON.stringify([u.exhausted, s.exhausted]);`), [false, true]);
});
test('every flagged Magic and Burst block skips the Ultimate for the flagged actions only', async () => {
  const got = await run(`const ids = ['BS24-104','BS26-078','BS26-083','BS29-076','BS32-073','BS33-082','BS41-044','BS53-071','BS55-067','BS58-079','BS60-097','BSC46-RV010','BS74-077','BSC48-055','SD24-014','SD25-007','SD65-RV002'];
    return JSON.stringify(ids.filter(id => { const k = CARDS[id]; return !((k.magic && (k.magic.spiritOnly || (k.magic.by && k.magic.by.MAIN.spiritOnly))) || (k.burst && k.burst.spiritOnly)); }));`);
  assert.deepEqual(got, []);
});

// v0.264: every flagged block, by behaviour: against one plain Ultimate (safe) and one plain Spirit (still hit), the Burst ones through the real Burst path.
const probe = (id, type, flagged) => run(`const tid = Object.keys(CARDS).find(k => CARDS[k].type === '${type}' && !(CARDS[k].effects || []).length && !CARDS[k].brave && !CARDS[k].token && CARDS[k].cost <= 4);
  const keep = CARDS[tid].levels, kw = CARDS[tid].keywords; CARDS[tid].levels = [{ cores: 1, bp: 2000 }]; if ('${id}' === 'BS33-082') CARDS[tid].keywords = ['Rush'];
  const x = put(O, tid, 1), c = CARDS['${id}'], burst = !!(c.burst && c.burst.spiritOnly), blk = burst ? c.burst : (c.magic.by ? c.magic.by.MAIN : c.magic), was = blk.spiritOnly;
  if (!${flagged}) delete blk.spiritOnly;
  const src = mkInst('${id}'); src.soulPaid = '${id}' !== 'BS32-073'; for (let i = 0; i < 4; i++) P.deck.push(mkInst(tid)); P.reserve.n = 20;
  const state = () => JSON.stringify([x.cores, x.exhausted, x.bpMod || 0, O.spirits.includes(x)]), before = state();
  try { if (burst) { P.burst = src; await maybeBurst1(P, c.burst.when, { force: true, attacker: x, subject: x }); } else await runActions({ p: P, opp: O, src, ctx: { selfInst: src } }, { actions: blk.actions, spiritOnly: blk.spiritOnly }); }
  finally { blk.spiritOnly = was; CARDS[tid].levels = keep; CARDS[tid].keywords = kw; }
  return JSON.stringify(state() !== before);`);
test('each flagged Magic and Burst card leaves an Ultimate alone and still hits a Spirit', async () => {
  for (const id of ['BS24-104', 'BS26-078', 'BS26-083', 'BS29-076', 'BS32-073', 'BS33-082', 'BS41-044', 'BS53-071', 'BS55-067', 'BS58-079', 'BS60-097', 'BSC46-RV010', 'BS74-077', 'BSC48-055', 'SD24-014', 'SD25-007', 'SD65-RV002']) {
    assert.equal(await probe(id, 'Ultimate', true), false, id + ' reaches an Ultimate');
    assert.equal(await probe(id, 'Spirit', true), true, id + ' no longer hits a Spirit');
    if (!['BS41-044', 'BS60-097'].includes(id)) assert.equal(await probe(id, 'Ultimate', false), true, id + ': without the flag the setup must reach the Ultimate');
  }
});
test('the CPU does not pay for a Spirit-only Magic when only an Ultimate could be hit', async () => {
  assert.deepEqual(await run(`P.reserve.n = 20; const m = mkInst('BS26-078'); P.hand.push(m); put(O, ult, 5); G.step = 4; const a = magicUsable(P, m, 'flash'); put(O, 'CB28-RV011', 1); return JSON.stringify([a, magicUsable(P, m, 'flash')]);`), [false, true]);
});
test('actions that walk the field themselves skip an Ultimate under the Spirit-only rule', async () => {
  for (const [id, a] of [['BS01-125', { do: 'DESTROY_OPP_OWN' }], ['BS01-087', { do: 'BOTH_CORES_TO_TRASH', total: 1 }]]) {
    assert.deepEqual(await run(`const u = put(O, ult, 1); await runActions({ p: P, opp: O, src: mkInst('${id}'), ctx: {} }, { actions: [${JSON.stringify(a)}] }); return JSON.stringify([O.spirits.includes(u), u.cores]);`), [true, 1], a.do);
  }
});

// v0.264.1: "give a Spirit ... BP" on a card that names Ultimates elsewhere does not pick your own Ultimate.
test('BS31-104 and SD45-013 give their BP to a Spirit, never to your Ultimate', async () => {
  for (const [id, pick] of [['BS31-104', c => `{ actions: [${c}.magic.actions[1]], spiritOnly: ${c}.magic.spiritOnly.includes(1) }`], ['SD45-013', c => `${c}.magic.by.FLASH`]]) {
    const e = pick(`CARDS['${id}']`);
    assert.deepEqual(await run(`const u = put(P, ult, 1); const e = ${e}; await runActions({ p: P, opp: O, src: mkInst('${id}'), ctx: {} }, e); const alone = u.bpMod || 0; const tid = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && !CARDS[k].brave && !CARDS[k].token), s = put(P, tid, 1); await runActions({ p: P, opp: O, src: mkInst('${id}'), ctx: {} }, e); return JSON.stringify([alone, u.bpMod || 0, (s.bpMod || 0) > 0]);`), [0, 0, true], id);
  }
});

// v0.264.2: the owner's side of the same rule, through the direct Magic path and the actions that walk your own field.
test('a plain "give a Spirit +BP" Magic cannot be aimed at your own Ultimate', async () => {
  assert.deepEqual(await run(`P.reserve.n = 20; const m = mkInst('BS02-093'); P.hand.push(m); const u = put(P, ult, 1); G.step = 4; const alone = [magicTargets(P, m, 'flash').length, magicUsable(P, m, 'flash')];
    const tid = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && !CARDS[k].brave && !CARDS[k].token), s = put(P, tid, 1); return JSON.stringify([...alone, magicTargets(P, m, 'flash').map(x => x === s)]);`), [0, false, [true]]);
  assert.equal(await run(`const u = put(P, ult, 1); return JSON.stringify(magicTargets(P, mkInst('BS29-073'), 'flash').includes(u));`), true, 'a "Spirit/Ultimate" card still reaches it');
});
test('refresh, core and destroy effects on "your Spirits" leave your Ultimate alone', async () => {
  for (const [id, a] of [['BS01-142', { do: 'REFRESH_SPIRIT', all: true }], ['BS01-115', { do: 'RESERVE_TO_SPIRIT', n: 3 }], ['BS09-070', { do: 'OWN_CORES_TO_TRASH', total: 1 }], ['P16-16', { do: 'DESTROY_OWN_ALL' }]]) {
    assert.deepEqual(await run(`const own = CARDS['${id}']; const e = [own.magic, ...Object.values((own.magic || {}).by || {}), own.burst, ...(own.effects || [])].flatMap(b => (b && b.actions) || []).find(x => x.do === '${a.do}') || ${JSON.stringify(a)};
      P.reserve.n = 5; const u = put(P, ult, 1); u.exhausted = true; await runActions({ p: P, opp: O, src: mkInst('${id}'), ctx: {} }, { actions: [e] }); return JSON.stringify([P.spirits.includes(u), u.cores, u.exhausted]);`), [true, 1, true], a.do);
  }
});

test('"when your Spirit attacks" is not set off by your Ultimate', async () => {
  assert.deepEqual(await run(`const src = put(P, 'BS30-002', 1), u = put(P, ult, 1); const e = CARDS['BS30-002'].effects.find(x => x.trigger === 'ALLY_ATTACKS'); const keep = e.match; e.match = {}; let out;
    try { const ask = t => fxValid({ owner: P, opp: O, f: src, idx: CARDS['BS30-002'].effects.indexOf(e), e: Object.assign({}, e, { lv: undefined, if: undefined }), trg: 'ALLY_ATTACKS', ctx: { attacker: t } });
      const tid = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && !CARDS[k].brave && !CARDS[k].token); out = [ask(u), ask(put(P, tid, 1))]; } finally { e.match = keep; } return JSON.stringify(out);`), [false, true]);
});
