/* ---------------------------------------------------------------------
   LIST PICKER (owner 2026-12-28): every <select> of the page opens a list in the look of Aeterna instead of the plain list of the device. One handler for all of them, also for those
   that are added later: the <select> stays where it is and keeps its value, this only opens, shows and sets it (then the normal input / change events run). PC: under the field;
   phone: a sheet from the bottom. Rows are rectangles (shape rule, docs/DESIGN.md).
   --------------------------------------------------------------------- */
const PKR = { sel: /** @type {any} */ (null), id: '', q: '', at: -1, key: false };
const pkrOpts = s => [...s.options].filter(o => !o.hidden);
/** the text above the list: the name of the field */
const pkrTitle = s => s.getAttribute('aria-label') || (s.labels && s.labels[0] && s.labels[0].firstChild && s.labels[0].firstChild.textContent.trim()) || 'Choose';
function pickerList() {
  const s = PKR.sel, q = PKR.q.trim().toLowerCase(), all = pkrOpts(s), L = q ? all.filter(o => o.text.toLowerCase().includes(q)) : all; let g = '', h = '';
  for (const o of L) {
    const p = o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : ''; if (p !== g) { g = p; if (p) h += `<div class="pk-g">${esc(p)}</div>`; }
    h += `<button type="button" class="pk-o" role="option" data-i="${o.index}" aria-selected="${o.index === s.selectedIndex}"${o.disabled ? ' disabled' : ''} tabindex="-1"><span>${esc(o.text)}</span></button>`;
  }
  return h || '<div class="pk-none">Nothing found.</div>';
}
function pickerOpen(s, byKey) {
  pickerClose(); if (!s || s.disabled || s.multiple) return; Object.assign(PKR, { sel: s, id: s.id, q: '', key: !!byKey });
  const d = document.createElement('div'), n = pkrOpts(s).length, title = pkrTitle(s); d.id = 'pkr'; d.className = isPC() ? 'pc' : 'ph';
  d.innerHTML = `<div class="pk-box" role="dialog" aria-label="${esc(title)}"><div class="pk-hd"><b>${esc(title)}</b><button type="button" class="pk-x" aria-label="Close">✕</button></div>${n > 12 ? '<input class="pk-q" type="search" placeholder="Search" aria-label="Search this list" autocomplete="off" spellcheck="false">' : ''}<div class="pk-l" role="listbox" aria-label="${esc(title)}">${pickerList()}</div></div>`;
  document.body.appendChild(d); const box = /** @type {HTMLElement} */ (d.firstElementChild);
  if (isPC()) {      s.scrollIntoView({ block: 'nearest' });      // under the field, above it when there is more room, never outside the window
    const r = s.getBoundingClientRect(), w = Math.min(Math.max(r.width, 240), innerWidth - 16), up = innerHeight - r.bottom < 260 && r.top > innerHeight - r.bottom, room = (up ? r.top : innerHeight - r.bottom) - 14;
    box.style.cssText = `width:${w}px;left:${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px;${up ? `bottom:${innerHeight - r.top + 4}px` : `top:${r.bottom + 4}px`};max-height:${Math.max(180, Math.min(420, room))}px`;
  }
  const on = /** @type {HTMLElement} */ (d.querySelector('[aria-selected="true"]')), l = /** @type {HTMLElement} */ (d.querySelector('.pk-l')); if (on) l.scrollTop = on.offsetTop - l.offsetTop - l.clientHeight / 2 + on.offsetHeight / 2;
  if (byKey || isPC()) /** @type {HTMLElement} */ (d.querySelector('.pk-q') || on || l.querySelector('.pk-o') || d.querySelector('.pk-x')).focus({ preventScroll: true });
}
/** true when a list was open */
function pickerClose() {
  const d = $('pkr'); if (!d) return false; const s = PKR.sel; d.remove(); PKR.sel = null; const f = s && s.isConnected ? s : PKR.id ? $(PKR.id) : null; if (PKR.key && f) f.focus({ preventScroll: true }); return true;
}
function pickerSet(i) {
  const s = PKR.sel && PKR.sel.isConnected ? PKR.sel : PKR.id ? $(PKR.id) : null; pickerClose(); if (!s || !s.options[i] || s.options[i].disabled || s.selectedIndex === i) return;
  s.selectedIndex = i; for (const t of ['input', 'change']) s.dispatchEvent(new Event(t, { bubbles: true }));
}
if (typeof document !== 'undefined') {
  const own = e => { const s = /** @type {any} */ (evC(e, 'select')); return s && !s.multiple && !(s.size > 1) ? s : null; };
  document.addEventListener('mousedown', e => { if (e.button === 0 && own(e)) e.preventDefault(); }, true);      // the list of the device opens on mousedown, also after a tap
  document.addEventListener('click', e => {
    const t = e.target instanceof Element ? e.target : null, d = $('pkr'); if (!t) return;
    if (d && d.contains(t)) { e.stopPropagation(); const o = /** @type {HTMLElement} */ (t.closest('.pk-o')); if (o) pickerSet(Number(o.dataset.i)); else if (t === d || t.closest('.pk-x')) pickerClose(); return; }
    const s = own(e); if (s) { e.preventDefault(); pickerOpen(s, false); }
  }, true);
  document.addEventListener('input', e => { if (!evC(e, '.pk-q')) return; e.stopPropagation(); PKR.q = evV(e).value; const l = $('pkr').querySelector('.pk-l'); l.innerHTML = pickerList(); l.scrollTop = 0; }, true);
  window.addEventListener('keydown', e => {
    const d = $('pkr'); if (!d) { const s = own(e); if (s && !e.ctrlKey && !e.metaKey && ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); pickerOpen(s, true); } return; }
    e.stopPropagation(); const L = /** @type {HTMLElement[]} */ ([...d.querySelectorAll('.pk-o:not([disabled])')]), k = L.indexOf(/** @type {any} */ (document.activeElement)), typing = !!evC(e, '.pk-q'), step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key];
    if (e.key === 'Escape' || (e.key === 'Backspace' && !typing)) { e.preventDefault(); PKR.key = true; pickerClose(); }
    else if (step && L.length) { e.preventDefault(); L[Math.max(0, Math.min(L.length - 1, k < 0 ? 0 : k + step))].focus(); }
    else if (!typing && (e.key === 'Home' || e.key === 'End') && L.length) { e.preventDefault(); L[e.key === 'Home' ? 0 : L.length - 1].focus(); }
    else if (e.key === 'Enter' && typing && L.length) { e.preventDefault(); pickerSet(Number(L[0].dataset.i)); }
    else if (e.key === 'Tab') { const F = /** @type {HTMLElement[]} */ ([d.querySelector('.pk-q'), L[Math.max(0, L.findIndex(o => o.getAttribute('aria-selected') === 'true'))], d.querySelector('.pk-x')].filter(Boolean)), i = F.findIndex(x => x === document.activeElement); e.preventDefault(); F[(i + (e.shiftKey ? F.length - 1 : 1)) % F.length].focus(); }
    else if (!typing && e.key.length === 1 && e.key !== ' ') { const c = e.key.toLowerCase(), n = L.length, hit = [...Array(n).keys()].map(i => L[(k + 1 + i + n) % n]).find(o => o.textContent.trim().toLowerCase().startsWith(c)); if (hit) { e.preventDefault(); hit.focus(); } }
  }, true);
  window.addEventListener('resize', () => { if (!$('pkr') || !isPC()) return; pickerClose(); });
}
