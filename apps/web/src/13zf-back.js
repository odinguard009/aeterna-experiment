/* ---------------------------------------------------------------------
   BACK (owner 2026-12-28): the back button of the phone, the back button of the browser and Backspace on a PC go one step back inside Aeterna and never leave it by accident.
   One step = close what is on top (list, card, dialog, deck sheet), else ask before a match is left, else the page before this one; on Home the next press leaves.
   The browser only reports a press when it has an entry of ours to take away, and Chrome skips entries that were added without a tap: every tap adds at most one, up to two more than
   the steps that are open. A page closed by its own button leaves an entry over; it is used up by a later press. Display only: no answer is given for the player.
   --------------------------------------------------------------------- */
const BACK = { views: /** @type {string[]} */ ([]), n: 0, going: false, drain: false };
const backState = () => { const s = history.state; return s && Number(s.ae) > 0 ? Number(s.ae) : 0; };
/** called by switchView: keeps the way back; Home starts it again, a page that is already on the way cuts it there */
function backNote(was, id) {
  if (BACK.going || was === id) return; if (id === 'view-lobby') { BACK.views = []; return; }
  const k = BACK.views.indexOf(id); if (k >= 0) BACK.views.length = k; else if (was) BACK.views.push(was);
}
/** the button that closes the open dialog without choosing; undefined when the engine waits for an answer */
const backBtn = () => MODAL && MODAL.cfg.uiOnly ? (MODAL.cfg.buttons || []).find(b => !b.dis && (b.value === null || b.value === false)) : undefined;
/** the top layer: true when it was closed (or must stay), false when there is none */
function backLayer() {
  if (typeof pickerClose === 'function' && pickerClose()) return true;
  const z = $('zoom-overlay'); if (z && z.classList.contains('active')) { z.classList.remove('active'); return true; }
  const bug = $('bug-overlay'); if (bug && !bug.hidden) { bugOpen(false); return true; }
  const em = $('emote-pop'); if (em) { em.remove(); return true; }
  if ($('theme-pop') && !$('theme-pop').hidden) { themePop(false); return true; }
  if (PEEK) { endPeek(); return true; }
  if (MODAL && $('action-modal').classList.contains('active')) { const b = backBtn(); if (b) closeModal(b.value); else backSay('Choose an answer first'); return true; }
  if ($('view-deckbuilder').classList.contains('active') && (DBF.dd || $('bld').matches('.sheet,.dopen'))) { if (DBF.dd) { DBF.dd = ''; dbBar(); } else dbSheet(''); return true; }
  if ($('view-library').classList.contains('active') && LIBF.dd) { LIBF.dd = ''; libBar(); return true; }
  return false;
}
/** one step back; false on Home with nothing open */
function goBack() {
  if (backLayer()) return true;
  if ($('view-playmat').classList.contains('active')) { if (ON.frame) onlineLeaveAsk(); else if (G) gameAct('leave'); else switchView('view-lobby'); return true; }
  let v = BACK.views.pop(); while (v === 'view-playmat' && !(G && !G.over) && !ON.frame) v = BACK.views.pop();
  if (!v) { if ($('view-lobby').classList.contains('active')) return false; v = 'view-lobby'; }
  BACK.going = true; try { switchView(v); if (v === 'view-playmat' && G) render(); } finally { BACK.going = false; } return true;
}
let backT = 0;
function backSay(t) {
  let e = $('back-say'); if (!e) { e = /** @type {any} */ (document.createElement('div')); e.id = 'back-say'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
  e.textContent = t; e.classList.add('on'); clearTimeout(backT); backT = window.setTimeout(() => e.classList.remove('on'), 2400);
}
/** the steps that a press can take now */
const backDepth = () => BACK.views.length + ($('view-playmat').classList.contains('active') ? 1 : 0) + (MODAL ? 1 : 0) + ($('zoom-overlay').classList.contains('active') ? 1 : 0);
function backGuard() {
  if (BACK.drain || BACK.n >= backDepth() + 2) return;
  try { history.pushState({ ae: BACK.n + 1 }, ''); BACK.n++; } catch (e) { /* a file page or a blocked history: the browser's own back stays */ }
}
if (typeof document !== 'undefined') {
  BACK.n = backState();
  for (const ev of ['click', 'keyup']) window.addEventListener(ev, e => { if (e.isTrusted) backGuard(); }, true);
  window.addEventListener('popstate', () => {
    const n = backState(), back = n < BACK.n; BACK.n = n; if (BACK.drain) { BACK.drain = false; return; } if (!back) return;
    if (goBack()) { if (!n) backGuard(); return; }      // the last entry of ours is used up: one more, so Home can still ask (Chrome may skip it; then the press leaves, as without it)
    backSay('Press back again to leave Aeterna'); if (n) { BACK.drain = true; history.go(-n); }      // nothing of ours is left: the next press is the browser's own
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Backspace' || e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return; const t = evT(e);
    if (t instanceof HTMLElement && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(button|checkbox|radio|range|file)$/.test(/** @type {HTMLInputElement} */ (t).type)))) return;
    e.preventDefault(); goBack();
  });
}
