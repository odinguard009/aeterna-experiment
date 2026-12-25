/* ---------------------------------------------------------------------
   CARD PAGE (v0.132.0, U14g2; docs/design/mockup-v14.html): what the Library's card zoom adds under the card detail: the same
   card printed elsewhere (related), the saved decks that hold it, an art picker (any printing's picture, kept per card in this
   browser) and a light tilt of the card face. Display only: nothing here touches the rules.
   --------------------------------------------------------------------- */
const ART_KEY = 'bse.art.v1';
/* v0.185 same-name fix: cards that share a name are NOT the same card. Only a reprint with identical game data
   (type, colour, cost, reduction, symbols, levels, families, text) may share a picture; any other same-name card
   is listed as "Other printings" and opens as its own card. */
const normTxt = t => String(t || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim();
const printSig = c => JSON.stringify([c.type, c.color, c.cost, c.symbols, c.reduction, c.levels, c.families, normTxt(c.text)]);
const sameName = id => Object.keys(CARDS).filter(x => x !== id && !CARDS[x].token && CARDS[x].name === CARDS[id].name).sort(DB_COLL.compare);
const sameArt = id => { const sig = printSig(CARDS[id]); return sameName(id).filter(x => printSig(CARDS[x]) === sig); };     // identical reprints: the only valid art swaps
const artOk = (id, a) => !!(a && a !== id && CARDS[id] && CARDS[a] && CARDS[a].name === CARDS[id].name && printSig(CARDS[a]) === printSig(CARDS[id]));
const artOf = id => artOk(id, ART_ALT[id]) ? ART_ALT[id] : id;   // the card whose picture shows for id
let ART_ALT = (() => {
  let o; try { o = JSON.parse(localStorage.getItem(ART_KEY)); } catch (e) { o = null; }
  if (!o || typeof o !== 'object') return {};
  let dirty = false;                                   // drop art picks that point at a different card (saved before this fix)
  for (const id of Object.keys(o)) if (!artOk(id, o[id])) { delete o[id]; dirty = true; }
  if (dirty) { try { localStorage.setItem(ART_KEY, JSON.stringify(o)); } catch (e) { /* blocked */ } }
  return o;
})();
/*ARTV_START*//*ARTV_END*/
/* Stage 3 (2026-11-08): alternative pictures of a card by its official number (full art, secret, parallel, English / Japanese edition ...): { id: [[wiki file, label]] } from the
   Fandom gallery (tools/fetch_art_variants.py). Own save key, so saved art picks of older versions stay valid; the single choice per card is either an identical reprint or one of these. */
const ARTV_KEY = 'bse.artv.v1';
let ARTV_DATA = null;
const artVariants = id => (ARTV_DATA || (ARTV_DATA = (typeof BUILTIN_ARTV === 'string' && BUILTIN_ARTV) ? loadFlavor(BUILTIN_ARTV) : {}))[id] || [];
const cpArtGone = img => { const w = img.closest('.cp-arts'), n = (img.closest('button').remove(), w.children.length); w.previousElementSibling.textContent = n > 1 ? `Art · ${n} available` : 'Art'; };      // owner report 2026-11-12: a variant that cannot load leaves, and the count follows it
let VARIANT_H = null;      // file -> MediaWiki hash dir (2 hex), from the third field the build adds to each variant
/** Another version of a card: through the picture route when the page has a server (our own copy first, the wiki as the fallback there), else straight from the wiki's file server. */
const variantUrl = (f, id) => { const o = id && typeof onlineOrigin === 'function' ? onlineOrigin() : null, n = o ? artVariants(id).findIndex(v => v[0] === f) + 1 : 0; return n ? `${o}/assets/card-images/${encodeURIComponent(id)}_v${n}?a=${ART_REV}` : variantWiki(f); };
const variantWiki = f => { if (!VARIANT_H) { VARIANT_H = {}; artVariants(''); for (const L of Object.values(ARTV_DATA || {})) for (const v of L) if (v[2]) VARIANT_H[v[0]] = v[2]; }
  const h = VARIANT_H[f], n = String(f).replace(/ /g, '_');      // owner report 2026-11-12: Special:FilePath answered 403, so the pictures never showed; the static CDN path does load; ' ( ) are escaped too, since an apostrophe ended the CSS url('...') (PF3 2026-11-13)
  return h ? `https://static.wikia.nocookie.net/battle-spirits/images/${h[0]}/${h}/${encodeURIComponent(n.charAt(0).toUpperCase() + n.slice(1)).replace(/['()]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())}/revision/latest` : 'https://battle-spirits.fandom.com/wiki/Special:FilePath/' + encodeURIComponent(f); };
const ARTV = (() => { let o; try { o = JSON.parse(localStorage.getItem(ARTV_KEY)); } catch (e) { o = null; } return o && typeof o === 'object' ? o : {}; })();
const artVOf = id => { const f = ARTV[id]; return typeof f === 'string' && artVariants(id).some(v => v[0] === f) ? f : ''; };      // checked against the data only when a pick exists
/* v0.229.0: the picture an alternative-art id shows. An explicit pick wins; '-' in ARTV means "keep the original" (so the Alt art setting skips this card); a same-art reprint pick (ART_ALT) wins over the automatic choice; otherwise the Settings > Alternative art option puts the first wiki-gallery variant on every card that has one. */
const artVEff = id => { if (ARTV[id] === '-') return ''; const f = artVOf(id); if (f) return f; if (SETTINGS.altArt && !ART_ALT[id]) { const v = artVariants(id)[0]; return v ? v[0] : ''; } return ''; };
const artAltCount = id => artVariants(id).length;
function setArtOrig(id) { delete ART_ALT[id]; if (artVariants(id).length) ARTV[id] = '-'; else delete ARTV[id]; saveArtV(); try { localStorage.setItem(ART_KEY, JSON.stringify(ART_ALT)); } catch (e) { /* blocked */ } }
const saveArtV = () => { try { localStorage.setItem(ARTV_KEY, JSON.stringify(ARTV)); } catch (e) { /* blocked: this visit only */ } };
function setArtV(id, f) { if (f && artVariants(id).some(v => v[0] === f)) { ARTV[id] = f; delete ART_ALT[id]; } else delete ARTV[id]; saveArtV(); try { localStorage.setItem(ART_KEY, JSON.stringify(ART_ALT)); } catch (e) { /* blocked */ } }
/** merge a pasted { aeternaArt: 1, same: {id: reprint id}, variant: {id: file} } into this browser's picks; returns how many were kept (unknown ids / files are skipped) */
function artImport(txt) {
  let o; try { o = JSON.parse(txt); } catch (e) { return -1; }
  if (!o || o.aeternaArt !== 1) return -1;
  let n = 0;
  for (const id of Object.keys(o.same || {})) if (artOk(id, o.same[id]) && !(o.variant || {})[id]) { setArt(id, o.same[id]); delete ARTV[id]; n++; }
  for (const id of Object.keys(o.variant || {})) if (CARDS[id] && (o.variant[id] === '-' || artVariants(id).some(v => v[0] === o.variant[id]))) { if (o.variant[id] === '-') { ARTV[id] = '-'; n++; continue; } setArtV(id, o.variant[id]); n++; }
  saveArtV(); return n;
}
const usedInDecks = id => SLOTS.map((s, i) => [s.name, (s.cards || {})[id] || 0, i]).filter(x => x[1] > 0);
function setArt(id, from) {                          // from '' = back to the card's own picture
  if (typeof ARTV !== 'undefined' && ARTV[id]) { delete ARTV[id]; saveArtV(); }
  if (!artOk(id, from)) { setArtOrig(id); return; }
  if (artOk(id, from)) ART_ALT[id] = from; else delete ART_ALT[id];
  try { localStorage.setItem(ART_KEY, JSON.stringify(ART_ALT)); } catch (e) { /* blocked: this visit only */ }
}
function cardPageHTML(id) {
  const rel = sameName(id), arts = sameArt(id), used = usedInDecks(id), cur = artOf(id) === id ? '' : ART_ALT[id];
  const chip = (x, on) => `<button class="cp-chip${on ? ' on' : ''}" data-a="${on === undefined ? 'zoom' : 'art'}" data-v="${esc(x)}" translate="no">${esc(x)}</button>`;
  return `<div class="cpage" data-a="zoominfo">
    <h4>Other printings</h4>${rel.length ? `<div class="cp-row">${rel.map(x => chip(x)).join('')}</div>` : '<p class="empty-note">No other printing of this card.</p>'}
    <h4>Used in decks</h4>${used.length ? `<div class="cp-row">${used.map(([n, k]) => `<span class="cp-chip">${esc(n)} ×${k}</span>`).join('')}</div>` : '<p class="empty-note">Not in any saved deck.</p>'}
    ${arts.length ? `<h4>Alternative art</h4><div class="cp-row">${chip(id, !cur)}${arts.map(x => chip(x, cur === x)).join('')}</div>` : ''}</div>`;
}
function cardTilt(el) {                              // pointer tilt of the card face; off when animations are reduced or off
  if (animMode() !== 'full') return;
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.transform = `perspective(700px) rotateY(${((e.clientX - r.left) / r.width - .5) * 14}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * 14}deg)`; });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
}

/* Related cards (owner review 2026-11-08): cards that share a family AND a keyword with this card, most shared first; when no card
   shares both, the ones sharing a family (or, for a card without a family, a keyword); one card per name, up to 12 */
function relatedCards(c, ok) {
  const fams = c.families || [], kws = (c.keywords || []).map(k => String(k).toLowerCase());
  if (!fams.length && !kws.length) return [];
  const seen = new Set(), both = [], one = [];
  for (const x of Object.keys(CARDS)) {
    if (!ok(x)) continue;
    const o = CARDS[x], f = (o.families || []).filter(v => fams.includes(v)).length, k = (o.keywords || []).filter(v => kws.includes(String(v).toLowerCase())).length;
    const score = [f, k, o.symbol === c.symbol ? 1 : 0, -Math.abs((o.cost || 0) - (c.cost || 0))];
    if (f && k) both.push([x, score]); else if (fams.length ? f : k) one.push([x, score]);
  }
  const rank = (a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0] || b[1][2] - a[1][2] || b[1][3] - a[1][3] || DB_COLL.compare(a[0], b[0]);
  const out = [];
  for (const [x] of (both.length ? both : one).sort(rank)) { const n = CARDS[x].name; if (seen.has(n)) continue; seen.add(n); out.push(x); if (out.length >= 12) break; }
  return out;
}
// v0.137.0 (mockup parity): the Library card opens as a page (card with tilt, name, tags, effect text, art picker, level table, Add to deck, Copy Link, related)
let CP_ID = '', CP_SIDE = '', CP_VIEW = '';          // CP_SIDE = the Rebirth card whose Side B shows; CP_VIEW = the art previewed on the page ('r:<id>' / 'v:<file>', '' = the card's own)
/* owner 2026-11-12: the Library always shows a card's normal picture and only previews its other arts; the art used in the deck and in battle is
   picked in the deck builder (Card Detail of a card in the deck). One row of choices for both: 'r:<id>' = an identical reprint, 'v:<file>' = a wiki gallery variant. */
const artPicked = id => { const f = artVEff(id); return f ? 'v:' + f : 'r:' + artOf(id); };
function artChoicesHTML(id, act, cur) {
  const arts = [id].concat(sameArt(id)), vars = artVariants(id);
  if (arts.length + vars.length < 2) return '';
  const b = (v, face, lab, aria) => `<button class="cp-art${cur === v ? ' on' : ''}" data-a="${act}" data-v="${esc(v)}" aria-pressed="${cur === v}" aria-label="${aria}"><span class="cp-art-f">${face}</span>${lab}</button>`;
  return arts.map(x => b('r:' + x, cardFaceHTML(CARDS[x], false, true), `<span translate="no">${esc(x)}</span>`, `Art of ${esc(x)}`)).join('')
    + vars.map(([f, l]) => b('v:' + f, `<img class="cface" loading="lazy" alt="" src="${esc(variantUrl(f, id))}" onerror="cpArtGone(this)">`, `<span>${esc(l || 'Alternative art')}</span>`, `Alternative art ${esc(l || f)}`)).join('');
}
/** apply a choice of artChoicesHTML as the card's deck / battle art */
function artPick(id, v) { if (v.startsWith('v:')) setArtV(id, v.slice(2)); else if (v.slice(2) === id) setArtOrig(id); else setArt(id, v.slice(2)); }
const cpIds = id => { const l = typeof LIBV !== 'undefined' && LIBV.list.includes(id) ? LIBV.list : Object.keys(CARDS).filter(x => !CARDS[x].token && !x.startsWith('TRAIN-')).sort(DB_COLL.compare); return l; };
function openCardPage(id) { if (!CARDS[id]) return; if (CP_ID !== id) CP_SIDE = '', CP_VIEW = ''; CP_ID = id; if (!$('view-card').classList.contains('active')) switchView('view-card'); else renderCardPage(); }
function renderCardPage() {
  const el = $('cp-page'), front = CARDS[CP_ID]; if (!el || !front) return;
  const sideCard = rebirthSideOf(CP_ID), showB = !!sideCard && CP_SIDE === CP_ID, c = showB ? sideCard : front;      // Rebirth: the Side B button swaps the face, name, text and levels
  const ids = cpIds(CP_ID), at = Math.max(0, ids.indexOf(CP_ID)), art = showB ? sideCard : CARDS[CP_ID];
  const lv = c.type !== 'Magic' && c.levels && c.levels.some(L => L.bp != null) ? c.levels : null;
  const std = !legalityOf(CP_ID, 'standard'), ete = !legalityOf(CP_ID, 'eternal');
  const tags = `<span class="tag${std ? '' : ' cpu'}">${std ? 'Standard Legal' : 'Not Standard Legal'}</span><span class="tag${ete ? ' dim' : ' cpu'}">${ete ? 'Eternal Legal' : 'Not Eternal Legal'}</span><span class="tag dim">Cost ${c.cost}</span>${c.implemented ? '<span class="tag dim">Effects Complete</span>' : '<span class="tag yes">! Partly Implemented</span>'}`;
  const sl = SLOTS[ACTIVE_SLOT], used = usedInDecks(CP_ID), can = dbCanAdd(CP_ID);
  const rel = showB ? [] : sameName(CP_ID), arts = showB ? [] : [CP_ID].concat(sameArt(CP_ID)), fl = showB ? '' : lore()[CP_ID];
  const vars = showB ? [] : artVariants(CP_ID);
  const li = showB ? { illustrator: '', family: '' } : loreInfo(CP_ID);
  const flv = `<div class="cp-lore">${fl ? `<blockquote class="flv">“${esc(fl).replace(/\n/g, '<br>')}”<cite>Flavor Text · ${esc(c.name)}</cite></blockquote>` : '<span class="sub">No flavor text on this card.</span>'}<span class="mut cp-lore-meta" style="font-size:.8em">${li.illustrator ? 'Illustrator · ' + esc(li.illustrator) : ''}${li.illustrator && li.family ? ' · ' : ''}${li.family ? 'Family · ' + esc(li.family) : ''}</span></div>`;
  const artN = arts.length + vars.length, artRow = showB ? '' : artChoicesHTML(CP_ID, 'cpview', CP_VIEW || 'r:' + CP_ID);
  const artBlock = `<div class="card flat" style="padding:10px 14px"><span class="cp-h">${artN > 1 ? `Art · ${artN} available` : 'Art'}</span><div class="cp-arts">${artRow}</div><span class="mut" style="font-size:.72em">${artN > 1 ? 'Tap an art to view it. The Library keeps the normal picture; pick the art used in your deck and in battle in the Deck Builder (tap the card in your deck).' : 'No alternative art for this card.'}</span></div>`;
  const fams = c.families || [], same = x => !CARDS[x].token && !x.startsWith('TRAIN-') && x !== CP_ID && CARDS[x].name !== c.name;
  const othBlock = rel.filter(x => !arts.includes(x)).length ? `<div class="card flat" style="padding:10px 14px"><span class="cp-h">Other printings · different cards with the same name</span><div class="cp-row">${rel.filter(x => !arts.includes(x)).map(x => `<button class="cp-chip" data-a="cp-open" data-v="${esc(x)}" translate="no">${esc(x)}</button>`).join('')}</div></div>` : '';
  const relCards = relatedCards(c, same);
  const relBlock = relCards.length ? `<div class="sec">Related cards</div><div class="row scroll" style="gap:10px;padding:6px 2px 12px">${relCards.map(x => `<button class="cp-rel" data-a="cp-open" data-v="${esc(x)}" aria-label="${esc(CARDS[x].name)}">${cardFaceHTML(CARDS[x], false)}</button>`).join('')}</div>` : '';
  const usedBlock = `<div class="sec">Used in your decks</div>${used.length ? `<div class="cp-row">${used.map(([n, k]) => `<span class="cp-chip">${esc(n)} ×${k}</span>`).join('')}</div>` : '<span class="sub">Not in any deck yet.</span>'}`;
  const rows = lv ? lv.map((L, i) => `<tr><td><b>LV${i + 1}</b></td><td>${c.countLv ? 'Count ' : ''}${L.cores} ${L.cores === 1 ? 'Core' : 'Cores'}</td><td>${L.bp == null ? '-' : L.bp}</td></tr>`).join('') : '';
  el.innerHTML = `<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn sm" data-a="go-lib">‹ Library</button><span class="grow"></span><button class="ibtn sq" data-a="cp-nav" data-v="-1" aria-label="Previous card">‹</button><span class="mut" style="font-size:.8em">${at + 1} / ${ids.length}</span><button class="ibtn sq" data-a="cp-nav" data-v="1" aria-label="Next card">›</button></div>
  <div class="ciw" style="display:grid;grid-template-columns:330px 1fr;gap:30px;align-items:start"><div class="tilt" id="cp-tilt"><div class="cibig" style="width:300px;margin:0 auto">${!showB && CP_VIEW.startsWith('v:') ? `<img class="cface" alt="${esc(c.name)}" src="${esc(variantUrl(CP_VIEW.slice(2), c.id))}" onerror="this.style.visibility='hidden'">` : cardFaceHTML(!showB && CP_VIEW ? CARDS[CP_VIEW.slice(2)] || art : art, true, true)}</div><span class="mut hidem" style="display:block;text-align:center;font-size:.74em;margin-top:10px">Move the pointer over the card - it tilts and shines.</span></div>
  <div class="col" style="gap:12px;min-width:0"><div><span class="eyebrow">${esc(c.token ? 'Token Spirit' : c.type)} · ${esc(cap(c.symbol))}${sideCard ? ' · Rebirth ' + (showB ? 'Side B' : 'Side A') : ''}</span><h2 class="hd cp-name" style="font-size:1.9em">${nameHTML(c.name, true)}</h2><span class="mut">${esc(c.id)}${(c.families || []).length ? ' · ' + esc(c.families.join(', ')) : ''}</span></div>
   <div class="row" style="gap:6px;flex-wrap:wrap">${tags}${sideCard ? `<button class="btn sm pri" data-a="cp-flip">↻ ${showB ? 'Side A' : 'Side B'}</button>` : ''}</div>
   ${familyRowHTML(c)}
   <div class="card flat" style="padding:14px 16px;line-height:1.6">${effectTextHTML(c, false)}${c.implemented ? '' : residualHTML(c)}</div>${flv}${artBlock}${othBlock}
   ${lv ? `<div class="card flat" style="padding:8px 12px"><table class="tb"><tr><th>Level</th><th>Cores To Reach</th><th>BP</th></tr>${rows}</table></div>` : ''}
   <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" data-a="cp-add"${can ? '' : ' disabled'}>+ Add To “${esc(sl.name)}”</button><button class="btn" data-a="cp-link">Copy Link</button></div><span class="sub" id="cp-msg" role="status" style="font-size:.84em"></span>${usedBlock}${relBlock}</div></div>`;
  cardTilt(elq(el, '#cp-tilt .cibig'));
}
