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

test('K-1865 BSC42-065: Crush 2 at LV2 discards 3 in your Attack Step, a Magic too, a Nexus effect not, and nothing extra in the Main Step', async () => {
  const r = await run(`const s = put(P, 'BSC42-065', 2), out = [], mill = async id => { const b = O.trash.length; await runActions({ p: P, opp: O, src: id ? mkInst(id) : s, ctx: {} }, { actions: [{ do: 'MILL_OPP', n: 1 }] }); out.push(O.trash.length - b); };
    await mill(); G.step = STEPS.indexOf('ATTACK'); await mill(); await mill(def({ type: 'Magic' })); await mill(def({ type: 'Nexus' })); const b = O.trash.length; await attack(s); out.push(O.trash.length - b); return out;`);
  assert.deepEqual(r, [1, 2, 2, 1, 3]);
});

test('K-1866 BSC42-063 is at its highest level with a Crush or Fighting Beast Spirit', async () => {
  const r = await run(`const s = put(P, 'BSC42-063', 1), out = [lvNo(s)], a = put(P, def({ families: ['Fighting Beast'] })); out.push(lvNo(s)); P.spirits = [s]; put(P, 'BSC42-065', 1); out.push(lvNo(s)); return out;`);
  assert.deepEqual(r, [1, 2, 2]);
});

test('K-1867 BSC42-089: five cards, one more for each Crush Spirit, and the Magic is banished; its Flash destroys Cost 3 and goes to the Trash', async () => {
  const r = await run(`put(P, 'BSC42-065', 1); put(P, plain); const m = await cast('BSC42-089', 'main'), out = [O.trash.length, P.banished.includes(m), P.trash.includes(m)]; put(O, def({ cost: 4 })); put(O, def({ cost: 3 })); const f = await cast('BSC42-089', 'flash'); out.push(on(O), P.trash.includes(f)); return out;`);
  assert.deepEqual(r, [6, true, false, 1, true]);
});

test('K-1868 SD64-RV005: a 7000 BP Spirit, and two Nexuses only with an Incarnate Spirit or Ultimate', async () => {
  const r = await run(`const s = put(P, 'SD64-RV005'), out = [], nx = def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }), lv = bp => ({ levels: [{ lv: 1, cores: 1, bp }] }); put(O, def(lv(8000))); put(O, def(lv(7000))); for (let i = 0; i < 3; i++) put(O, nx, 0);
    await attack(s); out.push(on(O), O.nexus.length); put(P, def({ families: ['Incarnate'], type: 'Ultimate' })); await attack(s); out.push(on(O), O.nexus.length); return out;`);
  assert.deepEqual(r, [1, 3, 1, 1]);
});

test('K-1869 SD67-RV006 and BSC42-090 are cheaper at 3 Life or less', async () => {
  const r = await run(`const c = () => ['SD67-RV006', 'BSC42-090'].map(k => effCost(P, CARDS[k])), out = []; P.life = 4; out.push(c()); P.life = 3; out.push(c()); return out;`);
  assert.deepEqual(r, [[7, 6], [4, 3]]);
});

test('K-1870 SD67-RV006: one target with one symbol, or every 5000 BP Spirit of both sides', async () => {
  const code = `const lv = bp => ({ levels: [{ lv: 1, cores: 1, bp }] }); P.spirits = [put(P, def(lv(5000)))].slice(0, 1); put(O, def({ symbols: 2, ...lv(4000) })); put(O, def(lv(9000))); put(O, def(lv(3000))); await cast('SD67-RV006', 'flash'); return [on(P), on(O)];`;
  const pick = v => d => (/Choose one effect/.test(JSON.stringify(d)) ? v : undefined);
  assert.deepEqual(await run(code, pick(0)), [1, 2]);
  assert.deepEqual(await run(code, pick(1)), [0, 1]);
});

test('K-1871 BSC42-090: any Spirit with four, only Cost 5 with two, both with exactly three', async () => {
  const r = await run(`const out = []; for (const n of [2, 3, 4]) { P.spirits = []; O.spirits = []; for (let i = 0; i < n; i++) put(P, plain); put(O, def({ cost: 9 })); put(O, def({ cost: 5 })); put(O, def({ cost: 9 })); await cast('BSC42-090', 'flash'); out.push(on(O)); } return out;`);
  assert.deepEqual(r, [2, 1, 2]);
});

test('K-1872 BSC42-076: +1000 BP for each exhausted Spirit, only while it fights; all refresh at the End Step on LV2', async () => {
  const r = await run(`const n = put(P, 'BSC42-076', 2), a = put(P, plain), b = put(P, plain), b0 = bpOf(a); b.exhausted = true; const out = [bpOf(a) - b0]; G.step = STEPS.indexOf('ATTACK'); G.attacker = a; a.exhausted = true; out.push(bpOf(a) - b0, bpOf(b) - b0); G.attacker = null; await fireFx(P, 'END_STEP', null, {}); out.push(a.exhausted, b.exhausted); return out;`);
  assert.deepEqual(r, [0, 2000, 0, false, false]);
});

test('K-1873 BS76-077: with Contractor Hephaestus two copies draw two once and keep three cards', async () => {
  const r = await run(`put(P, 'BS76-077', 2); put(P, 'BS76-077', 2); P.hand = cards(2); const out = [], d0 = P.deck.length; await fireFx(P, 'END_STEP', null, {}); out.push(P.hand.length, d0 - P.deck.length); put(P, 'BSC44-CX05', 0); await fireFx(P, 'END_STEP', null, {}); out.push(P.hand.length, d0 - P.deck.length); return out;`);
  assert.deepEqual(r, [2, 0, 3, 2]);
});

test('K-1874 BSC45-060 exhausts every opposing Spirit with the Cost of the attacking Spirit, yours or theirs', async () => {
  const r = await run(`put(P, 'BSC45-060', 3); const s = put(P, def({ cost: 4 })), x = put(O, def({ cost: 4 })), y = put(O, def({ cost: 5 })), z = put(O, def({ cost: 5 })), st = () => [x, y, z].map(t => !!t.exhausted); G.step = STEPS.indexOf('ATTACK'); G.attacker = s; await fireFx(P, 'ALLY_ATTACKS', s, { attacker: s, subject: s }); const out = [st()];
    x.exhausted = false; G.attacker = y; y.exhausted = true; await fireFx(P, 'OPP_ATTACKS', null, { attacker: y, subject: y }); out.push(st()); return out;`);
  assert.deepEqual(r, [[true, false, false], [false, true, true]]);
});

test('K-1875 BSC45-091: Cost 3 cards cost the opponent one more; Bursts of Spirit cards wait while your Cost 6 Spirit attacks', async () => {
  const r = await run(`const k = o => CARDS[def(o)], a = k({ cost: 3 }), b = k({ cost: 4 }), n = k({ cost: 3, type: 'Nexus' }), c0 = [a, b, n].map(x => effCost(O, x)); put(P, 'BSC45-091', 3); const c1 = [a, b, n].map(x => effCost(O, x)), out = [c1.map((x, i) => x - c0[i])];
    G.step = STEPS.indexOf('ATTACK'); const big = put(P, def({ cost: 6 })), low = put(P, def({ cost: 5 })), sp = mkInst(plain), mg = mkInst(def({ type: 'Magic' })); for (const [at, bu] of [[big, sp], [low, sp], [big, mg]]) { G.attacker = at; O.burst = bu; out.push(burstLocked(O)); } return out;`);
  assert.deepEqual(r, [[1, 0, 1], true, false, false]);
});

test('K-1876 BS65-089 returns from the Trash after a discard by The Artificial Partner, Reve only; its Main draws two and discards one', async () => {
  const r = await run(`const h = mkInst('BS65-089'), rv = put(P, 'BS65-CX03'), ot = put(P, plain), out = [], mill = async s => { await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [{ do: 'MILL_OPP', n: 1 }] }); await flushBursts(); out.push(P.hand.includes(h)); }; P.trash = [h]; await mill(ot); await mill(rv); P.hand = []; await cast('BS65-089', 'main'); out.push(P.hand.length); return out;`);
  assert.deepEqual(r, [false, true, 1]);
});

test('K-1877 BSC43-035 adds every revealed Diva named Rias, no other Diva', async () => {
  const r = await run(`const rias = def({ name: 'Rias Test', families: ['Diva'] }), no = def({ name: 'Rias Other' }), dv = def({ families: ['Diva'] }), out = []; for (const top of [[rias, rias], [rias, no], [dv, plain]]) { P.hand = []; P.deck = top.map(x => mkInst(x)).concat(cards(5)); await fireFx(P, 'SUMMONED', put(P, 'BSC43-035')); out.push([P.hand.length, P.deck.length]); } return out;`);
  assert.deepEqual(r, [[2, 5], [1, 6], [0, 7]]);
});

test('K-1878 CB30-037 is safe from destruction with DGP only; in the opposing Attack Step it returns to the Hand and the battle ends', async () => {
  const r = await run(`const s = put(P, 'CB30-037'), k = async () => { G.fxBy = 'opponent'; removeSpirit(P, s, 'destroyed', true); G.fxBy = null; return P.spirits.includes(s); }, out = [bpCompareLocked(s)]; put(P, 'CB30-065', 0); out.push(bpCompareLocked(s), await k()); const L = () => activatable(P, s, 'FLASH').length; G.step = STEPS.indexOf('ATTACK'); G.battleNo = 3; G.attacker = put(O, plain); out.push(L()); G.active = 'opponent'; out.push(L());
    await activateFx(P, s, activatable(P, s, 'FLASH')[0].idx); out.push(P.hand.includes(s), G.battleCut === G.battleNo); return out;`);
  assert.deepEqual(r, [false, true, true, 0, 1, true, true]);
});

test('K-1879 BS71-012: its Curse needs six counters and your turn', async () => {
  const r = await run(`const out = [], go = async (n, act) => { P.count = n; G.active = act; O.spirits = []; put(O, plain); await kill(P, put(P, 'BS71-012')); out.push(on(O)); }; await go(5, 'player'); await go(6, 'player'); await go(6, 'opponent'); return out;`);
  assert.deepEqual(r, [1, 0, 1]);
});

test('K-1880 CB26-046 draws from the deckbottom when summoned and destroyed; LV2 fulfils one reduction symbol of its three cards', async () => {
  const r = await run(`const s = put(P, 'CB26-046', 2), d0 = P.deck.length; await fireFx(P, 'SUMMONED', s); const out = [P.hand.length], ids = ['CB26-071', ...Object.keys(CARDS).filter(k => CARDS[k].name === 'Dragon Kid' || CARDS[k].name === 'DRAGON KID').slice(0, 1)], c = () => ids.map(k => effCost(P, CARDS[k])), c2 = c(); s.cores = 1; const c1 = c(); out.push(c1.map((x, i) => x - c2[i])); await kill(P, s); out.push(P.hand.length); return out;`);
  assert.deepEqual(r, [1, [1, 1], 2]);
});
