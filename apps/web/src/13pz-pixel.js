/* ---------------------------------------------------------------------
   PIXEL ART AVATARS (owner 2026-12-28): the Key Spirits of the anime casts (one for each color in each series), the thirteen Zodiac X Rares and the TwelveGodKings, and any other card the player picks.
   Each one is made on this device from the card picture the game already shows: a square window on it, 64 x 64 dots, 28 colors. The repo holds only the window (x, y, size in % of the picture width), never a picture.
   Until the dots are ready, and where the browser does not let the page read the picture, the same window of the picture itself is shown; without card pictures (offline file) a letter.
   Who played which card: the character pages of the Battle Spirits Wiki. Revert: remove this file, its block in mk-glue.css and the px lines of 13qa-avatar.js.
   --------------------------------------------------------------------- */
/** @type {[string, [string, string][]][]} group, then card id and who it is (a series: red, purple, green, white, yellow, blue) */
const PIXELS = [
  ['Toppa Bashin', [['BS01-X01', 'Toppa Bashin'], ['BS02-X06', 'Suiren'], ['BS01-X03', 'Striker'], ['BS02-X07', 'J Sawaragi'], ['BS03-X11', 'Meganeko'], ['BS04-X16', 'Toppa Bashin, blue deck']]],
  ['Shounen Gekiha Dan', [['BS09-X35', 'Dan Bashin'], ['BS06-X22', 'Mai Viole'], ['BS07-X26', 'Kenzo Hyoudo'], ['BS06-X24', 'Yuuki Momose'], ['BS07-X27', 'Clackey Ray'], ['BS03-X12', 'Hideto Suzuri']]],
  ['Brave', [['BS11-X01', 'Dan Bashin'], ['BS11-X02', 'Mai Viole'], ['BS06-X23', 'Flora Perfume'], ['BS10-X04', 'Barone'], ['BS05-042', 'Clackey Ray'], ['BS07-X28', 'Hideto Suzuri']]],
  ['Heroes', [['BS16-X01', 'Hajime Hinobori'], ['BS14-X02', 'Kimari Tatsumi'], ['BS14-X03', 'Kobushi Nigiri'], ['BS14-X04', 'Chihiro Kusaka'], ['BS15-X05', 'Kataru Ohizumi'], ['BS15-X06', 'Manabu Ohizumi']]],
  ['Sword Eyes', [['BS21-X01', 'Tsurugi Tatewaki'], ['BS23-X02', 'Suou Rakels'], ['BS22-X03', 'Hagakure Shidou'], ['BS20-X04', 'Yaiba'], ['BS20-X05', 'Kizakura Kukuri'], ['BS19-X06', 'Sora Ryuyo']]],
  ['Ultimate Zero', [['BS28-X03', 'Rei'], ['BS25-X04', 'Rei, purple deck'], ['SD22-X01', 'Rei, green deck'], ['BS25-X06', 'Kiriga, white deck'], ['SD23-X01', 'Eris'], ['BS24-X08', 'Kiriga, blue deck']]],
  ['Burning Soul', [['BS31-X01', 'Yukimura Rekka'], ['BS32-017', 'Ranmaru Shikigami'], ['SD31-X01', 'Kanetsugu Houryokuin'], ['BS34-037', 'Toukichirou Mashira'], ['BS33-050', 'Hanzou Hyakki'], ['BS32-X06', 'Souun Gunjou']]],
  ['Double Drive', [['SD33-X01', 'Shunta Mogami'], ['BS36-X02', 'Tatsumi'], ['BS35-X03', 'Yoku Albatrosa'], ['BS35-X04', 'Mei Merryhadda'], ['BS38-X05', 'Sandrat'], ['BS21-X06', 'Azasu']]],
  ['Zodiac X Rares', [['BS13-X03', 'Aries'], ['BS12-X01', 'Taurus'], ['BS11-X05', 'Gemini'], ['BS10-X03', 'Cancer'], ['BS13-X04', 'Leo'], ['BS12-X05', 'Virgo'], ['BS11-X06', 'Libra'], ['BS10-X06', 'Scorpio'], ['BS13-X01', 'Sagittarius'], ['BS12-X02', 'Capricorn'], ['BS11-X04', 'Aquarius'], ['BS10-X02', 'Pisces'], ['BS13-X02', 'Ophiuchus']]],
  ['TwelveGodKings', [['BS38-X05', 'Rat'], ['BS38-X04', 'Ox'], ['BS37-X01', 'Tiger'], ['SD35-X01', 'Rabbit'], ['BS36-X02', 'Dragon'], ['BS39-X02', 'Snake'], ['SD33-X01', 'Horse'], ['BS35-X04', 'Sheep'], ['BS37-X05', 'Monkey'], ['BS35-X03', 'Rooster'], ['BS39-X06', 'Dog'], ['BS36-X06', 'Boar']]]];
/** @type {Record<string, number[]>} the window of each ready-made one: the head and shoulders */
const PX_BOX = {
  'BS01-X01': [42, 33, 40], 'BS01-X03': [46, 22, 28], 'BS02-X06': [36, 20, 30], 'BS02-X07': [18, 32, 42], 'BS03-X11': [38, 17, 34], 'BS03-X12': [44, 17, 38],
  'BS04-X16': [24, 15, 62], 'BS05-042': [38, 17, 32], 'BS06-X22': [46, 16, 38], 'BS06-X23': [18, 24, 48], 'BS06-X24': [36, 16, 32], 'BS07-X26': [42, 22, 40],
  'BS07-X27': [17, 19, 29], 'BS07-X28': [46, 18, 34], 'BS09-X35': [28, 15, 34], 'BS10-X02': [10, 28, 48], 'BS10-X03': [32, 16, 34], 'BS10-X04': [8, 18, 40],
  'BS10-X06': [42, 16, 32], 'BS11-X01': [27, 16, 36], 'BS11-X02': [10, 17, 34], 'BS11-X04': [38, 16, 34], 'BS11-X05': [30, 16, 46], 'BS11-X06': [30, 16, 34],
  'BS12-X01': [36, 16, 46], 'BS12-X02': [34, 16, 32], 'BS12-X05': [42, 17, 36], 'BS13-X01': [14, 16, 40], 'BS13-X02': [34, 16, 34], 'BS13-X03': [35, 16, 38],
  'BS13-X04': [14, 16, 34], 'BS14-X02': [32, 18, 28], 'BS14-X03': [48, 16, 32], 'BS14-X04': [34, 18, 34], 'BS15-X05': [24, 16, 30], 'BS15-X06': [26, 16, 30],
  'BS16-X01': [54, 16, 32], 'BS19-X06': [28, 16, 32], 'BS20-X04': [34, 14, 60], 'BS20-X05': [26, 16, 38], 'BS21-X01': [28, 14, 38], 'BS21-X06': [34, 10, 46],
  'BS22-X03': [44, 8, 34], 'BS23-X02': [45, 5, 32], 'BS24-X08': [28, 16, 38], 'BS25-X04': [46, 18, 32], 'BS25-X06': [34, 6, 28], 'BS28-X03': [34, 16, 34],
  'BS31-X01': [36, 14, 32], 'BS32-017': [34, 14, 38], 'BS32-X06': [36, 14, 32], 'BS33-050': [38, 18, 30], 'BS34-037': [35, 12, 34], 'BS35-X03': [22, 24, 36],
  'BS35-X04': [38, 17, 34], 'BS36-X02': [28, 18, 30], 'BS36-X06': [34, 28, 46], 'BS37-X01': [42, 34, 34], 'BS37-X05': [38, 16, 40], 'BS38-X04': [46, 32, 34],
  'BS38-X05': [36, 3, 38], 'BS39-X02': [26, 30, 38], 'BS39-X06': [40, 8, 34], 'SD22-X01': [56, 24, 32], 'SD23-X01': [18, 14, 34], 'SD31-X01': [48, 20, 28],
  'SD33-X01': [30, 12, 42], 'SD35-X01': [42, 14, 30] };
/** @returns {[string, string] | undefined} the ready-made one of an avatar value 'px:<card id>' */
const pxPreset = v => { const id = String(v).startsWith('px:') ? String(v).slice(3) : ''; for (const [, L] of PIXELS) { const x = L.find(q => q[0] === id); if (x) return x; } return undefined; };
/** a window as text, 'card id,x,y,size', kept inside the picture (675 x 983: 100 wide, 145 high) */
const pxKey = (id, b = PX_BOX[id] || [28, 16, 42]) => { const n = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, Number(v) || 0))), z = n(b[2], 16, 90); return [id, n(b[0], 0, 100 - z), n(b[1], 0, 145 - z), z].join(); };
const pxRead = t => { const a = String(t || '').split(','); return a.length === 4 && Object.keys(CARDS).includes(a[0]) ? pxKey(a[0], a.slice(1).map(Number)) : ''; };
/** the picture as n x n dots of k colors: every dot takes the color most of its area has (an average would be mud), dark and very light parts count a little more, so eyes and outlines stay */
function pixArt(im, box, n = 64, k = 28) {
  const u = im.naturalWidth / 100, S = 6, q = n * S, c = document.createElement('canvas'); c.width = c.height = q; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, box[0] * u, box[1] * u, box[2] * u, box[2] * u, 0, 0, q, q);
  const d = x.getImageData(0, 0, q, q).data, lum = []; for (let i = 0; i < d.length; i += 64) lum.push(.3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]); lum.sort((a, b) => a - b);
  const lo = lum[Math.floor(lum.length * .02)], gain = 235 / Math.max(170, lum[Math.floor(lum.length * .98)] - lo);
  for (let i = 0; i < d.length; i += 4) { const r = (d[i] - lo) * gain + 8, g = (d[i + 1] - lo) * gain + 8, b = (d[i + 2] - lo) * gain + 8, y = .3 * r + .59 * g + .11 * b; d[i] = y + (r - y) * 1.18; d[i + 1] = y + (g - y) * 1.18; d[i + 2] = y + (b - y) * 1.18; }
  const s = []; for (let i = 0; i < d.length; i += 4 * 13) s.push([d[i], d[i + 1], d[i + 2]]);
  let P = [s[0]]; const near = (r, g, b) => { let m = 1e9, w = 0; for (let j = 0; j < P.length; j++) { const p = P[j], e = 2 * (r - p[0]) ** 2 + 4 * (g - p[1]) ** 2 + 3 * (b - p[2]) ** 2; if (e < m) { m = e; w = j; } } return [w, m]; };
  while (P.length < k) { let far = 0, at = 0; for (let j = 0; j < s.length; j += 3) { const m = near(s[j][0], s[j][1], s[j][2])[1]; if (m > far) { far = m; at = j; } } if (!far) break; P.push(s[at]); }
  for (let t = 0; t < 7; t++) { const A = P.map(() => [0, 0, 0, 0]); for (const v of s) { const a = A[near(v[0], v[1], v[2])[0]]; a[0] += v[0]; a[1] += v[1]; a[2] += v[2]; a[3]++; } P = P.map((p, j) => (A[j][3] ? [A[j][0] / A[j][3], A[j][1] / A[j][3], A[j][2] / A[j][3]] : p)); }
  const o = document.createElement('canvas'); o.width = o.height = n; const y = o.getContext('2d'), E = y.createImageData(n, n), W = P.map(p => { const l = p[0] + p[1] + p[2]; return l < 150 ? 1.5 : l > 620 ? 1.35 : 1; });
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const C = new Array(P.length).fill(0); for (let r = 0; r < S; r++) for (let t = 0; t < S; t++) { const z = ((a * S + r) * q + b * S + t) * 4, w = near(d[z], d[z + 1], d[z + 2])[0]; C[w] += W[w]; } const p = P[C.indexOf(Math.max(...C))]; E.data.set([p[0], p[1], p[2], 255], (a * n + b) * 4); }
  y.putImageData(E, 0, 0); return o;
}
/** @type {Record<string, string>} finished ones of this visit, by window text */
const PX_DONE = {}, PX_DOTS = 'bse.avatar.dots.v1';
try { const [k, u] = String(localStorage.getItem(PX_DOTS) || '').split('|'); if (pxRead(k) === k && /^data:image\/png;base64,[\w+/=]+$/.test(u)) PX_DONE[k] = u; } catch (e) { /* blocked: made again */ }
/** the avatar in use is kept ready, so the next start neither loads the card picture nor computes */
const pxHold = () => { const k = AVATAR === 'pixel' ? PX_MINE : pxPreset(AVATAR) && pxKey(AVATAR.slice(3)); if (k && PX_DONE[k]) avStore(PX_DOTS, k + '|' + PX_DONE[k]); };
const PX_SEEN = new Set(); let PX_LINE = Promise.resolve();      // one after another, so a page of them never blocks the screen for long
const pxDots = u => `background:url('${u}') center/100% 100%;image-rendering:pixelated`;
function pxMake(k, src) {
  if (PX_SEEN.has(k)) return; PX_SEEN.add(k); if (PX_SEEN.size > 400) { PX_SEEN.clear(); PX_SEEN.add(k); }
  PX_LINE = PX_LINE.then(async () => {
    await new Promise(r => setTimeout(r, 0)); if (!document.querySelector(`[data-px="${k}"]`)) { PX_SEEN.delete(k); return; }      // no longer on the screen (a search went on)
    try { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; await im.decode(); PX_DONE[k] = pixArt(im, k.split(',').slice(1).map(Number)).toDataURL(); } catch (e) { return; }      // not readable: the window of the picture stays
    for (const e of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`[data-px="${k}"]`))) e.style.cssText = pxDots(PX_DONE[k]);
    pxHold();
  });
}
function pxInner(k) {
  const [id, x, y, z] = k.split(','), n = Number(z), src = cardImgSrc(id, true), u = PX_DONE[k]; if (!u && src) pxMake(k, src);
  return `<b>${esc(CARDS[id].name.replace(/^The /, '')[0])}</b>${u || src ? `<i data-px="${k}" style="${u ? pxDots(u) : `background-image:url('${src}');background-size:${Math.round(1e4 / n)}% auto;background-position:${Math.round(Number(x) / (100 - n) * 100)}% ${Math.round(Number(y) / (145.6 - n) * 100)}%`}"></i>` : ''}`;
}
/* The maker: any Spirit or Ultimate, and the window on its picture. Kept on this device under bse.avatar.pixel.v1 as the window text. */
const PX_KEY = 'bse.avatar.pixel.v1';
let PX_MINE = (() => { try { return pxRead(localStorage.getItem(PX_KEY)); } catch (e) { return ''; } })();
const PXM = { open: false, q: '', era: '' };
const pxEraOf = v => ([PIXELS.find(e => e[0] === PXM.era), ...PIXELS].find(e => e && e[1].some(x => 'px:' + x[0] === v)) || PIXELS[0])[0];
function pxFind(q) {
  const w = abNorm(q).split(' ').filter(Boolean); if (!w.length || w.join('').length < 2) return [];
  return Object.values(CARDS).filter(c => /Spirit|Ultimate/.test(c.type)).map(c => ({ id: c.id, t: abNorm(c.name + ' ' + c.id), n: c.name })).filter(x => w.every(k => x.t.includes(k))).sort((a, b) => Number(!(' ' + a.t).includes(' ' + w[0])) - Number(!(' ' + b.t).includes(' ' + w[0])) || a.n.length - b.n.length || (a.id < b.id ? -1 : 1)).slice(0, 8);
}
const pxPic = k => `<span class="${avatarCls('theme', 'none')}" style="--s:44px" aria-hidden="true">${pxInner(k)}</span>`;
const pxHits = () => pxFind(PXM.q).map(x => `<button type="button" class="px-hit" data-a="px-card" data-v="${esc(x.id)}">${pxPic(pxKey(x.id))}<span translate="no">${esc(x.n)}<small>${esc(x.id)}</small></span></button>`).join('') || (PXM.q.trim().length > 1 ? '<span class="sub">No Spirit or Ultimate with this name.</span>' : '');
/** the card picture with the window drawn on it: a tap puts the middle of the window there */
function pxMap() { const [id, x, y, z] = PX_MINE.split(','), src = cardImgSrc(id, true); return src ? `<div id="px-map" data-a="px-map"><img src="${src}" alt=""><i style="left:${x}%;top:${Number(y) / 1.456}%;width:${z}%"></i></div>` : '<div class="sub">The card pictures are not available here, so the avatar shows a letter.</div>'; }
function pxMakerHTML() {
  const [id, x, y, z] = PX_MINE.split(','), c = CARDS[id], r = (k, label, v, lo, hi) => `<label class="px-row"><span>${label}</span><input type="range" id="px-${k}" min="${lo}" max="${hi}" value="${v}" aria-label="${label}"></label>`;
  return `<div id="av-dlg" class="px-make"><div class="av-top"><span id="px-now" class="${avatarCls()}" style="--s:120px" aria-hidden="true">${pxInner(PX_MINE)}</span><div><b translate="no">${esc(c.name)}</b><span class="sub">Pick a card, then tap its face on the picture.</span></div></div>
    <input id="px-q" class="in" type="search" placeholder="Search a card" aria-label="Search a card for the avatar" value="${esc(PXM.q)}" autocomplete="off"><div id="px-hits">${pxHits()}</div>
    <div class="px-edit"><div id="px-see">${pxMap()}</div><div class="px-rows">${r('x', 'Left and right', x, 0, 84)}${r('y', 'Up and down', y, 0, 129)}${r('z', 'Size of the window', z, 16, 90)}<button type="button" class="btn sm" data-a="px-back">All Avatars</button></div></div>
    <div id="av-say" class="sub" role="status"></div></div>`;
}
/** every change is the avatar at once, like the icons, frames and filters */
function pxKeep(k, whole) {
  PX_MINE = k; avStore(PX_KEY, k); AVATAR = 'pixel'; avStore(AVATAR_KEY, AVATAR); avatarSync(); if ($('view-profile').classList.contains('active')) renderProfilePage();
  if (whole) { pxDraw(); return; }
  const n = $('px-now'), s = $('px-see'), v = k.split(','); if (n) n.innerHTML = pxInner(k); if (s) s.innerHTML = pxMap(); ['x', 'y', 'z'].forEach((q, i) => { const e = /** @type {HTMLInputElement|null} */ ($('px-' + q)); if (e) e.value = v[i + 1]; });
}
const pxDraw = () => { const d = $('av-dlg'); if (d) d.outerHTML = PXM.open ? pxMakerHTML() : avatarDialogHTML(); };
function pxAct(a, v, e) {
  if (a === 'px-open') { Object.assign(PXM, { open: true, q: '' }); if (!PX_MINE) PX_MINE = pxKey((pxPreset(AVATAR) || PIXELS[0][1][0])[0]); pxDraw(); }
  else if (a === 'px-back') { PXM.open = false; pxDraw(); }
  else if (a === 'px-card') { if (CARDS[v]) { PXM.q = ''; pxKeep(pxKey(v), true); } }
  else if (a === 'px-map') { const m = $('px-map').getBoundingClientRect(), [id, , , z] = PX_MINE.split(','), n = Number(z); if (e && m.width) pxKeep(pxKey(id, [(e.clientX - m.left) / m.width * 100 - n / 2, (e.clientY - m.top) / m.width * 100 - n / 2, n])); }
}
if (typeof document !== 'undefined') {
  document.addEventListener('input', e => { if (!evC(e, '#px-q')) return; PXM.q = evV(e).value; const h = $('px-hits'); if (h) h.innerHTML = pxHits(); });
  document.addEventListener('change', e => {
    const t = evV(e); if (t.id === 'px-era') { PXM.era = t.value; pxDraw(); return; }
    if (!/^px-[xyz]$/.test(t.id || '') || !PX_MINE) return;
    const [id, x, y, z] = PX_MINE.split(',').map((q, i) => (i ? Number(q) : q)), n = Number(t.value), g = Number(z); pxKeep(pxKey(String(id), t.id === 'px-x' ? [n, Number(y), g] : t.id === 'px-y' ? [Number(x), n, g] : [Number(x) + (g - n) / 2, Number(y) + (g - n) / 2, n]));
  });
}
