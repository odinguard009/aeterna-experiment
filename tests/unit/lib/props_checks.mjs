// Shared P01-P06 property checks over seeded CPU-vs-CPU matches (props.test.mjs and props_colors.test.mjs; split 2026-11-09 so each file
// stays well under the 300 s per-file test timeout on a busy runner).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simMatch } from './game.mjs';
import { caseSeeds, MASTER } from './prop.mjs';
export async function playAll(mode, runs, profiles) {
  const seeds = caseSeeds('match-' + mode, runs), out = [];
  const opt = mode === 'profiles' ? { mode: 'mirror', profiles } : { mode };
  for (const s of seeds) out.push({ ...(await simMatch(s, opt)), mode });      // sequential: parallel pages in one headless Chromium stall (seen on a 2-CPU runner)
  return out;
}
export const failing = (rs, pred) => rs.filter(r => !pred(r)).map(r => `seed ${r.seed} (${r.mode})`);
export function propChecks(results, modes) {
  for (const mode of modes) {
  test(`P01-${mode} every match ends (no stuck game)`, () => {
    assert.deepEqual(failing(results[mode], r => r.over), [], `master seed ${MASTER}`);
  });
  test(`P02-${mode} core/card/Soul Core invariants hold during the whole match`, () => {
    const bad = results[mode].filter(r => r.inv.length).map(r => `seed ${r.seed}: ${r.inv[0]}`);
    assert.deepEqual(bad, []);
  });
  test(`P03-${mode} no page errors, console errors or dialogs`, () => {
    const bad = results[mode].filter(r => r.errors.length).map(r => `seed ${r.seed}: ${r.errors[0]}`);
    assert.deepEqual(bad, []);
  });
  test(`P04-${mode} the match has a winner and the loser lost by Life 0 or an empty deck`, () => {
    assert.deepEqual(failing(results[mode], r => {
      if (r.winner !== 'player' && r.winner !== 'opponent') return false;
      const L = r.winner === 'player' ? 1 : 0;
      return r.lives[L] === 0 || r.decks[L] === 0;
    }), []);
  });
  test(`P05-${mode} matches stay within a sane length (turn <= 80)`, () => {
    assert.deepEqual(failing(results[mode], r => r.turn > 0 && r.turn <= 80), []);
  });
  test(`P06-${mode} every finished match recorded a final hash and log digest for replays`, () => {
    assert.deepEqual(failing(results[mode], r => !r.over || (r.hash != null && r.log != null)), []);
  });
}

}
