// BRAVE-IMAGINE slice 1 (rules revision G.cpuRev 4): an Imagine Brave combines with a Left and a Right Spirit as one shared instance,
// never exhausts, can't attack or block in Spirit form, and stays on the other side when one host leaves or separates.
// Rule note: docs/mechanics/imagine-brave.md. Old records (cpuRev 3 or less) keep the plain Brave behaviour.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

let g;
const FIX = [
  { id: 'K-IS1', name: 'Left Lizard', type: 'Spirit', color: 'red', cost: 3, symbols: 1, levels: [{ cores: 1, bp: 2000 }] },
  { id: 'K-IS2', name: 'Right Lizard', type: 'Spirit', color: 'red', cost: 3, symbols: 1, levels: [{ cores: 1, bp: 1000 }] },
  { id: 'K-IMG', name: 'Dream Imagine', type: 'Brave', color: 'red', cost: 3, symbols: 1, families: ['Imagine'], levels: [{ cores: 0, bp: 3000 }], brave: { bp: 3000, costGe: 3 } },
];
before(async () => {
  g = await openGame('');
  const r = await g.page.evaluate(fix => BS.importCards(JSON.stringify(fix)), FIX);
  assert.equal(r.ok, FIX.length, JSON.stringify(r));
});
after(async () => { await g.page.close(); await closeBrowser(); });
const PRE = `BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent;
  P.cpu = true; O.cpu = true; G.evQ = []; G.burstQ = []; for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.trash = []; q.hand = []; q.reserve.n = 10; }
  const sp = (id, q = P, n = 1) => { const i = BS.mkInst(id); i.cores = n; q.spirits.push(i); return i; };`;
const ev = body => g.page.evaluate(`(async () => { ${PRE}\n${body} })()`);

test('I1 an Imagine Brave combines with a second Spirit as the same card; each host gets its BP+ and a side', async () => {
  const r = await ev(`G.cpuRev = 4; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('K-IMG', P, 0);
    BS.combineBrave(P, b, a); const free = BS.imagineFree(P, a), T = BS.braveTargets(P, b).map(x => x.uid);
    BS.combineBrave(P, b, c);
    return { free, T: T.includes(c.uid) && !T.includes(a.uid), same: a.brave === b && c.brave === b, sides: a.braveSide + c.braveSide, bp: [BS.bpOf(a), BS.bpOf(c)], inField: P.spirits.includes(b), freeAfter: BS.imagineFree(P, a), hosts: BS.braveHosts(P, b).length };`);
  assert.deepEqual(r, { free: true, T: true, same: true, sides: 'LR', bp: [5000, 4000], inField: false, freeAfter: false, hosts: 2 });
});
test('I1n a plain Brave (or an old record) never offers a free side', async () => {
  const r = await ev(`G.cpuRev = 3; const a = sp('K-IS1'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a); const old = BS.imagineFree(P, a); G.cpuRev = 4; return { old };`);
  assert.deepEqual(r, { old: false });
});
test('I2 an Imagine Brave never exhausts and cannot attack or block in Spirit form; an old record keeps the plain rules', async () => {
  const r = await ev(`const out = []; for (const rev of [4, 3]) { G.cpuRev = rev; P.spirits = []; const b = sp('K-IMG', P, 0); b.exhausted = true; const ex = b.exhausted; b.exhausted = false;
      out.push([rev, ex, BS.cantAttack ? null : null, BS.canBlockState(P, b), BS.lvIndex(b)]); } G.cpuRev = 4; return out;`);
  assert.deepEqual(r, [[4, false, null, false, 0], [3, true, null, true, 0]]);
  const a = await ev(`G.cpuRev = 4; G.active = 'player'; const b = sp('K-IMG', P, 0); const x = BS.cpuAttackChoice(P); return x ? x.uid === b.uid : false;`);
  assert.equal(a, false, 'the CPU never picks a Spirit-form Imagine Brave to attack');
});
test('I3 one host leaves or separates: the Imagine Brave stays on the other host, takes no cores and does not follow', async () => {
  const r = await ev(`G.cpuRev = 4; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a); BS.combineBrave(P, b, c);
    const res0 = P.reserve.n; BS.removeSpirit(P, a, 'destroyed', true);
    const afterLeave = { onC: c.brave === b, inTrash: P.trash.includes(b), inField: P.spirits.includes(b), cores: P.reserve.n - res0 };
    const d = sp('K-IS1'); BS.combineBrave(P, b, d); const can = BS.canSeparate(P, d); BS.separateBrave(P, d);
    return { afterLeave, can, sep: [d.brave, c.brave === b, P.spirits.includes(b)] };`);
  assert.deepEqual(r, { afterLeave: { onC: true, inTrash: false, inField: false, cores: 1 }, can: true, sep: [null, true, false] });
});
test('I3n the last host leaving still follows the plain Brave leave rules', async () => {
  const r = await ev(`G.cpuRev = 4; const a = sp('K-IS1'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a); BS.removeSpirit(P, a, 'destroyed', true);
    return { stays: P.spirits.includes(b), cores: b.cores };`);
  assert.deepEqual(r, { stays: true, cores: 0 });
});
test('I4 the CPU fills the free side of its Imagine Brave in the Main Step', async () => {
  const r = await ev(`G.cpuRev = 4; G.active = 'player'; const a = sp('K-IS1'), c = sp('K-IS2'), b = sp('K-IMG', P, 0); BS.combineBrave(P, b, a);
    await BS.cpuBrave(P); return { both: a.brave === b && c.brave === b };`);
  assert.deepEqual(r, { both: true });
});
