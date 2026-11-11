// Lane K sweep, batch 2 (2026-11 upgrade run): behaviour of the cards whose action shapes were not used by a complete card before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const run = async body => { const { page } = await sharedBoard(); return page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent, C = BS.CARDS; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
  const pick = f => Object.keys(C).find(k => !C[k].token && !(C[k].effects || []).length && !C[k].partial && f(C[k]));
  const sp = (bp, extra) => { const k = pick(c => c.type === 'Spirit' && c.levels[0].bp === bp && c.levels[0].cores === 1 && (!extra || extra(c))); const i = BS.mkInst(k); i.cores = 1; return i; };
  const me = (id, cores) => { const i = BS.mkInst(id); i.cores = cores; P.spirits.push(i); return i; };
  ${body} })()`); };

test('KU-010 "destroy two": BSC19-010 and BS31-012 take two targets inside the BP bound; BSC19-036 returns two', async () => {
  assert.deepEqual(await run(`const m = me('BSC19-010', 2); O.spirits = [sp(1000), sp(2000), sp(3000), sp(5000)]; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return O.spirits.map(BS.bpOf);`), [1000, 5000]);
  assert.deepEqual(await run(`const m = me('BS31-012', 1); O.spirits = [sp(3000), sp(5000), sp(8000), sp(10000)]; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return O.spirits.map(BS.bpOf);`), [3000, 10000]);
  assert.deepEqual(await run(`const m = me('BSC19-036', 2); O.spirits = [sp(3000), sp(5000), sp(4000), sp(8000)]; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return { left: O.spirits.map(BS.bpOf), hand: O.hand.length };`), { left: [3000, 8000], hand: 2 });
});

test('KU-011 BS31-012: with the Soul Core on it the attack destroys an Ultimate of 20000 BP or less only; without the Soul Core nothing', async () => {
  const r = await run(`const m = me('BS31-012', 3); m.soul = true; const u = Object.keys(C).filter(k => C[k].type === 'Ultimate' && !C[k].token).slice(0, 40).map(k => { const i = BS.mkInst(k); i.cores = (C[k].levels[C[k].levels.length - 1].cores || 5); return i; });
    const lo = u.filter(i => BS.bpOf(i) <= 20000 && BS.bpOf(i) > 0); O.spirits = u.filter(i => BS.bpOf(i) > 20000).slice(0, 1).concat([lo[0], sp(3000)]); const b = O.spirits.map(BS.bpOf);
    await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); const a1 = O.spirits.map(BS.bpOf); m.soul = false; O.spirits.push(lo[1]); const n = O.spirits.length; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return { b, a1, noSoul: n - O.spirits.length };`);
  assert.equal(r.b.length, 3, JSON.stringify(r)); assert.ok(r.b[0] > 20000 && r.b[1] <= 20000); assert.deepEqual(r.a1, [r.b[0], 3000], 'the big Ultimate and the Spirit stay'); assert.equal(r.noSoul, 0);
});

test('KU-012 BS27-044 destroys a Brave Spirit of Cost 8 or less only; BS09-043 destroys every Spirit with Assault; BS15-007 pays a discard for the 10000+ BP target', async () => {
  assert.deepEqual(await run(`const m = me('BS27-044', 1); const br = Object.keys(C).find(k => C[k].type === 'Brave' && !C[k].token); const mk = f => { const k = pick(c => c.type === 'Spirit' && c.levels[0].cores === 1 && f(c)); const i = BS.mkInst(k); i.cores = 1; return i; };
    const a = mk(c => c.cost <= 8), b = mk(c => c.cost <= 8 && c.cost >= 3), hi = mk(c => c.cost >= 9); b.brave = BS.mkInst(br); hi.brave = BS.mkInst(br); O.spirits = [a, hi, b]; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return O.spirits.map(x => (C[x.id].cost <= 8 ? 'low' : 'high') + (x.brave ? 'B' : ''));`), ['low', 'highB']);
  assert.deepEqual(await run(`const m = me('BS09-043', 1); const as = Object.keys(C).filter(k => C[k].type === 'Spirit' && !C[k].token && BS.fxMatch(C[k], { keyword: 'Assault' })).slice(0, 2).map(k => { const i = BS.mkInst(k); i.cores = 1; return i; }); O.spirits = as.concat([sp(3000)]); await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return { assault: as.length, left: O.spirits.map(BS.bpOf) };`), { assault: 2, left: [3000] });
  assert.deepEqual(await run(`const m = me('BS15-007', 1); O.spirits = [sp(4000), sp(8000), sp(10000)]; P.hand = [BS.mkInst(pick(c => c.type === 'Spirit'))]; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return { left: O.spirits.map(BS.bpOf), hand: P.hand.length };`), { left: [8000], hand: 0 });
});

test('KU-013 BSC19-030 (Nexus, then a Red Spirit, to the Hand), BS16-056 (one core from every opposing Spirit), BS06-060 (opposing Spirits arrive exhausted only while it is exhausted)', async () => {
  assert.deepEqual(await run(`const m = me('BSC19-030', 3); O.nexus = [BS.mkInst(pick(c => c.type === 'Nexus'))]; const col = c => (c.colors && c.colors.length ? c.colors : [c.symbol]); O.spirits = [sp(3000, c => col(c).join() === 'blue'), sp(3000, c => col(c).join() === 'red')];
    await BS.fireFx(P, 'SUMMONED', m, { subject: m }); const a = [O.nexus.length, O.spirits.length]; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return { a, left: O.spirits.map(x => col(C[x.id]).join()) };`), { a: [0, 2], left: ['blue'] });
  assert.deepEqual(await run(`const m = me('BS16-056', 1); const a = sp(3000), b = sp(4000); a.cores = 2; b.cores = 3; O.spirits = [a, b]; const r0 = O.reserve.n; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return [a.cores, b.cores, O.reserve.n - r0];`), [1, 2, 2]);
  assert.deepEqual(await run(`const m = me('BS06-060', 2); await BS.fireFx(P, 'SUMMONED', m, { subject: m }); const ex = m.exhausted; G.active = O.key; const id = pick(c => c.type === 'Spirit' && c.cost <= 2); const x = BS.mkInst(id); O.hand = [x]; await BS.summonFree(O, x); const r1 = x.exhausted; m.exhausted = false; const y = BS.mkInst(id); O.hand = [y]; await BS.summonFree(O, y); return [ex, r1, y.exhausted];`), [true, true, false]);
});

test('KU-014 BS14-005 (Cost 4 or less Spirit back from the Trash, a Cost 6 one stays), BS12-003 (destroyed at LV1: only a Spirit of 3000 BP or less dies), BS25-032 (the core goes to another Artificial Soldier)', async () => {
  assert.deepEqual(await run(`const m = me('BS14-005', 1); const lo = BS.mkInst(pick(c => c.type === 'Spirit' && c.cost <= 4 && !c.burst)), hi = BS.mkInst(pick(c => c.type === 'Spirit' && c.cost >= 6 && !c.burst)); P.trash = [hi, lo]; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return [P.hand.length, P.trash.length, C[P.trash[0].id].cost >= 6];`), [1, 1, true]);
  assert.deepEqual(await run(`const m = BS.mkInst('BS12-003'); m.lostLv = 0; P.trash.push(m); O.spirits = [sp(5000), sp(3000)]; await BS.fireFx(P, 'DESTROYED', m, { subject: m }); return O.spirits.map(BS.bpOf);`), [5000]);
  assert.deepEqual(await run(`const m = me('BS25-032', 1); const f = Object.keys(C).find(k => C[k].type === 'Spirit' && (C[k].families || []).includes('Artificial Soldier') && k !== 'BS25-032'); const o = me(f, 1); const x = me(pick(c => c.type === 'Spirit' && !(c.families || []).includes('Artificial Soldier')), 1); P.void = 5; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return [m.cores, o.cores, x.cores];`), [1, 2, 1]);
});

test('KU-015 sweep batch 3: Void core to any / another own Spirit, two cores from one opposing Spirit, a named-ally condition, bounce by this Spirit\'s cost, +BP when it blocks', async () => {
  assert.deepEqual(await run(`const m = me('BSC22-065', 1); P.void = 5; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return m.cores;`), 2, 'alone, the core goes to itself');
  assert.deepEqual(await run(`const m = me('BSC22-066', 2); P.void = 5; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); const alone = m.cores; const o = me(pick(c => c.type === 'Spirit'), 1); await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return [alone, m.cores, o.cores];`), [2, 2, 2], '"another Spirit": never itself');
  assert.deepEqual(await run(`const m = me('BSC24-022', 1); const a = sp(3000); a.cores = 3; O.spirits = [a]; const r0 = O.reserve.n; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return [a.cores, O.reserve.n - r0];`), [1, 2]);
  assert.deepEqual(await run(`const m = me('BSC25-015', 1); const a = sp(3000); a.cores = 5; O.spirits = [a]; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); const c1 = a.cores; const e = Object.keys(C).find(k => C[k].name === 'The HolyDemon Esperanza'); if (!e) return [c1, 'no Esperanza card']; me(e, 1); await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return [c1, a.cores];`), [4, 1], 'one core alone; one + two with Esperanza');
  assert.deepEqual(await run(`const m = me('BSC26-035', 1); const lo = (() => { const k = pick(c => c.type === 'Spirit' && c.cost <= 3 && c.levels[0].cores === 1); const i = BS.mkInst(k); i.cores = 1; return i; })(), hi = (() => { const k = pick(c => c.type === 'Spirit' && c.cost >= 4 && c.levels[0].cores === 1); const i = BS.mkInst(k); i.cores = 1; return i; })(); O.spirits = [hi, lo]; G.attacker = m; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return [O.spirits.length, O.spirits[0] === hi, O.hand.length];`), [1, true, 1], 'Cost 3: only the Cost 3 or less Spirit returns');
  assert.deepEqual(await run(`const m = me('BSC22-081', 1); const b0 = BS.bpOf(m); G.active = O.key; await BS.fireFx(P, 'BLOCKS', m, { blocker: m, subject: m }); return BS.bpOf(m) - b0;`), 4000);
});

test('KU-016 sweep batch 4: P14-01 (3000, or 5000 with an Ultimate), CB06-049 (Nexus to the Hand, or to the deckbottom with an Ex-Aid), CB02-007 (two cores only when it destroyed), KF-09 (refresh on destruction), P018 (core to a Windstorm Spirit only)', async () => {
  assert.deepEqual(await run(`const m = me('P14-01', 1); O.spirits = [sp(5000), sp(3000)]; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); const a = O.spirits.map(BS.bpOf); const u = Object.keys(C).find(k => C[k].type === 'Ultimate' && !C[k].token); const ui = BS.mkInst(u); ui.cores = 5; P.spirits.push(ui); await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return [a, O.spirits.length];`), [[5000], 0]);
  assert.deepEqual(await run(`const m = me('CB06-049', 1); const nid = pick(c => c.type === 'Nexus'); O.nexus = [BS.mkInst(nid)]; const d0 = O.deck.length; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); const a = [O.nexus.length, O.hand.length, O.deck.length - d0];
    const ex = Object.keys(C).find(k => C[k].type === 'Spirit' && /Ex-Aid/.test(C[k].name) && !C[k].token); me(ex, 1); O.nexus = [BS.mkInst(nid)]; const h1 = O.hand.length, d1 = O.deck.length; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return [a, [O.nexus.length, O.hand.length - h1, O.deck.length - d1]];`), [[0, 1, 0], [0, 0, 1]]);
  assert.deepEqual(await run(`const m = me('CB02-007', 1); P.void = 9; O.spirits = [sp(8000)]; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); const none = m.cores; O.spirits = [sp(4000)]; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return [none, m.cores, O.spirits.length];`), [1, 3, 0]);
  assert.deepEqual(await run(`const m = BS.mkInst('KF-09'); m.lostLv = 1; P.trash.push(m); const o = me(pick(c => c.type === 'Spirit'), 1); o.exhausted = true; await BS.fireFx(P, 'DESTROYED', m, { subject: m }); const r = o.exhausted; const m1 = BS.mkInst('KF-09'); m1.lostLv = 0; o.exhausted = true; await BS.fireFx(P, 'DESTROYED', m1, { subject: m1 }); return [r, o.exhausted];`), [false, true], 'LV2 refreshes, LV1 does not');
  assert.deepEqual(await run(`const m = me('P018', 1); P.void = 9; const plain = me(pick(c => c.type === 'Spirit'), 1); await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); const a = [m.cores, plain.cores]; const w = Object.keys(C).find(k => C[k].type === 'Spirit' && !C[k].token && BS.fxMatch(C[k], { keyword: 'Windstorm' })); const wi = me(w, 1); await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return [a, wi.cores, plain.cores];`), [[1, 1], 2, 1]);
});

test('KU-017 sweep batch 5 (During Seal): BS37-034 +3 cores, +5 while sealed; BS36-003 draws one, two while sealed; BS39-020 gains +5000 BP only while braved at LV2', async () => {
  assert.deepEqual(await run(`const m = me('BS37-034', 1); P.void = 20; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); const a = m.cores; P.lifeSoul = true; m.cores = 1; await BS.fireFx(P, 'SUMMONED', m, { subject: m }); return [a, m.cores];`), [4, 6]);
  assert.deepEqual(await run(`const m = me('BS36-003', 2); for (let j = 0; j < 6; j++) P.deck.push(BS.mkInst(pick(c => c.type === 'Spirit'))); const h0 = P.hand.length; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); const a = P.hand.length - h0; P.lifeSoul = true; await BS.fireFx(P, 'ATTACKS', m, { attacker: m, subject: m }); return [a, P.hand.length - h0 - a];`), [1, 2]);
  assert.deepEqual(await run(`const m = me('BS39-020', 3); const b0 = BS.bpOf(m); const br = Object.keys(C).find(k => C[k].type === 'Brave' && !C[k].token && !(C[k].effects || []).length); m.brave = BS.mkInst(br); const b1 = BS.bpOf(m) - BS.braveBp(m); m.cores = 1; const lv1 = BS.bpOf(m) - BS.braveBp(m); return [b1 - b0, lv1 === C['BS39-020'].levels[0].bp];`), [5000, true]);
});
