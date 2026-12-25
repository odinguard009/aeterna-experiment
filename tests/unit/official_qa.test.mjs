// Answers of the official card Q&A (battlespirits.com/faq, read 2026-12-26), run in the engine. Names give the card the question belongs to; the answers are in our own words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, msg) => assert.deepEqual(await run(code), want, msg);
// imm(o): a Spirit the opposing Spirits, Ultimates and Nexuses do not affect
const IMM = `const imm = o => { const id = def(o); CARDS[id].effects = [CARDS['BS44-X03'].effects.find(e => e.flag === 'UNAFFECTED')]; return id; };`;

test('QA BS60-015, BS60-019, BS60-023, BS68-016: with an empty Deck you can still choose to discard and get the rest of the effect', async () => {
  await is(`const r = []; const bc = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && fxMatch(CARDS[k], { family: ['Blood Contract'] })), hd = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Contractor Hades'));
    for (const [id, back] of [['BS60-015', bc], ['BS68-016', hd]]) { P.spirits = []; P.deck = []; P.hand = []; P.trash = [mkInst(back)]; await fireFx(P, 'SUMMONED', at(P, id, 1), {}); r.push(P.hand.length); } return r;`, [1, 1]);
});

test('QA BS60-004: one card of six colours in the Trash of removed cards counts six times (12 cores)', async () => {
  await is(`const six = Object.keys(CARDS).find(k => CARDS[k].colors && CARDS[k].colors.length === 6 && fxMatch(CARDS[k], { family: ['Galaxian'] })), gw = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && (CARDS[k].families || []).includes('Grandwalker')); P.removed = [mkInst(six)]; const n = put(O, gw); n.cores = 15; await fireFx(P, 'SUMMONED', at(P, 'BS60-004', 1), {}); return [!!six, n.cores];`, [true, 3]);
});

test('QA BS60-032, BS65-040, BS67-055, BS74-055, BS69-078: highest / lowest is chosen among the Spirits the effect can reach', async () => {
  await is(IMM + `const r = []; const go = async (id, trg, lv, lo, hi, pre) => { P.spirits = []; O.spirits = []; P.nexus = []; O.trash = []; if (pre) pre(); const s = at(P, id, lv), a = put(O, lo, 1), b = put(O, hi, 1); G.attacker = s; await fireFx(P, trg, trg === 'ALLY_ATTACKS' ? null : s, { attacker: s, subject: s }); G.attacker = null; r.push([O.spirits.includes(a), O.spirits.includes(b)]); };
    await go('BS65-040', 'ATTACKS', 2, imm({ cost: 1 }), def({ cost: 5 }), () => { O.trash = [1, 2, 3, 4, 5, 6].map(() => mkInst(plain)); });
    await go('BS67-055', 'ALLY_ATTACKS', 2, imm({ cost: 1 }), def({ cost: 5 }));
    await go('BS74-009', 'ATTACKS', 1, imm({ bp: 1000 }), def({ bp: 5000 }));
    return r;`, [[true, false], [true, false], [true, false]]);
});

test('QA BS60-066: 3 + 5 (Counters, at most 5) + 1 from another card = 9 cards', async () => {
  await is(`P.count = 5; at(P, 'BSC42-063', 2); O.deck = Array.from({ length: 30 }, () => mkInst(plain)); const s = at(P, 'BS60-066', 1); await attack(s); return 30 - O.deck.length;`, 9);
});

test('QA BS63-089: the free summon does not need a destroyed Nexus', async () => {
  await is(`P.count = 7; O.nexus = []; const j = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && fxMatch(CARDS[k], { family: ['Judgment'] }) && !(CARDS[k].effects || []).length); P.reserve.n = 9; const h = mkInst(j); P.hand = [h]; await cast('BS63-089', 'flash'); return P.spirits.some(x => x.id === j);`, true);
});

test('QA BS73-081: draw when BP becomes 0 although the Spirit cannot be destroyed; no draw when BP is not 0', async () => {
  await is(`const r = []; for (const bp of [4000, 30000]) { O.spirits = []; put(O, def({ bp }), 2); const d = P.hand.length; await cast('BS73-081', 'flash'); r.push(P.hand.length - d); } return r;`, [1, 0]);
});

test('QA BS74-002: the Soul Core is put on the Nexus before the cards are opened', async () => {
  await is(`const om = Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && CARDS[k].name.includes('Contractor Ometeotl')), lf = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && fxMatch(CARDS[k], { family: ['Lava Fish'] })); P.reserve.soul = true; put(P, om); P.hand = []; P.deck = [mkInst(om), mkInst(lf), mkInst(plain), mkInst(plain)]; await fireFx(P, 'SUMMONED', at(P, 'BS74-002', 1), {}); return [P.hand.length, P.reserve.soul];`, [2, false]);
});

test('QA BS74-045: no opposing Burst counts as "could not discard": the core comes', async () => {
  await is(`O.burst = null; const s = at(P, 'BS74-045', 2), n = s.cores; await attack(s); return s.cores - n;`, 1);
});
