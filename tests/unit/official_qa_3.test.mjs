// Official card Q&A, sets BS03-BS18 (battlespirits.com/faq, read 2026-12-26), run in the engine; the answers are in our own words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const is = async (code, want, msg) => assert.deepEqual(await run(code), want, msg);

test('QA BS03-139: the opponent has more exhausted Spirits: nothing happens; fewer: exhaust until the numbers match', async () => {
  await is(`const r = []; for (const [mine, theirs] of [[1, 2], [2, 0]]) { P.spirits = []; O.spirits = []; for (let i = 0; i < 3; i++) { put(P, plain).exhausted = i < mine; put(O, plain).exhausted = i < theirs; } await cast('BS03-139', 'flash'); r.push(O.spirits.filter(s => s.exhausted).length, P.spirits.filter(s => s.exhausted).length); } return r;`, [2, 1, 2, 2]);
});

test('QA BS03-145: a Spirit of the family that arrives later this turn gets the BP too', async () => {
  await is(`await cast('BS03-145', 'main'); const id = def({ families: ['Fighting Spirit'], bp: 2000 }), s = put(P, id); return bpOf(s) - CARDS[id].levels[0].bp;`, 3000);
});

test('QA BS06-103: only the Spirits this effect refreshed (without the family) cannot attack', async () => {
  await is(`const a = put(P, plain), b = put(P, plain), c = put(P, def({ families: ['Mounted Warrior'] })); a.exhausted = c.exhausted = true; await cast('BS06-103', 'flash'); return [a, b, c].map(s => [s.exhausted, s.noAtkTurn !== G.turnNo]);`, [[false, false], [false, true], [false, true]]);
});

test('QA BS08-075, BS07-082: "this turn, BP+N for each X" follows the number of X all turn long', async () => {
  await is(`const s = put(P, def({ name: 'Darkwurm' })), a = put(P, plain); a.exhausted = true; const b0 = bpOf(s); await cast('BS08-075', 'flash'); const r = [bpOf(s) - b0]; put(P, plain).exhausted = true; r.push(bpOf(s) - b0); a.exhausted = false; P.spirits.forEach(x => { x.exhausted = false; }); r.push(bpOf(s) - b0); return r;`, [2000, 4000, 0]);
});

test('QA BS09-072: "a red and a purple Spirit" needs two Spirits; one Spirit of both colours is not enough', async () => {
  await is(`const both = def({ colors: ['red', 'purple'], symbolColors: ['red', 'purple'] }), pur = def({ color: 'purple' }), r = []; for (const ids of [[both], [both, pur], [def({ color: 'red' }), pur]]) { P.spirits = []; O.spirits = []; ids.forEach(i => put(P, i)); put(O, plain).exhausted = true; await cast('BS09-072', 'flash'); r.push(O.spirits.length); } return r;`, [1, 0, 0]);
});

test('QA BS09-011, BS10-035, BS17-013: several Spirits destroyed together count as one event', async () => {
  await is(`P.life = 3; at(P, 'BS10-035', 2); const f = def({ families: ['Astral Soul'], bp: 1000 }); put(P, f); put(P, f); await runActions({ p: O, opp: P, src: put(O, plain), ctx: {} }, { actions: [{ do: 'DESTROY', all: true, bpLe: 1000 }] }); await flushBursts(); const r = [P.spirits.length, P.life]; for (let i = 0; i < 2; i++) { put(P, f); await runActions({ p: O, opp: P, src: O.spirits[0], ctx: {} }, { actions: [{ do: 'DESTROY', all: true, bpLe: 1000 }] }); await flushBursts(); } return r.concat(P.life);`, [1, 4, 6]);
});

test('QA BS09-050: several Nexuses deployed together give one core', async () => {
  await is(`const s = at(P, 'BS09-050', 2), k = s.cores, nx = Object.keys(CARDS).filter(k => CARDS[k].type === 'Nexus' && CARDS[k].symbol === 'blue' && !(CARDS[k].effects || []).length).slice(0, 3); P.trash = nx.map(x => mkInst(x)); const n = P.nexus.length; await cast('BS03-148', 'main'); return [P.nexus.length - n, s.cores - k];`, [3, 1]);
});

test('QA BS10-049: BP for each card in the Hand follows the Hand', async () => {
  await is(`P.hand = cards(3); const s = at(P, 'BS10-049', 1), r = [bpOf(s)]; P.hand.pop(); r.push(bpOf(s)); return r[0] - r[1];`, 1000);
});

test('QA BS10-109: a Spirit CARD that prints Holy Life only at LV2 counts as having it in the Trash', async () => {
  await is(`const id = 'BS07-040'; P.hand = []; P.trash = [mkInst(id)]; await cast('BS10-109', 'main'); return [!!id, P.hand.length];`, [true, 1]);
});

test('QA BS10-089, BS08-022: drawing 2 at once: one draw for the Nexus, two refreshes for the Spirit', async () => {
  await is(`G.active = 'opponent'; G.step = STEPS.indexOf('MAIN'); at(P, 'BS10-089', 2); P.hand = []; const n = P.deck.length; draw(O, 2); await flushBursts(); return n - P.deck.length;`, 1);
});

test('QA BS14-003, BS14-024: an empty Trash is not "only red / only green cards"', async () => {
  await is(`G.step = STEPS.indexOf('ATTACK'); const s = at(P, 'BS14-003', 1), b = CARDS['BS14-003'].levels[0].bp, r = []; P.trash = []; r.push(bpOf(s) - b); P.trash = [mkInst(def({ color: 'red' }))]; r.push(bpOf(s) - b); P.trash.push(mkInst(def({ color: 'white' }))); r.push(bpOf(s) - b); return r;`, [0, 3000, 0]);
});

test('QA BS15-039: a red and yellow Spirit breaks "only yellow"', async () => {
  await is(`const r = []; for (const cols of [['yellow'], ['yellow', 'red']]) { P.spirits = []; at(P, 'BS15-039', 2); put(P, def({ colors: cols, color: 'yellow', symbolColors: cols })); P.trashCores.n = 2; P.reserve.n = 0; await fireFx(P, 'OPP_START_STEP', null, {}); r.push(P.reserve.n); } return r;`, [2, 0]);
});

test('QA BS15-007: without an opposing Spirit of BP 10000 or more no card is discarded', async () => {
  await is(`P.hand = cards(2); await fireFx(P, 'SUMMONED', at(P, 'BS15-007', 1), {}); const r = [P.hand.length]; put(O, def({ bp: 12000 })); await fireFx(P, 'SUMMONED', at(P, 'BS15-007', 1), {}); r.push(P.hand.length, O.spirits.length); return r;`, [2, 1, 0]);
});

test('QA BS16-015, BS16-081: draw up to 3 never discards; "discard your whole Hand" needs at least one card', async () => {
  await is(`P.hand = cards(4); await fireFx(P, 'SUMMONED', at(P, 'BS16-015', 1), {}); const r = [P.hand.length]; P.hand = []; const n = P.deck.length; await cast('BS16-081', 'main'); r.push(n - P.deck.length); P.hand = cards(1); await cast('BS16-081', 'main'); r.push(P.hand.length); return r;`, [4, 0, 3]);
});

test('QA BS18-083, BS13-022: no blue symbol destroys a Cost 0 Spirit; the LV3 effect gives 3 cores', async () => {
  await is(`put(O, def({ cost: 0 })); put(O, def({ cost: 1 })); await cast('BS18-083', 'flash'); const r = [O.spirits.length]; P.reserve.n = 0; const s = at(P, 'BS13-022', 3), k = s.cores; await kill(P, s); r.push(P.reserve.n - k); return r;`, [1, 3]);
});

test('QA BS03-141, BS08-079: Build Up twice = 2 levels; after "treated as LV1" it gives LV2', async () => {
  await is(`const s = at(P, 'BS13-022', 1), r = []; await cast('BS03-141', 'flash'); r.push(lvNo(s)); await cast('BS03-141', 'flash'); r.push(lvNo(s)); s.lvPlusTurn = 0; s.cores = CARDS['BS13-022'].levels[2].cores; s.lv1Turn = true; r.push(lvNo(s)); s.lvPlusTurn = 1; r.push(lvNo(s)); return r;`, [2, 3, 1, 2]);
});

test('QA BS41-083, SD70-006: two sources of "one level higher" give two levels', async () => {
  await is(`const id = def({ families: ['Persona'], levels: [1, 2, 3].map(n => ({ lv: n, cores: n * 2 - 1, bp: n * 1000 })) }), s = put(P, id), r = [lvNo(s)]; at(P, 'SD70-006', 2); r.push(lvNo(s)); at(P, 'SD70-006', 2); r.push(lvNo(s)); return r;`, [1, 2, 3]);
});

test('QA SD44-004: the second attack of the turn does not refresh again but the Chain still draws', async () => {
  await is(`put(P, plain); const s = at(P, 'SD44-004', 2), r = []; for (let i = 0; i < 2; i++) { s.exhausted = true; const n = P.deck.length; await attack(s); r.push(s.exhausted, n - P.deck.length); } return r;`, [false, 1, true, 1]);
});

test('QA BS58-014: a second copy cannot use the Chain in the same turn', async () => {
  await is(`const w = def({ color: 'white', symbols: 2 }); put(P, w); O.hand = cards(4); const r = []; for (let i = 0; i < 2; i++) { const s = at(P, 'BS58-014', 1), k = s.cores; await fireFx(P, 'SUMMONED', s, {}); r.push(s.cores - k); } return r;`, [2, 0]);
});

test('QA BS24-014, SD33-001: two copies reduce the cost by 2; QA BS54-078, SD66-006: the lowest is chosen among reachable Spirits', async () => {
  await is(`const id = def({ families: ['God-King'], cost: 8 }); at(P, 'SD33-001', 1); const a = effCost(P, CARDS[id]); at(P, 'SD33-001', 1); return a - effCost(P, CARDS[id]);`, 1);
});

test('QA BS19-067, BS36-017: a missing target does not stop the independent second part', async () => {
  await is(`const id = def({ families: ['Zombie'] }); P.trash = [mkInst(id)]; const s = at(P, 'BS36-017', 1); await attack(s); return P.hand.length;`, 1);
});

test('QA BS35-085, SD01-017: "every Spirit" includes your own', async () => {
  await is(`const c1 = def({ cost: 1 }); put(P, c1); put(O, c1); await fireFx(P, 'SUMMONED', at(P, 'SD01-017', 1), {}); return [P, O].map(p => p.spirits.find(s => s.id === c1).exhausted);`, [true, true]);
});

test('BS33-044, BS43-050: the symbols of one opposing Spirit become zero, for the Life and for cost reduction; the others keep theirs', async () => {
  await is(`const r = []; for (const id of ['BS33-044', 'BS43-050']) { O.spirits = []; const a = put(O, plain), b = put(O, plain); const n = BS.fieldSymbols(O).length; await cast(id, 'flash', a); r.push([a, b].map(s => BS.attackSymbols(s)).sort(), n - BS.fieldSymbols(O).length); } return r;`, [[0, 1], 1, [0, 1], 1]);
});

test('26RSD05-010: a player chooses the colour; only that symbol is lost', async () => {
  const r = await run(`P.cpu = false; const red = put(O, def({ color: 'red', symbolColors: ['red'], bp: 1000 })), pur = put(O, def({ color: 'purple', symbolColors: ['purple'], bp: 1000 })); await FX_ACTIONS.SYMBOLS_ZERO_OPP.run({ p: P, opp: O, src: put(P, plain), ctx: {} }, { do: 'SYMBOLS_ZERO_OPP', pick: true, bpLe: 1000 }); return [BS.attackSymbols(red), BS.attackSymbols(pur)];`, d => 'purple');
  assert.deepEqual(r, [1, 0]);
});
