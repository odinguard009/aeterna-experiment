// Rules revision G.cpuRev 6 (Eternal manual "When Multiple Effects Activate Simultaneously"): both players' triggers of one moment
// form one pool the turn player orders. Start of the Attack Step: a human turn player orders its own and the opposing effect in one
// sheet; an old record (cpuRev 5) keeps the old two-step order (own pool, then the opposing one) and never asks.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/node_board.mjs';

let g;
const FIX = [
  { id: 'T-FPB-A', name: 'Pool Own Watcher', type: 'Spirit', color: 'red', cost: 2, symbols: 1, levels: [{ cores: 1, bp: 1000 }], effects: [{ trigger: 'START_ATTACK', actions: [{ do: 'COUNTER', n: 1 }] }] },
  { id: 'T-FPB-B', name: 'Pool Opp Watcher', type: 'Spirit', color: 'red', cost: 2, symbols: 1, levels: [{ cores: 1, bp: 1000 }], effects: [{ trigger: 'OPP_START_ATTACK', actions: [{ do: 'COUNTER', n: 1 }] }] },
];
before(async () => {
  g = await openGame('');
  const r = await g.page.evaluate(fix => BS.importCards(JSON.stringify(fix)), FIX);
  assert.equal(r.ok, FIX.length, JSON.stringify(r));
});
after(async () => { if (g) await g.page.close(); await closeBrowser(); });

test('FPB-01 cpuRev 6: the human turn player orders both sides in one sheet and the chosen order holds; cpuRev 5 never asks, own first', async () => {
  const r = await g.page.evaluate(async () => {
    const out = [];
    for (const rev of [6, 5]) {
      BS.testSetup(); BS.SETTINGS.speed = 'instant'; BS.SETTINGS.confirmEffects = false; const G = BS.G, P = G.p.player, O = G.p.opponent;
      G.active = P.key; G.cpuRev = rev; P.cpu = false; O.cpu = true;
      for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.burst = null; q.mirage = null; q.count = 0; }
      const a = BS.mkInst('T-FPB-A'); a.cores = 1; P.spirits.push(a); const b = BS.mkInst('T-FPB-B'); b.cores = 1; O.spirits.push(b);
      const asked = [], order = [];
      BS.bindHost({ name: 'fpb', view() {}, log() {}, async decide(seat, d) { asked.push(d.title); const i = d.order.findIndex(x => x.owner === 'cpu'); return { order: [i, 1 - i] }; } });
      const A = BS.FX_ACTIONS.COUNTER, run = A.run; A.run = function (c) { order.push(c.p === P ? 'own' : 'opp'); return run.apply(this, arguments); };
      try { await BS.startAttackFx(P); } finally { A.run = run; }
      BS.bindHost({ name: 'node-board', view() {}, log() {}, async decide(seat, d) { return BS.cpuAnswer(seat, JSON.parse(JSON.stringify(d))); } });
      P.cpu = true; delete BS.SETTINGS.confirmEffects; out.push([rev, asked, order]);
    }
    return out;
  });
  assert.deepEqual(r, [[6, ['⚡ Order Pending Effects'], ['opp', 'own']], [5, [], ['own', 'opp']]]);
});
