// v0.262 daily puzzle: every shipped board is re-proved (the CPU wins it in one turn without drawing; attacking with everything does not),
// reloads to the same board, and a turn that ends without the win counts as failed without the opponent ever playing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEngine } from '../../packages/engine/headless.mjs';
import { puzzleProblem } from '../../tools/puzzle_gen.mjs';

const data = readFileSync(new URL('../../apps/web/src/14q-puzzle-data.js', import.meta.url), 'utf8');
const PUZZLES = new Function(data + ';return PUZZLES;')();

function engine(answer) {
  const E = loadEngine({ sim: false, format: 'standard' });
  E.bindHost({ name: 'test', view() {}, log() {}, async decide(seat, d) { return d.cpu ? E.cpuAnswer(seat, d) : answer(d); } });
  return E;
}

test('there is a month of puzzles with distinct ids', () => {
  assert.ok(PUZZLES.length >= 30);
  assert.equal(new Set(PUZZLES.map(p => p.id)).size, PUZZLES.length);
});

test('every puzzle reloads to the same board', () => {
  const E = engine(() => null);
  for (const pz of PUZZLES) {
    const back = JSON.parse(E.__eval(`puzzleSetup(${JSON.stringify(pz)}); checkInvariants(); JSON.stringify(exportBoard('player'))`));
    assert.deepEqual(back.players, pz.board.players, pz.id);
  }
});

test('every puzzle can be won this turn and not by attacking with everything', async () => {
  for (const pz of PUZZLES) assert.equal(await puzzleProblem(pz), null, pz.id);
});

test('the win is there whatever the player chose in the match setup', async () => {
  const player = { format: 'eternal', settings: { cpuProfile: 'defensive', cpuRandom: true, cpuLevel: 'hard' } };
  for (const pz of PUZZLES) assert.equal(await puzzleProblem(pz, player), null, pz.id);
});

test('the CPU style, strength and Key Card do not come from the player settings', () => {
  const E = engine(() => null);
  E.__eval(`Object.assign(SETTINGS, { cpuProfile: 'defensive', cpuLevel: 'hard' }); THINK = 2`);
  const got = JSON.parse(E.__eval(`puzzleSetup(${JSON.stringify(PUZZLES[0])}); JSON.stringify([cpuProfileName(G.p.opponent), G.lvl, THINK, G.format])`));
  assert.deepEqual(got, ['balanced', 'normal', 1, 'standard']);
});

test('a board whose opponent cannot be beaten is rejected', async () => {
  const pz = structuredClone(PUZZLES[0]); pz.board.players.opponent.life = 40;
  assert.equal(await puzzleProblem(pz), 'the CPU cannot win it without drawing');
});

test('ending the turn without the win fails the puzzle and the opponent never plays', async () => {
  const E = engine(d => (d.kind === 'action' ? { type: 'end' } : null));
  const out = JSON.parse(await E.__eval(`(async () => { puzzleSetup(${JSON.stringify(PUZZLES[0])}); const turn = G.turnNo; await puzzleRun(); return JSON.stringify({ over: G.over, winner: G.winner, same: G.turnNo === turn, rec: !!G.prec, meta: !!G.meta }); })()`));
  assert.deepEqual(out, { over: true, winner: 'opponent', same: true, rec: false, meta: false });
});
