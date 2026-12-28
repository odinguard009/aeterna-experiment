/* ---------------------------------------------------------------------
   RESULT SCREEN (owner review 2026-11-08 (b), item 7; Aegis layout, Aeterna style)
   VICTORY / DEFEAT / DRAW / MATCH OVER, the reason (the last log line), both decks with their Key Card, stat tiles from the real game
   state only (turns, Life left on both sides, cards left in each Deck, cards in each Trash), and the actions: Rematch, Change Deck,
   Main Menu, View Board (closes it; a button on the board reopens it). Tapping a deck shows its cards. Owner 2026-12-25: only the
   buttons that matter here; the log and the report are in the game log and under the bug icon, the replay in Settings > Match history.
   The online result (13xa-result-online.js) is the same screen, filled from the last board and the match record.
   --------------------------------------------------------------------- */
function sideIds(p) {                                    // every card of one side in this match (its whole deck), one entry per copy
  const L = [].concat(p.deck, p.hand, p.trash, fieldList(p), p.soulState || [], p.removed || [], p.barrier || [], p.deckUp || [], p.banished || [], p.burst ? [p.burst] : [], p.mirage ? [p.mirage] : []);
  const out = []; for (const x of L) { if (!x) continue; out.push(x.id); for (const u of x.under || []) out.push(u.id); if (x.brave) out.push(x.brave.id); }
  return out.filter(id => CARDS[id] && !CARDS[id].token);
}
function deckTileHTML(label, name, key, open) {
  const k = key && CARDS[key];
  return `<${open ? `button type="button" data-a="rs-dk" data-v="${open}" title="Show the cards of this deck"` : 'div'} class="rs-deck"><span class="rs-dk-art">${k ? cardFaceHTML(k, false) : ''}</span><span class="rs-dk-tx"><small>${esc(label)}</small><b>${nameHTML(name || '—')}</b></span></${open ? 'button' : 'div'}>`;
}
/** The facts of the finished offline match for resultHTML; onlineResultData gives the same shape. */
function resultData() {
  const P = G.p.player, W = !!G.watch;
  const pk = randOf() != null ? P.keySpirit : typeof keyOfDeck === 'function' && typeof PLAYER_DECK !== 'undefined' && SLOTS[ACTIVE_SLOT] ? keyOfDeck(PLAYER_DECK, SLOTS[ACTIVE_SLOT].key) : null;
  const rd = randOf() ? PREBUILT.find(d => d.id === randOf()) : null;      // a watched match keeps no G.meta: the names come from the seats
  return { W, draw: !G.winner, won: G.winner === 'player', why: G.last || '', you: G.meta ? G.meta.you : rd ? rd.name : W && SLOTS[ACTIVE_SLOT] ? SLOTS[ACTIVE_SLOT].name : '', youKey: pk,
    foe: G.meta ? G.meta.cpu : W && typeof CPU_DECK_NAME !== 'undefined' ? CPU_DECK_NAME : '', foeKey: typeof CPU_KEY !== 'undefined' ? CPU_KEY : null, turn: G.turnNo, decks: true, badges: (G.meta && G.meta.badges) || [], tiles: [P.life, G.p.opponent.life, P.deck.length, P.trash.length] };
}
function resultHTML(d = resultData()) {
  const tile = (n, l) => `<div class="rs-tile"><b>${n}</b><small>${esc(l)}</small></div>`;
  return `<div class="rs ${d.W ? 'watch' : d.draw ? 'draw' : d.won ? 'win' : 'lose'}">
    <div class="rs-sub">Match complete</div><div class="rs-big">${d.W ? 'MATCH OVER' : d.draw ? 'DRAW' : d.won ? 'VICTORY' : 'DEFEAT'}</div><div class="rs-why">${esc(d.why)}</div>
    <div class="rs-decks">${deckTileHTML(d.W ? 'CPU 1 deck' : 'Your deck', d.you, d.youKey, d.decks && 'dk-you')}<span class="rs-vs">VS</span>${deckTileHTML(d.W ? 'CPU 2 deck' : 'Opp. deck', d.foe, d.foeKey, d.decks && 'dk-foe')}</div>
    <div class="rs-tiles">${tile(d.turn, 'Turns')}${tile(d.tiles[0], d.W ? 'CPU 1 Life' : 'Your Life')}${tile(d.tiles[1], d.W ? 'CPU 2 Life' : 'Opp. Life')}${tile(d.tiles[2], 'Deck Left')}${tile(d.tiles[3], 'In Trash')}</div>${d.badges && d.badges.length ? `<div class="rs-badges">${d.badges.slice(0, 3).map(badgeHTML).join('')}${d.badges.length > 3 ? `<span class="rs-badge"><b>+${d.badges.length - 3}</b></span>` : ''}</div>` : ''}
  </div>`;
}
const randOf = () => G.meta && G.meta.rand != null ? G.meta.rand : G.rand;      // undefined: not a Random Legal Deck match
const sameDeck = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(id => a[id] === b[id]);
const deckOfMatchHTML = p => deckListHTML(sideIds(p));
function deckListHTML(all) {      // all: one id per copy
  const counts = {}; for (const id of all) counts[id] = (counts[id] || 0) + 1;
  const ids = Object.keys(counts).sort((a, b) => (CARDS[a].cost || 0) - (CARDS[b].cost || 0) || CARDS[a].name.localeCompare(CARDS[b].name));
  return `<p class="rs-dl-n">${all.length} cards</p>` + cardStripHTML(ids, '');
}
/* the quiet extras: rows of three, and the rest in rows of two, so no row has a hole */
const rsRows = L => { const wide = [0, 4, 2][L.length % 3]; return L.map((b, i) => Object.assign(b, { cls: 'rs-sec' + (i >= L.length - wide ? ' rs-half' : '') })); };
/* the whole result fits one screen without scrolling (owner 2026-12-24): a small screen or a large system font shrinks it step by step */
function resultFit() {
  const box = /** @type {HTMLElement} */ (document.querySelector('#action-modal.active .modal-box[data-kind="RESULT"]')); if (!box || !box.querySelector('.rs')) return;
  for (let z = 1; z >= .55; z -= .05) { box.style.setProperty('--rs-z', z.toFixed(2)); if (box.scrollHeight <= box.clientHeight + 1) break; }
}
window.addEventListener('resize', resultFit);
function showGameOver() {
  if (!G) return;
  if (G.puzzle) return puzzleOver();
  if (typeof runOver === 'function') { const t = runOver(); if (t) return t; }      // a stage of a Run
  if (typeof tagOver === 'function') { const t = tagOver(); if (t) return t; }
  if (typeof gauntletOver === 'function') { const t = gauntletOver(); if (t) return t; }      // a game of a Tag Battle: score and next game
  const W = !!G.watch, won = G.winner === 'player', draw = !G.winner;
  const rid = randOf(), rd = rid ? PREBUILT.find(d => d.id === rid) : null;      // your own random deck is already in your list
  const have = !!rd && SLOTS.some((s, i) => sameDeck(dkCards(i), cleanDeck(rd.cards)));
  const g = G; setTimeout(() => { resultFit(); resultPlay(g); }, 0);
  return modal({
    uiOnly: true, wide: true,
    title: W ? '🏁 MATCH OVER' : draw ? '🏁 MATCH OVER · DRAW' : won ? '🏆 VICTORY' : '💀 DEFEAT', html: resultHTML(),
    buttons: [{ label: W ? 'Watch Again' : 'Rematch', cls: 'primary', value: 'again' }, { label: 'Change Deck', value: 'deck' }, { label: 'Main Menu', value: 'lobby' }, ...rsRows([
      { label: 'View Board', value: 'board' }, ...(bestOf(G) ? [{ label: 'Best Moment', value: 'best' }] : []),
      ...reviewButtons(), ...(rd ? [{ label: have ? 'In Your Decks \u2713' : 'Copy to My Decks', value: 'dk-copy', dis: have }] : [])])]
  }).then(async v => {
    if (v === 'again') {
      resultBtn(false);
      if (rid != null) startRandomDeck(W, { id: rid, name: rd ? rd.name : G.meta ? G.meta.you : 'Random deck', cards: G.rec.deckA, key: G.p.player.keySpirit });
      else startNewGame(W ? { watch: true } : undefined);
    }
    else if (v === 'dk-copy') { if (dkFree() < 0) await dkFullMsg(); else dkNewSlot(rd.name, rd.cards, true, rd.key); showGameOver(); }
    else if (v === 'lobby' || v === 'deck') { SESSION++; clearPick(); G = null; resultBtn(false); switchView(v === 'deck' ? 'view-decks' : 'view-lobby'); }
    else if (v === 'dk-you' || v === 'dk-foe') { await uiInfo(v === 'dk-you' ? (W ? "CPU 1's deck" : 'Your deck') : W ? "CPU 2's deck" : "Opponent's deck", deckOfMatchHTML(v === 'dk-you' ? G.p.player : G.p.opponent)); showGameOver(); }
    else if (v === 'review') await reviewShow();
    else if (v === 'best') { await bestShow(bestOf(g)); if (G === g) showGameOver(); }
    else resultBtn(true);                              // View Board or the close button: the final board stays, a button reopens this screen
  });
}
/** The button on the last board that opens the result again; reopen: the online result */
function resultBtn(on, reopen = null) {
  const old = $('rs-reopen'); if (old) old.remove();
  if (!on || (!reopen && (!G || !G.over))) return;
  const b = document.createElement('button'); b.id = 'rs-reopen'; b.className = 'modal-btn primary'; b.type = 'button'; b.textContent = 'Match Result';
  b.addEventListener('click', () => { b.remove(); if (reopen) reopen(); else showGameOver(); });
  const pm = $('view-playmat'); if (pm) pm.appendChild(b);
}
