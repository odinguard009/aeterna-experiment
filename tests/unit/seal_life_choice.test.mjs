// PF5.5 SEAL-48 (2026-11-13): while Sealed a human chooses which Life core leaves (Eternal manual p.49, Soul Core FAQ Q3):
// a normal core (the Seal stays) or the Soul Core (the Seal ends). The CPU keeps the engine default: normal cores first.
// Async Life losses (battle, Life-to-Spirit moves, Soul Core to the Void) ask; sync paths keep the default (rule-obligations SEAL-48).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quietBoard } from './lib/node_board.mjs';

const SETUP = `
  var p = G.p.player, asked = [], answer = 'normal'; p.cpu = false; p.life = 3; p.reserve.n = 5; p.reserve.soul = true; soulToLife(p, 'reserve');
  io.decide = async (seat, d) => { if (d.kind === 'choice' && /Sealed/.test(d.title || '')) { asked.push(d); return answer; } return cpuAnswer(seat, d); };`;
async function run(code) { const { page } = await quietBoard(); return page.evaluate(`(async () => { ${SETUP} ${code} })()`); }

test('SLC-1 a Sealed human who picks the Soul Core loses it first: the Seal ends', async () => {
  const r = await run(`answer = 'soul'; const n = await lifeTakeAsk(p, 1, 'reserve'); return [n, asked.length, p.life, p.lifeSoul, p.reserve.soul];`);
  assert.deepEqual(r, [1, 1, 3, false, true]);
});
test('SLC-2 picking a normal core keeps the Seal (negative case)', async () => {
  const r = await run(`const n = await lifeTakeAsk(p, 1, 'reserve'); return [n, asked.length, p.life, p.lifeSoul, p.reserve.soul];`);
  assert.deepEqual(r, [1, 1, 3, true, false]);
});
test('SLC-3 the CPU is not asked and keeps normal cores first; no question when every Life core leaves', async () => {
  const r = await run(`p.cpu = true; await lifeTakeAsk(p, 1, 'reserve'); const a = [asked.length, p.lifeSoul]; p.cpu = false;
    await lifeTakeAsk(p, p.life, 'reserve'); return a.concat([asked.length, p.life, p.lifeSoul]);`);
  assert.deepEqual(r, [0, true, 0, 0, false]);
});
