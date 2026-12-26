/* ---------------------------------------------------------------------
   REVEAL VIEW (owner review 2026-11-08 (b), item 6; Aegis-style)
   An effect that reveals cards (engine view record 'reveal' {side, ids, src}) first shows them face up in a row in the middle of the
   battle area, with a banner naming the effect's card and a toast ("CPU revealed 3 cards with Divine Oracle"). The engine then waits
   in revealHold() until the player taps the view or the hold time ends (Speed setting scales it); Animations Off, automation and
   sims do not wait (the view still flashes up for a moment in the page, never in sims).
   --------------------------------------------------------------------- */
let REVEAL = null;                                       // { el, done, timer }
const REVEAL_MS = 2200;
function revealClose() {
  const r = REVEAL; REVEAL = null; if (!r) return;
  clearTimeout(r.timer); r.el.classList.add('out'); setTimeout(() => r.el.remove(), 220);
  if (r.done) r.done();
}
function revealView(ev) {
  if (SIM || !ev || !Array.isArray(ev.ids) || !ev.ids.length) return;
  revealClose();
  const host = $('view-playmat'); if (!host || !host.classList.contains('active')) return;
  const cpu = ev.side === 'opponent', who = ev.who ? esc(ev.who) : sideWord(ev.side, 'You', 'CPU'), n = ev.ids.length, src = ev.src || '';
  const el = document.createElement('div'); el.className = 'ae-reveal' + (cpu ? ' cpu' : '') + (animMode() === 'full' ? '' : ' calm');
  el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<div class="rv-ban"><span class="rv-who">${ev.who ? who : sideWord(ev.side, 'YOU', 'CPU')}</span><b>${esc(src || 'Effect')}</b><span class="rv-what">Reveal</span></div>
    <div class="rv-row" style="--n:${Math.min(n, 6)}">${ev.ids.slice(0, 10).map((id, i) => CARDS[id] ? `<button class="rv-card" style="--i:${i}" data-cbzoom="${esc(id)}" aria-label="${esc(CARDS[id].name)}">${cardFaceHTML(CARDS[id], !document.documentElement.classList.contains('layout-mobile'))}</button>` : '').join('')}</div>
    <div class="rv-toast">${who} revealed ${n} card${n === 1 ? '' : 's'}${src ? ` with ${esc(src)}` : ''}<span class="rv-tap">Tap to continue</span></div>`;
  el.addEventListener('click', e => { if (evT(e).closest('[data-cbzoom]')) return; revealClose(); });
  host.appendChild(el); snd('reveal');
  const ms = animMode() === 'off' ? 900 : REVEAL_MS * (typeof spdF === 'function' ? spdF() : 1);
  REVEAL = { el, done: null, own: !cpu, timer: setTimeout(revealTick, ms) };
}
/* your own reveal: the choice that follows (pick / order / put back) opens as a dialog while the row stays on screen above it,
   so you choose with the revealed cards in view; the row closes when that dialog closes (2026-11-09, item 6) */
function revealTick() {
  if (!REVEAL) return;
  if (REVEAL.own && typeof MODAL !== 'undefined' && MODAL) { REVEAL.el.classList.add('with-dlg'); REVEAL.timer = setTimeout(revealTick, 400); return; }
  if (REVEAL.own && REVEAL.el.classList.contains('with-dlg')) return revealClose();
  revealClose();
}
document.addEventListener('keydown', e => { if (REVEAL && ['Enter', 'Escape', ' '].includes(e.key)) { e.preventDefault(); revealClose(); } }, true);
/** called by the engine (02d-effects-resolve.js revealedFx) after the view: wait until the view closes (not under automation) */
function revealHold() {
  if (SIM || !REVEAL || animMode() === 'off' || (typeof navigator !== 'undefined' && navigator.webdriver)) return null;
  if (REVEAL.own) { REVEAL.el.classList.add('with-dlg'); return null; }        // the choice dialog opens at once, under the row
  return new Promise(res => { if (!REVEAL) return res(); REVEAL.done = res; });
}
