import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

// owner review 2026-11-08: "this Nexus gains an extra <colour> symbol" (Your Main Step) is a real Field symbol (every payment, symbol counts),
// not the summon-only SUMMON_SYMBOL it was compiled to; the card text had lost its "(Soul Core)" word
test('K-1701 26RSD09-010 The Floating Crag Link: 2 red symbols in your Main Step while your Life is 2 or less, 1 otherwise', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; G.active = P.key;
    P.spirits = []; P.nexus = []; const nx = BS.mkInst('26RSD09-010'); P.nexus = [nx];
    const red = () => BS.fieldSymbols(P).filter(a => a.includes('red')).length;
    const out = {};
    BS.setStep(BS.STEPS ? BS.STEPS.indexOf('MAIN') : 4); P.life = 5; out.mainLife5 = red();
    P.life = 2; out.mainLife2 = red();
    BS.setStep(5); out.attackLife2 = red();
    BS.setStep(4); G.active = O.key; out.oppTurn = red(); G.active = P.key;
    return out; })()`);
  const j = JSON.stringify(r);
  assert.equal(r.mainLife5, 1, j); assert.equal(r.mainLife2, 2, j); assert.equal(r.attackLife2, 1, j); assert.equal(r.oppTurn, 1, j);
});

test('K-1702 26RSD08-010 Yellow Rise Stage: the extra Yellow symbol is a Field symbol in your Main Step after a Yellow Rise Magic', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const C = BS.CARDS['26RSD08-010'].effects.find(e => e.flag === 'EXTRA_SYMBOL');
    return { flag: !!C, step: C && C.if.step, opp: C && C.if.oppTurn, summonOnly: BS.CARDS['26RSD08-010'].effects.some(e => e.flag === 'SUMMON_SYMBOL' && !e.match) }; })()`);
  assert.deepEqual(r, { flag: true, step: 'MAIN', opp: false, summonOnly: false });
});
