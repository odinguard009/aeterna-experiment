// Daily puzzle generator and checker (v0.262). Boards come from the start of winning turns in simulated matches; a board is kept only if
// with the opponent's Hand and Burst removed (1) the CPU, playing the seat through the player's turn loop, wins it in one turn, drawing nothing, and (2) attacking with everything does not.
//   node tools/puzzle_gen.mjs [count] [firstSeed]   -> apps/web/src/14q-puzzle-data.js
import { writeFileSync } from 'node:fs';
import { loadEngine, playHeadless } from '../packages/engine/headless.mjs';

const ENGINES = {};      // one engine per format: puzzleSetup starts a new session, and building the card pool each time is the slow part
function checker(format, player) {
  const id = format + JSON.stringify(player || 0);
  if (ENGINES[id]) return ENGINES[id];
  const E = ENGINES[id] = loadEngine({ sim: false, format: player ? player.format : format, fixtures: false });
  if (player) E.__eval(`Object.assign(SETTINGS, ${JSON.stringify(player.settings)})`);
  let acts = 0;
  E.bindHost({ name: 'puzzle', view() {}, log() {}, async decide(seat, d) {
    const rec = JSON.parse(JSON.stringify(d));
    if (E.__solver) return d.kind === 'action' && ++acts > 60 ? { type: 'end' } : E.cpuAnswer(seat, rec);      // the CPU plays the player's seat through the same intents a person sends
    if (rec.cpu) return E.cpuAnswer(seat, rec);
    return d.kind === 'action' ? { type: 'end' } : null;                      // the plain attacker answers every prompt with "skip"
  } });
  E.__reset = () => { acts = 0; };
  return E;
}
const quiet = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]);

/** why a spec is not a puzzle, or null when it is one (tests/unit/daily_puzzle.test.mjs runs this on every shipped puzzle) */
/** `player`: {format, settings} of a player whose choices differ from the defaults (the win must still be there). */
export async function puzzleProblem(pz, player) {
  const E = checker(pz.format, player), lit = JSON.stringify(pz);
  E.__solver = true; E.__reset();
  const solved = await quiet(E.__eval(`(async () => { puzzleSetup(${lit}); const p = G.p.player, n = p.deck.length; await puzzleRun(); checkInvariants(); return G.over && G.winner === 'player' && p.deck.length === n; })()`)).finally(() => { E.__solver = false; });
  if (!solved) return 'the CPU cannot win it without drawing';
  for (const dir of [1, -1]) {
    const won = await quiet(E.__eval(`(async () => { puzzleSetup(${lit}); const p = G.p.player; await applyIntent('player', { type: 'next' });
      for (const s of p.spirits.slice().sort((a, b) => ${dir} * (bpOf(a) - bpOf(b)))) if (!G.over && p.spirits.includes(s) && !s.exhausted) await applyIntent('player', { type: 'attack', uid: s.uid });
      return G.over && G.winner === 'player'; })()`));
    if (won) return 'attacking with everything already wins';
  }
  return null;
}

async function candidates(seed, format, decks) {
  let out = null;
  await playHeadless({ seed, format, deckA: decks[seed % decks.length], deckB: decks[(seed * 7 + 3) % decks.length], timeoutMs: 20000, onEngine: E => {
    out = E.__ctx.__found = [];
    // hooked on win(), not on the end of cpuTurn: the headless match returns as soon as G.over, before cpuTurn resumes
    E.__eval(`(() => { const turn = cpuTurn, end = win; let at = null;
      cpuTurn = async p => { at = { key: p.key, turn: G.turnNo, spec: exportBoard(p.key) }; await turn(p); };
      win = (key, why) => { if (!G.over && at && at.spec && at.turn > 1 && at.turn === G.turnNo && key === at.key && G.active === key) __found.push(JSON.stringify(at.spec)); end(key, why); }; })()`);
  } });
  return (out || []).map(s => JSON.parse(s));
}

if (process.argv[1] && process.argv[1].endsWith('puzzle_gen.mjs')) {
  const want = +process.argv[2] || 14, first = +process.argv[3] || 1, found = [], seen = new Set(), why = {};
  const E = loadEngine({ format: 'standard', fixtures: false });
  const decks = JSON.parse(await E.__eval(`JSON.stringify(PREBUILT.filter(d => !d.hidden && !d.missing && validateDeck(d.cards, 'standard').ok).map(d => d.id))`));
  for (let seed = first; found.length < want && seed < first + 1500; seed++) {
    for (const board of await candidates(seed, 'standard', decks)) {
      board.players.opponent.hand = []; delete board.players.opponent.burst;
      for (const side of Object.values(board.players)) side.deck = side.deck.slice(0, 5);      // page size budget: the rest of a deck plays no part in one turn (the proof runs on this board)
      const pz = { id: 'p' + seed, format: 'standard', seed, board };
      let bad; try { bad = await puzzleProblem(pz); } catch (e) { bad = 'error: ' + e.message.slice(0, 80); }
      why[bad || 'kept'] = (why[bad || 'kept'] || 0) + 1;
      const key = JSON.stringify([board.players.player.spirits.map(x => x.id), board.players.opponent.spirits.map(x => x.id)]);
      if (!bad && !seen.has(key) && board.players.opponent.spirits.length >= 1) { seen.add(key); found.push(pz); console.log('kept', pz.id, found.length, '/', want); }
    }
    if (seed % 50 === 0) console.log('seed', seed, JSON.stringify(why));
  }
  console.log(JSON.stringify(why));
  writeFileSync(new URL('../apps/web/src/14q-puzzle-data.js', import.meta.url), '/* generated by tools/puzzle_gen.mjs - do not edit; each entry is re-proved by tests/unit/daily_puzzle.test.mjs */\nconst PUZZLES = [\n' + found.map(p => '  ' + JSON.stringify(p) + ',\n').join('') + '];\n');
  process.exit(0);
}
