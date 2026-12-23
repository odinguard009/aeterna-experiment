/* ---------------------------------------------------------------------
   DAILY PUZZLE (v0.262): "win this turn". The board and the turn loop are in the engine (15d-puzzle.js), the boards in
   14q-puzzle-data.js. One puzzle per local date; nothing goes to the match history, statistics or the resume slot.
   --------------------------------------------------------------------- */
const PUZZLE_KEY = 'aeterna.puzzle.v1';
const puzzleDay = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
const puzzleToday = (day = puzzleDay()) => PUZZLES[day % PUZZLES.length];
function puzzleLoad() { try { const o = JSON.parse(localStorage.getItem(PUZZLE_KEY)); return { solved: o && typeof o.solved === 'object' && o.solved ? o.solved : {} }; } catch (e) { return { solved: {} }; } }
function puzzleSave(o) { try { localStorage.setItem(PUZZLE_KEY, JSON.stringify(o)); } catch (e) { /* blocked: this visit only */ } }
let PUZZLE_DAY = 0;      // the date the running puzzle was opened for (a solve after midnight still counts for it)
function puzzleStart(day = puzzleDay()) {
  clearPick(); closeModal(null); resultBtn(false);
  PUZZLE_DAY = day; puzzleSetup(puzzleToday(day));
  switchView('view-playmat'); render();
  log('Daily puzzle: win this turn. The CPU has no cards in hand and no set Burst. Undo restarts the puzzle.');
  puzzleRun();
}
function puzzleOver() {
  if (!G.puzzle) return null;
  const won = G.winner === 'player', day = PUZZLE_DAY, st = puzzleLoad();
  if (won && !st.solved[day]) { st.solved[day] = 1; puzzleSave(st); }
  return modal({
    uiOnly: true, title: won ? '🏆 PUZZLE SOLVED' : '💀 NOT SOLVED', html: won ? 'You found the winning turn. A new puzzle comes tomorrow.' : 'The CPU survived. Try another order: what you cast, and who attacks first.',
    buttons: [{ label: won ? 'Play Again' : 'Retry', cls: 'primary', value: 'again' }, { label: 'Main Menu', value: 'lobby' }, { label: 'View Board', value: 'board' }]
  }).then(v => {
    if (v === 'again') puzzleStart(day);
    else if (v === 'lobby') { SESSION++; clearPick(); G = null; resultBtn(false); switchView('view-lobby'); }
    else resultBtn(true);
  });
}
function puzzleHTML() {
  const st = puzzleLoad(), n = Object.keys(st.solved).length;
  return `<p class="sub" style="margin:0">Win in one turn from a set board. ${st.solved[puzzleDay()] ? '<b>Today\'s puzzle: solved.</b>' : 'Today\'s puzzle is waiting.'} Solved so far: <b>${n}</b>. Puzzles repeat after ${PUZZLES.length} days.</p>`;
}
