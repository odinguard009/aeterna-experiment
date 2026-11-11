// v0.232.1 lazy pack (start-up budget B13): a pack card is parsed on its first read; keys, their order and every card stay as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

test('LZ-01 after load most pack cards are still unparsed; a read parses in place and keeps the key order and CARDS_VER', () => {
  const E = loadEngine({ sim: true, format: 'eternal', fixtures: false });
  const r = E.__eval(`(() => { const lazy = () => { const d = Object.getOwnPropertyDescriptors(BS.CARDS); return Object.keys(d).filter(k => d[k].get); };
    const keys0 = Object.keys(BS.CARDS), l0 = lazy(), ver0 = CARDS_VER, id = l0[Math.floor(l0.length / 2)];
    const c = BS.CARDS[id], l1 = lazy(), keys1 = Object.keys(BS.CARDS);
    return { n: keys0.length, lazy0: l0.length, lazy1: l1.length, same: c === BS.CARDS[id], id: c && c.id === id, pack: c && c.pack === true && c.imported === false, order: keys0.join() === keys1.join(), ver: CARDS_VER === ver0, inPack: BS.PACK_IDS.has(id) }; })()`);
  assert.ok(r.lazy0 > 10000, JSON.stringify(r)); assert.equal(r.lazy1, r.lazy0 - 1);
  assert.deepEqual([r.same, r.id, r.pack, r.order, r.ver, r.inPack], [true, true, true, true, true, true], JSON.stringify(r));
});

test('LZ-02 reading every card leaves no lazy entry, no missing card and the same keys; the Library count does not parse the pack', () => {
  const E = loadEngine({ sim: true, format: 'eternal', fixtures: false });
  const r = E.__eval(`(() => { const keys0 = Object.keys(BS.CARDS); const byFlag = keys0.filter(id => !BS.CARDS[id].token && !id.startsWith('TRAIN-')).length, bySet = keys0.filter(id => !TOKEN_IDS.has(id) && !id.startsWith('TRAIN-')).length;
    const d = Object.getOwnPropertyDescriptors(BS.CARDS); return { lazy: Object.keys(d).filter(k => d[k].get).length, undef: keys0.filter(k => !BS.CARDS[k]).length, same: Object.keys(BS.CARDS).join() === keys0.join(), byFlag, bySet, pack: BS.PACK_IDS.size }; })()`);
  assert.deepEqual([r.lazy, r.undef, r.same], [0, 0, true], JSON.stringify(r)); assert.equal(r.byFlag, r.bySet, 'TOKEN_IDS gives the same Library count as the token flag'); assert.ok(r.pack > 15000);
});

test('LZ-03 an import over a pack card that was never read replaces it in place', () => {
  const E = loadEngine({ sim: true, format: 'eternal', fixtures: false });
  const r = E.__eval(`(() => { const d = Object.getOwnPropertyDescriptors(BS.CARDS), id = Object.keys(d).filter(k => d[k].get)[5], keys0 = Object.keys(BS.CARDS).join();
    const res = BS.importCards(JSON.stringify([{ id, name: 'Lazy Override', type: 'Spirit', color: 'red', cost: 1, symbols: 1, levels: [{ cores: 1, bp: 1000 }] }]));
    return JSON.stringify({ ok: res.ok, name: BS.CARDS[id].name, order: Object.keys(BS.CARDS).join() === keys0 }); })()`);
  assert.equal(r, JSON.stringify({ ok: 1, name: 'Lazy Override', order: true }));
});
