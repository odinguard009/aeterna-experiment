// v0.285.0 F1 (docs/ai/battle-fx-plan.md): the records the battle pictures are made from (engine rules/08c-pictures.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, decide) => assert.deepEqual(await run(code, decide), want);
const REC = `const R = []; const v0 = io.host.view; io.host.view = ev => { if (ev.type === 'strike') R.push([ev.foes.length, ev.down.length, ev.fall, ev.life, ev.last, ev.guard, P.spirits.length, O.spirits.length, O.life]); return v0(ev); }; G.step = STEPS.indexOf('ATTACK'); O.cpu = false; `;
const B = `${REC} const a = put(P, def({ bp: BPA, FXA }), 1), b = put(O, def({ bp: BPB, FXB }), 1); a.atkT = { s: b, b: G.battleNo + 1 }; await doBattle('player', a); return [R, P.spirits.length, O.spirits.length];`;
const battle = (bpa, bpb, fa = '', fb = '') => B.replace('BPA', bpa).replace('BPB', bpb).replace('FXA', fa).replace('FXB', fb);

test('PIC-01 the strike is sent before anything leaves: attacker wins, blocker wins, same BP', async () => {
  await is(battle(5000, 2000), [[[1, 1, false, 0, false, false, 1, 1, 5]], 1, 0]);
  await is(battle(2000, 5000), [[[1, 0, true, 0, false, false, 1, 1, 5]], 0, 1]);
  await is(battle(3000, 3000), [[[1, 1, true, 0, false, false, 1, 1, 5]], 0, 0]);
});
test('PIC-02 the loser that cannot be destroyed is not named as falling', async () => {
  const safe = `effects: [{ trigger: 'STATIC', flag: 'NO_DESTROY', to: 'self' }]`;
  const r = await run(battle(5000, 2000, '', safe)); assert.deepEqual(r.slice(1), [1, 1]);
});
test('PIC-03 the Life: how many, the last one, and a guard when none can be lost', async () => {
  const life = (n, pre = '') => `${REC} O.life = ${n}; const a = put(P, def({ bp: 3000 }), 1); ${pre} await doBattle('player', a); return [R, O.life];`;
  await is(life(5), [[[0, 0, false, 1, false, false, 1, 0, 5]], 4]);
  await is(life(1), [[[0, 0, false, 1, true, false, 1, 0, 1]], 0]);
  await is(life(5, `a.lifeShield = { turn: G.turnNo, key: O.key };`), [[[0, 0, false, 0, false, true, 1, 0, 5]], 5]);
});
test('PIC-04 a battle that ends early shows no strike', async () => {
  await is(`${REC} const a = put(P, def({ effects: [{ trigger: 'ATTACKS', actions: [{ do: 'END_BATTLE_NOW' }] }] }), 1); await doBattle('player', a); return [R, O.life];`, [[], 5]);
});
test('PIC-05 how a card came: Hand, Trash, High Speed, a free summon, deck, Burst, change of places, Tribute, Advent', async () => {
  await is(`P.reserve.n = 30; const h = mkInst(plain), t = mkInst(plain), f = mkInst(plain), d = mkInst(plain), s = mkInst(plain); P.hand.push(h, f, d); P.trash.push(t); P.soulState.push(s); s.inSoulState = true;
    summon(P, h, null); summon(P, t, null); await summonFree(P, f); P.deckSum = d; await summonFree(P, d); summon(P, s, null);
    const n = mkInst(plain); P.hand.push(n); swapPlaces(P, h, n, 'hand');
    return [t.how, f.how, d.how, s.how, n.how, exitWay(h.uid)];`, ['trash', 'free', 'deck', 'soulState', 'change', 'hand']);
  await is(`P.reserve.n = 9; const h = mkInst(plain); P.hand.push(h); summon(P, h, null); return h.how;`, null);
  await is(`P.reserve.n = 9; const h = mkInst(def({ tribute: { to: 'trash', family: 'Sample' } })), x = put(P, plain, 2); P.hand.push(h); h.how = null; const L = tributeList(P, CARDS[h.id]).length; if (L) await tributePay(P, h); return L ? h.how : 'none';`, 'evolution');
});
test('PIC-06 where a card went: destroyed, cores ran out, Hand, deck, removed; a Brave that combined has not left', async () => {
  await is(`const s = [0, 1, 2, 3, 4].map(() => put(P, plain, 1)); removeSpirit(P, s[0], 'destroyed', true); s[1].cores = 0; checkDepletion(P);
    removeFrom(P.spirits, s[2]); P.hand.push(s[2]); removeFrom(P.spirits, s[3]); P.deck.push(s[3]); removeFrom(P.spirits, s[4]); P.removed.push(s[4]); return s.map(x => exitWay(x.uid));`, ['destroyed', 'depleted', 'hand', 'deck', 'removed']);
  await is(`const s = put(P, plain, 1), b = put(P, def({ type: 'Brave', braveCond: undefined }), 1); removeFrom(P.spirits, b); s.brave = b; return exitWay(b.uid);`, null);
});
