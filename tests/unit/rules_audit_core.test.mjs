// Rules audit (owner request 2026-11-12, "audit engine and effects against the Battle Spirits rules").
// Each case drives the seat path (applyIntent / doBattle) and its expected values come from the EN Eternal manual VER.17.0 (PDF page index),
// page noted per test; nothing here is derived from the engine. Ledger: data/kb/rule-obligations.json (ids RA-*).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const main = `BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; O.cpu = true; G.active = P.key; G.turnNo = 3; G.step = 4;`;

test('RA-01 a Burst and a Mirage are each set once per turn, independently (manual p. 22)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const b1 = BS.mkInst('BS14-094'), b2 = BS.mkInst('BS14-097'), m = BS.mkInst('BS60-001');
    P.hand = [b1, b2, m]; P.reserve.n = 10;
    const one = await BS.applyIntent(P.key, { type: 'burst', uid: b1.uid });
    const two = await BS.applyIntent(P.key, { type: 'burst', uid: b2.uid });
    const mir = await BS.applyIntent(P.key, { type: 'mirage', uid: m.uid });
    return [one, two, mir, P.burst === b1, P.mirage === m];
  })()`);
  assert.deepEqual(r, [true, false, true, true, true]);
});

test('RA-02 no core, the Soul Core included, can be moved onto or off a Grandwalker Nexus (manual p. 26, p. 40)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const gw = BS.mkInst('BS44-X07'); gw.cores = 0; P.nexus = [gw]; P.reserve.soul = true;
    const onto = await BS.applyIntent(P.key, { type: 'core', op: 'soul', uid: gw.uid });
    const where = [gw.soul, P.reserve.soul];
    gw.soul = true; P.reserve.soul = false;      // a Soul Core already there (only an effect could place it) is not moved by a free move either
    const off = await BS.applyIntent(P.key, { type: 'core', op: 'unsoul', uid: gw.uid });
    return [onto, ...where, off, gw.soul];
  })()`);
  assert.deepEqual(r, [false, false, true, false, true]);
});

test('RA-03 Cores on a Grandwalker Nexus cannot pay a cost, the Soul Core included (manual p. 25)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { ${main}
    const gw = BS.mkInst('BS44-X07'); gw.cores = 2; gw.soul = true; P.nexus = [gw]; P.spirits = []; P.reserve.n = 0; P.reserve.soul = false;
    const avail = coresAvailable(P), plan = validPayPlan(P, 1, { reserve: 0, by: {}, fsoul: gw.uid });
    const got = takeCores(P, 1, null);
    return [avail, plan, got.n, got.soul, gw.cores, gw.soul];
  })()`);
  assert.deepEqual(r, [0, false, 0, false, 2, true]);
});

test('RA-04 a Nexus is deployed with 0 cores at Lv1 and the cost is paid (manual p. 20)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const n = BS.mkInst('TRAIN-N1'); P.hand = [n]; P.spirits = []; P.nexus = []; P.reserve.n = 2; P.reserve.soul = false;
    const ok = await BS.applyIntent(P.key, { type: 'summon', uid: n.uid });
    return [ok, P.nexus.includes(n), n.cores, P.reserve.n];
  })()`);
  assert.deepEqual(r, [true, true, 0, 0]);
});

test('RA-05 attack: only a refreshed Spirit, exhausted on declare; a Spirit summoned this turn may attack; none on turn 1 (manual pp. 18, 28)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    G.step = 5; O.spirits = []; O.life = 5;
    const tired = BS.mkInst('BS07-010'); tired.cores = 1; tired.exhausted = true; tired.summonedTurn = 1;
    const fresh = BS.mkInst('BS07-010'); fresh.cores = 1; fresh.summonedTurn = 3;      // summoned this turn
    P.spirits = [tired, fresh];
    const a1 = await BS.applyIntent(P.key, { type: 'attack', uid: tired.uid });
    const a2 = await BS.applyIntent(P.key, { type: 'attack', uid: fresh.uid });
    const after = [fresh.exhausted, O.life];
    BS.testSetup(); const H = BS.G, Q = H.p.player; Q.cpu = false; H.p.opponent.cpu = true; H.active = Q.key; H.turnNo = 1; H.step = 5;
    const s = BS.mkInst('BS07-010'); s.cores = 1; Q.spirits = [s];
    const t1 = await BS.applyIntent(Q.key, { type: 'attack', uid: s.uid });
    return [a1, a2, ...after, t1];
  })()`);
  assert.deepEqual(r, [false, true, true, 4, false]);
});

const battle = (aBp, bBp) => `(async () => {
  BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = true; O.cpu = false;
  const prev = BS.io.host; BS.bindHost({ ...prev, view() {}, log() {}, async decide(seat, d) { const u = d.uids && d.uids[0]; return u != null ? u : 'none'; } });
  G.active = P.key; G.turnNo = 3; G.step = 5; O.life = 5;
  const a = BS.mkInst('BS07-010'); a.cores = ${aBp === 4000 ? 3 : 1}; a.summonedTurn = 1; P.spirits = [a];
  const b = BS.mkInst('BS07-010'); b.cores = ${bBp === 4000 ? 3 : 1}; O.spirits = [b];
  try { await BS.doBattle(P.key, a); } finally { BS.bindHost(prev); }
  return [P.spirits.includes(a), O.spirits.includes(b), O.spirits.includes(b) ? b.exhausted : 'gone', O.life];
})()`;

test('RA-06 block and BP: the blocker is exhausted, lower BP is destroyed, equal BP destroys both, a blocked attack takes no Life (manual pp. 28-29)', async () => {
  const { page } = await sharedBoard();
  assert.deepEqual(await page.evaluate(battle(1000, 1000)), [false, false, 'gone', 5], 'equal BP');
  assert.deepEqual(await page.evaluate(battle(4000, 1000)), [true, false, 'gone', 5], 'attacker higher');
  assert.deepEqual(await page.evaluate(battle(1000, 4000)), [false, true, true, 5], 'blocker higher');
});

test('RA-07 Flash timing takes only Flash effects of Magic; the Main Step takes Main and Flash effects (manual pp. 13, 30)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { ${main}
    P.reserve.n = 10; P.nexus = []; O.nexus = [];
    const s = BS.mkInst('BS07-010'), t = BS.mkInst('BS07-010'); s.cores = 1; t.cores = 1; P.spirits = [s]; O.spirits = [t];      // targets for both sides
    const mainOnly = BS.mkInst('BS14-099'), flashOnly = BS.mkInst('BS01-134'), both = BS.mkInst('BS01-133'); P.hand = [mainOnly, flashOnly, both];
    return [mainOnly, flashOnly, both].map(i => [magicUsable(P, i, 'flash'), magicUsable(P, i, 'main')]);
  })()`);
  assert.deepEqual(r, [[false, true], [true, true], [true, true]]);
});
