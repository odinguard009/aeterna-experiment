// 2026-12-23: the Hard lookahead yields to the page between play-outs; yielding changes no decision.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, loadEngine } from '../../packages/engine/headless.mjs';

test('a Hard match ends the same with and without yields', async () => {
  const game = async on => {
    let E;
    const r = await playHeadless({ seed: 23, deckA: 'std01', deckB: 'std02', format: 'standard', smart: true, timeoutMs: 120000,
      onEngine: e => { E = e; e.__eval(`CPU_LOOK.yield = ${on}; CPU_LOOK.slice = 0; CPU_CANDIDATE_SEAT = 'both';`); } });
    return { hash: r.hash, over: r.over, errors: r.errors.length, yields: E.__eval('CPU_LOOK.yields'), lookErrors: E.__eval('CPU_LOOK.errors') };
  };
  const a = await game(false), b = await game(true);
  assert.equal(a.yields, 0); assert.ok(b.yields > 0, 'it yielded');
  assert.deepEqual([b.hash, b.over, b.errors, b.lookErrors], [a.hash, a.over, a.errors, a.lookErrors]);
});

test('a match left during a yield is not restored over', async () => {
  const E = loadEngine({ format: 'standard', fixtures: true });
  E.testSetup();
  const r = JSON.parse(await E.__eval(`(async () => { CPU_LOOK.yield = true; CPU_LOOK.slice = 0; G.lvl = 'hard'; G.smart = true; G.active = 'opponent'; G.step = 5; G.turnNo = 3;
    const P = G.p.opponent, O = G.p.player; P.cpu = O.cpu = true;
    const id = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && CARDS[k].levels[0].cores === 1);
    for (let i = 0; i < 2; i++) { const s = mkInst(id); s.cores = 1; P.spirits.push(s); }
    const run = cpuLookAttack(P).then(() => 'ran', e => (e === ABORT ? 'aborted' : String(e)));
    SESSION++; G = null;                                  // Concede while the lookahead is breathing
    return JSON.stringify([await run, G === null, CPU_LOOKING]); })()`));
  assert.deepEqual(r, ['aborted', true, false]);
});
