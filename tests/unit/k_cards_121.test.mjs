import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

const pre = `BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
  const ids = (pred) => Object.keys(BS.CARDS).filter(k => { const c = BS.CARDS[k]; return c.type === 'Spirit' && !c.token && pred(c); });
  P.nexus = []; P.onceUsed = {};`;

test('K-1190 BS73-CX03 Yamato Takeru: Flash returns cost 3 or less opposing Trash cards, DECK_RETURNED gives +2 counters, then a spirit within the counters goes to the deckbottom', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const nx = BS.mkInst('BS73-CX03'); nx.cores = 3; P.nexus = [nx];
    const lo = ids(c => c.cost <= 3)[0], hi = ids(c => c.cost >= 6)[0];
    O.trash = [BS.mkInst(lo), BS.mkInst(hi)]; const t = BS.mkInst(ids(c => c.cost === 2)[0]); t.cores = 1; O.spirits = [t]; P.count = 0; const d0 = O.deck.length;
    await BS.runActions({ p: P, opp: O, src: nx, ctx: { selfInst: nx } }, { actions: BS.CARDS['BS73-CX03'].effects.find(e => e.trigger === 'ACTIVATE').actions });
    return { trash: O.trash.map(x => x.id), deck: O.deck.length - d0, spirits: O.spirits.length, count: P.count, hi, partial: BS.CARDS['BS73-CX03'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual(r.trash, [r.hi], JSON.stringify(r));
  assert.equal(r.count, 2, JSON.stringify(r)); assert.equal(r.spirits, 0, JSON.stringify(r)); assert.equal(r.deck, 2, JSON.stringify(r));
});

test('K-1191 BS73-CX03 Yamato Takeru: protects itself and Machine / Force Fighter Nexuses from opposing destruction effects', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const nx = BS.mkInst('BS73-CX03'); nx.cores = 3; const other = BS.mkInst('BS73-CX01'); P.nexus = [nx, other]; G.fxBy = O.key;
    return { self: BS.nexusShielded(P, nx), other: BS.nexusShielded(P, other) }; })()`);
  assert.equal(r.self, true, JSON.stringify(r)); assert.equal(r.other, false, JSON.stringify(r));
});

test('K-1192 BS73-055 Ete: draws two and returns two (one fewer, once per turn, when the opposing Hand + Removed Zone have five or more); the LV2 attack returns Cost 4/5/6 opposing Trash cards and destroys a Brave', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const ete = BS.mkInst('BS73-055'); ete.cores = 2; P.spirits = [ete]; P.hand = [BS.mkInst(ids(c => c.cost === 1)[0])]; O.hand = []; O.removed = [];
    const eff = BS.CARDS['BS73-055'].effects, mk = () => ({ p: P, opp: O, src: ete, ctx: { selfInst: ete } });
    const h0 = P.hand.length; await BS.runActions(mk(), { actions: eff[0].actions }); const a = P.hand.length - h0;
    O.hand = ids(c => c.cost === 1).slice(0, 5).map(i => BS.mkInst(i)); const h1 = P.hand.length; await BS.runActions(mk(), { actions: eff[0].actions }); const b = P.hand.length - h1;
    const h2 = P.hand.length; await BS.runActions(mk(), { actions: eff[0].actions }); const c3 = P.hand.length - h2;
    const c5 = ids(c => c.cost === 5)[0], c2 = ids(c => c.cost === 2)[0]; O.trash = [BS.mkInst(c5), BS.mkInst(c2)];
    await BS.runActions(mk(), { actions: eff[2].actions });
    return { a, b, c3, trash: O.trash.map(x => x.id), c2, partial: BS.CARDS['BS73-055'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.a, 0, JSON.stringify(r)); assert.equal(r.b, 1, JSON.stringify(r)); assert.equal(r.c3, 0, JSON.stringify(r)); assert.deepEqual(r.trash, [r.c2], JSON.stringify(r));
});

test('K-1193 BS73-033 Nezucle: returns one opposing Trash card for a core; with Yamato and one or fewer Trash cards the condition branch gives two cores', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const nz = BS.mkInst('BS73-033'); nz.cores = 1; P.spirits = [nz]; const eff = BS.CARDS['BS73-033'].effects, mk = () => ({ p: P, opp: O, src: nz, ctx: { selfInst: nz } });
    const lo = ids(c => c.cost === 1)[0]; O.trash = [BS.mkInst(lo), BS.mkInst(lo), BS.mkInst(lo)]; P.reserve = P.reserve || 0; G.voidN = G.voidN;
    const v0 = nz.cores, d0 = O.deck.length; await BS.runActions(mk(), { actions: eff[1].actions });
    const after1 = { trash: O.trash.length, deck: O.deck.length - d0, cores: nz.cores - v0 };
    const yam = BS.mkInst('BS73-CX03'); yam.cores = 3; P.nexus = [yam]; O.trash = [];
    const cond = BS.fxIf ? BS.fxIf(P, O, eff[0].if, { selfInst: nz }) : null; O.trash = [BS.mkInst(lo), BS.mkInst(lo)]; const cond2 = BS.fxIf ? BS.fxIf(P, O, eff[0].if, { selfInst: nz }) : null;
    return { after1, cond, cond2, partial: BS.CARDS['BS73-033'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual(r.after1, { trash: 2, deck: 1, cores: 1 }, JSON.stringify(r)); assert.equal(r.cond, true, JSON.stringify(r)); assert.equal(r.cond2, false, JSON.stringify(r));
});

test('K-1194 BS73-036 Hebirain: the Burst returns an opposing Trash card (first option), then with Yamato in Soul State puts a Void core into the Reserve', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const hb = BS.mkInst('BS73-036'); const b = BS.CARDS['BS73-036'].burst; const mk = () => ({ p: P, opp: O, src: hb, ctx: { selfInst: hb } });
    const lo = ids(c => c.cost === 1)[0]; O.trash = [BS.mkInst(lo)]; const yam = BS.mkInst('BS73-CX03'); P.soulState = [yam]; const cpu = P.cpu; P.cpu = true;
    const r0 = P.reserve.n, d0 = O.deck.length; await BS.runActions(mk(), { actions: b.actions.slice(0, 2) }); P.cpu = cpu;
    return { trash: O.trash.length, deck: O.deck.length - d0, res: P.reserve.n - r0, partial: BS.CARDS['BS73-036'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual({ trash: r.trash, deck: r.deck, res: r.res }, { trash: 0, deck: 1, res: 1 }, JSON.stringify(r));
});

test('K-1195 BS73-039 Daitaiger: from the Hand, Life 3 or less with Yamato in Soul State summons it for free (OWN_LIFE_HIT zone hand); not at Life 4', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const cpu = P.cpu; P.cpu = true; P.soulState = [BS.mkInst('BS73-CX03')]; P.spirits = []; O.spirits = [];
    const d1 = BS.mkInst('BS73-039'); P.hand = [d1]; P.life = 4; await BS.fireFx(P, 'OWN_LIFE_HIT', null, {}); const at4 = P.spirits.includes(d1);
    P.life = 3; await BS.fireFx(P, 'OWN_LIFE_HIT', null, {}); const at3 = P.spirits.includes(d1); P.cpu = cpu;
    return { at4, at3, partial: BS.CARDS['BS73-039'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.at4, false, JSON.stringify(r)); assert.equal(r.at3, true, JSON.stringify(r));
});

test('K-1196 BS73-054 Fukurock: SUMMON_HAND pay 1 deploys a White/Blue Machine Nexus from the Trash for one core', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const fk = BS.mkInst('BS73-054'); fk.cores = 1; P.spirits = [fk]; P.nexus = []; P.hand = []; const nx = BS.mkInst('BS73-068'); P.trash = [nx];
    const a = BS.CARDS['BS73-054'].effects[1].actions; const cpu = P.cpu; P.cpu = true; P.reserve.n = 3; const r0 = P.reserve.n;
    await BS.runActions({ p: P, opp: O, src: fk, ctx: { selfInst: fk } }, { actions: a }); P.cpu = cpu;
    return { deployed: P.nexus.includes(nx), paid: r0 - P.reserve.n, cost: BS.CARDS['BS73-068'].cost, partial: BS.CARDS['BS73-054'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.deployed, true, JSON.stringify(r)); assert.equal(r.paid, 1, JSON.stringify(r));
});

test('K-1197 BS73-060 Urashima: when a Machine Spirit leaves by an opposing effect, it is summoned free from the Hand and that Spirit returns from the Trash to the Hand', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const cpu = P.cpu; P.cpu = true; P.spirits = []; const ur = BS.mkInst('BS73-060'); const nz = BS.mkInst('BS73-033'); P.hand = [ur]; P.trash = [nz];
    await BS.fireFx(P, 'ALLY_LEAVES', nz, { subject: nz, byOpp: true, byOppFx: true }); P.cpu = cpu;
    return { summoned: P.spirits.includes(ur), back: P.hand.includes(nz), partial: BS.CARDS['BS73-060'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.summoned, true, JSON.stringify(r)); assert.equal(r.back, true, JSON.stringify(r));
});

test('K-1198 HAND_REVEAL_KEEP (BS73-082 / BS74-060): three family cards keep one and send two to the deckbottom; without three family cards three go to the deckbottom', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const cpu = P.cpu; P.cpu = true; const src = BS.mkInst('BS73-082'); const mk = () => ({ p: P, opp: O, src, ctx: { selfInst: src } });
    const fam = ['Devotee', 'Machine', 'Force Fighter', 'Grandwalker'], m = ids(c => (c.families || []).includes('Machine'))[0], o = ids(c => !(c.families || []).some(f => fam.includes(f)))[0];
    const a = { do: 'HAND_REVEAL_KEEP', keep: 1, family: fam };
    P.hand = [BS.mkInst(m), BS.mkInst(m), BS.mkInst(m), BS.mkInst(o)]; const d0 = P.deck.length; await BS.runActions(mk(), { actions: [a] }); const one = { hand: P.hand.length, deck: P.deck.length - d0, keptOther: P.hand.some(h => h.id === o) };
    P.hand = [BS.mkInst(m), BS.mkInst(o), BS.mkInst(o), BS.mkInst(o)]; const d1 = P.deck.length; await BS.runActions(mk(), { actions: [a] }); const two = { hand: P.hand.length, deck: P.deck.length - d1 }; P.cpu = cpu;
    return { one, two, p82: BS.CARDS['BS73-082'].partial, p60: BS.CARDS['BS74-060'].partial }; })()`);
  assert.equal(r.p82, false, JSON.stringify(r)); assert.equal(r.p60, false, JSON.stringify(r));
  assert.deepEqual(r.one, { hand: 2, deck: 2, keptOther: true }, JSON.stringify(r)); assert.deepEqual(r.two, { hand: 1, deck: 3 }, JSON.stringify(r));
});

test('K-1199 BS73-079 Divine Shield Radiance: LIFE_COST_SHIELD notIn [3,6] stores the window', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const src = BS.mkInst('BS73-079'); await BS.runActions({ p: P, opp: O, src, ctx: { selfInst: src } }, { actions: [BS.CARDS['BS73-079'].magic.actions[0]] });
    return { shield: P.costShield && P.costShield.notIn, partial: BS.CARDS['BS73-079'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual(r.shield, [3, 6], JSON.stringify(r));
});

test('K-1200 BS74-039 Pelecar: sent from the deck to the Trash by Yamato, it can be summoned paying its cost (trashTrigger summon)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const cpu = P.cpu; P.cpu = true; P.spirits = []; const yam = BS.mkInst('BS73-CX03'); yam.cores = 3; P.nexus = [yam]; P.reserve.n = 5;
    const pe = () => BS.mkInst('BS74-039'); P.deck = [pe(), pe(), pe()].concat(P.deck, [pe(), pe(), pe()]);      // decktop or deckbottom, whichever the mill reads
    const a = BS.CARDS['BS73-CX03'].effects[1].actions; await BS.runActions({ p: P, opp: O, src: yam, ctx: { selfInst: yam } }, { actions: a }); P.cpu = cpu;
    return { onField: P.spirits.filter(x => x.id === 'BS74-039').length, partial: BS.CARDS['BS74-039'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.ok(r.onField >= 1, JSON.stringify(r));
});

test('K-1201 BS74-065 Mez: when an opposing Spirit is destroyed, it returns from the opposing Trash to the deckbottom and a Void core goes to one of your cards', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const mz = BS.mkInst('BS74-065'); mz.cores = 4; P.spirits = [mz]; const dead = BS.mkInst(ids(c => c.type === 'Spirit' && c.cost === 3)[0]); O.trash = [dead];
    const a = BS.CARDS['BS74-065'].effects[3].actions, c0 = mz.cores, d0 = O.deck.length, cpu = P.cpu; P.cpu = true;
    await BS.runActions({ p: P, opp: O, src: mz, ctx: { selfInst: mz, subject: dead } }, { actions: a }); P.cpu = cpu;
    return { inTrash: O.trash.includes(dead), bottom: O.deck[O.deck.length - 1] === dead, deck: O.deck.length - d0, core: mz.cores - c0, partial: BS.CARDS['BS74-065'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual({ t: r.inTrash, b: r.bottom, d: r.deck, c: r.core }, { t: false, b: true, d: 1, c: 1 }, JSON.stringify(r));
});

test('K-1202 BS74-044 Armadider: leaving by the opponent makes the opponent return a Hand card to the deckbottom', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const ar = BS.mkInst('BS74-044'); O.hand = [BS.mkInst(ids(c => c.cost === 1)[0])]; const h0 = O.hand.length, d0 = O.deck.length;
    await BS.runActions({ p: P, opp: O, src: ar, ctx: { selfInst: ar } }, { actions: BS.CARDS['BS74-044'].effects[2].actions });
    return { hand: h0 - O.hand.length, deck: O.deck.length - d0, partial: BS.CARDS['BS74-044'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual({ h: r.hand, d: r.deck }, { h: 1, d: 1 }, JSON.stringify(r));
});

test('K-1203 BS74-073 Kofun Fortress: deploy gives Yamato +1 core, returns an opposing Trash card and Spirit; LV2 then sends an opposing Grandwalker core to the Void', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const ya = BS.mkInst('BS73-CX03'); ya.cores = 1; const kf = BS.mkInst('BS74-073'); kf.cores = 2; P.nexus = [ya, kf]; P.reserve.n = 3;
    const og = BS.mkInst('BS73-CX03'); og.cores = 3; O.nexus = [og];
    O.trash = [BS.mkInst(ids(c => c.cost === 2)[0])]; const t = BS.mkInst(ids(c => c.cost === 3)[0]); t.cores = 1; O.spirits = [t]; const d0 = O.deck.length;
    await BS.runActions({ p: P, opp: O, src: kf, ctx: { selfInst: kf } }, { actions: BS.CARDS['BS74-073'].effects[0].actions });
    return { ya: ya.cores, trash: O.trash.length, spirits: O.spirits.length, deck: O.deck.length - d0, og: og.cores, partial: BS.CARDS['BS74-073'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r));
  assert.deepEqual({ ya: r.ya, trash: r.trash, spirits: r.spirits, deck: r.deck }, { ya: 2, trash: 0, spirits: 0, deck: 2 }, JSON.stringify(r));
  assert.ok(r.og < 3, JSON.stringify(r));
});

test('K-1204 BS74-X09 Kirinji: manifest draws two, then summons a Machine / Force Fighter within the counters or returns two Hand cards', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const run = async (count) => { const k = BS.mkInst('BS74-X09'); k.cores = 1; P.spirits = [k]; P.count = count; P.reserve.n = 8; P.hand = [];
      const m = ids(c => c.cost === 3 && (c.families || []).includes('Machine') && !c.effects)[0]; P.deck.push(BS.mkInst(m), BS.mkInst(m)); P.deck.reverse();
      const d0 = P.deck.length;
      await BS.runActions({ p: P, opp: O, src: k, ctx: { selfInst: k } }, { actions: BS.CARDS['BS74-X09'].effects[0].actions });
      return { spirits: P.spirits.length, hand: P.hand.length, deck: P.deck.length - d0 }; };
    return { hi: await run(5), lo: await run(0), partial: BS.CARDS['BS74-X09'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r));
  assert.equal(r.hi.spirits, 2, JSON.stringify(r)); assert.equal(r.hi.hand, 1, JSON.stringify(r));
  assert.deepEqual(r.lo, { spirits: 1, hand: 0, deck: 0 }, JSON.stringify(r));
});

test('K-1205 BS74-X09 Kirinji: in its Attack Step the opponent returns three Trash cards to activate a Burst, or cannot activate it', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const k = BS.mkInst('BS74-X09'); k.cores = 3; P.spirits = [k]; G.step = 5; G.active = P.key;
    O.trash = [BS.mkInst(ids(c => c.cost === 1)[0]), BS.mkInst(ids(c => c.cost === 2)[0]), BS.mkInst(ids(c => c.cost === 3)[0])];
    const paid = await BS.burstTrashToll(O), t1 = O.trash.length; O.trash = [BS.mkInst(ids(c => c.cost === 1)[0])];
    const short = await BS.burstTrashToll(O); G.step = 4; const main = await BS.burstTrashToll(O);
    return { paid, t1, short, main }; })()`);
  assert.deepEqual(r, { paid: true, t1: 0, short: false, main: true }, JSON.stringify(r));
});

test('K-1206 BS73-057 Kokuri-Golem: LV2 gives an attacking Machine / Force Fighter Spirit Assault 1; attack draws three and returns two while the opposing Trash is small', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const kg = BS.mkInst('BS73-057'); kg.cores = 2; const m = BS.mkInst(ids(c => c.cost === 3 && (c.families || []).includes('Machine') && !c.effects)[0]); m.cores = 1; m.exhausted = true;
    P.spirits = [kg, m]; const nx = BS.mkInst('BS73-CX03'); P.nexus = [nx]; O.spirits = []; O.trash = [];
    await BS.fireFx(P, 'ALLY_ATTACKS', m, { attacker: m });
    const refreshed = !m.exhausted, nxEx = nx.exhausted; P.hand = []; const d0 = P.deck.length;
    await BS.runActions({ p: P, opp: O, src: kg, ctx: { selfInst: kg } }, { actions: BS.CARDS['BS73-057'].effects[3].actions });
    return { refreshed, nxEx, hand: P.hand.length, deck: d0 - P.deck.length, partial: BS.CARDS['BS73-057'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r));
  assert.deepEqual(r, { refreshed: true, nxEx: true, hand: 1, deck: 1, partial: false }, JSON.stringify(r));
});

test('K-1207 BSC49-065 Janome-Shielder: Burst summons it after an opposing attack, the attacker skips the next opposing Refresh Step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    G.active = O.key; G.step = 5; const a = BS.mkInst(ids(c => c.cost === 4)[0]); a.cores = 1; a.exhausted = true; O.spirits = [a]; G.attacker = a;
    const j = BS.mkInst('BSC49-065'); P.burst = j; P.spirits = []; P.reserve.n = 3;
    await BS.maybeBurst(P, 'OPP_ATTACK', { attacker: a }); if (BS.flushBursts) await BS.flushBursts();
    return { on: P.spirits.includes(j), mark: a.noRefreshT - G.turnNo, partial: BS.CARDS['BSC49-065'].partial }; })()`);
  assert.deepEqual(r, { on: true, mark: 2, partial: false }, JSON.stringify(r));
});

test('K-1208 BSC50-027 Polar-Caliber: an Apollo summon in the Attack Step summons it from the Hand for one cost and discards the opposing Burst; braved it may block unblockable Spirits', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    G.step = 5; const pc = BS.mkInst('BSC50-027'); P.hand = [pc]; P.reserve.n = 4; P.spirits = [];
    const apId = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && /Apollo/.test(BS.CARDS[k].name)); const ap = BS.mkInst(apId); ap.cores = 1; P.spirits = [ap];
    O.burst = BS.mkInst(ids(c => c.cost === 2)[0]);
    await BS.fireFx(P, 'ALLY_SUMMONED', ap, { subject: ap });
    const summoned = P.spirits.includes(pc), burst = !!O.burst;
    const s = BS.mkInst(ids(c => c.cost === 3)[0]); s.brave = BS.mkInst('BSC50-027'); s.cores = 2; G.active = O.key;
    const yes = BS.blocksUnblockable(P, s); G.active = P.key; const no = BS.blocksUnblockable(P, s);
    return { summoned, burst, yes, no, partial: BS.CARDS['BSC50-027'].partial }; })()`);
  assert.deepEqual(r, { summoned: true, burst: false, yes: true, no: false, partial: false }, JSON.stringify(r));
});

test('K-1209 BS73-TX03 Yamato-Orgunar: attacking flips it to BS73-TX03B and refreshes it; the Reborn effect takes two Yamato cores, resets the opposing Removed Zone and Hand to three', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const y = BS.mkInst('BS73-TX03'); y.cores = 1; y.exhausted = true; P.spirits = [y]; const nx = BS.mkInst('BS73-CX03'); nx.cores = 3; P.nexus = [nx];
    const c1 = ids(c => c.cost === 1)[0]; O.removed = [BS.mkInst(c1), BS.mkInst(c1)]; O.hand = [BS.mkInst(c1), BS.mkInst(c1), BS.mkInst(c1)]; const d0 = O.deck.length, l0 = O.life;
    await BS.runActions({ p: P, opp: O, src: y, ctx: { selfInst: y } }, { actions: BS.CARDS['BS73-TX03'].effects[0].actions });
    return { flipped: y.id, ref: !y.exhausted, yc: y.cores, nx: nx.cores, hand: O.hand.length, removed: O.removed.length, deck: O.deck.length - d0, life: l0 - O.life, partial: BS.CARDS['BS73-TX03'].partial }; })()`);
  assert.deepEqual(r, { flipped: 'BS73-TX03B', ref: true, yc: 3, nx: 1, hand: 3, removed: 0, deck: 2, life: 0, partial: false }, JSON.stringify(r));
});

test('K-1210 BS74-085 Sweeping Mallet: destroys up to total cost 9, draws one, returns one, and the destroyed cards go to the deckbottom; Cost 6 in the opposing Attack Step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const m = BS.mkInst('BS74-085'); const a = BS.mkInst(ids(c => c.cost === 5)[0]), b = BS.mkInst(ids(c => c.cost === 4)[0]), x = BS.mkInst(ids(c => c.cost === 6)[0]);
    for (const s of [a, b, x]) s.cores = 1; O.spirits = [a, b, x]; O.trash = []; P.hand = []; const d0 = P.deck.length, o0 = O.deck.length;
    await BS.runActions({ p: P, opp: O, src: m, ctx: { selfInst: m } }, { actions: BS.CARDS['BS74-085'].magic.actions });
    const res = { left: O.spirits.length, trash: O.trash.length, oppDeck: O.deck.length - o0, hand: P.hand.length, myDeck: d0 - P.deck.length };
    G.step = 5; G.active = O.key; res.cost6 = BS.handCostSet(P, BS.CARDS['BS74-085']); G.active = P.key; res.costMine = BS.handCostSet(P, BS.CARDS['BS74-085']);
    res.partial = BS.CARDS['BS74-085'].partial; return res; })()`);
  assert.deepEqual(r, { left: 2, trash: 0, oppDeck: 1, hand: 0, myDeck: 0, cost6: 6, costMine: null, partial: false }, JSON.stringify(r));
});

test('K-1211 BS73-053 Bunguku: set as Mirage with Yamato Takeru, an opposing Spirit summoned via an effect gives a core to the Reserve; a normal summon does not', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const b = BS.mkInst('BS73-053'); b.mirage = true; P.mirage = b; P.nexus = [BS.mkInst('BS73-CX03')]; P.reserve.n = 0; P.void = 5;
    const s = BS.mkInst(ids(c => c.cost === 3 && !c.effects)[0]); s.cores = 1; s.viaFx = true; O.spirits = [s];
    await BS.fireFx(O, 'SUMMONED', s, { subject: s }); const viaFx = P.reserve.n;
    s.viaFx = false; await BS.fireFx(O, 'SUMMONED', s, { subject: s }); const normal = P.reserve.n - viaFx;
    return { viaFx, normal, partial: BS.CARDS['BS73-053'].partial }; })()`);
  assert.deepEqual(r, { viaFx: 1, normal: 0, partial: false }, JSON.stringify(r));
});

test('K-1212 BS73-032 Shirokumamba: milled by Yamato Takeru it is summoned free and a Hand card goes to the deckbottom; set as Mirage it draws when the opposing Hand grows in the opposing turn', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const nx = BS.mkInst('BS73-CX03'); nx.cores = 3; P.nexus = [nx]; P.spirits = []; P.reserve.n = 3;
    const sk = BS.mkInst('BS73-032'); P.trash = [sk]; P.hand = [BS.mkInst(ids(c => c.cost === 4)[0])]; const d0 = P.deck.length;
    await BS.sentToTrashFx({ p: P, opp: O, src: nx, ctx: {} }, [sk], 'deck');
    const res = { on: P.spirits.includes(sk), hand: P.hand.length, deck: P.deck.length - d0 };
    const m = BS.mkInst('BS73-032'); m.mirage = true; P.mirage = m; P.hand = []; G.active = O.key;
    await BS.fireFx(P, 'OPP_HAND_UP', null, { handN: 1 }); res.drew = P.hand.length;
    G.active = P.key; P.hand = []; await BS.fireFx(P, 'OPP_HAND_UP', null, { handN: 1 }); res.ownTurn = P.hand.length;
    res.partial = BS.CARDS['BS73-032'].partial; return res; })()`);
  assert.deepEqual(r, { on: true, hand: 0, deck: 1, drew: 1, ownTurn: 0, partial: false }, JSON.stringify(r));
});

test('K-1213 BS61-035 Byaal: summons Stark from the Hand free; at LV2 a Burst set by a Silver Zero effect bounces an opposing Spirit, a Burst set otherwise does nothing', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const by = BS.mkInst('BS61-035'); by.cores = 1; P.spirits = [by]; const st = BS.mkInst('BS60-CX04'); P.hand = [st]; P.reserve.n = 3;
    await BS.fireFx(P, 'SUMMONED', by, {}); const stark = P.spirits.includes(st);
    by.cores = 2; const o = BS.mkInst(ids(c => c.cost === 3)[0]); o.cores = 1; O.spirits = [o];
    await BS.fireBurstSet(P, BS.mkInst('BS73-CX03')); const other = O.spirits.length;
    await BS.fireBurstSet(P, by); return { stark, other, after: O.spirits.length, partial: BS.CARDS['BS61-035'].partial }; })()`);
  assert.deepEqual(r, { stark: true, other: 1, after: 0, partial: false }, JSON.stringify(r));
});

test('K-1214 BS69-079 Gaia Draw: Main draws two and deploys a Primordial Nexus from the Hand free with Contractor Gaia', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const g = BS.mkInst('BS69-CX01'); g.cores = 2; P.nexus = [g]; const tp = BS.mkInst('BS69-067'); P.hand = [tp]; P.reserve.n = 0; const m = BS.mkInst('BS69-079');
    await BS.runActions({ p: P, opp: O, src: m, ctx: { selfInst: m } }, { actions: BS.CARDS['BS69-079'].magic.by.MAIN.actions });
    return { nexus: P.nexus.includes(tp), hand: P.hand.length >= 2, partial: BS.CARDS['BS69-079'].partial }; })()`);
  assert.deepEqual(r, { nexus: true, hand: true, partial: false }, JSON.stringify(r));
});

test('K-1215 BS70-CX03 Uranus: a Cloudbuilt summon charges +1 core; a Cloudbuilt attack gives +2 counters and pays one cost to activate a set Primordial Burst; the Contract Skill sets a Burst and draws from the deckbottom once per turn', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const u = BS.mkInst('BS70-CX03'); u.cores = 0; P.nexus = [u]; const cb = BS.mkInst('BS70-049'); cb.cores = 1; P.spirits = [cb]; P.reserve.n = 3; P.count = 0;
    await BS.fireFx(P, 'SUMMONED', cb, {}); const charged = u.cores;
    G.step = 5; P.burst = BS.mkInst('BS69-009'); const b = P.burst;
    await BS.fireFx(P, 'ALLY_ATTACKS', cb, { attacker: cb }); const count = P.count, fired = P.burst !== b;
    u.cores = 6; const h = BS.mkInst('BS69-009'); P.hand = [h]; P.burst = null; const last = P.deck[P.deck.length - 1];
    const ab = BS.CARDS['BS70-CX03'].effects.find(e => e.trigger === 'ACTIVATE');
    await BS.runActions({ p: P, opp: O, src: u, ctx: { selfInst: u } }, { actions: ab.actions }); const set = P.burst === h, drew = P.hand.includes(last);
    P.hand = []; P.burst = null; P.hand.push(BS.mkInst('BS69-009')); const n0 = P.deck.length;
    await BS.runActions({ p: P, opp: O, src: u, ctx: { selfInst: u } }, { actions: ab.actions }); const again = n0 - P.deck.length;
    return { charged, count, fired, set, drew, again, partial: BS.CARDS['BS70-CX03'].partial }; })()`);
  assert.deepEqual(r, { charged: 1, count: 2, fired: true, set: true, drew: true, again: 0, partial: false }, JSON.stringify(r));
});

test('K-1216 BS70-088 Galactica Breath: every opposing Spirit gets -10000 BP; with a Burst set, up to four 0 BP Spirits are destroyed', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const run = async () => { O.spirits = [0, 1].map(() => { const s = BS.mkInst(ids(c => c.cost === 3)[0]); s.cores = 1; return s; }); const m = BS.mkInst('BS70-088');
      await BS.runActions({ p: P, opp: O, src: m, ctx: { selfInst: m } }, { actions: BS.CARDS['BS70-088'].magic.actions }); return O.spirits.length; };
    P.burst = null; const noBurst = await run(); P.burst = BS.mkInst('BS69-009'); const withBurst = await run();
    return { noBurst, withBurst, partial: BS.CARDS['BS70-088'].partial }; })()`);
  assert.deepEqual(r, { noBurst: 2, withBurst: 0, partial: false }, JSON.stringify(r));
});

test('K-1217 BS70-086 Gravity Sphere: Burst summons a Cloudbuilt Spirit free; Flash offers a cannot-block-this-turn mark, and the end-Attack-Step option only at Life 3 or less with Contractor Uranus', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const cb = BS.mkInst('BS70-049'); P.hand = [cb]; P.spirits = []; P.reserve.n = 0; const g = BS.mkInst('BS70-086');
    await BS.runActions({ p: P, opp: O, src: g, ctx: { selfInst: g } }, { actions: BS.CARDS['BS70-086'].burst.actions }); const summoned = P.spirits.includes(cb);
    const fl = BS.CARDS['BS70-086'].magic.actions; const o = BS.mkInst(ids(c => c.cost === 3)[0]); o.cores = 1; O.spirits = [o];
    await BS.runActions({ p: P, opp: O, src: g, ctx: { selfInst: g } }, { actions: fl }); const noBlock = o.noBlockT === G.turnNo;
    O.spirits = []; G.attacker = cb; P.life = 5; P.nexus = [BS.mkInst('BS70-CX03')]; G.endAttackAfter = null;
    await BS.runActions({ p: P, opp: O, src: g, ctx: { selfInst: g } }, { actions: fl }); const high = G.endAttackAfter;
    P.life = 3; await BS.runActions({ p: P, opp: O, src: g, ctx: { selfInst: g } }, { actions: fl }); const low = G.endAttackAfter === P.key; G.attacker = null;
    return { summoned, noBlock, high, low, partial: BS.CARDS['BS70-086'].partial }; })()`);
  assert.deepEqual(r, { summoned: true, noBlock: true, high: null, low: true, partial: false }, JSON.stringify(r));
});

test('K-1218 BS70-049 Bunkle: When Summoned draws one from the deckbottom; summoned by its own Burst with a Primordial Nexus in Soul State it draws two', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const run = async (burst) => { const b = BS.mkInst('BS70-049'); P.hand = []; P.spirits = []; P.reserve.n = 1;
      if (burst) await BS.FX_ACTIONS.SUMMON_SELF.run({ p: P, opp: O, src: b, burst: true, ctx: {} }); else { b.cores = 1; P.spirits = [b]; }
      if (!P.spirits.includes(b)) return -1; P.hand = []; await BS.fireFx(P, 'SUMMONED', b, {}); return P.hand.length; };
    P.soulState = [BS.mkInst('BS69-CX01')]; const plain = await run(false); const viaBurst = await run(true); P.soulState = []; const noNexus = await run(true);
    return { plain, viaBurst, noNexus, partial: BS.CARDS['BS70-049'].partial }; })()`);
  assert.deepEqual(r, { plain: 1, viaBurst: 2, noNexus: 1, partial: false }, JSON.stringify(r));
});

test('K-1219 BS71-049 Catoblepas: When Attacks reveals the decktop and activates a Cloudbuilt Burst card (the set Burst stays); LV2 draws from the deckbottom when another Cloudbuilt Spirit is summoned in your Attack Step with Hand 4 or less', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const cat = BS.mkInst('BS71-049'); cat.cores = 1; P.spirits = [cat]; const set = BS.mkInst('BS69-009'); P.burst = set; P.life = 3;
    const top = BS.mkInst('BS70-049'); P.deck.unshift(top); G.step = 5; G.attacker = cat;
    await BS.fireFx(P, 'ATTACKS', cat, { attacker: cat }); const summoned = P.spirits.includes(top), kept = P.burst === set;
    const junk = BS.mkInst(ids(c => c.cost === 3 && !c.burst)[0]); P.deck.unshift(junk); await BS.fireFx(P, 'ATTACKS', cat, { attacker: cat }); const junkTrash = P.trash.includes(junk); G.attacker = null;
    cat.cores = 3; P.hand = []; const o = BS.mkInst('BS70-048'); o.cores = 1; P.spirits.push(o); await BS.fireFx(P, 'SUMMONED', o, {}); P.hand = [];
    await BS.fireFx(P, 'ALLY_SUMMONED', o, { subject: o }); const drew = P.hand.length;
    return { summoned, kept, junkTrash, drew, partial: BS.CARDS['BS71-049'].partial }; })()`);
  assert.deepEqual(r, { summoned: true, kept: true, junkTrash: true, drew: 1, partial: false }, JSON.stringify(r));
});

test('K-1220 BS71-046 Hippocampus: Main returns the set Burst to the Hand (+1 counter if Cloudbuilt); LV2 is unaffected by opposing Spirit effects while a Burst is set', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const h = BS.mkInst('BS71-046'); h.cores = 3; P.spirits = [h]; const ab = BS.CARDS['BS71-046'].effects.find(e => e.trigger === 'ACTIVATE').actions;
    const os = BS.mkInst(ids(c => c.cost === 3)[0]); const C = { p: O, opp: P, src: os, ctx: {} };
    const b = BS.mkInst('BS70-048'); P.burst = b; const shield = BS.fxImmune(P, h, C); P.count = 0;
    await BS.runActions({ p: P, opp: O, src: h, ctx: { selfInst: h } }, { actions: ab }); const back = P.hand.includes(b), c1 = P.count, open = BS.fxImmune(P, h, C);
    P.burst = BS.mkInst('BS69-009'); await BS.runActions({ p: P, opp: O, src: h, ctx: { selfInst: h } }, { actions: ab });
    return { shield: !!shield, back, c1, open: !!open, c2: P.count, partial: BS.CARDS['BS71-046'].partial }; })()`);
  assert.deepEqual(r, { shield: true, back: true, c1: 1, open: false, c2: 1, partial: false }, JSON.stringify(r));
});

test('K-1221 BS71-044 Stymphalides: Burst picks a Primordial card from three and summons itself; leaving by the opponent gives Contractor Uranus +1 core and +1 counter', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const s = BS.mkInst('BS71-044'); P.burst = s; P.spirits = []; P.hand = []; const pr = BS.mkInst('BS70-049'); P.deck.unshift(pr); P.reserve.n = 3;
    const a = BS.mkInst(ids(c => c.cost === 3)[0]); a.cores = 1; O.spirits = [a];
    await BS.maybeBurst(P, 'OPP_ATTACK', { attacker: a }); const picked = P.hand.includes(pr), summoned = P.spirits.includes(s);
    const u = BS.mkInst('BS70-CX03'); u.cores = 0; P.nexus = [u]; P.count = 0; s.cores = 1; P.spirits = [s];
    await BS.runActions({ p: P, opp: O, src: s, ctx: { selfInst: s } }, { actions: BS.CARDS['BS71-044'].effects[0].actions });
    return { picked, summoned, core: u.cores, count: P.count, partial: BS.CARDS['BS71-044'].partial }; })()`);
  assert.deepEqual(r, { picked: true, summoned: true, core: 1, count: 1, partial: false }, JSON.stringify(r));
});

test('K-1222 scenario burst-activated-trigger: BS18-008 (After Your Burst Activates) refreshes itself after the set Burst BS70-049 resolved, (the summoned Spirit has no spare core to send)', async () => {
  const { page } = await sharedBoard();
  const spec = JSON.parse((await import('node:fs')).readFileSync(new URL('../scenarios/burst-activated-trigger.json', import.meta.url), 'utf8'));
  const r = await page.evaluate(async s => {
    const ld = BS.loadScenario(s); if (!ld.ok) return ld.error; const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const l = P.spirits[0], b = P.burst; const fired = await BS.maybeBurst(P, 'LIFE_DECREASE', {});
    return { refreshed: !l.exhausted, summoned: P.spirits.includes(b), cores: l.cores, partial: BS.CARDS['BS18-008'].partial };
  }, spec);
  assert.deepEqual(r, { refreshed: true, summoned: true, cores: 1, partial: false }, JSON.stringify(r));
});

test('K-1223 REVEAL_ACTIVATE_BURST: the Burst set before is back in the Burst Area while (After Your Burst Activates) effects resolve', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${pre}
    const cat = BS.mkInst('BS71-049'); cat.cores = 1; const set = BS.mkInst('BS69-009'); P.burst = set; P.life = 3; let seen = null;
    const l = BS.mkInst('BS18-008'); l.cores = 1; l.exhausted = true; P.spirits = [cat, l]; P.deck.unshift(BS.mkInst('BS70-049'));
    const R = BS.FX_ACTIONS.REFRESH, keep = R.run; R.run = function (c, a) { seen = P.burst; return keep.apply(this, arguments); };
    try { await BS.runActions({ p: P, opp: O, src: cat, ctx: { selfInst: cat } }, { actions: BS.CARDS['BS71-049'].effects[0].actions }); } finally { R.run = keep; }
    return { seen: seen === set, after: P.burst === set, refreshed: !l.exhausted }; })()`);
  assert.deepEqual(r, { seen: true, after: true, refreshed: true }, JSON.stringify(r));
});
