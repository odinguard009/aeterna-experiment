// cpuRev 8 (2026-12-23 CPU audit): group attack past one wall, a reserve blocker, Nexus deploy and level, exhaust the weakest own Spirit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ format: 'standard', fixtures: true });
const run = async (body, rev = 8) => { E.testSetup(); return JSON.parse(await E.__eval(`(async () => { G.smart = true; G.lvl = 'normal'; G.cpuRev = ${rev}; G.active = 'opponent'; G.step = 5; G.turnNo = 5;
  const P = G.p.opponent, O = G.p.player; P.cpu = true; O.cpu = false; for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.hand = []; q.life = 5; }
  const plain = Object.values(CARDS).filter(c => c.type === 'Spirit' && c.implemented !== false && (c.symbols || 0) === 1 && c.levels && !(c.effects || []).length);
  const WEAK = plain.find(c => c.levels[0].bp <= 3000).id, BIG = plain.find(c => c.levels[0].bp >= 8000).id;
  const put = (q, id) => { const i = mkInst(id); i.cores = CARDS[id].levels ? CARDS[id].levels[0].cores : 0; q[CARDS[id].type === 'Nexus' ? 'nexus' : 'spirits'].push(i); return i; };
  ${body} })()`)); };

test('five attackers swarm past one big blocker; one attacker stays home', async () => {
  const body = n => `for (let i = 0; i < ${n}; i++) put(P, WEAK); put(O, BIG); return JSON.stringify(!!cpuAttackChoice(P));`;
  assert.equal(await run(body(5)), true);
  assert.equal(await run(body(1)), false);
  assert.equal(await run(body(5), 7), false, 'an older record keeps the old choice');
});
test('at low Life one blocker stays for a Spirit the opponent may still summon', async () => {
  const body = hand => `P.life = 3; put(O, WEAK); put(O, WEAK); if (${hand}) O.hand.push(mkInst(WEAK)); put(P, BIG); return JSON.stringify(smartGuardNeed(P));`;
  assert.equal(await run(body(true)), 1);
  assert.equal(await run(body(false)), 0, 'no hand, no extra threat');
});
test('a Nexus that costs three or more is deployed, a duplicate is not', async () => {
  const body = dup => `const nx = Object.values(CARDS).find(c => c.type === 'Nexus' && c.cost >= 4 && c.implemented !== false && !(c.effects || []).length) || Object.values(CARDS).find(c => c.type === 'Nexus' && c.cost >= 4);
    if (${dup}) put(P, nx.id); P.reserve.n = 10; const h = mkInst(nx.id); P.hand.push(h); return JSON.stringify(cpuPlayScore(P, h) > 0);`;
  assert.equal(await run(body(false)), true);
  assert.equal(await run(body(true)), false);
  assert.equal(await run(body(false), 7), false);
});
test('spare cores level a Nexus up', async () => {
  const r = await run(`const nx = Object.values(CARDS).find(c => c.type === 'Nexus' && c.levels && c.levels.length > 1); const n = put(P, nx.id); P.reserve.n = 8; cpuLevelUp(P); return JSON.stringify(lvNo(n) > 1);`);
  assert.equal(r, true);
});
test('an exhaust-your-own cost takes the weakest Spirit', async () => {
  const r = await run(`const a = put(P, BIG), b = put(P, WEAK); const c = { p: P, opp: O, src: a, ctx: {} };
    await FX_ACTIONS.EXHAUST_OWN.run(c, { do: 'EXHAUST_OWN', match: { type: 'Spirit' } }); return JSON.stringify([a.exhausted, b.exhausted]);`);
  assert.deepEqual(r, [false, true]);
});
test('the random CPU deck follows the match seed and draws nothing from the match stream', async () => {
  const r = await run(`SETTINGS.cpuDeck = 'random'; seedRng(9); const a = cpuDeckFor('standard', 160), n = rng(); seedRng(9);
    const clean = rng(), b = cpuDeckFor('standard', 160); return JSON.stringify([n === clean, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(cpuDeckFor('standard', 176)) !== JSON.stringify(a)]);`);
  assert.deepEqual(r, [true, true, true]);
});
