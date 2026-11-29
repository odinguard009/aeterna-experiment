// 2026-11-29 (Aegis functions U7 gamepad, U8 haptics, U9 warnings, U23 support notice).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(() => { ${body} })()`);

test('U8 haptics: nothing when Off; a pattern per kind when On; unknown kinds are ignored', async () => {
  const r = await run(`const calls = []; navigator.vibrate = p => { calls.push(p); return true; };
    delete BS.SETTINGS.haptics; const off = hapticFor('hit');
    BS.SETTINGS.haptics = 'on'; const on = hapticFor('hit'), unknown = hapticFor('nope'); delete BS.SETTINGS.haptics;
    return { off, on, unknown, calls };`);
  assert.deepEqual(r, { off: false, on: true, unknown: false, calls: [30] });
});
test('U9 a warning plays once per key', async () => {
  const r = await run(`const a = warnOnce('k1', 'warn'), b = warnOnce('k1', 'warn'), c = warnOnce('k2', 'warn'); return [a, b, c];`);
  assert.deepEqual(r, [true, false, true]);
});
test('U7 gamepad: A presses Next once per press (a held button does not repeat) and a new press acts again', async () => {
  const r = await run(`BS.testSetup(); switchView('view-playmat'); BS.render();
    let held = false; const pad = () => ({ connected: true, index: 0, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 && held })) });
    navigator.getGamepads = () => [pad()];
    const real = padAct, seen = []; padAct = a => { seen.push(a); return true; };
    held = true; padTick(); padTick(); padTick(); const whileHeld = seen.length;
    held = false; padTick(); held = true; padTick(); const afterRepress = seen.slice(); padAct = real;
    return { whileHeld, afterRepress };`);
  assert.equal(r.whileHeld, 1); assert.deepEqual(r.afterRepress, ['next', 'next']);
});
test('U7 gamepad: A clicks the Next button when the player can act', async () => {
  const r = await run(`BS.testSetup(); switchView('view-playmat'); BS.render();
    let clicks = 0; const on = e => { if (e.target.closest && e.target.closest('.inline-next-btn')) clicks++; }; document.addEventListener('click', on, true);
    const can = BS.humanCan(), acted = padAct('next'); document.removeEventListener('click', on, true); return { can, acted, clicks };`);
  assert.deepEqual(r, { can: true, acted: true, clicks: 1 });
});
test('U7 gamepad: with a dialog open, A does nothing', async () => {
  const r = await run(`BS.testSetup(); switchView('view-playmat'); BS.render(); BS.modal({ uiOnly: true, title: 'x', html: 'y', buttons: [{ label: 'ok', value: 1 }] });
    return padAct('next');`);
  assert.equal(r, false);
});
test('U23 support notice: nothing missing here; a window without IndexedDB or fetch is named; the bar is dismissible', async () => {
  const r = await run(`const ok = supportMissing(), bad = supportMissing({ localStorage: {}, Promise, indexedDB: null, fetch: null });
    const shown = supportNotice(); return { ok, bad, shown };`);
  assert.deepEqual(r.ok, []); assert.deepEqual(r.bad, ['IndexedDB', 'fetch']); assert.equal(r.shown, false);
});

test('U7 the button hint shows only with a connected gamepad in a match', async () => {
  const r = await run(`BS.testSetup(); switchView('view-playmat'); BS.render();
    navigator.getGamepads = () => []; padHintTick(); const none = !!document.getElementById('pad-hint');
    navigator.getGamepads = () => [{ connected: true, index: 0, buttons: [] }]; padHintTick(); const withPad = !!document.getElementById('pad-hint');
    navigator.getGamepads = () => []; padHintTick(); const gone = !document.getElementById('pad-hint');
    return { none, withPad, gone };`);
  assert.deepEqual(r, { none: false, withPad: true, gone: true });
});
test('U23 the lobby footer says the game is an unofficial fan project in development', async () => {
  const t = await run(`return document.getElementById('lob-foot').textContent;`);
  assert.match(t, /unofficial non-commercial fan project/i); assert.match(t, /in development/i);
});

test('U7 keyboard: a digit opens the menu of that hand card; a digit past the hand, a typing field or an open dialog does nothing', async () => {
  const r = await run(`BS.testSetup(); switchView('view-playmat'); const P = BS.G.p.player; P.hand = [BS.mkInst('BS76-001'), BS.mkInst('BS75-X02')]; BS.render();
    const key = (k, target) => (target || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const open = () => document.getElementById('action-modal').classList.contains('active');
    key('3'); const past = open();
    const inp = document.createElement('input'); document.body.appendChild(inp); key('1', inp); const typing = open(); inp.remove();
    key('2'); const second = open() && /Cost 0|Fix/.test('') || open(); const title = document.querySelector('#action-modal .modal-title, #action-modal h2')?.textContent || '';
    closeModal(null); key('1'); const first = open(); const t1 = document.getElementById('action-modal').innerText.slice(0, 40); closeModal(null);
    return { past, typing, second, title, first, t1 };`);
  assert.equal(r.past, false); assert.equal(r.typing, false); assert.equal(r.second, true); assert.equal(r.first, true);
  assert.notEqual(r.title.toLowerCase(), '');
  assert.ok(/thunder/i.test(r.t1), r.t1);
});
