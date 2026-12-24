/* ---------------------------------------------------------------------
   RESULT SCREEN (owner review 2026-11-08 (b), item 7; Aegis layout, Aeterna style)
   VICTORY / DEFEAT / DRAW / MATCH OVER, the reason (the last log line), both decks with their Key Card, stat tiles from the real game
   state only (turns, Life left on both sides, cards left in each Deck, cards in each Trash), and the actions: Rematch, Change Deck,
   Main Menu, Your Deck, Opponent's Deck, View Board (closes it; a button on the board reopens it), Save Replay, Copy Log.
   The online result (13i-online.js onlineOver) keeps its short dialog: the online client holds no full board state to count from.
   --------------------------------------------------------------------- */
function sideIds(p) {                                    // every card of one side in this match (its whole deck), one entry per copy
  const L = [].concat(p.deck, p.hand, p.trash, fieldList(p), p.soulState || [], p.removed || [], p.burst ? [p.burst] : [], p.mirage ? [p.mirage] : []);
  const out = []; for (const x of L) { if (!x) continue; out.push(x.id); for (const u of x.under || []) out.push(u.id); if (x.brave) out.push(x.brave.id); }
  return out.filter(id => CARDS[id] && !CARDS[id].token);
}
function deckTileHTML(label, name, key) {
  const k = key && CARDS[key];
  return `<div class="rs-deck"><span class="rs-dk-art">${k ? cardFaceHTML(k, false) : ''}</span><span class="rs-dk-tx"><small>${esc(label)}</small><b>${esc(name || '—')}</b></span></div>`;
}
function resultHTML() {
  const P = G.p.player, O = G.p.opponent, W = !!G.watch, draw = !G.winner, won = G.winner === 'player';
  const big = W ? 'MATCH OVER' : draw ? 'DRAW' : won ? 'VICTORY' : 'DEFEAT';
  const pk = randOf() != null ? P.keySpirit : typeof keyOfDeck === 'function' && typeof PLAYER_DECK !== 'undefined' && SLOTS[ACTIVE_SLOT] ? keyOfDeck(PLAYER_DECK, SLOTS[ACTIVE_SLOT].key) : null;
  const tile = (n, l) => `<div class="rs-tile"><b>${n}</b><small>${esc(l)}</small></div>`;
  return `<div class="rs ${W ? 'watch' : draw ? 'draw' : won ? 'win' : 'lose'}">
    <div class="rs-sub">Match complete</div><div class="rs-big">${big}</div><div class="rs-why">${esc(G.last || '')}</div>
    <div class="rs-decks">${deckTileHTML(W ? 'Player deck' : 'Your deck', G.meta ? G.meta.you : '', pk)}<span class="rs-vs">VS</span>${deckTileHTML("Opponent's deck", G.meta ? G.meta.cpu : '', typeof CPU_KEY !== 'undefined' ? CPU_KEY : null)}</div>
    <div class="rs-tiles">${tile(G.turnNo, 'Turns')}${tile(P.life, W ? 'Player Life' : 'Your Life')}${tile(O.life, 'Opp. Life')}${tile(P.deck.length, W ? 'Player Deck' : 'Your Deck')}${tile(P.trash.length, W ? 'Player Trash' : 'Your Trash')}</div>
  </div>`;
}
const randOf = () => G.meta && G.meta.rand != null ? G.meta.rand : G.rand;      // undefined: not a Random Legal Deck match
const sameDeck = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(id => a[id] === b[id]);
function deckOfMatchHTML(p) {
  const counts = {}; for (const id of sideIds(p)) counts[id] = (counts[id] || 0) + 1;
  const ids = Object.keys(counts).sort((a, b) => (CARDS[a].cost || 0) - (CARDS[b].cost || 0) || CARDS[a].name.localeCompare(CARDS[b].name));
  return `<p class="rs-dl-n">${sideIds(p).length} cards</p>` + cardStripHTML(ids, '');
}
function showGameOver() {
  if (!G) return;
  if (G.puzzle) return puzzleOver();
  if (typeof runOver === 'function') { const t = runOver(); if (t) return t; }      // a stage of a Run
  if (typeof tagOver === 'function') { const t = tagOver(); if (t) return t; }
  if (typeof gauntletOver === 'function') { const t = gauntletOver(); if (t) return t; }      // a game of a Tag Battle: score and next game
  const W = !!G.watch, won = G.winner === 'player', draw = !G.winner;
  const hk = HISTORY.length - 1;
  const rid = randOf(), rd = rid ? PREBUILT.find(d => d.id === rid) : null;      // your own random deck is already in your list
  const have = !!rd && SLOTS.some((s, i) => sameDeck(dkCards(i), cleanDeck(rd.cards)));
  return modal({
    uiOnly: true, wide: true,
    title: W ? '🏁 MATCH OVER' : draw ? '🏁 MATCH OVER · DRAW' : won ? '🏆 VICTORY' : '💀 DEFEAT', html: resultHTML(),
    buttons: [{ label: W ? 'Watch Again' : 'Rematch', cls: 'primary', value: 'again' }, { label: 'Change Deck', value: 'deck' }, { label: 'Main Menu', value: 'lobby' },
      ...(rd ? [{ label: have ? 'In Your Decks \u2713' : 'Copy to My Decks', value: 'dk-copy', dis: have }] : []),
      ...reviewButtons(),
      { label: W ? "Player's Deck" : 'Your Deck', value: 'dk-you', cls: 'rs-sec' }, { label: "Opponent's Deck", value: 'dk-cpu', cls: 'rs-sec' }, { label: 'View Board', value: 'board', cls: 'rs-sec' },
      { label: 'Save Replay', value: 'replay', cls: 'rs-sec', dis: !(G.meta && G.meta.done && HISTORY[hk] && HISTORY[hk].port) }, { label: 'Copy Log', value: 'log', cls: 'rs-sec' }, { label: 'Report', value: 'report', cls: 'rs-sec' }]
  }).then(async v => {
    if (v === 'again') {
      resultBtn(false);
      if (rid != null) startRandomDeck(W, { id: rid, name: rd ? rd.name : G.meta ? G.meta.you : 'Random deck', cards: G.rec.deckA, key: G.p.player.keySpirit });
      else startNewGame(W ? { watch: true } : undefined);
    }
    else if (v === 'dk-copy') { if (dkFree() < 0) await dkFullMsg(); else dkNewSlot(rd.name, rd.cards, true, rd.key); showGameOver(); }
    else if (v === 'lobby' || v === 'deck') { SESSION++; clearPick(); G = null; resultBtn(false); switchView(v === 'deck' ? 'view-decks' : 'view-lobby'); }
    else if (v === 'dk-you' || v === 'dk-cpu') { await uiInfo(v === 'dk-you' ? (W ? "Player's deck" : 'Your deck') : "Opponent's deck", deckOfMatchHTML(v === 'dk-you' ? G.p.player : G.p.opponent)); showGameOver(); }
    else if (v === 'review') await reviewShow();
    else if (v === 'replay') { replaySave(hk); showGameOver(); }
    else if (v === 'report') { reportOpen(); showGameOver(); }
    else if (v === 'log') { try { await navigator.clipboard.writeText(G.history.join('\n')); } catch (e) { /* clipboard blocked */ } showGameOver(); }
    else resultBtn(true);                              // View Board or the close button: the final board stays, a button reopens this screen
  });
}
function resultBtn(on) {
  const old = $('rs-reopen'); if (old) old.remove();
  if (!on || !G || !G.over) return;
  const b = document.createElement('button'); b.id = 'rs-reopen'; b.className = 'modal-btn primary'; b.type = 'button'; b.textContent = 'Match Result';
  b.addEventListener('click', () => { b.remove(); showGameOver(); });
  const pm = $('view-playmat'); if (pm) pm.appendChild(b);
}
