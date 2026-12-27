// v0.284.0: a Magic put onto the Field (Vision, Driver, songs) lies in the Nexus row of its owner, can be tapped, and its Field effect works from there.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

/*AFTER*/after(closeBrowser);

for (const [w, h, name] of [[1366, 768, 'PC'], [390, 844, 'phone']]) test(`FM-1 ${name}: both players' Field Magic is drawn; the own one offers its effect, no cores; after its use it is gone`, async () => {
  const { page, errors } = await openGame(); await page.setViewportSize({ width: w, height: h });
  const r = await page.evaluate(async () => {
    BS.testSetup(); const P = G.p.player, O = G.p.opponent; P.cpu = false; switchView('view-playmat');
    const m = mkInst('BS65-082'); P.fieldMag = [m]; O.fieldMag = [mkInst('CB17-075')]; const s = mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].levels[0].bp === 3000)); s.cores = 1; O.spirits = [s]; render();
    const at = (k, u) => document.querySelectorAll(`#app [data-a="field"][data-v="${k}:magic:${u}"]`).length, out = [at('player', m.uid), at('opponent', O.fieldMag[0].uid)];
    openFieldModal('player', 'magic', m.uid); await new Promise(r => setTimeout(r, 60)); const t = document.querySelector('.modal, #modal, [role=dialog]:not([hidden])'); const txt = [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent);
    out.push(txt.some(x => /Card Info/.test(x)), txt.some(x => /Core \(from Reserve\)/.test(x))); closeModal(null); P.fieldMag = []; render(); out.push(at('player', m.uid)); return out;
  });
  assert.deepEqual(r, [1, 1, true, false, 0]); assert.deepEqual(errors, []); await page.close();
});

test('FM-2 face-down cards under a Spirit, a Barrier and a Draw Lock are told on the board; without them nothing is shown', async () => {
  const { page, errors } = await openGame(); await page.setViewportSize({ width: 1366, height: 768 });
  const r = await page.evaluate(() => {
    BS.testSetup(); const P = G.p.player; P.cpu = false; switchView('view-playmat'); const ids = Object.keys(CARDS).filter(k => CARDS[k].type === 'Spirit').slice(0, 4), s = mkInst(ids[0]); s.cores = 1; P.spirits = [s];
    const see = () => [document.querySelectorAll('#app .stack-badge.fd').length, /Barrier 2/.test(document.querySelector('#app').textContent), /1 face-up/.test(document.querySelector('#app').textContent), boardSnapshot("opponent").p.player.spirits[0].fd || 0];
    render(); const none = see(); s.fd = [mkInst(ids[1]), mkInst(ids[2])]; P.barrier = [mkInst(ids[1]), mkInst(ids[2])]; P.deckUp = [mkInst(ids[3])]; render(); return [none, see()];
  });
  assert.deepEqual(r, [[0, false, false, 0], [1, true, true, 2]]); assert.deepEqual(errors, []); await page.close();
});
