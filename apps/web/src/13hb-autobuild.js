/* ---------------------------------------------------------------------
   AUTO BUILD (owner 2026-12-26): "choose one Key Card, the system builds the best deck for it, say yes or let it build again".
   One page with two faces: the wishes (Key Card, play style, More Options) and the finished deck (reasons, strengths, Keep / Replace
   per card, Build Another, Previous). Nothing is saved before Use This Deck. The deck itself comes from autoDeck()
   (packages/engine/src/core/04b-auto-deck.js); this file only asks and shows. Entries: My Decks > New Deck, Deck Builder > Auto Build.
   --------------------------------------------------------------------- */
const AB_KEY = 'aeterna.auto';
const AB = { face: 'ask', key: '', fmt: '', q: '', q2: '', more: false, from: 'view-decks', prefs: null, keep: {}, ban: [], list: [], at: -1, seed: 0, pct: 0, run: 0, n: 24, pool: {} };
const AB_OPTS = {
  colors: ['Colours', [['auto', 'Best Fit'], ['mono', 'Key Card Only'], ['pick', 'Choose']], 'Best Fit adds another colour only when its cards help the Key Card.'],
  curve: ['Card Cost', [['-1', 'Low'], ['0', 'Normal'], ['1', 'High']], ''], magic: ['Magic', [['-1', 'Less'], ['0', 'Normal'], ['1', 'More']], ''], nexus: ['Nexus', [['-1', 'Less'], ['0', 'Normal'], ['1', 'More']], ''], brave: ['Brave', [['-1', 'None'], ['0', 'Normal'], ['1', 'More']], ''],
  recipe: ['Card Choices', [['1', 'Proven'], ['0', 'Mixed'], ['-1', 'Fresh']], 'Proven follows official decks, Fresh looks for less usual partners.'],
  size: ['Deck Size', [['40', '40'], ['45', '45'], ['50', '50']], '40 is the strongest: you draw your best cards more often.'],
};
const AB_BARS = [['attack', 'Attack'], ['removal', 'Removal'], ['defence', 'Defence'], ['draw', 'Draw'], ['cores', 'Cores'], ['speed', 'Speed']];
function abLoad() { if (AB.prefs) return; let p = null; try { p = JSON.parse(localStorage.getItem(AB_KEY) || 'null'); } catch (e) { /* damaged or blocked: the defaults */ } AB.prefs = adPrefs(p); AB.prefs.lock = {}; AB.prefs.ban = []; AB.prefs.families = []; }
function abStore() { const p = Object.assign({}, AB.prefs, { lock: undefined, ban: undefined, families: undefined }); try { localStorage.setItem(AB_KEY, JSON.stringify(p)); } catch (e) { /* blocked: this visit only */ } }
/** opens the page; key: a card to start from */
function openAutoBuild(key, from) {
  abLoad(); AB.from = from || 'view-decks'; AB.fmt = FORMAT; AB.face = 'ask'; AB.q = AB.q2 = ''; AB.n = 24; AB.run++;
  if (key !== AB.key) abFresh(); AB.key = key && CARDS[key] && !legalityOf(key, AB.fmt) ? key : ''; switchView('view-autobuild');
}
function abFresh() { AB.keep = {}; AB.ban = []; AB.list = []; AB.at = -1; AB.seed = 0; AB.prefs.lock = {}; AB.prefs.families = []; }
/* Search (owner 2026-12-28: "Sagito" found nothing because the card is spelled Sagitto): capitals, marks and doubled letters do not count, the words may come in any order, and when nothing
   fits, words with one or two wrong letters are tried. The pack is searched as raw records: reading a card through CARDS opens it, and opening all of them takes a second. */
const abNorm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/([^0-9])\1+/gu, '$1');
/** wrong letters needed to turn a into the start of b, at most max + 1 */
function abOff(a, b, max) {
  let p = Array.from({ length: b.length + 1 }, (_, j) => j), o = p;
  for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) { r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], o[j - 2] + 1); } if (Math.min(...r) > max) return max + 1; o = p; p = r; }
  return Math.min(...p.slice(Math.max(0, a.length - max)));
}
let AB_IDX = { v: '', L: /** @type {any[]} */ ([]) };
function abIndex(fmt) {
  const v = fmt + CARDS_VER; if (AB_IDX.v === v) return AB_IDX.L; const raw = new Map(BUILTIN_PACK.map(o => [o && o.id, o])), L = [];
  for (const id of adLegalIds(fmt)) { const o = raw.get(id) || CARDS[id]; if (o && !o.token && !/^TRAIN/.test(id)) { const n = abNorm(o.name); L.push({ id, i: abNorm(id), n, j: n.replace(/ /g, ''), f: (o.families || []).map(abNorm).join(' ') }); } }
  AB_IDX = { v, L }; return L;
}
function abFind(q, fmt, max) {
  const s = abNorm(q); if (!s) return null; if (s.length < 2 && q.trim().length > 2) return [];      // "zzzz" is not a search for "z"
  const w = s.split(' '), sj = s.replace(/ /g, ''), a = [], b = [], c = [], L = abIndex(fmt);
  for (const x of L) if (x.n.startsWith(s) || x.i.startsWith(s) || x.i.replace(/ /g, '') === sj) a.push(x.id); else if (w.every(t => x.n.includes(t)) || (sj.length > 2 && x.j.includes(sj))) b.push(x.id); else if (w.every(t => x.n.includes(t) || x.f.includes(t))) c.push(x.id);
  let all = a.concat(b, c);
  if (!all.length && sj.length > 3) { const near = []; for (const x of L) { let n = 0; const W = x.n.split(' '); for (const t of w) { const m = t.length > 6 ? 2 : t.length > 3 ? 1 : 0; n += Math.min(99, ...W.map(y => { const d = abOff(t, y, m); return d > m ? 99 : d; })); if (n > 9) break; } if (n < 9) near.push([n, x.id]); } all = near.sort((p, r) => p[0] - r[0]).map(x => x[1]); }
  const out = []; for (const id of all) if (CARDS[id] && !legalityOf(id, fmt) && maxCopies(id, fmt) > 0 && out.push(id) > max) break;      // stop early: every id opened costs time
  return out;
}
/** nothing in this format: how the other one does, with a button to change */
const abElse = q => { const f = AB.fmt === 'standard' ? 'eternal' : 'standard', L = abFind(q, f, 24) || []; return L.length ? `<div class="ab-siz"><span class="sub">${L.length > 24 ? 'More than 24' : L.length} card${L.length === 1 ? '' : 's'} with this name in ${fmtName(f)}.</span><button class="btn sm" data-a="ab-set" data-v="fmt:${f}">Search ${fmtName(f)}</button></div>` : ''; };
const AB_SIZE_KEY = 'aeterna.absize.v1'; let AB_SIZE = (() => { let v = ''; try { v = localStorage.getItem(AB_SIZE_KEY) || ''; } catch (e) { /* blocked */ } return ['s', 'm', 'l'].includes(v) ? v : ''; })();
const abSize = () => AB_SIZE || (isPC() ? 'm' : 's');
const abSizer = t => `<div class="ab-siz"><span class="sub" role="status">${t}</span><div class="seg" role="group" aria-label="Card size">${DB_SIZE_LIST.map(([v, l]) => `<button data-a="ab-size" data-v="${v}" aria-pressed="${abSize() === v}">${l}</button>`).join('')}</div></div>`;
/** the first cards to choose from: your deck's Key Card, then the Key Cards of the official decks */
function abIdeas(fmt) {
  const L = [keyOfDeck(PLAYER_DECK, SLOTS[ACTIVE_SLOT].key)]; for (const d of PREBUILT) if (!d.hidden && prebuiltFmt(d) === fmt) L.push(d.key || dkFront(d.cards));
  return [...new Set(L)].filter(id => id && CARDS[id] && !legalityOf(id, fmt));
}
const abTile = (id, act, on) => { const c = CARDS[id]; return `<button class="ab-tile${on ? ' on' : ''}" data-a="${act}" data-v="${esc(id)}" aria-pressed="${!!on}" aria-label="${esc(c.name)}, ${c.type}, cost ${c.cost}"><span class="ab-art">${cardFaceHTML(c, false)}</span><b translate="no">${esc(c.name)}</b><span class="sub">${c.type} · Cost ${c.cost}</span></button>`; };
const abSeg = (k, val) => { const [l, o, hint] = AB_OPTS[k]; return `<div class="ab-opt"><b>${l}</b><div class="seg" role="group" aria-label="${l}">${o.map(([v, t]) => `<button data-a="ab-set" data-v="${k}:${v}" aria-pressed="${String(val) === v}">${t}</button>`).join('')}</div>${hint ? `<span class="sub">${hint}</span>` : ''}</div>`; };
const abChip = (act, v, t, on) => `<button class="chip${on ? ' on' : ''}" data-a="${act}" data-v="${esc(v)}" aria-pressed="${!!on}" translate="no">${esc(t)}</button>`;
function abFamilies() {                              // the Key Card's own families and the ones its text names, then what you added
  const f = AB.key ? adFeat(AB.key) : null, all = AB.fams = AB.fams || new Set(BUILTIN_PACK.flatMap(o => (o && o.families) || []));
  return [...new Set((f ? [...f.fam, ...f.refs.filter(x => all.has(x))] : []).concat(AB.prefs.families))];
}
function abAsk() {
  const p = AB.prefs, k = AB.key && CARDS[AB.key], found = abFind(AB.q, AB.fmt, AB.n), ids = found || abIdeas(AB.fmt), cols = Array.isArray(p.colors);
  const pick = k ? `<div class="card flat ab-key"><span class="ab-art">${cardFaceHTML(k, false)}</span><div class="grow"><span class="eyebrow">Key Card</span><b class="ab-kn" translate="no">${esc(k.name)}</b><span class="sub">${k.type} · Cost ${k.cost} · ${esc((k.families || []).join(', '))}</span>${k.partial ? '<span class="sub">A part of its effect does not run in Aeterna yet.</span>' : ''}<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-a="ab-key" data-v="">Change</button><button class="btn sm" data-a="zoom" data-v="${esc(k.id)}">Read Card</button></div></div></div>`
    : `<div class="card flat ab-pick"><div class="row" style="gap:8px;flex-wrap:wrap"><div class="search grow" style="min-width:180px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="ab-q" class="in" type="search" placeholder="Search a card" aria-label="Search a Key Card" autocomplete="off" spellcheck="false" style="width:100%" value="${esc(AB.q)}"></div><button class="btn" data-a="ab-luck">Surprise Me</button></div>
      ${abSizer(found ? (found.length ? `${found.length > AB.n ? 'More than ' + AB.n : found.length} card${found.length === 1 ? '' : 's'} found` : `No ${fmtName(AB.fmt)} card found. Try a part of the name or a family.`) : 'Popular Key Cards. Search to use any other card.')}${found && !found.length ? abElse(AB.q) : ''}
      <div class="ab-tiles" data-size="${abSize()}">${ids.slice(0, AB.n).map(id => abTile(id, 'ab-key')).join('')}</div>${ids.length > AB.n ? '<button class="btn sm" data-a="ab-moreids">Show More</button>' : ''}</div>`;
  const styles = Object.entries(AD_STYLES).map(([v, s]) => `<button class="opt${p.style === v ? ' on' : ''}" data-a="ab-set" data-v="style:${v}" aria-pressed="${p.style === v}"><div><b>${s.label}</b><span>${s.hint}</span></div></button>`).join('');
  const fams = abFamilies(), lock = Object.keys(p.lock), f2 = abFind(AB.q2, AB.fmt, 8), changed = abChanged();
  const more = `<div class="ab-more">${abSeg('colors', cols ? 'pick' : p.colors)}${cols ? `<div class="pips" role="group" aria-label="Colours to use">${COLORS.map(c => `<button class="pip${p.colors.includes(c) || (k && cardColors(k).includes(c)) ? ' on' : ''}" style="--c:${colorVar(c)}" data-a="ab-set" data-v="color:${c}" aria-label="${cap(c)}" aria-pressed="${p.colors.includes(c)}"><i></i></button>`).join('')}</div>` : ''}
    <div class="ab-opt"><b>Families To Prefer</b><div class="row" style="gap:7px;flex-wrap:wrap">${fams.map(x => abChip('ab-fam', x, x, p.families.includes(x))).join('')}<select id="ab-famsel" class="in chip" aria-label="Add a family"><option value="">Add A Family</option>${[...(AB.fams || [])].sort(DB_COLL.compare).map(x => `<option>${esc(x)}</option>`).join('')}</select></div></div>
    <div class="ab-two">${['curve', 'magic', 'nexus'].concat(AB.fmt === 'eternal' ? ['brave'] : []).concat(['recipe', 'size']).map(x => abSeg(x, p[x])).join('')}</div>
    <div class="ab-opt"><b>Cards That Must Be In</b>${lock.length ? `<div class="row" style="gap:7px;flex-wrap:wrap">${lock.map(id => `<button class="chip on" data-a="ab-lock" data-v="${esc(id)}" aria-label="Remove ${esc(CARDS[id].name)}">${p.lock[id]}× <span translate="no">${esc(CARDS[id].name)}</span> <b class="x">✕</b></button>`).join('')}</div>` : ''}<input id="ab-q2" class="in" type="search" placeholder="Search a card to add" aria-label="Search a card that must be in the deck" autocomplete="off" spellcheck="false" value="${esc(AB.q2)}">${f2 ? `${f2.length ? abSizer(`${f2.length > 8 ? 'The first 8 cards' : 'Cards'} with this name`) : ''}<div class="ab-tiles" data-size="${abSize()}">${f2.slice(0, 8).filter(id => id !== AB.key && !p.lock[id]).map(id => abTile(id, 'ab-lock')).join('') || '<span class="sub">No card found.</span>'}</div>` : ''}</div>
    ${AB.fmt === 'eternal' ? `<div class="ab-opt"><b>Cards Marked !</b><div class="seg" role="group" aria-label="Cards marked !"><button data-a="ab-set" data-v="partial:0" aria-pressed="${!p.partial}">Leave Out</button><button data-a="ab-set" data-v="partial:1" aria-pressed="${p.partial}">Allow</button></div><span class="sub">A part of their effect does not run in Aeterna yet.</span></div>` : ''}
    <button class="btn sm" data-a="ab-reset"${changed ? '' : ' disabled'}>Reset Options</button></div>`;
  return `<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><button class="btn sm" data-a="ab-back">← Back</button><span class="grow"></span><div class="seg" role="group" aria-label="Deck format"><button data-a="ab-set" data-v="fmt:standard" aria-pressed="${AB.fmt === 'standard'}">Standard</button><button data-a="ab-set" data-v="fmt:eternal" aria-pressed="${AB.fmt === 'eternal'}">Eternal</button></div></div>
    <div class="card hdcard"><div class="grow"><span class="eyebrow">Auto Build</span><h2 class="hd">Build A Deck Around One Card</h2><span class="sub">Choose a Key Card and how you like to play. You see the deck before it is saved.</span></div></div>
    <div class="ab-grid ask${k ? ' has' : ''}"><div class="col" style="gap:12px"><div class="sec">1 · Key Card</div>${pick}</div>
    <div class="col" style="gap:12px"><div class="sec">2 · Play Style</div><div class="ab-styles">${styles}</div></div>
    <div class="col" style="gap:12px"><button class="btn" data-a="ab-more" aria-expanded="${AB.more}">${AB.more ? 'Hide Options' : 'More Options'}${changed ? ` (${changed} Set)` : ''}</button>${AB.more ? more : ''}</div></div>
    <div class="ab-go"><button class="btn pri" data-a="ab-build"${k ? '' : ' disabled'}>${k ? 'Build My Deck' : 'Choose A Key Card First'}</button></div>`;
}
function abChanged() { const p = AB.prefs, d = AD_PREFS(); return ['colors', 'magic', 'nexus', 'brave', 'curve', 'recipe', 'size', 'partial'].filter(k => String(p[k]) !== String(d[k])).length + p.families.length + Object.keys(p.lock).length; }
function abShow() {
  const r = AB.list[AB.at], K = CARDS[r.key], ids = Object.keys(r.cards), grp = {};
  for (const id of ids) (grp[CARDS[id].type] = grp[CARDS[id].type] || []).push(id); for (const t in grp) grp[t].sort((a, b) => CARDS[a].cost - CARDS[b].cost || DB_COLL.compare(a, b));
  const cnt = t => grp[t].reduce((n, id) => n + r.cards[id], 0), curve = {}; for (const id of ids) { const k = Math.min(CARDS[id].cost, 9); curve[k] = (curve[k] || 0) + r.cards[id]; } const mx = Math.max(1, ...Object.values(curve));
  const row = id => { const c = CARDS[id], kp = !!AB.keep[id], key = id === r.key; return `<div class="ab-row"><b class="rc-n">${r.cards[id]}×</b><button class="ab-th" data-a="zoom" data-v="${esc(id)}" aria-label="Read ${esc(c.name)}">${cardFaceHTML(c, false)}</button><div class="ab-tx"><b translate="no">${esc(c.name)}</b><span class="sub">Cost ${c.cost} · ${r.why[id].map(esc).join(' · ')}</span></div>${key ? '<span class="tag">Key</span>' : `<div class="ab-act"><button class="btn sm${kp ? ' on' : ''}" data-a="ab-keep" data-v="${esc(id)}" aria-pressed="${kp}" aria-label="Keep ${esc(c.name)}">${kp ? 'Kept' : 'Keep'}</button><button class="btn sm" data-a="ab-swap" data-v="${esc(id)}" aria-label="Replace ${esc(c.name)}">Replace</button></div>`}</div>`; };
  const bars = AB_BARS.map(([k, l]) => `<div class="ab-bar"><span>${l}</span><div class="bar" role="img" aria-label="${l} ${r.bars[k]} of 100"><i style="width:${r.bars[k]}%"></i></div></div>`).join('');
  const cols = dkColors(r.cards).map(c => `<span class="tag dim">${cap(c)}</span>`).join(''), kept = Object.keys(AB.keep).length;
  return `<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-a="ab-edit">← Options</button><span class="grow"></span>${AB.list.length > 1 ? `<button class="btn sm" data-a="ab-at" data-v="-1"${AB.at ? '' : ' disabled'}>Previous</button><span class="sub" role="status">${AB.at + 1} / ${AB.list.length}</span><button class="btn sm" data-a="ab-at" data-v="1"${AB.at < AB.list.length - 1 ? '' : ' disabled'}>Next</button>` : ''}</div>
    <div class="card hdcard ab-hd"><span class="ab-art">${cardFaceHTML(K, false)}</span><div class="grow"><span class="eyebrow">Auto Build · ${AD_STYLES[r.prefs.style].label}</span><h2 class="hd" translate="no">${nameHTML(r.name)}</h2><div class="row" style="gap:6px;flex-wrap:wrap"><span class="tag">${fmtName(r.format)}</span>${cols}<span class="tag dim">${deckTotal(r.cards)} Cards</span><span class="tag dim">Average Cost ${r.avg.toFixed(1)}</span></div></div></div>
    ${r.notes.length ? `<div class="card flat ab-notes" role="status">${r.notes.map(n => `<span>${esc(n)}</span>`).join('')}</div>` : ''}
    <div class="ab-grid res"><div class="col" style="gap:12px">${RC_TYPES.filter(t => grp[t]).map(t => `<div class="card flat rc-sec"><span class="cp-h">${t} · ${cnt(t)}</span>${grp[t].map(row).join('')}</div>`).join('')}</div>
      <div class="col" style="gap:12px"><div class="card flat ab-box"><span class="cp-h">What This Deck Does Well</span>${bars}</div><div class="card flat ab-box"><span class="cp-h">Card Cost</span><div class="rc-curve">${Array.from({ length: 10 }, (_, k) => `<div class="rc-bar"><i style="height:${Math.round(100 * (curve[k] || 0) / mx)}%"></i><b>${curve[k] || 0}</b><span>${k === 9 ? '9+' : k}</span></div>`).join('')}</div></div></div></div>
    <div class="ab-go"><button class="btn" data-a="ab-again">${kept ? `Build Another (${kept} Kept)` : 'Build Another'}</button><button class="btn pri" data-a="ab-use"${r.ok ? '' : ' disabled'}>Use This Deck</button></div>`;
}
function renderAutoBuild() {
  const el = $('ab-page'); if (!el) return; abLoad(); if (!AB.fmt) AB.fmt = FORMAT;
  const foc = document.activeElement && el.contains(document.activeElement) ? /** @type {HTMLInputElement} */ (document.activeElement) : null, fk = foc && (foc.id ? '#' + foc.id : `[data-a="${foc.dataset.a}"][data-v="${CSS.escape(foc.dataset.v || '')}"]`), at = foc && foc.id && 'selectionStart' in foc ? foc.selectionStart : null;
  el.innerHTML = AB.face === 'busy' ? `<div class="ab-busy" role="status" aria-live="polite"><b>Building Your Deck</b><div class="bar"><i id="ab-pct" style="width:${AB.pct}%"></i></div><span class="sub">Comparing the cards that fit ${esc(CARDS[AB.key].name)}</span></div>` : AB.face === 'show' && AB.list[AB.at] ? abShow() : abAsk();
  if (fk) { const n = /** @type {HTMLInputElement} */ (el.querySelector(fk)); if (n) { n.focus({ preventScroll: true }); if (at != null) try { n.setSelectionRange(at, at); } catch (e) { /* not a text field */ } } }
}
/** the cards of a format, read in small parts so that the page stays alive (the first time opens thousands of cards) */
async function abPool(fmt, partial, run) {
  const id = fmt + (partial ? '!' : '') + CARDS_VER; if (AB.pool.id !== id) { const list = await abSteps(adPoolSteps(fmt, partial), run, 0, 60); if (!list) return null; AB.pool = { id, list }; }
  return AB.pool.list;
}
/** runs a paused job (yields 0..1) in slices of a frame and moves the bar; null when another job took over */
async function abSteps(it, run, from, to) {
  let s = it.next(), t = performance.now();
  while (!s.done) { if (performance.now() - t > 40) { AB.pct = Math.round(from + (to - from) * Number(s.value)); const b = $('ab-pct'); if (b) b.style.width = AB.pct + '%'; await new Promise(r => setTimeout(r)); if (run !== AB.run) return null; t = performance.now(); } s = it.next(); }
  return s.value;
}
/** o: {swap: id to replace, all others stay} */
async function abBuild(o = {}) {
  const run = ++AB.run, was = AB.list[AB.at], p = Object.assign({}, AB.prefs); p.lock = Object.assign({}, AB.prefs.lock, AB.keep); p.ban = AB.ban.slice();
  if (o.swap && was) { p.lock = Object.assign({}, was.cards); delete p.lock[o.swap]; p.ban.push(o.swap); }
  AB.face = 'busy'; AB.pct = 5; renderAutoBuild(); await new Promise(r => setTimeout(r, 30));
  const pool = await abPool(AB.fmt, p.partial, run); if (!pool || run !== AB.run) return;
  const r = await abSteps(autoDeckSteps(AB.key, { format: AB.fmt, pool, prefs: p, seed: o.swap ? 1 : ++AB.seed, avoid: o.swap ? [] : AB.list.slice(-3).map(x => x.cards) }), run, 60, 100); if (!r || run !== AB.run) return;
  if (r.error) { AB.face = 'ask'; renderAutoBuild(); uiInfo('No deck yet', r.error); return; }
  if (o.swap) { r.name = was.name; r.prefs = was.prefs; } AB.list = AB.list.slice(-11).concat([r]); AB.at = AB.list.length - 1; AB.face = 'show'; renderAutoBuild();
  if (!o.swap) { const pg = $('ab-page'); if (pg) pg.scrollTop = 0; }
}
async function abUse() {
  const r = AB.list[AB.at]; if (!r || !r.ok) return; if (dkFree() < 0) { dkFullMsg(); return; }
  const taken = n => SLOTS.some(s => s.name === n); let n = r.name; for (let i = 2; taken(n) && i < 100; i++) n = r.name.slice(0, 24 - String(i).length - 1).trim() + ' ' + i;
  if (!dkNewSlot(n, r.cards, false, r.key)) return; AB.list = []; AB.at = -1; AB.face = 'ask'; AB.keep = {}; AB.ban = []; AB.seed = 0; renderHome();
  const c = await modal({ uiOnly: true, title: 'Deck saved', html: `<b translate="no">${esc(n)}</b> is in My Decks and is your active deck now.${r.format !== FORMAT ? ` It is a ${fmtName(r.format)} deck: choose ${fmtName(r.format)} on the Play page to use it.` : ''}`, buttons: [{ label: 'Edit Deck', cls: 'primary', value: 'edit' }, { label: 'Play', value: 'play' }, { label: 'My Decks', cls: 'cancel', value: null }] });
  switchView(c === 'edit' ? 'view-deckbuilder' : c === 'play' ? 'view-play' : 'view-decks');
}
function abSet(v) {
  const i = v.indexOf(':'), k = v.slice(0, i), x = v.slice(i + 1), p = AB.prefs;
  if (k === 'fmt') { AB.fmt = x === 'standard' ? 'standard' : 'eternal'; AB.n = 24; for (const id in p.lock) if (legalityOf(id, AB.fmt)) delete p.lock[id]; if (AB.key && legalityOf(AB.key, AB.fmt)) AB.key = ''; }
  else if (k === 'colors') p.colors = x === 'pick' ? (AB.key ? cardColors(CARDS[AB.key]).filter(c => COLORS.includes(c)) : []) : x;
  else if (k === 'color') { const L = Array.isArray(p.colors) ? p.colors : []; p.colors = L.includes(x) ? L.filter(c => c !== x) : L.concat([x]); }
  else if (k === 'style') p.style = x; else if (k === 'partial') p.partial = x === '1'; else if (['curve', 'magic', 'nexus', 'brave', 'recipe', 'size'].includes(k)) p[k] = Number(x);
  AB.list = []; AB.at = -1; AB.seed = 0; AB.keep = {}; AB.ban = []; abStore();
}
function abAct(a, v) {
  abLoad(); const p = AB.prefs;
  if (a === 'ab-open') return openAutoBuild(v === 'builder' ? keyOfDeck(PLAYER_DECK, SLOTS[ACTIVE_SLOT].key) : '', v === 'builder' ? 'view-deckbuilder' : 'view-decks');
  if (a === 'ab-back') { AB.run++; return switchView(AB.from); }
  if (a === 'ab-key') { abFresh(); AB.key = v; AB.q = ''; AB.n = 24; }
  else if (a === 'ab-luck') { const L = abIdeas(AB.fmt).filter(id => id !== AB.key); abFresh(); AB.key = L[newSeed() % L.length] || ''; }
  else if (a === 'ab-moreids') AB.n += 24;
  else if (a === 'ab-size') { AB_SIZE = ['s', 'm', 'l'].includes(v) ? v : ''; try { localStorage.setItem(AB_SIZE_KEY, AB_SIZE); } catch (e) { /* blocked: this visit only */ } }
  else if (a === 'ab-set') abSet(v);
  else if (a === 'ab-more') AB.more = !AB.more;
  else if (a === 'ab-reset') { const s = p.style; AB.prefs = AD_PREFS(); AB.prefs.style = s; abStore(); AB.list = []; AB.at = -1; }
  else if (a === 'ab-fam') p.families = p.families.includes(v) ? p.families.filter(x => x !== v) : p.families.concat([v]).slice(-4);
  else if (a === 'ab-lock') { if (p.lock[v]) delete p.lock[v]; else p.lock[v] = Math.min(3, maxCopies(v, AB.fmt)); AB.q2 = ''; }
  else if (a === 'ab-build') { AB.seed = 0; AB.list = []; AB.keep = {}; AB.ban = []; return abBuild(); }
  else if (a === 'ab-again') return abBuild();
  else if (a === 'ab-swap') { const r = AB.list[AB.at]; if (!r || !r.cards[v]) return; AB.ban.push(v); delete AB.keep[v]; return abBuild({ swap: v }); }
  else if (a === 'ab-keep') { const r = AB.list[AB.at]; if (AB.keep[v]) delete AB.keep[v]; else if (r && r.cards[v]) AB.keep[v] = r.cards[v]; }
  else if (a === 'ab-at') { AB.at = Math.max(0, Math.min(AB.list.length - 1, AB.at + Number(v))); }
  else if (a === 'ab-edit') AB.face = 'ask';
  else if (a === 'ab-use') return abUse();
  renderAutoBuild();
}
if (typeof document !== 'undefined') {
  let abT = 0, AB_COMP = false;
  document.addEventListener('input', e => { const t = /** @type {HTMLInputElement} */ (evT(e)); if (t.id !== 'ab-q' && t.id !== 'ab-q2') return; if (t.id === 'ab-q') { AB.q = t.value; AB.n = 24; } else AB.q2 = t.value; clearTimeout(abT); const go = () => { if (AB_COMP) { abT = window.setTimeout(go, 300); return; } renderAutoBuild(); }; abT = window.setTimeout(go, 180); });
  document.addEventListener('compositionstart', () => { AB_COMP = true; }); document.addEventListener('compositionend', () => { AB_COMP = false; });      // the page is not drawn again while a word is still being put together
  document.addEventListener('change', e => { const t = /** @type {HTMLSelectElement} */ (evT(e)); if (t.id === 'ab-famsel' && t.value) abAct('ab-fam', t.value); });
}
