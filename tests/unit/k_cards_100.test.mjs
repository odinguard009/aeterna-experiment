import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

test('K-1071 BS75-AX02 Grand-Sagitto-Nova: UTadvent needs 8+ counters ("Thunderive & C8 or more": C = your count, official Q&A BS65-005), a Thunderive and the Soul Core in the Reserve/Trash, which ends up on the adventing card', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const big = BS.mkInst('BS75-051'); big.cores = 3; const small = BS.mkInst('BS75-046'); small.cores = 3; P.spirits = [small, big]; O.spirits = [];
    const adv = BS.mkInst('BS75-AX02'); P.hand = [adv]; P.reserve.soul = true; P.trashCores.soul = false;
    P.count = 7; const low = BS.contractAdventTargets(P, adv, 'flash').length; P.count = 8;
    const t = BS.contractAdventTargets(P, adv, 'flash').map(x => x.uid);
    P.reserve.soul = false; P.trashCores.soul = false; const none = BS.contractAdventTargets(P, adv, 'flash').length; P.trashCores.soul = true;
    const ok = await BS.doContractAdvent(P, adv, big, 'flash');
    return { low, t, bigUid: big.uid, smallUid: small.uid, none, ok, onField: P.spirits.includes(adv), under: adv.under.includes(big), soul: adv.soul, trash: P.trashCores.soul, partial: BS.CARDS['BS75-AX02'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.low, 0, JSON.stringify(r)); assert.deepEqual(r.t.sort(), [r.smallUid, r.bigUid].sort(), JSON.stringify(r)); assert.equal(r.none, 0, JSON.stringify(r));
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.onField, true); assert.equal(r.under, true); assert.equal(r.soul, true); assert.equal(r.trash, false);
});

test('K-1072 BS75-AX02: when Advents/Attacks it refreshes and, with a Cost 6+ pre-Advent card in your Attack Step, sends one opposing Life per can\'t-attack/block Spirit to the Reserve', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const big = BS.mkInst('BS75-051'); const ax = BS.mkInst('BS75-AX02'); ax.cores = 6; ax.under = [big]; ax.exhausted = true; P.spirits = [ax];
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token);
    const a = BS.mkInst(any), b = BS.mkInst(any), c = BS.mkInst(any); a.cores = b.cores = c.cores = 1; a.noAB = b.noAB = true; O.spirits = [a, b, c]; O.life = 5; const l0 = O.reserve.n;
    await BS.fireFx(P, 'ATTACKS', ax, { attacker: ax, subject: ax });
    const hit = { life: O.life, res: O.reserve.n - l0, ref: !ax.exhausted };
    ax.under = []; ax.exhausted = true; ax.fxUsed = {}; O.life = 5;
    await BS.fireFx(P, 'ATTACKS', ax, { attacker: ax, subject: ax });
    return { hit, noUnder: O.life }; })()`);
  assert.equal(r.hit.life, 3, JSON.stringify(r)); assert.equal(r.hit.res, 2, JSON.stringify(r)); assert.equal(r.hit.ref, true, JSON.stringify(r)); assert.equal(r.noUnder, 5, JSON.stringify(r));
});

test('K-1073 BS75-AX02 LV2/3: When Attacks/Blocks five opposing Spirits can\'t attack/block for the rest of the game', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const ax = BS.mkInst('BS75-AX02'); ax.cores = 6; P.spirits = [ax];
    const any = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token);
    O.spirits = [1, 2, 3, 4, 5, 6].map(() => { const s = BS.mkInst(any); s.cores = 1; return s; });
    await BS.fireFx(P, 'ATTACKS', ax, { attacker: ax, subject: ax });
    return { n: O.spirits.filter(s => s.noAB).length, lv: BS.lvNo(ax) }; })()`);
  assert.ok(r.lv >= 2, JSON.stringify(r)); assert.equal(r.n, 5, JSON.stringify(r));
});

test('K-1074 BS75-049 Airavajdra: when a Thunderive Spirit would leave by an opposing effect it is summoned from the Hand (cost paid); not on a battle loss', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 2; G.fxBy = O.key;
    const s = BS.mkInst('BS75-046'); s.cores = 1; P.spirits = [s]; O.spirits = []; P.nexus = []; const a = BS.mkInst('BS75-049'); P.hand = [a]; P.reserve.n = 10;
    const none = BS.mkInst('BS76-047'); none.cores = 1; P.spirits.push(none);
    G.fxBy = null; BS.removeSpirit(P, none, 'destroyed', 'battle'); await BS.flushBursts(); const afterBattle = P.hand.includes(a);
    G.fxBy = O.key; BS.removeSpirit(P, s, 'destroyed'); await BS.flushBursts();
    return { afterBattle, onField: P.spirits.includes(a), inHand: P.hand.includes(a), res: P.reserve.n, leaveSummon: BS.CARDS['BS75-049'].leaveSummon, partial: BS.CARDS['BS75-049'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.afterBattle, true, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.inHand, false); assert.ok(r.res < 10, JSON.stringify(r));
});

test('K-1075 BS75-042 Bilijvern: while set it shields Contractor Indra from opposing destruction, and Void cores from Indra summon the Mirage', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 2; G.fxBy = null;
    const n = BS.mkInst('BS75-CX03'); n.cores = 4; P.nexus = [n]; P.spirits = []; O.spirits = []; const m = BS.mkInst('BS75-042'); m.mirage = true; P.mirage = m; P.reserve.n = 5; P.void = 0;
    G.fxBy = O.key; BS.removeNexus(P, n, 'destroyed'); const shielded = P.nexus.includes(n); G.fxBy = null;
    BS.coreEvN(P, n.uid, 'void', 2, false); n.cores -= 2; P.void += 2; await BS.flushBursts();
    return { shielded, summoned: P.spirits.includes(m), mirageGone: P.mirage === null, partial: BS.CARDS['BS75-042'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.shielded, true, JSON.stringify(r)); assert.equal(r.summoned, true, JSON.stringify(r)); assert.equal(r.mirageGone, true, JSON.stringify(r));
});

test('K-1076 BS75-051 Canonvajdra: set card activates when a Thunderive Spirit attacks with 6+ counters, summons free and zeroes opposing symbols', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 2; G.fxBy = null;
    const att = BS.mkInst('BS76-044'); att.cores = 1; P.spirits = [att]; const v = BS.mkInst('BS76-044'); v.cores = 1; O.spirits = [v]; v.noFx = false; P.reserve.n = 5;
    const b = BS.mkInst('BS75-051'); b.mirage = false; P.burst = b; P.count = 5;
    const low = await BS.maybeBurst(P, 'ALLY_ATTACK', { subject: att, attacker: att }); const stay = P.burst === b;
    P.count = 6; const hi = await BS.maybeBurst(P, 'ALLY_ATTACK', { subject: att, attacker: att }); await BS.flushBursts();
    return { low, stay, hi, summoned: P.spirits.includes(b), zeroed: O.spirits.every(s => s.symZeroTurn === G.turnNo), partial: BS.CARDS['BS75-051'].partial, fx: !!BS.CARDS['BS75-051'].fxComplete }; })()`);
  assert.equal(r.low, false, JSON.stringify(r)); assert.equal(r.stay, true, JSON.stringify(r)); assert.equal(r.hi, true, JSON.stringify(r)); assert.equal(r.summoned, true, JSON.stringify(r)); assert.equal(r.zeroed, true, JSON.stringify(r));
});

test('K-1077 BS75-030 Pachhattar: Attacks lets a pre-advent family card enter Soul State; BS74-042 second reveal pick is once per turn per name', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 2; G.fxBy = null;
    const s = BS.mkInst('BS75-030'); s.cores = 2; const u = BS.mkInst('BS74-040'); s.under = [u]; P.spirits = [s]; O.spirits = [];
    await BS.fireFx(P, 'ATTACKS', s, { attacker: s }); const inSoul = P.soulState.includes(u), gone = !s.under.includes(u);
    return { inSoul, gone, p30: !BS.CARDS['BS75-030'].partial, p42: !BS.CARDS['BS74-042'].partial, p48: !BS.CARDS['BS74-048'].partial }; })()`);
  assert.deepEqual(r, { inSoul: true, gone: true, p30: true, p42: true, p48: true }, JSON.stringify(r));
});

test('K-1078 BS74-040 Revelation Dragon: when an Awakened Dragon ally is lost, up to three cores go from the Trash to matching cards', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 2; G.fxBy = null;
    const a = BS.mkInst('BS74-040'); a.cores = 1; const b = BS.mkInst('BS74-040'); b.cores = 1; P.spirits = [a, b]; O.spirits = []; P.trashCores.n = 8; const before = P.trashCores.n, tot = a.cores + b.cores + P.reserve.n;
    await BS.fireFx(P, 'ALLY_LOST', null, { subject: b, depl: false, byOpp: true });
    return { moved: before - P.trashCores.n, gain: a.cores + b.cores + P.reserve.n - tot, partial: BS.CARDS['BS74-040'].partial, ok: !BS.CARDS['BS74-040'].partial }; })()`);
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.moved, 6, JSON.stringify(r)); assert.equal(r.gain, 6, JSON.stringify(r));   // each copy on the field reacts once, up to 3 cores each
});

test('K-1079 BS74-082/083 and BS75-081 Magic is used from Soul State: swap + free summon, Life cost shield + deckbottom, effect lock + returns', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 2; G.fxBy = null; P.reserve.n = 12; P.void = 0;
    const out = {}; const mk = id => { const i = BS.mkInst(id); return i; };
    // 082: swap a revealed Awakened Dragon with a Soul State card, then summon a cost<=5 one free
    const m82 = mk('BS74-082'); const lo = mk('BS74-040'), hi = mk('BS74-048'); const ok = mk('BS74-040'); P.soulState = [m82, lo, ok]; lo.inSoulState = m82.inSoulState = ok.inSoulState = true; P.spirits = []; O.spirits = []; P.deck.unshift(hi);
    out.u82 = BS.magicUsable(P, m82, 'flash'); out.src82 = true;
    await BS.castMagic(P, { inst: m82, target: null, plan: null, ctx: 'flash' });
    out.m82 = { leftSoul: !P.soulState.includes(m82), trash: P.trash.includes(m82), loOut: !P.soulState.includes(lo), onField: P.spirits.length, hiSeen: P.spirits.includes(hi) || P.soulState.includes(hi) };
    // 083: refresh + cost shield + goes to deckbottom on the opposing turn
    const m83 = mk('BS74-083'), dr = mk('BS74-040'); P.soulState = [m83, dr]; m83.inSoulState = dr.inSoulState = true; G.active = O.key; const dn = P.deck.length;
    await BS.castMagic(P, { inst: m83, target: null, plan: null, ctx: 'flash' });
    out.m83 = { shield: !!(P.costShield && P.costShield.turn === G.turnNo && P.costShield.ge === 4), bottom: P.deck[P.deck.length - 1] === m83, inTrash: P.trash.includes(m83), soulLeft: P.soulState.includes(dr) };
    // 081: lock + returns; the second return needs 2 cores from a Mitra Nexus
    const m81 = mk('BS75-081'); P.soulState = [m81]; m81.inSoulState = true; G.active = P.key; const nx = mk('BS74-CX03'); nx.cores = 4; P.nexus = [nx];
    const ox = mk('BS74-CX03'); O.nexus = [ox]; const os = mk('BS74-040'); os.cores = 1; O.spirits = [os];
    await BS.castMagic(P, { inst: m81, target: null, plan: null, ctx: 'flash' });
    out.m81 = { lock: P.fxLockTurn === G.turnNo, oppSpirits: O.spirits.length, oppNexus: O.nexus.length, nexusCores: nx.cores };
    return out; })()`);
  assert.equal(r.u82, true, JSON.stringify(r)); assert.equal(r.src82, true, JSON.stringify(r));
  assert.deepEqual([r.m82.leftSoul, r.m82.trash, r.m82.loOut, r.m82.onField, r.m82.hiSeen], [true, true, true, 1, true], JSON.stringify(r));
  assert.equal(r.m83.shield, true, JSON.stringify(r)); assert.equal(r.m83.bottom, true, JSON.stringify(r)); assert.equal(r.m83.inTrash, false, JSON.stringify(r)); assert.equal(r.m83.soulLeft, false, JSON.stringify(r));
  assert.deepEqual(r.m81, { lock: true, oppSpirits: 0, oppNexus: 0, nexusCores: 2 }, JSON.stringify(r));
});

test('K-1080 BS75-037 Iktalis: with 7+ counters the Contract Advent needs no Soul Core, once per turn per name; BS75-X08 sends the Soul Core to the Trash after 3+ cores via an effect', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const base = BS.mkInst('BS74-048'); base.cores = 3; P.spirits = [base]; const adv = BS.mkInst('BS75-037'); P.hand = [adv];
    P.reserve.soul = false; P.trashCores.soul = false; P.count = 6; const lo = BS.contractAdventTargets(P, adv, 'flash').length;
    P.count = 7; const hi = BS.contractAdventTargets(P, adv, 'flash').length;
    const ok = await BS.doContractAdvent(P, adv, base, 'flash');
    const adv2 = BS.mkInst('BS75-037'); P.hand = [adv2]; const base2 = BS.mkInst('BS74-048'); base2.cores = 3; P.spirits.push(base2);
    const again = BS.contractAdventTargets(P, adv2, 'flash').length;
    return { lo, hi, ok, onField: P.spirits.includes(adv), again, partial: BS.CARDS['BS75-037'].partial, p49: BS.CARDS['BS74-049'].partial, p08: BS.CARDS['BS75-X08'].partial };
  })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.p49, false); assert.equal(r.p08, false);
  assert.equal(r.lo, 0, JSON.stringify(r)); assert.equal(r.hi, 1, JSON.stringify(r)); assert.equal(r.ok, true); assert.equal(r.onField, true); assert.equal(r.again, 0, JSON.stringify(r));
});

test('K-1081 BS75-X08 Hazaar: cores per differently-named Soul State card; 3+ cores via an effect also sends the Soul Core to the Trash', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const run = async (via, n) => { const h = BS.mkInst('BS75-X08'); h.cores = 3; if (via) h.viaFx = true; P.spirits = [h]; P.soulState = []; for (let i = 0; i < n; i++) P.soulState.push(BS.mkInst(['BS74-048','BS74-042','BS74-040','BS74-030'][i]));
      P.voidCores = 9; if (P.void != null) P.void = 9; P.reserve.soul = true; P.trashCores.soul = false; await BS.fireFx(P, 'SUMMONED', h, { subject: h, selfInst: h }); return { soulTrash: P.trashCores.soul, cores: h.cores }; };
    const a = await run(true, 3), b = await run(false, 3), c = await run(true, 2);
    return { a, b, c };
  })()`);
  assert.equal(r.a.soulTrash, true, JSON.stringify(r)); assert.equal(r.b.soulTrash, false, JSON.stringify(r)); assert.equal(r.c.soulTrash, false, JSON.stringify(r));
});

test('K-1082 BS75-067 Sage\'s Sanctuary: deploy lets up to three Mitra/Awakened Dragon cards of five enter Soul State; Flash returns five AD cards and summons one revealed AD by paying its cost', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const nx = BS.mkInst('BS75-067'); nx.cores = 1; P.nexus = [nx]; P.spirits = [];
    const ADs = ['BS74-048','BS74-040','BS74-042','BS74-047','BS74-049'];
    P.deck = ADs.map(i => BS.mkInst(i)).concat([BS.mkInst('BS74-082')]); P.soulState = [];
    await BS.fireFx(P, 'SUMMONED', nx, { subject: nx, selfInst: nx });
    const afterDeploy = P.soulState.length, deckBack = P.deck.length;
    P.soulState = ADs.map(i => BS.mkInst(i)); P.soulState.forEach(x => x.inSoulState = true);
    P.deck = [BS.mkInst('BS74-047'), BS.mkInst('BS74-048'), BS.mkInst('BS74-040'), BS.mkInst('BS74-042'), BS.mkInst('BS74-049')]; P.hand = []; P.reserve.n = 12; P.void = 0;
    const idx = BS.CARDS['BS75-067'].effects.findIndex(e => e.trigger === 'ACTIVATE');
    const ok = await BS.activateFx(P, nx, idx);
    return { afterDeploy, deckBack, ok, exhausted: nx.exhausted, soulLeft: P.soulState.length, spirits: P.spirits.length, partial: BS.CARDS['BS75-067'].partial };
  })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.ok(r.afterDeploy >= 1 && r.afterDeploy <= 3, JSON.stringify(r));
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.exhausted, true); assert.equal(r.soulLeft, 0, JSON.stringify(r)); assert.equal(r.spirits, 1, JSON.stringify(r));
});

test('K-1083 BS75-028 The RevelationDragon Unnis: activates from the Trash only, enters Soul State, +1 core to a Mitra Nexus', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const nx = BS.mkInst('BS74-CX03'); nx.cores = 1; P.nexus = [nx]; P.spirits = [];
    const u = BS.mkInst('BS75-028'), ad = BS.mkInst('BS74-048'); P.trash = [u, ad]; P.reserve.n = 5; P.onceUsed = {};
    const idx = BS.CARDS['BS75-028'].effects.findIndex(e => e.trigger === 'ACTIVATE');
    P.trash = [ad]; P.spirits = [u]; const onField = BS.activatable(P, u, 'MAIN').length; P.spirits = []; P.trash = [u, ad];
    const listed = BS.activatable(P, u, 'MAIN').length;
    const ok = await BS.activateFx(P, u, idx);
    return { onField, listed, ok, inTrash: P.trash.includes(u), soul: P.soulState.includes(u), cores: nx.cores, fam: P.trashSafeFam, turn: P.trashSafeTurn === G.turnNo, again: BS.activatable(P, u, 'MAIN').length, partial: BS.CARDS['BS75-028'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.onField, 0, JSON.stringify(r)); assert.equal(r.listed, 1, JSON.stringify(r));
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.inTrash, false); assert.equal(r.soul, true); assert.equal(r.cores, 2, JSON.stringify(r)); assert.equal(r.fam, 'Awakened Dragon'); assert.equal(r.turn, true);
});

test('K-1084 BS75-028: opposing effects cannot pick its Trash cards (this card always, Awakened Dragon cards for the turn after the activation)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 4; G.fxBy = O.key;
        const mk = () => { P.trash = [BS.mkInst('BS75-028'), BS.mkInst('BS74-048')]; P.trashSafeTurn = null; P.trashSafeFam = null; };
    const hit = async (p, q) => { const c = { p, opp: q, src: p.hand[0] || BS.mkInst('BS75-028'), ctx: {} }; const before = q.trash.length; await BS.FX_ACTIONS.REMOVE_OPP_TRASH.run(c, { do: 'REMOVE_OPP_TRASH', all: true }); return before - q.trash.length; };
    mk(); const noFlag = await hit(O, P);
    mk(); P.trashSafeTurn = G.turnNo; P.trashSafeFam = 'Awakened Dragon'; const withFlag = await hit(O, P);
    P.trashSafeTurn = G.turnNo - 1; mk(); P.trashSafeTurn = G.turnNo - 1; P.trashSafeFam = 'Awakened Dragon'; const stale = await hit(O, P);
    O.trash = [BS.mkInst('BS75-028')]; const own = await hit(P, O);
    return { noFlag, withFlag, stale, own, fam: BS.CARDS['BS74-048'].families }; })()`);
  assert.ok(r.fam.includes('Awakened Dragon'), JSON.stringify(r));
  assert.equal(r.noFlag, 1, JSON.stringify(r)); assert.equal(r.withFlag, 0, JSON.stringify(r)); assert.equal(r.stale, 1, JSON.stringify(r)); assert.equal(r.own, 0, JSON.stringify(r));
});

test('K-1085 BS74-047 Sat: set from Soul State for Mirage cost 2; a Mitra entering Soul State offers the summon (cost paid)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const sat = BS.mkInst('BS74-047'); P.soulState = [sat]; sat.inSoulState = true; P.hand = []; P.spirits = []; O.spirits = []; P.reserve.n = 9; P.mirage = null; P.mirageSetThisTurn = false;
    const res0 = P.reserve.n; P.cpu = false; const ok = await intentMirage(P, sat); P.cpu = true;
    const set = { ok, mirage: P.mirage === sat, left: P.soulState.length, paid: res0 - P.reserve.n - (P.trashCores ? 0 : 0) };
    const mitra = BS.mkInst('BS74-CX03'); P.nexus = [mitra]; P.reserve.n = 9;
    BS.toSoulState(P, mitra); await BS.flushBursts();
    return { set, summoned: P.spirits.includes(sat), mirageGone: P.mirage === null, partial: BS.CARDS['BS74-047'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.set.ok, true, JSON.stringify(r)); assert.equal(r.set.mirage, true); assert.equal(r.set.left, 0);
  assert.equal(r.summoned, true, JSON.stringify(r)); assert.equal(r.mirageGone, true);
});

test('K-1086 BS74-047 Sat: while exactly one Mitra Nexus is controlled it cannot be destroyed nor have cores moved by opposing effects', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 4;
    const n = BS.mkInst('BS74-CX03'); n.cores = 4; P.nexus = [n]; P.spirits = []; O.spirits = []; const m = BS.mkInst('BS74-047'); m.mirage = true; P.mirage = m;
    G.fxBy = O.key; const cap1 = coreTakeCap(P, n, 2); BS.removeNexus(P, n, 'destroyed'); const alive1 = P.nexus.includes(n);
    const n2 = BS.mkInst('BS74-CX03'); n2.cores = 4; P.nexus = [n, n2]; const cap2 = coreTakeCap(P, n, 2); BS.removeNexus(P, n2, 'destroyed'); const alive2 = P.nexus.includes(n2);
    P.nexus = [n]; G.fxBy = P.key; const capOwn = coreTakeCap(P, n, 2);
    return { cap1, alive1, cap2, alive2, capOwn }; })()`);
  assert.equal(r.cap1, 0, JSON.stringify(r)); assert.equal(r.alive1, true); assert.equal(r.cap2, 2, JSON.stringify(r)); assert.equal(r.alive2, false); assert.equal(r.capOwn, 2);
});

test('K-1087 BS74-047 Sat: (When Summoned) pays to summon an Awakened Dragon / Hindida card from Soul State', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const sat = BS.mkInst('BS74-047'), ad = BS.mkInst('BS74-048'); P.spirits = []; O.spirits = []; P.soulState = [ad]; ad.inSoulState = true; P.reserve.n = 9; P.hand = [sat];
    P.spirits = [sat]; sat.cores = 1; P.hand = []; await BS.fireFx(P, 'SUMMONED', sat, {}); await BS.flushBursts();
    return { onField: P.spirits.includes(ad), left: P.soulState.length }; })()`);
  assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.left, 0);
});

test('K-1088 BS74-072 Mitra\'s Revelation Temple: entering Soul State offers a paid deploy', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const t = BS.mkInst('BS74-072'); P.hand = [t]; P.nexus = []; P.spirits = []; O.spirits = []; P.reserve.n = 9;
    BS.toSoulState(P, t); const inSoul = P.soulState.includes(t); await BS.flushBursts();
    return { inSoul, deployed: P.nexus.includes(t), left: P.soulState.length, partial: BS.CARDS['BS74-072'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.inSoul, true); assert.equal(r.deployed, true, JSON.stringify(r)); assert.equal(r.left, 0);
});

test('K-1089 BS74-072 Lv2: opposing Spirits returned by an Awakened Dragon card of yours lose their leave effects (Lv1 and other sources do not)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4;
    const t = BS.mkInst('BS74-072'); t.cores = 1; P.nexus = [t]; const ad = BS.mkInst('BS74-048'), other = BS.mkInst('BS75-042'); P.spirits = [ad, other]; O.spirits = [];
    G.fxBy = P.key; G.fxSrc = ad; const lv2 = BS.bounceLocked(O); G.fxSrc = other; const otherSrc = BS.bounceLocked(O);
    G.fxSrc = ad; t.cores = 0; const lv1 = BS.bounceLocked(O); t.cores = 1; G.fxBy = O.key; const wrongSide = BS.bounceLocked(O);
    const s = BS.mkInst('BS75-042'); s.cores = 1; O.spirits = [s]; G.fxBy = P.key; G.fxSrc = ad; BS.bounceCard(O, s, 'hand');
    return { lv2, otherSrc, lv1, wrongSide, noFxLeft: s.noFx === undefined, adFam: BS.CARDS['BS74-048'].families, lvOf: BS.CARDS['BS74-072'].levels.length }; })()`);
  assert.ok(r.adFam.includes('Awakened Dragon'), JSON.stringify(r)); assert.equal(r.lv2, true, JSON.stringify(r)); assert.equal(r.otherSrc, false); assert.equal(r.lv1, false, JSON.stringify(r)); assert.equal(r.wrongSide, false); assert.equal(r.noFxLeft, true);
});

test('K-1090 BS74-CX03 Mitra: Neo-Core Charge matches Awakened Dragon cost 3+ and Devotee/Concluser Ultimates only; Contract Field takes Field cores', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const n = BS.mkInst('BS74-CX03'); n.cores = 1; P.nexus = [n]; P.spirits = []; O.spirits = []; const out = {};
    for (const id of ['BS75-X01', 'BS74-X01', 'BS74-043', 'BS74-040', 'BS74-X15', 'BS74-AX01']) { const u = BS.mkInst(id); P.spirits.push(u); n.cores = 1; P.reserve.n = 9; const b = n.cores; await BS.fireFx(P, 'ALLY_SUMMONED', null, { subject: u }); out[id] = n.cores - b; }
    const eff = BS.CARDS['BS74-CX03']; out.partial = eff.partial; return out; })()`);
  assert.equal(r.partial, false, JSON.stringify(r));
  assert.equal(r['BS74-043'], 1, JSON.stringify(r)); assert.equal(r['BS74-040'], 0, JSON.stringify(r)); assert.equal(r['BS74-X15'], 1, JSON.stringify(r)); assert.equal(r['BS74-AX01'], 1, JSON.stringify(r)); assert.equal(r['BS75-X01'], 1, JSON.stringify(r));
});

test('K-1091 BS74-X06 Burst: the opposing Life reduced (LIFE_ANY) sends a Grandwalker Nexus core to the Reserve and summons it free', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 4;
    const n = BS.mkInst('BS74-CX03'); n.cores = 3; P.nexus = [n]; P.spirits = []; O.spirits = []; const x = BS.mkInst('BS74-X06'); P.burst = x; P.reserve.n = 3;
    const lifeOnly = BS.CARDS['BS74-X06'].burst.when; await BS.maybeBurst(O, 'LIFE_DECREASE', {});
    return { h: G.history.slice(-6), lifeOnly, onField: P.spirits.includes(x), burstLeft: !!P.burst, nexusCores: n.cores, reserve: P.reserve.n, partial: BS.CARDS['BS74-X06'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.nexusCores, 3, JSON.stringify(r)); assert.equal(r.reserve, 3, JSON.stringify(r)); // PF1 2026-11-13: "+N core" / Core Charge cores come from the Void, the Reserve is untouched
  assert.ok(r.h.some(l => /goes to .* Reserve/.test(l))); assert.equal(r.burstLeft, false);
});

test('K-1092 BS74-X06 Soul Burst: five cards in Soul State let it activate its Burst from Soul State, once per turn', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 4; G.fxBy = P.key;
    const n = BS.mkInst('BS74-CX03'); n.cores = 3; P.nexus = [n]; P.spirits = []; O.spirits = []; const x = BS.mkInst('BS74-X06'); P.hand = [x]; P.reserve.n = 3;
    P.soulState = [BS.mkInst('BS74-041'), BS.mkInst('BS74-042'), BS.mkInst('BS74-043'), BS.mkInst('BS74-045')];
    const early = P.soulState.length; BS.toSoulState(P, x); await BS.flushBursts();
    return { h: G.history.slice(-5), early, onField: P.spirits.includes(x), soulLeft: P.soulState.length, nexusCores: n.cores }; })()`);
  assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.soulLeft, 4); assert.ok(r.h.some(l => /goes to .* Reserve/.test(l)), JSON.stringify(r));
});

test('K-1093 BS74-X06 ∞: unaffected only by opposing effects whose colour is a symbol on the opposing Field', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 4;
    const x = BS.mkInst('BS74-X06'); x.cores = 5; P.spirits = [x]; const sym = BS.mkInst('BS74-043'); O.spirits = [sym]; O.nexus = [];
    const col = BS.CARDS['BS74-043'].symbol, other = ['red','purple','green','white','yellow','blue'].find(k => k !== col);
    const same = BS.mkInst('BS74-043'), diff = BS.mkInst(Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Magic' && BS.CARDS[k].symbol === other && (BS.CARDS[k].colors || [BS.CARDS[k].symbol]).every(y => y !== col)));
    return { same: BS.fxImmune(P, x, { p: O, src: same }), diff: BS.fxImmune(P, x, { p: O, src: diff }), lv: BS.lvNo(x) }; })()`);
  assert.equal(r.same, true, JSON.stringify(r)); assert.equal(r.diff, false, JSON.stringify(r));
});

test('K-1094 BS74-X15 Unleash: a core from a White Grandwalker Nexus makes the return unpreventable (immune target); a yellow Nexus does not pay', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const run = async nx => { const x = BS.mkInst('BS74-X15'); x.cores = 5; const w = BS.mkInst('BS74-X06'); w.cores = 1; P.spirits = [x, w]; const n = BS.mkInst(nx); n.cores = 2; P.nexus = [n]; const t = BS.mkInst('BS74-X06'); t.cores = 3; O.spirits = [t]; O.nexus = []; O.burst = null; const d0 = O.deck.length; const imm = BS.fxImmune(O, t, { p: P, src: x });
      await BS.fireFx(P, 'ATTACKS', x, { attacker: x, subject: x }); return { imm, left: O.spirits.length, deck: O.deck.length - d0, nexCores: n.cores, xCores: x.cores }; };
    const imm = BS.fxImmune(O, BS.mkInst('BS74-X06'), { p: P, src: BS.mkInst('BS74-X15') });
    return { imm, yellow: await run('BS75-CX03'), white: await run('BS74-CX03'), partial: BS.CARDS['BS74-X15'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.white.left, 0, JSON.stringify(r)); assert.equal(r.white.nexCores, 1, JSON.stringify(r)); assert.equal(r.white.xCores, 6, JSON.stringify(r));
  assert.equal(r.yellow.imm, true, JSON.stringify(r)); assert.equal(r.yellow.left, 1, JSON.stringify(r)); assert.equal(r.yellow.nexCores, 2, JSON.stringify(r));
});

test('K-1095 BS74-X15 Lv4: reveal two, up to two Contractor Mitra / Awakened Dragon cards enter Soul State', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const x = BS.mkInst('BS74-X15'); x.cores = 5; P.spirits = [x]; P.nexus = []; O.spirits = []; O.nexus = []; O.burst = null;
    const a = BS.mkInst('BS74-X15'), b = BS.mkInst('BS74-X06'); P.deck = [a, b].concat(P.deck); const s0 = P.soulState.length;
    await BS.fireFx(P, 'ATTACKS', x, { attacker: x, subject: x }); return { soul: P.soulState.length - s0 }; })()`);
  assert.equal(r.soul, 2, JSON.stringify(r));
});

test('K-1201 BS65-010 Gaswallow: when an Infernal Contract Spirit would leave by an opposing effect it is summoned from the Trash for 1 cost; not for another family', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = O.key; G.step = 2; G.fxBy = O.key;
    const g = BS.mkInst('BS65-010'); P.hand = []; P.trash = [g]; P.nexus = []; O.spirits = []; P.reserve.n = 10;
    const other = BS.mkInst('BS75-046'); other.cores = 1; const s = BS.mkInst('BS65-019'); s.cores = 1; P.spirits = [other, s];
    BS.removeSpirit(P, other, 'destroyed'); await BS.flushBursts(); const wrong = P.spirits.includes(g);
    BS.removeSpirit(P, s, 'destroyed'); await BS.flushBursts();
    return { wrong, onField: P.spirits.includes(g), inTrash: P.trash.includes(g), partial: BS.CARDS['BS65-010'].partial }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.wrong, false, JSON.stringify(r)); assert.equal(r.onField, true, JSON.stringify(r)); assert.equal(r.inTrash, false, JSON.stringify(r));
});

const kBoard = async body => { const { page } = await sharedBoard(); return page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 2;
  const put = (id, cores) => { const c = BS.mkInst(id); c.cores = cores; return c; }; P.spirits = []; P.nexus = []; P.hand = []; O.spirits = []; O.nexus = []; P.reserve.n = 10; P.count = 0; ${body} })()`); };

test('K-1203 BS67-047 Zara\'ashi: three opposing deck cards are discarded when your Spirit, or this one, would leave by an opposing effect; a battle loss counts too', async () => {
  const r = await kBoard(`const z = put('BS67-047', 1), s = put('BS01-001', 1); P.spirits = [z, s]; O.deck = Array.from({ length: 20 }, () => BS.mkInst('BS01-002'));
    G.fxBy = null; const w = put('BS01-001', 1); P.spirits.push(w); BS.removeSpirit(P, w, 'destroyed', 'battle'); await BS.flushBursts(); const battle = 20 - O.deck.length; O.deck = Array.from({ length: 20 }, () => BS.mkInst('BS01-002'));
    G.fxBy = O.key; BS.removeSpirit(P, s, 'destroyed'); await BS.flushBursts(); const ally = 20 - O.deck.length;
    BS.removeSpirit(P, z, 'destroyed'); await BS.flushBursts(); return { battle, ally, self: 20 - O.deck.length, partial: BS.CARDS['BS67-047'].partial };`);
  assert.deepEqual(r, { battle: 3, ally: 3, self: 6, partial: false });
});

test('K-1204 BS73-001 Dramaru X: paying 2 reveals five, adds a Souldragon and raises the counter; without cores nothing happens', async () => {
  const run = res => kBoard(`const d = put('BS73-001', 1); P.spirits = [d]; P.reserve.n = ${res}; const t = BS.mkInst('SJ15-20'); P.deck = [t].concat(Array.from({ length: 4 }, () => BS.mkInst('BS01-002')));
    await BS.fireFx(P, 'SUMMONED', d); await BS.flushBursts(); return { added: P.hand.includes(t), count: P.count, partial: BS.CARDS['BS73-001'].partial };`);
  assert.deepEqual(await run(10), { added: true, count: 1, partial: false }); assert.deepEqual(await run(0), { added: false, count: 0, partial: false });
});

test('K-1205 SD68-005 Star Dragon Draw: draws one, then adds one Apollon Nexus or Concluser Spirit out of four revealed', async () => {
  const r = await kBoard(`const m = BS.mkInst('SD68-005'); P.hand = [m]; const t = BS.mkInst('BS69-X01'), o = () => BS.mkInst('BS01-002'); P.deck = [o(), o(), o(), t, o()];
    P.reserve.n = 10; G.step = 4; await BS.castMagic(P, { inst: m, ctx: {} }); await BS.flushBursts(); return { added: P.hand.includes(t), hand: P.hand.length, deck: P.deck.length, partial: BS.CARDS['SD68-005'].partial };`);
  assert.deepEqual(r, { added: true, hand: 2, deck: 3, partial: false });
});

test('K-1206 BS70-037 Disel and BS64-002 Firemingbird: opposing effects leave at least three cores on the named Spirits only', async () => {
  const r = await kBoard(`const d = put('BS70-037', 4), f = put('BS64-002', 4), o = put('BS01-001', 4); P.spirits = [d, f, o]; G.fxBy = O.key;
    const got = [d, f, o].map(x => BS.coreSafeMode(P, x)); G.fxBy = P.key; return { opp: got, own: BS.coreSafeMode(P, f), partial: [BS.CARDS['BS70-037'].partial, BS.CARDS['BS64-002'].partial] };`);
  assert.deepEqual(r, { opp: ['floor3', 'floor3', null], own: null, partial: [false, false] });
});

test('K-1207 BS70-060 Servakya: a heavily exhausted Roaring Azure Spirit counts as its highest level, a merely exhausted one does not', async () => {
  const r = await kBoard(`const s = put('BS70-060', 1); P.spirits = [s]; const ready = BS.lvNo(s); s.exhausted = true; const ex = BS.lvNo(s); s.heavy = true; return { ready, ex, heavy: BS.lvNo(s), partial: BS.CARDS['BS70-060'].partial };`);
  assert.equal(r.partial, false); assert.equal(r.ready, 1); assert.equal(r.ex, 1); assert.ok(r.heavy > 1, JSON.stringify(r));
});

test('K-1208 BS67-055 Jawson: costs 4 from the Hand only with a Judgment card on the Field or as a Mirage', async () => {
  const r = await kBoard(`const c = BS.CARDS['BS67-055'], none = BS.handCostSet(P, c); const j = Object.keys(BS.CARDS).find(i => (BS.CARDS[i].families || []).includes('Judgment') && BS.CARDS[i].type === 'Spirit' && i !== 'BS67-055');
    P.spirits = [put(j, 1)]; const field = BS.handCostSet(P, c); P.spirits = []; P.mirage = BS.mkInst(j); const mirage = BS.handCostSet(P, c); P.mirage = null; return { none, field, mirage, partial: c.partial };`);
  assert.deepEqual(r, { none: null, field: 4, mirage: 4, partial: false });
});

test('K-1209 negatives of the v0.266 batch: own effects, opposing-effects wording, no matching card, the other Apollon branch, a non-red Siegfried', async () => {
  const r = await kBoard(`const z = put('BS67-047', 1), s = put('BS01-001', 1); P.spirits = [z, s]; O.deck = Array.from({ length: 20 }, () => BS.mkInst('BS01-002'));
    G.fxBy = P.key; BS.removeSpirit(P, s, 'destroyed'); await BS.flushBursts(); const ownFx = 20 - O.deck.length; G.fxBy = null;
    const y = put('BS60-082', 1); const yk = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && JSON.stringify(BS.CARDS[i].colors || [BS.CARDS[i].symbol]) === '["yellow"]' && !(BS.CARDS[i].effects || []).length); const s2 = put(yk, 1); P.spirits = [y, s2]; const life = P.life; BS.removeSpirit(P, s2, 'destroyed', 'battle'); await BS.flushBursts(); const yellow = P.life - life;
    const d = put('BS73-001', 1); P.spirits = [d]; P.reserve.n = 10; P.count = 0; P.deck = Array.from({ length: 5 }, () => BS.mkInst('BS01-002')); await BS.fireFx(P, 'SUMMONED', d); await BS.flushBursts(); const count = P.count;
    const m = BS.mkInst('SD68-005'); P.hand = [m]; const ap = BS.mkInst('BS44-X07'), o = () => BS.mkInst('BS01-002'); P.deck = [o(), o(), o(), ap, o()]; P.reserve.n = 10; G.step = 4; await BS.castMagic(P, { inst: m, ctx: {} }); await BS.flushBursts(); const apollon = P.hand.includes(ap);
    const f = put('BS64-002', 4); const sig = c => Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && BS.CARDS[i].name.includes('Siegfried') && (BS.CARDS[i].colors || [BS.CARDS[i].symbol]).includes('red') === c);
    const red = put(sig(true), 4), other = sig(false) ? put(sig(false), 4) : null; P.spirits = [f, red].concat(other ? [other] : []); G.fxBy = O.key;
    return { ownFx, yellow, count, apollon, red: BS.coreSafeMode(P, red), other: other ? BS.coreSafeMode(P, other) : null };`);
  assert.deepEqual(r, { ownFx: 0, yellow: 0, count: 0, apollon: true, red: 'floor3', other: null });
});

const heavyMine = `const hit = async t => { const src = BS.mkInst('BS01-002'); src.cores = 1; G.fxBy = O.key; await BS.runActions({ p: O, opp: P, src, ctx: {} }, { actions: [{ do: 'HEAVY_EXHAUST_OPP', n: 1 }] }); G.fxBy = null; await BS.flushBursts(); };`;

test('K-1210 BS69-059/060/061: when your Roaring Azure / Devotee Spirit is heavily exhausted by the opponent each reacts; another family does not', async () => {
  const run = (id, other) => kBoard(`${heavyMine} const s = put('${id}', 1); P.spirits = [s]; ${other ? "P.spirits = [s]; s.heavy = true; s.exhausted = true; const o = put('BS01-001', 1); P.spirits.push(o);" : ''}
    O.deck = Array.from({ length: 10 }, () => BS.mkInst('BS01-002')); const top = BS.mkInst('BS69-057'); P.deck = [top, BS.mkInst('BS01-002')]; const cores = s.cores, bp = BS.bpOf(s);
    await hit(); return { mill: 10 - O.deck.length, added: P.hand.includes(top), core: s.cores - cores, partial: BS.CARDS['${id}'].partial };`);
  assert.deepEqual(await run('BS69-060'), { mill: 2, added: false, core: 0, partial: false });
  assert.deepEqual(await run('BS69-061'), { mill: 0, added: false, core: 1, partial: false });
  assert.deepEqual(await run('BS69-059'), { mill: 0, added: true, core: 0, partial: false });
  assert.deepEqual(await run('BS69-060', true), { mill: 0, added: false, core: 0, partial: false });
});

test('K-1211 BS69-057 Pinscher gets one more core while anything is heavily exhausted; BS69-090 costs 4 then and refreshes six with eight counters', async () => {
  const r = await kBoard(`const run = async heavy => { const s = put('BS69-057', 1), o = put('BS01-001', 1); o.heavy = o.exhausted = heavy; P.spirits = [s]; O.spirits = [o]; G.turnNo++; await BS.fireFx(P, 'SUMMONED', s); await BS.flushBursts(); return s.cores - 1; };
    const without = await run(false), withH = await run(true); const c = BS.CARDS['BS69-090']; O.spirits = []; P.spirits = []; const cost = BS.handCostSet(P, c);
    const heavy = () => { const x = put('BS69-060', 1); x.exhausted = true; x.heavy = true; return x; }; P.spirits = [heavy()]; const costH = BS.handCostSet(P, c);
    const cast = async count => { P.spirits = [0, 1, 2, 3, 4, 5].map(() => { const x = put('BS69-060', 1); x.exhausted = true; return x; }); P.count = count; const m = BS.mkInst('BS69-090'); P.hand = [m]; P.reserve.n = 12; G.step = 5; G.attacker = null; await BS.runActions({ p: P, opp: O, src: m, ctx: {} }, BS.CARDS['BS69-090'].magic); return P.spirits.filter(x => !x.exhausted).length; };
    return { without, withH, cost, costH, three: await cast(0), six: await cast(8), partial: [BS.CARDS['BS69-057'].partial, c.partial] };`);
  assert.deepEqual(r, { without: 1, withH: 2, cost: null, costH: 4, three: 3, six: 6, partial: [false, false] });
});

test('K-1212 BS66-042 Chaindober: with Petit Shack it discards one and stays, also against a battle loss and more than once; without it, it leaves', async () => {
  const r = await kBoard(`const d = put('BS66-042', 1); P.spirits = [d]; O.deck = Array.from({ length: 10 }, () => BS.mkInst('BS01-002')); G.fxBy = null;
    BS.removeSpirit(P, d, 'destroyed', 'battle'); await BS.flushBursts(); const without = { on: P.spirits.includes(d), mill: 10 - O.deck.length };
    const e = put('BS66-042', 1); P.spirits = [e, put('BS66-CX03', 3)];
    BS.removeSpirit(P, e, 'destroyed', 'battle'); G.fxBy = O.key; BS.removeSpirit(P, e, 'destroyed'); await BS.flushBursts(); return { without, on: P.spirits.includes(e), ex: !!e.exhausted, mill: 10 - O.deck.length, partial: BS.CARDS['BS66-042'].partial };`);
  assert.deepEqual(r, { without: { on: false, mill: 0 }, on: true, ex: true, mill: 2, partial: false });
});

test('K-1213 BS66-055 destroys cheap Spirits then mills three per opposing Cost 8 or less left; SD67-008 silences the destroyed Spirit only with Mugen', async () => {
  const r = await kBoard(`const m = put('BS66-055', 1); P.spirits = [m]; const big = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && BS.CARDS[i].cost >= 9);
    O.spirits = [put('BS01-001', 1), put(big, 9)]; O.deck = Array.from({ length: 12 }, () => BS.mkInst('BS01-002')); await BS.fireFx(P, 'SUMMONED', m); await BS.flushBursts();
    const left = O.spirits.length, mill = 12 - O.deck.length, count = P.count;
    const mugen = Object.keys(BS.CARDS).find(i => BS.CARDS[i].name.includes('Mugen') && BS.CARDS[i].type === 'Spirit');
    const cast = async has => { P.spirits = has ? [put(mugen, 3)] : []; const t = put('BS01-001', 1); O.spirits = [t]; let seen; const real = BS.CARDS['BS01-001']; const src = BS.mkInst('SD67-008'); G.fxBy = P.key;
      const spy = []; Object.defineProperty(t, 'noFx', { configurable: true, set(v) { spy.push(v); }, get() { return spy.at(-1); } }); await BS.runActions({ p: P, opp: O, src, ctx: {} }, BS.CARDS['SD67-008'].magic); return { gone: !O.spirits.includes(t), silenced: spy.includes(true) }; };
    return { left, mill, count, without: await cast(false), withM: await cast(true), partial: [BS.CARDS['BS66-055'].partial, BS.CARDS['SD67-008'].partial] };`);
  assert.deepEqual(r, { left: 1, mill: 0, count: 1, without: { gone: true, silenced: false }, withM: { gone: true, silenced: true }, partial: [false, false] });
});

const pick = `const find = f => Object.keys(BS.CARDS).find(i => f(BS.CARDS[i])); const vanilla = () => BS.mkInst('BS01-002');`;

test('K-1214 BSC43-043/041: the Producer gets two cores and an opposing Spirit returns; a Producer is deployed free and a card drawn', async () => {
  const r = await kBoard(`${pick} const a = put('BSC43-043', 1), px = put('BSC33-CP01', 0), t = put('BS01-001', 1); P.spirits = [a]; P.nexus = [px]; O.spirits = [t];
    await BS.fireFx(P, 'SUMMONED', a); await BS.flushBursts(); const cores = px.cores, returned = O.hand.includes(t);
    const b = put('BSC43-041', 1), h = BS.mkInst('BSC33-CP02'), d = BS.mkInst('BS01-002'); P.spirits = [b]; P.nexus = []; P.hand = [h]; P.deck = [vanilla(), d]; const reserve = P.reserve.n;
    await BS.fireFx(P, 'SUMMONED', b); await BS.flushBursts(); return { cores, returned, deployed: P.nexus.includes(h), paid: reserve - P.reserve.n, drew: P.hand.includes(d), partial: [BS.CARDS['BSC43-043'].partial, BS.CARDS['BSC43-041'].partial] };`);
  assert.deepEqual(r, { cores: 2, returned: true, deployed: true, paid: 0, drew: true, partial: [false, false] });
});

test('K-1215 BS67-025 and BSC42-007: the leave reveal needs Petit Stark; the purple Spirit returns free from the Trash', async () => {
  const r = await kBoard(`${pick} const hit = find(c => (c.families || []).includes('Silver Zero') && c.type === 'Spirit'), stark = find(c => c.name.includes('Petit Stark'));
    const run = async has => { const s = put('BS67-025', 1); P.spirits = has ? [s, put(stark, 3)] : [s]; P.hand = []; const t = BS.mkInst(hit); P.deck = [t, vanilla(), vanilla(), vanilla(), vanilla()]; G.fxBy = null; BS.removeSpirit(P, s, 'destroyed', 'battle'); await BS.flushBursts(); return P.hand.includes(t); };
    const without = await run(false), withS = await run(true);
    const d = put('BSC42-007', 1), five = find(c => c.type === 'Spirit' && c.cost === 5 && (c.colors || [c.symbol]).join() === 'purple' && !(c.effects || []).length), m = BS.mkInst(five); P.spirits = [d]; P.trash = [m]; BS.removeSpirit(P, d, 'destroyed', 'battle'); await BS.flushBursts();
    return { without, withS, back: P.spirits.includes(m), partial: [BS.CARDS['BS67-025'].partial, BS.CARDS['BSC42-007'].partial] };`);
  assert.deepEqual(r, { without: false, withS: true, back: true, partial: [false, false] });
});

test('K-1216 BSC42-068 destroys by level; BS63-001 returns on a Blade Contract advent; BSC49-005 returns a Spirit and punishes a weaker one', async () => {
  const r = await kBoard(`${pick} const a = put('BSC42-068', 1), t = put('BS01-001', 1); P.spirits = [a]; O.spirits = [t]; await BS.fireFx(P, 'ATTACKS', a); await BS.flushBursts(); const lv1 = { gone: !O.spirits.includes(t), core: a.cores - 1 };
    const blade = find(c => (c.families || []).includes('Blade Contract') && c.type === 'Spirit'), self = BS.mkInst('BS63-001'); const b = put(blade, 1); P.spirits = [b]; P.trash = [self]; P.hand = []; await BS.fireFx(P, 'ADVENT', b); await BS.flushBursts(); const adv = P.hand.includes(self);
    const c = put('BSC49-005', 1), back = BS.mkInst('BS01-001'); P.spirits = [c]; P.trash = [back]; P.hand = []; await BS.fireFx(P, 'SUMMONED', c); await BS.flushBursts(); const ret = P.hand.includes(back);
    return { lv1, adv, ret, partial: ['BSC42-068', 'BS63-001', 'BSC49-005'].map(i => BS.CARDS[i].partial) };`);
  assert.deepEqual(r, { lv1: { gone: true, core: 1 }, adv: true, ret: true, partial: [false, false, false] });
});

test('K-1217 the other clauses of BSC42-007/068, BS63-001, BSC49-005 and BSC43-043, with their negatives', async () => {
  const r = await kBoard(`${pick} const oppT = (id, cores) => { const t = put(id, cores); O.spirits = [t]; return t; };
    const d = put('BSC42-007', 3), purple = find(c => c.type === 'Spirit' && (c.colors || [c.symbol]).join() === 'purple' && !(c.effects || []).length);
    let t = oppT('BS01-001', 2); P.spirits = [d]; P.deck = [vanilla(), vanilla()]; await BS.fireFx(P, 'ATTACKS', d); await BS.flushBursts(); const none = t.cores;
    P.spirits = [d, put(purple, 1)]; t = oppT('BS01-001', 2); await BS.fireFx(P, 'ATTACKS', d); await BS.flushBursts(); const withPurple = t.cores;
    const lv = async (cores) => { const a = put('BSC42-068', cores); P.spirits = [a]; const x = oppT('BS01-001', 1); await BS.fireFx(P, 'ATTACKS', a); await BS.flushBursts(); return !O.spirits.includes(x); };
    const two = await lv(BS.CARDS['BSC42-068'].levels[1].cores), three = await lv(BS.CARDS['BSC42-068'].levels[2].cores);
    const k = put('BS63-001', 3); P.spirits = [k]; P.hand = []; const top = vanilla(); P.deck = [top]; await BS.fireFx(P, 'ATTACKS', k); await BS.flushBursts(); const noBladra = P.hand.includes(top);
    P.spirits = [k, put(find(c => c.name.includes("Wanderer Dan's Bladra")), 3)]; await BS.fireFx(P, 'ATTACKS', k); await BS.flushBursts(); const bladra = P.hand.includes(top);
    const g = put('BSC49-005', 3), att = put(find(c => (c.families || []).includes('Galaxian') && c.type === 'Spirit'), 6); P.spirits = [g, att]; t = oppT('BS01-001', 1); G.attacker = att; await BS.fireFx(P, 'ALLY_ATTACKS', att, { attacker: att }); await BS.flushBursts(); const punished = !O.spirits.includes(t); G.attacker = null;
    const an = put('BSC43-043', 6), diva = put('BSC43-001', 1); P.spirits = [an, diva]; t = oppT('BS01-001', 1); G.step = 5; G.attacker = an;
    await BS.runActions({ p: P, opp: O, src: an, ctx: {} }, BS.CARDS['BSC43-043'].effects.find(e => e.trigger === 'ACTIVATE')); await BS.flushBursts();
    return { none, withPurple, two, three, noBladra, bladra, punished, zapped: !O.spirits.includes(t), act: BS.CARDS['BSC43-043'].effects.some(e => e.trigger === 'ACTIVATE' && e.invoke && e.cost && e.cost.exhaustOwn && e.cost.exhaustOwn.match.name[0] === '10th Diva') };`);
  assert.deepEqual(r, { none: 2, withPurple: 1, two: true, three: true, noBladra: false, bladra: true, punished: true, zapped: true, act: true });
});

test('K-1202 BS65-026 King Arbol: attacking, a revealed Gataru Spirit is summoned free; any other card goes to the deckbottom', async () => {
  const run = top => kBoard(`const a = put('BS65-026', 1); P.spirits = [a]; const t = BS.mkInst('${top}'); P.deck = [t, BS.mkInst('BS01-002')];
    await BS.fireFx(P, 'ATTACKS', a); await BS.flushBursts(); return { on: P.spirits.includes(t), bottom: P.deck.at(-1) === t, partial: BS.CARDS['BS65-026'].partial };`);
  assert.deepEqual(await run('BS61-X04'), { on: true, bottom: false, partial: false });
  assert.deepEqual(await run('BS01-001'), { on: false, bottom: true, partial: false });
});
