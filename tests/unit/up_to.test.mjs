// "up to N": a human may stop after the first target; the CPU keeps taking targets (v0.258).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ format: 'eternal', fixtures: true });
const run = async (cpu, action) => {
  E.testSetup();
  return JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = ${cpu}; O.cpu = true; G.active = 'player';
    const vanilla = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && CARDS[k].levels[0].cores === 1 && CARDS[k].levels[0].bp <= 3000 && CARDS[k].cost <= 2);
    for (let i = 0; i < 2; i++) { const x = mkInst(vanilla); x.cores = 1; O.spirits.push(x); }
    ask = async () => false; fxPickRaw = async (c, cands) => cands[0];
    await runActions({ p: P, opp: O, src: mkInst('BS01-036'), ctx: {} }, { actions: [${action}] });
    return JSON.stringify([O.spirits.length, O.spirits.filter(s => s.exhausted).length]); })()`));
};
test('a human can stop an "up to" exhaust or destroy after one target', async () => {
  assert.deepEqual(await run(false, "{ do: 'EXHAUST_OPP', n: 2, upTo: true }"), [2, 1]);
  assert.deepEqual(await run(false, "{ do: 'DESTROY', n: 2, bpLe: 5000, upTo: true }"), [1, 0]);
});
test('the CPU, and a card without "up to", still take every target', async () => {
  assert.deepEqual(await run(true, "{ do: 'EXHAUST_OPP', n: 2, upTo: true }"), [2, 2]);
  assert.deepEqual(await run(false, "{ do: 'EXHAUST_OPP', n: 2 }"), [2, 2]);
});
