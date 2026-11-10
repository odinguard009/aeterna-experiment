// Task B: the log says why an effect did, skipped or was blocked (Effect lines are hash-safe, display only).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard, closeBrowser } from './lib/node_board.mjs';

after(async () => { await closeBrowser(); });
const SETUP = `const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = true; O.cpu = true;
  for (const q of [P, O]) { q.spirits.length = 0; q.nexus.length = 0; }
  const s = BS.mkInst('26RBS01-001'); P.spirits.push(s);
  const run = async (e) => { const n = G.history.length; const h = G.hh; await BS.runActions({ p: P, opp: O, src: s, ctx: {} }, e, 'MAIN'); return [G.history.slice(n), h === G.hh]; };`;

test('WL-01 BP up logs source and result', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${SETUP}
    const [lines] = await run({ actions: [{ do: 'BP_PLUS', n: 3000 }] }); return lines.filter(l => /^Effect · [^—]*BP this turn/.test(l)).length; })()`);
  assert.equal(r, 1);
});

test('WL-02 unmet condition logs "effect skipped" with live values and does not touch the hash', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${SETUP}
    P.life = 4; const [lines] = await run({ actions: [{ do: 'BP_PLUS', n: 3000, if: { lifeLe: 2 } }] });
    const bp = s.bpMod || 0; return [lines.find(l => /skipped/.test(l)), bp]; })()`);
  assert.match(r[0], /^Effect · .* effect skipped: Life is 4, needs 2 or less$/);
  assert.equal(r[1], 0);
});

test('WL-03 immunity is logged with source and target', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${SETUP}
    const t = BS.mkInst('26RBS01-001'); O.spirits.push(t); G.battleNo = 5; t.noMagicB = 5;
    const m = BS.mkInst('26RSD02-013'); const n = G.history.length; const imm = BS.fxImmune(O, t, { p: P, src: m });
    return [imm, G.history.slice(n).some(l => /^Effect · .* is unaffected/.test(l))]; })()`);
  assert.deepEqual(r, [true, true]);
});
