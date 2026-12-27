// Shared by the card_sample_*.test.mjs files (random audit of complete cards, docs/reports/card-sample-2026-12.md).
// run(code) executes inside the headless engine; the names below are ready to use in the code string.
import { loadEngine } from '../../../packages/engine/headless.mjs';
const E = loadEngine({ format: 'eternal', fixtures: true });
/** decide: answers the prompts of a human player seat (P.cpu = false); without it both seats are CPU. */
export const run = async (code, decide) => {
  E.testSetup();
  E.bindHost({ name: 'card-sample', view() {}, log() {}, async decide(seat, d) { const v = d.cpu || !decide ? undefined : decide(d); return v === undefined ? E.cpuAnswer(seat, JSON.parse(JSON.stringify(d))) : v; } });
  return JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = ${!decide}; O.cpu = true; G.active = 'player'; G.step = STEPS.indexOf('MAIN'); G.turnNo = 5; G.battleNo = G.battleNo || 1;
    const base = CARDS[Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && CARDS[k].levels[0].cores === 1)];
    let seq = 0; const def = o => { const id = 'SMP-' + (++seq), c = o.color || 'red'; CARDS[id] = Object.assign({}, base, { id, name: 'Sample ' + seq, type: 'Spirit', symbol: c, colors: [c], cost: 2, symbols: 1, symbolColors: undefined, families: ['Sample'], mechanics: undefined, keywords: undefined, reduction: { [c]: 1 }, levels: [{ lv: 1, cores: 1, bp: o.bp || 2000 }], effects: undefined, burst: undefined, magic: undefined, contract: false, desc: '', text: '' }, o); return id; };
    const plain = def({});
    const put = (p, id, cores = 1) => { const x = mkInst(id); x.cores = cores; (CARDS[id].type === 'Nexus' ? p.nexus : p.spirits).push(x); return x; };
    const at = (p, id, lv) => put(p, id, CARDS[id].levels[lv - 1].cores);                 // at its lv-th printed level
    const cards = (n, id = plain) => Array.from({ length: n }, () => mkInst(id));
    P.hand = []; O.hand = []; P.trash = []; O.trash = []; P.deck = cards(20); O.deck = cards(20); P.reserve.n = O.reserve.n = 0;
    const attack = async me => { G.step = STEPS.indexOf('ATTACK'); G.attacker = me; await fireFx(P, 'ATTACKS', me, { attacker: me }); };
    const cast = async (id, ctx, target = null) => { const m = mkInst(id); P.hand.push(m); await castMagic(P, { inst: m, target, plan: null, ctx, free: true }); return m; };
    const kill = async (p, x) => { removeSpirit(p, x, 'destroyed', true); await flushBursts(); };
    const on = p => p.spirits.length;
    const out = await (async () => { ${code} })(); return JSON.stringify(out === undefined ? null : out); })()`));
};
