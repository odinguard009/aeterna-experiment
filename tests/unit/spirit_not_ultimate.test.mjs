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
    const s = put(P, fam('Spirit'), 1), u = put(P, ult, 5); CARDS[ult].families = ['Scarlet Flame']; const m = mkInst('BS70-002'); P.mirage = m; m.mirage = true; return JSON.stringify([flagActive(P, 'NO_RETURN', s), flagActive(P, 'NO_RETURN', u)]);`), [true, false]);
});
