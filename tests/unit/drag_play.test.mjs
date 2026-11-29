// 2026-11-29 (Aegis function U2): drag a hand card upward to play it. Real pointer events in the built page.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });

const setup = (cores, setting, id = 'BS76-001') => g.page.evaluate(([c, s, id]) => {
  BS.testSetup(); if (s) BS.SETTINGS.dragPlay = s; else delete BS.SETTINGS.dragPlay;
  const P = BS.G.p.player; P.hand = [BS.mkInst(id)]; P.spirits = []; P.reserve.n = c;
  switchView('view-playmat'); BS.render();
}, [cores, setting, id]);
const state = () => g.page.evaluate(() => ({ hand: BS.G.p.player.hand.length, spirits: BS.G.p.player.spirits.length, menu: !!document.querySelector('#action-modal.active') }));
async function drag(dy, dx = 0) {
  const p = g.page, el = await p.waitForSelector('.hand-area [data-a="hand"]'), b = await el.boundingBox();
  const x = b.x + b.width / 2, y = b.y + Math.min(40, b.height / 2);
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400);
}

test('U2 drag up 120 px plays an affordable Spirit with no menu', async () => {
  await setup(5); await drag(-120);
  assert.deepEqual(await state(), { hand: 0, spirits: 1, menu: false });
});
test('U2 a short drag (30 px) plays nothing and opens no menu', async () => {
  await setup(5); await drag(-30);
  assert.deepEqual(await state(), { hand: 1, spirits: 0, menu: false });
});
test('U2 a sideways drag plays nothing (it scrolls the hand)', async () => {
  await setup(5); await drag(-20, 200);
  assert.deepEqual(await state(), { hand: 1, spirits: 0, menu: false });
});
test('U2 a card that cannot be played opens the usual menu instead of playing', async () => {
  await setup(0, null, 'BS75-X02'); await drag(-120);
  const s = await state(); assert.equal(s.spirits, 0); assert.equal(s.menu, true);
});
test('U2 Settings > Drag to play = Off: the drag does nothing; a tap still opens the menu', async () => {
  await setup(5, 'off'); await drag(-120);
  const s = await state(); assert.equal(s.spirits, 0); assert.equal(s.hand, 1);   // (the release over the same card may count as a click and open the menu; only "not played" matters)
  await setup(5, 'off');
  await g.page.click('.hand-area [data-a="hand"]'); await g.page.waitForTimeout(300);
  assert.equal((await state()).menu, true);
});

test('U6 the hand menu shows what the Reserve would be after paying (only when the Reserve can pay)', async () => {
  await setup(5, 'off', 'BS75-X02');                       // 9000 BP card: cost is above 0
  const cost = await g.page.evaluate(() => BS.effCost(BS.G.p.player, BS.CARDS['BS75-X02']));
  await g.page.evaluate(() => { BS.G.p.player.reserve.n = 20; BS.render(); });
  await g.page.click('.hand-area [data-a="hand"]'); await g.page.waitForTimeout(300);
  const t = await g.page.evaluate(() => document.querySelector('#action-modal .fx-pay')?.textContent || '');
  assert.match(t, new RegExp(`You pay ${cost} .*Reserve 20 → ${20 - cost} if paid from it`));
  await g.page.evaluate(() => { closeModal(null); BS.G.p.player.reserve.n = 0; BS.render(); });
  await g.page.click('.hand-area [data-a="hand"]'); await g.page.waitForTimeout(300);
  const t2 = await g.page.evaluate(() => document.querySelector('#action-modal .fx-pay')?.textContent || '');
  assert.ok(!/Reserve \d+ →/.test(t2), 'no preview when the Reserve is short: ' + t2);
});
