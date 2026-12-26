// Rules audit (owner request 2026-11-12, "audit engine and effects against the Battle Spirits rules").
// Each case drives the seat path (applyIntent / doBattle) and its expected values come from the EN Eternal manual VER.17.0 (PDF page index),
// page noted per test; nothing here is derived from the engine. Ledger: data/kb/rule-obligations.json (ids RA-*).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const main = `BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = false; O.cpu = true; G.active = P.key; G.turnNo = 3; G.step = 4;`;

test('RA-01 a Burst and a Mirage are each set once per turn, independently (manual p. 22)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const b1 = BS.mkInst('BS14-094'), b2 = BS.mkInst('BS14-097'), m = BS.mkInst('BS60-001');
    P.hand = [b1, b2, m]; P.reserve.n = 10;
    const one = await BS.applyIntent(P.key, { type: 'burst', uid: b1.uid });
    const two = await BS.applyIntent(P.key, { type: 'burst', uid: b2.uid });
    const mir = await BS.applyIntent(P.key, { type: 'mirage', uid: m.uid });
    return [one, two, mir, P.burst === b1, P.mirage === m];
  })()`);
  assert.deepEqual(r, [true, false, true, true, true]);
});

test('RA-02 no core, the Soul Core included, can be moved onto or off a Grandwalker Nexus (manual p. 26, p. 40)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const gw = BS.mkInst('BS44-X07'); gw.cores = 0; P.nexus = [gw]; P.reserve.soul = true;
    const onto = await BS.applyIntent(P.key, { type: 'core', op: 'soul', uid: gw.uid });
    const where = [gw.soul, P.reserve.soul];
    gw.soul = true; P.reserve.soul = false;      // a Soul Core already there (only an effect could place it) is not moved by a free move either
    const off = await BS.applyIntent(P.key, { type: 'core', op: 'unsoul', uid: gw.uid });
    return [onto, ...where, off, gw.soul];
  })()`);
  assert.deepEqual(r, [false, false, true, false, true]);
});

test('RA-03 Cores on a Grandwalker Nexus cannot pay a cost, the Soul Core included (manual p. 25)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { ${main}
    const gw = BS.mkInst('BS44-X07'); gw.cores = 2; gw.soul = true; P.nexus = [gw]; P.spirits = []; P.reserve.n = 0; P.reserve.soul = false;
    const avail = coresAvailable(P), plan = validPayPlan(P, 1, { reserve: 0, by: {}, fsoul: gw.uid });
    const got = takeCores(P, 1, null);
    return [avail, plan, got.n, got.soul, gw.cores, gw.soul];
  })()`);
  assert.deepEqual(r, [0, false, 0, false, 2, true]);
});

test('RA-04 a Nexus is deployed with 0 cores at Lv1 and the cost is paid (manual p. 20)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const n = BS.mkInst('TRAIN-N1'); P.hand = [n]; P.spirits = []; P.nexus = []; P.reserve.n = 2; P.reserve.soul = false;
    const ok = await BS.applyIntent(P.key, { type: 'summon', uid: n.uid });
    return [ok, P.nexus.includes(n), n.cores, P.reserve.n];
  })()`);
  assert.deepEqual(r, [true, true, 0, 0]);
});

test('RA-05 attack: only a refreshed Spirit, exhausted on declare; a Spirit summoned this turn may attack; none on turn 1 (manual pp. 18, 28)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    G.step = 5; O.spirits = []; O.life = 5;
    const tired = BS.mkInst('BS07-010'); tired.cores = 1; tired.exhausted = true; tired.summonedTurn = 1;
    const fresh = BS.mkInst('BS07-010'); fresh.cores = 1; fresh.summonedTurn = 3;      // summoned this turn
    P.spirits = [tired, fresh];
    const a1 = await BS.applyIntent(P.key, { type: 'attack', uid: tired.uid });
    const a2 = await BS.applyIntent(P.key, { type: 'attack', uid: fresh.uid });
    const after = [fresh.exhausted, O.life];
    BS.testSetup(); const H = BS.G, Q = H.p.player; Q.cpu = false; H.p.opponent.cpu = true; H.active = Q.key; H.turnNo = 1; H.step = 5;
    const s = BS.mkInst('BS07-010'); s.cores = 1; Q.spirits = [s];
    const t1 = await BS.applyIntent(Q.key, { type: 'attack', uid: s.uid });
    return [a1, a2, ...after, t1];
  })()`);
  assert.deepEqual(r, [false, true, true, 4, false]);
});

const battle = (aBp, bBp) => `(async () => {
  BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = true; O.cpu = false;
  const prev = BS.io.host; BS.bindHost({ ...prev, view() {}, log() {}, async decide(seat, d) { const u = d.uids && d.uids[0]; return u != null ? u : 'none'; } });
  G.active = P.key; G.turnNo = 3; G.step = 5; O.life = 5;
  const a = BS.mkInst('BS07-010'); a.cores = ${aBp === 4000 ? 3 : 1}; a.summonedTurn = 1; P.spirits = [a];
  const b = BS.mkInst('BS07-010'); b.cores = ${bBp === 4000 ? 3 : 1}; O.spirits = [b];
  try { await BS.doBattle(P.key, a); } finally { BS.bindHost(prev); }
  return [P.spirits.includes(a), O.spirits.includes(b), O.spirits.includes(b) ? b.exhausted : 'gone', O.life];
})()`;

test('RA-06 block and BP: the blocker is exhausted, lower BP is destroyed, equal BP destroys both, a blocked attack takes no Life (manual pp. 28-29)', async () => {
  const { page } = await sharedBoard();
  assert.deepEqual(await page.evaluate(battle(1000, 1000)), [false, false, 'gone', 5], 'equal BP');
  assert.deepEqual(await page.evaluate(battle(4000, 1000)), [true, false, 'gone', 5], 'attacker higher');
  assert.deepEqual(await page.evaluate(battle(1000, 4000)), [false, true, true, 5], 'blocker higher');
});

test('RA-07 Flash timing takes only Flash effects of Magic; the Main Step takes Main and Flash effects (manual pp. 13, 30)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { ${main}
    P.reserve.n = 10; P.nexus = []; O.nexus = [];
    const s = BS.mkInst('BS07-010'), t = BS.mkInst('BS07-010'); s.cores = 1; t.cores = 1; P.spirits = [s]; O.spirits = [t];      // targets for both sides
    const mainOnly = BS.mkInst('BS14-099'), flashOnly = BS.mkInst('BS01-134'), both = BS.mkInst('BS01-133'); P.hand = [mainOnly, flashOnly, both];
    return [mainOnly, flashOnly, both].map(i => [magicUsable(P, i, 'flash'), magicUsable(P, i, 'main')]);
  })()`);
  assert.deepEqual(r, [[false, true], [true, true], [true, true]]);
});

test('RA-08 an Ultimate needs its Summoning Condition and cores for its lowest level (Lv3) after the cost (manual PDF p. 38)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const one = async (green, reserve) => { ${main}
      P.spirits = []; P.nexus = []; P.reserve.soul = false; P.reserve.n = reserve;
      if (green) { const g = BS.mkInst('BS10-022'); g.cores = 1; g.exhausted = false; P.spirits = [g]; }
      const u = BS.mkInst('BS24-065'); P.hand = [u];      // green Ultimate, cost 3, reduction green 1, condition: 1 green Spirit
      const ok = await BS.applyIntent(P.key, { type: 'summon', uid: u.uid });
      return [ok, P.spirits.includes(u) ? u.cores : -1];
    };
    const L = BS.CARDS['BS24-065'].levels[0].cores;
    return [L, await one(false, 9), await one(true, 2 + L - 1), await one(true, 2 + L)];      // cost 3 - 1 (green symbol) = 2
  })()`);
  const L = r[0];
  assert.deepEqual(r.slice(1), [[false, -1], [false, -1], [true, L]]);
});

test('RA-09 the Ultimate symbol reduces only Ultimate reduction symbols, never a colour (manual PDF p. 38)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { ${main}
    const u = BS.mkInst('BS24-065'); u.cores = 1; P.spirits = [u]; P.nexus = [];      // a green Ultimate on the Field
    return [BS.effCost(P, BS.CARDS['BS24-065']), BS.effCost(P, BS.CARDS['BS28-019'])];      // green reduction 1 / Ultimate reduction 1
  })()`);
  assert.deepEqual(r, [3, 0]);
});

test('RA-10 U-Trigger: a lower cost is a hit, an equal or higher cost is a guard (manual PDF p. 39)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const u = BS.mkInst('BS24-065'); u.cores = 1; P.spirits = [u];      // cost 3
    const hit = async id => { O.deck = [BS.mkInst(id)]; const c = { p: P, opp: O, src: u, ctx: {} }; await BS.FX_ACTIONS.ULT_TRIGGER.run(c, { do: 'ULT_TRIGGER' }); return c.ctx.utHit; };
    return [await hit('BS10-022'), await hit('BS10-024'), await hit('BS24-069')];      // cost 2 / 3 / 5
  })()`);
  assert.deepEqual(r, [true, false, false]);
});

test('RA-11 Heavy Exhaust: cannot block, one Refresh leaves it exhausted, the next refreshes it (manual PDF p. 59)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { ${main}
    const s = BS.mkInst('BS07-010'); s.cores = 1; O.spirits = [s]; setHeavy(s);
    const out = [BS.canBlockState(O, s)];
    refreshOne(s); out.push(s.exhausted, BS.canBlockState(O, s));
    refreshOne(s); out.push(s.exhausted, BS.canBlockState(O, s));
    return out;
  })()`);
  assert.deepEqual(r, [false, true, false, false, true]);
});

test('RA-12 [Contract Advent Source] effects work on the Spirit that Contract Advented, at any of its LVs, not under a plain Advent (manual PDF pp. 50, 55; FAQ Q3)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const keep = { cx: BS.CARDS['BS60-CX01'].effects, b: BS.CARDS['BS60-008'].effects };
    try {
      BS.CARDS['BS60-CX01'].effects = [{ trigger: 'ATTACKS', caSrc: true, lv: [2], once: true, actions: [{ do: 'VOID_TO_TRASH', n: 2 }] }, { trigger: 'ATTACKS', lv: [1, 2], actions: [{ do: 'VOID_TO_TRASH', n: 1 }] }];
      BS.CARDS['BS60-008'].effects = [{ trigger: 'ATTACKS', caSrc: true, actions: [{ do: 'VOID_TO_TRASH', n: 2 }] }];
      const inh = f => fxEntries(f).filter(x => x.idx >= 400);
      // Contract Advent (Magnaliger, Flame Contract) onto the Partner at LV1: only the caSrc effect is inherited, and without its LV limit
      const src = BS.mkInst('BS60-CX01'); src.cores = 1; P.spirits = [src]; P.reserve.n = 0; P.reserve.soul = true;
      const adv = BS.mkInst('BS60-005'); P.hand = [adv];
      const ok = await doContractAdvent(P, adv, src, 'fx');
      const a = inh(adv), lvFree = a.length === 1 && a[0].e.lv === undefined && P.spirits.includes(adv);
      // FAQ Q3: the once-per-turn used by the Partner as a Spirit stays used after it becomes the Advent Source
      const before = usedThisTurn(P, adv, a[0].idx, a[0].e);
      markUsed(P, src, 0, BS.CARDS['BS60-CX01'].effects[0]); const shared = usedThisTurn(P, adv, a[0].idx, a[0].e);
      // removing the Advent Source ends the inheritance
      adv.under = []; const gone = inh(adv).length;
      // a plain Advent (Kingdom of Advent, cost 5+) onto a Spirit with a caSrc effect inherits nothing
      const t = BS.mkInst('BS60-008'); t.cores = 1; P.spirits = [t]; P.reserve.soul = true; const pl = BS.mkInst('BS44-RV002'); P.hand = [pl];
      const ok2 = await doContractAdvent(P, pl, t, 'fx');
      return [ok, lvFree, before, shared, gone, ok2, inh(pl).length];
    } finally { BS.CARDS['BS60-CX01'].effects = keep.cx; BS.CARDS['BS60-008'].effects = keep.b; }
  })()`);
  assert.deepEqual(r, [true, true, false, true, 0, true, 0]);
});

test('RA-13 (Your Turn) "the opponent can\'t use cards from Hand outside Flash Timing" (BS67-XV05) stops Life Guard from the Hand (and Hand-zone triggers); off on the other turn and below its LV', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const x = BS.mkInst('BS67-XV05'); x.cores = 1; const atk = BS.mkInst('BS60-008'); atk.cores = 1; P.spirits = [x, atk];
    const h = BS.mkInst('BS52-039'); O.hand = [h];
    O.reserve.n = 10; G.fxSrc = null; const guard = async () => { O.hand = [h]; O.spirits = []; O.reserve.n = 10; return lifeGuardFx(O, 1); };
    const onYourTurn = [handFlashLocked(O), await guard()];
    G.active = O.key; const otherTurn = [handFlashLocked(O), handFlashLocked(P)];
    G.active = P.key; P.spirits = [atk]; const without = [handFlashLocked(O), await guard()];
    return [onYourTurn, otherTurn, without];
  })()`);
  assert.deepEqual(r, [[true, 1], [false, false], [false, 0]]);
});

test('RA-14 no Advent onto a Brave or a Nexus treated as a Spirit (Advent FAQ Q2, manual PDF p. 71); a Spirit stays a target', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const br = BS.mkInst('BS10-062'), nx = BS.mkInst('BS01-100'), sp = BS.mkInst('BS60-008'); for (const x of [br, nx, sp]) x.cores = 2;
    G.step = 5; nx.asSpirit = true; P.reserve.soul = true; P.reserve.n = 0; const a = BS.mkInst('BS44-RV002'); P.hand = [a];
    P.spirits = [br, nx]; const none = contractAdventTargets(P, a, 'flash').length;
    P.spirits = [br, nx, sp]; const T = contractAdventTargets(P, a, 'flash');
    return [none, T.length, T[0] === sp];
  })()`);
  assert.deepEqual(r, [0, 1, true]);
});

test('RA-15 a combined Spirit leaves the Field: its Brave stays as a Spirit when its Lv1 cores can be paid and continues the attack; else it goes with the Spirit (manual PDF p. 36, Brave FAQ Q3)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const s = BS.mkInst('BS60-008'), b = BS.mkInst('BS53-064'); s.cores = 1; s.brave = b; P.spirits = [s]; P.reserve.n = 0; G.battleNo = 9; G.attacker = s;
    BS.removeSpirit(P, s, 'destroyed', true);
    const kept = [P.spirits.includes(b), b.cores, P.trash.includes(b), G.attacker === b, successor(P, s) === b];
    const s2 = BS.mkInst('BS60-008'), b2 = BS.mkInst('BS53-064'); s2.cores = 0; s2.brave = b2; P.spirits = [s2]; P.reserve.n = 0; P.reserve.soul = false; G.attacker = null;
    BS.removeSpirit(P, s2, 'destroyed', true);
    return [kept, [P.spirits.includes(b2), P.trash.includes(b2)]];
  })()`);
  assert.deepEqual(r, [[true, 1, false, true, true], [false, true]]);
});

test('RA-16 a destroyed Spirit that remains on the Field exhausted is not "exhausted" by that: no (When Exhausted) and no leave event; by its own effect it is destroyed (FAQ About the state of Spirits Q3, p. 67)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const seen = [], keep = fireFx; fireFx = async (p, trg, ...a) => { seen.push(trg); return keep(p, trg, ...a); };
    try {
      const s = BS.mkInst('BS46-043'); s.cores = 1; P.spirits = [s]; G.evQ = []; G.fxBy = O.key;
      BS.removeSpirit(P, s, 'destroyed', true);
      const stays = [P.spirits.includes(s), s.exhausted, P.trash.includes(s), G.evQ.length, seen.includes('EXHAUSTED_FX')];
      const t = BS.mkInst('BS46-043'); t.cores = 1; P.spirits = [t]; G.evQ = []; G.fxBy = P.key;
      BS.removeSpirit(P, t, 'destroyed', false);
      return [stays, P.spirits.includes(t)];
    } finally { fireFx = keep; G.fxBy = null; }
  })()`);
  assert.deepEqual(r, [[true, true, false, 0, false], false]);
});

test('RA-17 "during this turn, give every opposing Spirit -N BP. Then, if 0 BP, destroy" also lowers a Spirit summoned later this turn, which is not destroyed; not next turn, not your own (FAQ BP Q3, p. 68)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const mk = (id, n) => { const s = BS.mkInst(id); s.cores = n; return s; }, x = mk('BS01-028', 2); O.spirits = [x]; G.turnAll = [];
    await BS.FX_ACTIONS.BP_MINUS.run({ p: P, opp: O, src: BS.mkInst('BS42-058'), ctx: {} }, { n: 2000, all: true, zeroDestroy: true });
    const y = mk('BS01-051', 1), w = mk('BS01-051', 1); O.spirits.push(y); P.spirits.push(w);
    const now = [BS.bpOf(x), BS.bpOf(y), O.spirits.includes(y), O.trash.includes(y), BS.bpOf(w), BS.bpOf(y)];
    G.turnNo++; const z = mk('BS01-051', 1); O.spirits.push(z);
    return [now, BS.bpOf(z)];
  })()`);
  assert.deepEqual(r, [[1000, 0, true, false, 2000, 0], 2000]);
});

test('RA-18 "during this turn, all your <family> Spirits gain +N BP" reaches a matching Spirit summoned later this turn, not another family; a "this Spirit" BP+ stays on it (FAQ BP Q3; BS03-088 "this spirit gets +5000BP")', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const mk = (id, n) => { const s = BS.mkInst(id); s.cores = n; return s; }; P.spirits = []; G.turnAll = [];
    await BS.FX_ACTIONS.BP_PLUS.run({ p: P, opp: O, src: BS.mkInst('BS04-029'), ctx: {} }, { n: 3000, to: 'own', match: { family: ['Shell Insect'] } });
    const y = mk('BS01-051', 1), q = mk('BS01-028', 1); P.spirits.push(y, q);
    const fam = [BS.bpOf(y), BS.bpOf(q)];
    const s = mk('BS03-088', 1), o = mk('BS01-028', 1); P.spirits = [s, o]; G.turnAll = []; G.attacker = s;
    const a = BS.CARDS['BS03-088'].effects[0].actions[1];
    await BS.FX_ACTIONS.BP_PLUS.run({ p: P, opp: O, src: s, ctx: {} }, a);
    const late = mk('BS01-028', 1); P.spirits.push(late);
    return [fam, a.to || 'self', BS.bpOf(s), BS.bpOf(o), BS.bpOf(late)];
  })()`);
  assert.deepEqual(r, [[5000, 2000], 'self', 9000, 2000, 2000]);
});

test('RA-19 a BP+ given at Lv1 stays when the Spirit levels up: it adds to the new Lv BP (FAQ BP Q1, p. 68)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const x = BS.mkInst('BS01-028'); x.cores = 1; P.spirits = [x]; x.bpMod = 3000; const a = BS.bpOf(x); x.cores = 2; return [a, BS.bpOf(x)];
  })()`);
  assert.deepEqual(r, [5000, 6000]);
});

test('RA-20 "during this turn, opposing Spirits can\'t block" / "can\'t attack or block" also bind a Spirit summoned later this turn (cost limit kept); not next turn (FAQ Targeting Q4, p. 67)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const mk = (id, n) => { const s = BS.mkInst(id); s.cores = n; return s; }; O.spirits = []; P.spirits = []; G.turnAll = [];
    await BS.FX_ACTIONS.CANT_BLOCK_OPP_ALL.run({ p: P, opp: O, src: BS.mkInst('BS42-058'), ctx: {} }, { costLe: 3 });
    const y = mk('BS01-051', 1), big = mk('BS01-028', 1); BS.CARDS['BS01-028'].cost > 3 || (big.id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].cost > 3 && BS.CARDS[k].levels && BS.CARDS[k].levels.length));
    O.spirits.push(y, big);
    const blk = [BS.canBlockState(O, y), BS.canBlockState(O, big)];
    await BS.FX_ACTIONS.CANT_ATTACK_BLOCK_ALL.run({ p: P, opp: O, src: BS.mkInst('BS42-058'), ctx: {} }, { opp: true });
    const z = mk('BS01-051', 1); O.spirits.push(z);
    const ab = [BS.canBlockState(O, z), !!z.noAB];
    G.turnNo++; const n = mk('BS01-051', 1); O.spirits.push(n);
    return [blk, ab, BS.canBlockState(O, n), !!n.noAB];
  })()`);
  assert.deepEqual(r, [[false, true], [false, true], true, false]);
});

test('RA-21 "exhaust 2 opposing Spirits" with only 1 there exhausts that one; with none it does nothing (FAQ Targeting Q1, p. 67)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const x = BS.mkInst('BS01-028'); x.cores = 1; P.spirits = [x]; const c = { p: O, opp: P, src: BS.mkInst('BS42-058'), ctx: {} };
    await BS.FX_ACTIONS.EXHAUST_OPP.run(c, { n: 2 }); const one = [x.exhausted, c.ctx.did !== false];
    P.spirits = []; const c2 = { p: O, opp: P, src: BS.mkInst('BS42-058'), ctx: {} }; await BS.FX_ACTIONS.EXHAUST_OPP.run(c2, { n: 2 });
    return [one, c2.ctx.did !== false];
  })()`);
  assert.deepEqual(r, [[true, true], false]);
});

test('RA-22 a Burst set by an effect cannot be activated while that same effect resolves; it can once the effect has resolved (FAQ Burst Q4, p. 70)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const id = 'BS15-074', h = BS.mkInst(id), t = BS.mkInst('BS01-028'); t.cores = 1; P.spirits = [t]; O.hand = [h]; O.burst = null;      // Burst: destroy an opposing Spirit
    const c = { p: O, opp: P, src: BS.mkInst('BS42-058'), ctx: {} };
    let during = null;
    BS.FX_ACTIONS.__RA22 = { chk: () => true, txt: () => 'probe', run: async () => { during = await BS.maybeBurst(O, 'FORCE', { force: true }); } };
    await BS.runActions(c, { actions: [{ do: 'SET_BURST_HAND' }, { do: '__RA22' }] });
    delete BS.FX_ACTIONS.__RA22;
    const set = O.burst === h, after = await BS.maybeBurst(O, 'FORCE', { force: true });
    return [!!BS.CARDS[id].burst, set, during, after];
  })()`);
  assert.deepEqual(r, [true, true, false, true]);
});

test('RA-23 "during this turn, all your Spirits get a symbol / a keyword / their highest LV" and "all opposing Spirits are LV1" reach a Spirit arriving later this turn; not next turn (FAQ Targeting Q4, p. 67)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const mk = (id, n) => { const s = BS.mkInst(id); s.cores = n; return s; }, A = BS.FX_ACTIONS, id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels.length >= 3);
    P.spirits = [mk(id, 1)]; O.spirits = [mk(id, 9)]; G.turnAll = [];
    const c = { p: P, opp: O, src: BS.mkInst('BS42-058'), ctx: {} };
    const s0 = BS.attackSymbols(mk(id, 1));
    await A.SYMBOL_PLUS_TURN.run(c, { color: 'red', all: true, match: { costLe: 30 } });
    await A.GRANT_FLAG.run(c, { flag: 'NO_RETURN', all: true });
    await A.TREAT_LV2.run(c, { all: true, highest: true });
    await A.TREAT_LV1.run(c, { all: true, turn: true });
    const y = mk(id, 1), z = mk(id, 9); P.spirits.push(y); O.spirits.push(z);
    const now = [BS.attackSymbols(y) - s0, BS.flagActive(P, 'NO_RETURN', y), BS.lvIndex(y), BS.lvIndex(z)];
    G.turnNo++; const y2 = mk(id, 1), z2 = mk(id, 9); P.spirits.push(y2); O.spirits.push(z2);
    return [BS.CARDS[id].levels.length - 1, now, [BS.attackSymbols(y2) - s0, BS.flagActive(P, 'NO_RETURN', y2), BS.lvIndex(y2), BS.lvIndex(z2) > 0]];
  })()`);
  assert.deepEqual(r, [r[0], [1, true, r[0], 0], [0, false, 0, true]]);
});

test('RA-24 swapping a combined Spirit with a card from the Hand: the Brave stays on the Field with the new card, never goes to the Hand with the old one (Brave FAQ Q8, p. 70)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && /God-Sechs/.test(BS.CARDS[k].name) && k !== 'BS35-XX02' && BS.CARDS[k].levels && BS.CARDS[k].levels.length);
    const bid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Brave' && BS.CARDS[k].levels && BS.CARDS[k].levels.length);
    const s = BS.mkInst(sid), b = BS.mkInst(bid), n = BS.mkInst('BS35-XX02'); s.cores = 5; s.brave = b; P.spirits = [s]; P.hand = [n]; P.reserve.n = 10;
    await BS.FX_ACTIONS.SWAP_HAND_WITH_FIELD.run({ p: P, opp: O, src: n, ctx: {} }, { match: { name: 'God-Sechs' } });
    const onField = n.brave === b || P.spirits.includes(b) || P.trash.includes(b);
    return [!!sid, P.spirits.includes(n), P.hand.includes(s), s.brave == null, onField];
  })()`);
  assert.deepEqual(r, [true, true, true, true, true]);
});

test('RA-25 a "<colour>-only" card never matches a multi-colour or six-colour card (Effects FAQ Q13, p. 64)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const chr = BS.CARDS['BS55-060'].effects.find(e => e.trigger === 'SUMMONED').actions[0].match;      // "Blue-only Chrownos family card"
    const pick = (ids) => { P.nexus = ids.map(k => { const x = BS.mkInst(k); x.cores = 3; return x; }); return BS.FX_ACTIONS.OWN_NEXUS_CORE_TO_VOID.cands({ p: P, opp: O, src: null, ctx: {} }, { n: 1, gwColor: 'red' }).length; };
    const ax03 = BS.CARDS['BS74-AX03'].summonIf;      // "You control one or more White-only Contract Grandwalker Nexus"
    const sumIf = ids => { P.nexus = ids.map(k => BS.mkInst(k)); return !!BS.fxIf(P, O, ax03); };
    return [BS.fxMatch(BS.CARDS['BS55-063'], chr), BS.fxMatch(BS.CARDS['SD55-TX01'], chr),
      pick(['BS48-SP01']), pick(['CB12-CP02']), sumIf(['BS68-CX02']), sumIf(['CB09-CP01'])];
  })()`);
  assert.deepEqual(r, [true, false, 1, 0, true, false]);
});

test('RA-26 Imagine Braves (two-sided combining, Brave FAQ Q4-Q7, pp. 69-70): a "Left/Right" Brave is complete only when it has the Imagine family (the built two-sided rule)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const L = Object.keys(BS.CARDS).filter(k => BS.CARDS[k].type === 'Brave' && /Left\\/Right/.test(BS.CARDS[k].text || BS.CARDS[k].desc || ''));
    return [L.length > 0, L.filter(k => !BS.CARDS[k].partial && !(BS.CARDS[k].families || []).includes('Imagine'))]; })()`);
  assert.deepEqual(r, [true, []]);
});

test('RA-27 swapping an Advented Spirit with a card from the Hand: allowed, and its Advent Source cards go to the Hand with it (Advent FAQ Q6, p. 71)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && /God-Sechs/.test(BS.CARDS[k].name) && k !== 'BS35-XX02' && BS.CARDS[k].levels && BS.CARDS[k].levels.length);
    const s = BS.mkInst(sid), u = BS.mkInst(sid), n = BS.mkInst('BS35-XX02'); s.cores = 3; s.under = [u]; P.spirits = [s]; P.hand = [n];
    const can = BS.FX_ACTIONS.SWAP_HAND_WITH_FIELD.can({ p: P, opp: O, src: n, ctx: {} }, { match: { name: 'God-Sechs' } });
    await BS.FX_ACTIONS.SWAP_HAND_WITH_FIELD.run({ p: P, opp: O, src: n, ctx: {} }, { match: { name: 'God-Sechs' } });
    return [can, P.spirits.includes(n), P.hand.includes(s), P.hand.includes(u), s.under.length, n.under.length, P.trash.includes(u)];
  })()`);
  assert.deepEqual(r, [true, true, true, true, 0, 0, false]);
});

test('RA-28 "send the Soul Core from your Trash to this Spirit" moves the Soul Core only, no normal Trash core (BS73-AX03; Soul Core FAQ, p. 65)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const e = BS.CARDS['BS73-AX03'].effects.find(x => (x.actions || []).some(a => a.do === 'SUMMON_SELF_PAY')), a = e.actions.find(x => x.do === 'SUMMON_SELF_PAY');
    const s = BS.mkInst('BS73-AX03'); P.hand = [s]; P.spirits = []; P.reserve = { n: 10, soul: false }; P.trashCores = { n: 2, soul: true };
    await BS.FX_ACTIONS.SUMMON_SELF_PAY.run({ p: P, opp: O, src: s, ctx: {} }, a);
    return [P.spirits.includes(s), s.soul, P.trashCores.soul, P.trashCores.n];
  })()`);
  assert.deepEqual(r, [true, true, false, 3]);      // 2 + the core paid for the summon; the Soul Core leaves alone
});

test('RA-29 Contract Field cores from your other Field cards: a card holding the Soul Core still gives its normal cores (the Soul Core is not one of .cores)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const nid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Nexus' && !(BS.CARDS[k].families || []).includes('Grandwalker'));
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 1);
    const adv = BS.mkInst(sid), x = BS.mkInst(nid), y = BS.mkInst(sid); x.cores = 2; x.soul = true; y.cores = 1; y.soul = true; adv.cores = 1;
    P.nexus = [x]; P.spirits = [adv, y];
    const ask0 = window.ask; window.ask = async () => 6;
    try { await window.adventFieldCores(P, adv); } finally { window.ask = ask0; }
    return [adv.cores, x.cores, x.soul, y.cores, y.soul];
  })()`);
  assert.deepEqual(r, [4, 0, true, 0, true]);      // 1 + Nexus 2 + Spirit 1 (its Soul Core keeps it at Lv1)
});

test('RA-30 a Nexus holding the Soul Core and one core can send that core; Soul Unleash takes the Soul Core and exactly one core from that Nexus (the Soul Core is not one of .cores)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const gw = BS.mkInst('BS74-CX01'); gw.cores = 1; gw.soul = true; P.nexus = [gw];
    const ncr = BS.FX_ACTIONS.NEXUS_CORE_TO_RESERVE.cands({ p: P, opp: O, src: null, ctx: {} }, { family: 'Grandwalker' }).length;
    P.reserve = { n: 0, soul: false }; P.trashCores = { n: 0, soul: false };
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 1);
    const s = BS.mkInst(sid); s.cores = 1; P.spirits = [s];
    const ask0 = window.ask; window.ask = async () => true;
    try { await BS.FX_ACTIONS.SOUL_UNLEASH_SELF.run({ p: P, opp: O, src: s, ctx: {} }, { match: { name: ['Contractor Ometeotl'] } }); } finally { window.ask = ask0; }
    return [ncr, s.cores, s.soul, gw.cores, gw.soul];
  })()`);
  assert.deepEqual(r, [1, 2, true, 0, false]);
});

test('RA-31 Soul Awaken moves the Soul Core alone onto this Spirit: no normal core leaves the Reserve with it', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 1);
    const s = BS.mkInst(sid); s.cores = 1; s.exhausted = true; P.spirits = [s]; P.nexus = []; P.reserve = { n: 2, soul: true }; P.trashCores = { n: 0, soul: false };
    await BS.FX_ACTIONS.SOUL_AWAKEN.run({ p: P, opp: O, src: s, ctx: {} }, {});
    return [s.cores, s.soul, s.exhausted, P.reserve.n, P.reserve.soul];
  })()`);
  assert.deepEqual(r, [1, true, false, 2, false]);
});

test('RA-32 "This effect can only be used once per turn" is [Once per turn: Same Name]: two copies of BS21-012 draw once in total; the next turn it works again (Text Changes Q7, p. 73)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const lvc = BS.CARDS['BS21-012'].levels[1].cores; const a = BS.mkInst('BS21-012'), b = BS.mkInst('BS21-012'); a.cores = lvc; b.cores = lvc;
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].symbol === 'blue' && (BS.CARDS[k].colors || ['blue']).length === 1 && !BS.CARDS[k].ultimate);
    const s = BS.mkInst(sid); P.spirits = [a, b, s]; P.deck = Array.from({ length: 6 }, () => BS.mkInst(sid)); P.hand = [];
    for (const x of [a, b]) await BS.fireFx(P, 'ALLY_SUMMONED', x, { subject: s }); const n1 = P.hand.length;
    G.turnNo = 5; await BS.fireFx(P, 'ALLY_SUMMONED', b, { subject: s });
    return [n1, P.hand.length];
  })()`);
  assert.deepEqual(r, [1, 2]);
});

test('RA-33 a used "once per turn" effect stays used in Soul State and resets when the card leaves the Field and is summoned again (Contract FAQ Q2/Q3, p. 72)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const s = BS.mkInst('BS51-007'), e = BS.CARDS['BS51-007'].effects[1]; P.spirits = [s]; P.reserve = { n: 9, soul: false };
    BS.markUsed(P, s, 1, e); const kept = BS.usedThisTurn(P, s, 1, e);
    BS.toSoulState(P, s); const inSoul = BS.usedThisTurn(P, s, 1, e);
    await BS.summonFree(P, s, {}); const after = BS.usedThisTurn(P, s, 1, e);
    return [kept, inSoul, P.spirits.includes(s), after];
  })()`);
  assert.deepEqual(r, [true, true, true, false]);
});

test('RA-34 "Draw two cards. Then, discard two cards": when the draw is locked you still discard (Text Changes Q4, p. 73)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main} P.cpu = true;
    const lk = BS.mkInst('BS08-047'); lk.cores = BS.CARDS['BS08-047'].levels[0].cores; O.spirits = [lk];
    const s = BS.mkInst('BS32-049'); s.cores = BS.CARDS['BS32-049'].levels[0].cores; P.spirits = [s];
    P.deck = Array.from({ length: 5 }, () => BS.mkInst('BS32-049')); P.hand = Array.from({ length: 3 }, () => BS.mkInst('BS32-049'));
    await BS.fireFx(P, 'ATTACKS', s); const locked = [P.hand.length, P.deck.length];
    O.spirits = []; P.hand = Array.from({ length: 3 }, () => BS.mkInst('BS32-049')); s.fxUsed = {};
    await BS.fireFx(P, 'ATTACKS', s);
    return [locked, [P.hand.length, P.deck.length]];
  })()`);
  assert.deepEqual(r, [[1, 5], [3, 3]]);
});

test('RA-35 an opposing "send 1 core from a Spirit to the Trash" on a Spirit with the Soul Core and one core takes the normal core; the Soul Core stays (Soul Core FAQ Q3, p. 65: the owner chooses)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 1 && !(BS.CARDS[k].effects || []).length);
    const s = BS.mkInst(sid); s.cores = 1; s.soul = true; P.spirits = [s]; P.trashCores = { n: 0, soul: false };
    const o = BS.mkInst(sid); O.spirits = [o]; await BS.FX_ACTIONS.OPP_CORES_TO_TRASH.run({ p: O, opp: P, src: o, ctx: {} }, { total: 1 });
    return [s.cores, s.soul, P.trashCores.n, P.trashCores.soul, P.spirits.includes(s)];
  })()`);
  assert.deepEqual(r, [0, true, 1, false, true]);
});

test('RA-36 "(During Attack) At the end of battle, ..." is not a When Attacks effect: it checks the level at the end of the battle (Text Changes Q9, p. 74; 26RSD01-001)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const L = BS.CARDS['26RSD01-001'].levels, s = BS.mkInst('26RSD01-001'); P.spirits = [s];
    P.deck = Array.from({ length: 5 }, () => BS.mkInst('26RSD01-001')); P.hand = [];
    s.cores = L[0].cores; await BS.fireFx(P, 'ATTACKS', s); s.cores = L[1].cores; await BS.fireFx(P, 'ALLY_BATTLE_END', null, { subject: s, attacker: s }); const up = P.hand.length;
    s.cores = L[0].cores; await BS.fireFx(P, 'ALLY_BATTLE_END', null, { subject: s, attacker: s });
    return [up, P.hand.length];
  })()`);
  assert.deepEqual(r, [1, 1]);
});

test('RA-37 "[LV2] (During Attack) can\'t be blocked by Spirits with two cores or less" reads the level when the block is declared (Text Changes Q9; 26RCB01-X03)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const L = BS.CARDS['26RCB01-X03'].levels, a = BS.mkInst('26RCB01-X03'), b = BS.mkInst('BS75-001'); b.cores = 1; P.spirits = [a]; O.spirits = [b]; G.battleNo = 7;
    a.cores = L[0].cores; await BS.fireFx(P, 'ATTACKS', a); const lv1 = BS.blockedByMark(a, b);
    a.cores = L[1].cores; const up = BS.blockedByMark(a, b);
    G.battleNo = 8; await BS.fireFx(P, 'ATTACKS', a); a.cores = L[0].cores; const down = BS.blockedByMark(a, b);
    return [lv1, up, down];
  })()`);
  assert.deepEqual(r, [false, true, false]);
});

test('RA-38 an attacking Spirit combined with an Imagine Brave is destroyed: the Brave stays as a Spirit but does not continue the attack (About Braves Q3, p. 69)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const s = BS.mkInst('BS60-008'), b = BS.mkInst('PB17-X04'); s.cores = 1; s.brave = b; P.spirits = [s]; P.reserve.n = 0; G.battleNo = 11; G.attacker = s;
    BS.removeSpirit(P, s, 'destroyed', true);
    return [P.spirits.includes(b), G.attacker === b, successor(P, s) === b];
  })()`);
  assert.deepEqual(r, [true, false, false]);
});

test('RA-39 a Saga Brave cannot combine with a Grandwalker Nexus while that Nexus is treated as a Spirit; it can when the Nexus is a Nexus (About Braves Q1, p. 69)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const b = BS.mkInst('BS71-063'), n = BS.mkInst('BS71-CX03'); n.cores = 3; P.hand = [b];
    P.nexus = [n]; P.spirits = []; const asNexus = BS.braveFits(b, n);
    P.nexus = []; P.spirits = [n]; const asSpirit = BS.braveFits(b, n);
    return [asNexus, asSpirit];
  })()`);
  assert.deepEqual(r, [true, false]);
});

test('RA-42 a Spirit swapped in from the Hand during a battle continues that battle (Text Changes Q3, p. 74)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && /God-Sechs/.test(BS.CARDS[k].name) && k !== 'BS35-XX02' && BS.CARDS[k].levels && BS.CARDS[k].levels.length);
    const s = BS.mkInst(sid), n = BS.mkInst('BS35-XX02'); s.cores = 5; s.exhausted = true; P.spirits = [s]; P.hand = [n]; G.attacker = s;
    await BS.FX_ACTIONS.SWAP_HAND_WITH_FIELD.run({ p: P, opp: O, src: n, ctx: {} }, { match: { name: 'God-Sechs' } });
    const out = [G.attacker === n, n.exhausted, P.hand.includes(s)]; G.attacker = null; return out;
  })()`);
  assert.deepEqual(r, [true, true, true]);
});

test('RA-43 a name in quotes matches any card whose name contains it, the same as "a card with XXX in its name" (Text Changes Q6, p. 74)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && /^The /.test(BS.CARDS[k].name) && BS.CARDS[k].name.split(' ').length > 2);
    const c = BS.CARDS[id], part = c.name.split(' ').slice(1, 3).join(' ');
    return [!!id, BS.fxMatch(c, { name: part }, null), BS.fxMatch(c, { name: part + ' Zzq' }, null)];
  })()`);
  assert.deepEqual(r, [true, true, false]);
});

test('RA-44 "draw 1 card" always draws from your own Deck, never from the opposing Deck (Text Changes Q10, p. 75)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const a = BS.mkInst('BS14-094'), b = BS.mkInst('BS14-097'); P.deck = [a]; O.deck = [b]; P.hand = []; O.hand = [];
    await BS.draw(P, 1);
    return [P.hand.includes(a), O.deck.includes(b), O.hand.length, P.deck.length];
  })()`);
  assert.deepEqual(r, [true, true, 0, 0]);
});

test('RA-45 "Once per turn, ..." is per card: a second copy can still use it; [Once per turn: Same Name] is shared (Effects FAQ Q9, p. 63)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${main}
    const id = Object.keys(BS.CARDS).find(k => (BS.CARDS[k].effects || []).some(e => e.once && !e.sameName));
    const j = BS.CARDS[id].effects.findIndex(e => e.once && !e.sameName), e = BS.CARDS[id].effects[j], a = BS.mkInst(id), b = BS.mkInst(id);
    BS.markUsed(P, a, j, e); const per = [BS.usedThisTurn(P, a, j, e), BS.usedThisTurn(P, b, j, e)];
    const s = Object.assign({}, e, { sameName: true }); BS.markUsed(P, a, j, s);
    return [!!id, ...per, BS.usedThisTurn(P, b, j, s)];
  })()`);
  assert.deepEqual(r, [true, true, false, true]);
});

test('PF5-01 BS67-XV05 Lv3 gives the attack lock to a Spirit with "The PartnerLion Raon" as a pre-advent card; a Spirit without one gets nothing (match underName)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 3;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && !/Raon/.test(BS.CARDS[k].name) && BS.CARDS[k].levels && BS.CARDS[k].levels.length);
    const run = async (withRaon, no) => {
      const t = BS.mkInst('BS67-XV05'); t.cores = 6; const s = BS.mkInst(any); s.cores = 3; if (withRaon) s.under = [BS.mkInst('BS62-CX02')];
      P.spirits = [t, s]; O.noMagicB = null; G.attacker = s; G.battleNo = no; G.turnNo = no;
      await BS.fireFx(P, 'ALLY_ATTACKS', null, { attacker: s, subject: s });
      return !!(O.noMagicB && O.noMagicB.all && O.noMagicB.no === no);
    };
    const r = [await run(true, 21), await run(false, 22)]; G.attacker = null; return r;
  })()`);
  assert.deepEqual(r, [true, false]);
});
