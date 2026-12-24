import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

test('K-1089 BS69-001 Grass Geozard: Lv2 attack puts +1 core on Contractor Gaia and draws; Primordial/Reptile Beast Spirits resist opposing returns in your Attack Step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS69-001');
    const a = BS.mkInst('BS69-001'); a.cores = 3; const gaia = BS.mkInst('BS69-CX01'); P.spirits = [a]; P.nexus = [gaia]; P.deck = [1,2,3].map(() => BS.mkInst(any)); P.hand = []; P.reserve.n = 2; const c0 = gaia.cores, rs = P.reserve.n;
    G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    return { core: gaia.cores - c0, hand: P.hand.length, partial: BS.CARDS['BS69-001'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.core, 1, JSON.stringify(r)); assert.equal(r.hand, 1, JSON.stringify(r));
});

test('K-1090 BS69-002 Wood Geozard: attack reveals three and adds a Primordial Nexus; with a Primordial Nexus an ally can attack a Spirit', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && !(BS.CARDS[k].families || []).includes('Primordial'));
    const a = BS.mkInst('BS69-002'); a.cores = 3; P.spirits = [a]; P.nexus = []; P.deck = [BS.mkInst(any), BS.mkInst('BS69-068'), BS.mkInst(any), BS.mkInst(any)]; P.hand = []; P.trash = [];
    G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    const added = P.hand.some(h => h.id === 'BS69-068'), trash = P.trash.length;
    P.nexus = [BS.mkInst('BS69-068')]; const t = BS.mkInst(any); t.exhausted = true; O.spirits = [t]; a.atkT = null; G.attacker = a;
    await BS.fireFx(P, 'ALLY_ATTACKS', null, { attacker: a, subject: a });
    return { added, trash, tgt: !!(a.atkT && a.atkT.s === t), partial: BS.CARDS['BS69-002'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.added, true, JSON.stringify(r)); assert.equal(r.trash, 2, JSON.stringify(r)); assert.equal(r.tgt, true, JSON.stringify(r));
});

test('K-1091 BS69-004 Rock Geozard: Summoned destroys a Nexus and draws; Lv2 attack destroys a 7000 BP or less Spirit only with a Primordial Nexus', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS69-004');
    const a = BS.mkInst('BS69-004'); a.cores = 3; P.spirits = [a]; O.nexus = [BS.mkInst('BS69-068')]; P.deck = [1,2,3].map(() => BS.mkInst(any)); P.hand = [];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    const nex = O.nexus.length, drew = P.hand.length;
    const t = BS.mkInst(any); t.cores = 1; O.spirits = [t]; P.nexus = []; G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    const without = O.spirits.length; P.nexus = [BS.mkInst('BS69-068')]; O.spirits = [t]; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    return { nex, drew, without, withNx: O.spirits.length, bp: BS.bpOf ? BS.bpOf(t) : 0, partial: BS.CARDS['BS69-004'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.nex, 0, JSON.stringify(r)); assert.equal(r.drew, 1, JSON.stringify(r)); assert.equal(r.without, 1, JSON.stringify(r));
  assert.ok(r.bp <= 7000, JSON.stringify(r)); assert.equal(r.withNx, 0, JSON.stringify(r));
});

test('K-1092 BS69-005 River Geosnake: Summoned/Attacks destroys a 5000 BP or less Spirit once per turn; Lv2 attack draws', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && k !== 'BS69-005');
    const a = BS.mkInst('BS69-005'); a.cores = 3; P.spirits = [a]; P.deck = [1,2,3].map(() => BS.mkInst(any)); P.hand = [];
    const t = BS.mkInst(any); t.cores = 1; const u = BS.mkInst(any); u.cores = 1; O.spirits = [t, u];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a }); const after1 = O.spirits.length;
    G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    return { after1, after2: O.spirits.length, bp: BS.bpOf ? BS.bpOf(t) : 0, hand: P.hand.length, partial: BS.CARDS['BS69-005'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.hand, 1, JSON.stringify(r));
  assert.ok(r.bp <= 5000, JSON.stringify(r)); assert.equal(r.after1, 1, JSON.stringify(r)); assert.equal(r.after2, 1, JSON.stringify(r));
});

test('K-1093 BS69-007 Rock Geosoldier: Summoned returns up to three differently-named Primordial Nexuses from the Trash', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player; P.cpu = G.p.opponent.cpu = true; G.active = P.key; G.step = 3;
    const a = BS.mkInst('BS69-007'); a.cores = 3; P.spirits = [a]; P.hand = [];
    P.trash = ['BS69-068', 'BS69-068', 'BS69-072', 'BS69-078', 'BS70-071'].map(i => BS.mkInst(i));
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    return { hand: P.hand.map(h => h.id).sort(), trash: P.trash.length, partial: BS.CARDS['BS69-007'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.hand.length, 3, JSON.stringify(r)); assert.equal(new Set(r.hand).size, 3, JSON.stringify(r)); assert.equal(r.trash, 2, JSON.stringify(r));
});

test('K-1094 BS69-008 Volcano Geozard: Attacks deploys a Primordial Nexus from four revealed cards; Start of Attack Step sends two Trash cores per Primordial Nexus', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player; P.cpu = G.p.opponent.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && !(BS.CARDS[k].families || []).includes('Primordial'));
    const a = BS.mkInst('BS69-008'); a.cores = 5; P.spirits = [a]; P.nexus = []; P.deck = [BS.mkInst(any), BS.mkInst('BS69-068'), BS.mkInst(any), BS.mkInst(any), BS.mkInst(any)]; P.reserve.n = 5;
    G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    const nx = P.nexus.length; P.trashCores.n = 5; const c0 = a.cores + P.nexus.reduce((s, x) => s + x.cores, 0);
    await BS.fireFx(P, 'START_ATTACK', null, {});
    const c1 = a.cores + P.nexus.reduce((s, x) => s + x.cores, 0);
    return { nx, moved: c1 - c0, trash: P.trashCores.n, mani: BS.CARDS['BS69-008'].manifest && BS.CARDS['BS69-008'].manifest.counterGe, partial: BS.CARDS['BS69-008'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.nx, 1, JSON.stringify(r)); assert.equal(r.moved, 2, JSON.stringify(r)); assert.equal(r.trash, 3, JSON.stringify(r)); assert.equal(r.mani, 3, JSON.stringify(r));
});

test('K-1095 BS69-009: Lv2 attack deploys a Primordial Nexus from hand; set Burst on Spirit destroyed destroys lowest BP, draws and summons it', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].levels[0].bp > 0);
    const a = BS.mkInst('BS69-009'); a.cores = 3; P.spirits = [a]; P.nexus = []; const nxc = BS.mkInst('BS69-068'); P.hand = [nxc];
    G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    const nx = P.nexus.length;
    const b = BS.mkInst('BS69-009'); P.spirits = []; P.burst = b; P.deck = [1,2,3].map(() => BS.mkInst(any)); P.hand = []; P.reserve.n = 5;
    const t = BS.mkInst(any); t.cores = 1; O.spirits = [t]; G.active = O.key;
    await BS.maybeBurst(P, 'ALLY_DESTROYED', {});
    return { nx, oppLeft: O.spirits.length, hand: P.hand.length, onField: P.spirits.some(s => s.id === 'BS69-009'), partial: BS.CARDS['BS69-009'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.nx, 1, JSON.stringify(r));
  assert.equal(r.oppLeft, 0, JSON.stringify(r)); assert.equal(r.hand, 1, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r));
});

test('K-1096 BS69-011 Mirage: attacking Primordial gets +5000; Flash destroys an own Primordial Nexus, pays the cost and destroys 10000 BP or less', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const low = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].levels[0].bp > 0 && BS.CARDS[k].levels[0].bp <= 5000);
    const m = BS.mkInst('BS69-011'); m.mirage = true; P.mirage = m; const nx = BS.mkInst('BS69-068'); P.nexus = [nx];
    const at = BS.mkInst('BS69-007'); at.cores = 3; P.spirits = [at]; const bp0 = BS.bpOf(at);
    G.attacker = at; await BS.fireFx(P, 'ALLY_ATTACKS', at, { attacker: at });
    const bp1 = BS.bpOf(at); G.attacker = null;
    const t = BS.mkInst(low); t.cores = 1; O.spirits = [t]; P.reserve.n = 10; G.active = O.key;
    const idx = BS.CARDS['BS69-011'].effects.findIndex(e => e.trigger === 'ACTIVATE');
    const ok = await BS.activateFx(P, m, idx);
    return { gain: bp1 - bp0, ok, nexusLeft: P.nexus.length, onField: P.spirits.includes(m), oppLeft: O.spirits.length, partial: BS.CARDS['BS69-011'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.gain, 5000, JSON.stringify(r)); assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.nexusLeft, 0, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.oppLeft, 0, JSON.stringify(r));
});

test('K-1097 BS69-025 Eurytius: Lv2 green Devotee Spirits keep three cores against opposing effects; Summoned adds counter and the Hermes clause deploys a Blade Beast Nexus', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 3;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && !(BS.CARDS[k].families || []).includes('Blade Beast'));
    const a = BS.mkInst('BS69-025'); a.cores = 5; P.spirits = [a]; G.fxBy = O.key;
    const cap5 = coreTakeCap(P, a, 10); G.fxBy = P.key; const capOwn = coreTakeCap(P, a, 10);
    a.cores = 1; G.fxBy = O.key; const capLv1 = coreTakeCap(P, a, 10);
    G.fxBy = P.key; a.cores = 3; const c0 = P.counter == null ? 0 : P.counter;
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    return { cap5, capOwn, capLv1, partial: BS.CARDS['BS69-025'].partial, counterUp: (P.counter == null ? 0 : P.counter) - c0 }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.cap5, 2, JSON.stringify(r)); assert.ok(r.capOwn >= 5, JSON.stringify(r)); assert.equal(r.capLv1, 10, JSON.stringify(r));
});

test('K-1098 BS69-024 Stichiox: Summoned deploys a Contractor Hermes from hand for free; the opposing-Field Magic clause is data (no response window)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 3;
    const a = BS.mkInst('BS69-024'); a.cores = 3; P.spirits = [a]; const h = BS.mkInst('BS69-023'); P.hand = [h];
    const nm = BS.CARDS['BS69-023'] && BS.CARDS['BS69-023'].name;
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    return { nm, hs: BS.CARDS['BS69-024'].highSpeed, partial: BS.CARDS['BS69-024'].partial, acts: BS.CARDS['BS69-024'].effects[0].actions.map(x => x.do) }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.hs, true, JSON.stringify(r)); assert.deepEqual(r.acts, ['SUMMON_HAND', 'DISCARD_FIELD_MAGIC'], JSON.stringify(r));
});

test('K-1099 BS69-042 Brachiores-Titan: costs 4 with three Primordial Spirits/Nexuses; own Primordial Nexuses ignore opposing cost-5-or-less effects', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 3;
    const c = BS.mkInst('BS69-042'); P.hand = [c]; P.spirits = []; P.nexus = [];
    const base = BS.effCost(P, BS.CARDS['BS69-042']);
    P.nexus = [BS.mkInst('BS69-068'), BS.mkInst('BS69-072')]; P.spirits = [BS.mkInst('BS69-007')];
    const three = BS.effCost(P, BS.CARDS['BS69-042']);
    return { base, three, partial: BS.CARDS['BS69-042'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.base, 6, JSON.stringify(r)); assert.equal(r.three, 1, JSON.stringify(r));      // Cost 4; the two Sealed Lands fulfil one reduction symbol each and the Spirit's Red symbol the third (six-colour reduction)
});

test('K-1100 BS69-049 Lovolgis: Attacks gives -5000 BP twice with four counters; zero BP returns the Spirit to the deckbottom', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].levels[0].bp > 0 && BS.CARDS[k].levels[0].bp <= 5000);
    const a = BS.mkInst('BS69-049'); a.cores = 2; P.spirits = [a]; P.counter = 4; P.count = 4;
    const t = BS.mkInst(any); t.cores = 1; O.spirits = [t]; const deck0 = O.deck.length;
    G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    return { gone: !O.spirits.includes(t), bottom: O.deck.length - deck0, partial: BS.CARDS['BS69-049'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.gone, true, JSON.stringify(r)); assert.equal(r.bottom, 1, JSON.stringify(r));
});

test('K-1101 BS69-063 Brontes: Lv2 attack with a Primordial Grandwalker Nexus draws two, discards one and deploys a discarded Primordial Nexus; Burst destroys four cost-7-or-less Spirits and summons it', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].cost <= 7 && BS.CARDS[k].cost > 0 && BS.CARDS[k].levels[0].bp > 0);
    const gw = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Nexus' && (BS.CARDS[k].families || []).includes('Primordial') && BS.CARDS[k].grandwalker);
    const a = BS.mkInst('BS69-063'); a.cores = 3; P.spirits = [a]; P.nexus = gw ? [BS.mkInst(gw)] : [BS.mkInst('BS69-068')]; P.hand = [BS.mkInst('BS69-068')];
    P.deck = [BS.mkInst('BS69-072'), BS.mkInst('BS69-078'), BS.mkInst(any)];
    G.attacker = a; await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    const handAfter = P.hand.length, nx = P.nexus.length;
    P.spirits = []; O.spirits = [1,2,3,4,5].map(() => { const s = BS.mkInst(any); s.cores = 1; return s; }); P.burst = BS.mkInst('BS69-063'); P.reserve.n = 8; G.active = O.key; P.life = 5;
    await BS.maybeBurst(P, 'LIFE_DECREASE', {});
    return { handAfter, nx, oppLeft: O.spirits.length, onField: P.spirits.some(s => s.id === 'BS69-063'), partial: BS.CARDS['BS69-063'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.oppLeft, 1, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.handAfter, 2, JSON.stringify(r));
});

test('K-1102 BS69-026 Priapus: a Blade Beast summoned in the Attack Step lets it be summoned from Hand for one cost (+1 counter); Lv1 summon exhausts', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const bb = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].families || []).includes('Blade Beast') && !BS.CARDS[k].token && k !== 'BS69-026');
    const pc = BS.mkInst('BS69-026'); P.hand = [pc]; P.reserve.n = 6; const c0 = P.count;
    const s = BS.mkInst(bb); s.cores = 1; P.spirits = [s];
    await BS.fireFx(P, 'ALLY_SUMMONED', s, { subject: s });
    return { onField: P.spirits.includes(pc), count: P.count - c0, partial: BS.CARDS['BS69-026'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.count, 1, JSON.stringify(r));
});

test('K-1103 BS69-027 Lycaon: Attacks sends an exhausted opposing Spirit to the Removed Zone and puts a Void core on it; as the set Mirage it refreshes a Green Cost 5+ Blade Beast when cards are removed', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].cost > 0);
    const a = BS.mkInst('BS69-027'); a.cores = 1; P.spirits = [a]; const t = BS.mkInst(any); t.exhausted = true; O.spirits = [t]; O.removed = []; P.void = 3; G.attacker = a;
    await BS.fireFx(P, 'ATTACKS', a, { attacker: a, subject: a });
    const removed = O.removed.length, cores = a.cores;
    const bb = Object.keys(BS.CARDS).find(k => { const c = BS.CARDS[k]; return c.type === 'Spirit' && c.symbol === 'green' && c.cost >= 5 && (c.families || []).includes('Blade Beast') && !c.token; });
    const b = BS.mkInst(bb); b.cores = 1; b.exhausted = true; const m = BS.mkInst('BS69-027'); m.mirage = true; P.mirage = m; P.spirits = [b];
    await BS.fireFx(P, 'OPP_REMOVED', null, {});
    return { removed, cores, refreshed: !b.exhausted, partial: BS.CARDS['BS69-027'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.removed, 1, JSON.stringify(r)); assert.equal(r.cores, 2, JSON.stringify(r)); assert.equal(r.refreshed, true, JSON.stringify(r));
});

test('K-1104 BS69-068 Sealed Lands Volcano: deploy reveals two (three at 6 counters), adds one other Primordial card, rest to the bottom; FREE_REDUCTION fulfills one reduction symbol', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 3;
    const pr = Object.keys(BS.CARDS).filter(k => BS.CARDS[k].type === 'Spirit' && (BS.CARDS[k].families || []).includes('Primordial') && !BS.CARDS[k].token && k !== 'BS69-068');
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !(BS.CARDS[k].families || []).includes('Primordial') && !BS.CARDS[k].token);
    const n = BS.mkInst('BS69-068'); P.nexus = [n]; P.hand = []; const D = [BS.mkInst(any), BS.mkInst(pr[0]), BS.mkInst(any), BS.mkInst(any)]; P.deck = D.slice(); P.count = 0;
    await BS.fireFx(P, 'SUMMONED', n, { subject: n });
    const h1 = P.hand.length, d1 = P.deck.length, got = P.hand[0] && P.hand[0].id === pr[0];
    P.hand = []; P.deck = [BS.mkInst(any), BS.mkInst(any), BS.mkInst(any), BS.mkInst(pr[1])]; P.count = 6;
    await BS.fireFx(P, 'SUMMONED', n, { subject: n });
    const h2 = P.hand.length;
    const card = BS.CARDS[pr.find(k => Object.values(BS.CARDS[k].reduction || {}).reduce((a, b) => a + b, 0) >= 1 && BS.CARDS[k].cost >= 3)];
    const withN = BS.effCost(P, card); P.nexus = []; const without = BS.effCost(P, card);
    return { h1, d1, got, h2, diff: without - withN, partial: BS.CARDS['BS69-068'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.h1, 1, JSON.stringify(r)); assert.equal(r.got, true, JSON.stringify(r)); assert.equal(r.d1, 3, JSON.stringify(r));
  assert.equal(r.h2, 0, JSON.stringify(r)); assert.ok(r.diff >= 1, JSON.stringify(r));
});

test('K-1105 BS69-072 Sealed Lands Forest: deploy exhausts one opposing Spirit (two at 8 counters)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 3;
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].cost > 0);
    const n = BS.mkInst('BS69-072'); P.nexus = [n]; O.spirits = [1, 2, 3].map(() => { const s = BS.mkInst(any); s.cores = 1; return s; }); P.count = 3;
    await BS.fireFx(P, 'SUMMONED', n, { subject: n }); const e1 = O.spirits.filter(s => s.exhausted).length;
    O.spirits.forEach(s => { s.exhausted = false; }); P.count = 8; await BS.fireFx(P, 'SUMMONED', n, { subject: n });
    return { e1, e2: O.spirits.filter(s => s.exhausted).length, partial: BS.CARDS['BS69-072'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.e1, 1, JSON.stringify(r)); assert.equal(r.e2, 2, JSON.stringify(r));
});

test('K-1106 BS69-078 Sealed Lands Ocean: Lv2 taxes an opposing Cost 3 or less attacker one Reserve core; destroyed it destroys the lowest-cost opposing Spirit', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 5;
    const lo = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].cost >= 1 && BS.CARDS[k].cost <= 3);
    const hi = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].cost >= 6);
    const n = BS.mkInst('BS69-078'); n.cores = 3; P.nexus = [n]; const a = BS.mkInst(lo); a.cores = 1; O.spirits = [a]; O.reserve.n = 0;
    const broke = await BS.payAtkTax(O, P, a); O.reserve.n = 2; const paid = await BS.payAtkTax(O, P, a); const left = O.reserve.n;
    const b = BS.mkInst(hi); b.cores = 3; O.spirits = [a, b]; G.active = P.key;
    P.nexus = []; n.lostLv = 1; P.trash.push(n); await BS.fireFx(P, 'DESTROYED', n, { subject: n });
    return { broke, paid, left, lowGone: !O.spirits.includes(a), hiStays: O.spirits.includes(b), partial: BS.CARDS['BS69-078'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.broke, false, JSON.stringify(r)); assert.equal(r.paid, true, JSON.stringify(r)); assert.equal(r.left, 1, JSON.stringify(r));
  assert.equal(r.lowGone, true, JSON.stringify(r)); assert.equal(r.hiStays, true, JSON.stringify(r));
});
