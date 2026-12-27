/* ---------------------------------------------------------------------
   SHIELDS (v0.286.0, owner 2026-12-28): a block shows the shield of the colour of the blocking card. Seven designs (six colours and colourless), each with its own
   outline, material, way to open and way to break; an Ultimate has the same shield with a gold frame and a crown, so 14 looks. A card of several colours uses its first.
   Each shield is painted once on its own small canvas and then only moved, so a frame stays cheap. Units: 100 = the radius r a caller asks for.
     red     dragon    horned plate of scales, a slit eye        opens in flames        breaks into embers
     purple  night     bat wings, a dark crystal                 unfolds from the middle   breaks into smoke
     green   beetle    two wing cases with veins, amber          the cases close        breaks into leaves
     white   ice       six ice plates around a core              the plates fly together   breaks into ice
     yellow  sun       a disc with rays                          turns while it grows   breaks into sparks of light
     blue    fortress  stone with battlements, a water rune      rises from below       breaks into blocks
     none    steel     a round shield with a boss and rivets     spins in               breaks into plates
   --------------------------------------------------------------------- */
const SHIELD_KEYS = ['red', 'purple', 'green', 'white', 'yellow', 'blue', 'none'];
const shieldKey = c => { const k = c && (c.colors || [c.symbol])[0]; return SHIELD_KEYS.includes(k) ? k : 'none'; };
const SHIELD_PATH = {
  red: 'M0-104L20-80L60-96L54-64L98-62L78-26Q82 34 46 72L0 112L-46 72Q-82 34-78-26L-98-62L-54-64L-60-96L-20-80Z',
  purple: 'M0-72Q16-108 38-86Q70-114 106-72Q84-52 94-20Q68-26 62 10Q46 64 0 114Q-46 64-62 10Q-68-26-94-20Q-84-52-106-72Q-70-114-38-86Q-16-108 0-72Z',
  green: 'M0-92Q16-118 40-116Q30-104 26-92Q74-80 84-24Q90 46 0 112Q-90 46-84-24Q-74-80-26-92Q-30-104-40-116Q-16-118 0-92Z',
  white: 'M0-108L94-54L94 54L0 108L-94 54L-94-54Z',
  yellow: Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2 - Math.PI / 2, r = i % 4 === 0 ? 112 : i % 2 ? 86 : 98; return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('') + 'Z',
  blue: 'M-84-100H-56V-80H-38V-100H-14V-80H14V-100H38V-80H56V-100H84V52Q84 82 0 112Q-84 82-84 52Z',
  none: 'M0-98A98 98 0 1 1 0 98A98 98 0 1 1 0-98Z'
};
const SHIELD_COL = { red: ['#3d0a0a', '#c8321f', '#ff9a5e'], purple: ['#170826', '#6a2fb5', '#d59bff'], green: ['#062614', '#1f8f49', '#a8f08a'], white: ['#3c5a78', '#a9d2f2', '#ffffff'], yellow: ['#5a3a04', '#e0a41c', '#fff0a8'], blue: ['#0a1c38', '#2f6fb8', '#9fdcff'], none: ['#23292f', '#8a97a6', '#eef3f8'] };
/** @type {Map<string, HTMLCanvasElement>} */
const SHIELD_IMG = new Map(), SHIELD_PX = 384, SHIELD_R = 128;      // the canvas shows -128..128
function shieldPaint(x, key) {
  const [dk, md, lt] = SHIELD_COL[key], body = new Path2D(SHIELD_PATH[key]), line = (d, w, c, a = 1) => { x.globalAlpha = a; x.lineWidth = w; x.strokeStyle = c; x.stroke(new Path2D(d)); x.globalAlpha = 1; };
  const lin = (a, b, c) => { const q = x.createLinearGradient(-70, -100, 60, 110); q.addColorStop(0, a); q.addColorStop(.5, b); q.addColorStop(1, c); return q; }, rad = (r, a, b, cx = 0, cy = 0) => { const q = x.createRadialGradient(cx, cy, 1, cx, cy, r); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  const gem = (r, a, b, c, n = 0) => { x.beginPath(); if (n) for (let i = 0; i < n; i++) x.lineTo(Math.cos(i / n * TAU - Math.PI / 2) * r * .74, Math.sin(i / n * TAU - Math.PI / 2) * r); else x.arc(0, 0, r, 0, TAU); x.closePath(); x.fillStyle = rad(r * 1.3, a, b, -r * .3, -r * .35); x.fill(); x.lineWidth = 3; x.strokeStyle = c; x.stroke(); };
  x.lineJoin = 'round'; x.lineCap = 'round'; x.shadowColor = '#000c'; x.shadowBlur = 14; x.shadowOffsetY = 6; x.fillStyle = lin(lt, md, dk); x.fill(body); x.shadowColor = 'transparent'; x.save(); x.clip(body);
  if (key === 'red') { for (let r = -5; r < 7; r++) for (let c = -5; c < 6; c++) { const px = c * 24 + (r % 2 ? 12 : 0), py = r * 18; x.beginPath(); x.moveTo(px - 13, py - 10); x.quadraticCurveTo(px - 12, py + 9, px, py + 15); x.quadraticCurveTo(px + 12, py + 9, px + 13, py - 10); x.closePath(); const q = x.createLinearGradient(0, py - 10, 0, py + 15); q.addColorStop(0, dk); q.addColorStop(1, r < 0 ? '#e2502c' : '#a82616'); x.fillStyle = q; x.fill(); x.lineWidth = 1.4; x.strokeStyle = '#ffb07a88'; x.stroke(); } x.beginPath(); x.moveTo(-44, 0); x.quadraticCurveTo(0, -42, 44, 0); x.quadraticCurveTo(0, 42, -44, 0); x.fillStyle = rad(46, '#fff3b0', '#ff7a1a'); x.fill(); x.lineWidth = 5; x.strokeStyle = '#2a0505'; x.stroke(); x.beginPath(); x.ellipse(0, 0, 6, 21, 0, 0, TAU); x.fillStyle = '#240303'; x.fill(); }
  if (key === 'purple') { x.fillStyle = rad(130, '#8f4be0', '#1a0930'); x.fillRect(-128, -128, 256, 256); for (const s of [-1, 1]) for (const [a, b] of [[104, -72], [92, -22], [60, 10], [38, -86]]) line(`M0 24Q${s * a * .4} ${b * .3} ${s * a} ${b}`, 4, '#2a0f49'), line(`M0 24Q${s * a * .4} ${b * .3 - 3} ${s * a} ${b - 3}`, 1.4, lt, .7); x.save(); x.translate(0, 18); gem(38, '#f6dcff', '#5a16a0', '#f0c8ff', 4); line('M0-36V36M-26 0H26', 1.4, '#ffffff', .6); x.restore(); }
  if (key === 'green') { for (const s of [-1, 1]) { x.fillStyle = s < 0 ? lin('#c9f7a0', '#2f9d50', '#0a3a1e') : lin('#8fe37c', '#1c7f41', '#05250f'); x.beginPath(); x.moveTo(0, -92); x.quadraticCurveTo(s * 92, -70, s * 90, -10); x.quadraticCurveTo(s * 80, 60, 0, 116); x.closePath(); x.fill(); for (let i = 0; i < 5; i++) line(`M0 ${-60 + i * 34}Q${s * 40} ${-78 + i * 34} ${s * 78} ${-52 + i * 30}`, 2.4, '#0b3f20'), line(`M0 ${-62 + i * 34}Q${s * 40} ${-80 + i * 34} ${s * 78} ${-54 + i * 30}`, 1, '#d9ffc0', .6); } line('M0-96V114', 6, '#06270f'); line('M0-96V114', 1.6, lt, .8); x.save(); x.translate(0, -34); gem(20, '#fff2b8', '#d97b12', '#ffe39a'); x.restore(); }
  if (key === 'white') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - Math.PI / 2, b = (i + 1) / 6 * TAU - Math.PI / 2, p = (t, r) => [Math.cos(t) * r, Math.sin(t) * r]; x.beginPath(); for (const v of [p(a, 46), p(a, 108), p(b, 108), p(b, 46)]) x.lineTo(v[0], v[1]); x.closePath(); x.fillStyle = ['#f4fbff', '#cfe8fb', '#8fc0e6', '#6d9fc9', '#97c4e8', '#dff1fe'][i]; x.fill(); x.lineWidth = 5; x.strokeStyle = '#35597c'; x.stroke(); x.lineWidth = 1.6; x.strokeStyle = '#ffffff'; x.stroke(); const m = p((a + b) / 2, 78), n = p(a + .12, 98); line(`M${m[0]} ${m[1]}L${n[0]} ${n[1]}`, 1.6, '#ffffff', .8); } x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i / 6 * TAU - Math.PI / 2) * 44, Math.sin(i / 6 * TAU - Math.PI / 2) * 44); x.closePath(); x.fillStyle = rad(46, '#ffffff', '#4aa0e8'); x.fill(); x.lineWidth = 4; x.strokeStyle = '#eaf6ff'; x.stroke(); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + Math.PI / 6, c = Math.cos(a) * 26, s = Math.sin(a) * 26; line(`M${-c} ${-s}L${c} ${s}`, 3.4, '#ffffff'); } }
  if (key === 'yellow') { x.fillStyle = rad(114, '#fff3b4', '#c47f0c'); x.fillRect(-128, -128, 256, 256); x.beginPath(); x.arc(0, 0, 76, 0, TAU); x.fillStyle = lin('#fffbe0', '#f0b628', '#8a5506'); x.fill(); x.lineWidth = 5; x.strokeStyle = '#7a4a05'; x.stroke(); x.lineWidth = 1.6; x.strokeStyle = '#fff6c8'; x.stroke(); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i / 8 * TAU); x.beginPath(); x.moveTo(0, -20); x.quadraticCurveTo(19, -44, 0, -68); x.quadraticCurveTo(-19, -44, 0, -20); x.fillStyle = i % 2 ? '#fff2b0' : '#ffd24a'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#8a5506'; x.stroke(); x.restore(); } gem(22, '#ffffff', '#ffb01f', '#fff3c0'); }
  if (key === 'blue') { x.fillStyle = lin('#a9c8e6', '#4a78ad', '#16304f'); x.fillRect(-128, -128, 256, 256); for (let r = 0; r < 9; r++) { const y = -80 + r * 23; line(`M-90 ${y}H90`, 3, '#14294488'); line(`M-90 ${y + 2}H90`, 1, '#dcefff66'); for (let c = -2; c < 3; c++) line(`M${c * 42 + (r % 2 ? 21 : 0)} ${y}V${y + 23}`, 3, '#14294488'); } x.beginPath(); x.arc(0, 6, 44, 0, TAU); x.fillStyle = rad(48, '#0f4a86', '#071a33', 0, 6); x.fill(); x.lineWidth = 5; x.strokeStyle = '#d5ebff'; x.stroke(); for (const y of [-10, 6, 22]) line(`M-26 ${y}q8.6-12 17.3 0t17.3 0t17.3 0`, 5, '#7fe0ff'), line(`M-26 ${y}q8.6-12 17.3 0t17.3 0t17.3 0`, 1.8, '#ffffff'); }
  if (key === 'none') { for (let i = 0; i < 24; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 100, i / 24 * TAU, (i + 1.05) / 24 * TAU); x.fillStyle = ['#f4f8fb', '#b9c5d1', '#76828f', '#4b5560', '#8593a1', '#d6dfe8'][i % 6]; x.fill(); } x.beginPath(); x.arc(0, 0, 74, 0, TAU); x.fillStyle = lin('#e4ebf2', '#77838f', '#2b323a'); x.fill(); x.lineWidth = 4; x.strokeStyle = '#1e242a'; x.stroke(); for (let i = 0; i < 10; i++) { x.save(); x.rotate(i / 10 * TAU); x.translate(0, -86); x.beginPath(); x.arc(0, 0, 5, 0, TAU); x.fillStyle = rad(6, '#ffffff', '#4a545f', -1, -2); x.fill(); x.restore(); } for (let i = 0; i < 4; i++) { x.save(); x.rotate(i / 4 * TAU); x.beginPath(); x.moveTo(-7, -22); x.lineTo(0, -70); x.lineTo(7, -22); x.closePath(); x.fillStyle = lin('#ffffff', '#93a0ad', '#3a434c'); x.fill(); x.lineWidth = 1.6; x.strokeStyle = '#1e242a'; x.stroke(); x.restore(); } gem(24, '#ffffff', '#66727e', '#eef3f8'); }
  const sh = x.createLinearGradient(-90, -110, 40, 40); sh.addColorStop(0, '#ffffffb0'); sh.addColorStop(.42, '#ffffff22'); sh.addColorStop(.43, '#ffffff00'); x.fillStyle = sh; x.fillRect(-128, -128, 256, 256); x.restore();      // one light from the upper left on every shield
  x.lineWidth = 9; x.strokeStyle = dk; x.stroke(body); x.lineWidth = 4.5; x.strokeStyle = lin('#ffffff', lt, md); x.stroke(body);
}
function shieldCrown(x, key) {      // the gold frame of an Ultimate
  const body = new Path2D(SHIELD_PATH[key]), g = x.createLinearGradient(-80, -110, 80, 110); [['#fff6c8', 0], ['#e9b43a', .35], ['#8a5a0c', .6], ['#ffe28a', 1]].forEach(([c, o]) => g.addColorStop(/** @type {number} */ (o), /** @type {string} */ (c)));
  x.lineJoin = 'round'; x.lineWidth = 15; x.strokeStyle = '#3a2404'; x.stroke(body); x.lineWidth = 10; x.strokeStyle = g; x.stroke(body);
  const crown = new Path2D('M-46-92L-54-124L-26-108L0-127L26-108L54-124L46-92Q0-106-46-92Z'); x.fillStyle = g; x.fill(crown); x.lineWidth = 2.5; x.strokeStyle = '#3a2404'; x.stroke(crown); for (const [px, py] of [[-54, -122], [0, -124], [54, -122]]) { x.beginPath(); x.arc(px, py + 2, 4, 0, TAU); x.fillStyle = '#fff3b8'; x.fill(); }
}
function shieldImg(key, ult) {
  const id = key + (ult ? '+' : ''), old = SHIELD_IMG.get(id); if (old) return old; const c = document.createElement('canvas'), x = c.getContext('2d'); if (!x) return c; c.width = c.height = SHIELD_PX; x.scale(SHIELD_PX / (SHIELD_R * 2), SHIELD_PX / (SHIELD_R * 2)); x.translate(SHIELD_R, SHIELD_R);
  if (ult) { x.save(); x.scale(.93, .93); x.translate(0, 6); } shieldPaint(x, key); if (ult) { shieldCrown(x, key); x.restore(); } SHIELD_IMG.set(id, c); return c;
}
/** the pieces of a broken shield: two rings of plates cut from the picture itself; [corners, middle] in units */
/** @type {[number[][], number[]][]} */
const SHIELD_PIECES = (() => { /** @type {number[][][]} */ const L = [], n = 9, pt = (i, r) => { const a = (i % n + (fxRnd(i % n + r) - .5) * .5) / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { const a = pt(i, 52), b = pt(i + 1, 52), c = pt(i, 175), d = pt(i + 1, 175); L.push([[0, 6], a, b], [a, c, d, b]); } return L.map(P => /** @type {[number[][], number[]]} */ ([P, [P.reduce((s, p) => s + Math.max(-90, Math.min(90, p[0])), 0) / P.length, P.reduce((s, p) => s + Math.max(-90, Math.min(90, p[1])), 0) / P.length]])); })();
/** the whole shield at the target; r = its radius in px, a = strength, crack = 0..1 */
function shieldDraw(x, g, r, a, crack = 0, sx = 1, rot = 0) {
  if (a <= 0 || r <= 0) return; const k = r / 100, W = SHIELD_R * 2 * k; x.save(); x.translate(g.bx, g.by); if (rot) x.rotate(rot); x.scale(sx, 1); x.globalAlpha = Math.min(1, a); x.drawImage(shieldImg(g.sk || 'none', g.ult), -W / 2, -W / 2, W, W);
  for (let i = 0; i < 7 && crack; i++) { const an = i * .9 + .4, P = [[0, 0]]; for (let j = 1; j < 6; j++) { const q = an + (fxRnd(i * 5 + j) - .5) * .8; P.push([Math.cos(q) * r * .19 * j * crack, Math.sin(q) * r * .19 * j * crack]); } x.strokeStyle = '#05070c'; x.lineWidth = Math.max(2.4, r * .05); fxPath(x, P); x.globalAlpha = a * .8; x.stroke(); x.strokeStyle = '#ffffff'; x.lineWidth = Math.max(1, r * .018); x.globalAlpha = a; x.stroke(); } x.restore();
}
/** what a shield is made of flies around it: t = 0..1, out: away from it (break) or around its edge (open) */
function shieldBits(x, g, r, t, out) {
  const key = g.sk, a = (1 - t) * Math.min(1, t * 8), [, md, lt] = SHIELD_COL[key], n = out ? 18 : 10; x.save();
  for (let i = 0; i < n; i++) {
    const an = (i + fxRnd(i + 3)) / n * TAU, d = r * (out ? .4 + easeO(t) * (.8 + fxRnd(i) * .9) : .75 + .5 * t), px = g.bx + Math.cos(an) * d, py = g.by + Math.sin(an) * d;
    if (key === 'red') { x.globalCompositeOperation = 'lighter'; spr(x, 'soft', px, py - t * r * .7, r * (i % 3 ? .16 : .34) * (1 - t * .5), i % 3 ? '#ffb04a' : '#ff5a1f', a); }
    else if (key === 'purple') spr(x, i % 2 ? 'smoke' : 'smoke2', px, py - t * r * .4, r * (.5 + .5 * t), i % 3 ? '#4a1f80' : '#8d4fd6', a * .75, i + t * 2);
    else if (key === 'green') { x.save(); x.translate(px + Math.sin(t * 7 + i) * r * .12, py + t * t * r * .5); x.rotate(i + t * 7); x.globalAlpha = a; x.fillStyle = i % 2 ? '#a8f08a' : '#2fa352'; x.beginPath(); x.ellipse(0, 0, r * .13, r * .055, 0, 0, TAU); x.fill(); x.restore(); }
    else if (key === 'yellow') { x.globalCompositeOperation = 'lighter'; star(x, px, py - t * r * .3, r * .1 * (1 - t) + 1, i + t * 4, i % 2 ? lt : '#ffc93a', a); }
    else if (key === 'blue') { if (i % 2) poly(x, px, py + t * t * r, r * .1, 4, i + t * 5, i % 4 === 1 ? '#7ea6cf' : '#3c659a', a); else { x.globalAlpha = a; x.fillStyle = '#c9ecff'; x.beginPath(); x.arc(px, py + t * t * r * .9, r * .045, 0, TAU); x.fill(); } }
    else if (key === 'white') poly(x, px, py + t * t * r * .5, r * .09, 3, i + t * 5, i % 2 ? '#ffffff' : lt, a);
    else { x.globalCompositeOperation = 'lighter'; spr(x, 'trace', px, py + t * t * r * .5, 6, i % 2 ? '#ffe2a8' : '#ffffff', a, an + Math.PI / 2, r * .4 * (1 - t) + 4); }
  }
  x.restore();
}
/** the way it opens, t = 0..1 */
function shieldRise(x, g, r, t) {
  const o = easeO(t), k = g.sk, b = 1 + Math.sin(clamp01((t - .55) / .45) * Math.PI) * .05, clip = f => { x.save(); f(); shieldDraw(x, g, r * b, 1); x.restore(); }; x.save(); x.globalCompositeOperation = 'lighter'; spr(x, 'light', g.bx, g.by, r * 3.4 * o, FXC[k][0], (1 - t) * .9); x.restore();
  if (k === 'red') { const y = g.by + r * 1.3 - r * 2.7 * o; clip(() => { x.beginPath(); x.rect(g.bx - r * 1.4, y, r * 2.8, r * 4); x.clip(); }); if (t < .95) { x.save(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) spr(x, 'jet', g.bx + (i - 3) * r * .3, y - r * .1, r * .5, i % 2 ? '#ff7a2e' : '#ffcf5a', (1 - t) * 1.2, 0, r * (.6 + fxRnd(i + Math.floor(t * 9)) * .5)); x.restore(); } }
  else if (k === 'purple') { shieldBits(x, g, r, t, false); shieldDraw(x, g, r * b, Math.min(1, t * 3), 0, .08 + .92 * o); return; }
  else if (k === 'green') { for (const s of [-1, 1]) { x.save(); x.translate(g.bx, g.by - r); x.rotate(-s * (1 - o) * 1.1); x.translate(-g.bx, -g.by + r); x.beginPath(); x.rect(s < 0 ? g.bx - r * 1.5 : g.bx, g.by - r * 1.5, r * 1.5, r * 3); x.clip(); shieldDraw(x, g, r * b, Math.min(1, t * 3)); x.restore(); } }
  else if (k === 'white') { for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU - Math.PI / 2, q = easeO(clamp01(t * 1.5 - i * .08)), d = r * 1.5 * (1 - q); x.save(); x.translate(Math.cos(a) * d, Math.sin(a) * d); x.beginPath(); x.moveTo(g.bx, g.by); x.arc(g.bx, g.by, r * 1.6, a - TAU / 12, a + TAU / 12); x.closePath(); x.clip(); shieldDraw(x, g, r * b, q); x.restore(); } }
  else if (k === 'yellow') shieldDraw(x, g, r * b * (.3 + .7 * o), Math.min(1, t * 3), 0, 1, (1 - o) * -2.4);
  else if (k === 'blue') clip(() => { x.beginPath(); x.rect(g.bx - r * 1.5, g.by - r * 1.5, r * 3, r * 2.75); x.clip(); x.translate(0, r * 2.4 * (1 - o)); });
  else shieldDraw(x, g, r * b * (.5 + .5 * o), Math.min(1, t * 3), 0, Math.cos((1 - o) * Math.PI * 2));
  if (k !== 'purple') shieldBits(x, g, r, t, false);
}
/** in a strike (ms = 0..900): it stands, at 400 the hit; held: it gives a little and shines; broken: cracks, then its own pieces fly */
function shieldAct(x, g, ms, broken) {
  const r = g.s * .8, X = Math.cos(g.an || 0), Y = Math.sin(g.an || 0);
  if (!broken || ms < 465) {
    const h = ms > 400 ? Math.sin(seg(ms, 400, 560) * Math.PI) : 0, q = Object.assign({}, g, { bx: g.bx + X * r * .12 * h, by: g.by + Y * r * .12 * h }), a = broken ? 1 : 1 - seg(ms, 740, 880); shieldDraw(x, q, r * (1 - .05 * h), a, broken ? seg(ms, 400, 450) : 0);
    if (ms > 400) { const t = seg(ms, 400, 760), c = FXC[g.sk][0]; x.save(); x.globalCompositeOperation = 'lighter'; if (!broken) { x.save(); x.globalAlpha = (1 - t) * .55; shieldDraw(x, q, r * (1 - .05 * h), (1 - t) * .4); x.restore(); spr(x, 'ring', q.bx, q.by, r * (1.4 + 2.2 * easeO(t)), c, (1 - t) ** 2); } spr(x, 'light', q.bx - X * r * .5, q.by - Y * r * .5, r * 2.2, c, 1 - t * 2.4); x.restore(); }
    return;
  }
  const t = seg(ms, 465, 890), k = r / 100, W = SHIELD_R * 2 * k, im = shieldImg(g.sk, g.ult);
  if (g.sk !== 'red' && g.sk !== 'yellow') shieldBits(x, g, r, t, true);
  SHIELD_PIECES.forEach(([P, [mx, my]], i) => { const d = Math.hypot(mx, my) || 1, v = r * (.55 + fxRnd(i) * .75) * easeO(t); x.save(); x.translate(g.bx + (mx * k + mx / d * v) + X * r * .35 * easeO(t), g.by + my * k + my / d * v + Y * r * .35 * easeO(t) + t * t * r * 1.1); x.rotate((fxRnd(i + 5) - .5) * 5 * t); x.scale(1 - t * .3, (1 - t * .3) * Math.cos(t * (1 + fxRnd(i + 9) * 3))); x.translate(-mx * k, -my * k); x.beginPath(); for (const p of P) x.lineTo(p[0] * k, p[1] * k); x.closePath(); x.clip(); x.globalAlpha = 1 - t ** 3; x.drawImage(im, -W / 2, -W / 2, W, W); x.restore(); });
  if (g.sk === 'red' || g.sk === 'yellow') shieldBits(x, g, r, t, true);
}
/** the shield of a block opens (called with the arrow of the block, in its group); r: getter of the place of the blocker */
function shieldOpen(c, r) {
  if (!c || !r) return; const sk = shieldKey(c), ult = c.type === 'Ultimate'; fxWarm(FXC[sk][0]); setTimeout(() => shieldImg(sk, ult), 0);
  cvPlay(620, (x, ms) => { const q = r(); if (!q) return; const g = { bx: q.x + q.w / 2, by: q.y + q.h / 2, sk, ult, s: 0 }, R = Math.max(46, Math.min(150, Math.max(q.w, q.h) * .8)) * .8, t = seg(ms, 0, 380); if (t < 1) shieldRise(x, g, R, t); else shieldDraw(x, g, R, 1 - seg(ms, 540, 620)); }, { lag: 330, start: () => fxSnd('shield-' + sk, 'block') });
}
