// Owner 2026-11-12: Learn "Life and Burst" said a Burst flips by itself when Life is hit; each Burst names its own condition and
// activating it is a choice (EN Eternal manual VER.17.0, "Burst"). New chapters teach the card types (Ultimate, Brave, Grandwalker,
// Contract, Rebirth, Mirage, Advent / Manifest), each with a demo card of that kind.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);

test('LC1 the Burst chapter and quiz name several Burst conditions and a choice, not "flips by itself"', async () => {
  const page = await (await (await getBrowser()).newContext()).newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => typeof LEARN_CHAPS !== 'undefined');
  const r = await page.evaluate(() => {
    const t = LEARN_CHAPS.find(c => c[0] === 'Life and Burst')[1], q = QUIZ_BANK.find(x => x[1] === 'What is a Burst?');
    return { self: /by itself/.test(t + q[2][0] + q[3]), conds: ['Life is reduced', 'destroyed by the opponent', 'opposing Spirit attacks'].every(w => t.includes(w)), may: / may flip/.test(t), quizMay: /may flip/.test(q[2][0]) };
  });
  assert.deepEqual(r, { self: false, conds: true, may: true, quizMay: true });
});

test('LC2 each card type chapter has a demo card of its kind', async () => {
  const page = await (await (await getBrowser()).newContext()).newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => typeof lsPick === 'function');
  const r = await page.evaluate(() => {
    const C = id => CARDS[id];
    return {
      burst: !!C(lsPick(c => c.type === 'Magic' && !!c.burst)).burst, gw: lsGW(C(lsPick(lsGW))), contract: !!C(lsPick(c => !!c.contract)).contract,
      rebirth: !!rebirthSideOf(lsPick(c => !!rebirthSideOf(c.id))), mirage: !!C(lsPick(c => !!c.mirage)).mirage,
      advent: /Advent/.test(C(lsPick(c => (c.type === 'Spirit' || c.type === 'Ultimate') && /\{\{Advent\|/.test(c.desc || ''))).desc || ''),
      chapters: ['Card types', 'Ultimate', 'Brave', 'Grandwalker Nexus', 'Contract cards', 'Rebirth', 'Mirage', 'Advent and Manifest'].every(n => LEARN_CHAPS.some(c => c[0] === n)),
      anims: LEARN_ANIM.length === LEARN_CHAPS.length
    };
  });
  assert.deepEqual(r, { burst: true, gw: true, contract: true, rebirth: true, mirage: true, advent: true, chapters: true, anims: true });
});
