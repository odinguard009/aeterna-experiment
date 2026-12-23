// Lane K batch 2026-12-23 #2: BSC45-016/017/073, BSC42-020, BS62-031, BS63-020.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
E.bindHost({ decide: async (kind, spec) => (spec && spec.buttons ? spec.buttons[0].value : true) });
const run = async body => JSON.parse(await E.__eval(`(async () => { const P = G.p.player, O = G.p.opponent; P.cpu = true; O.cpu = true;
  const named = n => Object.keys(CARDS).find(k => CARDS[k].name === n);
  const put = (p, id, cores) => { const x = mkInst(id); x.cores = cores; p[CARDS[id].type === 'Nexus' ? 'nexus' : 'spirits'].push(x); return x; };
  const leave = async (p, x) => { p.spirits = p.spirits.filter(y => y !== x); x.lostLv = lvIndex(x); p.trash.push(x); await fireFx(p, 'LEAVES', x, { subject: x, byOpp: true, byOppFx: true }); };   // the card has left the Field, as in play
  ${body} })()`));
const fresh = () => E.testSetup();
const vanilla = `const SP = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && CARDS[k].levels[0] && CARDS[k].levels[0].cores === 1);`;
const ULT = `const UL = Object.keys(CARDS).find(k => CARDS[k].type === 'Ultimate' && !(CARDS[k].effects || []).length) || Object.keys(CARDS).find(k => CARDS[k].type === 'Ultimate');`;

test('BSC45-016/017 True-Curse destroys an opposing Spirit or Ultimate on your turn only', async () => {
  for (const id of ['BSC45-016', 'BSC45-017']) for (const [turn, left] of [['player', 0], ['opponent', 1]]) for (const kind of ['SP', 'UL']) {
    fresh();
    const r = await run(`${vanilla} ${ULT} G.active = '${turn}'; const s = put(P, '${id}', 2); put(O, ${kind}, 5);
      await leave(P, s); return JSON.stringify(O.spirits.length);`);
    assert.equal(r, left, `${id} ${turn} ${kind}`);
  }
});
test('BSC45-073 deploys a Nexus from the Trash, and only a Nexus', async () => {
  for (const [nx, n] of [[true, 1], [false, 0]]) {
    fresh();
    const r = await run(`${vanilla} const s = put(P, 'BSC45-073', 1); const id = ${nx} ? Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus' && !(CARDS[k].effects || []).length) || Object.keys(CARDS).find(k => CARDS[k].type === 'Nexus') : SP;
      P.trash.push(mkInst(id)); await leave(P, s); return JSON.stringify(P.nexus.length);`);
    assert.equal(r, n);
  }
});
test('BSC42-020 sends one core, two when Life is three or less', async () => {
  for (const [life, n] of [[5, 1], [3, 2]]) {
    fresh();
    const r = await run(`${vanilla} P.life = ${life}; const s = put(P, 'BSC42-020', 1); put(O, SP, 4); const v = O.reserve.n;
      await fireFx(P, 'SUMMONED', s, {}); return JSON.stringify(O.reserve.n - v);`);
    assert.equal(r, n, 'life ' + life);
  }
});
test('BS62-031 heavy exhausts only with Lampo, takes Life only at six counters', async () => {
  for (const [lampo, n] of [[true, 2], [false, 0]]) {
    fresh();
    const r = await run(`${vanilla} const s = put(P, 'BS62-031', 1); ${lampo ? "put(P, named('The PartnerWolf Lampo'), 1);" : ''} put(O, SP, 1); put(O, SP, 1);
      await fireFx(P, 'SUMMONED', s, {}); return JSON.stringify([O.spirits.filter(x => x.heavy).length, s.cores]);`);
    assert.deepEqual(r, [n, 2], 'lampo ' + lampo);
  }
  for (const [count, n] of [[6, 1], [5, 0]]) {
    fresh();
    const r = await run(`const s = put(P, 'BS62-031', 4); P.count = ${count}; const l = O.life; await fireFx(P, 'ALLY_LIFE_HIT', s, { attacker: s }); return JSON.stringify(l - O.life);`);
    assert.equal(r, n, 'count ' + count);
  }
});
test('BS63-020 is safe with five cards in Hand, and its mill takes a core only for Blood Crystal', async () => {
  for (const [hand, safe] of [[5, true], [4, false]]) {
    fresh();
    const r = await run(`${vanilla} const s = put(P, 'BS63-020', 1); P.hand = Array.from({ length: ${hand} }, () => mkInst(SP)); return JSON.stringify(!!flagActive(P, 'NO_DESTROY_OPP', s));`);
    assert.equal(r, safe, 'hand ' + hand);
  }
  for (const [bc, n] of [[true, 1], [false, 0]]) {
    fresh();
    const r = await run(`${vanilla} const s = put(P, 'BS63-020', 2); put(O, SP, 3); P.deck.unshift(mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && (CARDS[k].families || []).includes('Blood Crystal') === ${bc})));
      const v = O.reserve.n; await fireFx(P, 'ATTACKS', s, {}); return JSON.stringify(O.reserve.n - v);`);
    assert.equal(r, n, 'blood crystal ' + bc);
  }
});
test('a leave by your own effect queues no LEAVES event, one by the opponent does', async () => {
  for (const [byOpp, n] of [[false, 0], [true, 1]]) {
    fresh();
    const r = await run(`const s = put(P, 'BSC45-016', 2); G.evQ = []; removeSpirit(P, s, 'destroyed', ${byOpp}); return JSON.stringify(G.evQ.filter(e => e.type === 'LEAVES').length);`);
    assert.equal(r, n, 'byOpp ' + byOpp);
  }
});
