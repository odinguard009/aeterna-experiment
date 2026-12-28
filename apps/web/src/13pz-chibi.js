/* ---------------------------------------------------------------------
   CHIBI AVATARS (owner 2026-12-28): the Key Spirits of the anime casts (one for each color in each series), the thirteen Zodiac X Rares and the TwelveGodKings, each drawn by hand after its own card
   (CHIBI_ART in 13py-chibi-art.js and its parts 2-4), and a maker that turns any other card into one from parts (head, horns, wings, extra, eyes, two colors); the two colors come from the card picture when it can be read.
   Nothing here loads a file of its own. A look of the maker is a short text, 'head,horns,wings,extra,eyes,main,second', so it can be saved and changed. Who played which card: the character pages of the Battle Spirits Wiki.
   --------------------------------------------------------------------- */
const CB_PARTS = {
  head: ['dragon', 'machine', 'cat', 'fox', 'horse', 'sheep', 'mouse', 'bird', 'insect', 'snake', 'human', 'mask', 'golem', 'fish'],
  horns: ['none', 'swept', 'bull', 'crown', 'fin', 'rhino', 'curl', 'spikes', 'antlers'],
  wings: ['none', 'dragon', 'feather', 'blade', 'insect', 'flame'],
  extra: ['none', 'halo', 'sword', 'scarf', 'gem', 'orb', 'moon', 'sun', 'hair', 'armor'],
  eyes: ['bright', 'sharp', 'happy', 'glow'] };
const CB_NAMES = { cat: 'Lion', mask: 'Demon', human: 'Hero', golem: 'Giant', fish: 'Sea beast', fin: 'V-fin', rhino: 'Beetle horn' };
const CB_COLS = { red: '#d8323c', purple: '#7d44c4', green: '#219a5b', white: '#dfe7f2', yellow: '#efb526', blue: '#2a78d6', black: '#353a4a', silver: '#93a0b4', orange: '#ee7a2b', pink: '#e97fae', brown: '#96673c', cyan: '#39b9cf' };
/** @type {[string, [string, string][]][]} group, then card id and who it is (a series: red, purple, green, white, yellow, blue) */
const CHIBIS = [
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
/** a colour made lighter (n > 0) or darker (n < 0) */
const cbMix = (h, n) => '#' + [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(n > 0 ? v + (255 - v) * n : v * (1 + n)).toString(16).padStart(2, '0'); }).join('');
/** a look read from its text; every unknown part falls back to the first one, so a stored text can never put anything else into the page */
function cbRead(t) {
  const a = String(t || '').split(','), k = (i, n) => (CB_PARTS[n].includes(a[i]) ? a[i] : CB_PARTS[n][0]), c = (v, d) => (Object.keys(CB_COLS).includes(v) || /^#[0-9a-f]{6}$/.test(v) ? v : d);
  return { head: k(0, 'head'), horns: k(1, 'horns'), wings: k(2, 'wings'), extra: k(3, 'extra'), eyes: k(4, 'eyes'), main: c(a[5], 'red'), second: c(a[6], 'yellow') };
}
const cbCol = v => CB_COLS[v] || v;      // a named color, or one taken from the card picture (#rrggbb)
const cbText = o => [o.head, o.horns, o.wings, o.extra, o.eyes, o.main, o.second].join();
/** the hand drawing of a card, or '' */
const chibiArt = id => (Object.keys(CHIBI_ART).includes(id) ? `<svg viewBox="-3 -9 106 106" class="cb-s" aria-hidden="true"><g stroke="#1a1626" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${CHIBI_ART[id]()}</g></svg>` : '');
/** the drawing from parts: 100 x 100, a big head on a small body, one dark line around every shape */
function chibiSVG(t) {
  const o = cbRead(t), m = cbCol(o.main), s = cbCol(o.second), d = cbMix(m, -.32), l = cbMix(m, .34), sd = cbMix(s, -.28), sl = cbMix(s, .4), K = '#1a1626', skin = o.head === 'mask' ? cbMix(m, .5) : '#ffd9b8', two = p => p + `<g transform="matrix(-1 0 0 1 100 0)">${p}</g>`;
  const P = (f, q, x = '') => `<path d="${q}" fill="${f}" ${x}/>`, E = (f, x, y, a, b = a, z = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${z}/>`, N = 'stroke="none"', L = q => `<path d="${q}" fill="none"/>`;
  const wings = { none: '', dragon: two(P(d, 'M40 66C26 44 14 40 3 42c5 6 5 12 3 20 6-2 11 0 13 6 4-3 9-2 12 3z') + L('M38 66C27 54 18 48 6 45M19 67c0-8-2-13-6-19')), feather: two(P('#fff', 'M40 68C26 40 12 34 2 38c1 8 4 12 9 14-3 1-5 1-7 1 3 7 8 10 13 10-2 2-4 2-6 2 6 8 18 10 27 7z') + P(sl, 'M39 68C30 56 22 52 15 52c4 8 12 14 24 16z', N)), blade: two(P(s, 'M40 68 4 34l6 18-8-2 12 14-7 1 30 11z') + P(sl, 'M38 69 12 46l5 12z', N)), insect: two(P(sl, 'M42 66C28 36 12 30 5 36c-5 7 6 22 35 31z', 'opacity=".9"') + P(sl, 'M40 70C24 62 12 64 9 71c1 7 15 9 30 3z', 'opacity=".9"') + L('M38 64C28 52 19 44 11 40')), flame: two(P(o.head === 'dragon' ? CB_COLS.orange : s, 'M40 78C20 80 6 70 6 54c4 4 6 4 8 3-4-8-2-17 4-24 0 7 3 11 7 13 0-5 2-8 4-10 1 12 9 24 13 32z') + P(cbMix(s, .55), 'M39 76C26 76 18 70 16 61c4 2 7 1 8-1 3 7 10 11 15 14z', N)) }[o.wings];
  const back = { none: '', halo: E('none', 50, 9, 19, 5.5, `stroke="${K}" stroke-width="6"`) + E('none', 50, 9, 19, 5.5, 'stroke="#ffe27a" stroke-width="3"'), sun: `<g>${[...Array(12).keys()].map(i => P(CB_COLS.yellow, 'M46 6 50-5l4 11z', `transform="rotate(${i * 30} 50 44)"`)).join('')}${E(CB_COLS.orange, 50, 44, 38)}</g>`, moon: P('#ffeeb0', 'M66 2a44 44 0 1 0 28 66A37 37 0 1 1 66 2z'), hair: P(s, 'M50 6C22 6 14 28 17 50c-3 14-5 24-10 31 12 2 22-3 27-11h32c5 8 15 13 27 11-5-7-7-17-10-31C86 28 78 6 50 6z') }[o.extra] || '';
  const horn = { none: '', swept: two(P('#fff3d6', 'M35 24C30 12 20 6 9 7c4 5 5 9 6 15 2 7 7 11 14 12z') + L('M15 11c2 5 5 9 9 12')), bull: two(P('#fff3d6', 'M30 33C18 34 9 27 8 11c5 7 11 10 18 10 5 0 8 2 9 5z')), crown: P(CB_COLS.yellow, 'M29 24 25 5l12 9L50 0l13 14 12-9-4 19z') + E(s === CB_COLS.yellow ? '#e2414b' : s, 50, 15, 3.6), fin: two(P(CB_COLS.yellow, 'M49 25 24 0l6 18 18 13z')) + P('#e2414b', 'M45 19h10v10l-5 5-5-5z'), rhino: P(s, 'M43 27C42 14 44 5 38-1c13 0 21 9 20 27z') + L('M50 10c2 5 2 9 1 14'), curl: two(P(sl, 'M34 24C20 15 6 22 6 36c0 11 9 17 17 13 7-4 5-13-1-13-4 0-5 4-3 6-5 0-6-5-4-9 3-5 11-4 16 1z')), spikes: two(P(s, 'M44 21 38 2l-4 16-14-9 5 17-14-1 14 13z')), antlers: two(P(sl, 'M40 24C34 18 31 12 32 0l5 6 3 9M35 17C26 16 18 11 15 1l7 6 1-6 4 10c4 2 8 5 11 9z')) }[o.horns];
  const human = o.head === 'human' || o.head === 'mask', body = P(m, 'M34 69c-3 9-4 17-2 25h36c2-8 1-16-2-25z') + (human ? '' : P(l, 'M42 72c-2 7-2 14 0 22h16c2-8 2-15 0-22z', N)) + two(P(m, 'M34 71c-8 1-12 7-11 14 4 3 9 2 11-3z') + P(d, 'M31 91c-5 0-8 3-8 7h22c0-4-3-7-7-7z')) + (o.extra === 'armor' ? P(s, 'M33 70h34l-4 14-13 7-13-7z') + two(P(s, 'M35 67c-8-2-14 1-16 9l13 2z')) + E(sl, 50, 78, 3.4) : o.extra === 'gem' ? P('#7ff0ff', 'M50 73l7 7-7 9-7-9z') + P('#fff', 'M50 75l4 5h-8z', N) : '');
  const eye = human || o.head === 'golem' ? 51 : o.head === 'insect' ? 46 : 44, ex = o.head === 'insect' ? 31 : 36, iris = o.eyes === 'glow' ? '#5ff2ff' : human || o.main === 'white' ? sd : s === '#dfe7f2' || s === '#93a0b4' ? '#3f8be0' : sd;
  const eyes = o.eyes === 'happy' ? two(`<path d="M${ex - 7} ${eye + 3}q7-10 14 0" fill="none" stroke-width="3.4"/>`) : o.eyes === 'glow' ? two(P(K, `M${ex - 9} ${eye - 6}l17 5c0 8-13 11-17 3z`, N) + P(iris, `M${ex - 7} ${eye - 3}l13 4c-1 5-10 6-13 1z`, N) + E('#fff', ex - 2, eye + 1, 2.2, 1.8, N)) : two(E('#fff', ex, eye, 7.6, 9) + E(iris, ex + 1.4, eye + 1, 5.4, 7, N) + E(K, ex + 1.6, eye + 1.4, 3, 4.6, N)) + E('#fff', ex - .6, eye - 3, 2.3, 2.9, N) + E('#fff', 100 - ex - 3.2, eye - 3, 2.3, 2.9, N) + (o.eyes === 'sharp' ? two(P(human ? K : d, `M${ex - 11} ${eye - 11}l20 7-1 4-19-6z`, human ? N : '')) : '');
  const blush = two(E('#ff8fa0', 25, eye + 11, 4.4, 2.6, `${N} opacity=".55"`)), mouth = L('M44 62q6 5 12 0'), fang = P('#fff', 'M42 63l3 5 2-4z') + P('#fff', 'M58 63l-3 5-2-4z'), base = 'M50 14C26 14 16 29 16 46c0 16 13 25 34 25s34-9 34-25C84 29 74 14 50 14z', shade = P(d, 'M17 50c2 14 14 21 33 21s31-7 33-21c-5 8-17 12-33 12s-28-4-33-12z', `${N} opacity=".55"`), shine = E('#fff', 34, 24, 8, 4, `${N} opacity=".4" transform="rotate(-24 34 24)"`), wide = P(m, base) + shade + shine;
  const H = {
    dragon: () => two(P(s, 'M20 42C10 38 5 41 1 48c6 0 8 3 9 8 4-1 8-1 11 1z')) + wide + P(l, 'M50 50c-12 0-21 5-21 12 0 7 9 11 21 11s21-4 21-11c0-7-9-12-21-12z') + two(E(K, 44, 56, 1.7, 1.2, N)) + L('M36 63q14 8 28 0') + fang + P(s, 'M50 16c-5 5-6 11-5 17l5 5 5-5c1-6 0-12-5-17z'),
    machine: () => two(P(s, 'M19 34h-7l-5 6v14l5 6h7z') + L('M11 43v8')) + P(m, 'M28 15h44l12 14v28L70 71H30L16 57V29z') + shine + P(d, 'M23 37h54v17l-9 6H32l-9-6z') + P(s, 'M44 15h12v19H44z') + P(l, 'M37 60h26l-5 11H42z') + L('M44 65h12'),
    cat: () => two(P(m, 'M34 22C28 10 18 8 13 12c-2 9 2 16 9 20z') + P('#ffb9b0', 'M29 22c-3-5-7-7-11-6 0 5 2 8 6 11z', N)) + [...Array(11).keys()].map(i => P(s, 'M43 9 50-2l7 11z', `transform="rotate(${-125 + i * 25} 50 44)"`)).join('') + wide + P('#fff', 'M50 52c-10-5-19 0-19 8 0 7 8 11 19 11s19-4 19-11c0-8-9-13-19-8z') + P(K, 'M45 53h10l-5 5z', N) + L('M50 58v4M50 62q-5 4-9 0M50 62q5 4 9 0') + two(L('M29 25l8 4M27 32l7 1')),
    fox: () => two(P(m, 'M40 20 20-2 14 33z') + P(sl, 'M33 20 22 8l-3 19z', N)) + P(m, 'M50 14C28 14 16 28 14 44c4 10 18 27 36 27s32-17 36-27C84 28 72 14 50 14z') + P('#fff', 'M16 47c9-2 18 1 34 9 16-8 25-11 34-9-6 12-19 24-34 24S22 59 16 47z') + shine + P(K, 'M45 57h10l-5 5z', N) + L('M44 65q6 3 12 0') + P(s, 'M50 20l5 9-5 8-5-8z'),
    horse: () => two(P(m, 'M36 20 26 2 20 28z')) + P(s, 'M50 5C36 6 30 14 29 26l12-5 9 13 9-13 12 5C70 14 64 6 50 5z') + wide + P(s, 'M50 8c-9 5-12 14-8 27 3-5 5-7 8-8 3 1 5 3 8 8 4-13 1-22-8-27z') + P(l, 'M50 49c-12 0-18 5-18 13 0 8 8 12 18 12s18-4 18-12c0-8-6-13-18-13z') + two(E(K, 43, 58, 2.2, 1.5, N)) + L('M43 66q7 4 14 0'),
    sheep: () => [[50, 13], [33, 16], [67, 16], [20, 27], [80, 27], [15, 42], [85, 42], [19, 57], [81, 57]].map(q => E(m, q[0], q[1], 13)).join('') + P(cbMix(s, .72), 'M50 22c-17 0-25 10-25 25 0 14 10 24 25 24s25-10 25-24c0-15-8-25-25-25z') + E(m, 40, 20, 10) + E(m, 60, 20, 10) + E(m, 50, 24, 9) + P(K, 'M46 57h8l-4 4z', N) + L('M50 61v2M43 64q7 4 14 0'),
    mouse: () => two(E(m, 19, 21, 16) + E('#ffc3bd', 19, 21, 9.5, 9.5, N)) + wide + P('#fff', 'M50 52c-10-4-18 0-18 8 0 7 8 11 18 11s18-4 18-11c0-8-8-12-18-8z') + E('#f2788a', 50, 54, 4, 3) + L('M50 57v5M44 62q6 4 12 0') + P('#fff', 'M46.500 63h7v6h-7z') + two(L('M28 58 14 55M28 62l-13 2')),
    bird: () => P(s, 'M50 18C48 6 40 0 30-1c3 6 3 9 9 14-6-1-10 0-14 3 7 3 15 7 25 9zM50 20C53 8 60 4 70 4c-5 5-5 9-9 12 5 0 9 1 12 4-8 1-15 3-23 6z') + wide + P(sl, 'M17 50c8 4 20 2 33-6 13 8 25 10 33 6-2 14-14 21-33 21s-31-7-33-21z') + P(CB_COLS.yellow, 'M39 52q11-9 22 0l-11 18z') + L('M39 53q11 5 22 0'),
    insect: () => two(L('M40 18C36 8 28 4 21 6') + E(s, 20, 6, 3.4)) + wide + P(s, 'M50 14c-6 6-8 16-6 26l6 7 6-7c2-10 0-20-6-26z') + two(E(l, 31, 46, 12, 14)) + P(l, 'M39 60h22l-4 11H43z') + two(P(sl, 'M40 62c-5 2-6 8-2 12 1-4 3-5 7-6z')),
    snake: () => P(d, 'M50 8C22 8 5 26 5 45c0 16 14 26 26 30h38c12-4 26-14 26-30C95 26 78 8 50 8z') + P(s, 'M50 14C28 15 13 29 13 45c0 11 10 19 20 24h34c10-5 20-13 20-24 0-16-15-30-37-31z') + P(m, 'M50 18c-19 0-28 11-28 27 0 16 13 27 28 27s28-11 28-27c0-16-9-27-28-27z') + shine + two(E(K, 46, 58, 1.4, 1, N)) + L('M36 63q14 7 28 0') + P('#e2414b', 'M49 66h2l1 8 4 4-6-2-6 2 4-4z'),
    human: () => two(P(skin, 'M20 45c-6-2-8 2-7 7 1 4 5 6 9 4z')) + P(skin, 'M50 18C27 18 19 31 19 47c0 15 13 25 31 25s31-10 31-25c0-16-8-29-31-29z') + P(o.extra === 'hair' ? s : m, 'M50 9C24 9 13 25 16 47c3 1 5-1 6-5 6-2 10-7 12-13 4 6 12 9 22 9-1-2-2-5-2-7 7 6 15 10 24 11 1 4 3 6 6 5C87 25 76 9 50 9z') + P(o.extra === 'hair' ? sl : l, 'M31 21c6-5 14-7 23-6-7 2-13 6-17 11z', N) + P(s === m ? sl : s, 'M50 25l5 6-5 7-5-7z') + L('M45 64q5 4 10 0'),
    mask: () => two(P(skin, 'M21 44 4 38c1 9 6 15 16 16z')) + P(skin, 'M50 18C27 18 19 31 19 47c0 13 14 25 31 25s31-12 31-25c0-16-8-29-31-29z') + P(o.extra === 'hair' ? s : d, 'M50 8C24 8 12 26 16 49l9-14 6 8 6-14 13 14 13-14 6 14 6-8 9 14C88 26 76 8 50 8z') + E('#fff', 36, 20, 7, 3, `${N} opacity=".35" transform="rotate(-20 36 20)"`) + L('M41 63q9 6 18 0') + fang,
    golem: () => two(P(s, 'M18 38H9v18h9z')) + P(m, 'M28 13h44l11 12v34L71 72H29L17 59V25z') + shine + P(s, 'M17 29 28 13h44l11 16-10 7H27z') + P(d, 'M22 37h56l-5 7H27z') + P(l, 'M33 59h34v13H33z') + L('M33 65h34M41 59v13M50 59v13M59 59v13'),
    fish: () => two(P(s, 'M21 38C10 30 5 32 0 36c4 3 5 6 5 10-3 3-3 7-3 11 6 1 13 0 19-5z') + L('M19 42 6 38M19 47 6 51')) + P(s, 'M50 16C44 4 36 2 30 3c2 6 0 10-3 14l23 6 23-6c-3-4-5-8-3-14-6-1-14 1-20 13z') + wide + P(l, 'M50 50c-14 0-24 4-24 11 0 7 11 11 24 11s24-4 24-11c0-7-10-11-24-11z') + L('M32 60q18 9 36 0') + P('#fff', 'M37 62.500l3 5 3-4 3 5 4-4 4 4 3-5 3 4 3-5z') };
  const front = { sword: `<g transform="rotate(24 82 72)">${P('#eef4fb', 'M78 72V40l5-9 5 9v32z')}${P('#aebfd4', 'M83 33v39h4V41z', N)}${P(CB_COLS.yellow, 'M71 71h24v6H71z')}${P(sd, 'M80 77h6v13h-6z')}</g>`, scarf: P('#e2414b', 'M28 67c12 7 32 7 44 0l4 7c-14 9-38 9-52 0z') + P('#e2414b', 'M70 75c7 3 14 3 21 0-1 7-2 12-1 18-8 1-15-4-20-12z'), orb: E(cbMix(s, .25), 82, 78, 12) + E('#fff', 78, 73, 3.4, 2.6, N) }[o.extra] || '';
  return `<svg viewBox="-3 -9 106 106" class="cb-s" aria-hidden="true"><g stroke="${K}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${back}${wings}${body}${o.head === 'machine' || o.head === 'human' || o.head === 'mask' || o.head === 'golem' || o.head === 'cat' || o.head === 'sheep' ? H[o.head]() + horn : horn + H[o.head]()}${eyes}${human || ['cat', 'fox', 'mouse', 'sheep'].includes(o.head) ? blush : ''}${front}</g></svg>`;
}
/** the look a card starts with: its families give the head, its colours the colours, its id (always the same way) the rest */
/** @type {[RegExp, string][]} */
const CB_FAM = [[/Emperor Beast/, 'horse'], [/Dragon|Dinoscale|Floodragon/, 'dragon'], [/Machine Beast|Beast Head|Hunter Beast|Youkai|Spiritual Beast/, 'fox'], [/Blade Beast|Fighting Beast|Giant Beast|Armored Beast|Puppet Beast|Toy Beast|Imaginary Beast/, 'cat'], [/Winged Beast|Song Bird|Flying Fang|Winged/, 'bird'], [/Insect|Shellman|Parasite|Ninja Gale|Shell/, 'insect'], [/Snake|Reptile/, 'snake'], [/Fish|Ocean|Fusion Beast|Marine/, 'fish'], [/Machine|Android|MS|MA|Kamen|Weapon|Armor|Mega/, 'machine'], [/Fighting Spirit|Soldier|Giant|Mineroid|Creator/, 'golem'], [/Ogre|Infernal|Nightling|Evil|Zombie|Corpse|Imp|Demon|Dark/, 'mask'], [/Clown|Mouse/, 'mouse']];
function chibiOf(id) {
  const c = CARDS[id], f = (c && c.families || []).join(' '), cols = c ? c.colors || [c.symbol] : ['red'], r = [...String(id)].reduce((h, x) => (h * 31 + x.charCodeAt(0)) >>> 0, 7), at = (L, k) => L[(r >>> k) % L.length], hit = CB_FAM.find(x => x[0].test(f)), head = hit ? hit[1] : /Fairy|Diva|Idol|Spirit|Princess|Hero|Magician|Angel|Style/.test(f) || !c || c.type !== 'Nexus' ? 'human' : 'golem', main = CB_COLS[cols[0]] ? cols[0] : 'red';
  return cbText({ head, main, second: cols[1] && CB_COLS[cols[1]] ? cols[1] : at(['yellow', 'white', 'silver', 'orange', 'cyan', 'black'].filter(x => x !== main), 3), horns: at(head === 'human' ? ['none', 'crown', 'none', 'fin'] : head === 'sheep' ? ['curl'] : ['swept', 'crown', 'bull', 'spikes', 'fin', 'none'], 6), wings: /Divine|Angel|Fairy|Bird|Winged/.test(f) ? 'feather' : head === 'dragon' ? at(['dragon', 'flame', 'blade'], 9) : at(['none', 'none', 'blade', 'flame'], 9), extra: at(['none', 'sword', 'armor', 'gem', 'scarf', 'orb', 'halo'], 13), eyes: head === 'machine' ? 'glow' : at(['bright', 'sharp', 'happy'], 17) });
}
/** the two strongest colors of a card picture as [#rrggbb, #rrggbb], or null when there is no picture or the browser does not let the page read it (then the colors of the card itself stay) */
function cbColors(d) {
  /** @type {Record<string, number[]>} */ const B = {};
  for (let i = 0; i < d.length; i += 4) { const c = [d[i], d[i + 1], d[i + 2]], hi = Math.max(...c), lo = Math.min(...c), sat = hi ? (hi - lo) / hi : 0; if (hi < 60) continue; const h = sat < .2 ? 'w' : Math.round((hi === c[0] ? (c[1] - c[2]) / (hi - lo) + 6 : hi === c[1] ? (c[2] - c[0]) / (hi - lo) + 2 : (c[0] - c[1]) / (hi - lo) + 4) * 2) % 12, k = h + (hi > 160 ? 'l' : 'd'), g = .3 + sat, b = B[k] = B[k] || [0, 0, 0, 0]; b[0] += g; c.forEach((v, j) => { b[j + 1] += v * g; }); }
  const L = Object.values(B).sort((a, b) => b[0] - a[0]).map(b => [b[1] / b[0], b[2] / b[0], b[3] / b[0]]), hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); if (!L.length) return null;
  const far = L.find(c => Math.hypot(c[0] - L[0][0], c[1] - L[0][1], c[2] - L[0][2]) > 90) || [230, 200, 120]; return [hex(L[0]), hex(far)];
}
async function cbFromArt(id) {
  const src = cardImgSrc(id, true); if (!src) return null;
  try { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; await im.decode(); const v = document.createElement('canvas'); v.width = v.height = 40; const x = v.getContext('2d'), w = im.naturalWidth, h = im.naturalHeight; x.drawImage(im, w * .2, h * .12, w * .6, h * .36, 0, 0, 40, 40); return cbColors(x.getImageData(0, 0, 40, 40).data); } catch (e) { return null; }
}
/* The maker: a card gives the first look, every part can be changed, and the result is kept on this device under bse.avatar.chibi.v1 as 'look|card id'. */
const CB_KEY = 'bse.avatar.chibi.v1';
const cbStored = () => { try { const [t, id] = String(localStorage.getItem(CB_KEY) || '').split('|'); return t ? { look: cbText(cbRead(t)), id: id || '' } : null; } catch (e) { return null; } };
let CB_MINE = cbStored();
const CBM = { open: false, look: '', id: '', q: '', era: '' };
/** @returns {[string, string] | undefined} the ready-made chibi of an avatar value 'cb:<card id>' */
const cbPreset = v => { const id = String(v).startsWith('cb:') ? String(v).slice(3) : ''; for (const [, L] of CHIBIS) { const x = L.find(q => q[0] === id); if (x) return x; } return undefined; };
const cbEraOf = v => ([CHIBIS.find(e => e[0] === CBM.era), ...CHIBIS].find(e => e && e[1].some(x => 'cb:' + x[0] === v)) || CHIBIS[0])[0];
function chibiFind(q) {
  const w = abNorm(q).split(' ').filter(Boolean); if (!w.length || w.join('').length < 2) return [];
  return Object.values(CARDS).filter(c => /Spirit|Ultimate/.test(c.type)).map(c => ({ id: c.id, t: abNorm(c.name + ' ' + c.id), n: c.name })).filter(x => w.every(k => x.t.includes(k))).sort((a, b) => Number(!(' ' + a.t).includes(' ' + w[0])) - Number(!(' ' + b.t).includes(' ' + w[0])) || a.n.length - b.n.length || (a.id < b.id ? -1 : 1)).slice(0, 8);
}
function cbHits() {
  const L = chibiFind(CBM.q);
  return L.map(x => `<button type="button" class="cb-hit" data-a="cb-card" data-v="${esc(x.id)}"><span class="cb-pic">${chibiArt(x.id) || chibiSVG(chibiOf(x.id))}</span><span translate="no">${esc(x.n)}<small>${esc(x.id)}</small></span></button>`).join('') || (CBM.q.trim().length > 1 ? '<span class="sub">No Spirit or Ultimate with this name.</span>' : '');
}
function chibiMakerHTML() {
  const o = cbRead(CBM.look), c = CARDS[CBM.id], sel = (k, label, L) => `<label class="cb-row"><span>${label}</span><select class="in" id="cb-${k}" aria-label="${label}">${L.map(v => `<option value="${v}"${o[k] === v ? ' selected' : ''}>${v[0] === '#' ? 'From the card' : cap(CB_NAMES[v] || v)}</option>`).join('')}</select></label>`, cols = Object.keys(CB_COLS), own = v => (CB_COLS[v] ? cols : [v, ...cols]);
  return `<div id="av-dlg" class="cb-make"><div class="av-top"><span class="${avatarCls()}" style="--s:120px" aria-hidden="true"><i class="cb-i">${chibiSVG(CBM.look)}</i></span><div><b translate="no">${esc(c ? c.name : 'Your own chibi')}</b><span class="sub">Pick a card for a first look, then change any part.</span></div></div>
    <input id="cb-q" class="in" type="search" placeholder="Search a card" aria-label="Search a card for the chibi" value="${esc(CBM.q)}" autocomplete="off"><div id="cb-hits">${cbHits()}</div>
    <div class="cb-parts">${sel('head', 'Head', CB_PARTS.head)}${sel('eyes', 'Eyes', CB_PARTS.eyes)}${sel('horns', 'Horns', CB_PARTS.horns)}${sel('wings', 'Wings', CB_PARTS.wings)}${sel('extra', 'Extra', CB_PARTS.extra)}${sel('main', 'Main color', own(o.main))}${sel('second', 'Second color', own(o.second))}</div>
    <div class="row cb-acts"><button type="button" class="btn sm" data-a="cb-mix">Surprise Me</button><button type="button" class="btn sm" data-a="cb-prompt">Copy AI Prompt</button><button type="button" class="btn sm" data-a="cb-back">All Avatars</button></div>
    <div id="av-say" class="sub" role="status"></div><div class="db-io-hint">Copy AI Prompt is for a picture tool of your own: paste it there, then set the result with Upload picture.</div></div>`;
}
/** what a picture tool needs to draw this chibi; card facts only */
function chibiPrompt() { const c = CARDS[CBM.id], o = cbRead(CBM.look); return `A cute chibi of ${c ? `"${c.name}", a ${(c.colors || [c.symbol]).join(' and ')} ${(c.families || []).join(' / ')} creature from a trading card game` : `a ${o.main} and ${o.second} ${(CB_NAMES[o.head] || o.head).toLowerCase()} creature`}. Big head, small body, large eyes, thick dark outline, bright flat colors, friendly face, plain dark background, centered, square picture, no text.`; }
/** every change is the avatar at once, like the icons, frames and filters */
const cbKeep = look => { CBM.look = look; CB_MINE = { look, id: CBM.id }; avStore(CB_KEY, look + '|' + CBM.id); AVATAR = 'chibi'; avatarChanged(); cbDraw(); };
const cbDraw = () => { const d = $('av-dlg'); if (d) d.outerHTML = CBM.open ? chibiMakerHTML() : avatarDialogHTML(); };
async function chibiAct(a, v) {
  if (a === 'cb-open') { Object.assign(CBM, { open: true, q: '', look: CB_MINE ? CB_MINE.look : chibiOf(CHIBIS[0][1][0][0]), id: CB_MINE ? CB_MINE.id : '' }); cbDraw(); }
  else if (a === 'cb-back') { CBM.open = false; cbDraw(); }
  else if (a === 'cb-card') { if (!CARDS[v]) return; CBM.q = ''; if (cbPreset('cb:' + v)) { Object.assign(CBM, { open: false, era: '' }); setAvatar('cb:' + v); return; } CBM.id = v; const l = chibiOf(v); cbKeep(l); const c = await cbFromArt(v); if (c && CBM.open && CBM.id === v && CBM.look === l) cbKeep(cbText({ ...cbRead(l), main: c[0], second: c[1] })); }
  else if (a === 'cb-mix') { const r = L => L[Math.floor(Math.random() * L.length)], c = Object.keys(CB_COLS), m = r(c); CBM.id = ''; cbKeep(cbText({ head: r(CB_PARTS.head), horns: r(CB_PARTS.horns), wings: r(CB_PARTS.wings), extra: r(CB_PARTS.extra), eyes: r(CB_PARTS.eyes), main: m, second: r(c.filter(x => x !== m)) })); }
  else if (a === 'cb-prompt') { const t = chibiPrompt(); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { /* clipboard blocked: the text is shown */ } avatarSay(ok ? 'Prompt copied.' : t); }
}
if (typeof document !== 'undefined') {
  document.addEventListener('input', e => { if (!evC(e, '#cb-q')) return; CBM.q = evV(e).value; const h = $('cb-hits'); if (h) h.innerHTML = cbHits(); });
  document.addEventListener('change', e => {
    const t = evV(e); if (t.id === 'cb-era') { CBM.era = t.value; cbDraw(); return; }
    const m = /^cb-(head|eyes|horns|wings|extra|main|second)$/.exec(t.id || ''); if (!m) return;
    cbKeep(cbText({ ...cbRead(CBM.look), [m[1]]: t.value })); const f = $(t.id); if (f) f.focus({ preventScroll: true });
  });
}
