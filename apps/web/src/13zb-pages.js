/* ---------------------------------------------------------------------
   PAGES (v0.286.0, owner 2026-12-28): the movement and sound between pages and of the windows. The old page fades over 140 ms, lying over the new one, while the new one comes from the side it lies on (further in the menu, or deeper: from the
   right; back: from the left), and its parts follow one after the other. The page is complete and can be used at once: only transform and opacity move. The Deck Builder and the board only fade
   (their parts are fixed to the screen). Nothing moves with Animations Reduced or Off, and nothing in the automated tests that do not ask for it (PAGE_FX.test).
   --------------------------------------------------------------------- */
const PAGE_FX = { test: false, n: 0, warm: false }, PAGE_ORDER = ['view-lobby', 'view-play', 'view-online', 'view-decks', 'view-library', 'view-howto', 'view-settings', 'view-profile', 'view-card', 'view-recipe', 'view-autobuild', 'view-deckbuilder', 'view-playmat'];
const PAGE_FLAT = ['view-deckbuilder', 'view-playmat'], PAGE_EASE = 'cubic-bezier(.16,.84,.24,1)';
const pageFxOn = () => !SIM && animMode() === 'full' && (PAGE_FX.test || !navigator.webdriver);
const pageSnd = n => { if (SETTINGS.pageSound !== false && (PAGE_FX.test || !navigator.webdriver)) snd(n, .55); };
function pageEnter(id, from) {
  const v = $(id), back = !!from && PAGE_ORDER.indexOf(id) < PAGE_ORDER.indexOf(from); if (from) pageSnd(back ? 'pageback' : 'page'); if (!v || !pageFxOn()) return; PAGE_FX.n++;
  const go = (e, k, ms, delay = 0, easing = PAGE_EASE) => { const a = e.animate(k, { duration: ms, delay, easing, fill: 'backwards' }); a.id = 'page'; return a; };
  document.querySelectorAll('.app-view').forEach(e => e.getAnimations().forEach(a => { if (a.id === 'page') a.cancel(); })); document.querySelectorAll('.app-view.leaving').forEach(e => e.classList.remove('leaving'));
  const dx = back ? -22 : 22, o = from && $(from), flat = PAGE_FLAT.includes(id);
  if (o && id !== 'view-playmat' && from !== 'view-playmat') { const q = [v.offsetLeft, v.offsetTop, v.offsetWidth, v.offsetHeight]; ['--lx', '--ly', '--lw', '--lh'].forEach((n, i) => o.style.setProperty(n, q[i] + 'px')); o.classList.add('leaving'); const a = go(o, PAGE_FLAT.includes(from) ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, translate: '0px 0px' }, { opacity: 0, translate: `${-dx / 2}px 0px` }], 140, 0, 'linear');      /* a translate, even of 0, would move the fixed parts of the Deck Builder */ a.onfinish = a.oncancel = () => o.classList.remove('leaving'); }
  if (flat) { go(v, [{ opacity: 0 }, { opacity: 1 }], 240, 40); return; }
  go(v, [{ opacity: 0 }, { opacity: 1 }], from ? 190 : 160, from ? 30 : 0, 'ease-out'); if (from) go(v, [{ translate: `${dx}px 0px` }, { translate: '0px 0px' }], 340);
  const box = v.querySelector('.pg, .hero, .ae-page') || v, H = innerHeight; let L = [...box.children].flatMap(e => (e.children.length > 3 && /tiles|grid/.test(e.id + e.className) ? [...e.children] : [e])).slice(0, 24);
  L = L.filter(e => { const r = e.getBoundingClientRect(); return r.height && r.top < H && r.bottom > 0; }).slice(0, 12);
  L.forEach((e, i) => go(e, from ? [{ translate: '0px 14px' }, { translate: '0px 0px' }] : [{ opacity: 0, translate: '0px 14px' }, { opacity: 1, translate: '0px 0px' }], 380, (from ? 0 : 160) + i * 30));
}
/** a window opens or closes: its movement is in styles.css, its sound is here */
if (typeof MutationObserver !== 'undefined') for (const id of ['action-modal', 'zoom-overlay']) { const e = $(id); let on = false; if (e) new MutationObserver(() => { const n = e.classList.contains('active'); if (n === on) return; on = n; pageSnd(n ? 'open' : 'close'); }).observe(e, { attributes: true, attributeFilter: ['class'] }); }
/** the tabs and folds of a page: what they show fades in */
document.addEventListener('click', e => { const b = e.target instanceof Element && e.target.closest('.app-view [role="tab"], .app-view .seg button, .app-view .mk-tabs button, .app-view summary'); if (!b || !pageFxOn()) return; const v = b.closest('.app-view'); if (PAGE_FLAT.includes(v.id)) return;
  requestAnimationFrame(() => { const p = b.matches('summary') ? b.nextElementSibling : (b.closest('.card, section, .hdcard') || b.parentElement).nextElementSibling; if (p && v.classList.contains('active') && !p.getAnimations().some(a => a.id === 'page')) { const a = p.animate([{ opacity: .2, translate: '0px 8px' }, { opacity: 1, translate: '0px 0px' }], { duration: 240, easing: PAGE_EASE }); a.id = 'page'; } }); });
/** The Library and the Deck Builder need every card read, which held the first visit for half a second (about two on a phone): they are read in slices of 5 ms while the lobby or another page rests, never during a match */
function warmCards() {
  const L = Object.keys(CARDS), idle = window.requestIdleCallback ? f => window.requestIdleCallback(f, { timeout: 500 }) : f => setTimeout(f, 60); let i = 0;
  const step = () => { if ($('view-playmat').classList.contains('active')) { setTimeout(step, 5000); return; } const end = performance.now() + 5; while (i < L.length && performance.now() < end) void CARDS[L[i++]]; if (i < L.length) idle(step); else PAGE_FX.warm = true; }; idle(step);
}
