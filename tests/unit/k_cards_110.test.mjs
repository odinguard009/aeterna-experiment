import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sharedBoard } from './lib/node_board.mjs';

test('K-1131 BS73-077 Binding Fungus: sent to the Trash from the Deck by Yum-Kaax is added to the Hand and sends a Fungal Bed; Flash heavy exhausts and returns to the Hand by exhausting three beds', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token);
    const y = BS.mkInst('BS73-CX01'); y.cores = 3; P.nexus = [y]; P.tokens = { 'BS73-T001': 3 }; P.hand = [];
    const m = BS.mkInst('BS73-077'); P.deck = [m, BS.mkInst(any), BS.mkInst(any)];
    await BS.fireFx(P, 'SUMMONED', y, { subject: y });
    const inHand = P.hand.includes(m), beds = P.nexus.filter(n => n.id === 'BS73-T001').length;
    for (let i = 0; i < 2; i++) { const b = BS.mkInst('BS73-T001'); P.nexus.push(b); }
    const t = BS.mkInst(any); t.cores = 1; O.spirits = [t]; G.active = O.key; G.step = 5; P.hand = [m]; P.reserve = 10;
    const cast = BS.G.p.player.hand.includes(m); const s0 = P.nexus.filter(n => n.id === 'BS73-T001' && n.exhausted).length;
    return { inHand, beds, cast, partial: BS.CARDS['BS73-077'].partial, magic: BS.CARDS['BS73-077'].magic && BS.CARDS['BS73-077'].magic.actions.map(a => a.do), s0 }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.inHand, true, JSON.stringify(r)); assert.ok(r.beds >= 1, JSON.stringify(r));
  assert.deepEqual(r.magic, ['HEAVY_EXHAUST_OPP', 'MAGIC_BACK_HAND'], JSON.stringify(r));
});

test('K-1132 MAGIC_BACK_HAND exhausts the beds and the used Magic returns to the Hand; BS74-027 Mirage gives a counter when a Fungal Tree Spirit is summoned (once per turn)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4;
    const ft = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].families || []).includes('Fungal Tree') && k !== 'BS74-027');
    const mi = BS.mkInst('BS74-027'); mi.mirage = true; P.mirage = mi; P.count = 0;
    const s1 = BS.mkInst(ft), s2 = BS.mkInst(ft); P.spirits = [s1, s2];
    await BS.fireFx(P, 'ALLY_SUMMONED', s1, { subject: s1 }); const c1 = P.count;
    await BS.fireFx(P, 'ALLY_SUMMONED', s2, { subject: s2 });
    const m = BS.mkInst('BS73-077'); const b = [1, 2, 3].map(() => BS.mkInst('BS73-T001')); P.nexus = b;
    const c = { p: P, opp: O, src: m, ctx: {} }; await BS.FX_ACTIONS.MAGIC_BACK_HAND.run(c, { do: 'MAGIC_BACK_HAND', beds: 3 });
    return { c1, c2: P.count, ex: b.filter(x => x.exhausted).length, toHand: m.toHand === true, partial: BS.CARDS['BS74-027'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.c1, 1, JSON.stringify(r)); assert.equal(r.c2, 1, JSON.stringify(r));
  assert.equal(r.ex, 3, JSON.stringify(r)); assert.equal(r.toHand, true, JSON.stringify(r));
});

test('K-1133 BS74-071 Jungle: replaces sending out a Fungal Bed once per turn; LV1 on an opposing Hand increase destroys itself and the opponent returns that many cards', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token);
    const src = BS.mkInst(any); src.cores = 2; P.spirits = [src]; const j = BS.mkInst('BS74-071'); P.hand = [j]; P.tokens = { 'BS73-T001': 3 }; P.nexus = [];
    await BS.FX_ACTIONS.SEND_TOKEN.run({ p: P, opp: O, src, ctx: {} }, { do: 'SEND_TOKEN', token: 'BS73-T001', n: 1 });
    const first = P.nexus.map(n => n.id);
    await BS.FX_ACTIONS.SEND_TOKEN.run({ p: P, opp: O, src, ctx: {} }, { do: 'SEND_TOKEN', token: 'BS73-T001', n: 1 });
    const second = P.nexus.map(n => n.id);
    G.active = O.key; O.hand = [1, 2, 3, 4, 5].map(() => BS.mkInst(any)); const dk = O.deck.length;
    await BS.fireFx(P, 'OPP_HAND_UP', null, { handN: 2 });
    return { first, second, jn: P.nexus.filter(n => n.id === 'BS74-071').length, oh: O.hand.length, dk: O.deck.length - dk, partial: BS.CARDS['BS74-071'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual(r.first, ['BS74-071'], JSON.stringify(r)); assert.deepEqual(r.second, ['BS74-071', 'BS73-T001'], JSON.stringify(r));
  assert.equal(r.jn, 0, JSON.stringify(r)); assert.equal(r.oh, 3, JSON.stringify(r)); assert.equal(r.dk, 2, JSON.stringify(r));
});

test('K-1134 BS74-081 Fungus Attack: Cost 4 by destroying a Fungal Bed; exhausts two, banishes per exhausted, bounces an exhausted Spirit; returns from Trash instead of a Token', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token);
    const src = BS.mkInst(any); src.cores = 2; P.spirits = [src]; P.nexus = []; P.tokens = { 'BS73-T001': 3 };
    const m = BS.mkInst('BS74-081'); P.trash = [m]; P.hand = [];
    await BS.FX_ACTIONS.SEND_TOKEN.run({ p: P, opp: O, src, ctx: {} }, { do: 'SEND_TOKEN', token: 'BS73-T001', n: 1 });
    const back = P.hand.includes(m) && P.nexus.length === 0;
    const a = BS.mkInst(any), b = BS.mkInst(any); a.cores = 1; b.cores = 1; O.spirits = [a, b]; O.trash = [BS.mkInst(any), BS.mkInst(any), BS.mkInst(any)];
    const c = { p: P, opp: O, src: m, ctx: {} };
    for (const x of BS.CARDS['BS74-081'].magic.actions) await BS.FX_ACTIONS[x.do].run(c, x);
    return { back, trash: O.trash.length, sp: O.spirits.length, alt: BS.CARDS['BS74-081'].costAlt, partial: BS.CARDS['BS74-081'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.back, true, JSON.stringify(r)); assert.equal(r.trash, 1, JSON.stringify(r)); assert.equal(r.sp, 1, JSON.stringify(r)); assert.equal(r.alt.bed, true, JSON.stringify(r));
});

test('K-1135 BS74-034 AriArikui: Summoned with Yum-Kaax sends a Fungal Bed and puts a core from the Void to each of up to three beds; the Burst chain deploys Yum-Kaax from the Trash', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const yk = BS.mkInst('BS73-CX01'); P.nexus = [yk]; P.tokens = { 'BS73-T001': 3 };
    const s = BS.mkInst('BS74-034'); s.cores = 2; P.spirits = [s]; P.void = 5;
    await BS.fireFx(P, 'SUMMONED', s, { subject: s });
    const beds = P.nexus.filter(n => n.id === 'BS73-T001'); const got = beds.map(b => b.cores);
    const y2 = BS.mkInst('BS73-CX01'); P.nexus = []; P.trash = [y2];
    const c = { p: P, opp: O, src: s, ctx: {} }; await BS.FX_ACTIONS.DEPLOY_NAMED_TRASH_SOUL.run(c, { do: 'DEPLOY_NAMED_TRASH_SOUL', name: 'Contractor Yum-Kaax' });
    return { nb: beds.length, got, dep: P.nexus.includes(y2), hu: BS.CARDS['BS74-034'].effects.some(e => e.flag === 'SET_NO_DISCARD'), partial: BS.CARDS['BS74-034'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.nb, 1, JSON.stringify(r)); assert.equal(r.got[0] >= 1, true, JSON.stringify(r)); assert.equal(r.dep, true, JSON.stringify(r)); assert.equal(r.hu, true, JSON.stringify(r));
});

test('K-1136 BS73-076 Fluffy Reverse: Main discards the Hand and draws per opposing Hand/Removed card; at Start of Main it returns from the Trash by destroying two beds', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 2;
    const ft = Object.keys(BS.CARDS).find(k => (BS.CARDS[k].families || []).includes('Fungal Tree') && BS.CARDS[k].type === 'Spirit');
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token);
    const m = BS.mkInst('BS73-076'); P.hand = [BS.mkInst(ft), BS.mkInst(any)]; P.deck = [1,2,3,4,5,6,7,8].map(() => BS.mkInst(any)); O.hand = [BS.mkInst(any), BS.mkInst(any)]; O.removed = [BS.mkInst(any)];
    const c = { p: P, opp: O, src: m, ctx: {} }; await BS.FX_ACTIONS.DISCARD_HAND_FUNGAL_DRAW.run(c, { do: 'DISCARD_HAND_FUNGAL_DRAW' });
    const hand = P.hand.length, tr = P.trash.length;
    P.nexus = [BS.mkInst('BS73-T001'), BS.mkInst('BS73-T001')]; P.trash = [m]; P.hand = [];
    await BS.fireFx(P, 'START_MAIN', null, {});
    return { hand, tr, back: P.hand.includes(m), beds: P.nexus.length, partial: BS.CARDS['BS73-076'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.hand, 3, JSON.stringify(r)); assert.equal(r.tr, 2, JSON.stringify(r)); assert.equal(r.back, true, JSON.stringify(r)); assert.equal(r.beds, 0, JSON.stringify(r));
});

test('K-1137 BS74-026 RiRisu: returns from the Trash when a Grandwalker Nexus is destroyed by an opposing effect; from the Hand it is summoned when one enters Soul State and deploys another; Void core when destroyed by the opponent', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token);
    const rr = BS.mkInst('BS74-026'); P.trash = [rr]; const yk = BS.mkInst(Object.keys(BS.CARDS).find(k => { const c = BS.CARDS[k]; return c.type === 'Nexus' && !c.contract && !c.token && !(c.effects || []).length && (c.families || []).includes('Grandwalker'); }) || 'BS54-CX01'); P.nexus = [yk];      // not a Contract card: that one enters the Soul State and the Hand effect answers at once
   
    G.fxBy = O.key; BS.removeNexus(P, yk, 'destroyed'); await flushBursts(); G.fxBy = null;
    const back = P.hand.includes(rr);
    const r2 = BS.mkInst('BS74-026'); P.hand = [r2]; P.trash = []; const y1 = BS.mkInst('BS73-CX01'), y2 = BS.mkInst('BS73-CX01'); P.nexus = [y1]; P.soulState = [y2]; y2.inSoulState = true; P.spirits = []; O.spirits = [BS.mkInst(any)]; O.spirits[0].cores = 1;
    G.fxBy = O.key; BS.toSoulState(P, y1); await flushBursts(); G.fxBy = null;
    return { back, summoned: P.spirits.includes(r2), dep: P.nexus.includes(y2), partial: BS.CARDS['BS74-026'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.back, true, JSON.stringify(r)); assert.equal(r.summoned, true, JSON.stringify(r)); assert.equal(r.dep, true, JSON.stringify(r));
});

test('K-1138 BS73-023 PiPig: summoned free from the Hand when the opposing Hand grows (5+ Hand + Removed, Yum-Kaax, Main Step) and locks opposing Purple draws; Summoned puts Void cores to two other Fungal Tree cards', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && (BS.CARDS[k].families || []).includes('Fungal Tree') && k !== 'BS73-023');
    const pg = BS.mkInst('BS73-023'); P.hand = [pg]; P.nexus = [BS.mkInst('BS73-CX01')]; const a = BS.mkInst(any), b = BS.mkInst(any); a.cores = 1; b.cores = 1; P.spirits = [a, b]; P.void = 4;
    O.hand = [1,2,3].map(() => BS.mkInst(any)); O.removed = [BS.mkInst(any), BS.mkInst(any)]; O.trash = [BS.mkInst(any)];
    await BS.fireFx(P, 'OPP_HAND_UP', null, { handN: 1 }); await flushBursts();
    const out = { dep: P.spirits.includes(pg), lock: !!G.noDraw && G.noDraw.color === 'purple', ca: a.cores, cb: b.cores, partial: BS.CARDS['BS73-023'].partial };
    const p2 = BS.mkInst('BS73-023'); P.hand = []; P.trash = [p2]; P.spirits = [a]; G.noDraw = null; O.hand = [BS.mkInst(any)]; O.removed = [BS.mkInst(any)];
    await BS.fireFx(P, 'OPP_HAND_UP', null, { handN: 1 }); await flushBursts(); out.few = !P.spirits.includes(p2);
    return out; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.dep, true, JSON.stringify(r)); assert.equal(r.lock, true, JSON.stringify(r));
  assert.equal(r.ca + r.cb, 4, JSON.stringify(r)); assert.equal(r.few, true, JSON.stringify(r));
});

test('K-1139 BS73-029 JarJaguar: Summoned exhausts an opposing Spirit and floors its cores at three for the turn; LV2 opposing Start Step destroys a Fungal Bed so an exhausted Spirit cannot refresh', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS73-029');
    const a = BS.mkInst('BS73-029'); a.cores = 2; P.spirits = [a]; const t = BS.mkInst(any); t.cores = 5; O.spirits = [t];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    const exh = t.exhausted, cap = coreTakeCap(O, t, 5);
    P.nexus = [BS.mkInst('BS74-071')]; G.active = O.key; G.step = 1; await BS.fireFx(P, 'OPP_START_STEP', null, {});
    return { exh, cap, nref: t.noRefreshT === G.turnNo, beds: P.nexus.length, hs: BS.CARDS['BS73-029'].highSpeedBeds, partial: BS.CARDS['BS73-029'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.exh, true, JSON.stringify(r)); assert.equal(r.cap, 2, JSON.stringify(r));
  assert.equal(r.nref, true, JSON.stringify(r)); assert.equal(r.beds, 0, JSON.stringify(r)); assert.equal(r.hs, 'destroy', JSON.stringify(r));
});

test('K-1140 BS73-AX01 BigBang-Golem: Summoned banishes up to ten Trash cards and heavy exhausts per two; LV2 floors exhausted Spirits at three cores against opposing effects', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS73-AX01');
    const a = BS.mkInst('BS73-AX01'); a.cores = 3; P.spirits = [a]; O.spirits = [1, 2, 3].map(() => { const s = BS.mkInst(any); s.cores = 1; return s; }); O.trash = [1, 2, 3, 4, 5].map(() => BS.mkInst(any));
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    const banished = O.banished.length, exhN = O.spirits.filter(s => s.exhausted).length;
    const e = BS.mkInst(any); e.cores = 5; e.exhausted = true; P.spirits.push(e); G.fxBy = O.key; const cap = coreTakeCap(P, e, 5); e.exhausted = false; const cap2 = coreTakeCap(P, e, 5);
    return { banished, exhN, cap, cap2, partial: BS.CARDS['BS73-AX01'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.banished, 5, JSON.stringify(r)); assert.equal(r.exhN, 2, JSON.stringify(r));
  assert.equal(r.cap, 2, JSON.stringify(r)); assert.equal(r.cap2, 5, JSON.stringify(r));
});

test('K-1141 BS73-024 OckOx: Summoned reveals three and adds a Contractor Yum-Kaax or green Rebirth card; LV2 floors green Devotee/Fungal Tree Spirits at three cores', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS73-024' && k !== 'BS73-CX01');
    const a = BS.mkInst('BS73-024'); a.cores = 3; P.spirits = [a]; P.hand = [];
    P.deck = [BS.mkInst(any), BS.mkInst('BS73-CX01'), BS.mkInst(any), BS.mkInst(any)];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    const got = P.hand.map(c => c.id || c.cid || c.card).length, handHasCX = P.hand.some(c => JSON.stringify(c).includes('BS73-CX01'));
    G.fxBy = O.key; const t = BS.mkInst('BS73-024'); t.cores = 5; P.spirits.push(t); const cap = coreTakeCap(P, t, 5);
    return { got, handHasCX, deck: P.deck.length, cap, partial: BS.CARDS['BS73-024'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.got, 1, JSON.stringify(r)); assert.equal(r.handHasCX, true, JSON.stringify(r));
  assert.equal(r.deck, 3, JSON.stringify(r)); assert.equal(r.cap, 2, JSON.stringify(r));
});

test('K-1142 BS74-037 SaSai: destroying a Fungal Bed stops an unblocked attack once per turn; LV2 heavy exhausts at either Attack Step start', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 5; G.fxBy = O.key;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS74-037');
    const a = BS.mkInst('BS74-037'); a.cores = 3; P.spirits = [a]; P.nexus = [BS.mkInst('BS74-071'), BS.mkInst('BS74-071')]; P.nexus.forEach(n => n.cores = 1);
    const t = BS.mkInst(any); t.cores = 1; O.spirits = [t]; const life = P.life;
    const r1 = await lifeBedSave(P, O, t), r2 = await lifeBedSave(P, O, t);
    await BS.fireFx(O, 'START_ATTACK', null, {}); await BS.fireFx(P, 'OPP_START_ATTACK', null, {});
    return { r1, r2, beds: P.nexus.length, life, partial: BS.CARDS['BS74-037'].partial, exh: !!(O.spirits[0] && O.spirits[0].exhausted) }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.r1, true, JSON.stringify(r)); assert.equal(r.r2, false, JSON.stringify(r)); assert.equal(r.beds, 1, JSON.stringify(r));
  assert.equal(r.exh, true, JSON.stringify(r));
});

test('K-1143 BS74-X05 Crisarificios: Main Step Hand effect destroys a Bed, redraws three and returns to the decktop; locks opposing core moves and adds a Green symbol at ten counters', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS74-X05');
    const x = BS.mkInst('BS74-X05'); P.hand = [x, BS.mkInst(any)]; P.deck = [1, 2, 3, 4, 5].map(() => BS.mkInst(any)); P.nexus = [BS.mkInst('BS74-071')]; P.nexus[0].cores = 1;
    await BS.fireFx(P, 'START_MAIN', null, {});
    const top = P.deck[0] === x, hand = P.hand.length, beds = P.nexus.length, removed = P.removed.includes(x);
    const a = BS.mkInst('BS74-X05'); a.cores = 3; P.spirits = [a]; const f = BS.mkInst(any); f.cores = 2; const g = BS.mkInst(any); g.cores = 1; O.spirits = [f, g];
    G.attacker = a; const locked = !BS.moveCore(O, f, g); G.attacker = null; const free = BS.moveCore(O, f, g);
    P.count = 10; G.attacker = a; G.active = P.key; await BS.fireFx(P, 'ALLY_ATTACKS', a, { attacker: a, subject: a });
    return { top, hand, beds, removed, locked, free, cols: a.symTurn ? a.symTurn.cols.length : 0, partial: BS.CARDS['BS74-X05'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.top, true, JSON.stringify(r)); assert.equal(r.hand, 3, JSON.stringify(r)); assert.equal(r.beds, 0, JSON.stringify(r)); assert.equal(r.removed, false, JSON.stringify(r));
  assert.equal(r.locked, true, JSON.stringify(r)); assert.equal(r.free, true, JSON.stringify(r)); assert.equal(r.cols, 1, JSON.stringify(r));
});

test('K-1144 BS73-070 Morrigan\'s Jewel Temple: Cost 7+ Prismwing remains exhausted when destroyed by an opposing effect; LV2 caps Life loss against 2+ symbol attackers', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 5; G.fxBy = O.key;
    const big = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].families || []).includes('Prismwing') && BS.CARDS[k].cost >= 7);
    const small = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].families || []).includes('Prismwing') && BS.CARDS[k].cost < 7);
    const two = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].symbols >= 2), one = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].symbols === 1);
    const n = BS.mkInst('BS73-070'); n.cores = 1; P.nexus = [n]; const a = BS.mkInst(big); a.cores = 3; const b = BS.mkInst(small); b.cores = 3; P.spirits = [a, b];
    BS.removeSpirit(P, a, 'destroyed', true); BS.removeSpirit(P, b, 'destroyed', true);
    const keep = P.spirits.includes(a) && a.exhausted === true, gone = !P.spirits.includes(b);
    const mid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].families || []).includes('Prismwing') && BS.CARDS[k].cost >= 5 && BS.CARDS[k].cost <= 6);
    const m1 = BS.mkInst(mid); m1.cores = 3; P.spirits = [m1]; G.step = 4; const c4 = fxMatch(BS.CARDS[mid], { costGe: 7 }, m1); G.step = 5; const c5 = fxMatch(BS.CARDS[mid], { costGe: 7 }, m1); m1.exhausted = true; const cEx = fxMatch(BS.CARDS[mid], { costGe: 7 }, m1);
    BS.removeSpirit(P, m1, 'destroyed', true); m1.exhausted = false;
    const x2 = BS.mkInst(two), x1 = BS.mkInst(one);
    G.active = O.key; const cap2 = lifeEachLeft(P, x2) === 1, cap1 = lifeEachLeft(P, x1) === 1; n.cores = 0; const lv1 = lifeEachLeft(P, x2) === 1;
    return { keep, gone, mid, c4, c5, cEx, cap2, cap1, lv1, partial: BS.CARDS['BS73-070'].partial, big, small, two, one }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.keep, true, JSON.stringify(r)); assert.equal(r.gone, true, JSON.stringify(r));
  assert.equal(r.c4, false, JSON.stringify(r)); assert.equal(r.c5, true, JSON.stringify(r)); assert.equal(r.cEx, false, JSON.stringify(r));
  assert.equal(r.cap2, true, JSON.stringify(r)); assert.equal(r.cap1, false, JSON.stringify(r)); assert.equal(r.lv1, false, JSON.stringify(r));
});

test('K-1145 BS74-074 Jewel Garden: redeploys from the Trash after a Prismwing Magic; no deck discards; guards Contractor Morrigan; LV2 Magic relief exhausts it', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const mag = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Magic' && (BS.CARDS[k].families || []).includes('Prismwing') && BS.CARDS[k].cost >= 2);
    const g = BS.mkInst('BS74-074'); P.trash = [g]; const m = BS.mkInst(mag);
    await BS.fireFx(P, 'MAGIC_USED', null, { subject: m });
    const dep = P.nexus.includes(g); g.cores = 2;
    const cost2 = BS.effCost(P, BS.CARDS[mag]); const base = BS.CARDS[mag].cost;
    await BS.fireFx(P, 'MAGIC_USED', null, { subject: m }); const exh = g.exhausted === true; const cost3 = BS.effCost(P, BS.CARDS[mag]);
    g.exhausted = false; const w = BS.mkInst('BS73-CX02'); P.nexus.push(w); G.fxBy = O.key; BS.removeNexus(P, w, 'destroyed'); const safe = P.nexus.includes(w);
    return { dep, cost2, base, exh, cost3, safe, partial: BS.CARDS['BS74-074'].partial, locked: typeof deckDiscardLocked === 'function' ? deckDiscardLocked() : null }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.dep, true, JSON.stringify(r)); assert.equal(r.cost2, r.cost3 - 2, JSON.stringify(r));
  assert.equal(r.exh, true, JSON.stringify(r)); assert.equal(r.safe, true, JSON.stringify(r)); assert.equal(r.locked, true, JSON.stringify(r));
});

test('K-1146 BS73-080 Healing Gem: Flash refreshes a Prismwing Spirit and goes onto the Field when a Contractor Morrigan is controlled; the Field Activate discards it to deploy Morrigan from the Trash', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const pw = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].families || []).includes('Prismwing'));
    const s = BS.mkInst(pw); s.cores = 2; s.exhausted = true; P.spirits = [s]; const gem = BS.mkInst('BS73-080'); P.hand = [gem];
    await BS.castMagic(P, { inst: gem, free: true });
    const noMor = { field: P.fieldMag.length, trash: P.trash.includes(gem) }; P.trash = []; P.fieldMag = [];
    const w = BS.mkInst('BS73-CX02'); w.cores = 1; P.nexus = [w]; const gem2 = BS.mkInst('BS73-080'); P.hand = [gem2]; s.exhausted = true;
    await BS.castMagic(P, { inst: gem2, free: true });
    const onField = P.fieldMag.includes(gem2), refreshed = s.exhausted === false, notTrash = !P.trash.includes(gem2);
    const mor = BS.mkInst('BS73-CX02'); P.nexus = []; P.trash = [mor];
    const acts = BS.activatable(P, gem2, 'FLASH').length; await BS.activateFx(P, gem2, BS.activatable(P, gem2, 'FLASH')[0].idx);
    return { noMor, onField, refreshed, notTrash, acts, dep: P.nexus.includes(mor), gone: !P.fieldMag.includes(gem2), inTrash: P.trash.includes(gem2), partial: BS.CARDS['BS73-080'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.deepEqual(r.noMor, { field: 0, trash: true }, JSON.stringify(r));
  assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.refreshed, true, JSON.stringify(r)); assert.equal(r.notTrash, true, JSON.stringify(r));
  assert.equal(r.acts, 1, JSON.stringify(r)); assert.equal(r.dep, true, JSON.stringify(r)); assert.equal(r.gone, true, JSON.stringify(r)); assert.equal(r.inTrash, true, JSON.stringify(r));
});

test('K-1147 BS74-084 Fluoral Charge: Flash -5000 BP destroys at 0 and goes onto the Field; the Field Activate discards it to run Morrigan\'s Contract Skill ignoring once-per-turn', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const weak = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && (BS.CARDS[k].levels || [{}])[0].bp <= 5000);
    const t = BS.mkInst(weak); t.cores = 1; O.spirits = [t]; const w = BS.mkInst('BS73-CX02'); w.cores = 4; P.nexus = [w];
    const f = BS.mkInst('BS74-084'); P.hand = [f]; await BS.castMagic(P, { inst: f, free: true });
    const killed = !O.spirits.includes(t), onField = P.fieldMag.includes(f);
    G.step = 5; const voidBefore = P.void, cntBefore = P.count; w.fxUsed = { 2: G.turnNo }; P.onceUsed = {};
    const acts = BS.activatable(P, f, 'FLASH'); if (acts.length) await BS.activateFx(P, f, acts[0].idx);
    return { killed, onField, acts: acts.length, cnt: P.count - cntBefore, voidSame: P.void === voidBefore, coresKept: w.cores, gone: !P.fieldMag.includes(f), inTrash: P.trash.includes(f), partial: BS.CARDS['BS74-084'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.killed, true, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r));
  assert.equal(r.acts, 1, JSON.stringify(r)); assert.equal(r.cnt >= 2, true, JSON.stringify(r)); assert.equal(r.coresKept, 4, JSON.stringify(r)); assert.equal(r.gone, true, JSON.stringify(r)); assert.equal(r.inTrash, true, JSON.stringify(r));
});

test('K-1148 Field Flash scenario field-flash-healing-gem: cast from the Hand with a Morrigan in play, the card rests on the Field and is Activatable from there', async () => {
  const { page } = await sharedBoard();
  const spec = JSON.parse(readFileSync(new URL('../scenarios/field-flash-healing-gem.json', import.meta.url), 'utf8'));
  const r = await page.evaluate(`(async () => { BS.loadScenario(${JSON.stringify(spec)}); const G = BS.G, P = G.p.player, gem = P.hand[0];
    await BS.castMagic(P, { inst: gem, free: true });
    return { field: P.fieldMag.length, inHand: P.hand.includes(gem), inTrash: P.trash.includes(gem), refreshed: P.spirits[0].exhausted === false, acts: BS.activatable(P, gem, 'FLASH').length }; })()`);
  assert.deepEqual(r, { field: 1, inHand: false, inTrash: false, refreshed: true, acts: 1 }, JSON.stringify(r));
});
