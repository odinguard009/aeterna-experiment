// "until your next Start Step, the effects of every opposing (Cost N or less) Nexus can't activate": every effect, not only the activated ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine();
const count = lock => (E.testSetup(), JSON.parse(E.__eval(`(function(){ const id = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].cost <= 4 && (CARDS[k].effects || []).some(e => e.trigger === 'STATIC'));
  const n = mkInst(id); n.cores = 0; G.p.opponent.nexus.push(n); G.p.player.nexusLockLe = ${lock}; return JSON.stringify(fxEntries(n).length); })()`)));

test('a locked opposing Nexus has no effects, its static ones included', () => { assert.equal(count(4), 0); });
test('a Nexus above the cost limit, or with no lock, keeps its effects', () => { assert.ok(count(-1) > 0); assert.ok(count(null) > 0); });
test('the "this turn" lock (BS75-081) silences a Nexus for that turn only', () => {
  E.testSetup();
  const r = JSON.parse(E.__eval(`(function(){ const id = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && (CARDS[k].effects || []).some(e => e.trigger === 'STATIC'));
    const n = mkInst(id); G.p.opponent.nexus.push(n); const P = G.p.player;
    FX_ACTIONS.OPP_FX_LOCK_TURN.run({ p: P, opp: G.p.opponent, src: mkInst(id), ctx: {} }, {});
    const now = fxEntries(n).length; G.turnNo++; return JSON.stringify([now, fxEntries(n).length]); })()`));
  assert.equal(r[0], 0); assert.ok(r[1] > 0);
});
