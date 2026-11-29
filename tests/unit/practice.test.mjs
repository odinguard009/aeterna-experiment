// 2026-11-29 (Aegis function U18): practice boards in Learn.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(async () => { ${body} })()`);
const idx = name => `LEARN_CHAPS.findIndex(c => c[0] === '${name}')`;

test('U18 the three practice chapters have a Practice button, the others do not', async () => {
  const r = await run(`return LEARN_CHAPS.map((c, i) => [c[0], !!practiceOf(i)]).filter(x => x[1]).map(x => x[0]);`);
  assert.deepEqual(r, ['Summoning', 'Level up', 'Attacking']);
});
test('U18 Summoning: the board opens, the goal is open until the Spirit is summoned, then the chapter is marked done', async () => {
  const r = await run(`localStorage.removeItem(LEARN_KEY); const i = ${idx('Summoning')}; const started = practiceStart(i);
    const bar0 = document.getElementById('practice-bar').textContent, view = document.getElementById('view-playmat').classList.contains('active');
    practiceTick(); const early = learnDone().includes(i);
    const inst = BS.G.p.player.hand[0]; await BS.sendIntent({ type: 'summon', uid: inst.uid }); practiceTick();
    return { started, view, bar0, early, done: learnDone().includes(i), bar1: document.getElementById('practice-bar').textContent, spirits: BS.G.p.player.spirits.length };`);
  assert.equal(r.started, true); assert.equal(r.view, true); assert.match(r.bar0, /Practice · Summoning/);
  assert.equal(r.early, false); assert.equal(r.spirits, 1); assert.equal(r.done, true); assert.match(r.bar1, /Well done/);
});
test('U18 Level up: two cores onto the Spirit reach level 2', async () => {
  const r = await run(`practiceExit(); localStorage.removeItem(LEARN_KEY); const i = ${idx('Level up')}; practiceStart(i);
    const s = BS.G.p.player.spirits[0]; const lv0 = BS.lvNo(s);
    await BS.sendIntent({ type: 'core', uid: s.uid, op: 'add' }); await BS.sendIntent({ type: 'core', uid: s.uid, op: 'add' }); practiceTick();
    return { lv0, lv: BS.lvNo(s), done: learnDone().includes(i) };`);
  assert.equal(r.lv0, 1); assert.ok(r.lv >= 2); assert.equal(r.done, true);
});
test('U18 Attacking: the goal is met when the opposing Life drops', async () => {
  const r = await run(`practiceExit(); localStorage.removeItem(LEARN_KEY); const i = ${idx('Attacking')}; practiceStart(i);
    const before = BS.G.p.opponent.life; practiceTick(); const early = learnDone().includes(i);
    BS.G.p.opponent.life = before - 1; practiceTick();
    return { early, done: learnDone().includes(i) };`);
  assert.deepEqual(r, { early: false, done: true });
});
test('U18 Exit leaves the board, removes the bar and keeps the chapter open', async () => {
  const r = await run(`localStorage.removeItem(LEARN_KEY); const i = ${idx('Summoning')}; practiceStart(i); practiceExit();
    return { bar: !!document.getElementById('practice-bar'), g: BS.G === null || BS.G === undefined, done: learnDone().includes(i), learn: document.getElementById('view-howto').classList.contains('active') };`);
  assert.deepEqual(r, { bar: false, g: true, done: false, learn: true });
});
