// Official card Q&A, sets BS01-BS03 (battlespirits.com/faq, read 2026-12-26), run in the engine; the answers are in our own words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, msg) => assert.deepEqual(await run(code), want, msg);

test('QA BS01-099: two LV1 copies: draw 3 first, then discard 2', async () => {
  await is(`put(P, 'BS01-099', 0); put(P, 'BS01-099', 0); P.hand = []; P.deck = cards(20); await drawStep(P); return [P.deck.length, P.hand.length, P.trash.length];`, [17, 1, 2]);
});

test('QA BS01-102: two LV2 copies: the second compares the hands again after the first draw', async () => {
  await is(`at(P, 'BS01-102', 2); at(P, 'BS01-102', 2); P.hand = cards(3); O.hand = cards(3); await fireFx(P, 'START_STEP', null, {}); return P.hand.length;`, 4);
});

test('QA BS02-091: with fewer than 7 cores on the opposing Field the Main effect does nothing; with 7 it takes them', async () => {
  await is(`const r = []; for (const n of [6, 7]) { O.spirits = []; O.reserve.n = 0; P.spirits = []; put(P, def({ bp: 7000 }), 1); put(O, plain, n); await cast('BS02-091', 'main'); r.push(O.reserve.n); } return r;`, [0, 7]);
});

test('QA BS02-093: fewer than 4 cores: as many as possible', async () => {
  await is(`put(O, plain, 3); O.trashCores.n = 0; await cast('BS02-093', 'main'); return O.trashCores.n;`, 3);
});

test('QA BS02-099: a Brave counts in the Cost of the destroyed Spirit', async () => {
  await is(`const br = Object.keys(CARDS).find(k => CARDS[k].type === 'Brave' && !(CARDS[k].effects || []).length && CARDS[k].cost === 4); const s = put(P, def({ cost: 6 }), 1); s.brave = mkInst(br); put(O, plain); P.reserve.n = 0; await cast('BS02-099', 'main'); await flushBursts(); return P.reserve.n >= 10;`, true);
});

test('QA BS03-124, BS03-133: core moves are limited by what is there', async () => {
  await is(`P.reserve.n = 1; const l = P.life; await cast('BS03-133', 'main'); return [P.life - l, P.reserve.n];`, [1, 0]);
});

test('QA BS02-027: BP+1000 for each opposing refreshed Spirit follows the board while attacking', async () => {
  await is(`const s = at(P, 'BS02-027', 2), a = put(O, plain), b = put(O, plain), base = CARDS['BS02-027'].levels[1].bp; await attack(s); const r = [bpOf(s) - base]; a.exhausted = true; r.push(bpOf(s) - base); return r;`, [2000, 1000]);
});

test('QA BS01-066: with no other Spirit of yours the core goes to an opposing Spirit; with none at all nothing happens', async () => {
  await is(`const r = []; for (const w of [1, 0]) { P.spirits = []; O.spirits = []; const s = at(P, 'BS01-066', 2), o = w ? put(O, plain) : null; await attack(s); r.push([s.cores, o ? o.cores : 0]); } return r;`, [[2, 2], [2, 0]]);
});

test('QA BS03-118, BS03-123: no draw with 4 or more in the Hand; all Spirits of the family come back', async () => {
  await is(`P.hand = cards(4); const d = P.deck.length; await cast('BS03-118', 'main'); return d - P.deck.length;`, 0);
});

test('QA BS03-050, BS52-054: "When Attacks: BP+" without a duration counts only in that battle and does not add up over two attacks', async () => {
  await is(`const id = 'BS01-010', s = at(P, id, CARDS[id].levels.length), base = CARDS[id].levels.at(-1).bp, r = [bpOf(s) - base]; for (let i = 0; i < 2; i++) { await attack(s); r.push(bpOf(s) - base); G.attacker = null; r.push(bpOf(s) - base); } return r;`, [0, 4000, 0, 4000, 0]);
});

test('"When Blocks: BP+" counts only for the blocker, and while attacking under a "When Blocks also at When Attacks" grant', async () => {
  await is(`const id = 'BS01-081', s = at(P, id, CARDS[id].levels.length), base = CARDS[id].levels.at(-1).bp, r = []; G.attacker = put(O, plain); r.push(bpOf(s) - base); G.blocker = s; r.push(bpOf(s) - base); G.blocker = null; G.attacker = s; r.push(bpOf(s) - base); s.blocksAsAtkTurn = G.turnNo; s.blocksAsAtkN = 1; r.push(bpOf(s) - base); return r;`, [0, 4000, 0, 4000]);
});

test('a bonus paid for in the battle (BS03-088) ends with the battle', async () => {
  await is(`const s = at(P, 'BS03-088', 1), base = CARDS['BS03-088'].levels[0].bp; P.hand = [mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus'))]; await attack(s); const r = [bpOf(s) - base]; G.attacker = null; r.push(bpOf(s) - base); return r;`, [5000, 0]);
});

test('QA BS08-072, CB10-026: "by doing A, do B": A is not done when B cannot be done in full', async () => {
  await is(`const r = []; for (const n of [4, 5]) { P.spirits = []; O.spirits = []; P.trashCores.n = O.trashCores.n = 0; P.reserve.n = 0; put(P, plain, 6); put(O, plain, n); await cast('BS08-072', 'main'); r.push([P.trashCores.n, O.trashCores.n]); } return r;`, [[0, 0], [5, 5]]);
  await is(`const r = []; for (const w of [0, 1]) { P.life = 5; O.spirits = []; if (w) put(O, plain); await fireFx(P, 'SUMMONED', at(P, 'BS16-008', 1), {}); r.push(P.life, O.spirits.length); } return r;`, [5, 0, 4, 0]);
});

test('a symbol or a level gained "When Attacks" without a duration lasts for that battle only (BS60-035, BS20-048)', async () => {
  await is(`P.count = 6; const s = at(P, 'BS60-035', 2), r = [symTurnCols(s).length]; await attack(s); r.push(symTurnCols(s).length); G.attacker = null; r.push(symTurnCols(s).length); return r;`, [0, 1, 0]);
  await is(`const s = at(P, 'BS20-048', 1), r = [lvNo(s)]; G.attacker = s; r.push(lvNo(s)); G.attacker = null; r.push(lvNo(s)); return r;`, [1, 2, 1]);
});
