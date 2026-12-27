/* ---------------------------------------------------------------------
   ANCHORED CARDS (owner review 2026-12-25): a Field card never moves before its turn.
   Every board update draws the whole board again. Three things used to move cards too early: the row scrolled to a new card at once, a cue that still waited
   in the queue was lost with the old elements (its card jumped to the end), and a slide replaced the turn of an exhausted card (both used `transform`).
   Now: aeKeep() notes where each Field card stands on the screen, and its running cues, right before the board is drawn; aeCarry() gives the cues to the new
   elements at the same moment of their run; aeSettle() holds every card at its old place and slides it to the new one in its own step of the queue.
   Slides use the CSS property `translate`, so they add to the turn. A destroyed card stays visible (aeGhost) until its destruction is played.
   Used by the offline board (13-render.js render, 13g-anim.js) and the online one (13i-online.js renderOnline).
   --------------------------------------------------------------------- */
/** @type {Map<number, any>|null} */
let AE_KEEP = null;
/** @type {Map<number, any>|null} */
let AE_DONE = null;      // the notes aeSettle has used (once per board)
const fieldEls = () => /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#app [data-a$="field"]')]);
const uidOf = el => Number(String(el.dataset.v).split(':').pop());
const isSlide = a => a.id === 'slide';
/* v0.286.0 (owner 2026-12-28: the Brave of a Brave Spirit lagged behind): a card on the Field is a slot (it holds the card, its Braves, tags and marks) and a body
   (the card, or the group of a card with its Braves). A slide moves the whole slot, a turn, a shake or a pulse moves the whole body, so nothing of it stays behind. */
const slotOf = el => /** @type {HTMLElement} */ (el.closest('.fslot,.slot') || el);
const bodyOf = el => /** @type {HTMLElement} */ (el.closest('.bv-grp') || el);
/** the element that turns when the card is exhausted: the group when the group itself is drawn turned */
const turnOf = el => { const b = bodyOf(el); return b.classList.contains('mid') ? el : b; };
const OWN_MOVE = new Set(['in', 'fx']);
/** element -> its script animations, asked once for the whole page: asking every card on its own cost a third of a board update on a slow phone. ms: an answer this old will do */
const RUNS = { t: -1e9, m: /** @type {Map<any, Animation[]>} */ (new Map()) };
function runsOf(ms = 0) {
  const n = performance.now(); if (n - RUNS.t <= ms) return RUNS.m; RUNS.m = new Map(); if (document.getAnimations) for (const a of document.getAnimations()) { if (a.constructor !== Animation || a.playState === 'finished') continue; const q = a.effect && /** @type {KeyframeEffect} */ (a.effect).target; if (q) { const L = RUNS.m.get(q); if (L) L.push(a); else RUNS.m.set(q, [a]); } }
  RUNS.t = performance.now(); return RUNS.m;
}
/** where the card stands: with the slide of its row, without its own entrance, shake or pulse (a picture on the card must not follow those) */
function restOf(el) {
  const B = bodyOf(el), S = slotOf(el); if (S === el || ![el, B].some(e => (runsOf(8).get(e) || []).some(a => OWN_MOVE.has(a.id))) || (B !== el && B.classList.contains('turn'))) return rectOf(el);
  const r = rectOf(S); if (!r) return null; let x = 0, y = 0, e = el; while (e && e !== S && S.contains(e)) { x += e.offsetLeft; y += e.offsetTop; e = /** @type {any} */ (e.offsetParent); } if (e !== S) { x -= S.offsetLeft; y -= S.offsetTop; }
  const w = el.offsetWidth, h = el.offsetHeight, cx = r.x + x + w / 2, cy = r.y + y + h / 2, t = el.classList.contains('exhausted') && !el.classList.contains('heavy'); return t ? { x: cx - h / 2, y: cy - w / 2, w: h, h: w } : { x: cx - w / 2, y: cy - h / 2, w, h };
}
function aeKeep() {
  AE_KEEP = null; if (SIM || animMode() === 'off') return;
  AE_KEEP = new Map(); const run = runsOf();
  for (const el of fieldEls()) {
    const r = rectOf(el); if (!r) continue;
    const S = slotOf(el), B = bodyOf(el), s = rectOf(S) || r, cues = [...new Set([el, B, S])].flatMap(q => (run.get(q) || []).map(a => ({ q, a }))).map(({ q, a }) => {
      const e = /** @type {KeyframeEffect} */ (a.effect); return { on: q === el ? 'el' : q === B ? 'body' : 'slot', id: a.id, frames: e.getKeyframes(), time: e.getTiming(), at: Number(a.currentTime) || 0, alive: ALIVE_ANIMS.has(a) }; });
    AE_KEEP.set(uidOf(el), { sx: s.x + s.w / 2, sy: s.y + s.h / 2, x: r.x + r.w / 2, y: r.y + r.h / 2, w: el.offsetWidth, h: el.offsetHeight, cues });
  }
}
function aeCarry() {
  if (!AE_KEEP) return;
  for (const el of fieldEls()) {
    const k = AE_KEEP.get(uidOf(el)); if (!k) continue;
    for (const c of k.cues) { if (isSlide(c)) continue; const a = (c.on === 'body' ? bodyOf(el) : c.on === 'slot' ? slotOf(el) : el).animate(c.frames, c.time); a.id = c.id; a.currentTime = c.at; if (c.alive) { ALIVE_ANIMS.add(a); a.onfinish = a.oncancel = () => ALIVE_ANIMS.delete(a); } }
  }
}
/** Bring cards into view without a movement of its own: the row jumps, and aeSettle() turns the jump into a slide. A card that is fully visible scrolls nothing. */
const inView = (el, row) => { const a = el.getBoundingClientRect(), b = row.getBoundingClientRect(); return a.left >= b.left - 2 && a.right <= b.right + 2 && a.top >= 0 && a.bottom <= innerHeight; };
function aeShow(uids) {
  let moved = false;
  for (const uid of uids) {
    const el = fieldEl(uid), row = el && el.closest('[data-scroll]'); if (!row) continue;
    if (inView(el, row)) continue; moved = true;
    try { el.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' }); } catch (_) { /* old WebView: skip */ }
  }
  return moved;
}
/** the first of these cards, when none of them is on the screen */
const aeShowOne = uids => { const L = uids.map(fieldEl).filter(Boolean); return L.length > 0 && !L.some(el => { const row = el.closest('[data-scroll]'); return !row || inView(el, row); }) && aeShow([uidOf(L[0])]); };
/** Owner 2026-12-26: the camera first. Brings the card that acts into view: the new cards of a `far` side, the attacker, the blocker; and when a change (exhausted, LV, BP)
 *  happens only on cards that are out of view, one of those, on either Field. animPlay / onlineShow then settle before they play anything. */
function aeFocus(prev, now, far) {
  const L = []; for (const [u, c] of now.cards) if (!prev.cards.has(u) && far(c.k)) L.push(u);
  if (now.att && now.att !== prev.att) L.push(now.att);
  if (now.blk && now.blk !== prev.blk) L.push(now.att, now.blk);
  let moved = aeShow(L.filter(Boolean)); const own = [...now.cards].filter(([u, c]) => !prev.cards.has(u) && !far(c.k)).map(x => x[0]); if (own.length) moved = aeShowOne(own) || moved;      // v0.285.0: the own new card too, when it would land out of view
  for (const k of ['player', 'opponent']) {
    if (L.some(u => { const c = now.cards.get(u); return c && c.k === k; })) continue;
    moved = aeShowOne([...now.cards].filter(([u, c]) => { const o = c.k === k && prev.cards.get(u); return o && (o.ex !== c.ex || o.lv !== c.lv || o.bp !== c.bp); }).map(x => x[0])) || moved;
  }
  return moved;
}
/** Before the board is drawn again: cards that will be gone and are out of view. The old row jumps to the first one, so its destruction plays where you can see it. */
function aeShowGone(live) {
  if (!AE_KEEP) return;
  for (const k of ['player', 'opponent']) {
    const gone = fieldEls().filter(el => el.dataset.v.startsWith(k + ':') && !live.includes(uidOf(el)));
    if (gone.length && aeShowOne(gone.map(uidOf))) for (const el of gone) { const q = AE_KEEP.get(uidOf(el)), r = rectOf(el); if (q && r) Object.assign(q, { r, sx: r.x + r.w / 2, sy: r.y + r.h / 2, x: r.x + r.w / 2, y: r.y + r.h / 2 }); }
  }
}
function aeSettle() {
  const K = AE_KEEP; if (!K || AE_DONE === K || animMode() !== 'full') return; AE_DONE = K;
  const ms = (isPC() ? 320 : 520) * spdF(), mv = []; let slot = -1;      // owner 2026-11-15 (PF8 n): phone rows re-centre, so the slide is slower there to stay readable
  const seen = new Set(), run = runsOf();
  for (const el of fieldEls()) {
    const S = slotOf(el); if (seen.has(S)) continue; seen.add(S);      // a Brave that can be picked carries the same number as its Spirit
    (run.get(S) || []).filter(isSlide).forEach(a => a.cancel());
    const k = K.get(uidOf(el)); if (!k || k.cues.some(c => c.id === 'in' && c.at < (Number(c.time.delay) || 0))) continue;      // a card whose summon still waits is not visible yet
    const r = rectOf(S); if (!r) continue;
    const dx = Math.round(k.sx - r.x - r.w / 2), dy = Math.round(k.sy - r.y - r.h / 2); if (Math.abs(dx) > 1 || Math.abs(dy) > 1) mv.push({ el: S, dx, dy, old: k.cues.find(isSlide) });
  }
  for (const m of mv) {
    let delay, duration = ms;
    if (m.old) { duration = Number(m.old.time.duration); const d = Number(m.old.time.delay) || 0, all = d + Number(m.old.time.duration); delay = Math.max(0, d - m.old.at); if (m.old.at > d) duration = Math.max(120, all - m.old.at); }      // it keeps its turn
    else { if (slot < 0) { aeGroup('slide'); slot = aeSlot(ms); } delay = slot; }
    m.el.animate([{ translate: `${m.dx}px ${m.dy}px` }, { translate: '0px 0px' }], { id: 'slide', duration, delay, fill: 'backwards', easing: 'cubic-bezier(.3,.1,.2,1)' });
  }
}
/** The destroyed card itself, held where it stood until its destruction (the cue group open now) starts. */
function aeGhost(o, k) {
  const L = $('ae-fx'), c = CARDS[o.id]; if (!L || !c || !k) return;
  const d = document.createElement('div'), f = spdF(); d.className = 'ae-a-ghost'; d.style.cssText = `left:${k.x - k.w / 2}px;top:${k.y - k.h / 2}px;width:${k.w}px;height:${k.h}px;rotate:${o.ex}deg`;
  d.innerHTML = cardFaceHTML(c, true); L.appendChild(d); if (k.r) d.style.opacity = '0';      // the row slides there first
  d.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.9' }], { duration: 420 * f, delay: aeSlot(550 * f), fill: k.r ? 'forwards' : 'both' }).onfinish = () => d.remove();
}
