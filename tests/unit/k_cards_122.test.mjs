import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

// Lane K S-0528, BS60 wave (2026-11-12).
const setup = `BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.turnNo = 3; G.step = 5;`;

test('K-1780 BS60-033 Longhorn Falcon: Flash summon by sending two cores from Rin Jivre to the Void (not with one core, not once per turn); attacking Winged/Hunter Beast locks opposing Bursts', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const rin = BS.mkInst('BS59-CP08'); rin.cores = 1; P.nexus = [rin]; P.reserve.n = 2; P.reserve.soul = false;
    const a = BS.mkInst('BS60-033'), b = BS.mkInst('BS60-033'); P.hand = [a, b];
    const one = highSpeedOK(P, a); rin.cores = 5;
    await highSpeedSummon(P, a); const v1 = rin.cores, on = P.spirits.includes(a), res = P.reserve.n;
    const again = highSpeedOK(P, b);
    G.attacker = a; const lock = [burstLocked(O), burstLocked(P)]; G.attacker = null;
    return { one, v1, on, res, again, lock, partial: BS.CARDS['BS60-033'].partial }; })()`);
  assert.deepEqual(r, { one: false, v1: 3, on: true, res: 1, again: true, lock: [true, false], partial: false }, JSON.stringify(r));
});

test('K-1781 BS60-CX03 The PartnerWolf Lampo: Contract card; its Contract Pre-Advent effects work on the Contract Advented Spirit (counter +2, a Void core, Burst lock); a non-Jade Thunder attacker does not lock', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const cx = BS.mkInst('BS60-CX03'); cx.cores = 1; P.spirits = [cx]; P.count = 1; P.reserve.n = 0; P.reserve.soul = true;
    const adv = BS.mkInst('BS60-029'); P.hand = [adv];
    const ok = await doContractAdvent(P, adv, cx, 'fx');
    const c0 = P.count, k0 = adv.cores; await BS.fireFx(P, 'ATTACKS', adv, {});
    G.attacker = adv; const lock = burstLocked(O);
    const plain = BS.mkInst(Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && !(BS.CARDS[i].families || []).includes('Jade Thunder') && (BS.CARDS[i].levels || []).length)); plain.cores = 1; P.spirits.push(plain);
    G.attacker = plain; const lockPlain = burstLocked(O); G.attacker = null;
    return { contract: BS.CARDS['BS60-CX03'].contract, ok, count: P.count - c0, core: adv.cores - k0, lock, lockPlain }; })()`);
  assert.deepEqual(r, { contract: true, ok: true, count: 2, core: 1, lock: true, lockPlain: false }, JSON.stringify(r));
});

test('K-1782 BS60-CX04 The PartnerMachine Stark: Main Step Activate (counter +1, a Void core to the Trash) once per turn; Once per game banish a Silver Zero card from Hand/Trash to activate a set Silver Zero Burst; a non-Silver Zero Burst stays set', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const other = Object.keys(BS.CARDS).find(i => BS.CARDS[i].burst && !BS.CARDS[i].partial && BS.CARDS[i].type === 'Magic' && !(BS.CARDS[i].families || []).includes('Silver Zero'));
    const mk = async (burstId) => { ${setup} const cx = BS.mkInst('BS60-CX04'); cx.cores = 1; P.spirits = [cx]; P.count = 0; P.void = 20; P.reserve.n = 5;
      const b = BS.mkInst(burstId); b.face = false; P.burst = b; P.hand = [BS.mkInst('BS60-042')]; P.removed = []; return { G, P, O, cx }; };
    let { G, P, cx } = await mk(other);
    await BS.fireFx(P, 'ATTACKS', cx, {}); const neg = [!!P.burst, P.hand.length, P.banished.length];
    ({ G, P, cx } = await mk('BS60-092'));
    const act = activatable(P, cx, 'MAIN'); const t0 = P.trashCores.n; await activateFx(P, cx, act[0].idx);
    const main = [act.length, P.count, P.trashCores.n - t0, activatable(P, cx, 'MAIN').length];
    await BS.fireFx(P, 'ATTACKS', cx, {}); const first = [P.burst === null, P.banished.length, P.hand.length];
    G.turnNo++; P.burst = BS.mkInst('BS60-092'); P.hand = [BS.mkInst('BS60-042')];
    await BS.fireFx(P, 'ATTACKS', cx, {}); const second = [!!P.burst, P.banished.length];
    return { other: !!other, neg, main, first, second, partial: BS.CARDS['BS60-CX04'].partial }; })()`);
  assert.deepEqual(r, { other: true, neg: [true, 1, 0], main: [1, 1, 1, 0], first: [true, 1, 0], second: [true, 1], partial: false }, JSON.stringify(r));
});

test('K-1783 BS60-CX05 The PartnerBird Feaniel: on your turn a counter increase summons a Yellow-only Spirit with cost up to the counters (not on the opposing turn); Main Step reveal adds a Golden Cloud card and counter +2, else discards it', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const yel = Object.keys(BS.CARDS).find(i => { const k = BS.CARDS[i]; return k.type === 'Spirit' && !k.partial && k.cost === 2 && (k.colors || [k.symbol]).join() === 'yellow' && !(k.effects || []).length && k.levels[0].cores <= 1; });
    const mk = (turnP) => { ${setup} if (!turnP) G.active = O.key; const cx = BS.mkInst('BS60-CX05'); cx.cores = 1; P.spirits = [cx]; P.count = 1; P.void = 20; P.reserve.n = 5; P.hand = [BS.mkInst(yel)]; return { G, P, cx }; };
    let { P, cx } = mk(false);
    await BS.runActions({ p: P, opp: BS.G.p.opponent, src: cx, ctx: {} }, { actions: [{ do: 'COUNTER', n: 1 }] }); const oppTurn = P.spirits.length;
    ({ P, cx } = mk(true));
    await BS.runActions({ p: P, opp: BS.G.p.opponent, src: cx, ctx: {} }, { actions: [{ do: 'COUNTER', n: 1 }] }); const yourTurn = P.spirits.length;
    ({ P, cx } = mk(true)); P.hand = [];
    const gc = Object.keys(BS.CARDS).find(i => (BS.CARDS[i].families || []).includes('Golden Cloud')), no = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && !(BS.CARDS[i].families || []).includes('Golden Cloud'));
    P.deck = [BS.mkInst(gc), BS.mkInst(no)]; const c0 = P.count; let act = activatable(P, cx, 'MAIN'); await activateFx(P, cx, act[0].idx); const hit = [P.hand.length + P.spirits.length - 1, P.count - c0];      // the added card may be summoned at once by the counter-up effect
    ({ P, cx } = mk(true)); P.hand = []; P.trash = []; P.deck = [BS.mkInst(no), BS.mkInst(gc)]; act = activatable(P, cx, 'MAIN'); await activateFx(P, cx, act[0].idx); const miss = [P.hand.length, P.count - 1, P.trash.length];
    return { yel: !!yel, oppTurn, yourTurn, hit, miss }; })()`);
  assert.deepEqual(r, { yel: true, oppTurn: 1, yourTurn: 2, hit: [1, 2], miss: [0, 0, 1] }, JSON.stringify(r));
});

test('K-1784 BS60-CX06 The PartnerShark Shack: on your turn your Azure Wave Spirit effects discard one card fewer (not on the opposing turn); an Azure Wave discard by its attack effect locks opposing Spirit-card Bursts for the battle, another discard does not', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => {
    const az = Object.keys(BS.CARDS).find(i => (BS.CARDS[i].families || []).includes('Azure Wave') && BS.CARDS[i].type === 'Magic'), no = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Magic' && !(BS.CARDS[i].families || []).length && BS.CARDS[i].cost === 9);
    const mk = (yours, hand, deck) => { ${setup} if (!yours) G.active = O.key; const cx = BS.mkInst('BS60-CX06'); cx.cores = 1; P.spirits = [cx]; P.count = 0; P.void = 20; P.trash = [];
      P.hand = hand.map(i => BS.mkInst(i)); P.deck = deck.map(i => BS.mkInst(i)); G.noBurstType = null; return { G, P, cx }; };
    let { G, P, cx } = mk(false, [no, no, no], []);
    await BS.runActions({ p: P, opp: G.p.opponent, src: cx, ctx: {} }, { actions: [{ do: 'DISCARD_HAND', n: 2 }] }); const oppTurn = P.trash.length;
    ({ G, P, cx } = mk(true, [], [az, az, az]));
    G.attacker = cx; await BS.fireFx(P, 'ATTACKS', cx, {}); const hit = [P.count, P.trash.length, P.hand.length, G.noBurstType && G.noBurstType.type];
    ({ G, P, cx } = mk(true, [], [no, no, no]));
    G.attacker = cx; await BS.fireFx(P, 'ATTACKS', cx, {}); const miss = [P.trash.length, G.noBurstType];
    return { az: !!az, no: !!no, oppTurn, hit, miss }; })()`);
  assert.deepEqual(r, { az: true, no: true, oppTurn: 2, hit: [2, 1, 1, 'Spirit'], miss: [1, null] }, JSON.stringify(r));
});

test('K-1785 BS60-039 Shoebilloader: on summon swaps the revealed Silver Zero cards with Hand cards and returns the rest to the deckbottom; OC 3 gives itself +4000 and Silver Zero Spirits +5000 BP (not at two counters, not a non-Silver Zero Spirit)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const sz = Object.keys(BS.CARDS).filter(i => (BS.CARDS[i].families || []).includes('Silver Zero') && BS.CARDS[i].type === 'Magic')[0], no = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Magic' && !(BS.CARDS[i].families || []).length);
    const sb = BS.mkInst('BS60-039'); sb.cores = 1; P.spirits = [sb]; P.count = 0;
    const h1 = BS.mkInst(no), h2 = BS.mkInst(no), top = [sz, no, sz, no, no].map(i => BS.mkInst(i)); P.hand = [h1, h2]; P.deck = top.slice();
    await BS.fireFx(P, 'SUMMONED', sb, {});
    const swap = [P.hand.includes(top[0]), P.hand.includes(top[2]), P.hand.length, P.deck[0] === top[4], P.deck.slice(-4).includes(h1), P.deck.length];
    const plain = BS.mkInst(Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && !(BS.CARDS[i].families || []).includes('Silver Zero') && (BS.CARDS[i].levels || []).length)); plain.cores = 1; P.spirits.push(plain);
    P.count = 2; const b2 = [bpOf(sb), bpOf(plain)]; P.count = 3; const b3 = [bpOf(sb), bpOf(plain)];
    return { sz: !!sz, swap, oc: [b3[0] - b2[0], b3[1] - b2[1]] }; })()`);
  assert.deepEqual(r, { sz: true, swap: [true, true, 2, true, true, 5], oc: [9000, 0] }, JSON.stringify(r));
});

test('K-1786 BS60-X08 The PhoenixPrincess Feaniel: on Advent draws four from the deckbottom and summons every Golden Cloud Spirit in the Hand free; OC 8 attack uses a Yellow Magic Flash (cost paid), then an opposing Life goes to the Void; not below OC', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const gc = Object.keys(BS.CARDS).find(i => { const k = BS.CARDS[i]; return k.type === 'Spirit' && !k.partial && (k.families || []).includes('Golden Cloud') && !(k.effects || []).length && k.cost <= 4; });
    const fil = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Magic' && !(BS.CARDS[i].families || []).includes('Golden Cloud'));
    const x = BS.mkInst('BS60-X08'); x.cores = 1; P.spirits = [x]; P.count = 0; P.reserve.n = 10; P.reserve.soul = false;
    P.hand = [BS.mkInst(gc)]; P.deck = [BS.mkInst(fil), BS.mkInst(fil), BS.mkInst(gc), BS.mkInst(fil), BS.mkInst(fil)];
    await BS.fireFx(P, 'ADVENT', x, {}); const adv = [P.spirits.length, P.hand.length, P.deck.length, CARDS[P.deck[0].id].id === fil];
    const mk = () => { P.spirits = [x]; P.trash = []; P.reserve.n = 10; O.life = 5; O.void = 0; P.hand = Object.keys(BS.CARDS).filter(i => { const k = BS.CARDS[i]; return k.type === 'Magic' && !k.partial && (k.colors || [k.symbol]).includes('yellow') && k.cost <= 4; }).map(i => BS.mkInst(i)).filter(h => magicUsable(P, h, 'flash', false)).slice(0, 1); return P.hand.length; };
    const has = mk(); P.count = 7; await BS.fireFx(P, 'ATTACKS', x, {}); const low = [O.life, P.hand.length];
    mk(); P.count = 8; const cost = BS.CARDS[P.hand[0].id].cost, r0 = P.reserve.n; await BS.fireFx(P, 'ATTACKS', x, {}); const oc = [O.life, O.void, P.hand.length, r0 - P.reserve.n > 0];
    return { gc: !!gc, has, adv, low, oc }; })()`);
  assert.deepEqual(r, { gc: true, has: 1, adv: [3, 3, 1, true], low: [5, 1], oc: [4, 1, 0, true] }, JSON.stringify(r));
});

test('K-1787 BS60-X09 The GrandseaPrince Gaburu-Shack: advented on your attack step, opposing cards cost +1 per two counters (not unadvented, not on the opposing turn); OC 9 attack destroys up to total cost 15 past a can\'t-be-destroyed static, which a plain destroy does not beat', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { ${setup}
    const mag = BS.mkInst(Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Magic' && !BS.CARDS[i].partial && BS.CARDS[i].cost >= 3));
    const x = BS.mkInst('BS60-X09'); x.cores = 1; x.under = [BS.mkInst('BS60-065')]; P.spirits = [x]; P.count = 5; O.spirits = [];
    const base = (() => { const u = x.under; x.under = []; const v = effCost(O, BS.CARDS[mag.id]); x.under = u; return v; })();
    const adv = effCost(O, BS.CARDS[mag.id]); G.active = O.key; const oppT = effCost(O, BS.CARDS[mag.id]); G.active = P.key;
    const pid = Object.keys(BS.CARDS).find(i => { const k = BS.CARDS[i]; return k.type === 'Spirit' && !k.partial && k.cost <= 7 && (k.effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'NO_DESTROY_OPP' && !e.if && !e.match && (!e.lv || e.lv.includes(1))); });
    const mk = () => { const t = BS.mkInst(pid); t.cores = BS.CARDS[pid].levels[0].cores || 1; O.spirits = [t]; return t; };
    let t = mk(); await BS.runActions({ p: P, opp: O, src: x, ctx: {} }, { actions: [{ do: 'DESTROY_TOTAL', byCost: true, total: 15 }] }); const plain = O.spirits.includes(t);
    t = mk(); P.count = 8; await BS.fireFx(P, 'ATTACKS', x, {}); const low = O.spirits.includes(t);
    t = mk(); P.count = 9; await BS.fireFx(P, 'ATTACKS', x, {}); const oc = O.spirits.includes(t);
    return { pid: !!pid, tax: [adv - base, oppT - base], plain, low, oc }; })()`);
  assert.deepEqual(r, { pid: true, tax: [2, 0], plain: true, low: true, oc: false }, JSON.stringify(r));
});
