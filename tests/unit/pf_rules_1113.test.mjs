// PF plan (pro-player report 2026-11-12): Core Charge and "+N core" effects take cores from the Void, not the Reserve;
// a Grandwalker Nexus' Core Charge does not answer its own deploy (Gaia with an empty Field asked "+1 core to Gaia").
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame(''); });
after(async () => { await g.page.close(); await closeBrowser(); });
const GAIA = 'BS69-CX01', PRIM = 'P25-03';      // Contractor Gaia (Neo-Core Charge: Primordial cost 3+ Spirit / Primordial Nexus); a cost 4 Primordial Spirit with no text
const PRE = `BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent;
  P.cpu = true; O.cpu = true; for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.soulState = []; q.burst = null; q.mirage = null; q.count = 0; q.trash = []; q.hand = []; q.deck = []; q.reserve.n = 0; q.reserve.soul = false; q.onceUsed = {}; q.void = 20; }
  const sp = (id, n = 1) => { const i = BS.mkInst(id); i.cores = n; P.spirits.push(i); return i; }, nx = (id, n = 0) => { const i = BS.mkInst(id); i.cores = n; P.nexus.push(i); return i; };`;
const ev = body => g.page.evaluate(`(async () => { ${PRE}\n${body} })()`);

test('PF-01 Neo-Core Charge puts a core from the Void on the Nexus even with an empty Reserve', async () => {
  const r = await ev(`const n = nx('${GAIA}'); const s = sp('${PRIM}'); await BS.fireFx(P, 'SUMMONED', s, {}); return [n.cores, P.reserve.n, P.void];`);
  assert.deepEqual(r, [1, 0, 19]);
});
test('PF-02 the Reserve is not used by "+1 core to this Nexus" when it has cores', async () => {
  const r = await ev(`P.reserve.n = 3; const n = nx('${GAIA}'); const s = sp('${PRIM}'); await BS.fireFx(P, 'SUMMONED', s, {}); return [n.cores, P.reserve.n, P.void];`);
  assert.deepEqual(r, [1, 3, 19]);
});
test('PF-03 Gaia deployed onto an empty Field does not charge itself by its own summon/deploy trigger', async () => {
  const r = await ev(`P.reserve.n = 3; const n = nx('${GAIA}'); await BS.fireFx(P, 'SUMMONED', n, {}); return [n.cores, P.reserve.n, P.void];`);
  assert.deepEqual(r, [0, 3, 20]);
});
test('PF-04 another Primordial Nexus deployed still charges Gaia', async () => {
  const other = 'BS69-067';      // Gaia's Crust Temple, a Primordial Nexus
  const fam = await g.page.evaluate(i => BS.CARDS[i].families, other);
  assert.ok(fam.includes('Primordial'), 'the test Nexus is Primordial');
  const r = await ev(`const n = nx('${GAIA}'); const t = nx('${other}'); await BS.fireFx(P, 'SUMMONED', t, {}); return n.cores;`);
  assert.equal(r, 1);
});
test('PF-05 "+1 core to one of your Grandwalker Nexuses" (CORE_TO_NEXUS) and "+1 core to this Spirit" (CORE_TO_SELF) use the Void', async () => {
  const r = await ev(`const n = nx('${GAIA}'); const s = sp('BS73-047', 3);
    await BS.FX_ACTIONS.CORE_TO_NEXUS.run({ p: P, opp: O, src: s, ctx: {} }, { n: 1, match: { family: ['Grandwalker'] } });
    await BS.FX_ACTIONS.CORE_TO_SELF.run({ p: P, opp: O, src: s, ctx: {} }, { n: 2 });
    return [n.cores, s.cores, P.reserve.n, P.void];`);
  assert.deepEqual(r, [1, 5, 0, 17]);
});
test('PF-06 a player may use Blood Sip against two 1-core Spirits (no effect); the CPU does not; the cost is paid and the card goes to the Trash', async () => {
  const r = await ev(`P.reserve.n = 6; const sip = BS.mkInst('26RSD02-012'); P.hand.push(sip);
    for (let i = 0; i < 2; i++) { const s = BS.mkInst('P25-03'); s.cores = 1; O.spirits.push(s); }
    P.cpu = false; const human = BS.magicUsable(P, sip, 'flash'); P.cpu = true; const cpu = BS.magicUsable(P, sip, 'flash'); P.cpu = false;
    G.active = O.key; await BS.castMagic(P, { inst: sip, target: null, plan: null, ctx: 'flash' });
    return [human, cpu, P.trash.some(x => x.id === '26RSD02-012'), P.hand.length, O.spirits.map(s => s.cores)];`);
  assert.deepEqual(r.slice(0, 4), [true, false, true, 0]);
  assert.deepEqual(r[4], [1, 1]);
});
test('PF-07 the CPU never offers a Magic card (Punish Gate) as a summon/deploy option', async () => {
  const r = await ev(`P.reserve.n = 10; P.hand.push(BS.mkInst('26RBS01-120')); P.hand.push(BS.mkInst('P25-03'));
    return BS.summonableOpts(P).map(h => BS.CARDS[h.id].type);`);
  assert.deepEqual(r, ['Spirit']);
});
