// @rule ETR:battle.block, ETR:battle.resolution
// Owner report 2026-11-12: "double/triple symbol only takes 1 Life", "reduction not active", "exhausted Spirits can block".
// These lock the rules on the seat path the human uses (applyIntent attack -> doBattle) and in effCost / canBlockState.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard, quietBoard } from './lib/node_board.mjs';

const attackLife = id => `(async () => {
  BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; O.cpu = true;
  G.active = P.key; G.turnNo = 3; G.step = 5; O.life = 5; O.spirits = [];
  const a = BS.mkInst('${id}'); a.cores = BS.CARDS['${id}'].levels[0].cores; a.summonedTurn = 1; P.spirits = [a];
  await BS.applyIntent(P.key, { type: 'attack', uid: a.uid });
  return [BS.attackSymbols(a), O.life];
})()`;

test('OB-01 a triple symbol Spirit takes 3 Life on the human attack path, a double takes 2, a single takes 1', async () => {
  const { page } = await sharedBoard();
  assert.deepEqual(await page.evaluate(attackLife('BS45-X02')), [3, 2]);
  assert.deepEqual(await page.evaluate(attackLife('BS48-068')), [2, 3]);
  assert.deepEqual(await page.evaluate(attackLife('SD11-004')), [1, 4]);
  const cpuSide = await page.evaluate(`(async () => {      // the CPU attacking the human: same Life loss
    BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; O.cpu = true;
    G.active = O.key; G.turnNo = 4; G.step = 5; P.life = 5; P.spirits = [];
    const a = BS.mkInst('BS48-068'); a.cores = BS.CARDS['BS48-068'].levels[0].cores; a.summonedTurn = 1; O.spirits = [a];
    await BS.doBattle(O.key, a); return P.life;
  })()`);
  assert.equal(cpuSide, 3);
});

test('OB-02 reduction lowers the cost only with matching symbols on the field', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => {
    BS.testSetup(); const P = BS.G.p.player, c = BS.CARDS['BS45-X02'];
    const before = BS.effCost(P, c);
    const col = Object.keys(c.reduction)[0], n = c.reduction[col];
    for (let i = 0; i < n; i++) { const t = BS.mkInst('BS07-010'); t.cores = 1; P.spirits.push(t); }      // purple, one symbol, no text
    return [c.cost, before, BS.effCost(P, c), n, col];
  })()`);
  assert.equal(r[4], 'purple');
  assert.equal(r[1], r[0], 'no field symbols: full cost');
  assert.equal(r[2], r[0] - r[3], 'matching symbols: cost minus the reduction');
});

test('OB-03 an exhausted Spirit cannot block; one with "can block while exhausted" can', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => {
    BS.testSetup(); const O = BS.G.p.opponent;
    const plain = BS.mkInst('BS48-068'); plain.cores = 1; plain.exhausted = true;
    const ex = BS.mkInst('SD11-004'); ex.cores = 1; ex.exhausted = true; O.spirits = [plain, ex];
    const fresh = BS.mkInst('BS48-068'); fresh.cores = 1;
    return [BS.canBlockState(O, plain), BS.canBlockState(O, ex), BS.canBlockState(O, fresh)];
  })()`);
  assert.deepEqual(r, [false, true, true]);
});

test('OB-04 reductionAlso: "reduction symbols are also treated as Yellow" lets a Yellow symbol reduce, a Green one does not (CB15-001)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => {
    const c = BS.CARDS['CB15-001'], cost = side => { BS.testSetup(); const P = BS.G.p.player; const t = BS.mkInst(side); t.cores = 1; P.spirits = [t]; return BS.effCost(P, c); };
    return [c.cost, c.reductionAlso, cost('BS10-044'), cost('BS10-022')];
  })()`);
  assert.deepEqual(r[1], ['yellow']);
  assert.equal(r[2], r[0] - 1, 'a Yellow symbol reduces');
  assert.equal(r[3], r[0], 'a Green symbol does not');
});

test('OB-05 "(Your Main Step) This Spirit gains two extra Blue symbols" counts only in your Main Step (BS49-002)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => {
    BS.testSetup(); const G = BS.G, P = G.p.player; const s = BS.mkInst('BS49-002'); s.cores = BS.CARDS['BS49-002'].levels[0].cores; P.spirits = [s];
    const at = (active, step) => { G.active = active; G.step = step; return BS.fieldSymbols(P).length; };
    return [BS.CARDS['BS49-002'].symbols, at(P.key, 4), at(P.key, 5), at(G.p.opponent.key, 4)];
  })()`);
  assert.deepEqual(r, [1, 3, 1, 1]);
});

test('OB-06 the block prompt names the symbols the attack takes (BS29-001 LV3: +1 in the Attack Step), not the printed count', async () => {
  const { page } = await quietBoard();
  const r = await page.evaluate(`(async () => {
    const texts = []; BS.bindHost({ name: 'ob06', view() {}, log() {}, async decide(seat, d) { if (d && d.text) texts.push(d.text); return 'none'; } });
    BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; O.cpu = true;
    G.active = O.key; G.turnNo = 4; G.step = 5; P.life = 5;
    const a = BS.mkInst('BS29-001'); a.cores = 7; a.summonedTurn = 1; O.spirits = [a];
    const b = BS.mkInst('BS07-010'); b.cores = 1; P.spirits = [b];
    await BS.doBattle(O.key, a); G.attacker = a;      // the extra symbol is there while it attacks
    return [BS.attackSymbols(a), P.life, texts.find(t => t.includes('Block?')) || ''];
  })()`);
  assert.equal(r[0], 2);
  assert.equal(r[1], 3);
  assert.match(r[2], /· 2 symbols ·/);   // PF8 e: the tidy prompt lists "BP · N symbols · Your Life"
});

test('OB-07 a braved Spirit takes its own symbols plus the Brave\'s (BS10-007 + BS10-068: 2 Life); unbraved it takes 1', async () => {
  const { page } = await sharedBoard();
  const run = braved => page.evaluate(`(async () => {
    BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; O.cpu = true;
    G.active = P.key; G.turnNo = 3; G.step = 5; O.life = 5; O.spirits = [];
    const s = BS.mkInst('BS10-007'); s.cores = 2; s.summonedTurn = 1; P.spirits = [s];
    if (${braved}) { const b = BS.mkInst('BS10-068'); P.hand.push(b); BS.braveSummon(P, b, s, null); }
    await BS.applyIntent(P.key, { type: 'attack', uid: s.uid });
    return [!!s.brave, BS.attackSymbols(s), O.life];
  })()`);
  assert.deepEqual(await run(true), [true, 2, 3]);
  assert.deepEqual(await run(false), [false, 1, 4]);
});

test('OB-08 Ultimate-Amaterasu-Dragon (BS74-AX03) has 3 Ultimate symbols and takes 3 Life (owner report: it took 1)', async () => {
  const { page } = await sharedBoard();
  assert.deepEqual(await page.evaluate(attackLife('BS74-AX03')), [3, 2]);
  assert.equal(await page.evaluate(`BS.CARDS['BS74-AX01'].symbols`), 2);      // red + Ultimate symbol (Fandom export), was 1
  assert.equal(await page.evaluate(`BS.CARDS['BSC22-109'].symbols`), 1);      // a reprint has its original's symbols (BS01-109), was 0
});

test('OB-09 a targeted attack (ATTACK_SPIRIT) exhausts a refreshed target, so it cannot block again this turn; an exhausted target still battles', async () => {
  const { page } = await quietBoard();
  const run = exhausted => page.evaluate(`(async () => {
    BS.bindHost({ name: 'ob09', view() {}, log() {}, async decide() { return 'none'; } });
    BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; O.cpu = true;
    G.active = O.key; G.turnNo = 4; G.step = 5; P.life = 5;
    const a = BS.mkInst('BS07-010'); a.cores = 1; a.summonedTurn = 1; O.spirits = [a];
    const t = BS.mkInst('BS10-007'); t.cores = 1; t.exhausted = ${exhausted}; P.spirits = [t];
    a.atkT = { s: t, b: (G.battleNo || 0) + 1 };
    await BS.doBattle(O.key, a);
    return [G.blocker === t || !O.spirits.includes(a), t.exhausted, BS.canBlockState(P, t), P.life];
  })()`);
  assert.deepEqual(await run(false), [true, true, false, 5]);      // battled, now exhausted, cannot block the next attack, no Life lost
  assert.deepEqual(await run(true), [true, true, false, 5]);
});
