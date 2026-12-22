// I5: behaviour tests for cards completed on 2026-12-22, written from the printed clause.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
/* runs `body` with P (the human: takes the first offered option) and O; helpers: any(pred) = a card id, put(side, id, cores) */
const run = async body => {
  E.testSetup();
  E.bindHost({ name: 't', view() {}, log() {}, hold() { return null; }, async decide(seat, d) {
    if (d.kind === 'choice') return (d.buttons.find(b => !b.hidden && !b.dis) || {}).value; return d.uids && d.uids.length ? d.uids[0] : null; } });
  return JSON.parse(await E.__eval(`(async function(){
    const P = G.p.player, O = G.p.opponent; P.cpu = false;
    const any = f => Object.keys(CARDS).find(k => CARDS[k].fxComplete !== false && !(CARDS[k].effects || []).length && f(CARDS[k]));
    const put = (s, id, cores) => { const x = mkInst(id); x.cores = cores || 1; s.spirits.push(x); return x; };
    const magic = async id => runActions({ p: P, opp: O, src: mkInst(id), ctx: {} }, CARDS[id].magic);
    ${body} })()`));
};

for (const [id, col] of [['BSC05-004', 'red'], ['BSC05-007', 'red'], ['P066', 'purple'], ['SD27-P066', 'blue']])
  test(`${id} is treated as ${col} in colour and symbol`, async () => {
    const r = await run(`const s = put(P, '${id}', 1); return JSON.stringify([alsoTreated(s, 'color').includes('${col}'), alsoTreated(s, 'symbol').includes('${col}')]);`);
    assert.deepEqual(r, [true, true]);
  });

test('BS03-129 refreshes three Spirits of the chosen family and no more', async () => {
  const r = await run(`const f = any(c => c.type === 'Spirit' && (c.families || []).length === 1);
    for (let i = 0; i < 4; i++) put(P, f, 1).exhausted = true; await magic('BS03-129'); return JSON.stringify(P.spirits.filter(s => s.exhausted).length);`);
  assert.equal(r, 1);
});
test('BSC19-047 destroys an opposing 10000 BP or less Spirit and returns the Destoroyah cards', async () => {
  const r = await run(`const low = any(c => c.type === 'Spirit' && c.levels.length && c.levels[0].bp <= 10000);
    const d = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].name.includes('Destoroyah'));
    put(O, low, 1); P.trash.push(mkInst(d), mkInst(low)); await magic('BSC19-047');
    return JSON.stringify([O.spirits.length, P.hand.map(x => CARDS[x.id].name.includes('Destoroyah')), P.trash.some(x => x.id === low)]);`);
  assert.deepEqual(r, [0, [true], true]);
});
test('BSC19-052 refreshes one white Spirit and every MechaGodzilla, not another red Spirit', async () => {
  const r = await run(`const white = any(c => c.type === 'Spirit' && c.symbol === 'white' && !c.name.includes('Godzilla') && !c.name.includes('Kiryu'));
    const red = any(c => c.type === 'Spirit' && c.symbol === 'red' && !c.name.includes('Godzilla'));
    const mg = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].name.includes('MechaGodzilla'));
    const a = put(P, white, 1), b = put(P, mg, 3), c = put(P, mg, 3), d = put(P, red, 1); for (const x of [a, b, c, d]) x.exhausted = true;
    await magic('BSC19-052'); return JSON.stringify([a, b, c, d].map(x => x.exhausted));`);
  assert.deepEqual(r, [false, false, false, true]);
});
test('SD36-001 (When Summoned) destroys a 5000 BP or less Spirit, not a bigger one', async () => {
  const body = big => `const t = any(c => c.type === 'Spirit' && c.levels.length && ${big ? 'c.levels[0].bp > 5000' : 'c.levels[0].bp <= 5000'});
    put(O, t, 1); const u = put(P, 'SD36-001', 9); await fireFx(P, 'SUMMONED', u, {}); return JSON.stringify(O.spirits.length);`;
  assert.equal(await run(body(false)), 0);
  assert.equal(await run(body(true)), 1);
});
for (const [id, name, fam] of [['BS49-061', 'Grandwalker Susanoo', 'blue'], ['BS51-047', 'Grandwalker Amaterasu', 'white'], ['BS49-002', 'Grandwalker Susanoo', 'red']])
  test(`${id} adds ${name} and a ${fam} Avatar or Celeste card`, async () => {
    const r = await run(`const g = Object.keys(CARDS).find(k => CARDS[k].name === '${name}');
      const a = Object.keys(CARDS).find(k => CARDS[k].symbol === '${fam}' && (CARDS[k].families || []).some(f => f === 'Avatar' || f === 'Celeste') && !CARDS[k].name.includes('Grandwalker'))
        || Object.keys(CARDS).find(k => CARDS[k].color === '${fam}' && (CARDS[k].families || []).some(f => f === 'Avatar' || f === 'Celeste'));
      P.deck = [mkInst(g), mkInst(a), mkInst('KF-01'), mkInst('KF-01')]; const s = put(P, '${id}', 3);
      await fireFx(P, 'SUMMONED', s, {}); return JSON.stringify([P.hand.length, P.hand.some(x => x.id === g)]);`);
    assert.deepEqual(r, [2, true]);
  });
for (const [id, name] of [['CB26-011', "Blue Rose's Bike"], ['CB26-021', 'Fire Emblem Car']])
  test(`${id} adds ${name} and discards the other two`, async () => {
    const r = await run(`const n = Object.keys(CARDS).find(k => CARDS[k].name === ${JSON.stringify(name)});
      P.deck = [mkInst(n), mkInst('KF-01'), mkInst('KF-01')]; const s = put(P, '${id}', 3); await fireFx(P, 'SUMMONED', s, {});
      return JSON.stringify([P.hand.map(x => CARDS[x.id].name), P.trash.length]);`);
    assert.deepEqual(r, [[name], 2]);
  });
test('BSC42-015 When Attacks is wired to Curse (wiring only; CURSE itself is tested elsewhere)', async () => {
  const r = await run(`const s = put(P, 'BSC42-015', 1); return JSON.stringify((CARDS[s.id].effects.find(e => e.trigger === 'ATTACKS') || {}).actions.map(a => a.do));`);
  assert.deepEqual(r, ['CURSE']);
});
test('BS34-023 (When Summoned) works at Lv1 and Lv2', async () => {
  for (const cores of [1, 3]) {
    const r = await run(`const t = any(c => c.type === 'Spirit' && c.cost <= 3 && c.levels.length); const o = put(O, t, 1); const s = put(P, 'BS34-023', ${cores});
      await fireFx(P, 'SUMMONED', s, {}); return JSON.stringify(o.exhausted);`);
    assert.equal(r, true, 'cores ' + cores);
  }
});
