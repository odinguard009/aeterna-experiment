/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis functions U7, U8, U9, U23): COMFORT. Display and input only; the rules and the port record are untouched.
   U8 HAPTICS: Settings > Haptics (Off by default): a short vibration on a hit, a destroyed Spirit, the end of the match and the low-time warning, where the
      browser has navigator.vibrate (Android Chrome; iOS Safari has none, so nothing happens there).
   U9 WARNINGS: a short warning tone when your turn timer or match clock reaches its last seconds (plays only with Sound on) and a chime when it becomes
      your turn while the tab is hidden.
   U7 KEYBOARD: the keys 1-9 open the menu of the nth hand card.
   U7 GAMEPAD: a connected gamepad drives the match: A = Next, B = close a dialog, X = take back, Y = game log, Start = Settings (standard mapping).
   U23 SUPPORT NOTICE: a dismissible bar when the browser lacks something the game needs (localStorage, IndexedDB, Promise, fetch, AudioContext is optional);
      the lobby footer also says the game is an unofficial fan project still in development (static text, not an overlay).
   --------------------------------------------------------------------- */
const HAPTIC_PATTERN = { hit: 30, destroy: [40, 30, 40], win: [60, 40, 60, 40, 120], lose: [200], warn: [30, 60, 30], turn: 50 };
function hapticFor(kind) {
  if (SETTINGS.haptics !== 'on' || SIM || !HAPTIC_PATTERN[kind]) return false;
  try { return !!(navigator.vibrate && navigator.vibrate(HAPTIC_PATTERN[kind])); } catch (e) { return false; }
}
/** one warning per key (turn / clock) so a countdown does not repeat itself */
const WARNED = {};
function warnOnce(key, kind) { if (WARNED[key]) return false; WARNED[key] = true; if (SETTINGS.sound) sfx(kind); hapticFor(kind); return true; }
let ATTN = { turn: -1 };
function attentionTick() {
  if (!G || G.over || G.watch || SIM || !document.hidden || G.active !== 'player' || ATTN.turn === G.turnNo) return;
  ATTN.turn = G.turnNo; if (SETTINGS.sound) sfx('turn'); hapticFor('turn');
}
setInterval(() => { try { attentionTick(); } catch (e) { /* optional */ } }, 1000);

/* gamepad: buttons are read on a 120 ms poll; each press acts once (edge), a held button does not repeat */
const PAD_MAP = { 0: 'next', 1: 'close', 2: 'takeback', 3: 'log', 9: 'options' };
let PAD_DOWN = {};
function padAct(a) {
  if (!G || !$('view-playmat').classList.contains('active')) return false;
  const modalOpen = $('action-modal').classList.contains('active');
  if (a === 'close') { if (modalOpen) { closeModal(null); return true; } return false; }
  if (modalOpen) return false;
  if (a === 'next') { if (PICK || PEEK) return false; const b = /** @type {HTMLButtonElement|null} */ (dq('.inline-next-btn')); if (b && !b.disabled && humanCan()) { b.click(); return true; } return false; }
  if (a === 'takeback') { if (typeof uiTakeBack === 'function' && humanCan()) { uiTakeBack(); return true; } return false; }
  if (a === 'log') { toggleLog(); return true; }
  if (a === 'options') { const b = /** @type {HTMLElement|null} */ (dq('[data-a="options"]')); if (b) { b.click(); return true; } }
  return false;
}
function padTick() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let used = false;
  for (const pad of pads) { if (!pad || !pad.connected) continue; for (const k of Object.keys(PAD_MAP)) { const down = !!(pad.buttons[k] && pad.buttons[k].pressed), id = pad.index + ':' + k; if (down && !PAD_DOWN[id]) { PAD_DOWN[id] = true; if (padAct(PAD_MAP[k])) used = true; } else if (!down) PAD_DOWN[id] = false; } }
  return used;
}
setInterval(() => { try { padTick(); } catch (e) { /* optional */ } }, 120);

/** the features the game needs that this browser lacks (names), given a window-like object */
function supportMissing(w) {
  const miss = []; w = w || window;
  try { if (!w.localStorage) miss.push('local storage'); } catch (e) { miss.push('local storage'); }
  if (!w.indexedDB) miss.push('IndexedDB');
  if (typeof w.Promise !== 'function') miss.push('Promise');
  if (typeof w.fetch !== 'function') miss.push('fetch');
  return miss;
}
function supportNotice() {
  const miss = supportMissing(); if (!miss.length || $('support-bar')) return false;
  const bar = document.createElement('div'); bar.id = 'support-bar'; bar.setAttribute('role', 'status');
  bar.innerHTML = `<span>This browser lacks ${esc(miss.join(', '))}; saved decks, images or history may not work. Use a current Chrome, Edge, Firefox or Safari.</span><button type="button" aria-label="Dismiss">×</button>`;
  /** @type {HTMLElement} */ (bar.querySelector('button')).onclick = () => bar.remove();
  document.body.appendChild(bar); return true;
}
setTimeout(() => { try { supportNotice(); } catch (e) { /* optional */ } }, 800);

/* U7 on-screen prompts: while a gamepad is connected and a match is open, a small chip shows what the buttons do */
function padHintTick() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [], on = Array.from(pads || []).some(p => p && p.connected) && !!G && !G.over && $('view-playmat').classList.contains('active');
  /** @type {any} */ let el = $('pad-hint');
  if (!on) { if (el) el.remove(); return false; }
  if (!el) { el = document.createElement('div'); el.id = 'pad-hint'; el.setAttribute('aria-hidden', 'true'); el.textContent = 'A Next · B Close · X Undo · Y Log · Start Settings'; document.body.appendChild(el); }
  return true;
}
setInterval(() => { try { padHintTick(); } catch (e) { /* optional */ } }, 1000);

/* U7 keyboard: in a match, the keys 1-9 open the menu of the nth card in your hand (the same menu a tap opens; a drag-free way to play from the keyboard) */
function handKeyOpen(n) {
  if (SIM || !$('view-playmat').classList.contains('active') || $('action-modal').classList.contains('active') || PICK || PEEK) return false;
  if (ON.frame) { const u = !ON.pick && ON.myTurn && (ON.frame.p.player.hu || [])[n - 1]; if (u) onlineHandMenu(String(u)); return !!u; }
  if (!G || G.over || G.watch) return false;
  const inst = G.p.player.hand[n - 1]; if (!inst) return false;
  openHandModal(inst.uid); return true;
}
document.addEventListener('keydown', e => {
  const t = /** @type {HTMLElement} */ (e.target), tag = t && t.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-9]$/.test(e.key) && handKeyOpen(Number(e.key))) e.preventDefault();
});
