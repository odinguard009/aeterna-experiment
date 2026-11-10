// v0.228.0: bugs found by tools/effect_probe.mjs (matches of complete cards only, random legal choices)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, loadEngine } from '../../packages/engine/headless.mjs';

const FUZZ = { player: true, opponent: true };
const CASES = [{"seed": 70474, "deckA": {"26RDB01-049": 2, "BS07-004": 2, "SD25-002": 2, "SD10-001": 2, "26RCB01-010": 2, "BS19-005": 2, "26RDB01-X02": 2, "SD45-013": 2, "26RBS03-075": 2, "26RSD01-X01": 2, "BS69-X01": 2, "SD17-014": 2, "BS36-006": 2, "BS02-001": 2, "SD03-002": 2, "BS14-075": 2, "BS72-CX02": 2, "26RSD02-X01": 2, "SD59-RV003": 2, "BS15-012": 2}, "deckB": {"BS01-035": 2, "BS43-011": 2, "BS15-013": 2, "BS01-041": 2, "BS06-017": 2, "26RSD07-008": 2, "26RSD02-009": 2, "BS02-018": 2, "BS68-016": 2, "BS06-013": 2, "26RBS01-020": 2, "SD13-006": 2, "BS38-010": 2, "BS41-013": 2, "BS07-013": 2, "26RBS03-013": 2, "BS10-011": 2, "26RSD07-002": 2, "BS19-016": 2, "BS21-017": 2}}, {"seed": 70048, "deckA": {"26RBS03-022": 2, "BS19-012": 2, "BS43-092": 2, "26RSD07-014": 2, "BS01-035": 2, "BS10-015": 2, "BS44-022": 2, "SD13-007": 2, "BS04-013": 2, "BS03-123": 2, "BS01-043": 2, "BS06-022": 2, "BS05-010": 2, "SD60-RV002": 2, "BS02-095": 2, "BS21-017": 2, "26RBS03-018": 2, "BS19-016": 2, "BS09-011": 2, "BS11-011": 2}, "deckB": {"BS16-016": 2, "26RBS01-X06": 2, "26RBS01-X04": 2, "26RBS01-030": 2, "BS09-010": 2, "26RBS02-X05": 2, "BS36-014": 2, "BS02-093": 2, "BS31-014": 2, "BS26-010": 2, "BS56-018": 2, "BSC48-010": 2, "BSC22-028": 2, "BS08-070": 2, "26RBS02-077": 2, "BS37-013": 2, "26RBS03-019": 2, "26RBS03-076": 2, "BS44-016": 2, "BS08-072": 2}}];

for (const c of CASES) {
  test(`EP-${c.seed}: no invariant break after core-removing effects (Spirits are depleted before the board is shown)`, async () => {
    const r = await playHeadless({ seed: c.seed, deckA: c.deckA, deckB: c.deckB, format: 'eternal', timeoutMs: 90000, fuzz: FUZZ });
    assert.deepEqual(r.errors, []);
  });
}

test('EP-family: a card match with a single family string does not throw', () => {
  const E = loadEngine();
  const id = Object.keys(E.CARDS).find(i => (E.CARDS[i].families || []).length);
  assert.doesNotThrow(() => E.__eval(`fxMatch(CARDS[${JSON.stringify(id)}], { family: 'x' })`));
});
