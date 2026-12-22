// RA-PENDING-REF (decided 2026-12-22): a destroyed card that waits for its own When Destroyed effect is not a Spirit "you control"
// for that effect's "for each". The manual's waiting-state note only says other effects can still reference it (SJP:faq.states);
// no ruling says it counts as controlled. BS16-040 "For each Magician family Spirit you control, draw a card."
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
const drawn = async others => {
  E.testSetup();
  E.bindHost({ name: 't', view() {}, log() {}, hold() { return null; }, async decide() { return null; } });
  return JSON.parse(await E.__eval(`(async function(){
    const P = G.p.player;
    const put = () => { const s = mkInst('BS16-040'); s.cores = 3; P.spirits.push(s); return s; };
    P.deck = Array.from({ length: 10 }, () => mkInst('BS16-040')); P.deckSize = 10;
    const me = put(); for (let i = 0; i < ${others}; i++) put();
    const h = P.hand.length; removeSpirit(P, me, 'destroyed', true); await flushBursts();
    return JSON.stringify(P.hand.length - h); })()`));
};

test('the destroyed Spirit does not count itself', async () => { assert.equal(await drawn(0), 0); });
test('every other Magician still on the Field counts', async () => { assert.equal(await drawn(2), 2); });
