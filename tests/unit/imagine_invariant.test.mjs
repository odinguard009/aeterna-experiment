// Imagine Brave on both sides is ONE card held by two hosts. The card-count invariant counted it twice ("Card mismatch ... 41 vs 40"), which the
// weekly effect probe reported as 26 failing matches (issue 28). Seed 70004 of the probe is replayed as the positive case; a card that really
// appears twice must still be caught (negative case).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';
import { openGame, closeBrowser } from './lib/node_board.mjs';

const DECKS = {"deckA": {"BS01-017": 2, "P20-08": 2, "BSC19-013": 2, "SD01-004": 2, "BS02-007": 2, "SD42-003": 2, "26RCB01-002": 2, "SD18-004": 2, "26RSD01-001": 2, "BS01-009": 2, "BS35-003": 2, "BS32-003": 2, "BS10-005": 2, "BS37-006": 2, "BS06-091": 2, "BS60-005": 2, "BSC42-001": 2, "BS32-001": 2, "BS01-098": 2, "26RCB01-010": 2}, "deckB": {"26RBS01-010": 2, "26RSD01-003": 2, "BS30-003": 2, "SD42-001": 2, "SD64-RV002": 2, "SD56-RV002": 2, "BSC25-X04": 2, "26RSD09-012": 2, "SD29-003": 2, "BS40-RV001": 2, "BS19-002": 2, "BS74-009": 2, "BS27-004": 2, "26RBS01-002": 2, "BS37-004": 2, "CB01-004": 2, "BS11-061": 2, "26RSD01-013": 2, "26RBS03-X01": 2, "26RBS02-074": 2}};
after(closeBrowser);
test('IV1 probe seed 70004 (Flame Demon-God combined on both sides) plays with no invariant error', async () => {
  const r = await playHeadless({ seed: 70004, deckA: DECKS.deckA, deckB: DECKS.deckB, timeoutMs: 60000, fuzz: { player: true, opponent: true } });
  assert.deepEqual(r.errors, []);
});
test('IV1n a card that really exists twice is still caught by the card-count invariant', async () => {
  const g = await openGame('');
  const r = await g.page.evaluate(`(() => { BS.testSetup(); const run = () => { try { BS.checkInvariants(); return 'ok'; } catch (e) { return e.message; } };
    for (let i = 0; i < 4; i++) { const m = /for (Sim [AB]|\\S+): (\\d+) vs/.exec(run()); if (!m) break; for (const k of ['player', 'opponent']) if (BS.G.p[k].name === m[1]) BS.G.p[k].deckSize = Number(m[2]); }
    const ok = run(); BS.G.p.player.hand.push(BS.mkInst(Object.keys(BS.CARDS)[0])); return { ok, bad: run().slice(0, 13) }; })()`);
  await g.page.close();
  assert.deepEqual(r, { ok: 'ok', bad: 'Card mismatch' });
});
