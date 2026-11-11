import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const pre = `BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
  const ids = (pred) => Object.keys(BS.CARDS).filter(k => { const c = BS.CARDS[k]; return c.type === 'Spirit' && !c.token && pred(c); });
  P.nexus = []; P.onceUsed = {};`;

test('K-1190 BS73-CX03 Yamato Takeru: Flash returns cost 3 or less opposing Trash cards, DECK_RETURNED gives +2 counters, then a spirit within the counters goes to the deckbottom', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const nx = BS.mkInst('BS73-CX03'); nx.cores = 3; P.nexus = [nx];
    const lo = ids(c => c.cost <= 3)[0], hi = ids(c => c.cost >= 6)[0];
    O.trash = [BS.mkInst(lo), BS.mkInst(hi)]; const t = BS.mkInst(ids(c => c.cost === 2)[0]); t.cores = 1; O.spirits = [t]; P.count = 0; const d0 = O.deck.length;
    await BS.runActions({ p: P, opp: O, src: nx, ctx: { selfInst: nx } }, { actions: BS.CARDS['BS73-CX03'].effects.find(e => e.trigger === 'ACTIVATE').actions });
    return { trash: O.trash.map(x => x.id), deck: O.deck.length - d0, spirits: O.spirits.length, count: P.count, hi, partial: BS.CARDS['BS73-CX03'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual(r.trash, [r.hi], JSON.stringify(r));
  assert.equal(r.count, 2, JSON.stringify(r)); assert.equal(r.spirits, 0, JSON.stringify(r)); assert.equal(r.deck, 2, JSON.stringify(r));
});

test('K-1191 BS73-CX03 Yamato Takeru: protects itself and Machine / Force Fighter Nexuses from opposing destruction effects', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const nx = BS.mkInst('BS73-CX03'); nx.cores = 3; const other = BS.mkInst('BS73-CX01'); P.nexus = [nx, other]; G.fxBy = O.key;
    return { self: BS.nexusShielded(P, nx), other: BS.nexusShielded(P, other) }; })()`);
  assert.equal(r.self, true, JSON.stringify(r)); assert.equal(r.other, false, JSON.stringify(r));
});
