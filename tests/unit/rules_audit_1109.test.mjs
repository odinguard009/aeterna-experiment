// @rule ETR:turn.core-step, SJP:turn, SJP:flash, SJP:win
// 2026-11-09 owner order: gameplay audit against the current official manuals (Eternal Rule Manual Ver.17.0 EN PDF, Standard
// Comprehensive Rules Ver.1.0 JP PDF; rule numbers in docs/rules-conformance.md "Audit 2026-11-09"). Headless engine, no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quietBoard } from './lib/node_board.mjs';

test('RA-01 setup: Life 5, Reserve 3 cores + the Soul Core, Void-fed; no hand limit constant', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => { const p = newPlayer('player', 'You', false, {}); return { life: p.life, res: p.reserve.n, soul: p.reserve.soul, trash: p.trashCores.n }; })()`);
  assert.deepEqual(r, { life: 5, res: 3, soul: true, trash: 0 });
});

test('RA-02 steps: Eternal 7 steps; Standard adds the Second Main Step after the Attack Step', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`({ e: STEPS, s: STEPS_STANDARD })`);
  assert.deepEqual(r.e, ['START', 'CORE', 'DRAW', 'REFRESH', 'MAIN', 'ATTACK', 'END']);
  assert.deepEqual(r.s, ['START', 'CORE', 'DRAW', 'REFRESH', 'MAIN', 'ATTACK', 'MAIN 2', 'END']);
});

test('RA-03 first turn: no Core Step core, the Draw Step still draws, no attack (Eternal p.12 / Standard 7-3-3, 7-7-2)', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(async () => { const G = BS.G, P = G.p.player; G.turnNo = 0; const res0 = P.reserve.n, hand0 = P.hand.length;
    await beginTurn('player'); const s = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 1);
    const a = BS.mkInst(s); a.cores = 1; P.spirits.push(a); G.step = 5;
    return { turn: G.turnNo, core: P.reserve.n - res0, drew: P.hand.length - hand0, attack: await intentAttack('player', a) }; })()`);
  assert.deepEqual(r, { turn: 1, core: 0, drew: 1, attack: false });
});

test('RA-04 later turn: one core from the Void in the Core Step; Refresh returns Trash cores and refreshes cards', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(async () => { const G = BS.G, P = G.p.player; G.turnNo = 3; const s = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 1);
    const a = BS.mkInst(s); a.cores = 1; a.exhausted = true; P.spirits.push(a); P.trashCores.n = 4; const res0 = P.reserve.n;
    await beginTurn('player'); return { gain: P.reserve.n - res0, trash: P.trashCores.n, refreshed: !a.exhausted, step: G.step }; })()`);
  assert.deepEqual(r, { gain: 5, trash: 0, refreshed: true, step: 4 });
});

test('RA-05 a Spirit below its Lv1 cores is depleted; its cores and the Soul Core go to the Reserve', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => { const G = BS.G, P = G.p.player; const s = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 2);
    const a = BS.mkInst(s); a.cores = 0; a.soul = true; P.spirits.push(a); P.reserve.soul = false; const res0 = P.reserve.n; checkDepletion(P);
    return { gone: !P.spirits.includes(a), trash: P.trash.some(x => x === a), res: P.reserve.n - res0, soul: P.reserve.soul }; })()`);
  assert.deepEqual(r, { gone: true, trash: true, res: 0, soul: true });
});

test('RA-06 deck out loses only at the start of the turn of the player with 0 cards', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(async () => { const G = BS.G, P = G.p.player; P.deck = []; const k = draw(P, 1); const midOver = !!G.over; G.turnNo = 4; await beginTurn('player'); return { k, midOver, over: G.over, winner: G.winner }; })()`);
  assert.deepEqual(r, { k: 0, midOver: false, over: true, winner: 'opponent' });
});

test('RA-07 Flash Timing: the defender gets the first right; the loop guard allows long Flash exchanges', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(() => ({ cap: FLASH_PLAY_CAP, first: /const order = \\[other\\(attKey\\), attKey\\]/.test(flashTiming.toString()) }))()`);
  assert.ok(r.cap >= 30); assert.equal(r.first, true);
});
