// 2026-11-29 (Aegis function U21): the page stores an unfinished match after each action and resumes it at the same decision.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(async () => { ${body} })()`);

test('U21 a plain match is saved after an action, resumed after leaving it, and cleared when the match ends', async () => {
  const r = await run(`localStorage.removeItem(RESUME_KEY); BS.SETTINGS.speed = 'instant';
    BS.startNewGame({ seed: 5, first: 'me' }).catch(() => {});
    const keep = () => { const b = [...document.querySelectorAll('#action-modal button')].find(x => /Keep Hand/.test(x.textContent)); if (b) b.click(); };
    const until = async (f, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { keep(); if (f()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
    const up = await until(() => BS.G && BS.humanCan());
    await BS.sendIntent({ type: 'next' }); await until(() => BS.humanCan());
    const saved = !!localStorage.getItem(RESUME_KEY), card = resumeHomeHTML();
    resumeSave();      // a save at a stable open decision; the save after an action may precede the CPU's reply, which the replay recomputes
    const turn = BS.G.turnNo, hh = BS.G.hh, step = BS.G.step;
    SESSION++; clearPick(); G = null;
    const ok = await resumeGo(); const back = await until(() => BS.G && (BS.humanCan() || document.getElementById('action-modal').classList.contains('active') || !!document.querySelector('#pick-bar.active')));      // the same open question (an action or a prompt of the CPU's turn)
    return { up, saved, hasCard: /data-a="resume-go"/.test(card), ok, back, same: BS.G && BS.G.turnNo === turn && BS.G.hh === hh && BS.G.step === step };`);
  const m = JSON.stringify(r); assert.equal(r.up, true, m); assert.equal(r.saved, true, m); assert.equal(r.hasCard, true, m);
  assert.equal(r.ok, true, m); assert.equal(r.back, true, m); assert.equal(r.same, true, JSON.stringify(r));
});
test('U21 nothing is saved for the guided match, and a record of another version is dropped', async () => {
  const r = await run(`localStorage.removeItem(RESUME_KEY); TUT = { i: 0, g: BS.G, base: 0 }; const saved = resumeSave(); TUT = null;
    localStorage.setItem(RESUME_KEY, JSON.stringify({ build: '0.0.1', t: 1, turn: 2, rec: { v: 2 } }));
    const loaded = resumeLoad(), gone = localStorage.getItem(RESUME_KEY) === null; return { saved, loaded, gone };`);
  assert.deepEqual(r, { saved: false, loaded: null, gone: true });
});
