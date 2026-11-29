// 2026-11-29 (Aegis function U24): an empty Attack Step is ended for the player when the setting is On.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });

const setup = (on, spirit) => g.page.evaluate(([on, spirit]) => {
  BS.testSetup(); if (on) BS.SETTINGS.autoSkip = 'on'; else delete BS.SETTINGS.autoSkip;
  const G = BS.G, P = G.p.player; P.spirits = []; P.hand = [];
  if (spirit) { const i = BS.mkInst('BS76-001'); i.cores = 1; P.spirits.push(i); }
  G.turnNo = 3; switchView('view-playmat'); BS.setStep(5); BS.render();
}, [on, spirit]);
const step = () => g.page.evaluate(() => BS.G.step);

test('U24 On and no Spirit can attack: the Attack Step is ended', async () => {
  await setup(true, false); await g.page.waitForTimeout(2600);
  assert.notEqual(await step(), 5);
});
test('U24 On but a Spirit can attack: the step stays open', async () => {
  await setup(true, true); await g.page.waitForTimeout(2600);
  assert.equal(await step(), 5);
});
test('U24 Off (the default): the step stays open even with nothing to attack with', async () => {
  await setup(false, false); await g.page.waitForTimeout(2600);
  assert.equal(await step(), 5);
});
