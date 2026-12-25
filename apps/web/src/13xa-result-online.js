/* ---------------------------------------------------------------------
   ONLINE RESULT (owner review 2026-12-25): the same result screen as against the CPU (13x-result.js), filled from the last board, and from the match record
   the server sends to the two players with the result (both decks, replay). A watcher gets neither. A match that ended because somebody left has no replay.
   --------------------------------------------------------------------- */
const deckNameOf = cards => { const s = SLOTS.find((x, i) => sameDeck(dkCards(i), cards)), d = PREBUILT.find(x => sameDeck(cleanDeck(x.cards), cards)); return s ? s.name : d ? d.name : ''; };
/** Turn notes of an online match for Review (the offline ones: 14s-review.js reviewNote). atk counts your attacks from the cues. */
function onlineNote(f, cues) {
  if (!f.t || ON.look) return;
  const L = ON.notes || (ON.notes = []), p = f.p.player; let s = L[L.length - 1];
  if (!s || s.t !== f.t) L.push(s = { t: f.t, mine: f.a === 'player', atk: 0 });
  s.me = p.life; s.foe = f.p.opponent.life;
  if (s.mine) { s.atk += cues.filter(c => c.type === 'attack' && !c.blk && c.side === onlineMe()).length; s.cores = p.res + p.rs; s.ready = p.spirits.filter(x => !x.x).length; s.hand = Array.isArray(p.hand) ? p.hand.length : p.hand; }
}
function onlineResultData(s) {
  const f = ON.frame, P = f.p.player, O = f.p.opponent, W = ON.look, me = onlineMe(), r = W ? null : s.record, foe = me === 'player' ? 'opponent' : 'player', side = k => r && (k === 'player' ? r.deckA : r.deckB);
  const key = k => { const c = side(k); return c ? (k === 'player' ? r.keyA : r.keyB) || keyOfDeck(c) : null; }, name = k => (side(k) && deckNameOf(side(k))) || '';
  const won = s.winner === me, other = ON.pvp ? onlineWho(foe) : '';
  const why = s.forfeit ? (W ? `${onlineWho(s.winner)} won: the other player left.` : won ? 'Your opponent left the match.' : 'You were away too long.') : (f.log || []).filter(l => / wins?:/.test(l)).pop() || f.last || '';
  return { W, won, draw: !s.winner, why, you: W ? onlineWho('player') : name(me), foe: W ? onlineWho('opponent') : name(foe) || other || 'Bot', youKey: key(me), foeKey: key(foe),
    decks: r ? [side(me), side(foe)] : null, port: r && !s.forfeit ? r : null, turn: f.t || s.turn || 0, tiles: [P.life, O.life, P.deck, P.trash.length] };
}
function onlineLeft(view) { resultBtn(false); onlineDisconnect(); switchView(view); }
async function onlineOver(summary) {
  const o = ON, s = summary || {}; if (!ON.frame) { onlineLeft('view-online'); return; }
  const pvp = ON.pvp, room = ON.room, seat = onlineMe(), d = onlineResultData(s), again = !d.W && !s.forfeit, notes = ON.notes || [];
  const list = (title, cards) => uiInfo(title, deckListHTML(Object.keys(cards).flatMap(id => Array(cards[id]).fill(id))));
  for (;;) {
    const bo = ON.series, done = bo && Math.max(bo.player, bo.opponent) > 1, line = bo ? (done ? 'Best of 3 decided, ' : 'Best of 3, ') + onlineScore() : '';
    setTimeout(resultFit, 0);
    const v = await modal({ uiOnly: true, wide: true, title: d.W ? '🏁 MATCH OVER' : d.draw ? '🏁 MATCH OVER · DRAW' : d.won ? '🏆 VICTORY' : '💀 DEFEAT', html: resultHTML(line ? Object.assign({}, d, { why: `${line}. ${d.why}` }) : d),
      buttons: [again ? { label: bo && !done ? 'Next Game' : 'Rematch', cls: 'primary', value: 'again' } : { label: 'Online Lobby', cls: 'primary', value: 'online' }, { label: 'Change Deck', value: 'deck' }, { label: 'Main Menu', value: 'lobby' }, ...rsRows([
        ...(d.decks ? [{ label: 'Your Deck', value: 'dk-you' }, { label: 'Opp. Deck', value: 'dk-foe' }] : []), { label: 'View Board', value: 'board' },
        ...(d.W ? [] : [{ label: 'Save Replay', value: 'replay', dis: !d.port }]), { label: 'Copy Log', value: 'log' }, ...(d.W ? [] : [{ label: 'Report', value: 'report' }]),
        ...(!d.W && !d.won && !d.draw && notes.length ? [{ label: 'Review', value: 'review' }] : []), ...(again ? [{ label: 'Online Lobby', value: 'online' }] : [])])] });
    if (ON !== o) return;
    if (v === 'again') { onlineLeft('view-online'); onlineStart(pvp ? onlineNextRoom(room) : undefined, pvp ? { pvp: true, seat } : undefined); return; }
    if (v === 'online' || v === 'deck' || v === 'lobby') { onlineLeft({ online: 'view-online', deck: 'view-decks', lobby: 'view-lobby' }[v]); return; }
    if (v === 'dk-you') await list('Your deck', d.decks[0]);
    else if (v === 'dk-foe') await list("Opponent's deck", d.decks[1]);
    else if (v === 'replay') downloadText(`aeterna-online-${d.port.seed}.json`, JSON.stringify(Object.assign({ seat }, d.port)));
    else if (v === 'log') { try { await navigator.clipboard.writeText((ON.frame.log || []).join('\n')); } catch (e) { /* clipboard blocked */ } }
    else if (v === 'review') { const w = await reviewDialog(notes, d.port, false, ON.pvp ? 'Opp.' : 'Bot'); if (w === 'watch') { onlineLeft('view-online'); await replayFromRecord(d.port, reviewFacts(notes).worst.t, seat); return; } }
    else { if (v === 'report') { ON.report = d.port || { online: true, decks: d.decks }; reportOpen(); } resultBtn(true, () => { if (ON === o) onlineOver(summary); }); return; }      // View Board or the close button: the last board stays
    if (ON !== o) return;
  }
}
/** The Report file of an online match: the bug form asks for it while the result or its board is open. */
function onlineReport(note, device) {
  const f = ON.frame; if (!f || !ON.over) return null;
  return { v: 1, kind: 'aeterna-report', build: VERSION, format: FORMAT, online: true, seat: onlineMe(), device: device || {}, note: String(note || '').slice(0, 1000), over: true, turn: f.t, step: f.sn || '', log: (f.log || []).slice(-30), board: Object.assign({}, f, { log: undefined }), port: ON.report && ON.report.v === 2 ? ON.report : null };
}
