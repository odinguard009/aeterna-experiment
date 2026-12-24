/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U2): DRAG TO PLAY. Press a card in your hand and drag it up (about 70 px, more upward than sideways); when you let go
   the card is played with the same intent the tap menu sends (summon a Spirit or Nexus, cast a Magic card). Only when exactly one play action is available:
   a card with a second choice (Brave, Accel, Contract Advent, Manifest) or none just opens the usual tap menu. Burst and Mirage are never played by a drag.
   Settings > Drag to play (On / Off). Display + input only: the rules and the port record are the ones the menu uses.
   --------------------------------------------------------------------- */
let DRAGP = null, DRAGP_SWALLOW = false;
const DRAGP_PX = 70;
/** The single play action a drag would run for this hand card, or null. */
function dragPlayAction(p, inst) {
  if (!humanCan() || !isMainStep()) return null;
  const ok = handButtons(p, inst, false).filter(b => !b.dis && HAND_INTENTS[b.value] && b.value !== 'burst' && b.value !== 'mirage');
  return ok.length === 1 ? ok[0].value : null;
}
function dragPlayEnd(el) { if (el) { el.classList.remove('dp-on', 'dp-ready'); el.style.transform = ''; el.style.zIndex = ''; } document.body.classList.remove('dp-active'); DRAGP = null; }
document.addEventListener('pointerdown', e => {
  if (SETTINGS.dragPlay === 'off' || (e.pointerType === 'mouse' && e.button !== 0) || SIM) return;
  const el = e.target instanceof Element ? /** @type {HTMLElement|null} */ (e.target.closest('#view-playmat .hand-area [data-a$="hand"]')) : null;
  if (!el || (el.dataset.a === 'ohand' ? !ON.myTurn : !G || G.over || G.watch)) return;
  DRAGP = { el, uid: Number(el.dataset.v), x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
}, true);
document.addEventListener('pointermove', e => {
  const d = DRAGP; if (!d || e.pointerId !== d.id) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.moved) { if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dy) <= Math.abs(dx) || dy > 0) { DRAGP = null; return; } d.moved = true; d.el.classList.add('dp-on'); document.body.classList.add('dp-active'); }
  d.el.style.transform = `translate(${dx}px, ${Math.min(0, dy)}px) scale(1.08)`; d.el.style.zIndex = '60';
  d.el.classList.toggle('dp-ready', -dy >= DRAGP_PX);
});
document.addEventListener('pointerup', e => {
  const d = DRAGP; if (!d || e.pointerId !== d.id) return;
  if (!d.moved) { DRAGP = null; return; }
  const dy = e.clientY - d.y, hit = -dy >= DRAGP_PX;
  dragPlayEnd(d.el);
  DRAGP_SWALLOW = true; setTimeout(() => { DRAGP_SWALLOW = false; }, 0);   // the click that follows the release must not open the menu
  if (hit && d.el.dataset.a === 'ohand') { onlineHandMenu(String(d.uid), true); return; }
  if (!hit || !G) return;
  const p = G.p.player, inst = p.hand.find(h => h.uid === d.uid); if (!inst) return;
  const v = dragPlayAction(p, inst);
  if (v) runHandAction(p, inst, v); else openHandModal(d.uid);
});
document.addEventListener('pointercancel', () => { if (DRAGP) dragPlayEnd(DRAGP.el); });
document.addEventListener('click', e => { if (DRAGP_SWALLOW) { e.stopPropagation(); e.preventDefault(); } }, true);
