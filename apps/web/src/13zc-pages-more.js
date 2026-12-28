/* ---------------------------------------------------------------------
   PAGES, SECOND PART (v0.289.0, docs/ai/battle-fx-plan.md section 11): the tapped picture grows into the card page, a tile of the lobby grows into its page, the marker of a tab
   row slides, a sheet on the phone closes when it is pulled down, the step message shows its time, the numbers of the result count up. Same rules as 13zb-pages.js: only transform
   and opacity, nothing with Animations Reduced or Off, nothing waits for it and the final state is there from the start.
   --------------------------------------------------------------------- */
const TAP = { id: '', r: /** @type {any} */ (null), t: 0, tile: /** @type {any} */ (null) };
const pageRun = (e, k, ms, o = {}) => { const a = e.animate(k, Object.assign({ duration: ms, easing: PAGE_EASE, fill: 'backwards' }, o)); a.id = 'page'; return a; };
const pageGhost = (r, css) => { const d = document.createElement('div'); d.className = 'pg-ghost'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;` + css; document.body.appendChild(d); return d; };
/** where was tapped: read by cardGrow and tileGrow in the same click */
document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null, b = t && /** @type {HTMLElement} */ (t.closest('[data-a="libcard"],[data-a="cp-open"],[data-a="zoom"]')), pic = b && (b.querySelector('.cf') || [...b.querySelectorAll('.cface')].find(x => x.getBoundingClientRect().width));
  TAP.id = pic ? b.dataset.v || '' : ''; TAP.r = pic ? rectOf(pic) : null; TAP.t = performance.now(); TAP.tile = t && t.closest('#home-tiles .tile2') ? rectOf(t.closest('.tile2')) : null;
}, true);
/** the large picture of the card page starts where the tapped one was; the rest of the page only fades in */
function cardGrow(id) {
  const r0 = TAP.id === id && performance.now() - TAP.t < 600 ? TAP.r : null; TAP.r = null; if (!r0 || !pageFxOn()) return false;
  const v = $('view-card'), box = /** @type {HTMLElement} */ (dq('#cp-tilt')); if (!box) return false;
  v.getAnimations({ subtree: true }).forEach(a => { if (a.id === 'page') a.cancel(); });
  const r = rectOf(box.querySelector('.cibig')); if (!r || r.y + r.h < 0 || r.y > innerHeight) return false;
  pageRun(box, [{ transformOrigin: `${r.w / 2 + r.x - rectOf(box).x}px ${r.h / 2}px`, translate: `${r0.x + r0.w / 2 - r.x - r.w / 2}px ${r0.y + r0.h / 2 - r.y - r.h / 2}px`, scale: String(r0.w / r.w) }, { transformOrigin: `${r.w / 2 + r.x - rectOf(box).x}px ${r.h / 2}px`, translate: '0px 0px', scale: '1' }], 280);
  const side = box.nextElementSibling; if (side) pageRun(side, [{ opacity: 0, translate: '0px 10px' }, { opacity: 1, translate: '0px 0px' }], 260, { delay: 60 });
  return true;
}
/** a tile of the lobby grows into its page: a sheet of its colour opens from its place and fades */
function tileGrow() {
  const r = TAP.tile; TAP.tile = null; if (!r || !pageFxOn()) return; const top = rectOf($('app-nav')), y = top ? top.y + top.h : 0, W = innerWidth, H = innerHeight - y;
  const d = pageGhost({ x: 0, y, w: W, h: H }, ''); pageRun(d, [{ opacity: .85, translate: `${r.x}px ${r.y - y}px`, scale: `${r.w / W} ${r.h / H}` }, { opacity: 0, translate: '0px 0px', scale: '1 1' }], 260).onfinish = () => d.remove(); setTimeout(() => d.remove(), 600);
}
/** the marker of a tab row slides from the old tab to the new one (not in the Deck Builder: its look is frozen) */
const TAB_ON = '[aria-pressed="true"],[aria-current="page"],[aria-selected="true"]';
document.addEventListener('click', e => {
  const b = /** @type {HTMLElement} */ (e.target instanceof Element && e.target.closest('.seg button,#app-tabs .nv')); if (!b || !pageFxOn()) return; const v = b.closest('.app-view'); if (v && PAGE_FLAT.includes(v.id)) return;
  const row = b.parentElement, old = /** @type {HTMLElement} */ (row.querySelector(TAB_ON)), r0 = old && old !== b && rectOf(old); if (!r0) return; const s = getComputedStyle(old), css = `background:${s.backgroundColor};clip-path:${s.clipPath}`, i = [...row.children].indexOf(b), rid = row.id;
  requestAnimationFrame(() => {      // the page may have drawn the row again
    const now = /** @type {HTMLElement} */ (b.isConnected ? b : rid && $(rid) ? $(rid).children[i] : null), r = now && now.matches(TAB_ON) ? rectOf(now) : null; if (!r || Math.abs(r.y - r0.y) > 4) return;
    const d = pageGhost(r, css); pageRun(d, [{ translate: `${r0.x - r.x}px 0px`, scale: `${r0.w / r.w} 1` }, { translate: '0px 0px', scale: '1 1' }], 150).onfinish = () => d.remove(); setTimeout(() => d.remove(), 500);
    pageRun(now, [{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], 170); });
}, true);
/** the message of the step band slides in; its line shows the time it stays */
function warnFx(w) { if (!pageFxOn()) return; pageRun(w, [{ opacity: 0, translate: '0px -8px' }, { opacity: 1, translate: '0px 0px' }], 200); w.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 2200, pseudoElement: '::after' }); }

/* a sheet on the phone: pulled down it closes, by the same rule as the Escape key (16-events.js); a decision of the match springs back */
const canDismiss = () => !!(MODAL && MODAL.cfg.uiOnly && (MODAL.cfg.buttons || []).some(b => b.value === null && !b.dis));
(() => {
  const o = $('action-modal'), box = /** @type {HTMLElement} */ (o && o.querySelector('.modal-box')); if (!box) return;
  let y0 = 0, x0 = 0, t0 = 0, dy = 0, on = 0, m = null;      // on: 0 no, 1 finger down, 2 pulling
  const set = v => { box.style.translate = v ? `0px ${v}px` : ''; };
  box.addEventListener('touchstart', e => {
    on = 0; if (e.touches.length !== 1 || !document.documentElement.classList.contains('layout-mobile')) return;
    for (let n = /** @type {Element} */ (e.target); n && n !== o; n = n.parentElement) if (n.scrollTop > 0 || n.matches('input,textarea,select')) return;
    on = 1; m = MODAL; dy = 0; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = performance.now();
  }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (!on || e.touches.length !== 1) return; const d = e.touches[0].clientY - y0;
    if (on === 1) { if (Math.abs(d) < 8 && Math.abs(e.touches[0].clientX - x0) < 8) return; if (d < 8 || Math.abs(e.touches[0].clientX - x0) > d) { on = 0; return; } on = 2; }
    if (e.cancelable) e.preventDefault(); dy = Math.max(0, d); set(canDismiss() ? dy : 26 * (1 - Math.exp(-dy / 90)));
  }, { passive: false });
  const end = cancel => {
    if (on !== 2) { on = 0; return; } on = 0; const go = !cancel && m === MODAL && canDismiss() && (dy > 110 || (dy > 40 && dy / (performance.now() - t0) > .6)), from = box.style.translate; set(0);
    if (!pageFxOn()) { if (go) closeModal(null); return; }
    if (!go) { pageRun(box, [{ translate: from }, { translate: '0px 0px' }], 200); return; }
    const a = pageRun(box, [{ translate: from }, { translate: `0px ${box.offsetHeight}px` }], 160, { easing: 'ease-in', fill: 'forwards' }); let done = false;
    const fin = () => { if (done) return; done = true; if (m === MODAL) closeModal(null); a.cancel(); }; a.onfinish = fin; setTimeout(fin, 320);
  };
  box.addEventListener('touchend', () => end(false)); box.addEventListener('touchcancel', () => end(true));
})();

/* the result: the numbers count up once per match; the true numbers are in the page from the start and come back at a tap, or when the page is hidden */
const RESULT_SEEN = new WeakSet();
function resultPlay(key) {
  const box = dq('#action-modal .rs'); if (!box || !key || RESULT_SEEN.has(key)) return; RESULT_SEEN.add(key); if (!pageFxOn() || CV.low) return;      // CV.low: this phone was slow in the match
  const L = [...dqa('.rs-tile b', box)].map(e => ({ e, n: Number(e.textContent) })).filter(x => Number.isFinite(x.n) && x.n > 0), t0 = performance.now(), ms = 900; let over = false, last = 0;
  const end = () => { if (over) return; over = true; for (const x of L) x.e.textContent = String(x.n); document.removeEventListener('pointerdown', end, true); document.removeEventListener('visibilitychange', end); };
  const step = t => { if (over) return; if (!box.isConnected || t - t0 > ms + 90 * L.length) { end(); return; } if (t - last >= 75) { last = t; L.forEach((x, i) => { const p = Math.max(0, Math.min(1, (t - t0 - i * 90) / ms)), s = String(Math.round(x.n * (1 - (1 - p) ** 3))); if (x.e.textContent !== s) x.e.textContent = s; }); } requestAnimationFrame(step); };      // at most every 75 ms and only a number that changed: each write lays the page out again (measured 2026-12-28: 27 instead of 42 frames a second on a slow phone)
  document.addEventListener('pointerdown', end, true); document.addEventListener('visibilitychange', end); setTimeout(end, ms + 90 * L.length + 300); requestAnimationFrame(step);
  [...box.children].forEach((e, i) => { if (!e.matches('.rs-big')) pageRun(e, [{ opacity: 0, translate: '0px 10px' }, { opacity: 1, translate: '0px 0px' }], 320, { delay: 80 + i * 70 }); });
  if (box.matches('.win')) { const a = box.querySelector('.rs-dk-art'); if (a) { const g = document.createElement('i'); g.className = 'rs-light'; a.appendChild(g); g.animate([{ translate: '-130% 0' }, { translate: '130% 0' }], { duration: 900, delay: 1400, fill: 'both', easing: 'ease-in-out' }).onfinish = () => g.remove(); } }
}
