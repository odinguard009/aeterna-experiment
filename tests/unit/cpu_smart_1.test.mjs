// Stage A (2026-11-09): smart CPU rules. Boards are quiet, effect-free Spirits (BS76-001 1000 BP, BS74-047 4000, BS75-X02 9000).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard, closeBrowser } from './lib/node_board.mjs';

after(async () => { await closeBrowser(); });
const SETUP = `const G = BS.G, P = G.p.player, O = G.p.opponent; G.smart = true; P.cpu = true; O.cpu = true; BS.setSimProfiles({});
  for (const q of [P, O]) { q.spirits.length = 0; q.nexus.length = 0; q.life = 5; q.hand.length = 0; }
  const put = (q, id, cores = 1, ex = false) => { const i = BS.mkInst(id); i.cores = cores; i.exhausted = ex; q.spirits.push(i); return i; };
  const S1 = 'BS76-001', S4 = 'BS74-047', S9 = 'BS75-X02';`;
const run = async body => (await sharedBoard()).page.evaluate(`(async () => { ${SETUP}\n${body} })()`);

test('CS-01 lethal: the smart CPU takes a lethal attack', async () => {
  const r = await run(`O.life = 1; const a = put(P, S4); put(O, S1, 1, true); G.active = 'player'; G.step = 5; return !!BS.cpuLethal(P);`);
  assert.equal(r, true);
});
test('CS-02 no attack into a stronger blocker when the hit is not lethal', async () => {
  const r = await run(`put(P, S1); put(O, S9); G.active = 'player'; G.step = 5; const a = BS.cpuAttackChoice(P); return a == null;`);
  assert.equal(r, true);
});
test('CS-03 attacks when the opponent has no ready blocker', async () => {
  const r = await run(`put(P, S4); put(P, S4); put(O, S9, 1, true); G.active = 'player'; G.step = 5; return !!BS.cpuAttackChoice(P);`);
  assert.equal(r, true);
});
test('CS-04 no chump block: a weaker blocker stays home when the hit is not lethal', async () => {
  const r = await run(`const b = put(O, S1); const att = put(P, S9); G.active = 'player'; G.step = 5; return BS.cpuChooseBlock(O, att) == null;`);
  assert.equal(r, true);
});
test('CS-05 block a lethal hit even with a weaker Spirit', async () => {
  const r = await run(`O.life = 1; const b = put(O, S1); const att = put(P, S9); G.active = 'player'; G.step = 5; return BS.cpuChooseBlock(O, att) === b;`);
  assert.equal(r, true);
});
test('CS-06 guard: with Life 1 at least one blocker stays ready', async () => {
  const r = await run(`P.life = 1; put(P, S4); put(P, S4); put(O, S4, 1, false); return BS.smartGuardNeed(P) >= 1;`);
  assert.equal(r, true);
});
test('CS-07 a hand of only expensive cards is redrawn, a playable curve is kept', async () => {
  const r = await run(`const h = ids => ids.map(id => BS.mkInst(id)); return [BS.smartWantsRedraw(h([S9, S9, S9, S9])), BS.smartWantsRedraw(h([S1, S1, S4, S9]))];`);
  assert.deepEqual(r, [true, false]);
});
test('CS-08 hidden information: the opponent hand and Deck order do not change the choice', async () => {
  const r = await run(`put(P, S4); put(O, S4); G.active = 'player'; G.step = 5; const a = BS.cpuAttackChoice(P) ? 1 : 0;
    O.hand.push(BS.mkInst(S9), BS.mkInst(S9)); O.deck.reverse(); const b = BS.cpuAttackChoice(P) ? 1 : 0; return a === b;`);
  assert.equal(r, true);
});
test('CS-09 Easy / legacy: a game without the smart flag keeps the old CPU (cpuSmart is false)', async () => {
  const r = await run(`G.smart = false; const a = BS.cpuSmart(P); G.smart = true; P.cpu = false; const b = BS.cpuSmart(P); return [a, b];`);
  assert.deepEqual(r, [false, false]);
});
