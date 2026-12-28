/* ---------------------------------------------------------------------
   EFFECT ORDER SHEET AND EFFECT CONFIRM (owner review 2026-11-08, Aegis-style)
   - order: several effects trigger at the same time; the human turn player taps them in the order they resolve (numbered badges),
     answers optional ones Yes / No, and resolves. Answer = {order:[i], yes:[i], skip:[i]} (05b-decide.js choice record, field order).
   - confirm: one own effect asks before it resolves: optional = Yes / No, mandatory = Resolve.
   Every row is one panel, as tall as its text: effect text left (the printed paragraph when it can be found),
   card picture right (tap = card info), the zone and an Optional / Mandatory tag.
   --------------------------------------------------------------------- */
/** the printed text of one effect of a card, found by its trigger or timing word ("When Summoned", "Flash"; n = the n-th one of
 *  that word on the card): from its [LV..] marks (or the sentence start) to the next [LV..] mark or line end; '' when none matches */
function fxParagraph(card, trg, n) {
  const t = descText((card && (card.desc || card.text)) || '').replace(/⟦([^⟧]*)⟧/g, (m, x) => x.replace(/^Invoke: /, ''));      // wiki templates and the Jap / Eng tabber resolved as on the card page
  if (!t || !trg) return '';
  const k = String(trg).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp('[\\[(]' + k + '(?=[\\])/:])', 'gi'), hits = [];
  for (let m; (m = re.exec(t));) hits.push(m.index);
  if (!hits.length) return '';
  const at = hits[Math.min(n || 0, hits.length - 1)];
  const lineS = t.lastIndexOf('\n', at) + 1, before = t.slice(lineS, at);
  const lv = before.match(/(\[LV\d+\]\s*)+(?:[A-Z][\w-]*(?: [\w:-]+){0,3}\s*)?$/);       // "[LV1][LV2] Contract Field " before "[Flash]"
  let start = lv ? at - lv[0].length : Math.max(lineS, before.lastIndexOf('. ') >= 0 ? lineS + before.lastIndexOf('. ') + 2 : lineS);
  const nl = t.slice(at).search(/\n\s*[[(]/), nx = t.slice(at + 1).search(/\[LV\d+\]/);      // body lines belong to it; a new heading line ends it
  let end = nl < 0 ? t.length : at + nl; if (nx >= 0 && at + 1 + nx < end) end = at + 1 + nx;
  return t.slice(start, end).replace(/\s+/g, ' ').trim();
}
function fxPanelHTML(it, extra) {
  const card = CARDS[it.id] || null, para = fxParagraph(card, it.trg), bare = para && para.replace(/[^a-z]/gi, '').toLowerCase() === String(it.trg).replace(/[^a-z]/gi, '').toLowerCase();
  const text = para && !bare ? para : `[${it.trg}] ${it.desc}`;          // a keyword line alone ("(Legacy)") says nothing: the engine wording instead
  return `<div class="fxp${extra && extra.cls ? ' ' + extra.cls : ''}"${extra && extra.attr ? ' ' + extra.attr : ''}>
    ${extra && extra.badge != null ? `<span class="fxp-n">${extra.badge}</span>` : ''}
    <div class="fxp-l"><div class="fxp-h"><b>${nameHTML(card ? card.name : it.id || '')}</b>${it.owner === 'cpu' ? `<span class="fx-tag cpu">${ON.pvp ? 'Opponent' : 'CPU'}</span>` : ''}${it.zone ? `<span class="fx-tag zone">${esc(it.zone)}</span>` : ''}<span class="fx-tag ${it.optional ? 'fxt-opt' : 'fxt-mand'}">${it.optional ? 'Optional' : 'Mandatory'}</span></div>
      <div class="fxp-t">${esc(text)}</div>${extra && extra.foot ? extra.foot : ''}</div>
    ${card ? `<span class="fxp-art" data-cbzoom="${esc(it.id)}" title="Card info">${cardFaceHTML(card, false)}</span>` : ''}</div>`;
}
let FXO = null;                                         // the open order sheet state
function webOrder(d) {
  const items = d.order || [];
  const st = { order: [], yes: new Set(), skip: new Set() };
  const build = () => {
    const pos = i => st.order.indexOf(i);
    return `<p class="fxo-lead">${esc(d.html || '')}</p><div class="fxo-count">${st.order.length} of ${items.length} ordered</div><div class="fxo-list">`
      + items.map((it, i) => {
        const n = pos(i), yn = it.optional && it.owner === 'you'
          ? `<div class="fxo-yn"><button class="${st.skip.has(i) ? '' : 'on'}" data-fyes="${i}">Yes</button><button class="${st.skip.has(i) ? 'on' : ''}" data-fno="${i}">No</button></div>` : '';
        return fxPanelHTML(it, { cls: 'fxo-row' + (n >= 0 ? ' set' : '') + (st.skip.has(i) ? ' skip' : ''), attr: `data-ford="${i}" role="button" tabindex="0" aria-label="${esc((CARDS[it.id] || {}).name || '')}: ${n >= 0 ? 'number ' + (n + 1) : 'not ordered'}"`, badge: n >= 0 ? n + 1 : '', foot: yn });
      }).join('') + '</div>';
  };
  const cfg = {
    title: d.title, wide: true, peek: d.peek, html: build(),
    buttons: [{ label: 'Yes To All', value: '__yes' }, { label: 'No To All', value: '__no' }, { label: 'Reset', value: '__reset' },
      { label: 'Mandatory First', value: '__mand' }, { label: 'Rest In Order', value: '__rest' }, { label: 'Resolve', cls: 'primary', value: '__go' }],
    onPress: v => {
      if (v === '__yes') { st.skip.clear(); items.forEach((it, i) => { if (it.optional && it.owner === 'you') st.yes.add(i); }); }
      else if (v === '__no') items.forEach((it, i) => { if (it.optional && it.owner === 'you') { st.skip.add(i); st.yes.delete(i); } });
      else if (v === '__reset') { st.order = []; st.skip.clear(); st.yes.clear(); }
      else if (v === '__mand') { items.forEach((it, i) => { if (!it.optional && !st.order.includes(i)) st.order.push(i); }); }
      else if (v === '__rest') { items.forEach((it, i) => { if (!st.order.includes(i)) st.order.push(i); }); }
      else if (v === '__go') { items.forEach((it, i) => { if (!st.order.includes(i)) st.order.push(i); if (it.optional && it.owner === 'you' && !st.skip.has(i)) st.yes.add(i); });   /* a row left on Yes is a Yes */ FXO = null; setTimeout(() => closeModal({ order: st.order.slice(), yes: [...st.yes], skip: [...st.skip] }), 0); return true; }
      else return false;
      cfg.html = build(); return true;
    }
  };
  FXO = { st, items, cfg, build };
  return modal(cfg);
}
/** row taps of the order sheet: tap = next number (tap again = remove it and the numbers after it); Yes / No toggles */
document.addEventListener('click', e => {
  if (!FXO || !MODAL || MODAL.cfg !== FXO.cfg) return;
  const t = evT(e);
  if (t.closest('[data-cbzoom]')) return;              // the picture opens the card info (16-events.js)
  const y = /** @type {HTMLElement} */ (t.closest('[data-fyes]')), n = /** @type {HTMLElement} */ (t.closest('[data-fno]')), r = /** @type {HTMLElement} */ (t.closest('[data-ford]'));
  const st = FXO.st;
  if (y) { const i = +y.dataset.fyes; st.skip.delete(i); st.yes.add(i); }
  else if (n) { const i = +n.dataset.fno; st.skip.add(i); st.yes.delete(i); }
  else if (r) { const i = +r.dataset.ford, k = st.order.indexOf(i); if (k >= 0) st.order.splice(k); else st.order.push(i); }
  else return;
  e.stopPropagation(); FXO.cfg.html = FXO.build(); paintModal();
}, true);
/** keyboard: Enter / Space on a focused row taps it (the rows are role="button") */
document.addEventListener('keydown', e => {
  if (!FXO || (e.key !== 'Enter' && e.key !== ' ')) return;
  const r = evT(e); if (!r || !r.matches || !r.matches('[data-ford]')) return;
  e.preventDefault(); r.click();
  const i = r.dataset.ford; setTimeout(() => { const n = /** @type {HTMLElement} */ (document.querySelector(`#action-modal [data-ford="${i}"]`)); if (n) n.focus(); }, 0);
}, true);
/** the one-effect confirm: the same panel, Yes / No or Resolve */
function confirmFxHTML(d) {
  const id = (d.cards || [])[0], it = { id, owner: 'you', zone: d.confirmFx.zone, trg: d.confirmFx.trg, optional: d.confirmFx.optional, desc: String(d.html || '').replace(/<[^>]+>/g, '').replace(/^\s*(Optional|Mandatory)\s*/, '').replace(/^\[[^\]]*\]\s*/, '') };
  return `<p class="fxo-lead">${d.confirmFx.optional ? 'This effect is optional: use it?' : 'This effect is mandatory: it resolves now.'}</p>` + fxPanelHTML(it, { cls: 'fxc' });
}
