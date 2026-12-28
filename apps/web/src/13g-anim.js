/* ---------------------------------------------------------------------
   v0.92.0 U5b LIGHT BATTLE ANIMATIONS (roadmap item U, owner 2026-10-21; docs/DESIGN.md section 0, U5b)
   After every board render the page compares the board with the last one and plays short cues in the shared overlay layer
   #ae-fx (index.template.html, U5): attack beam from the attacker to its blocker or the defender's Life, Life core shatter,
   summon / deploy flash, destroy fade (a ghost where the card was), BP number pop, level-up glow, draw slide (the new hand card).
   Only transform / opacity animate (no layout change, X1 stays locked), 250-650 ms, every cue removes itself; nothing waits for
   them, so the engine and the CPU never slow down. Settings "Animations": Full / Reduced (fades only, no travel) / Off;
   reduced motion turns Full into Reduced; the default is Off under automation (tests) and nothing plays in sims (?sim=1).
   --------------------------------------------------------------------- */
const spdF = () => (SPEEDS[SETTINGS.speed] || 1) * aeTickPace();     // v0.138.0: Slow 1.8 / Normal 1 / Fast .45 / Instant .08 scales every cue below as it scales the engine's pauses
/* 2026-12-23 catch-up: when the queue is behind the board (measured up to 5.8 s), new cues play faster so the picture does not trail the game */
function aePace() { const lag = AE_END - performance.now(); return lag > 5000 ? 0.4 : lag > 3200 ? 0.6 : 1; }      // 2026-12-28: was 2500 / 1500, less than one played-card window (2.5 s), so every entrance after a window ran at 40 % of its length
let AE_PACE = null;                                 // one factor for one update: delays, durations and slots of its cues must agree
function aeTickPace() { if (AE_PACE === null) { AE_PACE = aePace(); Promise.resolve().then(() => { AE_PACE = null; }); } return AE_PACE; }
/** run fn when the cues already queued have played (now when nothing is queued): sound belongs to the picture, not to the engine */
function aeLater(fn) { const lag = AE_END - performance.now(); if (lag > 20 && !SIM && animMode() !== 'off') aeIn(fn, lag, fn); else fn(); }
function animMode() {                              // v0.99 U8a: an explicit choice wins; only Auto (no choice) follows the device's reduced motion
  if (SETTINGS.speed === 'instant') return 'off';  // Instant plays no cue: the board just changes
  const m = SETTINGS.anim;
  if (m === 'full' || m === 'reduced' || m === 'off') return m;
  if (navigator.webdriver) return 'off';
  return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
}
let ANIM = null;                                   // last board: { g, cards: Map uid -> {k, bp, lv, r}, hand: Set, life: {player, opponent}, att, blk }
const rectOf = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };
const visEl = sel => [...document.querySelectorAll(sel)].find(e => e.getBoundingClientRect().width > 0) || null;
/* 2026-11-09 owner: one movement at a time. Every cue belongs to a group (one card's summon, one destruction, one Life hit, the
   attack beam ...); a group starts only when the previous group has ended, and the cues inside one group play together.
   aeGroup(key) picks the group for the cues that follow in this tick; AE_END is when the last queued group ends; the engine
   waits for it after each pause (io.hold('anim'), 13e-host.js), so the game never runs ahead of its animations. */
let AE_END = 0, AE_GRP = null, AE_TICK = null, AE_SEQ = 0;
/* 2026-11-29 (Aegis function E8): a debug cue trace. cueTraceOn(true) starts recording every booked animation slot ({g group, start ms, dur ms, wait ms until it
   starts}, at most 500), cueTraceLog() returns the list; off by default and it never changes a cue, so the order and timing are the ones the queue gives. */
let CUE_TRACE = null;
function cueTraceOn(on) { CUE_TRACE = on ? [] : null; return CUE_TRACE; }
function cueTraceLog() { return CUE_TRACE; }
function aeGroup(key) {
  if (!AE_TICK) { AE_TICK = new Map(); Promise.resolve().then(() => { AE_TICK = null; AE_GRP = null; }); }
  if (!AE_TICK.has(key)) AE_TICK.set(key, null);      // v0.261: the start is fixed by the first cue booked; a group that books nothing must not hold an early start
  AE_GRP = key;
}
/** delay (ms from now) of the current group, and book its cue until `end` ms after that start */
function aeSlot(dur) {
  if (!AE_GRP || !AE_TICK || !AE_TICK.has(AE_GRP)) aeGroup('g' + (++AE_SEQ));
  let start = AE_TICK.get(AE_GRP); if (start == null) { start = Math.max(performance.now(), AE_END); AE_TICK.set(AE_GRP, start); }
  AE_END = Math.max(AE_END, start + dur);
  if (CUE_TRACE && CUE_TRACE.length < 500) CUE_TRACE.push({ g: AE_GRP, start: Math.round(start), dur: Math.round(dur), wait: Math.max(0, Math.round(start - performance.now())) });
  return Math.max(0, start - performance.now());
}
/** tests: drop the queue so the next cue starts at once (each test step checks its own cue) */
function aeQueueReset() { AE_END = 0; AE_GRP = null; AE_TICK = null; }
function animIdle() {                               // a promise that resolves when the queued cues have played (null: nothing queued)
  const left = AE_END - performance.now();
  return left > 20 && !SIM && animMode() !== 'off' && !navigator.webdriver ? new Promise(r => { AE_WAIT.add(r); setTimeout(() => { AE_WAIT.delete(r); r(); }, left); }) : null;
}
/** the running picture was skipped: the queue is free and whoever waits for it goes on */
const AE_WAIT = new Set();
function aeCut() { AE_END = 0; AE_GRP = null; AE_TICK = null; for (const r of AE_WAIT) r(); AE_WAIT.clear(); }
/* owner 2026-12-28 (cues came late, twice or not at all): every cue that waits in the queue has its timer here. A skip used to free the queue but leave these timers
   running, so old cues played over the new ones. aeIn(fn, ms, onSkip): onSkip runs at once when the queue is skipped (information, not decoration). */
const AE_JOBS = new Map();
function aeIn(fn, ms, onSkip = null) { const t = setTimeout(() => { AE_JOBS.delete(t); fn(); }, ms); AE_JOBS.set(t, onSkip); return t; }
const OWN_IDS = new Set(['in', 'fx', 'turn', 'slide']);
/** a tap: the board shows the result at once. Nothing that was booked before plays after it. */
function aeSkip() {
  if (SIM || animMode() === 'off') return; const now = []; for (const [t, f] of AE_JOBS) { clearTimeout(t); if (f) now.push(f); } AE_JOBS.clear();
  CV.L = []; PLAYED_Q = [];
  for (const a of new Set([...ALIVE_ANIMS, ...(document.getAnimations ? document.getAnimations().filter(a => OWN_IDS.has(a.id)) : [])])) { try { a.finish(); } catch (e) { /* already gone */ } }
  ALIVE_ANIMS.clear(); const L = $('ae-fx'); if (L) L.querySelectorAll('[class*="ae-a-"],.ae-rib,.ae-magic').forEach(x => x.remove());
  aeCut(); for (const f of now) f();
}
document.addEventListener('click', aeSkip, true);      // a click, not a touch: a finger that scrolls skips nothing
/* owner 2026-11-15: a cue is anchored to its card. `r` may be a function (see anc) that reads the card's rect when the cue really starts
   (cues wait in the queue while rows re-centre or scroll) and again on every frame while it shows, so a moving card never leaves its cue behind. */
/* PF9 item 2 (owner 2026-11-15): a card that has left the DOM gives null, so its waiting or showing cue is dropped instead of playing on the empty spot (was: the old rect). Revert: `|| fb` for a missing element */
/* online play (2026-12-25): the online board marks its cards and zones with ofield / ozone, so every selector here ends with $= and serves both boards */
const anc = (uid, fb) => () => { const e = document.querySelector(`[data-a$="field"][data-v$=":${uid}"]`); return e ? restOf(e) || fb : null; };
/** the same getter for a picture that must end where it was aimed, also when the card has left: the last place it was seen */
const ancLast = (uid, r0) => { const f = anc(uid, r0); let q = r0; return () => (q = f() || q); };
const aeAt = (r, f) => typeof r === 'function' ? () => { const q = r(); return q && (f ? f(q) : q); } : f && r ? f(r) : r;   // a rect or a live getter, mapped by f
const placeR = (d, r) => { d.style.left = r.x + 'px'; d.style.top = r.y + 'px'; d.style.width = r.w + 'px'; d.style.height = r.h + 'px'; };
function aeFx(cls, r, html, ms, place) {
  const L = $('ae-fx'), R = typeof r === 'function' ? r : null; if (!L || !r) return null;
  const d = document.createElement('div'); d.className = cls;
  place = place || (R ? x => { const q = R(); if (q) placeR(x, q); return !!q; } : null);
  if (!R) placeR(d, r);
  if (html) d.innerHTML = html;
  const f = spdF(); ms = (ms || 700) * f;
  const delay = aeSlot(ms);
  const go = () => {
    if (place && !place(d)) return;
    L.appendChild(d); setTimeout(() => d.remove(), ms);
    if (place) { const t = () => { if (!d.isConnected) return; if (place(d) === false) d.remove(); else requestAnimationFrame(t); }; requestAnimationFrame(t); }   // the card left: its cue goes with it
    if (f !== 1 && d.getAnimations) d.getAnimations().forEach(a => { a.updatePlaybackRate(1 / f); });   // the CSS cues keep their look, only their pace follows the speed
  };
  if (delay > 4) aeIn(go, delay); else go();
  return d;
}
function aeBeam(a, b, cpu, still, blk) {               // a, b: rect getters (anc); v0.124.0 U14d: a thick arrow from centre to centre (after the attacker has turned), scaled in from the attacker
  const place = d => { const A = a(), B = b(); if (!A || !B) return false;
    const x1 = A.x + A.w / 2, y1 = A.y + A.h / 2, dx = B.x + B.w / 2 - x1, dy = B.y + B.h / 2 - y1;
    placeR(d, { x: x1, y: y1 - 11, w: Math.hypot(dx, dy), h: 22 }); d.style.setProperty('--r', `rotate(${Math.atan2(dy, dx)}rad)`); return true; };
  aeFx(`ae-a-beam${blk ? ' snd-block' : ''}${cpu ? ' cpu' : ''}${still ? ' still' : ' arrow'}`, a, '', 850, place);
}
/* v0.126.0 U14d3: engine records 'core' and 'burst' (06-rules.js, 08-battle.js) arrive just before the board is redrawn, so the old DOM still
   holds both ends: a gem flies from one rect to the other (Full only; Reduced and Off draw nothing), and a flipped Burst turns face up where it was set. */
const CF_SEEN = {};                                // v0.151.0: explicit engine core cues of this board update ("side|from|to" -> count), so the board diff below never repeats them
function flyGem(a, b, side, soul, nth, torn = false) {            // a, b: rects or live getters; one core gem travels from a to b (Full only). torn: an effect takes it off a card
  const L = $('ae-fx'); if (!a || !b || !L) return;
  const d = document.createElement('div'); d.className = 'ae-a-fly' + (soul ? ' soul' : '') + (side === 'opponent' ? ' cpu' : '');
  const f = spdF(), q = aeSlot((480 + (nth || 0) * 110 + 350) * f), lag = (nth || 0) * 110 * f;
  const go = () => {                               // 2026-11-09: the gem appears only when its turn comes (it used to wait, visible, at its start)
    const live = typeof b === 'function' ? b : null; if (typeof a === 'function') a = a(); if (live) b = live(); if (!a || !b) return;   // PF9 item 2: ends read when the gem starts, not when it was queued
    const dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2;
    d.style.cssText = `left:${a.x + a.w / 2 - 10}px;top:${a.y + a.h / 2 - 10}px;width:20px;height:20px`;
    L.appendChild(d); if (torn) gemCrack(a);
    const run = d.animate([...(torn ? [{ transform: 'translate(0,0) scale(1.7) rotate(0)', opacity: 1 }, { transform: 'translate(-3px,-5px) scale(1.7) rotate(-16deg)', opacity: 1, offset: .14 }] : []), { transform: 'translate(0,0) scale(1.35)', opacity: 1, offset: torn ? .28 : 0 }, { transform: `translate(${dx}px,${dy}px) scale(.9)`, opacity: .95 }], { duration: 480 * f, delay: lag, fill: 'backwards', easing: 'cubic-bezier(.3,.1,.2,1)' });
    run.onfinish = () => { d.remove(); const g = 'land' + (++AE_SEQ); aeGroup(g); AE_TICK.set(g, performance.now()); aeFx('ae-a-land' + (side === 'opponent' ? ' cpu' : ''), { x: b.x, y: b.y, w: b.w, h: b.h }, '', 350); };
    if (live) { const t0 = performance.now() + lag, to = b, t = () => { if (!d.isConnected) return; const q = live(), k = Math.min(1, Math.max(0, (performance.now() - t0) / (480 * f))); if (q) { d.style.translate = `${(q.x + q.w / 2 - to.x - to.w / 2) * k}px ${(q.y + q.h / 2 - to.y - to.h / 2) * k}px`; if (k === 1) b = q; } requestAnimationFrame(t); }; requestAnimationFrame(t); }      // the target may still slide
    setTimeout(() => d.remove(), 900 * f + lag);
  };
  if (q > 4) aeIn(go, q); else go();
}
const coreEnd = (x, side) => ['reserve', 'void', 'trash', 'life', 'count'].includes(x) ? rectOf(visEl(`[data-a$="zone"][data-v="${side}:${x}"]`)) : anc(x, null)();
/* 2026-11-09 owner: engine core cues wait for the board update that follows them, so they play in the order of the update
   (the attack, a destruction, the Life break first; then the cores travel), not before it. Ends are read again after the redraw,
   so a gem lands where its card now stands; with no redraw within 250 ms they play anyway. */
let CF_PEND = [], CF_T = 0;
const isUid = z => !['reserve', 'void', 'trash', 'life', 'count'].includes(String(z));
function coreFly(ev) {
  if (SIM || animMode() !== 'full') return;
  const k = `${ev.side}|${ev.from}|${ev.to}`; CF_SEEN[k] = (CF_SEEN[k] || 0) + 1;
  CF_PEND.push({ ev, a: coreEnd(ev.from, ev.side), b: coreEnd(ev.to, ev.side) });
  if (!CF_T) CF_T = setTimeout(cfFlush, 250);
}
function cfFlush() {
  const L = CF_PEND; CF_PEND = []; clearTimeout(CF_T); CF_T = 0;
  for (const x of L) { const e = x.ev; aeGroup('core' + e.side); flyGem(() => coreEnd(e.from, e.side) || x.a, () => coreEnd(e.to, e.side) || x.b, e.side, e.kind === 'soul', e.nth, isUid(e.from) && !isUid(e.to)); }
}
/* v0.151.0: every other core move (summon payment, destroyed Spirit, Void and Life moves, effects without a cue) is found by comparing the cores in each place
   with the last board: places that lost cores send gems to places that gained them. Net moves only; cues the engine already sent are skipped. */
function coreFlows(prev, now, full) {
  if (!full) return;
  for (const side of ['player', 'opponent']) {
    const src = [], dst = [], P = prev.zn[side], N = now.zn[side];
    for (const z of ['reserve', 'trash', 'void', 'count', 'life']) { const d = N[z] - P[z]; if (d) (d < 0 ? src : dst).push({ id: z, n: Math.abs(d), r: () => rectOf(visEl(`[data-a$="zone"][data-v="${side}:${z}"]`)) }); }
    const uids = new Set(); for (const m of [prev.cards, now.cards]) for (const [u, c] of m) if (c.k === side) uids.add(u);
    for (const u of uids) {
      const a = prev.cards.get(u), b = now.cards.get(u), d = (b ? b.co : 0) - (a ? a.co : 0);
      if (d) (d < 0 ? src : dst).push({ id: u, n: Math.abs(d), r: b ? anc(u, b.r) : a.r });   // a card that left keeps the place it stood
    }
    let nth = 0; aeGroup('flow' + side);
    for (const s of src) for (const t of dst) {
      while (s.n > 0 && t.n > 0 && nth < 8) {
        s.n--; t.n--;
        const key = `${side}|${s.id}|${t.id}`;
        if (CF_SEEN[key] > 0) { CF_SEEN[key]--; continue; }
        flyGem(s.r, t.r, side, false, nth++, isUid(s.id) && now.cards.has(s.id) && (t.id === 'void' || (t.id === 'reserve' && !!now.turn && now.turn !== side)));      // the cards of the player whose turn it is may give cores by themselves
      }
    }
  }
}
/* v0.138.0: Draw Step, a card back slides from the deck to the hand (the opponent's pile to its hand pill) */
function drawFly(ev) {
  if (SIM || animMode() !== 'full') return;
  const ends = () => [rectOf(visEl(`[data-a$="zone"][data-v="${ev.side}:deck"]`)), ev.side === 'player' ? rectOf(visEl('.hand-area')) : rectOf(visEl('.opp-hand-pill'))], L = $('ae-fx'); if (!L || ends().some(x => !x)) return;
  const d = document.createElement('div'); d.className = 'ae-a-flyc' + (ev.side === 'opponent' ? ' cpu' : '');
  aeGroup('draw' + ev.side); const f = spdF(), q = aeSlot(460 * f);
  const go = () => { const [a, b] = ends(); if (!a || !b) return;      // PF9 item 2: read when the card starts to fly
    d.style.cssText = `left:${a.x + a.w / 2 - 14}px;top:${a.y + a.h / 2 - 19}px`; L.appendChild(d); const run = d.animate([{ transform: 'translate(0,0) scale(1.3)', opacity: 1 }, { transform: `translate(${b.x + b.w / 2 - a.x - a.w / 2}px,${b.y + b.h / 2 - a.y - a.h / 2}px) scale(.8)`, opacity: .6 }], { duration: 460 * f, fill: 'backwards', easing: 'ease-in-out' });
    run.onfinish = () => d.remove(); setTimeout(() => d.remove(), 900 * f); };
  if (q > 4) aeIn(go, q); else go();
}
const burstRect = side => [...document.querySelectorAll('#view-playmat .ba-card.set-burst')].map(rectOf).find(r => r && (side === 'opponent') === (r.y + r.h / 2 < innerHeight / 2));
function burstFlip(ev, r = burstRect(ev.side)) {
  if (SIM || animMode() !== 'full' || !CARDS[ev.id]) return;
  const L = $('ae-fx'); if (!r || !L) return;
  aeGroup('burst' + ev.side); const d = aeFx('ae-a-flip', { x: r.x - r.w * .3, y: r.y - r.h * .3, w: r.w * 1.6, h: r.h * 1.6 }, cardFaceHTML(CARDS[ev.id], true), 800);
  aliveBurst({ x: r.x - r.w * .5, y: r.y - r.h * .5, w: r.w * 2, h: r.h * 2 }, '#ffd56b', true);
  if (d) d.style.setProperty('--w', Math.round(r.w * 1.6) + 'px');
}
/* v0.216.0 (owner): a card the CPU just put on the field scrolls into view (row and page), so you see what was played; SIM and Off mode never reach this */
const cpuSide = k => !!(G && G.p[k] && G.p[k].cpu);      // owner 2026-11-13 (PF7.3): a CPU side's acting card; both sides in Watch CPU vs CPU
/** 13za-anchor.js: the row slides there when its turn comes; true: it had to move */
function focusNew(uid) { aeKeep(); const moved = aeShow([uid]); aeSettle(); return moved; }
/** v0.228.0 (CrossOver gap plan, D7): the first time a side's Key Card enters the Field a banner crosses the screen (card art, name, "KEY CARD"), once per match
    and side, ~1.5 s at Normal (it follows the speed setting; Reduced / Off / Instant show none). Original CSS only; display only, input is never blocked. */
function keyCut(uid, k) {
  const f = fieldList(G.p[k]).find(x => x.uid === uid), key = G.p[k].keySpirit; if (!f || !key || f.id !== key) return;
  G.keyCutDone = G.keyCutDone || {}; if (G.keyCutDone[k]) return; G.keyCutDone[k] = true;
  keyCutShow(uid, f.id, k, sideWord(k, '', 'CPU'));
}
function turnSlot(ms) { const q = aeSlot(ms); aeIn(() => snd('turncard'), q); return q; }
function keyCutShow(uid, id, k, who) {
  const c = CARDS[id], vw = innerWidth, vh = innerHeight, h = Math.round(Math.min(vh * .26, 150));
  aeGroup('key' + uid);
  aeFx('ae-a-keycut' + (k === 'opponent' ? ' cpu' : ''), { x: 0, y: Math.round(vh * .34), w: vw, h },
    `<i class="kc-art${imgCls(c.id)}" style="${colorSty(c)}${imgSty(c.id)}"></i><span class="kc-tx"><small>${k === 'opponent' || (G && G.watch && who !== 'OPPONENT') ? who + ' KEY CARD' : 'KEY CARD'}</small><b>${esc(c.name)}</b></span>`, 1200);
}
function animCues() {
  if (SIM || !G) { ANIM = null; return; }
  const mode = animMode(), cards = new Map();
  if (mode === 'off') { ANIM = null; return; }
  const old = ANIM && ANIM.g === G ? ANIM : null;
  for (const k of ['player', 'opponent']) for (const f of fieldList(G.p[k])) {
    const c = CARDS[f.id]; if (!c) continue;
    cards.set(f.uid, { k, id: f.id, co: (f.cores || 0) + (f.soul ? 1 : 0), how: f.how, by: f.howBy, br: bravesOf(f).length, ex: f.heavy ? 180 : f.exhausted ? 90 : 0, bp: isSpiritForm(c) ? bpOf(f) : null, lv: isSpiritForm(c) ? lvNo(f) : null, r: null });
  }
  const act = [G.attacker, G.blocker].map(f => (f ? f.uid : null));
  aeCarry(); if (old) aeFocus(old, { cards, att: act[0], blk: act[1] }, cpuSide);      // before the places are measured
  for (const [uid, c] of cards) c.r = rectOf(fieldEl(uid));
  const zn = {}; for (const k of ['player', 'opponent']) { const p = G.p[k]; zn[k] = { reserve: p.reserve.n + (p.reserve.soul ? 1 : 0), trash: p.trashCores.n + (p.trashCores.soul ? 1 : 0), void: p.void, count: p.count, life: p.life }; }
  const now = { g: G, cards, zn, hand: new Set(G.p.player.hand.map(h => h.uid)), life: { player: G.p.player.life, opponent: G.p.opponent.life },
    att: G.attacker ? G.attacker.uid : null, blk: G.blocker ? G.blocker.uid : null, turn: G.active };
  const prev = ANIM; ANIM = now; now.way = exitWay; now.pl = { player: pileOf(G.p.player), opponent: pileOf(G.p.opponent) };
  if (!prev || prev.g !== G || G.over) { for (const k in CF_SEEN) delete CF_SEEN[k]; CF_PEND = []; clearTimeout(CF_T); CF_T = 0; aeSettle(); return; }      // the first board of a match sets the baseline
  animPlay(prev, now, mode === 'full');
}
/** Plays the difference of two boards. net: the online board; nothing on that way may read G (an offline match can still be open behind it). */
function animPlay(prev, now, full, net) {
  const cards = now.cards, gone = [...prev.cards.keys()].some(u => !cards.has(u)), kept = AE_KEEP, jumped = !!kept && [...kept.values()].some(k => k.r);
  if (jumped || !gone || now.att !== prev.att || now.blk !== prev.blk) aeSettle();      // owner 2026-12-26: the row slides first (to a card that was out of view, or to make room), then the attack, block, summon or destruction plays
  /* 2026-11-09 owner: one board update plays in the order things happen: attack, new cards, destructions, the remaining cards
     sliding to their new places, the Life break, then the cores travelling (engine cues first, then the other net moves), and last
     the changes on each card (exhaust, level, BP). Each step is its own group in the queue (aeGroup), so they never overlap. */
  if (now.att && (now.att !== prev.att || (now.blk && now.blk !== prev.blk))) {
    const a = cards.get(now.att);
    if (a) {
      const t = now.blk && cards.get(now.blk), def = a.k === 'player' ? 'opponent' : 'player';
      aeGroup('att' + now.att); const lr = rectOf(visEl(`[data-a$="zone"][data-v="${def}:life"]`));
      aeBeam(anc(now.att, a.r), t ? anc(now.blk, t.r) : () => rectOf(visEl(`[data-a$="zone"][data-v="${def}:life"]`)) || lr, a.k === 'opponent', !full, !!t); if (t && full) shieldOpen(CARDS[t.id], anc(now.blk, t.r));
    }
  }
  for (const [uid, c] of cards) if (!prev.cards.has(uid)) { const kc = CARDS[c.id], isKey = net ? !!(now.key && now.key[c.k] === c.id) : !!G && G.p[c.k].keySpirit === c.id; if (full && kc && bigEnter(kc, isKey) && !PLAYED_Q.some(q => q.ev.id === c.id)) playedReveal({ id: c.id, side: c.k, who: net && ON.look ? onlineWho(c.k) : net ? (c.k === 'player' ? 'You' : 'Opponent') : undefined }, 'SUMMON');
    aeGroup('c' + uid); const ty = (CARDS[c.id] || {}).type; aeFx('ae-a-sum' + (c.k === 'opponent' ? ' cpu' : '') + (ty === 'Nexus' ? ' snd-nexus' : ty === 'Brave' ? ' snd-brave' : ''), anc(uid, c.r), '', 500); if (full) enterNew(uid, c, isKey);      /* its whole entrance is booked here, before the next group fixes its start */ if (full && !net) keyCut(uid, c.k); else if (full && now.key && now.key[c.k] === c.id && !(ON.cut = ON.cut || {})[c.k]) { ON.cut[c.k] = true; keyCutShow(uid, c.id, c.k, 'OPPONENT'); } }
  const fallen = [...prev.cards.keys()].filter(u => !cards.has(u) && (now.way ? now.way(u) : 'destroyed') === 'destroyed').length > 1;
  for (const [uid, o] of prev.cards) if (!cards.has(uid)) {
    const kg = kept && kept.get(uid), way = now.way ? now.way(uid) : 'destroyed'; if (kg && kg.r) o.r = kg.r;
    if (!way) continue; aeGroup(fallen && way === 'destroyed' ? 'dall' : 'd' + uid);      // it lies under another card now, or it is a Brave that combined
    if (way !== 'destroyed') { if (full && o.r) exitShow(o, kg, way); else aeFx('ae-a-gone', o.r, '', 300); continue; }
    aeFx('ae-a-die', o.r, '', 550);
    if (!full || !o.r) continue;
    aeGhost(o, kg);
    aeFx('ae-a-flash', o.r, '', 350); fallShow(o, kg);
    for (let i = 0; i < 6; i++) {
      const d = aeFx('ae-a-card-shard', { x: o.r.x + o.r.w / 2 - 6, y: o.r.y + o.r.h / 2 - 6, w: 12, h: 12 }, '', 700), a = i * Math.PI / 3 + 0.3;
      if (d) { d.style.setProperty('--dx', Math.round(Math.cos(a) * 54) + 'px'); d.style.setProperty('--dy', Math.round(Math.sin(a) * 54 + 10) + 'px'); }
    }
  }
  if (gone) aeSettle();          // a card left: it breaks first, then the others close the gap
  for (const k of ['player', 'opponent']) {
    if (!(now.life[k] < prev.life[k]) || lifeSeen(k)) continue;
    const r = () => rectOf(visEl(`[data-a$="zone"][data-v="${k}:life"]`)); if (!r()) continue; aeGroup('l' + k);      // PF9 item 2: follows the Life box
    if (!full) { aeFx('ae-a-hit', r, '', 450); continue; }
    lifeShow(r, prev.life[k] - now.life[k]);
    for (let i = 0; i < 6; i++) {
      const d = aeFx('ae-a-shard', aeAt(r, q => ({ x: q.x + q.w / 2 - 5, y: q.y + q.h / 2 - 5, w: 10, h: 10 })), '', 650);
      if (d) { const a = i * Math.PI / 3 + 0.4; d.style.setProperty('--dx', Math.round(Math.cos(a) * 42) + 'px'); d.style.setProperty('--dy', Math.round(Math.sin(a) * 42) + 'px'); }
    }
  }
  if (full) pilesPlay(prev, now);
  if (!net) cfFlush(); coreFlows(prev, now, full); for (const k in CF_SEEN) delete CF_SEEN[k];
  const wave = full ? [...cards].filter(([u, c]) => { const o = prev.cards.get(u); return o && o.ex > 0 && c.ex === 0; }) : []; if (wave.length > 1) for (const k of ['player', 'opponent']) { const L = wave.filter(x => x[1].k === k).map(x => x[0]); if (L.length > 1) { aeGroup('refresh' + k); refreshWave(L); } }
  for (const [uid, c] of cards) {
    const o = prev.cards.get(uid); if (!o) continue; aeGroup(c.ex === 0 && o.ex > 0 && wave.length > 1 ? 'refresh' + c.k : 'c' + uid);
    if (full && o.id !== c.id) flipShow(uid, c); if (full && c.br > o.br) dockShow(uid, c);
    if (full && c.ex !== o.ex) { const e0 = fieldEl(uid), e = e0 && turnOf(e0), run = e && e.getAnimations().find(a => a.id === 'turn'), from = run ? /** @type {KeyframeEffect} */ (run.effect).getKeyframes()[0].transform : `rotate(${o.ex}deg)`; if (run) run.cancel();      /* a second turn before the first was shown: one turn */ if (e && e.animate) e.animate([{ transform: from }, { transform: `rotate(${c.ex}deg)` }], { id: 'turn', duration: 280 * spdF(), delay: turnSlot(280 * spdF()), fill: 'backwards', easing: 'ease-out' }); }   // one Refresh = one level (180 -> 90 -> 0)
    if (c.lv != null && o.lv != null && c.lv !== o.lv) aeFx('ae-a-lv' + (c.lv < o.lv ? ' down' : ''), anc(uid, c.r), '', c.lv < o.lv ? 420 : 600);
    if (c.bp != null && o.bp != null && c.bp !== o.bp) aeFx('ae-a-bp' + (c.bp < o.bp ? ' down' : ''), anc(uid, c.r), `${c.bp > o.bp ? '+' : '−'}${Math.abs(c.bp - o.bp)}`, 650);
  }
  if (full) animAlive(prev, now);                  // 2026-11-08 (b): entrances, level-up pulse, Life shake (13y-alive.js)
  if (full) for (const uid of now.hand) if (!prev.hand.has(uid)) { const e = document.querySelector(`.hand-area [data-a="hand"][data-v="${uid}"]`); if (e) e.classList.add('ae-a-draw'); }
}
