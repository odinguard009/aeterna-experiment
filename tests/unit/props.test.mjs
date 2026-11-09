// Property tests over seeded CPU-vs-CPU matches (the fast-check role): every property must hold for every generated seed.
// A failure prints the seed; rerun just that case with  PROP_ONLY=<seed> node --test tests/unit/props.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { simMatch, openGame, closeBrowser } from './lib/game.mjs';
import { forAll } from './lib/prop.mjs';
import { playAll, propChecks } from './lib/props_checks.mjs';

const RUNS = Number(process.env.PROP_RUNS || 10);
const results = {};
const PROFILES = { player: 'aggressive', opponent: 'defensive' };      // v0.32: weight profiles play each other
before(async () => { results.white = await playAll('white', RUNS); results.mirror = await playAll('mirror', RUNS); results.profiles = await playAll('profiles', Math.max(4, Math.ceil(RUNS / 2)), PROFILES); });
after(async () => { await closeBrowser(); });

propChecks(results, ['white', 'mirror', 'profiles']);      // blue / purple decks: props_colors.test.mjs

test('P07 determinism: the same seed and decks give exactly the same match', async () => {
  await forAll('determinism', 4, async seed => {
    const a = await simMatch(seed), b = await simMatch(seed);
    if (a.hash !== b.hash || a.log !== b.log || a.turn !== b.turn || a.winner !== b.winner) return `differs: ${a.turn}/${a.winner} vs ${b.turn}/${b.winner}`;
  });
});
test('P08 replay: BS.runReplay(lastReplay) reproduces the recorded match', async () => {
  await forAll('replay', 3, async seed => {
    const a = await simMatch(seed, { keepPage: true });
    try {
      const r = await a.page.evaluate(rec => BS.runReplay(rec, { timeoutMs: 60000 }), a.replay);
      if (!r.ok || !r.same) return `replay ok=${r.ok} same=${r.same} ${r.reason}`;
    } finally { await a.page.close(); }
  });
});
test('P09 the first player is decided by the seed and both players can go first', () => {
  const all = results.white.concat(results.mirror);
  assert.ok(all.length >= 4);
  const firsts = new Set(all.map(r => r.firstPlayer));
  assert.ok(firsts.size === 2 || all.length < 6, `only ${[...firsts]} ever went first`);
});
test('P10 both sides win at least once across the mirror matches (no side bias in the engine)', () => {
  const w = new Set(results.mirror.map(r => r.winner));
  assert.ok(w.size === 2 || results.mirror.length < 8, `only ${[...w]} won ${results.mirror.length} mirror matches`);
});
test('P11 a normal (non-sim) page load starts no match by itself', async () => {
  const { page, errors } = await openGame('');
  try {
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => !!(BS.G && BS.G.rec)), false);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
test('P12 profiles: aggressive vs defensive matches last 3+ turns and both win at least once over enough seeds', () => {
  const rs = results.profiles;
  assert.ok(rs.every(r => r.turn >= 3), rs.map(r => r.turn).join(','));
  const w = new Set(rs.map(r => r.winner));
  assert.ok(w.size === 2 || rs.length < 8, `only ${[...w]} won ${rs.length} profile matches`);
});
