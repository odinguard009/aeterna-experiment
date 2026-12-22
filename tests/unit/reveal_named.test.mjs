// I1/I2: "reveal N cards, add the named cards, send the rest away" completed on 2026-12-22 (BS49/BS51/CB26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
/* summon-effect of `id` with `top` (card names, or '' for any unrelated card) on the Deck; the human takes the first offered card */
const reveal = async (id, top) => {
  E.testSetup();
  E.bindHost({ name: 't', view() {}, log() {}, hold() { return null; }, async decide(seat, d) { if (d.kind === 'choice') return (d.buttons.find(b => !b.hidden && !b.dis) || {}).value; return d.uids && d.uids.length ? d.uids[0] : null; } });
  return JSON.parse(await E.__eval(`(async function(){
    const P = G.p.player, byName = n => Object.keys(CARDS).find(k => CARDS[k].name === n);
    const red = Object.keys(CARDS).find(k => CARDS[k].symbol === 'red' && (CARDS[k].families || []).includes('Avatar') && !CARDS[k].name.includes('Grandwalker'));
    const other = Object.keys(CARDS).find(k => CARDS[k].type === 'Magic' && !(CARDS[k].families || []).length);
    P.deck = ${JSON.stringify(top)}.map(n => mkInst(n === 'CELESTE' ? red : n ? byName(n) : other)).concat([mkInst(other), mkInst(other)]);
    const s = mkInst('${id}'); s.cores = 3; P.spirits.push(s); const d = P.deck.length;
    await fireFx(P, 'SUMMONED', s, {});
    return JSON.stringify([P.hand.map(x => CARDS[x.id].name), P.trash.length, d - P.deck.length]); })()`));
};

test('BS51-002 adds Grandwalker Amaterasu and a red Avatar card, and returns the other two to the bottom', async () => {
  const [hand, trash, gone] = await reveal('BS51-002', ['Grandwalker Amaterasu', 'CELESTE', '', '']);
  assert.equal(hand.length, 2); assert.ok(hand.includes('Grandwalker Amaterasu'));
  assert.equal(trash, 0); assert.equal(gone, 2);
});
test('CB26-006 adds a named card and discards the rest; with no named card nothing is added', async () => {
  const [hand, trash] = await reveal('CB26-006', ['Double Chaser', '', '']);
  assert.deepEqual(hand, ['Double Chaser']); assert.equal(trash, 2);
  const [none, t2] = await reveal('CB26-006', ['', '', '']);
  assert.deepEqual(none, []); assert.equal(t2, 3);
});
