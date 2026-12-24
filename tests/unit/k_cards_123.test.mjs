import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { sharedBoard, closeBrowser } from './lib/node_board.mjs';

// v0.269.0: card data and timing compared with the official Japanese text (exhaust events, "once" limits, Rush symbols, Core Charge targets).
after(async () => { await closeBrowser(); });
const setup = `BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.turnNo = 3; G.step = 5; G.battleNo = 1;
  const put = (p, id, n) => { const s = BS.mkInst(id); s.cores = n || 1; (BS.CARDS[id].type === 'Nexus' ? p.nexus : p.spirits).push(s); return s; };
  const plain = f => Object.keys(BS.CARDS).find(id => { const c = BS.CARDS[id]; return c.type === 'Spirit' && !c.token && !(c.effects || []).length && c.symbols === 1 && f(c); });
  const deck = p => { p.deck = [1, 2, 3, 4, 5, 6].map(() => BS.mkInst('BS01-001')); };`;
const run = async body => { const { page } = await sharedBoard(); return page.evaluate(`(async () => { ${setup} ${body} })()`); };

test('K-1810 exhaust events: BS73-066 (any cause) draws for an opposing attack and for your effect; 26RBS02-X07 (your effect) hears neither the attack nor your own attack', async () => {
  const r = await run(`deck(P); put(P, 'BS73-066'); const x = put(P, '26RBS02-X07', 1), a = put(O, 'BS01-001'); const h = () => P.hand.length, out = [];
    let n = h(), v = P.trashCores.n; for (const e of exhaustedEvs(null, null, [a])) await BS.fireFx(e.owner, e.trigger, e.src, e.ctx); out.push(h() - n, P.trashCores.n - v);
    n = h(); await exhaustedFx(P, x, [a]); out.push(h() - n, P.trashCores.n - v);
    await exhaustedFx(P, x, [a]); out.push(P.trashCores.n - v); return out;`);
  assert.deepEqual(r, [1, 0, 1, 1, 1], JSON.stringify(r));      // X07 is once per turn
});

test('K-1811 exhaust events: 26RBS02-050 refreshes only when an opposing effect exhausts it, not by its own attack or your effect', async () => {
  const r = await run(`const s = put(P, '26RBS02-050', 9), f = plain(c => (c.families || []).includes('Wailwraith')) || '26RBS02-050', out = [];
    for (const by of [null, P, O]) { s.exhausted = true; const t = s; await exhaustedOf(by, t); out.push(t.exhausted); }
    async function exhaustedOf(by, t) { for (const e of exhaustedEvs(by, null, [t])) await BS.fireFx(e.owner, e.trigger, e.src, e.ctx); } return out;`);
  assert.deepEqual(r, [true, true, false], JSON.stringify(r));
});

test('K-1812 26RBS02-X07 (Your Turn): exhausting on the opposing turn gives no core', async () => {
  const r = await run(`G.active = O.key; const x = put(P, '26RBS02-X07', 1), a = put(O, 'BS01-001'), v = P.trashCores.n; await exhaustedFx(P, x, [a]); const off = P.trashCores.n - v; G.active = P.key; await exhaustedFx(P, x, [a]); return [off, P.trashCores.n - v];`);
  assert.deepEqual(r, [0, 1]);
});

test('K-1813 God Skills without a printed limit can be used twice; printed "once per turn" ones cannot', async () => {
  const r = await run(`const ids = ['BS48-X08', 'BS49-X09', 'BS44-CP02']; return ids.map(id => BS.CARDS[id].effects.filter(e => e.trigger === 'ACTIVATE').map(e => !!e.once));`);
  assert.ok(r[0].every(x => !x) && r[1].every(x => !x), JSON.stringify(r));
  const two = await run(`const g = put(P, 'BS48-X08', 12), i = BS.CARDS['BS48-X08'].effects.findIndex(e => e.actions && e.actions[0].do === 'SUMMON_HAND_REMOVED'), cr = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && (BS.CARDS[k].families || []).includes('Creation'));
    P.reserve.n = 20; P.hand = [BS.mkInst(cr), BS.mkInst(cr)]; const out = []; for (let k = 0; k < 2; k++) { out.push(BS.activatable(P, g, 'FLASH').some(x => x.idx === i || x === i)); await BS.activateFx(P, g, i); } return out.concat(g.cores);`);
  assert.deepEqual(two, [true, true, 10], JSON.stringify(two));      // 12 - 2 x 2, and +1 Core Charge for each Creation Spirit
});

test('K-1814 Core Charge: BS48-X08 answers every target summon, God Arms Braves included; not a red Brave without God Arms, not an Ultimate', async () => {
  const r = await run(`const g = put(P, 'BS48-X08', 0), has = (c, f) => (c.families || []).includes(f), ids = Object.keys(BS.CARDS), out = [];
    const sp = ids.find(i => { const c = BS.CARDS[i]; return c.type === 'Spirit' && !c.token && has(c, 'Ancient Dragon') && c.cost >= 3 && !(c.effects || []).length; });
    const col = c => (c.colors || [c.color || c.symbol]).includes('red');
    const ga = ids.find(i => BS.CARDS[i].type === 'Brave' && has(BS.CARDS[i], 'God Arms') && col(BS.CARDS[i])), nb = ids.find(i => BS.CARDS[i].type === 'Brave' && !has(BS.CARDS[i], 'God Arms') && col(BS.CARDS[i]));
    const ul = ids.find(i => BS.CARDS[i].type === 'Ultimate' && has(BS.CARDS[i], 'Ancient Dragon') && BS.CARDS[i].cost >= 3);
    for (const id of [sp, sp, ga, nb, ul]) { const n = g.cores, s = BS.mkInst(id); s.cores = 3; P.spirits = [s]; for (const i of collectFx({ owner: P, trigger: 'SUMMONED', src: s, ctx: { subject: s } }).filter(x => x.f === g)) await resolvePool([i]); out.push(g.cores - n); }
    return out;`);
  assert.deepEqual(r, [1, 1, 1, 0, 0], JSON.stringify(r));
});

test('K-1815 Core Charge of BS44-XX02 is once per turn and only for Spirits (no Nexus)', async () => {
  const r = await run(`const g = put(P, 'BS44-XX02', 0), out = [], sp = plain(c => c.cost >= 3), nx = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Nexus' && BS.CARDS[i].cost >= 3 && !(BS.CARDS[i].effects || []).length);
    for (const id of [nx, sp, sp]) { const n = g.cores, s = put(P, id, 1); await BS.fireFx(P, 'SUMMONED', s, { subject: s }); out.push(g.cores - n); } return out;`);
  assert.deepEqual(r, [0, 1, 0], JSON.stringify(r));
});

test('K-1816 one shared limit for "(When Summoned/Attacks) once per turn" (onceKey): BS70-004', async () => {
  const r = await run(`P.deck = Array.from({ length: 12 }, () => BS.mkInst('BS01-001')); const s = put(P, 'BS70-004', 1); let t = P.trash.length; const out = [];
    await BS.fireFx(P, 'SUMMONED', s, { subject: s }); out.push(P.trash.length > t); t = P.trash.length; await BS.fireFx(P, 'ATTACKS', s, { attacker: s }); out.push(P.trash.length > t); return out;`);
  assert.deepEqual(r, [true, false], JSON.stringify(r));
});

test('K-1817 Rush counts symbols per line: "Red" needs one, "Red + Red" needs two (hasSymbol list), and each colour stands alone', async () => {
  const r = await run(`const red = plain(c => (c.colors || [c.symbol]).join() === 'red'), pur = plain(c => (c.colors || [c.symbol]).join() === 'purple'), q = x => fxIf(P, O, { hasSymbol: x }, {}), out = [];
    put(P, red); out.push(q('red'), q(['red', 'red']), q(['red', 'purple'])); put(P, red); out.push(q(['red', 'red'])); put(P, pur); out.push(q(['red', 'purple'])); return out;`);
  assert.deepEqual(r, [true, false, false, true, true], JSON.stringify(r));
});

test('K-1818 (Can\'t Stack): two BS75-050 give one extra Yellow symbol; a LV1 copy before a LV2 copy does not switch the effect off', async () => {
  const r = await run(`const t = plain(c => (c.families || []).includes('Thunderive') && c.cost >= 6), a = put(P, 'BS75-050', 3), n1 = extraSymbolsOf(P, a).length; put(P, 'BS75-050', 3); return [n1, extraSymbolsOf(P, a).length];`);
  assert.deepEqual(r, [1, 1], JSON.stringify(r));
});

test('K-1819 a card summoned by an effect starts clean (cores, exhaustion, BP changes and the Mirage mark of its past are gone)', async () => {
  const r = await run(`P.reserve.n = 5; const s = BS.mkInst('BS01-001'); Object.assign(s, { exhausted: true, heavy: true, noAB: true, bpMod: 5000, mirage: true, cores: 4 }); P.hand = [s];
    await summonFree(P, s); return [s.exhausted, s.heavy, s.noAB, s.bpMod, s.mirage, s.cores, s.summonedTurn === G.turnNo];`);
  assert.deepEqual(r, [false, false, false, 0, false, 1, true], JSON.stringify(r));
});

test('K-1820 BS73-CX01 LV2: only on the opposing turn, and not for a summon via Burst or Manifest', async () => {
  const r = await run(`const y = put(P, 'BS73-CX01', 3), s = put(O, 'BS01-001'); P.count = 9; put(P, 'BS73-T001', 0); const hears = () => collectFx({ owner: O, trigger: 'SUMMONED', src: s, ctx: { subject: s } }).some(i => i.f === y && fxValid(i)), out = [];
    out.push(hears()); G.active = O.key; out.push(hears()); s.viaKind = 'burst'; out.push(hears()); s.viaKind = 'mani'; out.push(hears()); return out;`);
  assert.deepEqual(r, [false, true, false, false], JSON.stringify(r));
});

test('K-1821 BS19-060 stops only White Bursts', async () => {
  const r = await run(`const m = put(P, 'BS19-060', 1); G.attacker = m; await BS.fireFx(P, 'ATTACKS', m, { attacker: m }); const b = col => BS.mkInst(Object.keys(BS.CARDS).find(i => BS.CARDS[i].burst && (BS.CARDS[i].colors || [BS.CARDS[i].color || BS.CARDS[i].symbol]).join() === col));
    return [burstKindLocked(O, b('white')), burstKindLocked(O, b('red')), burstKindLocked(P, b('white'))];`);
  assert.deepEqual(r, [true, false, false], JSON.stringify(r));
});

test('K-1822 BS74-AX01 banishes the Soul Core from the game: the match check accepts it; a Soul Core lost any other way is still an error', async () => {
  const r = await run(`P.reserve.soul = true; O.reserve.soul = true; for (const p of [P, O]) { p.life = 3; p.lifeSoul = false; p.trashCores.soul = false; } const s = put(P, 'BS74-AX01', 5), soulErr = () => { try { checkInvariants(); return ''; } catch (e) { return String(e.message).startsWith('Soul Core count') ? 'soul' : 'other'; } };
    for (const p of [P, O]) { p.made = p.life + p.reserve.n + p.trashCores.n + p.count + p.void + fieldList(p).reduce((a, i) => a + i.cores, 0); }
    P.reserve.soul = false; const lost = soulErr(); P.reserve.soul = true; await runActions({ p: P, opp: O, src: s, ctx: {}, trg: 'ATTACKS' }, { actions: [{ do: 'SOUL_DRIVE_VOID', match: { name: ['Contractor Ometeotl'] }, n: 2 }] }, 'ATTACKS'); return [lost, P.reserve.soul, P.soulGone, O.life, soulErr() !== 'soul'];`);
  assert.deepEqual(r, ['soul', false, true, 1, true], JSON.stringify(r));
});

test('K-1823 26RBS01-X17 (When Summoned): a core from the Void to each of up to two Blue Nexuses; a Nexus of another colour and a Spirit get none', async () => {
  const r = await run(`const nx = c => Object.keys(BS.CARDS).filter(i => BS.CARDS[i].type === 'Nexus' && !BS.CARDS[i].colors && BS.CARDS[i].symbol === c); const b = nx('blue'), a1 = put(P, b[0]), a2 = put(P, b[1]), red = put(P, nx('red')[0]), x = put(P, '26RBS01-X17', 3), other = put(P, 'BS01-001');
    await BS.fireFx(P, 'SUMMONED', x, { subject: x }); return [a1.cores, a2.cores, red.cores, x.cores, other.cores];`);
  assert.deepEqual(r, [2, 2, 1, 3, 1], JSON.stringify(r));
});

test('K-1824 printed symbols: every card agrees with the wiki table, and a Spirit, Ultimate or Nexus without a symbol is on the known list', async () => {
  if (!existsSync('data/sources/fandom-symbols.tsv')) return;      // a checkout without data/sources
  const r = spawnSync('python3', ['tools/card_symbols.py', 'check'], { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } });
  if (r.error) return;      // no python3 on this machine: the card data itself is checked below
  assert.equal(r.status, 0, r.stdout.slice(0, 1500) + r.stderr);
  const none = await run(`return Object.values(BS.CARDS).filter(c => ['Spirit', 'Ultimate'].includes(c.type) && !c.token && !c.symbols && !(c.symbolColors || []).length).map(c => c.id);`);
  assert.deepEqual(none, []);
});

test('K-1825 the symbol of BS01-001 pays one Red reduction and takes one Life when it attacks unblocked', async () => {
  const r = await run(`const s = put(P, 'BS01-001', 1), l = O.life; s.summonedTurn = 0; const red = symbolsOn(P).red; await doBattle(P.key, s); return [BS.CARDS['BS01-001'].symbols, red, l - O.life];`);
  assert.deepEqual(r, [1, 1, 1], JSON.stringify(r));
});

test('K-1826 "Destroy a Brave Spirit" (BS22-011, BS10-114, SD06-015, SD33-012, SD56-RV008) destroys a Spirit with a Brave and no other', async () => {
  const r = await run(`const br = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Brave'), acts = c => { const m = c.magic && (c.magic.by ? c.magic.by.MAIN : c.magic); const a = m ? m.actions : c.effects.find(e => e.trigger === 'DESTROYED').actions; return a[0].options ? a[0].options[1] : a; }, out = [];
    for (const id of ['BS22-011', 'BS10-114', 'SD06-015', 'SD33-012', 'SD56-RV008']) { O.spirits = []; const plainS = put(O, 'BS01-001', 2), braved = put(O, 'BS01-001', 2); braved.brave = BS.mkInst(br); plainS.exhausted = braved.exhausted = true;
      await runActions({ p: P, opp: O, src: put(P, 'BS01-001'), ctx: {}, trg: 'MAIN' }, { actions: acts(BS.CARDS[id]) }, 'MAIN'); out.push([O.spirits.includes(plainS), O.spirits.includes(braved) && !!braved.brave]); } return out;`);
  assert.deepEqual(r, [1, 2, 3, 4, 5].map(() => [true, false]), JSON.stringify(r));
});

test('K-1827 RETURN_TRASH returns the card type the effect names: a Brave, a Nexus, an Ultimate and a Magic card; without a type only a Spirit', async () => {
  const r = await run(`const C = BS.CARDS, first = (t, f) => Object.keys(C).find(i => C[i].type === t && !C[i].token && (!f || f(C[i]))), out = [];
    const go = async (id, match) => { P.hand = []; P.trash = [BS.mkInst(id)]; await runActions({ p: P, opp: O, src: put(P, 'BS01-001'), ctx: {}, trg: 'SUMMONED' }, { actions: [{ do: 'RETURN_TRASH', match, n: 1 }] }, 'SUMMONED'); return P.hand.length; };
    const m = (id, mag) => JSON.parse(JSON.stringify((mag ? C[id].magic.by.MAIN.actions : C[id].effects.find(e => e.trigger === 'SUMMONED').actions).flatMap(a => a.options ? a.options.flat() : [a]).find(a => a.do === 'RETURN_TRASH').match));
    out.push(await go(first('Brave'), m('BS10-006')), await go(first('Nexus'), m('BS10-006')), await go(first('Nexus'), m('BS10-112', true)), await go(first('Ultimate', c => c.families.includes('Ultimate Dragon')), m('BS29-073', true)), await go(first('Magic', c => fxMatch(c, m('26RSD08-X01'))), m('26RSD08-X01')), await go(first('Brave'), { costGe: 1 })); return out;`);
  assert.deepEqual(r, [1, 0, 1, 1, 1, 0], JSON.stringify(r));
});

test('K-1828 BS08-024 summons only a Spirit card with Tribute; BS31-041 protects "Genji"-named Spirits; BS55-061 deploys Tenma Nobunaga', async () => {
  const r = await run(`const C = BS.CARDS, a = C['BS08-024'].effects[0].actions[0], s = put(P, 'BS08-024', 2), t = Object.keys(C).find(i => C[i].type === 'Spirit' && C[i].tribute && C[i].cost <= 6), c = { p: P, opp: O, src: s, ctx: {} }; P.reserve.n = 20;
    P.hand = [BS.mkInst('BS01-001'), BS.mkInst(t)]; const can = FX_ACTIONS.SUMMON_HAND.cands(c, a).map(x => x.id === t); const g = C['BS31-041'].effects.find(e => e.to === 'own').match, d = C['BS55-061'].effects.find(e => e.trigger === 'ATTACKS').actions[0].match;
    return [can, fxMatch(C['BS31-041'], g), fxMatch(C['BS01-001'], g), fxMatch(C['SD57-CP01'], d), fxMatch(C['BSC48-CP03'], d), fxMatch(C['BS01-001'], d)];`);
  assert.deepEqual(r, [[true], true, false, true, true, false], JSON.stringify(r));
});

test('K-1829 P25-01 summons a discarded Brave with both families, not one with a single family', async () => {
  const r = await run(`const C = BS.CARDS, m = C['P25-01'].effects.find(e => e.trigger === 'OWN_DISCARD').actions[0].match, f = c => c.families || [], br = Object.values(C).filter(c => c.type === 'Brave');
    const both = br.filter(c => f(c).includes('Spirit Arms') && f(c).includes('Scalostle')), one = br.filter(c => f(c).includes('Spirit Arms') !== f(c).includes('Scalostle')); return [both.length > 0, one.length > 0, both.every(c => fxMatch(c, m)), one.some(c => fxMatch(c, m))];`);
  assert.deepEqual(r, [true, true, true, false], JSON.stringify(r));
});

test('K-1830 SD57-006: its two symbols count as every colour only while a "God-Sechs"/"Six Heaven" card is being summoned', async () => {
  const r = await run(`P.nexus = [BS.mkInst('SD57-006')]; const C = BS.CARDS, y = Object.assign({}, C['BS01-001'], { cost: 6, reduction: { yellow: 3 } }), sechs = Object.assign({}, C['SD32-X02'], { cost: 6, reduction: { yellow: 3 } }), all = symbolsOn(P); return [effCost(P, y), effCost(P, sechs), all.yellow || 0, all.blue, all.green];`);
  assert.deepEqual(r, [6, 4, 0, 1, 1], JSON.stringify(r));
});
