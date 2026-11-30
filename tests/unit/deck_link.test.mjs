// @rule ETR:deck
// 2026-11-29 (Aegis function U20, deck part): a deck share link round-trips and imports into a free slot without touching other decks.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(async () => { ${body} })()`);

test('U20 link round trip: name, cards and Key Card survive', async () => {
  const r = await run(`const ids = ['BS76-001', 'BS75-X02', 'BS74-047'], cards = {}; ids.forEach((id, i) => { cards[id] = i + 1; });
    const u = deckShareLink('My Rush', cards, ids[0]); const back = deckFromHash('#' + u.split('#')[1]);
    return { cards, back, hasHash: /#deck=/.test(u) };`);
  assert.equal(r.hasHash, true); assert.equal(r.back.name, 'My Rush'); assert.deepEqual(r.back.deck, r.cards); assert.ok(r.back.key);
});
test('U20 bad links: not a deck hash is ignored; garbage, oversized and empty decks report an error', async () => {
  const r = await run(`const e = h => (deckFromHash(h) || {}).error || null;
    return { none: deckFromHash('#other=1'), garbage: e('#deck=AAAA'), big: e('#deck=' + 'A'.repeat(7000)), empty: e('#deck=' + btoa(JSON.stringify({ v: 1, n: 'x', t: '3 NO-SUCH-CARD' })).replace(/=+$/, '')) };`);
  assert.equal(r.none, null); assert.match(r.garbage, /could not be read|not a deck/); assert.match(r.big, /too long/); assert.match(r.empty, /no known cards/);
});
test('U20 import puts the deck into the first free slot and leaves the others alone', async () => {
  const r = await run(`const ids = ['BS76-001', 'BS75-X02'], cards = { [ids[0]]: 3, [ids[1]]: 2 };
    const before = SLOTS.map(s => deckTotal(s.cards)), free = dkFree(); const u = deckShareLink('Linked', cards, null);
    location.hash = u.split('#')[1]; deckLinkImport();
    await new Promise(r => setTimeout(r, 400)); const b = [...document.querySelectorAll('#action-modal button')].find(x => /Import/.test(x.textContent)); if (b) b.click();
    await new Promise(r => setTimeout(r, 400));
    const after = SLOTS.map(s => deckTotal(s.cards));
    return { free, name: SLOTS[free] && SLOTS[free].name, total: SLOTS[free] && deckTotal(SLOTS[free].cards), changed: after.map((n, i) => n !== before[i] ? i : -1).filter(i => i >= 0), hash: location.hash };`);
  assert.ok(r.free >= 0); assert.equal(r.name, 'Linked'); assert.equal(r.total, 5); assert.deepEqual(r.changed, [r.free]); assert.equal(r.hash, '');
});
