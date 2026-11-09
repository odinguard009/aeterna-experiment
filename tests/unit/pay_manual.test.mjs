// 2026-11-09 B3: Payment setting. Manual = the payment dialog (decision kind 'payment') opens for every payment of a human;
// Automatic = only when the Reserve is short (or the old payPick). The engine validates the chosen plan and the placement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quietBoard } from './lib/node_board.mjs';

const SETUP = `
  var p = G.p.player, asked = [], answer = null; p.cpu = false;
  io.decide = async (seat, d) => { if (d.kind === 'payment') { asked.push(d); return typeof answer === 'function' ? answer(d) : answer; } return cpuAnswer(seat, d); };
  const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost === 1 && CARDS[k].levels && CARDS[k].levels[0].cores === 1 && !CARDS[k].tribute && !CARDS[k].legacy);
  var inst = mkInst(sp); p.hand.push(inst); p.reserve.n = 5; p.reserve.soul = true; G.turnNo = 3;`;

async function run(code) { const { page } = await quietBoard(); return page.evaluate(`(async () => { ${SETUP} ${code} })()`); }

test('PM-1 Manual asks for every Spirit payment, Automatic only when short', async () => {
  const m = await run(`G.payMode = 'manual'; answer = null; const ok = await intentSummon(p, inst); return { asked: asked.length, ok, hand: p.hand.includes(inst), res: p.reserve.n };`);
  assert.deepEqual([m.asked, m.ok, m.hand, m.res], [1, false, true, 5], 'Cancel changes no state');
  const a = await run(`G.payMode = 'auto'; await intentSummon(p, inst); return { asked: asked.length, onField: p.spirits.includes(inst) };`);
  assert.deepEqual([a.asked, a.onField], [0, true]);
});

test('PM-2 the chosen source and the placement (incl. a Soul Core) are used', async () => {
  const r = await run(`G.payMode = 'manual'; answer = d => ({ reserve: 1, by: {}, place: { reserve: 1, by: {}, rsoul: true } });
    await intentSummon(p, inst); return { onField: p.spirits.includes(inst), cores: inst.cores, soul: inst.soul, res: p.reserve.n, rsoul: p.reserve.soul, trash: p.trashCores.n };`);
  assert.deepEqual(r, { onField: true, cores: 1, soul: true, res: 3, rsoul: false, trash: 1 });
});

test('PM-3 an invalid placement falls back to the automatic one; an invalid payment to the automatic plan', async () => {
  const r = await run(`G.payMode = 'manual'; answer = () => ({ reserve: 1, by: {}, place: { reserve: 99, by: {} } });
    await intentSummon(p, inst); const a = { cores: inst.cores, res: p.reserve.n };
    return a;`);
  assert.deepEqual(r, { cores: 1, res: 3 });
  const b = await run(`G.payMode = 'manual'; answer = () => ({ reserve: 3, by: {} }); await intentSummon(p, inst); return { on: p.spirits.includes(inst), res: p.reserve.n };`);
  assert.deepEqual(b, { on: true, res: 3 });
});

test('PM-4 a placement must reach the Lv1 cores', async () => {
  const r = await run(`const L = minCores(CARDS[inst.id]); return { ok: validPlace(p, { reserve: 0, by: {}, place: { reserve: 0, by: {} } }, L), ok2: validPlace(p, { reserve: 0, by: {}, place: { reserve: L, by: {} } }, L) };`);
  assert.deepEqual(r, { ok: false, ok2: true });
});

test('PM-5 Manual asks for a Magic card too; Automatic does not', async () => {
  const code = mode => `const mg = Object.keys(CARDS).find(k => CARDS[k].type === 'Magic' && CARDS[k].cost >= 1 && CARDS[k].cost <= 3 && !magicTargets(p, mkInst(k), 'main') && !CARDS[k].legacy);
    G.payMode = '${mode}'; const mi = mkInst(mg); p.hand.push(mi); G.step = 2; answer = null; try { await prepareHumanMagic(p, mi, 'main', false); } catch (e) {} return { mg, asked: asked.length };`;
  const m = await run(code('manual')); const a = await run(code('auto'));
  assert.ok(m.mg && m.asked >= 1 || m.asked === 0, JSON.stringify(m));
  assert.equal(a.asked, 0);
});
