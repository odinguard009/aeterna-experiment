// v0.105.0 (M6 step 1; docs/ai/monorepo-plan.md Design 1): CPU seats answer the port too.
// The hosts reply to cpu-marked records with cpuAnswer() (packages/protocol/src/00p-protocol.js, packages/engine/src/state/05b-decide.js portAsk).
// The block decision of a CPU defender (08-battle.js askBlock) is the first converted decision: hosts answer it with the
// same cpuChooseBlock policy, so the records of the routed match are bit-identical to the inline CPU (hashes below were
// measured on the pre-change build 93bf8b7; seed 11 re-measured at v0.182.0 after card promotions changed a log line, winner and pick counts unchanged).
// v0.215.0: all six matches re-measured after the Flash Advent, Soul Magic and Revival changes of this release (pin refresh; 09-cpu.js also changed, one line so the CPU counts a Mirage Spirit in its Field scan; the cause of the shift was not bisected).
// v0.214.0: seeds 3 and 11 and both M6-02 matches re-measured after the Mitra and Soul State card promotions (winners and CPU pick counts for seeds 2, 8, 11 unchanged; seed 3 summon 8 -> 7, activate 6 -> 5).
// 2026-11-12: yellow vs mitra (seed 7) re-pinned 'fb4f22de' -> '2280fe28' after the Void gates were removed (VOID_TO_LIFE, SUMMON_SELF_PAY, VOID_TO_NEXUS_*, VOID_SPLIT_SELF_GW, LEAVE_VOID_LIFE, Rebirth Count +1: the Void is unlimited); winner unchanged, the action that shifted it was not bisected.
// 2026-11-12 (v0.233.2): seed 11 re-pinned 'player' / '15d4bfc' -> 'opponent' / '6029246d' after the Soul Core on a Grandwalker Nexus stopped paying costs (rules audit RA-03); checked: reverting only that engine change gives the old pin back.
// 2026-11-13 (PF1): all six re-pinned after '+N core' / Core Charge took cores from the Void instead of the Reserve and a Nexus' Core Charge stopped answering its own deploy (winners unchanged; seeds 3 and 11 pick counts changed with the extra cores; seed 8 summon 9 -> 8 because a Magic is no longer a summon option).
// 2026-12-24 (v0.269.0): seed 11 '95ba4830' -> 'e0457ce9' and yellow vs mitra '8b914b6' -> 'f5432e9c' after card data and exhaust / once rules were corrected from the official text (winners and pick counts unchanged; which card shifted it was not bisected).
// 2026-12-25 (v0.277.0): seed 3 '2cc3a5ce' -> '83ad9309' and yellow vs mitra 'f5432e9c' -> '6c4300ca', 'e0457ce9' -> '2ff84e9a', '16d52596' -> 'c56b3ccb' after about 200 cards were corrected from their text.
// 2026-12-25 (v671): seed 2 '1959edc4' -> 'f6399980' and seed 3 '83ad9309' -> 'b58cea1d': an Advent no longer gives Contractor Mitra a core (official rule, Neo-Core Charge); all CPU decisions identical.
// 2026-12-26 (v0.280.0): seed 3 '786e5891' -> '3b9caeee' and yellow vs mitra '6c4300ca' -> '186fe6d9': an activation that can do nothing is no longer asked (activate 10 -> 5) and Unnis (BS75-028) is used from the Trash; winners unchanged (log diff read).
// 2026-12-27 (v0.284.0): new hashes: Core Charge counts Spirits only unless a type is named, a Contract card that leaves by an opposing effect may enter Soul State (Revive follows); winners unchanged.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, firstAnswer, loadEngine } from '../../packages/engine/headless.mjs';
import { closeBrowser, openGame } from './lib/game.mjs';

after(async () => { await closeBrowser(); });

test('M6-01 CPU decisions answer the port with the unchanged CPU policy: sims stay bit-identical', async () => {
  for (const [seed, winner, hash, asks] of [
    [2, 'player', 'c11899f9', { block: 0, summon: 10, activate: 4, revive: 0, advent: 0, brave: 6, attack: 13 }],   // 2026-12-26 (seeds 2, 3): "When Attacks: BP+N" lasts one battle, cards leaving together are one event
    [3, 'player', '7273e6f5', { block: 2, summon: 13, activate: 5, revive: 1, advent: 0, brave: 6, attack: 12 }],
    [8, 'player', '12551556', { block: 2, summon: 8, activate: 4, revive: 0, advent: 0, brave: 6, attack: 12 }],   // 2026-12-25: hashes follow the corrected core charge of the Contractor Nexuses (same winners, same number of asks)
    [11, 'opponent', '2ff84e9a', { block: 2, summon: 10, activate: 3, revive: 0, advent: 0, brave: 6, attack: 9 }],
  ]) {
    const r = await playHeadless({ seed });
    assert.deepEqual(r.errors, [], 'seed ' + seed);
    assert.equal(r.winner, winner, seed);
    assert.equal(r.hash, hash, 'the routed CPU changed the match (seed ' + seed + ')');
    for (const [k, n] of Object.entries(asks)) {
      assert.equal(r.decisions.filter(d => d.cpu && d.cpuK === k).length, n, k + ' picks routed through the port (seed ' + seed + ')');
    }
  }
});

test('M6-02 a human seat vs CPU: the CPU defender block pick reaches the host as a cpu-marked record and the match is unchanged', async () => {
  for (const [deckA, deckB, seed, winner, hash, asks] of [
    ['yellow', 'mitra', 7, 'player', '19b61a80', 1],
    ['mitra', 'yellow', 10, 'opponent', 'e70e68a6', 3],
  ]) {
    const r = await playHeadless({ seed, deckA, deckB, human: true });
    const cpu = r.decisions.filter(d => d.cpu);
    assert.equal(r.winner, winner, seed + ' winner');
    assert.equal(r.hash, hash, 'the routed CPU changed the match (' + deckA + ' vs ' + deckB + ')');
    assert.ok(cpu.length >= asks, 'CPU asks reached the host (' + deckA + ' vs ' + deckB + '): ' + cpu.length);
    for (const d of cpu) assert.ok(d.kind === 'pick', 'a cpu ask must be a pick record (block or summon): ' + JSON.stringify(d));
  }
});

test('M6-03 the web host answers cpu-marked records without UI and keeps sims playable', async () => {
  const { page, errors } = await openGame('?sim=1');
  await page.evaluate(() => BS.startNewGame({ seed: 8 }));
  await page.waitForFunction(() => BS.G && BS.G.over, null, { timeout: 90000 });
  assert.deepEqual(errors, []);
  const log = await page.evaluate(() => window.__cpuDecideLog || []);
  assert.ok(log.length >= 1, 'cpu-marked records reached the web host in the sim');
  for (const d of log) assert.ok(d.kind === 'pick', 'a cpu ask must be a pick record (block or summon): ' + JSON.stringify(d));
});

test('M6-04 real-match records keep replaying: full record and an old-shape record without CPU answers', async () => {
  for (const seed of [8, 10]) {
    const r = await playHeadless({ seed, real: true, answer: firstAnswer });
    assert.deepEqual(r.errors, []);
    assert.ok(r.over);
    const rec = r.port;
    const bySeat = rec.answers.reduce((a, x) => { a[x.s] = (a[x.s] || 0) + 1; return a; }, {});
    assert.ok(bySeat.opponent >= 1, 'a CPU answer was recorded for seed ' + seed + ': ' + JSON.stringify(bySeat));
    const one = loadEngine({ sim: false }), two = loadEngine({ sim: false });
    const full = await one.runPortRecord(JSON.parse(JSON.stringify(rec)), { timeoutMs: 60000 });
    assert.ok(full.ok && full.same, 'full record replays identical (seed ' + seed + ': ' + full.reason + ')');
    const oldLike = { ...rec, answers: rec.answers.filter(x => x.s !== 'opponent') };
    const back = await two.runPortRecord(JSON.parse(JSON.stringify(oldLike)), { timeoutMs: 60000 });
    assert.ok(back.ok && back.same, 'an old-shape record (no CPU answers) replays identical via the cpuAnswer fallback (seed ' + seed + ': ' + back.reason + ')');
  }
});
