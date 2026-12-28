/* ---------------------------------------------------------------------
   RENDERING
   --------------------------------------------------------------------- */
/* 2026-11-08 owner review: the PC hand shows the top half of bigger cards and never scrolls; the cards overlap just enough to fit */
function fitHand() {
  const h = /** @type {HTMLElement | null} */ (document.querySelector('#view-playmat [data-scroll="hand"]')); if (!h) return;
  const cs = [...h.querySelectorAll(':scope > .tcg-card')];
  if (!isPC() || cs.length < 2) { h.style.removeProperty('--hov'); return; }
  const w = cs[0].getBoundingClientRect().width, room = h.clientWidth - 16, need = cs.length * w + (cs.length - 1) * 6;
  h.style.setProperty('--hov', need <= room ? '6px' : Math.floor((room - cs.length * w) / (cs.length - 1)) + 'px');
}
/* PC: the hand-count tag sits beside the Nexus (mockup); with two or more Nexuses the fixed place covered the second card (audit 2026-11-11), so it moves to the right of the last one */
function fitNxTags() {
  if (!isPC()) return;
  for (const w of document.querySelectorAll('#view-playmat .nexus-row')) {
    const tag = /** @type {HTMLElement | null} */ (w.querySelector('.nx-tag')), cs = w.querySelectorAll('.field-row > :not(.empty-note)'); if (!tag) continue;
    if (cs.length < 2) { tag.style.removeProperty('left'); continue; }
    const wr = w.getBoundingClientRect(), r = cs[cs.length - 1].getBoundingClientRect();
    if (tag.classList.contains('cpu')) { tag.style.left = Math.max(8, cs[0].getBoundingClientRect().left - wr.left - 24 - tag.offsetWidth) + 'px'; continue; }      // owner 2026-12-27: the CPU's tag mirrors yours (left of its first Nexus slot)
    tag.style.left = Math.max(0, Math.min(r.right - wr.left + 24, wr.width - tag.offsetWidth - 8)) + 'px';
  }
}
/* ---------- layout: PC (two field rows) or Phone (one swipeable row) ---------- */
/* layout is always automatic: PC needs width >= 768px and height >= 620px; wide-but-short screens (landscape phones) use the phone layout */
// Card names wrap at word and CamelCase boundaries ("Crimson / Dragon / Star"), never in the middle of a word.
function nameHTML(n, hy) { return esc(n).replace(/([a-z])(?=[A-Z])/g, hy ? '$1\u00ad' : '$1<wbr>'); }   // owner 2026-11-15 (PF8 k): headings (hy) get a soft hyphen, a "-" shows only where the line breaks; tiny card faces keep <wbr> (the hyphen's width split short words there)
const isPC = () => window.innerWidth >= 768 && window.innerHeight >= 480;
function applyLayout() {
  const pc = isPC(), c = document.documentElement.classList;
  const changed = c.contains('layout-pc') !== pc;
  c.toggle('layout-pc', pc); c.toggle('layout-mobile', !pc);
  return changed;
}
let _rz = 0;
window.addEventListener('resize', () => { clearTimeout(_rz); _rz = setTimeout(() => { applyLayout(); if (G && $('view-playmat').classList.contains('active')) render(); else fitHand(); }, 120); });   // 2026-11-08: every resize redraws the board for the new size (not only a PC <-> phone switch)
applyLayout();

const colorVar = s => `var(--color-${s})`;
/* symbol indicator (bottom-right of every card with symbols, Magic excluded): count + colour; mixed colours as a pie, Ultimate symbol in gold */
const cardColors = c => (c.colors && c.colors.length ? c.colors : [c.symbol]);
const isMulti = c => cardColors(c).length > 1;
const colorSty = c => `--card-color:${colorVar(cardColors(c)[0])}` + (isMulti(c) ? `;--card-color2:${colorVar(cardColors(c)[1])}` : '');
/* pie slices: one per symbol; a symbol with several colours (multicolour card) splits into its colours; Ultimate = gold, God = silver ring */
const symSlices = c => symbolAttrs(c).flatMap(a => { const cols = a.filter(x => COLORS.includes(x)); return cols.length ? cols : a.includes('ultimate') ? ['ultimate'] : ['god']; });
const symCount = c => symbolAttrs(c).length;
/* Ultimate cards: base colour + gold (frame, cost circle, symbol ring). Rebirth cards: a flip mark on the type badge,
   the rebirth side also gets a double frame. Display only until the Ultimate/Rebirth rules exist (issue #4). */
const isUltimate = c => c.type === 'Ultimate';
function cardCls(c) { return (isUltimate(c) ? ' ult' : '') + (isMulti(c) ? ' multi' : '') + (c.rebirthSide ? ' reb-side' : c.rebirthTo ? ' reb' : '') + ' sym-' + c.symbol; }
function rebMark(c) { return c.rebirthSide ? '<span class="reb-mark" title="Rebirth side">↻</span>' : c.rebirthTo ? '<span class="reb-mark" title="Rebirth card: can flip to its rebirth side">↻</span>' : ''; }
function symBadgeHTML(id, live) {      // live: the count a Field card has right now (owner report 2026-11-12: a braved / extra-symbol Spirit showed its printed count)
  const c = CARDS[id]; if (!c || c.type === 'Magic') return '';          // Spirits, Ultimates, Nexuses (Grandwalker too) and Braves carry symbols; Magic never
  const n = live != null ? live : symCount(c); if (!n) return '';
  const cols = symSlices(c).length ? symSlices(c) : [c.symbol], k = cols.length, kinds = [...new Set(cols)], god = symbolAttrs(c).some(a => a.includes('god'));
  const bg = kinds.length === 1 ? colorVar(kinds[0]) : `conic-gradient(${cols.map((s, i) => `${colorVar(s)} ${Math.round(i * 360 / k)}deg ${Math.round((i + 1) * 360 / k)}deg`).join(', ')})`;
  return `<div class="sym-badge${god ? ' god' : ''}" style="background:${bg}" title="${n} symbol${n > 1 ? 's' : ''}: ${kinds.join(', ')}${god ? ' (God)' : ''}">${n}</div>`;
}
/* v0.216.0 (owner): optional display-only hand order (Settings > Hand order); cards are addressed by uid, so the game order is untouched */
const HAND_TYPE_RANK = { Spirit: 0, Brave: 1, Ultimate: 2, Nexus: 3, Magic: 4 };
function sortedHand(hand, m = SETTINGS.handSort) {
  if (!m || m === 'off') return hand;
  const cost = h => CARDS[h.id].cost, ty = h => { const t = CARDS[h.id].type; return t in HAND_TYPE_RANK ? HAND_TYPE_RANK[t] : 9; };
  const cmp = m === 'cost' ? (a, b) => cost(a) - cost(b) : m === 'type' ? (a, b) => ty(a) - ty(b) : (a, b) => cost(a) - cost(b) || ty(a) - ty(b);
  return hand.slice().sort(cmp);                       // stable, so equal cards keep their drawn order
}
function handCardHTML(inst, i, n) {
  const card = CARDS[inst.id], p = G.p.player;
  const can = humanCan() && isMainStep();
  const ok = can && (card.type === 'Magic' ? magicUsable(p, inst, 'main') : (canPlayCard(p, inst) || (card.burst && !p.burstSetThisTurn) || mirageUsable(p, inst)));
  const bp = card.levels[0] && card.levels[0].bp != null ? card.levels[0].bp : card.brave ? '+' + card.brave.bp : '-';
  return `<div class="tcg-card ${ok ? '' : 'dim'}${ok && card.type === 'Magic' ? actCls() : ''}${cardCls(card)}${imgCls(inst.id)}" style="${colorSty(card)}${imgSty(inst.id)}" data-a="hand" data-v="${inst.uid}">
    <div class="cost">${card.cost}</div><div class="type-badge">${card.contract ? 'CON' : card.token ? 'TOK' : card.type.substring(0, 3).toUpperCase()}${rebMark(card)}</div>
    <div class="name">${nameHTML(card.name)}</div><div class="bp">${bp}</div>${magBtnHTML(inst.id, inst.uid)}${symBadgeHTML(inst.id)}</div>`;
}
/* v0.63.0 (U1): cores are drawn as gems (pentagon crystals), the Soul Core as a silver frame with a coloured gem; the count stays as text for screen readers */
function gemsHTML(n, soul, max) {
  max = max || 8; const k = Math.max(0, Math.min(n, max));
  return '<i class="g-core" aria-hidden="true"></i>'.repeat(k) + (soul ? '<i class="g-soul" aria-hidden="true"></i>' : '') + (n > max ? `<em class="g-more">+${n - max}</em>` : '');
}
/* 2026-11-09 B2: `cores` never includes the Soul Core (totalCores = cores + soul), so the tag shows `cores` plain gems plus the Soul gem and is hidden only when the card holds neither */
function coreTagHTML(cores, soul) {
  const total = cores + (soul ? 1 : 0);
  return `<div class="core-tag${soul ? ' soul-active' : ''}${total ? '' : ' none'}" title="${total} core${total === 1 ? '' : 's'}${soul ? ' (Soul Core included)' : ''}"><span class="gems">${gemsHTML(cores, soul, 6)}</span><span class="sr-only">C:${total}${soul ? ' S' : ''}</span></div>`;
}
/** face-down cards under a Field card (Load, Fast Draw, Bunshin): only their number is known to both players */
const fdBadge = (n, up) => n ? `<div class="stack-badge fd${up ? ' two' : ''}" title="${n} face-down card${n > 1 ? 's' : ''} under this card">▾${n}</div>` : '';
function fieldCardHTML(key, kind, f, join) {
  const card = CARDS[f.id];
  const stack = (f.under.length ? `<div class="stack-badge">STK:${f.under.length}</div>` : '') + fdBadge((f.fd || []).length, f.under.length);
  const bp = isSpiritForm(card) ? bpOf(f) : kind === 'magic' ? 'Field' : 'Lv' + lvNo(f);
  const sel = PEEK && PEEK.cfg.selected ? PEEK.cfg.selected(f.uid) : 0;
  const pk = PICK ? (PICK.uids.has(f.uid) ? ' pickable' : PICK.mark === f.uid ? ' pick-att' : '') : (PEEK && PEEK.cfg.tappable && PEEK.cfg.tappable(f.uid) ? ' pickable' : '');
  const selB = sel ? `<span class="sel-badge">−${sel}</span>` : '';
  const own = G && G.p[key], glow = canActGlow(key, f) ? actCls() : '';     // 2026-11-08 (b): status markers, Brave stack, "can act" glow (13v-marks.js)
  const mk = own ? marksHTML(own, f) : '', strip = f.brave && SETTINGS.braveLook === 'strip', md = own ? modesOf(own, f) : [];
  return `<div class="fslot ${f.exhausted && !f.heavy ? 'ex' : ''}${f.brave ? strip ? ' has-strip' : ' has-brave' : ''}${mk ? ' has-marks' : ''}"${strip ? ` style="--bn:${bravesOf(f).length}"` : ''}>${strip ? braveStripHTML(f) : f.brave ? `<div class="bv-grp ${braveMid(f) ? 'mid s' + (f.braveSide || 'L') + (join ? ' join' : '') : 'n' + Math.min(2, bravesOf(f).length) + (f.exhausted ? f.heavy ? ' turn heavy' : ' turn' : '')}">` : ''}<div class="tcg-card${md.length ? ' md md-' + md[0].k : ''}${glow} ${f.exhausted ? 'exhausted' : ''}${f.heavy ? ' heavy' : ''} ${f.soul ? 'has-soul-core' : ''}${pk}${cardCls(card)}${imgCls(f.id)}" style="${colorSty(card)}${imgSty(f.id)}" data-a="field" data-v="${key}:${kind}:${f.uid}">
    ${selB}<div class="cost${f.brave ? ' plus' : ''}">${f.brave ? ccost(card, f) : card.cost}</div><div class="type-badge">${f.under.length ? 'ADV' : card.contract ? 'CON' : card.token ? 'TOK' : card.type.substring(0, 3).toUpperCase()}${rebMark(card)}</div>
    <div class="name">${nameHTML(card.name)}</div>${kind === 'magic' ? '' : coreTagHTML(f.cores, f.soul)}${stack}<div class="bp">${bp}</div>${isSpiritForm(card) ? `<span class="lv-dia" aria-hidden="true" title="Level ${lvNo(f)}"><b>${lvNo(f)}</b></span>` : ''}${magBtnHTML(f.id, f.uid)}${symBadgeHTML(f.id, own ? (isSpiritForm(card) ? attackSymbols(f) : symCount(card) + extraSymbolsOf(own, f).length) : null)}</div>${f.brave && !strip ? braveCardsHTML(f, key, kind, pk, join) + '</div>' : ''}${modeHTML(md)}${mk}</div>`;
}
function rowHTML(title, scroll, key, items, emptyText, cls, pad, tag, cells) {       // items: [{kind, f}] or null = a kept empty slot (fieldSlots); tag (v0.155.0): the hand-count tag beside a Nexus
  const any = items.some(o => o);
  return `<div class="field-row-wrapper ${cls || ''}"><div class="row-header-badge"><span>${title}</span></div>${tag || ''}
    <div class="field-row fixed-slots" data-scroll="${scroll}">${cells && !items.length ? '<div class="slot-ph" aria-hidden="true">Empty</div>' : items.length && (any || cells) ? items.map((o, i) => o ? fieldCardHTML(key, o.kind, o.f, hostJoin(items.map(x => x && x.f), i)) : '<div class="fslot fgap" aria-hidden="true"></div>').join('') + (pad || '') : (pad || `<span class="empty-note">${emptyText}</span>`)}</div></div>`;   // v0.157.0: PC rows show their locked cells (5 Spirits, 1 Nexus) as dashed "Empty" slots, like the mockup
}
/* Burst / Mirage Area (top-left corner of each field): sleeve = Burst set face down, card face = Mirage set face up */
function burstAreaHTML(p) {
  const b = p.burst, m = p.mirage; let title = 'BURST·MIR', card = '<div class="ba-card"></div>', lab = '<div class="ba-lab empty">EMPTY</div>';
  if (m) { const c = CARDS[m.id]; title = b ? 'MIRAGE+BURST' : 'MIRAGE'; card = `<div class="ba-card set-mirage" style="--card-col:${colorVar(c.symbol)}" title="Mirage: ${esc(c.name)}">${cardFaceHTML(c, false)}<span class="btag">SET</span></div>`; lab = `<div class="ba-lab set">${b ? 'SET +B' : 'SET'}</div>`; }
  else if (b) { title = 'BURST'; card = '<div class="ba-card set-burst"><span class="sleeve fill" aria-hidden="true"></span><span class="btag">BURST SET</span></div>'; lab = '<div class="ba-lab set">SET</div>'; }
  return `<div class="burst-area" data-a="zone" data-v="${p.key}:burst" title="Burst / Mirage Area"><div class="ba-title">${title.replace(/[·+]/g, '$&<wbr>')}</div>${card}${lab}</div>`;   // <wbr>: the narrow phone title wraps after the dot
}
/* Soul State Area (top-right corner of your field, mirrored at the bottom-left of the CPU field): no card limit, the badge shows how many cards are in it */
function soulAreaHTML(p) {
  const n = p.soulState.length, last = n ? p.soulState[n - 1] : null, lc = last && CARDS[last.id];
  /* v0.63.0 (U1): the last card that entered is the cover (its image, or its name), the count sits in the corner */
  const card = n ? `<div class="ba-card has-soul${imgCls(last.id)}" style="${imgSty(last.id).replace(/^;/, '')}">${lc && (n > 1 || !imgCls(last.id)) ? `<span class="ss-list">${p.soulState.slice(-5).reverse().map(x => `<i>${esc(CARDS[x.id].name)}</i>`).join('')}</span>` : ''}<span class="ss-count">${n}</span><span class="ss-sub">CARD${n === 1 ? '' : 'S'}</span></div>` : '<div class="ba-card"></div>';
  const lab = n ? `<div class="ba-lab set">${n} IN</div>` : '<div class="ba-lab empty">EMPTY</div>';
  return `<div class="soul-area${zoneGlow(p.key, 'soul') ? actCls() : ''}" data-a="zone" data-v="${p.key}:soulstate" title="Soul State: ${esc(p.soulState.map(x => CARDS[x.id].name).join(', ') || 'empty')} (no card limit)"><div class="ba-title">SOUL STATE</div>${card}${lab}</div>`;
}
const PILL_FULL = {LIFE:'Life',RES:'Reserve',HD:'Hand',DECK:'Deck',TR:'Trash',CNT:'Count',VD:'Void',BAN:'Banished'};   // v0.152.0: the phone stat cells read as full words (CSS shows data-f; the text itself keeps the short label)
/* Fixed field slots (owner 2026-11-12: "cards change position although no effect moves them"): a card keeps its slot while it stays
   on the Field; a card that leaves leaves an empty slot that the next new card fills; an Advent takes the slot of the card it went onto.
   PC rows always hold at least `min` slots, so the centred row never shifts; trailing empty slots beyond `min` are dropped (phone: kept).
   Kept per match (G) and row; the engine arrays are not touched. Revert: git revert <commit "battle field: fixed card slots">. */
let SLOT_G = null, SLOT_MAP = {};
function fieldSlots(key, list, min) {
  if (SLOT_G !== G) { SLOT_G = G; SLOT_MAP = {}; }
  /* PF9 item 3 (owner 2026-11-15): optional display-only field order (Settings > Cards > Field order), the hand sort's choices; a Brave is drawn inside its host's slot, so it stays with it. Revert: delete this line and the set-fieldsort row */
  if (SETTINGS.fieldSort && SETTINGS.fieldSort !== 'off') { delete SLOT_MAP[key]; const a = sortedHand(list, SETTINGS.fieldSort), pad = Math.max(0, min - a.length), l = isPC() ? pad >> 1 : 0; return pairHosts(Array(l).fill(null).concat(a, Array(pad - l).fill(null))); }   // PC: centred like the as-played row
  const s = SLOT_MAP[key] || (SLOT_MAP[key] = []), live = new Set(list.map(f => f.uid));
  for (const f of list) if (!s.includes(f.uid)) { const j = (f.under || []).map(u => s.indexOf(u.uid)).find(i => i >= 0); if (j != null) s[j] = f.uid; }   // Advent first, before the card under it is freed
  for (let i = 0; i < s.length; i++) if (s[i] != null && !live.has(s[i])) s[i] = null;
  if (!isPC()) for (let i = s.length - 1; i >= 0; i--) if (s[i] == null || !live.has(s[i])) s.splice(i, 1);      // owner 2026-11-13 (PF7.2): the phone row closes the hole a card leaves; newcomers go to the end, so nobody else moves
  if (isPC()) while (s.length < min) s.push(null);
  const mid = (s.length - 1) / 2, free = () => s.reduce((b, v, i) => v == null && (b < 0 || Math.abs(i - mid) < Math.abs(b - mid)) ? i : b, -1);   // owner 2026-11-15 (PF8 g): the PC newcomer takes the free slot nearest the centre
  for (const f of list) if (!s.includes(f.uid)) { const j = free(); if (j >= 0) s[j] = f.uid; else s.push(f.uid); }
  if (isPC()) while (s.length > min && s[s.length - 1] == null) s.pop();
  const by = new Map(list.map(f => [f.uid, f]));
  return pairHosts(Array.from({ length: Math.max(min, s.length) }, (_, i) => (s[i] != null && by.get(s[i])) || null));
}
function fieldAreaHTML(p, isPlayer) {
  const k = p.key, pill = (label, val, z, pre) => `<div class="stat-pill${z === 'life' || z === 'reserve' ? ' hl' : ''}" data-a="zone" data-v="${k}:${z}"><span class="pl" data-f="${PILL_FULL[label] || label}">${label}:</span> ${pre || ''}<b>${val}</b></div>`;
  const pc = isPC(), slot = kind => f => f && { kind, f };
  // PF3.3 (2026-11-13): the phone row is one slot map for Spirits and Nexus in arrival order, so a new card never pushes another one (was: Spirits, then Nexus)
  const nxSet = new Set(p.nexus), sp = pc ? fieldSlots(k + ':sp', p.spirits, 6).map(slot('spirit')) : [], fm = new Set(p.fieldMag || []), nx = pc ? fieldSlots(k + ':nx', p.nexus.concat(p.fieldMag || []), 4).map(f => f && { kind: fm.has(f) ? 'magic' : 'nexus', f }) : [];      // a Magic put onto the Field lies in the Nexus row, as at the table (v0.284.0)
  let rows;
  if (pc) {                                      // PC: two rows, Spirits and Nexus
    const handTag = isPlayer ? `<span class="nx-tag you" data-a="zone" data-v="${k}:hand">${sideWord(k, 'Your', 'CPU')} Hand ${p.hand.length}</span>` : `<div class="opp-hand-pill nx-tag cpu" data-a="zone" data-v="${k}:hand" title="Cards in the CPU's Hand">${sideWord(k, 'Your', 'CPU')} Hand <b>${p.hand.length}</b></div>`;   // v0.155.0: the mockup's "CPU Hand 4" / "Your Hand n" tag sits beside the Nexus
    const nexusRow = rowHTML('NEXUS', k + '-nexus', k, nx, 'No Nexus', 'nexus-row', '', handTag, 1);      // v0.63.0: the side colour of the label says whose row it is
    const spiritRow = rowHTML('SPIRITS', k + '-spirits', k, sp, 'No Spirits', '', '', '', 5);
    rows = isPlayer ? spiritRow + nexusRow : nexusRow + spiritRow;
  } else {                                       // phone: one swipeable row, Spirits and Nexus in the slot each card first took
    const all = fieldSlots(k + ':all', p.spirits.concat(p.nexus, p.fieldMag || []), 0).map(f => f && { kind: fm.has(f) ? 'magic' : nxSet.has(f) ? 'nexus' : 'spirit', f }), ph = all.some(o => o) ? '' : '<span class="ph-slot" aria-hidden="true">Empty</span>';   // v0.149.0: cards start in the middle (auto margins), one dashed slot only when the field is empty
    rows = rowHTML(sideWord(k, 'YOUR', 'CPU') + ' FIELD ↔', k + '-field', k, all, '', '', ph);
  }
  /* v0.63.0 (U1): the CPU grid is the point mirror of yours (your Life top-left, the CPU's Life bottom-right) */
  const lifeGems = `<span class="gems sm${p.life <= 2 ? ' life-low' : ''}"><i class="g-core" aria-hidden="true"></i></span>`;      // v0.149.0: one core icon, so the pill never changes size as Life drops
  const pills = [pill('LIFE', lifeTxt(p), 'life', lifeGems), pill('RES', p.reserve.n + (p.reserve.soul ? '+S' : ''), 'reserve', p.reserve.soul ? '<i class="g-soul" aria-hidden="true"></i>' : ''), pill('HD', p.hand.length, 'hand'), pill('DECK', p.deck.length, 'deck', '<span class="sleeve mini" aria-hidden="true"></span>'),
    pill('TR', p.trash.length, 'trash'), pill('CNT', p.count, 'count'), pill('VD', p.void, 'void'), pill('BAN', p.removed.length + p.barrier.length + p.banished.length, 'removed')];
  const stats = `<div class="mobile-stats-bar ${isPlayer ? 'side-you' : 'side-cpu'}">${(isPlayer ? pills : pills.slice().reverse()).join('')}</div>`;
  /* phone: the CPU panel sits above its field, yours sits below your field (mirrored, next to your hand) */
  /* the two mats face each other: your Burst Area is at the top-left of your field, the CPU's at the bottom-right of its field; the panels span the full width and stay centered */
  /* PC: the CPU's hand count sits at the top centre of its field (the player's is in the hand flank) */
  const oppHand = '';   // v0.155.0: moved into the Nexus row (nx-tag)
  /* 2026-11-09 owner: Standard hides the Burst / Mirage and Soul State areas (an area that holds a card still shows); the toggle shows them */
  const hideSide = sideHidden(), tog = isPlayer && sideFmtStd() ? `<button class="side-tog" data-a="side-toggle" aria-pressed="${!hideSide}" title="${hideSide ? 'Show' : 'Hide'} the Burst / Mirage and Soul State areas">${hideSide ? 'Show' : 'Hide'} Burst · Soul</button>` : '';
  const body = `<div class="fc-body ${isPlayer ? '' : 'mir'}${hideSide ? ' side-hidden' : ''}">${burstAreaHTML(p)}<div class="fc-main">${oppHand}${rows}${tog}</div>${soulAreaHTML(p)}</div>`;
  return `<div class="field-container-dual ${isPlayer ? 'side-you' : 'side-cpu'}">${isPlayer ? body + stats : stats + body}</div>`;
}
/* v0.63.0 (U1): PC zone plates: a skewed tag in the side colour, the value without prefixes, gems and sleeve stacks */
function zoneBox(key, zone, label, valueHTML) {
  return `<div class="zone-box ${key === 'player' ? 'side-you' : 'side-cpu'}" data-a="zone" data-v="${key}:${zone}"><div class="zone-label"><span>${label}</span></div>${valueHTML}</div>`;
}
const pv = n => `<span class="pv"><b>${n}</b></span>`;
const zoneChip = (key, zone, label, valueHTML) => zoneBox(key, zone, label, valueHTML).replace('class="zone-box ', 'class="zone-box zone-chip ');   // PC: a slim box (owner review 2026-10-30: Void sits in a slim chip, Banished has the full box)
/* v0.158.0 (owner review): the Trash area is bigger and split in two - the cards (Trash) and the cores (Core Trash); the core half keeps data-v "trash" (core flights land there, its zone view lists both) */
function trashBox(key, p, mark) {
  const tc = p.trashCores, mine = key === 'player';
  return `<div class="zone-box trash2 ${mine ? 'side-you' : 'side-cpu'}"><div class="tr-half${zoneGlow(key, 'trash') ? actCls() : ''}" data-a="zone" data-v="${key}:trashcards"><div class="zone-label"><span>Trash</span></div>${pileHTML(p.trash.length, mark)}</div><div class="tr-half" data-a="zone" data-v="${key}:trash"><div class="zone-label"><span>Core Trash</span></div><span class="gems sm">${gemsHTML(tc.n, !!tc.soul, 6)}</span>${pv(tc.n + (tc.soul ? '+S' : ''))}</div></div>`;
}
const pileHTML = (n, mark) => `<span class="deckv">${n ? `<span class="sleeve${mark ? ' ' + mark : ''}" aria-hidden="true"></span>` : ''}${pv(n)}</span>`;
const lifePlate = p => `<span class="gems${p.life <= 2 ? ' life-low' : ''}">${gemsHTML(p.life - (p.lifeSoul ? 1 : 0), !!p.lifeSoul, 10)}</span>${pv(lifeTxt(p))}`;
const resPlate = p => `<span class="gems">${gemsHTML(p.reserve.n, !!p.reserve.soul, 10)}</span>${pv(p.reserve.n + (p.reserve.soul ? '+S' : ''))}`;
/* clickable step buttons (v0.63.0, owner 2026-10-18): a legal click is the step NEXT goes to, or End (no attacks: the Attack Step still runs, empty);
   anything else shows an "Illegal move" strip with the reason. Same path as NEXT, no rules change. */
let STEP_WARN = null;
function stepTargets() {                      // [index NEXT goes to, End index] while the human may press NEXT, else null
  if (!G || G.over || G.active !== 'player' || !humanCan()) return null;
  const end = G.steps.length - 1;
  if (G.step === 4) return [G.turnNo === 1 ? end : 5, end];
  if (G.step === 5) return [G.format === 'standard' ? 6 : end, end];
  if (G.step === 6 && G.format === 'standard') return [end, end];
  return null;
}
function stepWarn(text, i) {
  STEP_WARN = { text, i, at: Date.now() };
  const w = dq('.step-warn'); if (w) { elq(w, '.sw-t').textContent = text; w.hidden = false; warnFx(w); }
  const b = dq(`.step-chip[data-v="${i}"]`); if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  clearTimeout(stepWarn.t); stepWarn.t = setTimeout(() => { STEP_WARN = null; const x = dq('.step-warn'); if (x) x.hidden = true; }, 2200);
}
stepWarn.t = 0;   // the timer id lives on the function; initialized so the checker accepts the property
function stepClick(i) {
  if (!G) return;
  i = Number(i); const name = s => (G.steps[s] || '').toLowerCase().replace(/(^|\s)\w/g, m => m.toUpperCase());
  if (G.over) return stepWarn('The match is over.', i);
  if (G.watch) return stepWarn('Watching: the CPU plays both sides.', i);
  if (G.active !== 'player') return stepWarn('The CPU is playing its turn.', i);
  const t = stepTargets();
  if (i === G.step) return stepWarn(`Already in the ${name(i)} Step.`, i);
  if (i < G.step) return stepWarn(`The ${name(i)} Step has passed.`, i);
  if (!t) return stepWarn('Finish the current action first.', i);
  if (i !== t[0] && i !== t[1]) return stepWarn(`Next legal step: ${name(t[0])}.`, i);
  const turn = G.turnNo, game = G, until = Date.now() + 60000;
  gameAct('next', null);
  if (i === t[0]) return;
  const go = () => {                          // End from Main / Attack: press NEXT again whenever it is the human's turn to press it
    if (G !== game || G.over || G.turnNo !== turn || G.active !== 'player' || Date.now() > until) return;
    const u = stepTargets();
    if (u) { if (G.step < G.steps.length - 1) gameAct('next', null); if (G.step >= G.steps.length - 1 || G.active !== 'player') return; }
    setTimeout(go, 120);
  };
  setTimeout(go, 120);
}
/* v0.94.0 U7 Deck look (DESIGN.md section 0, 18:30 / 17:59): built-in sleeve tints and core / Soul Core colours per deck slot */
const SLEEVE_TINTS = { silver: '#cfcfcf', crimson: '#ff6b7d', azure: '#7fb4ff', jade: '#6fe0b8', gold: '#e9c46a', violet: '#c39bff' };
/* 2026-11-09 owner: a sleeve colour turns the whole card-back picture that colour (its white parts become red for Crimson), not only the edge:
   the picture is multiplied with this deeper shade; Silver keeps the picture as it is */
const SLEEVE_MUL = { crimson: '#ff2e44', azure: '#3d86ff', jade: '#22cf95', gold: '#f5bd3a', violet: '#9b5cff' };
const sleeveMul = n => SLEEVE_MUL[n] || '';
const CORE_LOOKS = { blue: ['#cfe8ff', '#3a8cf0', '#0b3f8a'], red: ['#ffd0d0', '#e5484d', '#7a0f16'], purple: ['#eadcff', '#9b6bff', '#3d1a7a'], green: ['#d3f7e0', '#2fbf71', '#0d5530'],
  white: ['#ffffff', '#d9dee6', '#7d8696'], yellow: ['#fff6c2', '#ffe14a', '#8a6d00'], gold: ['#ffe9b0', '#c9952a', '#6b4a0c'], silver: ['#ffffff', '#b8c0cc', '#5d6676'], onyx: ['#8a93a3', '#2a303b', '#05070a'] };
/* 2026-11-09 B1: Soul-Core-only option; the Soul Core has every plain-core setting (colour) plus this glow */
const SOUL_GLOW = { off: '0px', soft: '3px', strong: '8px' };
function deckLook(i) {
  const l = (SLOTS[i] && SLOTS[i].look) || {};
  return { sleeve: SLEEVE_TINTS[l.sleeve] ? l.sleeve : 'silver', core: CORE_LOOKS[l.core] ? l.core : 'blue', soul: CORE_LOOKS[l.soul] ? l.soul : 'red', glow: SOUL_GLOW[l.glow] ? l.glow : 'soft' };
}
const coreVars = (k, n) => CORE_LOOKS[n].map((c, j) => `--ae-${k}${j + 1}:${c}`).join(';');
/* v0.95.0 U7 part 2: your own sleeve picture per deck slot (IndexedDB key '~sleeve:<slot>'), multiplied with the tint (Silver = as it is) */
const SLEEVE_IMG = {};
/* the default sleeve is the official card back (owner 2026-11-08 / 2026-11-09): embedded (00d-cardback.js), so it shows offline
   and on every device; the colour pips still tint it (multiply), Silver = the plain back; an uploaded picture replaces it */
const CARD_BACK_URL = CARD_BACK_DATA, CARD_BACK_OK = true;
function loadCardBack() { /* embedded: nothing to load */ }
if (typeof document !== 'undefined' && !document.getElementById('ae-cardback')) { const s = document.createElement('style'); s.id = 'ae-cardback'; s.textContent = `:root{--card-back:url("${CARD_BACK_DATA}")}`; document.head.appendChild(s); }
const sleeveSrc = i => SLEEVE_IMG[i] || (CARD_BACK_OK ? CARD_BACK_URL : '');
const cssUrl = u => (u === CARD_BACK_URL ? 'var(--card-back)' : `url("${u}")`);     // the card back is defined once (:root --card-back), never repeated per rule
const sleeveImgCss = (sel, i, tint) => sleeveSrc(i) ? `${sel}{background:${cssUrl(sleeveSrc(i))} center/cover${sleeveMul(tint) ? `,${sleeveMul(tint)}` : ''};background-blend-mode:multiply}${sel.split(',').map(x => `${x}::before,${x}::after`).join(',')}{display:none}` : '';   // each selector of a list gets its own ::before / ::after (a joined list hid the player's sleeve itself, 2026-11-09)
function applyLook() {
  loadCardBack();                                     // your side of the board (and the hand row) takes the active deck's look; the CPU keeps the default
  const L = deckLook(ACTIVE_SLOT), css = `:root,#view-playmat .side-you,#view-playmat .side-cpu{${coreVars('core', L.core)};${coreVars('soul', L.soul)};--ae-glow:${SOUL_GLOW[L.glow]}}#view-playmat .side-you{--sl-tint:${SLEEVE_TINTS[L.sleeve]}}` + sleeveImgCss('#view-playmat .side-you .sleeve,.db-mini .sleeve', ACTIVE_SLOT, L.sleeve)
    + SLOTS.map((s, i) => sleeveImgCss(`.dk-tile[data-v="${i}"]:not(.st) .dk-sl`, i, deckLook(i).sleeve)).join('')
    + (CARD_BACK_OK ? `#view-playmat .side-cpu .sleeve,#view-playmat .cpu-sleeve{background:var(--card-back) center/cover}#view-playmat .side-cpu .sleeve::before,#view-playmat .side-cpu .sleeve::after,#view-playmat .cpu-sleeve::before,#view-playmat .cpu-sleeve::after{display:none}` : '');
  /** @type {HTMLElement} */
  let s = $('ae-look'); if (!s) { s = document.createElement('style'); s.id = 'ae-look'; document.head.appendChild(s); }
  if (s.textContent !== css) s.textContent = css;
}
/* v0.137.0 Learning hints (play setup switch, mockup "Shows what you can do now"): one line under the log while it is your Main or Attack Step */
function hintText() {
  if (!G || G.over || SETTINGS.hints === false || !humanCan() || PICK || (typeof MODAL !== 'undefined' && MODAL)) return '';   // a pick bar / dialog gives its own instruction
  if (isMainStep()) return 'Main Step: tap a card in your hand to summon or cast it, then press NEXT to attack.';
  return G.step === 5 ? 'Attack Step: tap a ready Spirit to attack, or press NEXT to end your turn.' : '';
}
let SHOW_SIDE = false;                                // Standard: the Burst / Mirage and Soul State areas are shown on request
const sideFmtStd = () => !!G && (G.meta ? G.meta.fmt : G.watch ? FORMAT : null) === 'standard';      // Watch CPU vs CPU has no G.meta (owner 2026-11-13: the toggle there too)
function sideHidden() {
  if (!G || !sideFmtStd() || SHOW_SIDE) return false;
  return !['player', 'opponent'].some(k => { const q = G.p[k]; return q.burst || q.mirage || q.soulState.length; });
}
/** the rows of the board keep their sideways scroll when it is drawn again (offline and online) */
function scrollKeep() { const keep = {}; dqa('[data-scroll]').forEach(e => { keep[e.dataset.scroll] = e.scrollLeft; }); return keep; }
function scrollBack(keep) { dqa('[data-scroll]').forEach(e => { if (keep[e.dataset.scroll]) { e.style.scrollBehavior = 'auto'; e.scrollLeft = keep[e.dataset.scroll]; e.style.scrollBehavior = ''; } }); }
function renderBoard() {
  const app = $('app'); if (!app || !G) return;
  applyLook();
  const keep = scrollKeep();
  const P = G.p.player, O = G.p.opponent, stepName = G.steps[G.step];
  const cpuTurn = G.active !== 'player', nextOff = !humanCan() || !(G.step === 4 || G.step === 5 || (G.format === 'standard' && G.step === 6));
  const turnLbl = G.over ? '<span>GAME</span> <span>OVER</span>' : `<span>${sideWord(G.active, 'PLAYER', 'OPPONENT')}</span> <span>TURN ${G.turnNo}</span>`;   // v0.152.0: the band carries the turn number, like the mockup
  app.innerHTML = `
    <header class="ae-head"><div class="ae-turn"><h1 translate="no">Aeterna</h1><span class="ae-ver">v${VERSION}</span>${G.over ? '' : `<span class="ae-turnno">${sideWord(G.active, 'PLAYER', 'OPPONENT')} TURN ${G.turnNo}</span>`}</div><span class="ae-step"><span>${G.over ? 'GAME OVER' : esc(stepName)}</span></span><span class="ae-fill"><span class="ae-sub">${G.format === 'standard' ? 'Standard' : 'Eternal'} · ${G.watch ? 'CPU 1 vs CPU 2' : `vs ${esc(cap(cpuProfileName(null)))} CPU`}</span></span>
      <span class="ae-tools"><button class="btn-nav-small ae-btn icb" data-a="log-toggle" title="Game log (L)" aria-label="Game log"><span class="l">LOG</span><span class="s" aria-hidden="true">${icoSVG('📄')}</span></button><button class="btn-nav-small ae-btn icb" data-a="fullscreen" title="Fullscreen (F)" aria-label="Toggle fullscreen"><span class="l">FULL</span><span class="s" aria-hidden="true">${icoSVG('⛶')}</span></button>${G.over || SETTINGS.takeBack === false ? '' : `<button class="btn-nav-small ae-btn icb" data-a="takeback" title="Take back your last action (U)" aria-label="Take back your last action"${humanCan() ? '' : ' disabled'}><span class="l">UNDO</span><span class="s" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg></span></button>`}<button class="btn-nav-small ae-btn icb" data-a="emote" title="Emoticon (one every 30 s)" aria-label="Emoticon"><span class="l">EMOTE</span><span class="s" aria-hidden="true">${icoSVG('☺')}</span></button><button class="btn-nav-small ae-btn icb" data-a="options" title="Settings (the match waits)" aria-label="Options"><span class="l">OPTIONS</span><span class="s" aria-hidden="true">${icoSVG('⚙')}</span></button><button class="btn-nav-small ae-btn icb" data-a="bug-open" aria-label="Report a bug" title="Report A Bug"><span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 7a3 3 0 016 0M7 11h10M12 11v9M5 8l3 2M19 8l-3 2M4 14h3M17 14h3M5 20l3-3M19 20l-3-3"/><rect x="7" y="8" width="10" height="11" rx="5"/></svg></span></button>${G.over ? '<button class="btn-nav-small ae-btn" data-a="leave" aria-label="Back to the lobby"><span class="l">LOBBY</span><span class="s">Lobby</span></button>' : '<button class="btn-nav-small ae-btn dng" data-a="leave" aria-label="Concede and leave the match"><span class="l">CONCEDE</span><span class="s">Concede</span></button>'}</span></header>
    <div class="playmat-layout${isPC() ? ' has-cp' + (CP_MIN ? ' cp-min' : '') : ''}">${isPC() ? cardPanelHTML() : ''}
      <div class="half-field">
        <div class="side-flank-pc">
          ${trashBox('opponent', O, 'cpu-sleeve')}
          ${zoneBox('opponent', 'deck', 'Deck', pileHTML(deckLeft(O), 'cpu-sleeve'))}
          ${zoneBox('opponent', 'count', 'Count', pv(O.count))}
        </div>
        ${fieldAreaHTML(O, false)}
        <div class="side-flank-pc">
          ${zoneChip('opponent', 'void', 'Void', pv(O.void))}
          ${zoneBox('opponent', 'removed', 'Banished', pv(O.removed.length + O.barrier.length + O.banished.length))}
          ${zoneBox('opponent', 'reserve', 'Reserve', resPlate(O))}
          ${zoneBox('opponent', 'life', 'Life', lifePlate(O))}
        </div>
      </div>
      <div class="full-center-divider${cpuTurn && !G.over ? ' cpu-turn' : ''}">
        <div class="control-top-row">
          <div class="turn-title">${turnLbl}</div>
          <div class="phase-steps-container" data-scroll="phase"><div class="phase-steps">
            ${G.steps.map((s, i) => `<button class="step-chip${s === stepName ? ' active' : i < G.step ? ' done' : ''}" data-a="step" data-v="${i}"${s === stepName ? ' aria-current="step"' : ''}>${s}</button>`).join('')}</div></div>
          <div class="next-btn-wrapper"><button class="inline-next-btn" data-a="next" aria-label="Next step" ${nextOff ? 'disabled' : ''}><span class="ic">${icoSVG('▶')}</span><span class="tx">NEXT</span></button></div>
        </div>
        <div class="control-log-row" data-a="log" title="Tap to see the game log">${esc(G.last)}</div>
        ${playerFxHTML()}
        ${hintText() ? `<div class="step-hint" role="note">${hintText()}</div>` : ''}
        <div class="step-warn" role="status" aria-live="polite"${STEP_WARN && Date.now() - STEP_WARN.at < 2200 ? '' : ' hidden'}><b>ILLEGAL MOVE</b><span class="sw-t">${STEP_WARN ? esc(STEP_WARN.text) : ''}</span></div>
      </div>
      <div class="half-field">
        <div class="side-flank-pc">
          ${zoneBox('player', 'life', 'Life', lifePlate(P))}
          ${zoneBox('player', 'reserve', 'Reserve', resPlate(P))}
          ${zoneBox('player', 'removed', 'Banished', pv(P.removed.length + P.barrier.length + P.banished.length))}
          ${zoneChip('player', 'void', 'Void', pv(P.void))}
        </div>
        ${fieldAreaHTML(P, true)}
        <div class="side-flank-pc">
          ${zoneBox('player', 'count', 'Count', pv(P.count))}
          ${zoneBox('player', 'deck', 'Deck', pileHTML(deckLeft(P)))}
          ${trashBox('player', P, '')}
        </div>
      </div>
      <div class="hand-container-wrapper">
        <div class="hand-area" data-scroll="hand">${sortedHand(P.hand).map((h, i, a) => handCardHTML(h, i, a.length)).join('')}</div>
      </div>
    </div>`;
  scrollBack(keep);   // v0.92.0: at once, not smooth, so the cues measure the real card places
  fitHand(); fitNxTags();
  const ch = dq('.step-chip.active'), cont = dq('.phase-steps-container');
  if (ch && cont) {
    const target = ch.offsetLeft - cont.clientWidth / 2 + ch.offsetWidth / 2, prev = keep.phase || 0;
    cont.style.scrollBehavior = 'auto'; cont.scrollLeft = prev; void cont.offsetWidth;
    cont.style.scrollBehavior = 'smooth'; cont.scrollLeft = target;
  }
  if (SIM) checkInvariants();
}
/* v0.155.0: fixed-size areas; when the gems of a plate or a card tag do not fit, they shrink (zoom, down to 45 %) instead of growing the area */
function fitGems() {
  dqa('#view-playmat .gems, #view-playmat .core-tag').forEach(e => {
    const h = /** @type {HTMLElement} */ (e); h.style.zoom = '';
    const box = h.parentElement; if (!box) return;
    let z = 1; while (z > .45 && (h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 1 || h.offsetWidth > box.clientWidth + 1)) { z -= .1; h.style.zoom = String(z); }
  });
}
function render() { aeKeep(); if (G) aeShowGone(fieldList(G.p.player).concat(fieldList(G.p.opponent)).map(f => f.uid)); renderBoard(); updateLogDrawer(); fxCues(); animCues(); fitGems(); aliveIdle(); if (typeof tutTick === 'function') tutTick(); const rb = $('rs-reopen'); if (rb && !(G && G.over)) rb.remove(); }
/* ---- v0.91.0 U5: one shared overlay layer #ae-fx (index.template.html) above the board, under every dialog, never hit by a tap.
   Ribbons (turn, Main / Attack step, your Flash Timing) and the match-start banner with the motto run about 1.2 s, one at a time;
   the block strip stays while the block pick is open. Sims (?sim=1) draw nothing; reduced motion keeps them static (CSS). U5b adds the animations. */
let CUE = { g: null, turn: 0, step: -1, act: '' };
function fxCueReset() { CUE = { g: null, turn: 0, step: -1, act: '' }; aeQueueReset(); for (const t of AE_JOBS.keys()) clearTimeout(t); AE_JOBS.clear(); CV.low = CV.slow = 0; }      // a new match: nothing of the last one still waits, and the phone gets a new chance to show the long pictures
function aeRibbon(text, opt) {
  const L = $('ae-fx'); if (!L) return;
  const clear = () => { L.querySelectorAll('.ae-rib').forEach(r => r.remove()); clearTimeout(aeRibbon.t); };
  if (!text || SIM) { aeRibbon.cut++; clear(); return; }              // null (match over) also drops the ribbons still waiting in the queue
  const r = document.createElement('div'); opt = opt || {};
  r.className = 'ae-rib' + (opt.cpu ? ' cpu' : '') + (opt.banner ? ' banner' : '');
  r.innerHTML = (opt.eyebrow ? `<span class="ae-rib-e">${esc(opt.eyebrow)}</span>` : '') + `<b>${esc(text)}</b>`;
  const f = spdF() * (opt.step ? .65 : 1), ms = (opt.banner ? 1800 : 1200) * f, cut = aeRibbon.cut;
  /* PF9 item 1 (owner 2026-11-15): the ribbon waits for its turn in the cue queue (it used to show at once, over the cues still playing). Revert: show at once, no aeGroup/aeSlot */
  const go = () => { if (aeRibbon.cut !== cut) return; clear(); L.appendChild(r); aeRibbon.t = setTimeout(() => r.remove(), ms);
    if (f !== 1 && r.getAnimations) r.getAnimations().forEach(a => { a.updatePlaybackRate(1 / f); }); };
  aeGroup('rib' + (++AE_SEQ)); const q = aeSlot(ms);
  if (q > 4) aeIn(go, q); else go();
}
aeRibbon.t = 0; aeRibbon.cut = 0;   // the timer id lives on the function; initialized so the checker accepts the property
function aeStrip(text) {
  const L = $('ae-fx'), s = L && elq(L, '.ae-strip'); if (!s) return;
  s.hidden = !text; s.textContent = text || ''; $('pick-bar').classList.toggle('blk', !!text);
  s.style.top = '';                                // v0.99 U8a: sit just above the step band's log line instead of covering it
  const lg = text && visEl('#view-playmat .control-log-row'), r = lg && lg.getBoundingClientRect();
  if (r && r.height) s.style.top = Math.max(0, r.top - s.offsetHeight - 6) + 'px';
}
function fxCues() {
  if (SIM || !G) return;
  const fresh = CUE.g !== G, turn = G.turnNo, step = G.step, act = G.active;
  const prev = CUE; CUE = { g: G, turn, step, act, ban: fresh ? turn === 0 : prev.ban };
  if (G.over) return;
  if (CUE.ban) { if (turn >= 1 && !MODAL) { CUE.ban = false; aeRibbon('GATE OPEN, RELEASE!', { banner: true, eyebrow: 'MATCH START' }); } return; }   // turn 1 starts: coin toss and starting hand are done
  if (fresh) return;
  if (turn !== prev.turn || act !== prev.act) return aeRibbon(`${sideWord(act, 'PLAYER', 'OPPONENT')} TURN ${turn}`, { cpu: act !== 'player' });
  if (step !== prev.step && /^(MAIN|ATTACK)/.test(G.steps[step] || '')) aeRibbon(`${G.steps[step]} STEP`, { cpu: act !== 'player', step: true });
}
/* ---- game log drawer ---- */
let LOG_OPEN = false;
function updateLogDrawer() {
  const d = $('log-drawer'), body = $('ld-body'); if (!d || !body) return;
  d.classList.toggle('open', LOG_OPEN && !!G && $('view-playmat').classList.contains('active'));
  if (!LOG_OPEN || !G) return;
  const rows = G.history.slice(-150), atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 30 || !body.dataset.n;
  const sig = rows.length + '|' + (rows[rows.length - 1] || ''); if (body.dataset.sig === sig) return; body.dataset.sig = sig; body.dataset.n = '1';
  body.innerHTML = rows.map(t => /^Effect · /.test(t) ? `<div class="ld-fx" data-a="log-why" data-why="${esc(t.replace(/^Effect · /, 'Why: '))}">${esc(t)}</div>` : `<div${/^(Turn|--- Turn|=== )/.test(t) ? ' class="ld-turn"' : ''}>${esc(t)}</div>`).join('');      // task B: tap an effect line to see the reason
  if (atEnd) body.scrollTop = body.scrollHeight;
}
function toggleLog(force) { LOG_OPEN = typeof force === 'boolean' ? force : !LOG_OPEN; const b = $('ld-body'); if (b) delete b.dataset.sig; updateLogDrawer(); }
/* v0.31: the automatic hover / long-press preview is replaced by a magnifier button on every card (issue #6) */
const magBtnHTML = (id, uid) => `<button class="mag-btn" data-a="mag" data-v="${esc(id)}"${uid != null ? ` data-u="${uid}"` : ''} aria-label="Card details" title="Card details">${icoSVG('🔍')}</button>`;
/* live state of a card on the Field (shown in the card detail opened from the magnifier) */
function liveStatusHTML(inst) {
  const c = inst && CARDS[inst.id]; if (!c || !(isSpiritForm(c) || c.type === 'Nexus')) return '';
  /* 2026-11-08 owner review: the symbols the card has right now (printed + Brave + every active "extra symbol" effect) */
  const own = G && (fieldList(G.p.player).includes(inst) ? G.p.player : fieldList(G.p.opponent).includes(inst) ? G.p.opponent : null);
  const extra = own ? extraSymbolsOf(own, inst).length + symTurnCols(inst).length : 0, sy = (c.symbols || 0) + (inst.brave ? (CARDS[inst.brave.id].symbols || 0) : 0) + extra;
  return (own ? marksText(own, inst) : '') + `<div class="live-st">Now: Lv${lvNo(inst)} · ${inst.cores} core${inst.cores === 1 ? '' : 's'}${inst.soul ? ' + Soul' : ''}${isSpiritForm(c) ? ' · ' + bpOf(inst) + ' BP' : ''} · ${sy} symbol${sy === 1 ? '' : 's'}${extra ? ` (+${extra} from effects)` : ''}${inst.heavy ? ' · heavy exhausted' : inst.exhausted ? ' · exhausted' : ''}</div>`;
}
document.addEventListener('keydown', e => {
  const t = evT(e), tag = t.tagName; if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$('view-playmat').classList.contains('active') || !G) return;
  const modalOpen = $('action-modal').classList.contains('active');
  if (e.key === 'f' || e.key === 'F') { toggleFullscreen(); return; }
  if (e.key === 'l' || e.key === 'L') { toggleLog(); return; }
  if (e.key === 'Escape' && LOG_OPEN) { toggleLog(false); return; }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !modalOpen && isPC()) { const cp = $('card-panel'); if (cp && cp.scrollHeight > cp.clientHeight) { e.preventDefault(); cp.scrollBy({ top: e.key === 'ArrowUp' ? -80 : 80, behavior: 'smooth' }); } return; }
  if ((e.key === ' ' || e.key === 'Enter') && !modalOpen && !PICK && !PEEK) { const b = /** @type {HTMLButtonElement} */ (dq('.inline-next-btn')); if (b && !b.disabled && humanCan()) { e.preventDefault(); b.click(); } }
});
/* ---- match history ---- */
const HIST_KEY = 'bse.history.v1';
let HISTORY = (() => { try { const a = JSON.parse(localStorage.getItem(HIST_KEY)); return Array.isArray(a) ? a.slice(-100) : []; } catch (e) { return []; } })();
function recordMatch(winnerKey) {
  if (!G || !G.meta || G.meta.done) return; G.meta.done = true;
  const add = () => HISTORY.push({ t: Date.now(), fmt: G.meta.fmt, you: G.meta.you, cpu: G.meta.cpu, won: winnerKey === 'player', turns: G.turnNo, replay: G.rec ? replayOf(G) : undefined, port: portRecord() || undefined });
  G.meta.badges = badgesOf(() => { try { statsBump(winnerKey === 'player'); if (G.meta.c10) statsFlag('cores10'); } catch (e) { /* counters are optional */ } add(); });      // 13ze-moments.js
  if (HISTORY.length > 100) HISTORY.shift();
  for (let i = 0; i < HISTORY.length - 3; i++) { delete HISTORY[i].replay; delete HISTORY[i].port; }   // only the last 3 matches keep their replays (storage size)
  try { localStorage.setItem(HIST_KEY, JSON.stringify(HISTORY)); } catch (e) { /* blocked */ }
}
function histHTML() {
  if (!HISTORY.length) return '<div class="empty-note">No finished matches yet.</div>';
  const w = HISTORY.filter(h => h.won).length, n = HISTORY.length;
  const rows = HISTORY.slice(-10).reverse().map(h => `<tr><td>${new Date(h.t).toLocaleDateString()}</td><td class="${h.won ? 'hist-win' : 'hist-loss'}">${h.won ? 'Win' : 'Loss'}</td><td>${esc(h.you)}</td><td>${esc(h.cpu)}</td><td>${esc(String(h.fmt || '').toUpperCase())}</td><td>${h.turns}</td></tr>`).join('');
  // v0.86.0: Watch / Save the port record of the last matches (13f-replay.js); a list above the table, so phones need no sideways scroll
  const rv = HISTORY.map((h, k) => (h.port ? `<div class="rv-item"><span>${new Date(h.t).toLocaleDateString()} · ${h.won ? 'Win' : 'Loss'} · ${esc(h.you)} vs ${esc(h.cpu)}</span><button class="ae-ghost rv-btn" data-a="rv-watch" data-v="${k}">▶ WATCH</button><button class="ae-ghost rv-btn" data-a="rv-save" data-v="${k}" title="Save the match record (JSON)">SAVE</button><button class="ae-ghost rv-btn" data-a="rv-keep" data-v="${k}" title="Keep this replay in the replay library">KEEP</button></div>` : '')).reverse().join('');
  return `<div>Total: <b>${w}</b> wins, <b>${n - w}</b> losses (${Math.round(100 * w / n)}%) over ${n} match${n === 1 ? '' : 'es'}.</div>${rv ? `<div class="rv-list">${rv}</div>` : ''}
    <table class="hist-table"><tr><th>Date</th><th>Result</th><th>Your deck</th><th>CPU deck</th><th>Format</th><th>Turn</th></tr>${rows}</table>${typeof replayKeepHTML === 'function' ? replayKeepHTML() : ''}${typeof histDeckStatsHTML === 'function' ? histDeckStatsHTML() : ''}`;
}

const lifeTxt = p => p.lifeSoul ? `${p.life - 1}+S` : String(p.life);   // v0.48: the Soul Core in Life (Sealed) shows as +S, like the Reserve

/* ---------- lobby / deck builder ---------- */
/** close what floats above the board: the emoticon picker, and (leaving the board) the turn ribbon */
function matchOverlaysOff(ribbon) { const e = $('emote-pop'); if (e) e.remove(); if (ribbon) aeRibbon(null); }
function switchView(id) {
  const was = document.querySelector('.app-view.active');
  document.querySelectorAll('.app-view').forEach(e => e.classList.remove('active'));
  $(id).classList.add('active');
  navSync(id);
  if (id !== 'view-playmat') matchOverlaysOff(true);      // v0.265 the turn ribbon and the emoticon picker belong to the board
  if (id === 'view-lobby' || id === 'view-play') renderLobby();
  if (id === 'view-online') renderOnlineLobby();                        // v0.109.0 M8 part 2: the online lobby + account (13j-online-lobby.js)
  if (id === 'view-deckbuilder') { dbSheet(''); renderDeckBuilder(); }
  if (id === 'view-library') renderLibrary();
  if (id === 'view-decks') renderDecks();
  if (id === 'view-settings') renderSettings();
  if (id === 'view-howto') renderLearn();
  if (id === 'view-profile') renderProfilePage();
  if (id === 'view-card') renderCardPage();
  if (id === 'view-recipe') renderRecipe();
  if (id === 'view-autobuild') renderAutoBuild();
  backNote(was && was.id, id);      // 13zf-back.js
  if (was && was.id !== id) { pageEnter(id, was.id); tileGrow(); }      // 13zb-pages.js, 13zc-pages-more.js
}
function renderSettings() { $('set-hist').innerHTML = histHTML(); $('set-speed').value = SETTINGS.speed; sndSettings(); $('set-anim').value = SETTINGS.anim || 'auto'; $('set-timer').value = String(SETTINGS.turnTimer || 0); $('set-mclock').value = String(SETTINGS.matchClock || 0); $('set-haptics').value = SETTINGS.haptics === 'on' ? 'on' : 'off'; $('set-autoskip').value = SETTINGS.autoSkip === 'on' ? 'on' : 'off'; $('set-dragplay').value = SETTINGS.dragPlay === 'off' ? 'off' : 'on'; $('set-altart').value = SETTINGS.altArt ? 'on' : 'off'; $('set-paypick').value = SETTINGS.payMode || PAY_DEFAULT; $('set-effpop').value = SETTINGS.effPop === 'off' ? 'off' : 'on'; $('set-handsort').value = SETTINGS.handSort || 'off'; $('set-fieldsort').value = SETTINGS.fieldSort || 'off'; $('set-bravelook').value = SETTINGS.braveLook || 'cards'; $('set-battlefx').value = fxShort() ? 'short' : 'full'; $('set-weather').value = SETTINGS.weather === 'on' ? 'on' : 'off'; matStyle(); $('set-lp').value = SETTINGS.longpress === 'off' ? 'off' : 'on'; $('set-cb').value = SETTINGS.cbShapes ? 'on' : 'off'; $('set-hc').value = SETTINGS.hiContrast ? 'on' : 'off'; $('set-ts').value = SETTINGS.textSize || 'normal';
  renderSetPage(); $('set-back').hidden = !G || !!G.over; }   // v0.122.0 U14b: Options from a running match shows BACK TO MATCH; v0.68.0 U4: colour grid, Dark/Light, playmat and CPU colour rows (13d-pages.js)
function renderLobby() {
  renderHome();
  const v = validateDeck(PLAYER_DECK), el = $('lobby-deck');
  el.className = 'lobby-deck' + (v.ok ? '' : ' bad');
  el.textContent = v.ok ? `Your deck: ${v.total} cards · legal in ${fmtName(FORMAT)}` : `Your deck is not legal in ${fmtName(FORMAT)}: ${errSummary(v)}`;
  if ($('play-cpu') && $('view-play').classList.contains('active')) {      // reads every ready-made deck: only when the Play page is open, not at start-up
    const opt = (v, t) => `<option value="${v}">${esc(t)}</option>`, own = SLOTS.map((s, i) => (cpuOwnDeck('slot:' + i, FORMAT) ? opt('slot:' + i, s.name) : '')).join(''), sel = /** @type {any} */ ($('play-cpu'));      // only decks that are legal in the chosen format
    sel.innerHTML = opt('random', 'Random Standard Deck') + (FORMAT === 'eternal' ? opt('random-eternal', 'Random Eternal Deck') : '') + opt('mine', 'Mirror: Copy Of Your Deck') + (own ? `<optgroup label="My Decks">${own}</optgroup>` : '')
      + `<optgroup label="Ready-Made Decks">${prebuiltOrder(FORMAT).filter(({ d }) => !d.missing && validateDeck(d.cards, FORMAT).ok).map(({ d }) => opt(d.id, prebuiltLabel(d))).join('')}</optgroup>`;
    sel.value = SETTINGS.cpuDeck; if (sel.selectedIndex < 0) sel.value = 'random';      // the chosen deck is not legal here: the CPU takes a random one, and the list says so
  }
  renderPlay();
}


