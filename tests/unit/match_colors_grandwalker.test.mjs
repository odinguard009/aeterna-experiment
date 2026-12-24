// D3: the match key `grandwalker` (BS69-027) is read by fxMatch. Before, no code read it, so "Green-only Grandwalker Nexus" matched any
// green-only Nexus. BS21-066 "White/Blue Nexus cards" is the ordinary `color` list (either colour).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

test('MG01 White/Blue Nexus = a White Nexus or a Blue Nexus (official text: white/blue); a red-only Nexus does not match', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const C = BS.CARDS, nex = Object.keys(C).filter(k => C[k].type === 'Nexus'), m = { type: 'Nexus', color: ['white', 'blue'] };
    const cols = k => C[k].colors || [C[k].symbol], only = c => C[nex.find(k => cols(k).join() === c)];
    return { white: BS.fxMatch(only('white'), m), blue: BS.fxMatch(only('blue'), m), red: BS.fxMatch(only('red'), m), six: BS.fxMatch(C[nex.find(k => cols(k).length === 6)], m), card: JSON.stringify(C['BS21-066'].effects[0].actions[0].match.color) }; })()`);
  assert.deepEqual(r, { white: true, blue: true, red: false, six: true, card: '["white","blue"]' });
});

test('MG02 grandwalker: a Grandwalker Nexus matches, an ordinary Nexus and a Spirit do not', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const C = BS.CARDS, ids = Object.keys(C), m = { mono: true, color: 'green', grandwalker: true };
    const gw = ids.find(k => C[k].type === 'Nexus' && (C[k].families || []).includes('Grandwalker') && (C[k].colors || [C[k].symbol]).length === 1 && (C[k].colors || [C[k].symbol])[0] === 'green');
    const plain = ids.find(k => C[k].type === 'Nexus' && !(C[k].families || []).some(f => f === 'Grandwalker' || f === 'Grandstone') && (C[k].colors || [C[k].symbol]).length === 1 && (C[k].colors || [C[k].symbol])[0] === 'green');
    const sp = ids.find(k => C[k].type === 'Spirit' && (C[k].colors || [C[k].symbol])[0] === 'green');
    return { gw: !!gw && BS.fxMatch(C[gw], m), plain: !!plain && BS.fxMatch(C[plain], m), spirit: BS.fxMatch(C[sp], { grandwalker: true }), found: [!!gw, !!plain] }; })()`);
  assert.deepEqual(r.found, [true, true], 'the test needs a green Grandwalker Nexus and a green ordinary Nexus in the library');
  assert.equal(r.gw, true);
  assert.equal(r.plain, false);
  assert.equal(r.spirit, false);
});
