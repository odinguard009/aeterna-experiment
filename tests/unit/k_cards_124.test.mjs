import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';

// v0.278.0, first batch of BS60+ cards: every effect against the official Japanese text, with a negative case for each limit.
test('K-1831 BSC42-080 returns from the Trash when the opposing Life is reduced, once per turn for the name; own Life does not count', async () => {
  const r = await run(`const a = mkInst('BSC42-080'), b = mkInst('BSC42-080'); P.trash = [a, b]; const out = [], at0 = put(P, plain);
    await fireFx(P, 'OWN_LIFE_HIT', put(P, plain), { n: 1 }); out.push(P.hand.length);
    await fireFx(P, 'ALLY_LIFE_HIT', at0, { attacker: at0 }); out.push(P.hand.length);
    await fireFx(P, 'ALLY_LIFE_HIT', at0, { attacker: at0 }); out.push(P.hand.length);
    const big = put(O, def({ levels: [{ lv: 1, cores: 1, bp: 6000 }] })), small = put(O, def({ levels: [{ lv: 1, cores: 1, bp: 5000 }] })); P.spirits = [];
    await cast('BSC42-080', 'flash'); out.push(O.spirits.includes(big), O.spirits.includes(small)); return out;`);
  assert.deepEqual(r, [0, 1, 1, true, false]);
});

test('K-1832 BSC42-081 Flash destroys every 3000 BP or less Spirit of both players and draws one card for each', async () => {
  const r = await run(`const lv = bp => ({ levels: [{ lv: 1, cores: 1, bp }] }); put(P, def(lv(3000))); put(O, def(lv(1000))); put(O, def(lv(2000))); const s = put(O, def(lv(4000))), t = put(O, def(lv(12000)));
    await cast('BSC42-081', 'flash'); const a = [on(P), on(O), P.hand.length]; await cast('BSC42-081', 'main'); return [...a, O.spirits.includes(s), O.spirits.includes(t), P.hand.length];`);
  assert.deepEqual(r, [0, 2, 3, true, false, 3]);
});

test('K-1833 BSC42-083: the Main effect sends one core to the Void once per turn, the Flash effect has no such limit', async () => {
  const r = await run(`const s = put(O, def({ levels: [{ lv: 1, cores: 1, bp: 1000 }] }), 9), v = O.void; const out = [];
    await cast('BSC42-083', 'main'); out.push(s.cores); const m = mkInst('BSC42-083'); P.hand = [m]; P.reserve.n = 9; out.push(magicUsable(P, m, 'main'), magicUsable(P, m, 'flash'));
    await cast('BSC42-083', 'flash'); await cast('BSC42-083', 'flash'); out.push(s.cores, O.reserve.n, O.trashCores.n); return out;`);
  assert.deepEqual(r, [8, false, true, 4, 4, 0]);
});

test('K-1834 BSC45-096 returns when the opponent destroys your Spirit, not when you do; its Flash needs an exhausted Cost 4 or less target', async () => {
  const r = await run(`P.trash = [mkInst('BSC45-096')]; const out = []; removeSpirit(P, put(P, plain), 'destroyed', false); await flushBursts(); out.push(P.hand.length);
    removeSpirit(P, put(P, plain), 'destroyed', 'battle'); await flushBursts(); out.push(P.hand.length);
    const a = put(O, def({ cost: 4 })), b = put(O, def({ cost: 4 })), c = put(O, def({ cost: 5 })); b.exhausted = c.exhausted = true; await cast('BSC45-096', 'flash'); out.push(O.spirits.includes(a), O.spirits.includes(b), O.spirits.includes(c)); return out;`);
  assert.deepEqual(r, [0, 1, true, false, true]);
});

test('K-1835 SD66-RV004: the opponent destroys one of their Nexuses, then you one of yours; Flash hits 3000 BP Spirits or 5000 BP Ultimates', async () => {
  const r = await run(`const nx = def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }); put(P, nx, 0); put(P, nx, 0); put(O, nx, 0); put(O, nx, 0); await cast('SD66-RV004', 'main'); const out = [P.nexus.length, O.nexus.length];
    const lv = bp => ({ levels: [{ lv: 1, cores: 1, bp }] }), a = put(O, def(lv(4000))), u = put(O, def({ type: 'Ultimate', ...lv(5000) })); await cast('SD66-RV004', 'flash'); out.push(O.spirits.includes(a), O.spirits.includes(u)); return out;`);
  assert.deepEqual(r, [1, 1, true, false]);
});

test('K-1836 BSC50-034 destroys up to two Nexuses whose effects stay silent and draws one card; without a Nexus there is no draw', async () => {
  const r = await run(`const nx = def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }); await cast('BSC50-034', 'main'); const out = [P.hand.length]; for (let i = 0; i < 3; i++) put(O, nx, 0);
    await cast('BSC50-034', 'main'); out.push(O.nexus.length, P.hand.length); return out;`);
  assert.deepEqual(r, [0, 1, 1]);
});

test('K-1837 BSC42-067: random opposing discard when it leaves through the opponent, both draw when it attacks', async () => {
  const r = await run(`O.hand = cards(3); const a = put(P, 'BSC42-067'); removeSpirit(P, a, 'destroyed', false); await flushBursts(); const out = [O.hand.length]; await kill(P, put(P, 'BSC42-067')); out.push(O.hand.length);
    await attack(put(P, 'BSC42-067')); out.push(O.hand.length, P.hand.length); return out;`);
  assert.deepEqual(r, [3, 2, 3, 1]);
});

test('K-1838 BS61-001 counts a Contract Advent of a Scarlet Flame Spirit on your turn, not a summon and not a normal Advent; two copies do not stack', async () => {
  const r = await run(`put(P, 'BS61-001'); put(P, 'BS61-001'); const s = put(P, def({ families: ['Scarlet Flame'] })), out = []; P.count = 0;
    await fireFx(P, 'ALLY_SUMMONED', s, { subject: s }); out.push(P.count); await fireFx(P, 'ADVENT', s, { adv: true, subject: s }); out.push(P.count);
    s.caSrc = true; await fireFx(P, 'ADVENT', s, { adv: true, subject: s }); out.push(P.count); G.active = 'opponent'; await fireFx(P, 'ADVENT', s, { adv: true, subject: s }); out.push(P.count); return out;`);
  assert.deepEqual(r, [0, 0, 1, 1]);
});

test('K-1839 BS71-076 returns to the Hand and BS71-021 is summoned as Cost 5 when they would be banished', async () => {
  const r = await run(`const m = mkInst('BS71-076'); toBanished(P, m); await flushBursts(); const out = [P.hand.includes(m), P.banished.length];
    const s = mkInst('BS71-021'); P.reserve.n = 4; toBanished(P, s); await flushBursts(); out.push(P.spirits.includes(s), P.banished.includes(s)); P.reserve.n = 9; const t = mkInst('BS71-021'), v = put(O, plain, 5); toBanished(P, t); await flushBursts();
    out.push(P.spirits.includes(t), 9 - P.reserve.n - totalCores(t), v.cores, O.reserve.n); return out;`);
  assert.deepEqual(r, [true, 0, false, true, true, 5, 3, 2]);
});

test('K-1840 BSC42-069 discards one opposing deck card for each core it had', async () => {
  const r = await run(`const n = O.deck.length; await kill(P, put(P, 'BSC42-069', 4)); return n - O.deck.length;`);
  assert.equal(r, 4);
});

test('K-1841 CB26-036: one core per turn over summon and attack; on your Attack Step green NEXT Spirits cannot be destroyed by opposing effects', async () => {
  const r = await run(`const a = put(P, 'CB26-036', 3), sum = () => P.spirits.reduce((n, x) => n + x.cores, 0); await fireFx(P, 'SUMMONED', a, {}); const out = [sum()]; await attack(a); out.push(sum());
    const g = def({ color: 'green', families: ['NEXT'] }), h = def({ color: 'red', families: ['NEXT'] }); P.spirits = [a]; const x = put(P, g), y = put(P, h), src = put(O, plain);
    const go = () => runActions({ p: O, opp: P, src, ctx: {} }, { actions: [{ do: 'DESTROY', all: true, bpLe: 30000 }] });
    await go(); out.push(P.spirits.includes(x), P.spirits.includes(y)); G.step = STEPS.indexOf('MAIN'); await go(); out.push(P.spirits.includes(x)); return out;`);
  assert.deepEqual(r, [4, 4, true, false, false]);
});

test('K-1842 BS61-034: an Armored Beast card to the Removed Zone gives a core; at LV2 it goes there itself when an opposing effect removes it, not when a battle does', async () => {
  const r = await run(`const s = put(P, 'BS61-034', 2), out = []; P.hand = [mkInst(plain)]; await fireFx(P, 'SUMMONED', s, {}); out.push(s.cores, P.removed.length); P.hand = [mkInst(def({ families: ['Armored Beast'] }))]; await fireFx(P, 'SUMMONED', s, {}); out.push(s.cores, P.removed.length);
    const src = put(O, plain), t = put(P, 'BS61-034', 2); P.spirits = [t]; removeSpirit(P, t, 'destroyed', 'battle'); await flushBursts(); out.push(P.removed.includes(t));
    const u = put(P, 'BS61-034', 2); P.spirits = [u]; await runActions({ p: O, opp: P, src, ctx: {} }, { actions: [{ do: 'DESTROY', bpLe: 30000 }] }); await flushBursts(); out.push(P.removed.includes(u), P.trash.includes(u)); return out;`);
  assert.deepEqual(r, [2, 0, 3, 1, false, true, false]);
});

test('K-1843 CB30-018: your own Spirit first, then the opponent destroys one; an Enemy Spirit destroyed draws a card at LV2', async () => {
  const r = await run(`const s = put(P, 'CB30-018', 3), a = put(P, def({ families: ['Enemy'], levels: [{ lv: 1, cores: 1, bp: 1000 }] })); put(O, plain); put(O, plain); await fireFx(P, 'SUMMONED', s, {}); await flushBursts(); const out = [on(P), on(O), P.hand.length]; await kill(P, put(P, plain)); out.push(P.hand.length); return out;`);
  assert.deepEqual(r, [1, 1, 1, 1]);
});

test('K-1844 BSC49-094 costs 2 only on the opposing Attack Step; refreshed Spirits without a Brave cannot attack', async () => {
  const r = await run(`const k = CARDS['BSC49-094'], out = []; const c0 = effCost(P, k); G.active = 'opponent'; out.push(effCost(P, k) < c0 || c0 <= 2); const o1 = effCost(P, k); G.step = STEPS.indexOf('ATTACK'); out.push(o1, effCost(P, k)); G.active = 'player';
    const a = put(P, plain), b = put(P, plain); b.brave = mkInst(Object.keys(CARDS).find(i => CARDS[i].type === 'Brave')); a.exhausted = b.exhausted = true; await cast('BSC49-094', 'flash'); out.push(a.exhausted, b.exhausted, a.noAtkTurn === G.turnNo, b.noAtkTurn === G.turnNo); return out;`);
  assert.deepEqual(r.slice(3), [false, false, true, false]); assert.ok(r[2] <= 2 && r[2] <= r[1]);
});

test('K-1845 BS69-083 comes back on your End Step for two cores of a Hermes Grandwalker Nexus only', async () => {
  const r = await run(`P.trash = [mkInst('BS69-083')]; const src = put(P, plain); const t = put(P, 'BS45-087', 5); await fireFx(P, 'END_STEP', src, {}); const out = [P.hand.length, t.cores]; const h = put(P, 'BS45-X07', 3); await fireFx(P, 'END_STEP', src, {}); out.push(P.hand.length, h.cores, t.cores);
    const a = put(O, plain), b = put(O, plain); b.exhausted = true; await cast('BS69-083', 'flash'); out.push(O.spirits.includes(a), O.deck[O.deck.length - 1] === b); return out;`);
  assert.deepEqual(r, [0, 5, 1, 1, 5, true, true]);
});

test('K-1846 BSC42-031 refreshes your Crush Spirits when your effect discards from the opposing Deck on your Attack Step, once', async () => {
  const r = await run(`const crush = Object.keys(CARDS).find(i => CARDS[i].type === 'Spirit' && fxMatch(CARDS[i], { keyword: 'Crush' })), s = put(P, 'BSC42-031'), a = put(P, crush, 1), b = put(P, plain), out = [];
    const mill = async () => { a.exhausted = b.exhausted = true; await runActions({ p: P, opp: O, src: s, ctx: {} }, { actions: [{ do: 'MILL_OPP', n: 1 }] }); await flushBursts(); out.push(a.exhausted, b.exhausted); };
    await mill(); G.step = STEPS.indexOf('ATTACK'); await mill(); await mill(); return out;`);
  assert.deepEqual(r, [true, true, false, true, true, true]);
});

test('K-1847 BS67-019 leaves the Hand for the Removed Zone when a Jade Thunder card arrives, and a core comes to the Reserve', async () => {
  const r = await run(`const h = [mkInst('BS67-019'), mkInst('BS67-019')]; P.hand = h.slice(); const f = { families: ['Jade Thunder'] }, out = [], sum = async o => { const x = put(P, def(o), 1); await fireFx(P, 'ALLY_SUMMONED', x, { subject: x }); out.push(P.removed.length, P.reserve.n); };
    await sum({}); await sum(f); await sum(f); return out;`);
  assert.deepEqual(r, [0, 0, 1, 1, 1, 1]);
});

test('K-1848 BS64-030: +1 counter, and +1 for each The Zero Partner, Wiz including Soul State', async () => {
  const r = await run(`P.count = 0; await kill(P, put(P, 'BS64-030')); const out = [P.count]; P.soulState = [mkInst('BS64-CX03')]; await kill(P, put(P, 'BS64-030')); out.push(P.count); return out;`);
  assert.deepEqual(r, [1, 3]);
});

test('K-1849 BSC48-049: a Nexus and every 5000 BP Spirit, 10000 BP when the Soul Core paid', async () => {
  const r = await run(`const lv = bp => ({ levels: [{ lv: 1, cores: 1, bp }] }), set = () => { O.spirits = []; O.nexus = []; put(O, def(lv(5000))); put(O, def(lv(9000))); put(O, def({ type: 'Nexus', levels: [{ lv: 1, cores: 0 }] }), 0); }; set();
    await cast('BSC48-049', 'flash'); const out = [on(O), O.nexus.length]; set(); const src = mkInst('BSC48-049'); src.soulPaid = true; await runActions({ p: P, opp: O, src, ctx: { soulPaid: true } }, { actions: CARDS['BSC48-049'].magic.actions }); out.push(on(O), O.nexus.length); return out;`);
  assert.deepEqual(r, [1, 0, 0, 0]);
});

test('K-1850 CB24-074 is Cost 4 while your Drive attacks (a DriveCat is no Drive) and returns an exactly-named Tridoron only', async () => {
  const r = await run(`const k = CARDS['CB24-074'], c = () => effCost(P, k), a = put(P, 'CB24-X01'), b = put(P, 'BSC25-021'), out = []; P.spirits = [a, b]; const c0 = c(); G.step = STEPS.indexOf('ATTACK'); G.attacker = b; const c1 = c(); G.attacker = a; const c2 = c(); G.attacker = null;
    P.trash = [mkInst('CB24-X01'), mkInst('CB24-066')]; put(O, plain); await cast('CB24-074', 'flash'); return [c0 - c1, c0 - c2, P.hand.map(x => x.id), on(O)];`);
  assert.deepEqual(r, [0, 2, ['CB24-066'], 0]);
});

test('K-1851 CB30-073 costs one less for each core on your DGP (at most 6) and returns two Spirits and two Ultimates', async () => {
  const r = await run(`const k = CARDS['CB30-073'], c0 = effCost(P, k), n = put(P, 'CB30-065', 3), c1 = effCost(P, k); n.cores = 9; const c2 = effCost(P, k); const u = def({ type: 'Ultimate' }); for (let i = 0; i < 3; i++) { put(O, plain); put(O, u); }
    await cast('CB30-073', 'flash'); return [c0 - c1, c0 - c2, O.spirits.filter(x => CARDS[x.id].type === 'Spirit').length, O.spirits.filter(x => CARDS[x.id].type === 'Ultimate').length];`);
  assert.deepEqual(r, [3, 6, 1, 1]);
});

test('K-1852 BS63-032 is summoned from the Hand after a High Speed summon with 8 counters, and exhausts two', async () => {
  const r = await run(`const h = mkInst('BS63-032'), s = put(P, plain); P.hand = [h]; P.reserve.n = 3; for (let i = 0; i < 3; i++) put(O, plain); const out = [], go = async () => { await fireFx(P, 'ALLY_SUMMONED', s, { subject: s }); out.push(P.spirits.includes(h), O.spirits.filter(x => x.exhausted).length); };
    P.count = 8; await go(); s.viaHS = true; P.count = 7; await go(); P.count = 8; await go(); return out;`);
  assert.deepEqual(r, [false, 0, false, 0, true, 2]);
});

test('K-1853 BS71-003 is summoned for one cost when a Thunder-Z Spirit manifests, not on a normal summon', async () => {
  const r = await run(`const h = mkInst('BS71-003'), s = put(P, 'BS71-005'); P.hand = [h]; P.reserve.n = 2; const out = []; await fireFx(P, 'ALLY_SUMMONED', s, { subject: s }); out.push(P.spirits.includes(h)); s.viaKind = 'mani'; await fireFx(P, 'ALLY_SUMMONED', s, { subject: s }); out.push(P.spirits.includes(h), P.reserve.n, h.cores); return out;`);
  assert.deepEqual(r, [false, true, 0, 1]);
});

test('K-1833b a core sent to the Void by an effect stays counted: BSC42-083 Main and the counter paid by BS60-013 (found by the auto deck bench, 2026-12-26)', async () => {
  const r = await run(`const out = [], sum = p => p.life + p.reserve.n + p.trashCores.n + p.count + p.void + fieldList(p).reduce((a, i) => a + i.cores, 0); const s = put(O, def({ levels: [{ lv: 1, cores: 1, bp: 1000 }] }), 5), a = sum(O);
    await cast('BSC42-083', 'main'); out.push(s.cores, sum(O) - a);
    const v = put(P, 'BS60-013', 3); P.count = 2; const b = sum(P); G.fxBy = 'opponent'; removeSpirit(P, v, 'destroyed', true); out.push(P.spirits.includes(v), v.exhausted, P.count, sum(P) - b);
    P.count = 0; removeSpirit(P, v, 'destroyed', true); out.push(P.spirits.includes(v)); G.fxBy = null; return out;`);
  assert.deepEqual(r, [4, 0, true, true, 1, 0, false]);
});
