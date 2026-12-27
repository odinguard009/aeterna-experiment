/* ---------------------------------------------------------------------
   ENTRANCES (v0.285.0, docs/ai/battle-fx-plan.md F4, F5, F7): how a card comes onto the Field. Two layers in one step of the queue: the way it came (record `how` of
   the engine, rules/08c-pictures.js: Advent, Rebirth, Burst, from the Trash ...), then its rarity (six tiers, `rcode`). The large picture of an X-Rare and above is the
   played-card window (13l-emote.js) with a light column, once per card name and match; the card then dives from the window to its place. A Key Card shows its banner instead.
   Drawn on the canvas of 13gc-strike.js: draw(x = canvas, g = the card now {x, y, w, h, s, c1, c2, fx, fy = where it comes from}, p = 0..1).
   Also here: a Brave that combines, Magic by colour, the refresh wave, cards discarded or sent from the deck, the counter, the guard of an unaffected card.
   --------------------------------------------------------------------- */
const TIERS = { U: 2, R: 3, 'Awaken R': 3, 'Awaken CP': 3, P: 3, PB: 3, PC: 3, CP: 3, SJ: 3, KF: 3, KA: 3, M: 4, X: 5, 'Contract X': 5, 'Awaken X': 5, AX: 5, NX: 5, PX: 5, EX: 5, XX: 6, XV: 6, PXV: 6, LM: 6 };
const tierOf = c => (c && TIERS[c.rcode]) || 1;
const TIER_MS = [0, 500, 550, 700, 850, 850, 950];
const BIG = { id: null, seen: new Set() };
/** the large picture for this card? Once per name and match, not with Short, not for a Key Card that has its banner */
function bigEnter(c, key) { if (tierOf(c) < 5 || key || fxShort() || animMode() !== 'full') return false; const m = typeof ON !== 'undefined' && ON.sock ? ON : G; if (BIG.id !== m) { BIG.id = m; BIG.seen = new Set(); } return !BIG.seen.has(c.name); }
const zoneRect = (k, z) => rectOf(visEl(`[data-a$="zone"][data-v="${k}:${z}"]`));
const zoneOf = (k, z) => zoneRect(k, z) || (z === 'soulstate' ? zoneRect(k, 'soul') : z === 'trash' ? zoneRect(k, 'trashcards') : null);

const fxMix = (a, b, t) => a + (b - a) * t;
function smoke(x, cx, cy, r, n, p, col, a) { for (let i = 0; i < n; i++) { const t = i / n * TAU + p * 2, q = r * (.4 + fxRnd(i) * .6); spr(x, i % 2 ? 'smoke' : 'smoke2', cx + Math.cos(t) * q, cy + Math.sin(t) * q * .7 - p * r * .4, r * (.9 + fxRnd(i + 3) * .8), col, a, t + p); } }
function sparks(x, g, p, n, r, col, seed = 0) { for (let i = 0; i < n; i++) { const a = (i + fxRnd(i + seed)) / n * TAU, d = r * easeO(p) * (.6 + fxRnd(i + seed + 9) * .6); star(x, g.x + Math.cos(a) * d, g.y + Math.sin(a) * d + p * p * r * .2, 5 * (1 - p) + 1, a + p * 3, col, 1 - p); } }
const oval = (x, g, r, w, col, a) => { x.save(); x.translate(g.x, g.y + g.h * .46); x.scale(1, .34); ring(x, 0, 0, r, w, col, a); x.restore(); };
function column(x, g, w, a, c1, up) { const y0 = up ? fxMix(g.y + g.h / 2, -20, easeO(up)) : -20, y1 = g.y + g.h * .5, h = Math.max(1, y1 - y0); spr(x, 'beam', g.x, y0 + h / 2, w * 4.6, c1, a, 0, h * 1.35); spr(x, 'beam', g.x, y0 + h / 2, w * 1.9, '#ffffff', a * .9, 0, h * 1.35); spr(x, 'soft', g.x, y1, w * 4, c1, a * .7, 0, w * 1.6); }
const box = (x, g, m, w, col, a) => fxRim(x, { x: g.x - g.w / 2, y: g.y - g.h / 2, w: g.w, h: g.h }, m, w, col, a);

/* ---- rarity (from the landing of the card on) ---- */
/** the moment a card touches the Field: dust at its foot and one ring on the ground for every card; each tier adds one part, and only the last two have the burst */
function tierDraw(t, x, g, p) {
  const a = 1 - p, o = easeO(p), F = { x: g.x, y: g.y, h: g.h, w: g.w };
  for (const s of [-1, 1]) for (let i = 0; i < 2 + (t > 3 ? 1 : 0); i++) spr(x, i % 2 ? 'smoke2' : 'smoke', g.x + s * g.w * (.34 + (.35 + i * .22) * o), g.y + g.h * (.46 - .1 * i * p), g.w * (.4 + .5 * p), '#a9b4c4', a * a * (t > 3 ? .6 : .42), s * p * 1.6 + i);
  x.globalCompositeOperation = 'lighter'; spr(x, 'soft', g.x, g.y + g.h * .47, g.w * (1.2 + .8 * o), g.c1, a * .8, 0, g.w * .34); oval(x, F, g.s * (.34 + .5 * o), 3 * a + 1, g.c1, a); box(x, g, 1 + 5 * o, 2, g.c1, a * a);
  if (t < 2) return;
  if (t === 2) { const q = p * 4 % 1, e = Math.min(3, Math.floor(p * 4)), W = g.w / 2 + 3, H = g.h / 2 + 3, P = [[-W, -H], [W, -H], [W, H], [-W, H], [-W, -H]]; spr(x, 'light', g.x + fxMix(P[e][0], P[e + 1][0], q), g.y + fxMix(P[e][1], P[e + 1][1], q), g.w * .6, g.c2, Math.min(1, a * 3)); return; }
  x.save(); x.beginPath(); x.rect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h); x.clip(); spr(x, 'beam', g.x - g.w + g.w * 2 * o, g.y, g.w * 1.1, '#ffffff', .75 * a, .35, g.h * 2); x.restore();
  if (t >= 4) { column(x, g, g.w * (t >= 5 ? .5 : .3) * a, .85 * a, t === 6 ? '#ffd76a' : g.c1); oval(x, F, g.s * (.2 + .95 * o), 2 * a + 1, g.c2, a); sparks(x, g, p, t >= 5 ? 14 : 8, g.s * (t >= 5 ? 1.15 : .85), g.c2, 3); }
  if (t >= 5) { spr(x, 'burst', g.x, g.y, g.s * (1.3 + 1.7 * o), t === 6 ? '#ffd76a' : g.c1, a * a, .3); spr(x, 'ring', g.x, g.y, g.s * (.8 + 2.4 * o), t === 6 ? '#ffd76a' : g.c1, a * a); }
  if (t === 6) { spr(x, 'burst', g.x, g.y, g.s * (1 + 2.2 * o), '#ff7ad9', a * a * .7, 1.2); spr(x, 'burst', g.x, g.y, g.s * (.9 + 1.9 * o), '#7ad7ff', a * a * .7, 2.2); spr(x, 'rune', g.x, g.y, g.s * (1.4 + .5 * o), '#ffd76a', a, p * 1.5); }
}

/* ---- the way it came: [ms, picture, the card lands at this share, where it comes from, how it moves] ---- */
const DROP = [{ translate: '0px -34px', scale: '1.12', opacity: 0 }, { translate: '0px 4px', scale: '.98', opacity: 1, offset: .7 }, { translate: '0px 0px', scale: '1', opacity: 1 }];
const FALL = [{ translate: '0px -120px', scale: '1.3', opacity: 0 }, { translate: '0px -110px', scale: '1.28', opacity: 1, offset: .25 }, { translate: '0px 5px', scale: '.97', opacity: 1, offset: .8 }, { translate: '0px 0px', scale: '1', opacity: 1 }];
const RISE = [{ translate: '0px 30px', scale: '.96', opacity: 0 }, { translate: '0px -3px', scale: '1', opacity: 1, offset: .8 }, { translate: '0px 0px', scale: '1', opacity: 1 }];
const COME = (dx, dy, s = .55) => [{ translate: `${dx}px ${dy}px`, scale: String(s), opacity: .2 }, { translate: `${dx * .1}px ${dy * .1}px`, scale: '1.06', opacity: 1, offset: .75 }, { translate: '0px 0px', scale: '1', opacity: 1 }];
const SHAPE = [{ opacity: 0, scale: '1.02' }, { opacity: .35, scale: '1.02', offset: .4 }, { opacity: 1, scale: '1' }];
const adventDraw = (x, g, p, clock) => {
  x.globalCompositeOperation = 'lighter'; const a = p < .75 ? 1 : (1 - p) * 4; box(x, g, 4, 3, g.c2, Math.min(1, p * 5) * a); column(x, g, g.w * .55 * Math.min(1, p * 3), .85 * a, g.c1, Math.min(1, p * 2.2)); for (let i = 0; i < 8; i++) { const t = (p * 1.6 + fxRnd(i)) % 1; glow(x, g.x + (fxRnd(i + 4) - .5) * g.w * .9, g.y + g.h * .5 - t * g.h * 1.6, 6, '#ffffff', a * (1 - t)); }
  if (clock) { const r = g.s * .7; ring(x, g.x, g.y, r, 3, g.c2, a); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU - Math.PI / 2, on = i / 12 <= p * 1.3; fxLine(x, [[g.x + Math.cos(t) * r * .84, g.y + Math.sin(t) * r * .84], [g.x + Math.cos(t) * r * .97, g.y + Math.sin(t) * r * .97]], on ? 5 : 2, on ? '#ffffff' : g.c1, a); } const t = -Math.PI / 2 + Math.min(1, p * 1.3) * TAU; fxLine(x, [[g.x, g.y], [g.x + Math.cos(t) * r * .75, g.y + Math.sin(t) * r * .75]], 4, '#ffffff', a); }
  if (p > .7) oval(x, g, g.s * 1.1 * easeO((p - .7) / .3), 6 * (1 - p) * 3, '#ffffff', (1 - p) * 3);
};
/** @type {Record<string, [number, ((x: any, g: any, p: number) => void)|null, number, string|null, any]>} */
const ENTER = {
  advent: [900, (x, g, p) => adventDraw(x, g, p, false), .7, null, FALL],
  contractAdvent: [1000, (x, g, p) => adventDraw(x, g, p, true), .7, null, FALL],
  manifest: [1000, (x, g, p) => { const o = easeO(Math.min(1, p * 1.8)), a = p < .8 ? 1 : (1 - p) * 5, w = g.w * .7, h = g.h * .66; x.globalCompositeOperation = 'lighter'; glow(x, g.x, g.y, g.s * .9 * o, '#c08bff', .8 * a); x.globalCompositeOperation = 'source-over'; for (const s of [-1, 1]) { x.save(); x.translate(g.x + s * w, g.y); x.scale(Math.max(.08, 1 - o * .85), 1); x.globalAlpha = a; x.fillStyle = '#2a2140'; x.fillRect(s > 0 ? -w : 0, -h, w, h * 2); x.strokeStyle = '#e0b8ff'; x.lineWidth = 3; x.strokeRect(s > 0 ? -w : 0, -h, w, h * 2); x.restore(); } x.globalAlpha = a; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.strokeRect(g.x - w - 3, g.y - h - 3, w * 2 + 6, h * 2 + 6); if (p < .4) star(x, g.x, g.y, 14 * (1 - p), p * 8, '#ff6b7a', 1); }, .35, null, [{ scale: '.55', opacity: 0 }, { scale: '.7', opacity: 1, offset: .4 }, { scale: '1.04', offset: .85 }, { scale: '1', opacity: 1 }]],
  rebirth: [800, (x, g, p) => { x.globalCompositeOperation = 'lighter'; const a = Math.sin(p * Math.PI); glow(x, g.x, g.y, g.s * (.6 + .5 * a), g.c1, a); for (let i = 0; i < 10; i++) { const t = i / 10 * TAU + p, r = g.s * (.5 + .6 * p); fxLine(x, [[g.x + Math.cos(t) * g.s * .4, g.y + Math.sin(t) * g.s * .4], [g.x + Math.cos(t) * r, g.y + Math.sin(t) * r]], 4 * a, '#ffffff', a); } }, 0, null, [{ scale: '1 1' }, { scale: '.03 1.06', offset: .5 }, { scale: '1.05 1.05', offset: .85 }, { scale: '1 1' }]],
  burst: [700, (x, g, p) => { x.globalCompositeOperation = 'lighter'; const k = Math.min(1, p * 1.4); for (let i = 0; i < 6; i++) { const t = Math.max(0, k - i * .07); glow(x, fxMix(g.fx, g.x, t), fxMix(g.fy, g.y, t), g.s * (.5 - i * .06), i ? '#ff9a3c' : '#fff0b0', 1 - p); } if (p > .6) ring(x, g.x, g.y, g.s * easeO((p - .6) / .4), 8 * (1 - p) * 2, '#ffd56b', (1 - p) * 2.4); }, 0, 'burst', COME],
  highSpeed: [450, (x, g, p) => { const s = g.side === 'opponent' ? -1 : 1; for (let i = 0; i < 9; i++) { const y = g.y + (i - 4) * g.h * .11, X = g.x - s * g.w * (2.6 - 2.4 * easeO(Math.min(1, p * 1.5))) - s * fxRnd(i) * 40; fxLine(x, [[X - s * g.w * (.6 + fxRnd(i + 5)), y], [X, y]], 3, i % 2 ? '#ffffff' : g.c1, (1 - p) * .9); } }, 0, 'side', (dx, dy) => [{ translate: `${dx}px 0px`, scale: '1.12 .94', opacity: 0 }, { translate: `${dx * -.04}px 0px`, scale: '.98 1.02', opacity: 1, offset: .6 }, { translate: '0px 0px', scale: '1', opacity: 1 }]],
  accel: [500, (x, g, p) => { for (let i = 1; i < 5; i++) { const t = easeO(Math.max(0, p * 1.3 - i * .09)); box(x, { x: fxMix(g.fx, g.x, Math.min(1, t)), y: fxMix(g.fy, g.y, Math.min(1, t)), w: g.w * fxMix(.5, 1, Math.min(1, t)), h: g.h * fxMix(.5, 1, Math.min(1, t)) }, 0, 3, g.c1, (1 - p) * (1 - i * .18)); } }, 0, 'removed', COME],
  mirage: [700, (x, g, p) => { x.globalCompositeOperation = 'lighter'; const d = g.w * .8 * (1 - easeO(p)); for (const s of [-1, 1]) box(x, { x: g.x + s * d, y: g.y, w: g.w, h: g.h }, 0, 3, s > 0 ? '#9fe8ff' : '#ffb8f0', 1 - p); for (let i = 0; i < 4; i++) fxLine(x, [[g.x - g.w * .5 + i * g.w * .33 + p * 20, g.y - g.h * .5], [g.x - g.w * .7 + i * g.w * .33 + p * 20, g.y + g.h * .5]], 3, '#ffffff', (1 - p) * .7); }, .1, null, SHAPE],
  trash: [750, (x, g, p) => { const a = p < .7 ? 1 : (1 - p) * 3.3, cx = fxMix(g.fx, g.x, easeO(Math.min(1, p * 1.5))), cy = fxMix(g.fy, g.y, easeO(Math.min(1, p * 1.5))); smoke(x, cx, cy, g.s * .75, 12, p, '#1c0b2e', a * .9); for (let i = 0; i < 4; i++) { const t = Math.PI * (.2 + i * .2), P = []; for (let j = 0; j <= 5; j++) P.push([cx + Math.cos(t + j * .1) * g.s * (1 - j * .1), cy + Math.sin(t + j * .1) * g.s * (1 - j * .1)]); fxLine(x, P, g.s * .1, '#170726', a); fxLine(x, P, 2, '#c08bff', a * .8); } }, 0, 'trash', COME],
  deck: [550, (x, g, p) => { x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const t = easeO(Math.max(0, Math.min(1, p * 1.3 - i * .05))); glow(x, fxMix(g.fx, g.x, t), fxMix(g.fy, g.y, t), 16 - i * 1.6, g.c2, (1 - p) * .9); } }, 0, 'deck', COME],
  soulState: [700, (x, g, p) => { x.globalCompositeOperation = 'lighter'; for (const s of [0, .32]) { const t = (p - s) / .5; if (t > 0 && t < 1) ring(x, g.x, g.y, g.s * (.2 + .8 * easeO(t)), 7 * (1 - t), '#ff6b7a', 1 - t); } glow(x, g.x, g.y, g.s * .35 * (1 + Math.sin(p * 12) * .2), '#ff4f6a', 1 - p); }, .15, 'soulstate', SHAPE],
  evolution: [850, (x, g, p) => { x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const k = easeI(clamp01(p * 1.5 - fxRnd(i) * .35)), t = fxRnd(i + 2) * TAU, r = g.s * (1.5 - 1.3 * k); if (k < 1) glow(x, g.x + Math.cos(t + k * 2) * r, g.y + Math.sin(t + k * 2) * r, 9, i % 2 ? g.c2 : '#ffffff', Math.min(1, p * 6)); } if (p > .65) glow(x, g.x, g.y, g.s * 1.1, g.c1, (1 - p) * 2.6); }, .4, null, SHAPE],
  removed: [750, (x, g, p) => { const o = p < .5 ? easeO(p * 2) : 1 - (p - .5) * 2, P = [], Q = []; for (let i = 0; i <= 8; i++) { const y = g.y - g.h * .7 + g.h * 1.4 * i / 8, w = Math.sin(i / 8 * Math.PI) * g.w * .55 * o + 2, j = (fxRnd(i) - .5) * 12; P.push([g.x - w + j, y]); Q.unshift([g.x + w + j, y]); } x.globalAlpha = 1; x.fillStyle = '#05030c'; x.beginPath(); P.concat(Q).forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.fill(); x.lineWidth = 3; x.strokeStyle = '#7ad7ff'; x.stroke(); }, .3, null, [{ scale: '.05 1.1', opacity: 0 }, { scale: '.4 1.05', opacity: 1, offset: .5 }, { scale: '1', opacity: 1 }]],
  free: [550, (x, g, p) => { x.globalCompositeOperation = 'lighter'; if (g.fx != null) { const k = easeO(Math.min(1, p * 1.7)); fxLine(x, [[g.fx, g.fy], [fxMix(g.fx, g.x, k), fxMix(g.fy, g.y, k)]], 4, g.c1, (1 - p) * .9); fxLine(x, [[g.fx, g.fy], [fxMix(g.fx, g.x, k), fxMix(g.fy, g.y, k)]], 1.6, '#ffffff', 1 - p); } oval(x, g, g.s * .8 * easeO(p), 4 * (1 - p), g.c2, 1 - p); }, .15, 'by', DROP],
  change: [650, (x, g, p) => { x.globalCompositeOperation = 'lighter'; for (const s of [0, Math.PI]) crescent(x, g.x, g.y, g.s * .7, s + p * 5, 2.2, Math.min(1, p * 2), g.s * .1, s ? '#ffffff' : g.c1, 1 - p); }, .1, null, [{ scale: '.1 1', opacity: .4 }, { scale: '1.06', opacity: 1, offset: .7 }, { scale: '1' }]],
  apart: [420, (x, g, p) => { x.globalCompositeOperation = 'lighter'; box(x, g, 2 + 6 * p, 3, g.c2, 1 - p); }, 0, null, [{ translate: '-26px -14px', opacity: .5 }, { translate: '0px 0px', opacity: 1 }]],
  ultimate: [600, (x, g, p) => { x.globalCompositeOperation = 'lighter'; const o = (1 - easeO(Math.min(1, p * 1.6))) * g.s * .8, a = p < .7 ? 1 : (1 - p) * 3.3, W = g.w / 2 + 6 + o, H = g.h / 2 + 6 + o, L = g.s * .28; for (const sx of [-1, 1]) for (const sy of [-1, 1]) fxLine(x, [[g.x + sx * W, g.y + sy * (H - L)], [g.x + sx * W, g.y + sy * H], [g.x + sx * (W - L), g.y + sy * H]], 6, '#ffcf4a', a); if (p > .6) glow(x, g.x, g.y, g.s * .9, '#ffcf4a', (1 - p) * 2.2); }, .4, null, null]
};
const srcRect = (how, k, by) => { const z = ENTER[how] && ENTER[how][3]; return !z ? null : z === 'side' ? { x: k === 'opponent' ? innerWidth : -40, y: 0, w: 40, h: 0 } : z === 'by' ? rectOf(by && fieldEl(by)) : zoneOf(k, z); };
const cardGeo = (r, c, src) => () => { const q = typeof r === 'function' ? r() : r, from = typeof src === 'function' ? src() : src; return q && { x: q.x + q.w / 2, y: q.y + q.h / 2, w: q.w, h: q.h, s: Math.max(46, Math.min(170, Math.max(q.w, q.h))), c1: fxCol(c)[0], c2: fxCol(c)[1], fx: from ? from.x + from.w / 2 : null, fy: from ? from.y + from.h / 2 : null, side: null }; };
/** a drawing on a card that may move: geo() is read on every frame */
const cardDraw = (ms, geo, draw, o) => cvPlay(ms, (x, t) => { const g = geo(); if (g) draw(x, g, t / ms); }, o);
/** a card that comes from far away travels in the overlay: a row of the Field cuts off what is outside it */
function flyIn(c, rg, frames, ms, lag) {
  const L = $('ae-fx'), at = aeSlot(1) + lag; if (!L) return; setTimeout(() => {
    const r = typeof rg === 'function' ? rg() : rg; if (!r) return; if (typeof frames === 'function') frames = frames(r); const e = document.createElement('div'); e.className = 'ae-a-ghost'; e.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; e.innerHTML = cardFaceHTML(c, true); L.appendChild(e);
    const a = e.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' }); ALIVE_ANIMS.add(a); a.onfinish = a.oncancel = () => { ALIVE_ANIMS.delete(a); e.remove(); };
    const t = () => { if (!e.isConnected) return; const q = typeof rg === 'function' ? rg() : null; if (q) { e.style.left = q.x + 'px'; e.style.top = q.y + 'px'; } requestAnimationFrame(t); }; requestAnimationFrame(t); }, at);      // the row may still slide: it lands where the card is now
}
/** one new card (called with its group open): c = {k: side, id, r}, how = the record of the engine or null, key: it has its banner */
function enterShow(uid, c, how, by, key) {
  const card = CARDS[c.id], el = fieldEl(uid), r0 = c.r; if (!card || !el || !r0) return; const E = ENTER[how], from = srcRect(how, c.k, by), geo0 = cardGeo(anc(uid, r0), card, from && (() => srcRect(how, c.k, by) || from)), geo = () => { const g = geo0(); if (g) g.side = c.k; return g; };
  const short = fxShort(), t = key || short ? Math.min(3, tierOf(card)) : tierOf(card), f = short ? .6 : 1, ult = card.type === 'Ultimate' && !short, dive = !how && t >= 5, nexus = card.type === 'Nexus' && !how; let lag = 0, /** @type {any} */ frames = nexus ? RISE : DROP, ms = 460;
  if (dive) { frames = r => { const dx = innerWidth / 2 - r.x - r.w / 2, dy = innerHeight / 2 - r.y - r.h / 2, S = String(Math.min(3.2, 250 / Math.max(40, r.w)).toFixed(2)); return [{ translate: `${dx}px ${dy}px`, scale: S, opacity: 0 }, { translate: `${dx}px ${dy}px`, scale: S, opacity: 1, offset: .15 }, { translate: '0px 0px', scale: '1', opacity: 1, offset: .8 }, { translate: '0px 5px', scale: '.98', offset: .88 }, { translate: '0px 0px', scale: '1', opacity: 1 }]; }; ms = 560; }
  if (E) {
    if (E[1] && (from || !['burst', 'trash', 'deck', 'accel'].includes(how))) cardDraw(E[0], geo, E[1], { f });
    frames = typeof E[4] === 'function' ? (from ? r => { const q = srcRect(how, c.k, by) || from, dx = q.x + q.w / 2 - r.x - r.w / 2, dy = q.y + q.h / 2 - r.y - r.h / 2; return E[4](how === 'highSpeed' ? Math.sign(dx) * 160 : dx, dy); } : DROP) : E[4] || DROP; lag = E[0] * E[2] * f; ms = Math.max(300, E[0] * (1 - E[2]) * .9); fxSnd('in-' + how);
  }
  const d = ms * f * spdF(), w = lag * spdF(), far = dive || frames === FALL || !!(from && E && typeof E[4] === 'function'); if (far) flyIn(card, anc(uid, r0), frames, d, w);
  const a = el.animate(far ? [{ opacity: 0 }, { opacity: 0, offset: .82 }, { opacity: 1 }] : frames, { id: 'in', duration: d, delay: aeSlot(w + d) + w, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' }); ALIVE_ANIMS.add(a); a.onfinish = a.oncancel = () => ALIVE_ANIMS.delete(a);
  const land = lag + ms * .72 * f; if (ult) cardDraw(600, geo, ENTER.ultimate[1], { lag: land, start: () => fxSnd('in-ultimate') });
  fxWarm(geo0() ? fxCol(card)[0] : '#ffffff', fxCol(card)[1], '#ffffff', '#ffd76a'); cardDraw(TIER_MS[t] * .85, geo, (x, g, p) => tierDraw(t, x, g, p), { f, lag: land / f });
  if (nexus) cardDraw(420, geo, (x, g, p) => { for (let i = 0; i < 8; i++) glow(x, g.x + (i - 3.5) * g.w * .17, g.y + g.h * .45 - fxRnd(i) * 14 * p, g.s * .16 * (1 + p), '#c9b08c', .6 * (1 - p)); });
  if (dive) setTimeout(() => fxShake(t === 6 ? 5 : 4), aeSlot(1) + land * spdF());
  if (!short) fxSnd('tier' + t, null, aeSlot(1) + (how ? land * spdF() * .6 : 0));
}
/** the board moves a little: only the battle screen, never a dialog */
function fxShake(n) { const v = $('view-playmat'), e = v && /** @type {HTMLElement} */ (v.querySelector('.playmat-layout') || v.firstElementChild); if (e && e.animate && animMode() === 'full') e.animate([{ transform: 'none' }, { transform: `translate(${-n}px,${n * .6}px)` }, { transform: `translate(${n * .8}px,${-n * .5}px)` }, { transform: `translate(${-n * .4}px,${n * .2}px)` }, { transform: 'none' }], { duration: 220 * spdF(), easing: 'linear' }); }
/** a card that turned over on the Field (Rebirth, Awaken) */
function flipShow(uid, c) { const el = fieldEl(uid), k = CARDS[c.id], E = ENTER.rebirth; if (!el || !k) return; cardDraw(E[0], cardGeo(anc(uid, c.r), k), E[1], { start: () => fxSnd('in-rebirth', 'turncard') }); fxMove(el, E[4], E[0], 0); }
/** a Brave joined this card: two halves lock */
function dockShow(uid, c) { const el = fieldEl(uid), k = CARDS[c.id]; if (!el || !k) return; cardDraw(620, cardGeo(anc(uid, c.r), k), (x, g, p) => { const d = (1 - easeI(Math.min(1, p * 2.2))) * g.w * .9, a = p < .6 ? 1 : (1 - p) * 2.5; for (const s of [-1, 1]) { const X = g.x + s * (g.w / 2 + 5 + d); fxLine(x, [[X - s * 14, g.y - g.h * .5], [X, g.y - g.h * .5], [X, g.y + g.h * .5], [X - s * 14, g.y + g.h * .5]], 5, s < 0 ? g.c1 : '#ffffff', a); } if (p > .45) { x.globalCompositeOperation = 'lighter'; const q = (p - .45) / .55; HITS.metal(x, { bx: g.x, by: g.y, s: g.s }, q); box(x, g, 4 + 8 * q, 4 * (1 - q), g.c2, 1 - q); } }, { start: () => fxSnd('lock', 'brave') }); fxMove(el, [{ scale: '1' }, { scale: '.97', offset: .4 }, { scale: '1.06', offset: .55 }, { scale: '1' }], 620, 0); }

/* ---- Magic by colour, around the window of the card ---- */
const MAGIC_LIGHT = {
  red: (x, g, p, i) => { const t = (p * 1.8 + fxRnd(i)) % 1; glow(x, g.x + (fxRnd(i + 3) - .5) * g.w * 2, g.y + g.h * .6 - t * g.h * 1.3, 34 * (1 - t) + 6, i % 3 ? '#ff7a2e' : '#ffe08a', 1 - t); },
  purple: (x, g, p, i) => { const t = i / 26 * TAU + p * 2; glow(x, g.x + Math.cos(t) * g.w * .85, g.y + Math.sin(t) * g.h * .6, 34, i % 2 ? '#7a35c9' : '#d08bff', .5); },
  green: (x, g, p, i) => { const t = (p * 1.3 + fxRnd(i)) % 1; x.save(); x.translate(g.x + (fxRnd(i + 3) - .5) * g.w * 2 + Math.sin(t * 7 + i) * 18, g.y - g.h * .6 + t * g.h * 1.2); x.rotate(t * 6 + i); x.globalAlpha = 1 - t; x.fillStyle = i % 2 ? '#8dff9a' : '#2fbf5a'; x.beginPath(); x.ellipse(0, 0, 10, 4.5, 0, 0, TAU); x.fill(); x.restore(); },
  white: (x, g, p, i) => { const a = i / 26 * TAU, r0 = g.w * .7, r = r0 + g.w * .45 * easeO(Math.min(1, p * 3)) * (.5 + fxRnd(i) * .6); fxLine(x, [[g.x + Math.cos(a) * r0, g.y + Math.sin(a) * r0 * 1.3], [g.x + Math.cos(a) * r, g.y + Math.sin(a) * r * 1.3]], 4, i % 2 ? '#ffffff' : '#a9dcff', 1); },
  yellow: (x, g, p, i) => { const a = i / 26 * TAU + p * .6, r = g.w * (1.1 + .3 * Math.sin(p * 9 + i)); fxLine(x, [[g.x + Math.cos(a) * g.w * .6, g.y + Math.sin(a) * g.h * .55], [g.x + Math.cos(a) * r, g.y + Math.sin(a) * r * 1.25]], 5, i % 2 ? '#ffe680' : '#ffffff', .55); },
  blue: (x, g, p, i) => { if (i < 4) { const t = (p * 1.5 + i / 4) % 1; x.save(); x.translate(g.x, g.y + g.h * .5); x.scale(1, .35); ring(x, 0, 0, g.w * (.5 + t), 5 * (1 - t) + 1, '#8fdcff', 1 - t); x.restore(); return; } const t = (p * 1.4 + fxRnd(i)) % 1; x.globalAlpha = 1 - t; x.fillStyle = i % 2 ? '#dff6ff' : '#4fb0ff'; x.beginPath(); x.arc(g.x + (fxRnd(i + 3) - .5) * g.w * 1.8, g.y + g.h * .5 - Math.sin(t * Math.PI) * g.h * .7 * fxRnd(i + 7), 5, 0, TAU); x.fill(); }
};
/** called when the window of a card appears (it has its own slot in the queue): the light around it. d: the window */
function windowFx(d, c, kind, ms, big) {
  const box0 = d.querySelector('.ae-magic-card'), L = $('ae-fx'); if (!box0 || !L || animMode() !== 'full' || fxShort()) return; const col = (c.colors || [c.symbol])[0], F = kind === 'MAGIC' ? MAGIC_LIGHT[col] || MAGIC_LIGHT.white : null; if (!F && !big) return;
  const cv = document.createElement('canvas'), k = isPC() ? 1 : .8; cv.className = 'ae-win'; cv.width = Math.round(innerWidth * k); cv.height = Math.round(innerHeight * k); d.insertBefore(cv, d.firstChild); const x = cv.getContext('2d'), t0 = performance.now(), t = tierOf(c), n = isPC() ? 26 : 18;
  const go = now => { if (!cv.isConnected) return; const p = (now - t0) / ms; if (p >= 1) return cv.remove(); const q = rectOf(box0); if (q) { const g = { x: q.x + q.w / 2, y: q.y + q.h / 2, w: q.w, h: q.h, s: q.h, c1: fxCol(c)[0], c2: fxCol(c)[1] }, a = Math.min(1, p * 6, (1 - p) * 5); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(k, 0, 0, k, 0, 0); x.lineCap = 'round'; x.save();
      if (F) { x.globalCompositeOperation = col === 'green' || col === 'blue' ? 'source-over' : 'lighter'; for (let i = 0; i < n; i++) F(x, g, p, i); if (p > .85) { x.globalCompositeOperation = 'destination-out'; x.globalAlpha = (p - .85) / .15; x.fillRect(0, 0, innerWidth, innerHeight); } }
      else { x.globalAlpha = .55 * a; x.fillStyle = '#04060c'; x.fillRect(0, 0, innerWidth, innerHeight); x.globalCompositeOperation = 'lighter'; column(x, { x: g.x, y: innerHeight, h: 40 }, g.w * 1.1 * easeO(Math.min(1, p * 4)), .5 * a, t === 6 ? '#ffd76a' : g.c1); for (let i = 0; i < 18; i++) { const s = (p * 1.4 + fxRnd(i)) % 1; star(x, g.x + (fxRnd(i + 5) - .5) * g.w * 2, g.y + g.h * .8 - s * g.h * 1.6, 3 + fxRnd(i) * 4, i + p * 4, i % 2 ? '#ffffff' : t === 6 ? '#ffd76a' : g.c2, a * (1 - s)); } if (t === 6) for (let i = 0; i < 12; i++) { x.globalAlpha = a; x.strokeStyle = `hsl(${i * 30 + p * 360} 95% 65%)`; x.lineWidth = 6; const W = g.w / 2 + 7, H = g.h / 2 + 7, per = [[-W, -H], [0, -H], [W, -H], [W, -H / 3], [W, H / 3], [W, H], [W, H], [0, H], [-W, H], [-W, H], [-W, H / 3], [-W, -H / 3], [-W, -H]]; x.beginPath(); x.moveTo(g.x + per[i][0], g.y + per[i][1]); x.lineTo(g.x + per[i + 1][0], g.y + per[i + 1][1]); x.stroke(); } }
      x.restore(); } requestAnimationFrame(go); };
  requestAnimationFrame(go);
}

/* ---- the small signs (section 6 of the plan) ---- */
/** this card is unaffected: a hexagon guard in its colour, once per card in two seconds */
const GUARDED = new Map();
function guardShow(uid) { const el = /** @type {HTMLElement} */ (fieldEl(uid)), t = performance.now(); if (SIM || animMode() !== 'full' || !el || t - (GUARDED.get(uid) || -9999) < 2000) return; GUARDED.set(uid, t); const id = String(el.dataset.v), f = G && fieldList(G.p.player).concat(fieldList(G.p.opponent)).find(x => id.endsWith(':' + x.uid)), c = f && CARDS[f.id]; aeGroup('guard' + uid); cvPlay(520, (x, ms) => { const q = rectOf(fieldEl(uid)); if (q) guardDraw(x, { bx: q.x + q.w / 2, by: q.y + q.h / 2, s: Math.max(q.w, q.h) * .8, d1: fxCol(c)[0] }, ms / 520); }, { start: () => strikeSnd('guard', 'hit') }); }
/** several cards refreshed in one update: a light runs over them in one wave */
function refreshWave(uids) { uids.forEach((u, i) => { const el = fieldEl(u), r = rectOf(el); if (r) cardDraw(420, cardGeo(anc(u, r), null), (x, g, p) => { x.globalCompositeOperation = 'lighter'; x.beginPath(); x.rect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h); x.clip(); const Y = g.y + g.h * (.7 - 1.4 * p); glow(x, g.x, Y, g.w * .8, '#bff4e4', .8); }, { lag: i * 45 }); }); }
/** cards that went from the deck or the Hand to the Trash: they fan out, at most five, then "+N" */
function dropShow(k, ids, zone) {
  const a = zone === 'hand' ? WAY_TO.hand(k) : zoneOf(k, 'deck'), b = zoneOf(k, 'trash'), L = $('ae-fx'); if (!a || !b || !L || !ids.length) return; aeGroup('drop' + k); const f = spdF(), show = ids.slice(-5), n = show.length, ms = 620, step = 70, mx = innerWidth / 2, my = (a.y + b.y + a.h) / 2, w = isPC() ? 74 : 54, all = aeSlot((ms + step * n) * f);
  show.forEach((id, i) => { const c = CARDS[id]; if (!c) return; const d = document.createElement('div'); d.className = 'ae-a-drop'; d.style.cssText = `left:${a.x + a.w / 2 - w / 2}px;top:${a.y + a.h / 2 - w * .7}px;width:${w}px;height:${w * 1.4}px`; d.innerHTML = cardFaceHTML(c, true) + (i === n - 1 && ids.length > n ? `<b>+${ids.length - n}</b>` : ''); const dx = (b.x + b.w / 2) - (a.x + a.w / 2), dy = (b.y + b.h / 2) - (a.y + a.h / 2), fx = (mx - a.x - a.w / 2) * .5 + (i - (n - 1) / 2) * w * .7, fy = (my - a.y - a.h / 2) * .5;
    setTimeout(() => { L.appendChild(d); fxSnd('drop', 'card'); d.animate([{ transform: 'translate(0,0) scale(.5)', opacity: .3 }, { transform: `translate(${fx}px,${fy}px) rotate(${(i - (n - 1) / 2) * 6}deg) scale(1)`, opacity: 1, offset: .35 }, { transform: `translate(${fx}px,${fy}px) rotate(${(i - (n - 1) / 2) * 6}deg) scale(1)`, opacity: 1, offset: .6 }, { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: .3 }], { duration: ms * f, easing: 'ease-in-out' }).onfinish = () => d.remove(); }, all + i * step * f); });
}
/** Ultimate Trigger: the back of the card glows, it turns over, then the word */
function triggerView(ev) {
  const c = CARDS[ev.id], L = $('ae-fx'); if (SIM || !c || !L || animMode() === 'off') return; const f = (fxShort() || animMode() !== 'full' ? .6 : 1) * spdF(), ms = 1500 * f; aeGroup('trg' + (++AE_SEQ));
  setTimeout(() => {
    const d = document.createElement('div'); d.className = 'ae-trg' + (ev.side === 'opponent' ? ' cpu' : ''); d.innerHTML = `<div class="tg-card"><i></i>${cardFaceHTML(c, true)}</div><b class="${ev.hit ? 'hit' : ''}">${ev.guard ? 'Guarded' : ev.hit ? 'Hit' : 'No hit'}</b><span>Cost ${ev.cost}${ev.guard ? '' : ev.hit ? `, below ${ev.need}` : `, not below ${ev.need}`}</span>`; L.appendChild(d);
    const [card, word, note] = /** @type {any} */ (d.children), back = card.firstElementChild, full = animMode() === 'full', skip = { finish: () => end() }, end = () => { ALIVE_ANIMS.delete(skip); d.remove(); }; ALIVE_ANIMS.add(skip);
    if (full) card.animate([{ transform: 'perspective(700px) rotateY(0)' }, { transform: 'perspective(700px) rotateY(0) scale(1.04)', offset: .7 }, { transform: 'perspective(700px) rotateY(90deg)', offset: .85 }, { transform: 'perspective(700px) rotateY(0)' }], { duration: ms * .5, easing: 'ease-in-out' });
    back.animate([{ opacity: 1 }, { opacity: 1, offset: .85 }, { opacity: 0, offset: .86 }, { opacity: 0 }], { duration: ms * .5, fill: 'forwards' });
    for (const e of [word, note]) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: ms * .48, fill: 'both' }); setTimeout(() => { if (d.isConnected) fxSnd(ev.hit ? 'hit-burning' : 'hit-guard', ev.hit ? 'hit' : 'block'); }, ms * .48); fxSnd('drop', 'card'); setTimeout(end, ms);
  }, aeSlot(ms));
}
/** a chosen target locks: one ring and a small click */
document.addEventListener('click', e => { const el = e.target instanceof Element && e.target.closest('.tcg-card.pickable'), r = el && rectOf(el); if (!r || animMode() !== 'full') return; const L = $('ae-fx'), d = document.createElement('div'); if (!L) return; d.className = 'ae-lock'; d.style.cssText = `left:${r.x - 4}px;top:${r.y - 4}px;width:${r.w + 8}px;height:${r.h + 8}px`; L.appendChild(d); d.animate([{ transform: 'scale(1.12)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .5 }, { transform: 'none', opacity: 0 }], { duration: 320, easing: 'ease-out' }).onfinish = () => d.remove(); }, true);
/** the counter of a side went up or down */
function countShow(k, d) { const r = () => zoneRect(k, 'count'); if (!r()) return; aeGroup('count' + k); aeFx('ae-a-bp cnt' + (d < 0 ? ' down' : ''), r, `${d > 0 ? '+' : '−'}${Math.abs(d)}`, 600); if (d > 0) cardDraw(500, cardGeo(r, null), (x, g, p) => box(x, g, 1 + 5 * p, 3 * (1 - p) + 1, '#ffd447', 1 - p)); }
/** @param {string} n @param {string|null} [alt] */
const fxSnd = (n, alt = null, wait = 0) => { const go = () => { if (SND.buf[n]) snd(n); else if (alt) snd(alt); }; if (wait > 4) setTimeout(go, wait); else go(); };
/** what a board adds for these signs (offline: p = a side of G; the online board fills the same fields from its frame) */
const pileOf = p => ({ tr: p.trash.map(x => x.id), deck: p.deck.length, hand: p.hand.length });
function pilesPlay(prev, now) {
  if (!prev.pl || !now.pl) return;
  for (const k of ['player', 'opponent']) { const a = prev.pl[k], b = now.pl[k], n = b.tr.length - a.tr.length, zone = b.deck < a.deck && b.hand <= a.hand ? 'deck' : b.hand < a.hand ? 'hand' : null; if (n > 0 && zone) { const m = Math.min(n, zone === 'deck' ? a.deck - b.deck : a.hand - b.hand), left = [...prev.cards].filter(([u, c]) => c.k === k && !now.cards.has(u)).map(x => x[1].id), ids = b.tr.slice(-n).filter(id => { const i = left.indexOf(id); if (i >= 0) left.splice(i, 1); return i < 0; }); if (ids.length) dropShow(k, ids.slice(-Math.max(m, 1)), zone); } const d = now.zn[k].count - prev.zn[k].count; if (d) countShow(k, d); }
}
/** v0.285.1 a core that an effect takes off a card: six splinters where it sat */
function gemCrack(r) {
  const g = { x: r.x + r.w / 2, y: r.y + r.h / 2 }, L = $('ae-fx'); if (!L) return; fxSnd('hit-glass', 'core');
  for (let i = 0; i < 6; i++) {
    const s = document.createElement('div'), t = (i + fxRnd(i + 3)) / 6 * TAU, R = 14 + fxRnd(i) * 14; s.className = 'ae-a-chip'; s.style.cssText = `left:${g.x - 3}px;top:${g.y - 3}px`; L.appendChild(s);
    s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(t) * R}px,${Math.sin(t) * R + 8}px) rotate(${i * 70}deg) scale(.3)`, opacity: 0 }], { duration: 380 * spdF(), easing: 'ease-out', fill: 'forwards' }).onfinish = () => s.remove();
  }
}
