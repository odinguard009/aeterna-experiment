// 2026-11-15 card-input trial (PF8 S5): KF-12 and SD22-004 completed with existing actions only.
// KF-12 Main: DESTROY_EVERY bpLe 4000 (both sides); Flash: BP_PLUS 4000. SD22-004: High Speed; LV2 (When Destroyed) if you control an Ultimate, Void -> Reserve 1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

let g;
before(async () => { g = await openGame(''); });
after(async () => { if (g) await g.page.close(); await closeBrowser(); });
const PRE = `BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent; G.active = P.key;
  P.cpu = true; O.cpu = true; for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.soulState = []; q.burst = null; q.mirage = null; q.count = 0; q.trash = []; q.hand = []; q.reserve.n = 10; q.onceUsed = {}; q.life = 3; }
  const sp = (id, q = P, n = 1) => { const i = BS.mkInst(id); i.cores = n; q.spirits.push(i); return i; };
  const vanilla = bp => Object.values(BS.CARDS).find(k => k.type === 'Spirit' && !(k.effects || []).length && k.levels && k.levels[0] && k.levels[0].bp === bp && k.levels[0].cores === 1).id;`;
const ev = body => g.page.evaluate(`(async () => { ${PRE}\n${body} })()`);

test('LKT-01 KF-12 Main destroys every 4000 BP or less Spirit on both sides, a 5000 BP one stays', async () => {
  const r = await ev(`const a = sp(vanilla(3000), P), b = sp(vanilla(4000), O), c = sp(vanilla(5000), O);
    const m = BS.mkInst('KF-12'); P.hand.push(m); await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'main', free: true });
    return [P.spirits.includes(a), O.spirits.includes(b), O.spirits.includes(c)];`);
  assert.deepEqual(r, [false, false, true]);
});

test('LKT-01b KF-12 Flash gives the target Spirit +4000 BP this turn; the Main half does not run', async () => {
  const r = await ev(`const a = sp(vanilla(3000), P), b0 = BS.bpOf(a);
    const m = BS.mkInst('KF-12'); P.hand.push(m); await BS.castMagic(P, { inst: m, target: a, plan: null, ctx: 'flash', free: true });
    return [P.spirits.includes(a), BS.bpOf(a) - b0];`);
  assert.deepEqual(r, [true, 4000]);
});

test('LKT-02 SD22-004 is High Speed; LV2 destroyed with an Ultimate returns a Void core to the Reserve, without one it does not', async () => {
  const r = await ev(`const one = async ult => { P.spirits = []; P.reserve.n = 0; if (ult) sp('BS48-065', P); const s = sp('SD22-004', P, 2);
      BS.removeSpirit(P, s, 'destroyed', true); await BS.flushBursts(); return P.reserve.n; };
    return [!!BS.CARDS['SD22-004'].highSpeed, await one(true), await one(false)];`);
  assert.equal(r[0], true);
  assert.equal(r[2], 2, 'without an Ultimate: only the Spirit\'s own 2 cores come back');
  assert.equal(r[1], 3, 'with an Ultimate: one more core from the Void');
});
