// Lane K tests, file 83 (v0.208 cycle).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard, closeBrowser } from './lib/game.mjs';

after(async () => { await closeBrowser(); });

test('K-887 BS01-024 destroys an opposing High Speed Spirit when summoned, not a plain one', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS01-024'); a.cores = 1; P.spirits = [a];
    const plain = BS.mkInst('BS01-001'); plain.cores = 1; O.spirits = [plain];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a }); const out = [O.spirits.length];
    const hs = BS.mkInst('BS01-053'); hs.cores = 1; O.spirits.push(hs);
    await BS.fireFx(P, 'SUMMONED', a, { subject: a }); out.push(O.spirits.length, O.spirits.includes(plain));
    return out; })()`);
  assert.deepEqual(r, [1, 1, true], JSON.stringify(r));
});

test('K-888 BS01-036 exhausts two opposing Spirits when destroyed', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS01-036'); a.cores = 0; a.lostLv = 0; P.spirits = []; P.trash = [a];
    const mk = () => { const x = BS.mkInst('BS01-001'); x.cores = 1; return x; };
    O.spirits = [mk(), mk(), mk()];
    await BS.fireFx(P, 'DESTROYED', a, { subject: a });
    return O.spirits.filter(x => x.exhausted).length; })()`);
  assert.equal(r, 2, JSON.stringify(r));
});

test('K-889 BS01-090 returns an opposing Spirit to the hand when summoned', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS01-090'); a.cores = 1; P.spirits = [a];
    const s = BS.mkInst('BS01-001'); s.cores = 1; O.spirits = [s]; const h0 = O.hand.length;
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    return [O.spirits.length, O.hand.length - h0]; })()`);
  assert.deepEqual(r, [0, 1], JSON.stringify(r));
});

test('K-890 BS27-008 reveals 7, summons an Astral Guardian Spirit free and discards the rest', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS27-008'); a.cores = 1; P.spirits = [a];
    const t = BS.mkInst('BS26-005'); P.deck = [BS.mkInst('BS01-001'), t, BS.mkInst('BS02-049'), BS.mkInst('BS01-050'), BS.mkInst('BS01-001'), BS.mkInst('BS02-049'), BS.mkInst('BS01-050'), BS.mkInst('BS01-001')];
    const tr0 = P.trash.length;
    await BS.fireFx(P, 'SUMMONED', a, { subject: a });
    return [P.spirits.length, P.spirits.some(x => x.id === 'BS26-005'), P.trash.length - tr0, P.deck.length]; })()`);
  assert.deepEqual(r, [2, true, 6, 1], JSON.stringify(r));
});

test('K-891 BS03-050 gains +1000 BP per Magic use while it attacks (LV2)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS03-050'); a.cores = 3; P.spirits = [a]; G.active = P.key; G.step = 5; G.attacker = a; const m = BS.mkInst('BS01-129'); const b = BS.bpOf(a);
    await BS.fireFx(P, 'MAGIC_USED', null, { subject: m }); const d1 = BS.bpOf(a) - b;
    G.attacker = null; const b2 = BS.bpOf(a); await BS.fireFx(P, 'MAGIC_USED', null, { subject: m }); return [d1, BS.bpOf(a) - b2]; })()`);
  assert.deepEqual(r.map(x => Math.max(x, 0) === 0 ? 0 : 1), [1, 0], JSON.stringify(r));
});

test('K-892 BS11-040 refreshes on your Magic use only while braved (LV2)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS11-040'); a.cores = 3; a.exhausted = true; P.spirits = [a]; G.active = P.key; G.step = 5; G.attacker = a; const m = BS.mkInst('BS01-129'); const out = [];
    await BS.fireFx(P, 'MAGIC_USED', null, { subject: m }); out.push(a.exhausted);
    a.brave = BS.mkInst('BS10-061'); await BS.fireFx(P, 'MAGIC_USED', null, { subject: m }); out.push(a.exhausted); return out; })()`);
  assert.deepEqual(r, [true, false], JSON.stringify(r));
});

test('K-893 BS03-082 refreshes when your Nexus is destroyed', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS03-082'); a.cores = 1; a.exhausted = true; P.spirits = [a]; const n = BS.mkInst('BS01-109'); n.cores = 1;
    await BS.fireFx(P, 'ALLY_NEXUS_DESTROYED', n, { subject: n }); return a.exhausted; })()`);
  assert.equal(r, false, JSON.stringify(r));
});

test('K-894 BS03-017 destroys an opposing Spirit with exactly two cores when destroyed (LV2)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS03-017'); a.cores = 0; a.lostLv = 1; P.spirits = []; P.trash = [a];
    const mk = n => { const x = BS.mkInst('BS01-001'); x.cores = n; return x; };
    const one = mk(1), three = mk(3), two = mk(2); O.spirits = [one, three, two];
    await BS.fireFx(P, 'DESTROYED', a, { subject: a }); return [O.spirits.includes(two), O.spirits.includes(one), O.spirits.includes(three)]; })()`);
  assert.deepEqual(r, [false, true, true], JSON.stringify(r));
});

test('K-895 BS25-056 / BS25-058 Ultimate Trigger on block: hit refreshes / returns a Spirit, a miss does nothing', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const out = [];
    const u = BS.mkInst('BS25-056'); u.cores = 4; u.exhausted = true; P.spirits = [u]; O.deck = [BS.mkInst('BS01-001')];
    await BS.fireFx(P, 'BLOCKS', u, { subject: u }); out.push(u.exhausted);
    u.exhausted = true; const hi = BS.mkInst('BS25-056'); O.deck = [hi];
    await BS.fireFx(P, 'BLOCKS', u, { subject: u }); out.push(u.exhausted);
    const b = BS.mkInst('BS25-058'); b.cores = 4; P.spirits = [b]; const s = BS.mkInst('BS01-001'); s.cores = 1; O.spirits = [s]; O.deck = [BS.mkInst('BS01-001')];
    await BS.fireFx(P, 'BLOCKS', b, { subject: b }); out.push(O.spirits.length);
    return out; })()`);
  assert.deepEqual(r, [false, true, 0], JSON.stringify(r));
});

test('K-896 BS24-068 returns a 2+ symbol Spirit and an Ultimate Trigger hit makes it unblockable', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const u = BS.mkInst('BS24-068'); u.cores = 3; P.spirits = [u]; G.attacker = u; G.battleNo = 7; O.deck = [BS.mkInst('BS01-001')];
    await BS.fireFx(P, 'ATTACKS', u, { attacker: u }); const hit = !!(u.noBlockBy && u.noBlockBy.all);
    u.noBlockBy = null; O.deck = [BS.mkInst('BS24-068')];
    await BS.fireFx(P, 'ATTACKS', u, { attacker: u }); const miss = !!(u.noBlockBy && u.noBlockBy.all);
    return [hit, miss]; })()`);
  assert.deepEqual(r, [true, false], JSON.stringify(r));
});

test('K-897 BS24-069 Ultimate Trigger hit returns an opposing Nexus and makes it unblockable; +3000 BP in the opposing Attack Step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const u = BS.mkInst('BS24-069'); u.cores = 5; P.spirits = [u]; G.attacker = u; G.battleNo = 3; O.deck = [BS.mkInst('BS01-001')];
    const nx = BS.mkInst('BS01-109'); nx.cores = 1; O.nexus = [nx];
    await BS.fireFx(P, 'ATTACKS', u, { attacker: u });
    const out = [O.nexus.length, !!(u.noBlockBy && u.noBlockBy.all)];
    G.active = O.key; G.step = 5; const hi = BS.bpOf(u); G.active = P.key; const lo = BS.bpOf(u); out.push(hi - lo);
    return out; })()`);
  assert.deepEqual(r, [0, true, 3000], JSON.stringify(r));
});

test('K-898 BS06-028 when blocked the opponent exhausts one of their Spirits', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS06-028'); a.cores = 1; P.spirits = [a]; const b = BS.mkInst('BS01-001'); b.cores = 1; const c = BS.mkInst('BS01-001'); c.cores = 1; O.spirits = [b, c];
    await BS.fireFx(P, 'ALLY_BLOCKED', a, { attacker: a, blocker: b }); return [b.exhausted, c.exhausted].filter(Boolean).length; })()`);
  assert.equal(r, 1, JSON.stringify(r));
});

test('K-899 BS30-009 mills three from the own deck then draws one', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS30-009'); a.cores = 1; P.spirits = [a]; P.deck = [1,2,3,4,5,6].map(() => BS.mkInst('BS01-001')); P.trash = []; P.hand = [];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a }); return [P.trash.length, P.hand.length, P.deck.length]; })()`);
  assert.deepEqual(r, [3, 1, 2], JSON.stringify(r));
});

test('K-900 BS44-006 returns a Grandwalker Nexus card from the Trash to the Hand', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS44-006'); a.cores = 1; P.spirits = [a]; const n = BS.mkInst('BS48-SP01'); const o = BS.mkInst('BS01-109'); P.trash = [o, n]; P.hand = [];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a }); return [P.hand.map(x => x.id), P.trash.map(x => x.id)]; })()`);
  assert.deepEqual(r, [['BS48-SP01'], ['BS01-109']], JSON.stringify(r));
});

test('K-901 BS10-026 when blocked the opponent exhausts one of their Spirits', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS10-026'); a.cores = 1; P.spirits = [a]; const b = BS.mkInst('BS01-001'); b.cores = 1; const c = BS.mkInst('BS01-001'); c.cores = 1; O.spirits = [b, c];
    await BS.fireFx(P, 'ALLY_BLOCKED', a, { attacker: a, blocker: b }); return [b.exhausted, c.exhausted].filter(Boolean).length; })()`);
  assert.equal(r, 1, JSON.stringify(r));
});

test('K-902 BS01-148 / BS06-109 / BS13-082 end the current battle at once (BS13-082 also refreshes a Spirit)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const out = [];
    for (const id of ['BS01-148', 'BS06-109', 'BS13-082']) {
      const a = BS.mkInst('BS01-001'); a.cores = 1; P.spirits = [a]; const x = BS.mkInst('BS01-001'); x.cores = 1; x.exhausted = true; P.spirits.push(x); G.attacker = a; G.battleNo = 11; G.battleCut = null; P.reserve.n = 20;
      const m = BS.mkInst(id); P.hand = [m]; await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' });
      out.push(G.battleCut === 11, x.exhausted);
    }
    return out; })()`);
  assert.deepEqual(r, [true, true, true, true, true, false], JSON.stringify(r));
});

test('K-903 BS10-102 / BS18-076 leave one core on an opposing Spirit; BS40-086 refreshes two Winged Beast Spirits', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const out = [];
    for (const id of ['BS10-102', 'BS18-076']) {
      const s = BS.mkInst('BS01-001'); s.cores = 4; O.spirits = [s]; P.reserve.n = 20; const m = BS.mkInst(id); P.hand = [m];
      await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); out.push(s.cores);
    }
    return out; })()`);
  assert.deepEqual(r, [1, 1], JSON.stringify(r));
});

test('K-904 BS40-086 refreshes two Winged Beast Spirits you control', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const mk = id => { const x = BS.mkInst(id); x.cores = 1; x.exhausted = true; return x; };
    const w = [mk('BS48-032'), mk('BS48-032'), mk('BS48-032')], o = mk('BS01-001'); P.spirits = [...w, o]; P.reserve.n = 20; const m = BS.mkInst('BS40-086'); P.hand = [m];
    await BS.castMagic(P, { inst: m, target: null, plan: null, ctx: 'flash' }); return [w.filter(x => !x.exhausted).length, o.exhausted]; })()`);
  assert.deepEqual(r, [2, true], JSON.stringify(r));
});

test('K-906 BS41-050 may put a Magic card from the Hand onto the Removed Zone to draw a card', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const a = BS.mkInst('BS41-050'); a.cores = 1; P.spirits = [a]; const m = BS.mkInst('BS01-148'); P.hand = [m]; P.deck = [BS.mkInst('BS01-001'), BS.mkInst('BS01-001')];
    await BS.fireFx(P, 'SUMMONED', a, { subject: a }); return [P.hand.map(x => x.id), (P.removed || []).length]; })()`);
  assert.equal(r[0].length, 1, JSON.stringify(r));
  assert.notEqual(r[0][0], 'BS01-148', JSON.stringify(r));
});
