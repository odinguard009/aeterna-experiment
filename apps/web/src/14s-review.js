/* ---------------------------------------------------------------------
   AFTER A LOSS (v0.262): facts of the match, turn by turn, noted from the board views. It states what happened and never
   calls a move a mistake: the game does not know a better one.
   --------------------------------------------------------------------- */
function reviewNote() {
  if (!G || !G.turnNo || G.watch || G.puzzle) return;
  const L = G.turnStats || (G.turnStats = []), p = G.p.player;
  let s = L[L.length - 1];
  if (!s || s.t !== G.turnNo) L.push(s = { t: G.turnNo, mine: G.active === 'player', atk: 0 });
  s.me = p.life; s.foe = G.p.opponent.life;
  if (s.mine) { s.atk = Math.max(s.atk, p.attacksThisTurn || 0); s.cores = p.reserve.n + (p.reserve.soul ? 1 : 0); s.ready = p.spirits.filter(x => !x.exhausted).length; s.hand = p.hand.length; }
}
/** The provable facts of a list of turn notes (turn 1 has no Attack Step; 5 is the starting Life). */
function reviewFacts(L) {
  let prev = L[0] && L[0].t === 1 ? 5 : L[0] ? L[0].me : 0, worst = null;
  for (const s of L) { const lost = prev - s.me; if (lost > 0 && (!worst || lost > worst.lost)) worst = { t: s.t, lost }; prev = s.me; }
  const mine = L.filter(s => s.mine);
  const back = worst ? mine.filter(s => s.t < worst.t).pop() : null;      // your last turn before the biggest hit
  return { from: L.length ? L[0].t : 0, worst, retry: back ? back.t : 0, idle: mine.filter(s => s.t > 1 && !s.atk && s.ready > 0).map(s => s.t), spare: mine.filter(s => s.cores >= 3).map(s => s.t) };
}
function reviewHTML(L, foe = 'CPU') {
  const f = reviewFacts(L), turns = a => (a.length ? 'turn ' + a.join(', ') : 'none');
  const rows = L.map(s => `<tr><td>${s.t}</td><td>${s.mine ? 'You' : esc(foe)}</td><td>${s.me}</td><td>${s.foe}</td><td>${s.mine ? s.atk : '–'}</td><td>${s.mine ? s.cores : '–'}</td></tr>`).join('');
  return `${f.from > 1 ? `<p class="mut">Notes start at turn ${f.from} (the match was resumed or a move taken back).</p>` : ''}
    <p>${f.worst ? `Biggest hit on you: <b>turn ${f.worst.t}</b>, ${f.worst.lost} Life.` : 'You lost no Life in the noted turns.'}</p>
    <p>Your turns with a ready Spirit and no attack: <b>${turns(f.idle)}</b>.<br>Your turns that ended with 3 or more cores in the Reserve: <b>${turns(f.spare)}</b>.</p>
    <table class="hist-table"><tr><th>Turn</th><th>Who</th><th>Your Life</th><th>${esc(foe)} Life</th><th>Your attacks</th><th>Cores left</th></tr>${rows}</table>`;
}
/** the Review button of every result dialog: only after a lost match with turn notes */
const reviewButtons = () => (G && G.winner === 'opponent' && !G.watch && G.turnStats ? [{ label: 'Review', value: 'review' }] : []);
/** Resolves 'back', 'watch' or 'retry'. port: the record of this match, for the two last buttons */
function reviewDialog(L, port, practice, foe) {
  const f = reviewFacts(L);
  return modal({ uiOnly: true, wide: true, title: 'Review', html: reviewHTML(L, foe),
    buttons: [{ label: 'Back', cls: 'primary', value: 'back' }, ...(port && f.worst ? [{ label: `Watch turn ${f.worst.t}`, value: 'watch' }] : []), ...(port && f.retry && practice ? [{ label: `Practice from turn ${f.retry}`, value: 'retry' }] : [])] });
}
async function reviewShow() {
  const f = reviewFacts(G.turnStats), h = HISTORY[HISTORY.length - 1], midSeries = typeof TAG !== 'undefined' && !!TAG && TAG.g === G && !TAG.over,      // watching would drop the running series
    port = !midSeries && G.meta && G.meta.done && h && h.port;      // only this match's record, never an older one
  const v = await reviewDialog(G.turnStats, port, true, 'CPU');
  if (v === 'retry') {
    SESSION++; clearPick(); G = null; resultBtn(false);
    if (port.format && port.format !== FORMAT) setFormat(port.format);
    retryMatch(port, f.retry); return;
  }
  if (v !== 'watch') { showGameOver(); return; }
  SESSION++; clearPick(); G = null; resultBtn(false); switchView('view-lobby');
  await replayFromRecord(port, f.worst.t);
}
