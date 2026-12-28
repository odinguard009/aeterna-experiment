/* ---------------------------------------------------------------------
   STATUS MARKERS, BRAVE STACK AND "CAN ACT" GLOW (owner review 2026-11-08 (b), items 4, 5, 10)
   - statusMarks(p, f): what the engine says about a Field card right now (can't attack / block, unaffected, can't be destroyed /
     returned, BP change, extra symbols, Brave), each with a short text and the card the effect comes from when it can be found.
     The board shows them as a column of small round badges at the card's left edge (title = the text); the card info lists them.
   - Brave: the Brave card sits behind its Spirit, shifted up and right, so the pair reads as one stack.
   - glow: a card (or a Trash / Soul State box) with an effect the human player can use now has a soft pulsing outline.
   --------------------------------------------------------------------- */
const MARK_D = {
  shield: 'M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z',
  check: 'M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5zm-1.2 13.6l6-6-1.4-1.4-4.6 4.6-2.2-2.2-1.4 1.4z',
  lock: 'M7 10V7a5 5 0 0110 0v3h1.5A1.5 1.5 0 0120 11.5v9a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 20.5v-9A1.5 1.5 0 015.5 10zm2.5 0h5V7a2.5 2.5 0 00-5 0z',
  back: 'M10 4L3 11l7 7v-4.5c5 0 8.5 1.5 11 5.5-1-5-4-10-11-11z',
  sym: 'M12 2l9 10-9 10-9-10z'
};
const markSvg = (d, slash) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/>${slash ? '<path d="M3 3l18 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' : ''}</svg>`;
/** the name of a Field card whose STATIC effect gives `flag` to f (either side); '' when none is found (a granted keyword, an instance lock) */
function flagSource(p, flag, f) {
  if (!G) return '';
  for (const side of [p, G.p[other(p.key)]]) for (const src of fieldList(side)) for (const { e } of fxEntries(src)) {
    if (e.trigger === 'STATIC' && e.flag === flag && (src === f || !e.match || fxMatch(CARDS[f.id], e.match, f))) return CARDS[src.id].name;
  }
  return '';
}
const kBP = n => (Math.abs(n) >= 1000 && n % 500 === 0 ? (n / 1000) + 'K' : String(n));
function statusMarks(p, f) {
  const out = [], card = CARDS[f.id]; if (!G || !card || !p) return out;
  const spirit = isSpiritForm(card), from = flag => { const n = flagSource(p, flag, f); return n ? ` (from ${n})` : ''; };
  const add = (k, ico, tip, txt) => out.push({ k, ico, tip, txt: txt || '' });
  if (spirit) {
    if (cantAttack(p, f)) add('noatk', markSvg(SWORD_D, true), "Can't attack" + (f.noAB || f.noAtkTurn === G.turnNo ? ' (an effect)' : from('CANT_ATTACK')));
    const blkLock = f.noAB || (f.noBlockB && f.noBlockB === G.battleNo) || (f.noBlockT != null && f.noBlockT === G.turnNo) || flagActive(p, 'CANT_BLOCK', f);
    if (blkLock) add('noblk', markSvg(MARK_D.shield, true), "Can't block" + (flagActive(p, 'CANT_BLOCK', f) ? from('CANT_BLOCK') : ' (an effect)'));
  }
  /** @type {any} */ let un = null; if (flagActive(p, 'UNAFFECTED', f, e => { un = un || e; return true; })) {
    const fr = un && un.from, cols = fr && (fr.colors || fr.color) ? [].concat(fr.colors || fr.color).join('/') : '';
    add('immune', markSvg(MARK_D.check), `Unaffected by opposing ${cols ? cols + ' ' : ''}effects${from('UNAFFECTED')}`);
  }
  if (flagActive(p, 'NO_DESTROY', f)) add('nodes', markSvg(MARK_D.lock), "Can't be destroyed by opposing effects" + from('NO_DESTROY'));
  if (flagActive(p, 'NO_RETURN', f)) add('noret', markSvg(MARK_D.back, true), "Can't be returned" + from('NO_RETURN'));
  if (spirit) {
    const k = lvIndex(f), base = k >= 0 && card.levels[k] && card.levels[k].bp != null ? card.levels[k].bp : null, d = base == null ? 0 : bpOf(f) - base;
    if (d) add(d > 0 ? 'bpup' : 'bpdn', '', `BP ${d > 0 ? '+' : '−'}${Math.abs(d)} (now ${bpOf(f)})`, (d > 0 ? '+' : '−') + kBP(Math.abs(d)));
  }
  const ex = extraSymbolsOf(p, f).length + symTurnCols(f).length; if (ex) add('sym', markSvg(MARK_D.sym), `+${ex} symbol${ex === 1 ? '' : 's'} from effects`, '+' + ex);
  return out;
}
function marksHTML(p, f) {
  const m = statusMarks(p, f); if (!m.length) return '';
  return `<div class="st-marks">${m.slice(0, 6).map(x => `<span class="stm stm-${x.k}" title="${esc(x.tip)}" aria-label="${esc(x.tip)}">${x.ico}${x.txt ? `<b>${esc(x.txt)}</b>` : ''}</span>`).join('')}</div>`;
}
function marksText(p, f) { const m = statusMarks(p, f); return m.length ? `<div class="live-st marks">${m.map(x => esc(x.tip)).join(' · ')}</div>` : ''; }
/* Braves on the table as in the paper game (official manual, "Brave"): the Brave lies ON its host, shifted up: one at the top left, two at the top left and right, more fan out in between;
   the pile turns together when it is exhausted. An Imagine Brave stands upright between its hosts and never turns. */
const braveMid = f => { const L = bravesOf(f); return L.length === 1 && isImagine(L[0]); };
function braveCardsHTML(f, key, kind, pk, join) {
  if (join === 'R') return '';      // the shared Imagine Brave is drawn once, by the host on its left
  return bravesOf(f).map((x, i, L) => { const b = CARDS[x.id], side = isImagine(x) ? (f.braveSide === 'R' ? 'Right side of ' : 'Left side of ') : '', sy = b.symbols || 0;
    return `<button class="bv-card${imgCls(x.id)}" style="--k:${L.length > 1 ? i / (L.length - 1) : 0};--card-col:${colorVar(b.symbol)}" ${pk ? `data-a="field" data-v="${key}:${kind}:${f.uid}"` : `data-a="zoom" data-v="${b.id}"`} title="${esc(`${side}Brave: ${b.name} · Cost +${b.cost}${b.brave ? ` · BP +${b.brave.bp}` : ''}${sy ? ` · ${sy} symbol${sy === 1 ? '' : 's'}` : ''}`)}">${cardFaceHTML(b, false)}</button>`; }).join('');
}
/** the two hosts of one Imagine Brave stand next to each other, left host first (display only) */
function pairHosts(a) {
  const r = a.slice();
  for (const l of a) if (l && l.brave && l.braveSide === 'L' && braveMid(l)) {
    const m = a.find(x => x && x !== l && x.brave === l.brave && braveMid(x)); if (!m) continue;
    let i = r.indexOf(l); if (i === r.length - 1) { [r[i - 1], r[i]] = [r[i], r[i - 1]]; i--; }
    const j = r.indexOf(m); if (j !== i + 1) [r[i + 1], r[j]] = [r[j], r[i + 1]];
  }
  return r;
}
const hostJoin = (r, i) => { const f = r[i], q = f && f.brave && braveMid(f) ? r[f.braveSide === 'R' ? i - 1 : i + 1] : null; return q && q.brave === f.brave && q.braveSide !== f.braveSide ? (f.braveSide === 'R' ? 'R' : 'L') : ''; };
/** the other Brave look (Settings > Appearance > Brave cards: Strip): one readable line per Brave below its card */
function braveStripHTML(f) {
  return bravesOf(f).map((x, i, L) => { const b = CARDS[x.id], side = isImagine(x) ? (f.braveSide === 'R' ? 'Right · ' : 'Left · ') : '';
    return `<button class="bv-strip" style="--bvc:${colorVar(b.symbol)};--i:${L.length - 1 - i}" data-a="zoom" data-v="${b.id}" title="${esc(`Brave: ${b.name} · Cost +${b.cost}${b.brave ? ` · BP +${b.brave.bp}` : ''}`)}">${markSvg(SWORD_D)}<b>${side}${esc(b.name.replace(/^The /, ''))}</b>${b.brave && CARDS[f.id].type !== 'Nexus' ? `<i>+${kBP(b.brave.bp)}</i>` : ''}</button>`; }).join('');
}
/* Modes (owner 2026-12-27): a card whose printed mode is on now gets a lit frame in the colour of that mode and a small tag. A mode shows only while the card has an effect (or OC) that uses it and its condition holds. */
const MODES = [
  ['oc', 'OC', 'Over Counter: your counter is high enough', null],
  ['rush', 'RUSH', 'Rush: its symbol condition is met', ['hasSymbol', 'symColorsGe', 'onlySymbols', 'symbolsOnGe', 'teamsGe']],
  ['seal', 'SEAL', 'During Seal: your Soul Core is on your Life', ['sealed']],
  ['adv', 'ADVENT', 'During Advent: it lies on a pre-advent card', ['advented']],
  ['dd', 'DOUBLE', 'Double Drive: both sides of the Brave are combined with matching Spirits', ['doubleDrive']]
];
const condsOf = o => !o || typeof o !== 'object' ? [] : (o.if && typeof o.if === 'object' ? [o.if] : []).concat(...Object.values(o).map(v => (v && typeof v === 'object' ? condsOf(v) : [])));
function modesOf(p, f) {
  if (!G || !p || !CARDS[f.id]) return [];
  const L = lvNo(f), E = fxEntries(f).map(x => x.e).filter(e => (e.braved || !e.lv || e.lv.includes(L)) && (!e.oc || ocActive(f))), Q = condsOf({ E }), foe = G.p[other(p.key)];
  return MODES.filter(([k, , , keys]) => keys ? Q.some(q => { const s = {}; for (const x of keys) if (q[x] != null && q[x] !== false) s[x] = q[x]; return Object.keys(s).length > 0 && fxIf(p, foe, s, { selfInst: f }); }) : ocActive(f)).map(([k, tag, tip]) => ({ k, tag, tip }));
}
const modeHTML = M => (M.length ? `<div class="md-tags">${M.map(m => `<span class="md-${m.k}" title="${esc(m.tip)}">${m.tag}</span>`).join('')}</div>` : '');
const actCls = () => ' can-act' + (animMode() === 'full' ? '' : ' still');      // Reduced / Off: a steady outline, no pulse
/** does the human player have an effect of this Field card to use now? (Main Step [Main] effects; the Flash window has its own dialog) */
function canActGlow(key, f) {
  if (key !== 'player' || !G || G.over || typeof humanCan !== 'function' || !humanCan() || !(isMainStep() || G.step === 5) || PICK || PEEK) return false;
  try { return activatable(G.p.player, f, G.step === 5 ? 'ATTACK' : 'MAIN').length > 0; } catch (e) { return false; }
}
/** a Trash or Soul State box holding a card the human player can use now (the same lists the zone dialog offers) */
function zoneGlow(key, zone) {
  if (key !== 'player' || !G || G.over || typeof humanCan !== 'function' || !humanCan() || PICK || PEEK) return false;
  const p = G.p.player;
  try {
    if (zone === 'trash') return isMainStep() && p.trash.some(t => activatable(p, t, 'MAIN').length);
    if (zone === 'soul') return reviveTargets(p).length > 0 || (isMainStep() && (p.soulState.some(t => activatable(p, t, 'MAIN').length) || cadvSources(p).some(x => p.soulState.includes(x) && contractAdventTargets(p, x, 'main').length)
      || p.soulState.some(x => CARDS[x.id].mirage && CARDS[x.id].mirageNexus && CARDS[x.id].mirageNexus.soul && mirageUsable(p, x))));
  } catch (e) { return false; }
  return false;
}
/* v0.228.0 (CrossOver gap plan, D1/D2): effects that act on a PLAYER, not on one card. Display only: it reads the same engine fields the rules read.
   Each chip says what holds, for how long and (when the card can be found) where it comes from; tapping a chip opens the Active Effects sheet. */
function playerFx(key) {
  const out = [], p = G && G.p[key]; if (!p) return out;
  const o = G.p[other(key)], add = (k, t, tip) => out.push({ k, t, tip });
  if (p.lifeCapAll === G.turnNo) add('lifecap', 'Life −1 max', 'During this turn, your Life can only be reduced by one per attack of an opposing unblocked Spirit.');
  if (fieldList(o).some(s => s.lifeCapTurn && s.lifeCapTurn.turn === G.turnNo)) add('lifecap', 'Life cap vs 1 Spirit', 'This turn, one opposing Spirit can reduce your Life by one at most.');
  if ((p.barrier || []).length) add('nolose', `Barrier ${p.barrier.length}`, `${p.barrier.length} face-down card(s) of your Barrier stand before your Life.`);
  if ((p.deckUp || []).length) add('noaccel', `Deck: ${p.deckUp.length} face-up`, 'Draw Lock: these cards lie face-up on top of the deck; they are listed in the deck view.');
  const nm = p.noMagicB;
  if (nm && nm.no === G.battleNo && G.attacker) add('nomagic', nm.all ? "No Magic" : `No ${nm.color} Magic`, nm.all ? "You can't use Magic cards this battle." : `You can't use ${nm.color} Magic cards this battle.`);
  if (p.noAccelB != null && p.noAccelB === G.battleNo && G.attacker) add('noaccel', 'No Accel', "You can't use Accel this battle.");
  if (p.noLoseThru != null && p.noLoseThru >= G.turnNo) add('nolose', 'Cannot lose', 'You do not lose by Life or deck loss until the end of the turn it names.');
  if (p.noBlock && p.noBlock.turn === G.turnNo) add('noblock', 'Blockers locked', 'Your Spirits of the named level and up cannot block this turn.');
  if (p.cantAbFree === G.turnNo) add('abfree', 'Locks unstoppable', "This turn, your Can't Attack / Can't Block effects can't be prevented.");
  if (fieldList(p).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'LIFE_CAP_EACH'))) add('lifecap', 'Life cap (static)', 'A card on your Field limits the Life each opposing Spirit can take from you to one per turn.');
  return out;
}
function playerFxHTML() {
  if (!G || G.over) return '';
  const side = (key, cls) => {
    const c = playerFx(key); if (!c.length) return '';
    const shown = c.slice(0, 3), more = c.length - shown.length;
    return `<span class="pfx-side ${cls}"><b class="pfx-who">${sideWord(key, 'You', 'CPU')}</b>${shown.map(x => `<button class="pfx-chip pfx-${x.k}" data-a="field-fx" title="${esc(x.tip)}" aria-label="${esc(x.tip)}">${esc(x.t)}</button>`).join('')}${more > 0 ? `<button class="pfx-chip pfx-more" data-a="field-fx" aria-label="${more} more effects">+${more}</button>` : ''}</span>`;
  };
  const h = side('opponent', 'cpu') + side('player', 'you');
  return h ? `<div class="pfx-row" role="status" aria-label="Effects on players">${h}</div>` : '';
}
