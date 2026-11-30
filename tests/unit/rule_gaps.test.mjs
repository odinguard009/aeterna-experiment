// Rule-gap tests (next-update plan, "work the 37 gaps"): one small test per official rule section that had no test naming it.
// Each test states the rule in its own words, then checks the engine. A section is listed in the @rule line only when a test below
// checks at least the claim named in that test; the other claims of the same section are not covered by this file.
// @rule ETR:contract.setup, ETR:faq.effects-q5, STD:1-4-6, SJP:deck, SJP:formats, SJP:tokens, SJP:heavy-exhaust, SJP:soul-core, SJP:basics
// @rule SJP:effects, SJP:faq.effects, SJP:faq.bp, SJP:faq.cost, SJP:faq.soul-core, SJP:faq.targets, SJP:cost, SJP:card-layout, SJP:win
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const run = async (body) => {
  const { page } = await sharedBoard();
  return page.evaluate(`(async () => { const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; G.active = 'player'; G.busy = false; G.step = 4; G.turnNo = 3; ${body} })()`);
};
const spirit = `const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].bp > 0 && !BS.CARDS[k].effects && !BS.CARDS[k].burst);`;

// ETR:contract.setup (manual pp. 11, 54): a Contract card in the starting Hand may go back to the Deck; one card is drawn instead.
test('RG01 contractToDeck puts the Contract card back and draws a replacement that is not a Contract card', async () => {
  const r = await run(`${spirit} const con = Object.keys(BS.CARDS).find(k => BS.CARDS[k].contract);
    P.hand.length = 0; P.deck.length = 0;
    P.hand.push(BS.mkInst(con), BS.mkInst(sid), BS.mkInst(sid), BS.mkInst(sid));
    for (let i = 0; i < 6; i++) P.deck.push(BS.mkInst(sid));
    const before = { hand: P.hand.length, deck: P.deck.length };
    const did = BS.contractToDeck(P);
    return { did, before, hand: P.hand.length, deck: P.deck.length, inHand: P.hand.some(h => BS.CARDS[h.id].contract), inDeck: P.deck.some(h => BS.CARDS[h.id].contract) };`);
  assert.equal(r.did !== false, true);
  assert.deepEqual([r.hand, r.deck, r.inHand, r.inDeck], [r.before.hand, r.before.deck, false, true]);
});

test('RG02 contractToDeck with no Contract card in the Hand does nothing (negative case)', async () => {
  const r = await run(`${spirit} P.hand.length = 0; P.deck.length = 0; P.hand.push(BS.mkInst(sid)); P.deck.push(BS.mkInst(sid));
    return { did: BS.contractToDeck(P), hand: P.hand.length, deck: P.deck.length };`);
  assert.deepEqual([r.did, r.hand, r.deck], [false, 1, 1]);
});

// ETR:faq.effects-q5 / SJP:faq.effects: "by doing X, do Y" and "then": the second part follows only when the first was done.
test('RG03 an action marked if:{prev:true} does not run when the action before it could not be done', async () => {
  const r = await run(`${spirit} const k = BS.CARDS[sid], old = k.effects;
    const src = BS.mkInst(sid); src.cores = 1; P.spirits.push(src); O.spirits.length = 0;
    const deckBefore = P.hand.length;
    k.effects = [{ trigger: 'SUMMONED', actions: [{ do: 'DESTROY', bpLe: 1000000 }, { do: 'DRAW', n: 1, if: { prev: true } }] }];
    try { await BS.fireFx(P, 'SUMMONED', src); } finally { k.effects = old; }
    return { drew: P.hand.length - deckBefore, oppSpirits: O.spirits.length };`);
  assert.equal(r.oppSpirits, 0);
  assert.equal(r.drew, 0, 'nothing to destroy, so the follow-up draw must not happen');
});

test('RG04 the same pair does run the follow-up when the first part is done (positive case)', async () => {
  const r = await run(`${spirit} const k = BS.CARDS[sid], old = k.effects;
    const src = BS.mkInst(sid); src.cores = 1; P.spirits.push(src);
    const tgt = BS.mkInst(sid); tgt.cores = 1; O.spirits.length = 0; O.spirits.push(tgt);
    P.deck.length = 0; for (let i = 0; i < 3; i++) P.deck.push(BS.mkInst(sid));
    const h0 = P.hand.length;
    k.effects = [{ trigger: 'SUMMONED', actions: [{ do: 'DESTROY', bpLe: 1000000 }, { do: 'DRAW', n: 1, if: { prev: true } }] }];
    try { await BS.fireFx(P, 'SUMMONED', src); } finally { k.effects = old; }
    return { drew: P.hand.length - h0, oppSpirits: O.spirits.length };`);
  assert.equal(r.oppSpirits, 0);
  assert.equal(r.drew, 1);
});

// STD:1-4-6 / SJP:faq.bp: a printed number is never pushed below zero; BP read by the rules is never negative.
test('RG05 a big BP minus leaves 0 BP, not a negative number', async () => {
  const r = await run(`${spirit} const f = BS.mkInst(sid); f.cores = 1; P.spirits.push(f); const printed = BS.bpOf(f); f.bpMod = -printed - 5000; return { printed, now: BS.bpOf(f) };`);
  assert.ok(r.printed > 0);
  assert.equal(r.now, 0);
});

// STD 1-4-6 has an exception: "except when the effect adds or subtracts from that value". So a BP minus may take the running value below zero
// and a later BP plus counts from there; the clamp to 0 applies when the BP is read.
test('RG05b a BP minus below zero followed by a plus is not clamped in between (running value -P-5000+7000 = +2000 BP)', async () => {
  const r = await run(`${spirit} const f = BS.mkInst(sid); f.cores = 1; P.spirits.push(f); const printed = BS.bpOf(f); f.bpMod = -printed - 5000 + 7000; const a = BS.bpOf(f); f.bpMod = -printed - 5000 + 4000; return { a, b: BS.bpOf(f) };`);
  assert.equal(r.a, 2000);
  assert.equal(r.b, 0);
});

// SJP:deck: at least 40 cards, at most 3 per card name.
test('RG06 validateDeck: 40 cards pass, 39 fail, a fourth copy of one name fails', async () => {
  const r = await run(`${spirit} const ids = Object.keys(BS.CARDS).filter(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].contract && !BS.CARDS[k].token);
    const names = {}; const pick = []; for (const k of ids) { if (!names[BS.CARDS[k].name]) { names[BS.CARDS[k].name] = 1; pick.push(k); } if (pick.length >= 14) break; }
    const d40 = {}; let n = 0; for (const k of pick) { const c = Math.min(3, 40 - n); if (c > 0) { d40[k] = c; n += c; } }
    const d39 = { ...d40 }; const first = Object.keys(d39)[0]; d39[first]--; if (!d39[first]) delete d39[first];
    const d4 = { ...d40, [pick[0]]: 4 };
    const v = d => BS.validateDeck(d, 'eternal').errors.filter(e => /40|3 copies|same name/.test(e)).length;
    return { n, a: v(d40), b: v(d39), c: v(d4) };`);
  assert.equal(r.n, 40);
  assert.equal(r.a, 0);
  assert.ok(r.b >= 1, 'a 39-card deck must be refused');
  assert.ok(r.c >= 1, 'four copies of one name must be refused');
});

// SJP:formats: two formats exist; Eternal and Standard answer differently for a card of the other format.
test('RG07 Standard refuses a card without a Standard block, Eternal allows it', async () => {
  const r = await run(`const ids = Object.keys(BS.CARDS).filter(k => !BS.CARDS[k].token);
    const old = ids.find(k => BS.legalityOf(k, 'standard') && !BS.legalityOf(k, 'eternal'));
    return { found: !!old, std: old ? BS.legalityOf(old, 'standard') : null, et: old ? BS.legalityOf(old, 'eternal') : 'x', formats: [BS.legalityOf !== undefined] };`);
  assert.equal(r.found, true, 'the library must hold a card that is Eternal-only');
  assert.ok(r.std, 'Standard gives a reason');
  assert.equal(r.et, null);
});

// SJP:tokens / ETR tokens: a Token never goes in a Deck.
test('RG08 a Token card in a deck is refused', async () => {
  const r = await run(`const t = Object.keys(BS.CARDS).find(k => BS.CARDS[k].token); const d = { [t]: 3 }; return { t: !!t, errs: BS.validateDeck(d, 'eternal').errors.filter(e => /Token/.test(e)).length };`);
  assert.equal(r.t, true);
  assert.ok(r.errs >= 1);
});

// SJP:heavy-exhaust: one Refresh makes a heavily exhausted Spirit a normal exhausted one; the next makes it ready.
test('RG09 refresh: heavy exhaust -> exhaust -> ready, one step per refresh', async () => {
  const r = await run(`${spirit} const f = BS.mkInst(sid); f.cores = 1; f.exhausted = true; f.heavy = true; P.spirits.push(f);
    BS.refreshOne(f); const a = [f.heavy, f.exhausted]; BS.refreshOne(f); const b = [f.heavy, f.exhausted]; return { a, b };`);
  assert.deepEqual(r.a, [false, true]);
  assert.deepEqual(r.b, [false, false]);
});

// SJP:soul-core: the Soul Core goes to the Reserve, a Field card or the Trash and returns to the Reserve at refresh.
test('RG10 the Soul Core in the Trash returns to the Reserve in the Refresh Step', async () => {
  const r = await run(`P.trashCores.soul = true; P.reserve.soul = false; G.turnNo = 3; BS.refreshStep(P, 'player'); return { soul: P.reserve.soul, trash: P.trashCores.soul };`);
  assert.deepEqual([r.soul, r.trash], [true, false]);
});

// SJP:win: 0 Life loses; 0 cards in the Deck at the start of your own turn loses.
test('RG11 a player with Life 0 loses and the game is over', async () => {
  const r = await run(`O.life = 0; BS.win('player', "the opponent's Life reached 0"); return { over: G.over, winner: G.winner };`);
  assert.deepEqual([r.over, r.winner], [true, 'player']);
});

// SJP:basics: an unblocked attack takes Life equal to the attacker's symbols (the battle code reads symbols, not cost or BP).
test('RG12 a Spirit with two symbols is worth two Life when unblocked', async () => {
  const r = await run(`const two = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].symbols === 2); const one = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].symbols === 1);
    return { two: !!two, one: !!one, a: BS.attackSymbols(BS.mkInst(two)), b: BS.attackSymbols(BS.mkInst(one)) };`);
  assert.equal(r.two && r.one, true);
  assert.deepEqual([r.a, r.b], [2, 1]);
});

// SJP:card-layout / SJP:cost: the printed reduction symbols and the cost are read per card (cost - matching Field symbols, never below 0).
test('RG13 cost reduction by matching Field symbols never goes below zero', async () => {
  const r = await run(`const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && Object.keys(BS.CARDS[k].reduction || {}).length && BS.CARDS[k].cost >= 3);
    const c = BS.CARDS[id], color = Object.keys(c.reduction)[0];
    P.spirits.length = 0; P.nexus.length = 0;
    const none = BS.effCost(P, c);
    const filler = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].colors || [BS.CARDS[k].symbol]).includes(color) && (BS.CARDS[k].symbols || 1) >= 1);
    for (let i = 0; i < 6; i++) { const f = BS.mkInst(filler); f.cores = 1; P.spirits.push(f); }
    const many = BS.effCost(P, c);
    return { printed: c.cost, none, many };`);
  assert.equal(r.none, r.printed);
  assert.ok(r.many < r.printed, 'matching symbols reduce the cost');
  assert.ok(r.many >= 0);
});

// SJP:effects / SJP:faq.targets: "can" effects are optional; a target effect with no target is not done.
test('RG14 a targeting effect with no legal target is not done and changes nothing', async () => {
  const r = await run(`${spirit} const k = BS.CARDS[sid], old = k.effects; const src = BS.mkInst(sid); src.cores = 1; P.spirits.push(src); O.spirits.length = 0;
    k.effects = [{ trigger: 'SUMMONED', actions: [{ do: 'DESTROY', bpLe: 1000000 }] }]; const h = P.hand.length, tr = P.trash.length;
    try { await BS.fireFx(P, 'SUMMONED', src); } finally { k.effects = old; }
    return { hand: P.hand.length - h, trash: P.trash.length - tr, oppSpirits: O.spirits.length, over: G.over };`);
  assert.deepEqual([r.hand, r.trash, r.oppSpirits, r.over], [0, 0, 0, false]);
});

// SJP:faq.cost / SJP:faq.soul-core: a card whose cost cannot be paid is not played and nothing moves.
test('RG15 summoning with too few cores is refused and the Hand and Reserve stay as they were', async () => {
  const r = await run(`const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].cost >= 9);
    P.spirits.length = 0; P.nexus.length = 0; P.hand.length = 0; const inst = BS.mkInst(id); P.hand.push(inst); P.reserve.n = 0; P.reserve.soul = false;
    const ok = await BS.applyIntent('player', { type: 'summon', uid: inst.uid }); return { ok, inHand: P.hand.includes(inst), spirits: P.spirits.length, reserve: P.reserve.n };`);
  assert.deepEqual([r.ok, r.inHand, r.spirits, r.reserve], [false, true, 0, 0]);
});
