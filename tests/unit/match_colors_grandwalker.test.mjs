// D3: the match keys `colors` (BS21-066) and `grandwalker` (BS69-027) are read by fxMatch. Before, no code read them, so
// "Return all White/Blue Nexus cards" matched every Nexus and "Green-only Grandwalker Nexus" matched any green-only Nexus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

test('MG01 colors: a White/Blue Nexus matches, a red-only, a white-only and a six-colour Nexus do not', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const C = BS.CARDS, nex = Object.keys(C).filter(k => C[k].type === 'Nexus'), m = { type: 'Nexus', colors: ['white', 'blue'] };
    const cols = k => C[k].colors || [C[k].symbol];
    const wb = nex.find(k => cols(k).length === 2 && cols(k).includes('white') && cols(k).includes('blue')), six = nex.find(k => cols(k).length === 6), red = nex.find(k => cols(k).length === 1 && cols(k)[0] === 'red'), white = nex.find(k => cols(k).length === 1 && cols(k)[0] === 'white');
    return { wb: BS.fxMatch(C[wb], m), red: BS.fxMatch(C[red], m), white: BS.fxMatch(C[white], m), plain: BS.fxMatch(C[red], { type: 'Nexus' }), six: BS.fxMatch(C[six], m), order: BS.fxMatch(C[wb], { colors: ['blue', 'white'] }) }; })()`);
  assert.deepEqual(r, { wb: true, red: false, white: false, plain: true, six: false, order: true });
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
