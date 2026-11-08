/* ---------------------------------------------------------------------
   MODALS (promise based)
   --------------------------------------------------------------------- */
/* v0.91.0 U5 (docs/DESIGN.md U5 checklist): every modal names its kind in a chip (CSS draws it from data-kind) and a yes/no prompt
   (one primary button, the rest cancel) paints its primary yellow, the only yellow of the UI; titles, values and data-mi stay as they were */
function modalKind(c) {
  const t = c.title || '', vis = (c.buttons || []).filter(b => !b.hidden);
  return /Flash Timing/.test(t) ? 'FLASH TIMING' : /^Pay for /.test(t) ? 'PAYMENT' : /VICTORY|DEFEAT|MATCH OVER/.test(t) ? 'RESULT'
    : /Burst/.test(t) ? 'BURST' : /Order of triggered/.test(t) ? 'EFFECT ORDER' : /^(✨|🛡|⚡)/.test(t) ? 'EFFECT'
    : /Coin|Starting Hand|Contract card/.test(t) ? 'MATCH SETUP' : /Card Detail/.test(t) ? 'CARD'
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
const IC_D = {
  '✨': 'M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z', '⚡': 'M13 2L4 14h7l-1 8 9-12h-7z', '🛡': 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
  '🧊': 'M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7', '💥': 'M12 1l2.5 6.5L21 5l-3 6.5L23 14l-6.5 1L15 22l-3-5.5L9 22l-1.5-7L1 14l5-2.5L3 5l6.5 2.5z',
  '🪙': 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z', '📜': 'M6 3h12v15a3 3 0 01-3 3H6zM6 3a3 3 0 00-3 3v1h3M9 8h6M9 12h6M9 16h4',
  '🎴': 'M5 4h10a1 1 0 011 1v15a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM18 7l2 .5-3 13', '🔎': 'M10 3a7 7 0 100 14 7 7 0 000-14zM15 15l6 6',
  '✖': 'M5 5l14 14M19 5L5 19', '🗡': 'M14 3l7-1-1 7-9 9-3-3zM5 16l3 3M3 21l3-3', 'ℹ': 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.5',
  '💎': 'M6 3h12l4 6-10 13L2 9zM2 9h20M9 3l-2 6 5 13 5-13-2-6', '📤': 'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5', '➡': 'M4 12h16M14 6l6 6-6 6', '↩': 'M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-3',
  '🔄': 'M20 8a8 8 0 00-14-2M4 4v4h4M4 16a8 8 0 0014 2M20 20v-4h-4', '⚔': 'M4 4l16 16M20 4L4 20', '🌀': 'M12 12m-1 0a1 1 0 102 0 1 1 0 10-2 0M12 8a4 4 0 11-4 4 7 7 0 117 7',
  '▶': 'M7 4l13 8-13 8z', '◀': 'M17 4L4 12l13 8z', '⏮': 'M6 4v16M20 4L8 12l12 8z', '⏭': 'M18 4v16M4 4l12 8L4 20z', '💾': 'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6'
};
const IC_RE = new RegExp('(' + Object.keys(IC_D).join('|') + ')️?', 'g');
const iconize = t => esc(t).replace(IC_RE, (m, k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC_D[k]}"/></svg>`);
function paintModal() {
  const c = MODAL.cfg, kind = modalKind(c), btns = modalBtns(), vis = btns.filter(b => !b.hidden);
  const yes = kind !== 'RESULT' && kind !== 'MATCH SETUP' && vis.length >= 2 && vis.filter(b => /\bprimary\b/.test(b.cls || '')).length === 1 && vis.every(b => /\b(primary|cancel)\b/.test(b.cls || ''));
  $('modal-card-title').innerHTML = iconize(c.title || '');
  $('modal-card-desc').innerHTML = c.flash && MODAL.stage === 0 ? c.flash + '<br>Do you want to use Flash Timing?' : c.html || '';
  $('modal-actions').classList.toggle('vlist', !!c.flash && MODAL.stage === 1);
  const mb = dq('#action-modal .modal-box');
  if (mb) { mb.classList.toggle('wide', !!c.wide); mb.dataset.kind = kind; mb.classList.toggle('lose', kind === 'RESULT' && /DEFEAT/.test(c.title)); }
  $('modal-actions').innerHTML = btns.map((b, i) => b.hidden ? '' :
    `<button class="modal-btn ${b.cls || ''}${yes && /\bprimary\b/.test(b.cls || '') ? ' yes' : ''}" ${b.dis ? 'disabled' : ''} data-mi="${i}">${iconize(titleCase(b.label))}</button>`).join('')
    + (c.peek && G ? '<button class="modal-btn blue" data-peek="1">🔍 View Field</button>' : '');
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
    MODAL = { resolve: v => { if (!cfg.uiOnly) recIn({ m: v === undefined ? null : v }); resolve(v); }, cfg, stage: cfg.flash ? 0 : 1 };
    paintModal();
    if (/Flash Timing/.test(cfg.title || '')) aeRibbon('YOUR FLASH TIMING'); else if (/VICTORY|DEFEAT|MATCH OVER/.test(cfg.title || '')) aeRibbon(null);
    $('action-modal').classList.add('active');
  });
}
let PEEK = null;
function endPeek(silent) {
  if (!PEEK) return;
  PEEK = null; $('action-modal').classList.remove('peeking'); $('peek-bar').classList.remove('active');
  if (!silent) { if (MODAL) paintModal(); if (G) render(); }
}
function paintPeek() {
  if (!PEEK) return;
  const c = PEEK.cfg; PEEK.btns = (c.peekButtons ? c.peekButtons() : []);
  $('peek-text').innerHTML = `<b>${esc(c.title)}</b>${c.peekHTML ? '<br>' + c.peekHTML() : '<br>Viewing the field.'}`;
  $('peek-btns').innerHTML = PEEK.btns.map((b, i) => `<button class="modal-btn ${b.cls || ''}" ${b.dis ? 'disabled' : ''} data-peekfn="${i}">${esc(titleCase(b.label))}</button>`).join('') + '<button class="modal-btn primary" data-peekfn="back">↩ Back to Dialog</button>';
}
function startPeek() {
  if (!MODAL) return;
  PEEK = { cfg: MODAL.cfg, btns: [] };
  $('action-modal').classList.add('peeking'); paintPeek(); $('peek-bar').classList.add('active'); if (G) render();
}
function peekRefresh() { if (PEEK) { paintPeek(); if (G) render(); } }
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
function webPick(cfg) {
  clearPick();
  return new Promise(res => {
    PICK = { uids: new Set(cfg.uids), mark: cfg.mark, buttons: cfg.buttons || [], res };
    $('pick-text').innerHTML = cfg.text;
    $('pick-btns').innerHTML = PICK.buttons.map((b, i) => `<button class="modal-btn ${b.cls || ''}" data-pk="${i}">${esc(titleCase(b.label))}</button>`).join('');
    document.documentElement.classList.add('picking'); $('pick-bar').classList.add('active');
    render();
    aeStrip(/\bblock\b/i.test(cfg.text || '') && /attacks/.test(cfg.text || '') ? 'BLOCK?' : null);   // after render: placed above the step band's log line
    setTimeout(() => { const e = document.querySelector('.tcg-card.pickable'); if (e) e.scrollIntoView({ inline: 'center', block: 'nearest' }); }, 60);
  }).then(v => {
    document.documentElement.classList.remove('picking'); $('pick-bar').classList.remove('active'); aeStrip(null);
    PICK = null; if (G) render();
    recIn({ k: 'pick', v: v === undefined ? null : v });
    return v;
  });
}

/* the payment dialog of a 'payment' decision (05b-decide.js): Reserve, field cores and the Soul Core, with View Field taps */
async function webPayment(card, c, L) {
  const p = G.p.player;
  const src = [{ key: 'reserve', label: 'Reserve', max: p.reserve.n }]
    .concat(fieldList(p).filter(f => freeCores(f) > 0).map(f => ({ key: String(f.uid), label: `${CARDS[f.id].name} (field)`, max: freeCores(f), f })))
    .concat(p.reserve.soul ? [{ key: 'rsoul', label: '✨ Soul Core (Reserve)', max: 1 }] : [])
    .concat(fieldList(p).filter(f => f.soul).map(f => ({ key: 'fsoul:' + f.uid, label: `✨ Soul Core on ${CARDS[f.id].name}`, max: 1, f, soul: true })))
    .filter(s => s.max > 0);
  const soulSrc = src.find(s => s.key === 'rsoul' || s.key.startsWith('fsoul:'));
  const sel = {}; src.forEach(s => { sel[s.key] = 0; });
  const total = () => src.reduce((a, s) => a + sel[s.key], 0);
  const build = () => {
    const perCard = {}; src.forEach(s => { if (s.f) perCard[s.f.uid] = (perCard[s.f.uid] || 0) + sel[s.key]; });
    const warn = fieldList(p).filter(f => perCard[f.uid] > 0 && isSpiritForm(CARDS[f.id]) && totalCores(f) - perCard[f.uid] < minCores(CARDS[f.id]))
      .map(f => `<div class="warn-note">${esc(CARDS[f.id].name)} will be depleted.</div>`).join('');
    const rows = src.map((s, i) => `<div class="pay-row"><span class="l">${esc(s.label)} — ${s.max}</span><button class="pay-btn" data-mi="${2 * i}" aria-label="Fewer ${esc(s.label)}">−</button><b>${sel[s.key]}</b><button class="pay-btn" data-mi="${2 * i + 1}" aria-label="More ${esc(s.label)}">+</button></div>`).join('');
    const btns = [];
    src.forEach(s => { btns.push({ value: 'dec:' + s.key, hidden: true }); btns.push({ value: 'inc:' + s.key, hidden: true }); });
    btns.push({ label: 'Pay', cls: 'primary', value: 'ok', dis: total() !== c });
    btns.push({ label: 'Cancel', cls: 'cancel', value: null });
    return { html: `Choose ${c} core${c === 1 ? '' : 's'} to pay (selected ${total()}/${c}).${L ? ` The new card then takes ${L} more core${L === 1 ? '' : 's'} automatically.` : ''}${rows}${warn}`, buttons: btns };
  };
  const refresh = () => { Object.assign(MODAL.cfg, build()); if (PEEK) peekRefresh(); else paintModal(); };
  const cfg = Object.assign({ title: `Pay for ${card.name}`, peek: true,
    peekHTML: () => `Selected ${total()}/${c} · Tap a glowing card to take 1 of its cores (tap again at the limit to reset).<br>Reserve: ${sel.reserve || 0}/${p.reserve.n}`,
    peekButtons: () => (soulSrc ? [{ label: sel[soulSrc.key] ? '✨ Soul Core ✓' : '✨ Use Soul Core', cls: 'purple', dis: !sel[soulSrc.key] && total() >= c, act: () => { sel[soulSrc.key] = sel[soulSrc.key] ? 0 : 1; refresh(); } }] : []).concat([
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
    const i = v.indexOf(':'), op = v.slice(0, i), key = v.slice(i + 1), s = src.find(x => x.key === key); if (!s) return true;   // keys like 'fsoul:12' hold a colon (v0.91.0 fix)
    if (op === 'inc' && sel[key] < s.max && total() < c) sel[key]++;
    if (op === 'dec' && sel[key] > 0) sel[key]--;
    Object.assign(MODAL.cfg, build());
    return true;
  } }, build());
  const v = await modal(cfg);
  if (v !== 'ok') return null;
  const plan = { reserve: sel.reserve || 0, by: {} };
  src.forEach(s => {
    if (!(sel[s.key] > 0)) return;
    if (s.key === 'rsoul') plan.rsoul = true;
    else if (s.soul) plan.fsoul = s.f.uid;
    else if (s.f) plan.by[s.f.uid] = sel[s.key];
  });
  return plan;
}

