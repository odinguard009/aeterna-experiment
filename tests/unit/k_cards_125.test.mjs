// Cards completed for v0.278.0, batch 2 (Lane K, BS60+), each read against its official Japanese text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';

test('K-1854 BS61-064: +5000 BP for Armored Beast, a white symbol on those of original Cost 6+ while Grandwalker Tezcatlipoca is there, not twice', async () => {
  const r = await run(`const f = { families: ['Armored Beast'] }, a = put(P, def({ ...f, cost: 6 })), b = put(P, def({ ...f, cost: 5 })), c = put(P, plain), s = () => [a, b, c].map(x => csymbols(CARDS[x.id], x)); const b0 = [a, c].map(bpOf);
    put(P, 'BS61-064', 2); const out = [bpOf(a) - b0[0], bpOf(c) - b0[1], s()]; put(P, 'BS61-X09', 0); out.push(s()); put(P, 'BS61-064', 2); out.push(s()); return out;`);
  assert.deepEqual(r, [5000, 0, [1, 1, 1], [2, 1, 1], [2, 1, 1]]);
});

test('K-1855 SD67-RV002: a counter and a core, once per turn over summon and attack', async () => {
  const r = await run(`P.count = 0; const s = put(P, 'SD67-RV002'); await fireFx(P, 'SUMMONED', s); const out = [P.count, s.cores]; await attack(s); out.push(P.count, s.cores); G.turnNo++; await attack(s); out.push(P.count, s.cores); return out;`);
  assert.deepEqual(r, [1, 2, 1, 2, 2, 3]);
});

test('K-1856 BS61-071 is unaffected in the Hand only with The PartnerMachine Stark on the Field, in Soul State or pre-Advent', async () => {
  const r = await run(`const h = mkInst('BS61-071'), c = { p: O, opp: P, src: mkInst(plain) }, safe = () => handSafe(h, P, c), out = [safe()]; P.soulState = [mkInst('BS60-CX04')]; out.push(safe()); P.soulState = [];
    const s = put(P, plain); s.under = [mkInst('BS60-CX04')]; out.push(safe()); s.under = []; out.push(safe()); return out;`);
  assert.deepEqual(r, [false, true, true, false]);
});

test('K-1857 BSC45-095: two one-symbol targets, or one and a Nexus; Cost 2 in the opposing Attack Step only', async () => {
  const code = `put(O, def({ symbols: 2 })); for (let i = 0; i < 3; i++) put(O, plain); put(O, def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }), 0); const k = CARDS['BSC45-095'], c0 = effCost(P, k); G.step = STEPS.indexOf('ATTACK'); const c1 = effCost(P, k); G.active = 'opponent'; const c2 = effCost(P, k);
    await cast('BSC45-095', 'flash'); return [on(O), O.spirits.some(x => CARDS[x.id].symbols === 2), O.nexus.length, c0 === c1, c2];`;
  const pick = v => d => (d.options || d.buttons || []).length && /Choose one effect/.test(JSON.stringify(d)) ? v : undefined;
  assert.deepEqual(await run(code), [2, true, 1, true, 2]);
  assert.deepEqual(await run(code, pick(1)), [3, true, 0, true, 2]);
});

test('K-1858 CB23-010 mills one of its own cards to destroy a one-core Spirit; not destroyed by BP comparison at LV3 in the opposing Attack Step', async () => {
  const r = await run(`const s = put(P, 'CB23-010', 5), two = put(O, plain, 2), one = put(O, plain, 1); await fireFx(P, 'SUMMONED', s); const out = [P.hand.length, P.trash.length, O.spirits.includes(one), O.spirits.includes(two)];
    G.step = STEPS.indexOf('ATTACK'); out.push(bpCompareLocked(s)); G.active = 'opponent'; out.push(bpCompareLocked(s)); s.cores = 3; out.push(bpCompareLocked(s)); return out;`);
  assert.deepEqual(r, [1, 1, false, true, false, true, false]);
});

test('K-1859 BS73-016 is summoned from the Trash in the Main Step for a core of Contractor Nyx and its cost, once per turn', async () => {
  const r = await run(`const n = put(P, 'BS72-CX02', 2), a = mkInst('BS73-016'), b = mkInst('BS73-016'); P.trash = [a, b]; const L = x => activatable(P, x, 'MAIN').length, out = [L(a)]; P.reserve.n = 9; out.push(L(a)); await activateFx(P, a, activatable(P, a, 'MAIN')[0].idx);
    out.push(P.spirits.includes(a), n.cores, P.reserve.n < 9, L(b)); return out;`);
  assert.deepEqual(r, [0, 1, true, 1, true, 0]);
});

test('K-1860 BS69-056 returns from the Trash when a Roaring Azure Spirit destroys, not another one', async () => {
  const r = await run(`const h = mkInst('BS69-056'), a = put(P, plain), b = put(P, def({ families: ['Roaring Azure'] })); P.trash = [h]; const out = []; for (const s of [a, b]) { await fireFx(P, 'ALLY_DESTROYS', null, { attacker: s, subject: s }); out.push(P.hand.includes(h)); }
    const n = put(P, 'BS69-CX03', 0); await kill(P, put(P, 'BS69-056')); out.push(n.cores); return out;`);
  assert.deepEqual(r, [false, true, 1]);
});

test('K-1861 BSC49-067: braved Spirits cannot be blocked this turn; the braved Spirit is unaffected by purple and yellow', async () => {
  const r = await run(`const s = put(P, plain), t = put(P, plain); s.brave = mkInst('BSC49-067'); const b = put(P, 'BSC49-067'); await fireFx(P, 'SUMMONED', b); const im = color => fxImmune(P, s, { p: O, opp: P, src: mkInst(def({ color })) });
    return [s.noBlockTurn === G.turnNo, t.noBlockTurn === G.turnNo, im('purple'), im('yellow'), im('red')];`);
  assert.deepEqual(r, [true, false, true, true, false]);
});

test('K-1862 BS69-056 also hears a Spirit that destroys by its effect or as the blocker, not a Magic, and one copy per turn', async () => {
  const r = await run(`const out = [], fam = { families: ['Roaring Azure'] }, go = async f => { G.turnNo++; const h = [mkInst('BS69-056'), mkInst('BS69-056')]; P.trash = h; P.hand = []; O.spirits = []; P.spirits = []; await f(); await flushBursts(); out.push(P.hand.length); };
    const fx = async o => { const src = o.type === 'Magic' ? mkInst(def(o)) : put(P, def(o)), v = put(O, plain); G.fxBy = 'player'; G.fxSrc = src; removeSpirit(O, v, 'destroyed', true); G.fxBy = null; G.fxSrc = null; };
    await go(() => fx(fam)); await go(() => fx({})); await go(() => fx({ ...fam, type: 'Magic' })); await go(async () => { await fx(fam); await flushBursts(); await fx(fam); }); return out;`);
  assert.deepEqual(r, [1, 0, 0, 1]);
});

test('K-1863 ALLY_DESTROYS: the winner of the battle hears it as the attacker and as the blocker; nobody when the loser stays', async () => {
  const r = await run(`const lv = bp => ({ levels: [{ lv: 1, cores: 1, bp }], effects: [{ trigger: 'STATIC', flag: 'MUST_BLOCK', to: 'self' }] }), fam = { families: ['Roaring Azure'] }, out = [], go = async (a, b, atk, safe) => { G.turnNo++; P.spirits = []; O.spirits = []; P.hand = []; P.trash = [mkInst('BS69-056')]; const x = put(P, def({ ...fam, ...lv(a) })), y = put(O, def(lv(b))); if (safe) y.noBpTurn = G.turnNo;
      G.step = STEPS.indexOf('ATTACK'); G.active = atk; const [A, D] = atk === 'player' ? [x, y] : [y, x]; await doBattle(atk, A, D); out.push(P.hand.length); };
    await go(9000, 2000, 'player'); await go(2000, 9000, 'player'); await go(9000, 2000, 'player', true); await go(9000, 2000, 'opponent'); return out;`);
  assert.deepEqual(r, [1, 0, 0, 1]);
});

test('K-1864 BS73-006 draws when a Rekka Spirit destroys by its effect in your Attack Step', async () => {
  const r = await run(`put(P, 'BS73-006', 3); const s = put(P, def({ families: ['Rekka'] })), n = CARDS['BS73-006'].levels.map(l => l.cores), out = [n[1] <= 3], go = async () => { const v = put(O, plain); G.fxBy = 'player'; G.fxSrc = s; removeSpirit(O, v, 'destroyed', true); G.fxBy = null; G.fxSrc = null; await flushBursts(); out.push(P.hand.length); };
    await go(); G.step = STEPS.indexOf('ATTACK'); await go(); return out;`);
  assert.deepEqual(r, [true, 0, 1]);
});
