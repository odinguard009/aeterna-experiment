/* ---------------------------------------------------------------------
   v0.228.0 (CrossOver gap plan, D9): TAG BATTLE, a best-of-3 match with two decks per side against the CPU (Play page > Tag Battle).
   Rules (Aeterna's own format, the same idea as the console game): first to 2 game wins; a side may not use a deck it has already won with;
   the loser of a game goes first in the next; a draw does not count and the game is replayed. Both decks must be legal and the two together
   may hold at most 3 copies of one card name and must not use the same Contract card. The CPU gets two different decks. Each game is a normal
   match (history, replay and the Key Card work as always); this layer only keeps the score and picks the decks.
   --------------------------------------------------------------------- */
let TAG_SEL = [];            // the two Play-page deck slots chosen for a Tag Battle (first = deck A)
/** @type {any} */
let TAG = null;              // { slots:[a,b], cpu:[{deck,key,name} x2], wins:{you,cpu}, won:{you:[],cpu:[]}, game, last, cur, counted, over }
/** why two decks cannot be used together (a list; empty = fine) */
function tagCheck(d1, d2, format = FORMAT) {
  const out = [], n = {}, room = {};
  for (const d of [d1, d2]) for (const id of Object.keys(d || {})) n[id] = (n[id] || 0) + d[id];
  const byName = {};
  for (const id of Object.keys(n)) { const c = CARDS[id]; if (!c) continue; byName[c.name] = (byName[c.name] || 0) + n[id]; room[c.name] = Math.max(room[c.name] || 3, copyRoom(id)); }
  for (const nm of Object.keys(byName)) if (byName[nm] > room[nm]) out.push(`Together the two decks have ${byName[nm]} copies of ${nm} (at most ${room[nm]}).`);
  const ct = d => Object.keys(d || {}).filter(id => CARDS[id] && CARDS[id].contract);
  const c1 = ct(d1), c2 = ct(d2); if (c1.some(id => c2.includes(id))) out.push('The two decks use the same Contract card.');
  for (const [i, d] of [d1, d2].entries()) { const v = validateDeck(d, format); if (!v.ok) out.push(`Deck ${i + 1} is not legal: ${errSummary(v)}`); }
  return out;
}
function tagToggle(i) { const k = TAG_SEL.indexOf(i); if (k >= 0) TAG_SEL.splice(k, 1); else { if (TAG_SEL.length >= 2) TAG_SEL.shift(); TAG_SEL.push(i); } }
async function tagStart() {
  if (TAG_SEL.length !== 2) { await info('Tag Battle', 'Pick two decks on this page (tap two deck tiles), then press Start.'); return; }
  const [a, b] = TAG_SEL, bad = tagCheck(SLOTS[a].cards, SLOTS[b].cards);
  if (bad.length) { await info('Tag Battle: the decks do not fit', bad.map(esc).join('<br>')); return; }
  const pick = () => { const d = cpuDeckFor(FORMAT); return { deck: Object.assign({}, d), key: CPU_KEY, name: CPU_DECK_NAME }; };
  const c1 = pick(); let c2 = pick(); for (let t = 0; t < 8 && c2.name === c1.name; t++) c2 = pick();
  TAG = { slots: [a, b], cpu: [c1, c2], wins: { you: 0, cpu: 0 }, won: { you: [], cpu: [] }, game: 0, last: null, cur: null, counted: null, over: false };
  tagNext();
}
async function tagNext() {
  const T = TAG; if (!T || T.over) return;
  const ok = [0, 1].filter(i => !T.won.you.includes(i)), okC = [0, 1].filter(i => !T.won.cpu.includes(i));
  let mine = ok[0]; if (ok.length > 1) {
    const v = await modal({ uiOnly: true, title: `Tag Battle · Game ${T.game + 1}`, html: `<p>Score ${T.wins.you} – ${T.wins.cpu}. Choose your deck for this game.</p>`,
      buttons: [0, 1].map(i => ({ label: SLOTS[T.slots[i]].name, cls: 'blue', value: i })) });
    mine = v == null ? 0 : v;
  }
  const cp = okC[T.game % okC.length], cpu = T.cpu[cp], slot = SLOTS[T.slots[mine]];
  CPU_KEY = cpu.key; T.game++; T.cur = { you: mine, cpu: cp }; T.counted = null;
  const first = T.last === 'you' ? 'cpu' : T.last === 'cpu' ? 'me' : 'coin';      // the loser of the last game goes first
  const run = startNewGame({ deckA: Object.assign({}, slot.cards), keyA: slot.key || null, deckB: Object.assign({}, cpu.deck), keyB: cpu.key || null, first });
  T.g = G;      // startNewGame sets G before its first wait and then runs until the game is over, so it is not awaited here
  if (G && G.meta) { G.meta.you = `${slot.name} · Tag ${T.game}`; G.meta.cpu = cpu.name; }
  run.catch(() => { /* the match was closed (leave, new match): nothing to finish */ });
}
/** the result screen of a game that belongs to a Tag Battle: score, next game or match result; null when the game is a normal one */
function tagOver() {
  const T = TAG; if (!T || !G || T.g !== G || !G.over) return null;
  if (T.counted !== G) {
    T.counted = G;
    if (G.winner === 'player') { T.wins.you++; T.won.you.push(T.cur.you); T.last = 'cpu'; }
    else if (G.winner === 'opponent') { T.wins.cpu++; T.won.cpu.push(T.cur.cpu); T.last = 'you'; }
    else { T.last = null; T.game--; }                     // a draw does not count: the game is replayed
    if (T.wins.you >= 2 || T.wins.cpu >= 2 || T.game >= 5) { T.over = true; if (T.wins.you > T.wins.cpu) statsFlag('', true); }
  }
  const won = T.wins.you > T.wins.cpu, line = `Score ${T.wins.you} – ${T.wins.cpu}`;
  const gameWord = G.winner === 'player' ? 'You won this game.' : G.winner === 'opponent' ? 'The CPU won this game.' : 'This game was a draw and will be replayed.';
  return modal({ uiOnly: true, title: T.over ? (won ? '🏆 TAG BATTLE WON' : T.wins.you === T.wins.cpu ? '🏁 TAG BATTLE · DRAW' : '💀 TAG BATTLE LOST') : `Tag Battle · ${line}`,
    html: `<p>${gameWord}</p><p><b>${line}</b>${T.over ? '' : ' · first to 2 wins'}</p>${T.over ? '' : '<p>A deck that has won cannot be used again by the same side.</p>'}`,
    buttons: T.over ? [{ label: 'Play Again', cls: 'primary', value: 'again' }, { label: 'Main Menu', value: 'lobby' }, { label: 'View Board', value: 'board' }, ...reviewButtons()]
      : [{ label: `Game ${T.game + 1}`, cls: 'primary', value: 'next' }, { label: 'Leave Match', value: 'lobby' }, { label: 'View Board', value: 'board' }, ...reviewButtons()] }).then(v => {
    if (v === 'review') reviewShow();
    else if (v === 'next') { resultBtn(false); tagNext(); }
    else if (v === 'again') { resultBtn(false); const s = T.slots.slice(); TAG = null; TAG_SEL = s; tagStart(); }
    else if (v === 'lobby') { TAG = null; SESSION++; clearPick(); G = null; resultBtn(false); switchView('view-lobby'); }
    else resultBtn(true);
  });
}
