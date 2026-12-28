/* ---------------------------------------------------------------------
   MODALS (promise based)
   --------------------------------------------------------------------- */
/* v0.91.0 U5 (docs/DESIGN.md U5 checklist): every modal names its kind in a chip (CSS draws it from data-kind) and a yes/no prompt
   (one primary button, the rest cancel) paints its primary yellow, the only yellow of the UI; titles, values and data-mi stay as they were */
/** a joined card name ("HeavenlyThunder") inside HTML breaks between its words; fields keep their text */
const camelBreak = html => (/<(textarea|select|style)/i.test(html) ? html : String(html).replace(/(<[^>]*>)|([a-z])(?=[A-Z])/g, (x, tag, ch) => tag || ch + '<wbr>'));
function modalKind(c) {
  const t = c.title || '', vis = (c.buttons || []).filter(b => !b.hidden);
  return /Flash Timing/.test(t) ? 'FLASH TIMING' : /^Pay for /.test(t) ? 'PAYMENT' : /VICTORY|DEFEAT|MATCH OVER/.test(t) ? 'RESULT'
    : /Burst/.test(t) ? 'BURST' : /Order of triggered/.test(t) ? 'EFFECT ORDER' : /^(✨|🛡|⚡)/.test(t) ? 'EFFECT'
    : /^Chapter \d+ of /.test(t) ? 'LEARN' : /Coin|Starting Hand|Contract card/.test(t) ? 'MATCH SETUP' : /Card Detail/.test(t) ? 'CARD'
    : /AREA|ZONE|SOUL STATE|TRASH|DECK|HAND|LIFE|RESERVE|COUNT|VOID|BANISHED/.test(t) ? 'ZONE'
    : vis.length <= 1 ? 'INFO' : 'CHOICE';
}
/* v0.205.2: a Flash Timing prompt is two steps in the page (the engine still asks one question, so records and replays are unchanged):
   step 0 asks whether to use Flash at all (Use Flash / Pass); step 1 lists what can be used, one per line, with Cancel back to step 0 */
function modalBtns() {
  const c = MODAL.cfg;
  if (!c.flash) return c.buttons || [];
  if (MODAL.stage === 0) return [{ label: '⚡ Use Flash', cls: 'primary', value: '__flash1' }, { label: 'Pass', cls: 'cancel', value: null }];
  return (c.buttons || []).filter(b => b.value !== null).concat([{ label: 'Cancel', cls: 'cancel', value: '__flash0' }]);
}
/* 2026-11-08 Stage 2d: one original SVG icon set for dialog titles and buttons, replacing the system emoji (they differed per device and clashed with the theme).
   Display only: the engine still sends its plain strings; modalKind() keeps reading the raw title. Unknown symbols stay as text. */
/* 2026-11-08 owner review: every icon is a filled silhouette in the theme colour (no system emoji, no outline glyphs);
   a symbol with no fitting silhouette (the swirl) is dropped. One set for dialogs, buttons, the battle header and the hand. */
const MAG_D = 'M10 2a8 8 0 016.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1110 2zm0 3a5 5 0 100 10 5 5 0 000-10z';
const SWORD_D = 'M22 2l-.6 4.5-9.9 9.9-3.9-3.9L17.5 2.6zM4.9 12.1l1.4-1.4 7 7-1.4 1.4zM7.8 16.2l1.6 1.6-4.3 4.3a1.13 1.13 0 01-1.6-1.6z';
const IC_D = {
  '✨': 'M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z', '✦': 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  '⚡': 'M13.5 1L3.5 14h7L9 23 20.5 9.5h-7.2z', '🛡': 'M12 1.5L21 5v6.2c0 5.4-3.8 9.8-9 11.3-5.2-1.5-9-5.9-9-11.3V5z',
  '🧊': 'M12 1.5l9.5 5.3v10.4L12 22.5l-9.5-5.3V6.8z', '💥': 'M12 1l2.5 6.5L21 5l-3 6.5L23 14l-6.5 1L15 22l-3-5.5L9 22l-1.5-7L1 14l5-2.5L3 5l6.5 2.5z',
  '🪙': 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 4a6 6 0 100 12 6 6 0 000-12z', '📜': 'M5 3h12a3 3 0 013 3v12a3 3 0 01-3 3H8a3 3 0 01-3-3V7H3V5a2 2 0 012-2zm4 5v2h8V8zm0 4v2h8v-2zm0 4v2h5v-2z',
  '🎴': 'M5.5 2h9A2 2 0 0116.5 4v16a2 2 0 01-2 2h-9a2 2 0 01-2-2V4a2 2 0 012-2zM18 5.5l1.9.5a2 2 0 011.4 2.4L18 20.6z', '🔎': MAG_D, '🔍': MAG_D,
  '✖': 'M4.2 6.3l2.1-2.1L12 9.9l5.7-5.7 2.1 2.1-5.7 5.7 5.7 5.7-2.1 2.1-5.7-5.7-5.7 5.7-2.1-2.1 5.7-5.7z', '🗡': SWORD_D, '⚔': SWORD_D,
  'ℹ': 'M12 2a10 10 0 110 20 10 10 0 010-20zm-1.3 8v8h2.6v-8zm0-4v2.6h2.6V6z', '💎': 'M6 3h12l4.5 6L12 22 1.5 9z',
  '📤': 'M12 2l6 6h-4v7h-4V8H6zM3 14h3v5h12v-5h3v8H3z', '➡': 'M3 10h11V5l8 7-8 7v-5H3z', '↩': 'M9 3v4h6a7 7 0 010 14h-3v-3h3a4 4 0 000-8H9v4L2 8.5z',
  '🔄': 'M12 3a9 9 0 018.5 6H23l-4 5-4-5h2.2A6 6 0 006.4 8L4 6.2A9 9 0 0112 3zM1 15l4-5 4 5H6.8a6 6 0 0010.8 1l2.4 1.8A9 9 0 013.5 15z', '↻': 'M12 3a9 9 0 018.5 6H23l-4 5-4-5h2.2A6 6 0 106.3 15.7l-2.4 1.8A9 9 0 0112 3z',
  '▶': 'M6 3l15 9-15 9z', '◀': 'M18 3L3 12l15 9z', '⏮': 'M4 3h3v18H4zM21 3L8 12l13 9z', '⏭': 'M17 3h3v18h-3zM3 3l13 9-13 9z',
  '💾': 'M3 3h14l4 4v14H3zm4 0v6h9V3zm0 11v7h10v-7z', '🚫': 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 3a7 7 0 00-5.6 11.2l9.8-9.8A7 7 0 0012 5zm5.6 2.8l-9.8 9.8A7 7 0 0017.6 7.8z',
  '⚠': 'M12 2l11 20H1zm-1.3 7v6h2.6V9zm0 8v2.6h2.6V17z', '📄': 'M5 2h9l6 6v14H5zM8 11v2h9v-2zm0 4v2h9v-2z',
  '⛶': 'M3 3h7v3H6v4H3zm11 0h7v7h-3V6h-4zM3 14h3v4h4v3H3zm15 0h3v7h-7v-3h4z', '☺': 'M12 2a10 10 0 110 20 10 10 0 010-20zM8.5 8a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm7 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM7 14a5 5 0 0010 0z',
  '⚙': 'M19.4 13a7.5 7.5 0 000-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 00-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 00-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 000 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1l.4 2.6h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM12 15.5a3.5 3.5 0 110-7 3.5 3.5 0 010 7z',
  '＋': 'M10.5 3h3v7.5H21v3h-7.5V21h-3v-7.5H3v-3h7.5z', '▦': 'M8 2h11a2 2 0 012 2v13a2 2 0 01-2 2H8a2 2 0 01-2-2V4a2 2 0 012-2zM3 6h1.5v13.5A1.5 1.5 0 006 21h12v1.5H5.5A2.5 2.5 0 013 20z',
  '▣': 'M4 3h7a3 3 0 013 3v15a2.5 2.5 0 00-2.5-2.5H4zM20 3h-3a3 3 0 00-2 .8V20a2.5 2.5 0 012-1h3z', '?': 'M12 2a10 10 0 110 20 10 10 0 010-20zm-1.4 14.3V19h2.8v-2.7zM12 5.5c-2.4 0-4 1.4-4.2 3.6h2.8c.1-.9.6-1.4 1.4-1.4.9 0 1.4.5 1.4 1.2 0 .7-.4 1.1-1.3 1.7-1.2.8-1.8 1.6-1.7 3.3v.4h2.7v-.3c0-.8.3-1.2 1.2-1.8 1.1-.7 1.9-1.6 1.9-3.1 0-2.1-1.7-3.6-4.2-3.6z', '－': 'M3 10.5h18v3H3z', '🌀': ''
};
/** one silhouette as inline SVG (k = the symbol); '' for an unknown or dropped symbol */
const icoSVG = (k, cls) => IC_D[k] ? `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${IC_D[k]}"/></svg>` : '';
const IC_RE = new RegExp('(' + Object.keys(IC_D).filter(k => !'?▦▣＋－'.includes(k)).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')️? ?', 'g');   // tile-only symbols ('?', the grids, + / -) are never read out of a label
const iconize = t => esc(t).replace(IC_RE, (m, k) => icoSVG(k));
function paintModal() {
  const c = MODAL.cfg, kind = modalKind(c), btns = modalBtns(), vis = btns.filter(b => !b.hidden);
  const title = String(c.title || ''), plain = title.replace(IC_RE, '').trim();
  $('modal-card-title').innerHTML = camelBreak(iconize(title)); $('modal-card-title').classList.toggle('long', plain.length > 34);
  $('modal-card-desc').innerHTML = camelBreak(c.flash && MODAL.stage === 0 ? c.flash + '<br>Do you want to use Flash Timing?' : c.html || '');
  $('modal-actions').classList.toggle('vlist', !!c.flash && MODAL.stage === 1);
  const mb = dq('#action-modal .modal-box');
  if (mb) { mb.classList.toggle('wide', !!c.wide); mb.dataset.kind = kind; mb.classList.toggle('same', plain.toUpperCase().includes(kind) || kind === 'CHOICE' || kind === 'INFO'); mb.classList.toggle('lose', kind === 'RESULT' && /DEFEAT/.test(c.title)); }
  /* 2026-11-08 owner review: an option that is a card becomes one fixed-size button - its text on the left (scrolls past three lines),
     the card picture on the right (tap = card info); the separate card strip above the buttons then drops the cards it repeats */
  const cid = cardOfBtn(c);
  const used = new Set();
  const cardBtn = (b, i, id) => {
    used.add(id); const card = CARDS[id], lab = String(b.label || '').replace(IC_RE, '').trim();
    /* 2026-11-08 (b): one look for every card option - the card name, a small zone tag, then the effect as a sentence (the printed
       paragraph of the trigger when the engine names it, b.trg) in regular weight; no special colour (only a disabled state) */
    let head = '', rest = lab;
    const at = cbNorm(lab).indexOf(cbNorm(card.name));
    if (cbNorm(lab) === cbNorm(card.name)) rest = plainFx(card), head = card.name;
    else if (at >= 0 && lab.toLowerCase().includes(card.name.toLowerCase())) {      // "Manifest: NAME" names no effect: the card text follows
      const k = lab.toLowerCase().indexOf(card.name.toLowerCase()), pre = lab.slice(0, k).replace(/[:\s]+$/, '');
      head = card.name; rest = [pre, lab.slice(k + card.name.length).replace(/^\s*(\[from [^\]]*\]|\[from Soul State\])?\s*[:—-]?\s*/, '') || (pre ? plainFx(card) : '')].filter(Boolean).join(' · ');
    }
    if (b.trg && typeof fxParagraph === 'function') { const para = fxParagraph(card, b.trg, b.trgN); if (para && para.replace(/[^a-z]/gi, '').length > String(b.trg).replace(/[^a-z]/gi, '').length + 4) rest = (b.pay ? b.pay + ' · ' : '') + para; }
    const zone = b.zone ? `<span class="fx-tag zone">${esc(b.zone)}</span>` : '';
    const tx = head ? `<span class="cb-hd"><b class="cb-nm">${nameHTML(head)}</b>${zone}</span>${rest ? `<span class="cb-fx${rest.includes(plainFx(card)) ? ' lite' : ''}">${esc(rest)}</span>` : ''}` : `${zone}${esc(lab)}`;
    return `<button class="modal-btn cardbtn${/\bcancel\b/.test(b.cls || '') ? ' cancel' : ''}" ${b.dis ? 'disabled' : ''} data-mi="${i}"><span class="cb-tx">${tx}</span><span class="cb-art" data-cbzoom="${esc(id)}" title="Card info">${cardFaceHTML(card, false)}</span></button>`;
  };
  $('modal-actions').innerHTML = btns.map((b, i) => b.hidden ? '' : cid(b) ? cardBtn(b, i, cid(b)) :
    `<button class="modal-btn ${b.cls || ''}" ${b.dis ? 'disabled' : ''} data-mi="${i}">${iconize(titleCase(b.label))}</button>`).join('')
    + (c.peek && (G || ON.frame) ? `<button class="modal-btn blue" data-peek="1">${icoSVG('🔍')}View Field</button>` : '');
  /* one look for every dialog (mk-glue.css, "DIALOGS"): the one main button first and slanted; short second choices side by side, long ones one per line; a list of card options scrolls with its text */
  const A = $('modal-actions'), pri = vis.filter(b => /\bprimary\b/.test(b.cls || '') && !cid(b)).length, sec = vis.filter(b => !/\bprimary\b/.test(b.cls || '')).map(b => String(b.label || '').replace(IC_RE, '').trim().length).concat(c.peek && (G || ON.frame) ? [10] : []);
  A.classList.toggle('cards', used.size > 0); A.classList.toggle('many', pri > 1); A.classList.toggle('two', !used.size && pri < 2 && sec.length > 1 && Math.max(...sec) <= 19); A.classList.toggle('odd', sec.length % 2 === 1);
  requestAnimationFrame(() => dqa('#modal-actions .modal-btn.primary').forEach(b => { const h = /** @type {HTMLElement} */ (b); h.classList.remove('tall'); h.style.setProperty('--h', String(h.offsetHeight)); h.classList.toggle('tall', h.offsetHeight > 52); }));      // the lean of the main button follows its height; one of several lines stays upright
  if (used.size) {
    dqa('#modal-card-desc .card-strip .mull-card').forEach(e => { if (used.has(e.dataset.v)) e.remove(); });
    dqa('#modal-card-desc .card-strip').forEach(e => { if (!e.children.length) { const h = e.previousElementSibling; if (h && h.classList.contains('strip-head')) h.remove(); e.remove(); } });
  }
}
const cbNorm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
/** effect text of a card as one plain line (for the card buttons) */
const plainFx = card => descText(card.desc || card.text || '').replace(/⟦([^⟧]*)⟧/g, '$1').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
/** which card a dialog button stands for: its value is a card id of the dialog, or its label starts with the name of one */
function cardOfBtn(c) {
  const ids = (c.cards || []).map(x => (typeof x === 'string' ? x : x && x.id)).filter(id => CARDS[id]);
  const own = b => (b && !b.hidden && b.value != null && b.card && CARDS[b.card] ? b.card : null);   // the engine names the source card (b.card): no name matching needed
  if (!ids.length) return own;
  const byName = ids.map(id => [cbNorm(CARDS[id].name), id]).filter(x => x[0]).sort((a, b) => b[0].length - a[0].length);
  return b => {
    if (!b || b.value == null || b.hidden) return null;
    if (own(b)) return own(b);
    if (typeof b.value === 'string' && ids.includes(b.value)) return b.value;
    const l = cbNorm(String(b.label || '').replace(IC_RE, ''));
    const hit = byName.find(([n]) => l.startsWith(n)); return hit ? hit[1] : null;
  };
}
/* a message of the page itself (log, glossary, import notes): a plain modal, not an engine decision, so it is not part of the port record */
function uiInfo(title, html) { return modal({ uiOnly: true, title, html, buttons: [{ label: 'Close', cls: 'cancel', value: null }] }); }
function modal(cfg) {
  return new Promise(resolve => {
    if (MODAL && MODAL.resolve) { const r = MODAL.resolve; MODAL = null; r(null); }
    { const zo = $('zoom-overlay'); if (zo) zo.classList.remove('top'); }   // a new dialog (e.g. a glossary pop-up from the card info) goes above the zoom again
    /* v0.104.0 (A1e fix): only modals that stand for an engine decision go into the input record; UI-only dialogs
       (card menus, zone views, info/confirm prompts) are not part of a match's record, so replaying a record now hits
       exactly one recorded answer per engine prompt (a UI menu's answer used to close the replay's own modal and diverge). */
    matchOverlaysOff(false);
    MODAL = { resolve: v => { if (!cfg.uiOnly) recIn({ m: v === undefined ? null : v }); resolve(v); }, cfg, stage: cfg.flash ? 0 : 1 };
    paintModal();
    if (/Flash Timing/.test(cfg.title || '')) aeRibbon('YOUR FLASH TIMING'); else if (/VICTORY|DEFEAT|MATCH OVER/.test(cfg.title || '')) aeRibbon(null);
    $('action-modal').classList.add('active');
  });
}
let PEEK = null;
const peekBoard = () => { if (ON.frame) renderOnline(); else if (G) render(); };
function endPeek(silent) {
  if (!PEEK) return;
  PEEK = null; $('action-modal').classList.remove('peeking'); $('peek-bar').classList.remove('active');
  if (!silent) { if (MODAL) paintModal(); peekBoard(); }
}
function paintPeek() {
  if (!PEEK) return;
  const c = PEEK.cfg; PEEK.btns = (c.peekButtons ? c.peekButtons() : []);
  $('peek-text').innerHTML = camelBreak(`<b>${esc(c.title)}</b>${c.peekHTML ? '<br>' + c.peekHTML() : '<br>Viewing the field.'}`);
  $('peek-btns').innerHTML = PEEK.btns.map((b, i) => `<button class="modal-btn ${b.cls || ''}" ${b.dis ? 'disabled' : ''} data-peekfn="${i}">${esc(titleCase(b.label))}</button>`).join('') + '<button class="modal-btn primary" data-peekfn="back">↩ Back to Dialog</button>';
}
function startPeek() {
  if (!MODAL) return;
  PEEK = { cfg: MODAL.cfg, btns: [] };
  $('action-modal').classList.add('peeking'); paintPeek(); $('peek-bar').classList.add('active'); peekBoard();
}
function peekRefresh() { if (PEEK) { paintPeek(); peekBoard(); } }
function closeModal(val = null) {
  endPeek(true);
  $('action-modal').classList.remove('active');
  const m = MODAL; MODAL = null;
  if (m && m.resolve) m.resolve(val);
}
function modalPress(i) {
  if (!MODAL) return;
  const b = modalBtns()[i]; if (!b || b.dis) return;
  if (b.value === '__flash1' || b.value === '__flash0') { MODAL.stage = b.value === '__flash1' ? 1 : 0; paintModal(); return; }
  if (MODAL.cfg.onPress && MODAL.cfg.onPress(b.value, b)) { paintModal(); return; }
  closeModal(b.value);
}
let PICK = null;
function clearPick() {
  if (!PICK) return;
  const r = PICK.res; PICK = null; document.documentElement.classList.remove('picking'); $('pick-bar').classList.remove('active'); aeStrip(null); r(null);
}
/* the field pick of a 'pick' decision (05b-decide.js); decide() throws ABORT when the match changed meanwhile */
const pickIcon = html => html.replace(/^(\S+) /, (m, e) => IC_D[e] ? icoSVG(e, 'pk-ic') + ' ' : m);   // owner 2026-11-15: a leading emoji shows as its silhouette (local and online pick bars)
function webPick(cfg) {
  clearPick(); matchOverlaysOff(false);
  return new Promise(res => {
    PICK = { uids: new Set(cfg.uids), mark: cfg.mark, buttons: cfg.buttons || [], res };
    $('pick-text').innerHTML = camelBreak(pickIcon(String(cfg.text || '')));
    $('pick-btns').innerHTML = PICK.buttons.map((b, i) => `<button class="modal-btn ${b.cls || ''}" data-pk="${i}">${esc(titleCase(b.label))}</button>`).join('');
    document.documentElement.classList.add('picking'); $('pick-bar').classList.add('active');
    render();
    aeStrip(/\bblock\b/i.test(cfg.text || '') && /attacks/.test(cfg.text || '') ? 'BLOCK?' : null);   // after render: placed above the step band's log line
    setTimeout(() => { const e = document.querySelector('.tcg-card.pickable'); if (e) e.scrollIntoView({ inline: 'center', block: 'nearest' }); }, 60);
  }).then(v => {
    document.documentElement.classList.remove('picking'); $('pick-bar').classList.remove('active'); aeStrip(null);
    PICK = null; peekBoard();
    recIn({ k: 'pick', v: v === undefined ? null : v });
    return v;
  });
}

/* the payment dialog of a 'payment' decision (05b-decide.js): Reserve, field cores and the Soul Core, with View Field taps */
const PAY_LAST = {};      // card kind -> last Manual choice {sourceKey: n}
async function webPayment(card, c, L) {
  const p = G.p.player;
  const src = [{ key: 'reserve', label: 'Reserve', max: p.reserve.n }]
    .concat(fieldList(p).filter(f => freeCores(f) > 0).map(f => ({ key: String(f.uid), label: `${CARDS[f.id].name} (field)`, max: freeCores(f), f })))
    .concat(p.reserve.soul ? [{ key: 'rsoul', label: '✨ Soul Core (Reserve)', max: 1 }] : [])
    .concat(fieldList(p).filter(f => f.soul && !isGW(f)).map(f => ({ key: 'fsoul:' + f.uid, label: `✨ Soul Core on ${CARDS[f.id].name}`, max: 1, f, soul: true })))
    .filter(s => s.max > 0);
  const soulSrc = src.find(s => s.key === 'rsoul' || s.key.startsWith('fsoul:'));
  const sel = {}; src.forEach(s => { sel[s.key] = 0; });
  const total = () => src.reduce((a, s) => a + sel[s.key], 0);
  const fillAuto = () => {      // the same plan the Automatic mode would use; when that keeps cores back for the new Spirit and cannot pay, take whatever pays (Soul Core last)
    src.forEach(s => { sel[s.key] = 0; }); const ap = c > 0 ? cpuPaymentPlan(p, c, L) : { reserve: 0, by: {} };
    const nonSoul = src.filter(x => !x.soul && x.key !== 'rsoul').reduce((a, x) => a + x.max, 0);
    if (ap && !(G.payMode === 'manual' && (ap.rsoul || ap.fsoul) && nonSoul >= c)) { sel.reserve = ap.reserve || 0; if (ap.rsoul) sel.rsoul = 1; if (ap.fsoul) sel['fsoul:' + ap.fsoul] = 1; for (const [u, k] of Object.entries(ap.by)) sel[u] = k; return; }
    let need = c; for (const s of src.filter(x => !x.soul && !x.key.includes('soul')).concat(src.filter(x => x.soul || x.key.includes('soul')))) { const k = Math.min(need, s.max); sel[s.key] = k; need -= k; }
  };
  const kind = card.type, mem = PAY_LAST[kind];      // K (2026-11-10): the dialog opens ready to Pay: last choice of this card kind when it still fits, else the Auto plan; Soul Core never prefilled
  if (c > 0) {
    if (G.payMode === 'manual' && mem && Object.entries(mem).reduce((a, [k, n]) => a + n, 0) === c && Object.entries(mem).every(([k, n]) => (src.find(x => x.key === k) || { max: -1 }).max >= n)) Object.assign(sel, mem); else fillAuto();
  }
  const build = () => {
    const perCard = {}; src.forEach(s => { if (s.f) perCard[s.f.uid] = (perCard[s.f.uid] || 0) + sel[s.key]; });
    const warn = fieldList(p).filter(f => perCard[f.uid] > 0 && isSpiritForm(CARDS[f.id]) && totalCores(f) - perCard[f.uid] < minCores(CARDS[f.id]))
      .map(f => `<div class="warn-note">${esc(CARDS[f.id].name)} will be depleted.</div>`).join('');
    const rows = src.map((s, i) => `<div class="pay-row"><span class="l">${esc(s.label)} — ${s.max}</span><button class="pay-btn" data-mi="${2 * i}" aria-label="Fewer ${esc(s.label)}">−</button><b>${sel[s.key]}</b><button class="pay-btn" data-mi="${2 * i + 1}" aria-label="More ${esc(s.label)}">+</button></div>`).join('');
    const btns = [];
    src.forEach(s => { btns.push({ value: 'dec:' + s.key, hidden: true }); btns.push({ value: 'inc:' + s.key, hidden: true }); });
    btns.push({ label: 'Auto', value: 'auto' });
    btns.push({ label: 'Pay', cls: 'primary', value: 'ok', dis: total() !== c });
    btns.push({ label: 'Cancel', cls: 'cancel', value: null });
    return { html: `${c ? `Choose ${c} core${c === 1 ? '' : 's'} to pay (selected ${total()}/${c}).` : 'Nothing to pay.'}${L ? (isSpiritForm(card) ? ' Next you place the cores on the new card.' : '') : ''}${rows}${warn}`, buttons: btns };
  };
  const refresh = () => { Object.assign(MODAL.cfg, build()); if (PEEK) peekRefresh(); else paintModal(); };
  const cfg = Object.assign({ title: `Pay for ${card.name}`, peek: true,
    peekHTML: () => `Selected ${total()}/${c} · Tap a glowing card to take 1 of its cores (tap again at the limit to reset).<br>Reserve: ${sel.reserve || 0}/${p.reserve.n}`,
    peekButtons: () => (soulSrc ? [{ label: sel[soulSrc.key] ? '✨ Soul Core ✓' : '✨ Use Soul Core', cls: 'purple', dis: !sel[soulSrc.key] && total() >= c, act: () => { sel[soulSrc.key] = sel[soulSrc.key] ? 0 : 1; refresh(); } }] : []).concat([
      { label: 'Auto', cls: 'blue', dis: false, act: () => { fillAuto(); refresh(); } },
      { label: 'Reserve −', cls: 'blue', dis: !(sel.reserve > 0), act: () => { sel.reserve--; refresh(); } },
      { label: 'Reserve +', cls: 'blue', dis: !(src[0] && src[0].key === 'reserve' && sel.reserve < src[0].max && total() < c), act: () => { sel.reserve++; refresh(); } },
      { label: `Pay (${total()}/${c})`, cls: 'primary', dis: total() !== c, act: () => closeModal('ok') }
    ]),
    tappable: uid => src.some(s => s.f && s.f.uid === uid && !s.soul),
    selected: uid => sel[String(uid)] || 0,
    onFieldTap: uid => {
      const s = src.find(x => x.f && x.f.uid === uid && !x.soul); if (!s) return;
      if (sel[s.key] < s.max && total() < c) sel[s.key]++; else sel[s.key] = 0;
      refresh();
    },
    onPress: v => {
    if (typeof v !== 'string' || v === 'ok') return false;
    if (v === 'auto') { fillAuto(); Object.assign(MODAL.cfg, build()); return true; }
    const i = v.indexOf(':'), op = v.slice(0, i), key = v.slice(i + 1), s = src.find(x => x.key === key); if (!s) return true;   // keys like 'fsoul:12' hold a colon (v0.91.0 fix)
    if (op === 'inc' && sel[key] < s.max && total() < c) sel[key]++;
    if (op === 'dec' && sel[key] > 0) sel[key]--;
    Object.assign(MODAL.cfg, build());
    return true;
  } }, build());
  const v = c > 0 ? await modal(cfg) : 'ok';      // cost 0: no dialog (the place step below still asks)
  if (v !== 'ok') return null;
  if (c > 0) { PAY_LAST[kind] = {}; src.forEach(x => { if (sel[x.key] > 0 && !x.soul && x.key !== 'rsoul') PAY_LAST[kind][x.key] = sel[x.key]; }); if (Object.keys(PAY_LAST[kind]).reduce((a, k) => a + PAY_LAST[kind][k], 0) !== c) delete PAY_LAST[kind]; }
  const plan = { reserve: sel.reserve || 0, by: {} };
  src.forEach(s => {
    if (!(sel[s.key] > 0)) return;
    if (s.key === 'rsoul') plan.rsoul = true;
    else if (s.soul) plan.fsoul = s.f.uid;
    else if (s.f) plan.by[s.f.uid] = sel[s.key];
  });
  if (G.payMode === 'manual' && L > 0 && isSpiritForm(card)) { const pl = await webPlace(card, plan, L); if (!pl) return null; plan.place = pl; }
  return plan;
}
/* Manual step 2: how many cores the new Spirit takes (at least its Lv1 cores) and from where; shows the level and BP per core count */
async function webPlace(card, plan, L) {
  const p = G.p.player, paid = plan.by || {};
  const src = [{ key: 'reserve', label: 'Reserve', max: p.reserve.n - plan.reserve }]
    .concat(fieldList(p).map(f => ({ key: String(f.uid), label: `${CARDS[f.id].name} (field)`, max: freeCores(f) - (paid[f.uid] | 0) })))
    .concat(p.reserve.soul && !plan.rsoul ? [{ key: 'rsoul', label: '✨ Soul Core (Reserve)', max: 1 }] : [])
    .concat(fieldList(p).filter(f => f.soul && plan.fsoul !== f.uid).map(f => ({ key: 'fsoul:' + f.uid, label: `✨ Soul Core on ${CARDS[f.id].name}`, max: 1 })))
    .filter(x => x.max > 0);
  const sel = {}; src.forEach(x => { sel[x.key] = 0; });
  const total = () => src.reduce((a, x) => a + sel[x.key], 0), room = src.reduce((a, x) => a + x.max, 0);
  const lvOf = n => { let i = -1; card.levels.forEach((l, k) => { if (n >= l.cores) i = k; }); return i; };
  const fillAuto = () => { src.forEach(x => { sel[x.key] = 0; }); let n = L; for (const x of src.filter(x => !x.key.includes('soul')).concat(src.filter(x => x.key.includes('soul')))) { const k = Math.min(n, x.max); sel[x.key] = k; n -= k; } };
  const build = () => {
    const t = total(), lv = lvOf(t), l = card.levels[lv];
    const rows = src.map((x, i) => `<div class="pay-row"><span class="l">${esc(x.label)} — ${x.max}</span><button class="pay-btn" data-mi="${2 * i}" aria-label="Fewer ${esc(x.label)}">−</button><b>${sel[x.key]}</b><button class="pay-btn" data-mi="${2 * i + 1}" aria-label="More ${esc(x.label)}">+</button></div>`).join('');
    const btns = []; src.forEach(x => { btns.push({ value: 'dec:' + x.key, hidden: true }); btns.push({ value: 'inc:' + x.key, hidden: true }); });
    btns.push({ label: 'Auto', value: 'auto' }, { label: 'Place', cls: 'primary', value: 'ok', dis: t < L }, { label: 'Cancel', cls: 'cancel', value: null });
    return { html: `Place cores on <b>${esc(card.name)}</b>: ${t} (minimum ${L}, up to ${room}).<br>${l ? `<b>Lv${lv + 1}</b> · BP ${l.bp}` : '<span class="warn-note">Below Lv1: the Spirit would be depleted.</span>'}${rows}`, buttons: btns };
  };
  fillAuto();
  const v = await modal(Object.assign({ title: `Place cores on ${card.name}`, onPress: v => {
    if (typeof v !== 'string' || v === 'ok') return false;
    if (v === 'auto') { fillAuto(); Object.assign(MODAL.cfg, build()); return true; }
    const i = v.indexOf(':'), op = v.slice(0, i), key = v.slice(i + 1), x = src.find(y => y.key === key); if (!x) return true;
    if (op === 'inc' && sel[key] < x.max) sel[key]++;
    if (op === 'dec' && sel[key] > 0 && total() > 0) sel[key]--;
    Object.assign(MODAL.cfg, build()); return true;
  } }, build()));
  if (v !== 'ok') return null;
  const q = { reserve: sel.reserve || 0, by: {} };
  src.forEach(x => { if (!(sel[x.key] > 0)) return; if (x.key === 'rsoul') q.rsoul = true; else if (x.key.startsWith('fsoul:')) q.fsoul = Number(x.key.slice(6)); else if (x.key !== 'reserve') q.by[x.key] = sel[x.key]; });
  return q;
}

