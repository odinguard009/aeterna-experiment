// Auto Build (owner 2026-12-26): the engine part, packages/engine/src/core/04b-auto-deck.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';
const S = loadEngine({ format: 'standard', fixtures: true }), T = loadEngine({ format: 'eternal', fixtures: true }), C = T.CARDS;
for (const [E, f] of [[S, 'standard'], [T, 'eternal']]) E.__eval(`globalThis.POOL=(()=>{const it=adPoolSteps('${f}');let s=it.next();while(!s.done)s=it.next();return s.value})()`);
const build = (f, key, o = {}) => JSON.parse((f === 'standard' ? S : T).__eval(`JSON.stringify(autoDeck('${key}',Object.assign({format:'${f}',pool:globalThis.POOL},${JSON.stringify(o)})))`));
const count = (d, t) => Object.entries(d.cards).reduce((s, [id, n]) => s + (t(C[id], id) ? n : 0), 0), avg = d => count(d, () => true) && Object.entries(d.cards).reduce((s, [id, n]) => s + n * C[id].cost, 0) / count(d, () => true);
const role = (f, d, r) => count(d, (c, id) => (f === 'standard' ? S : T).__eval(`!!adFeat('${id}').roles['${r}']`));
const KEYS = { standard: ['26RBS02-X01', '26RBS01-X13', '26RCB01-X02', '26RSD12-X01', '26RBS02-087', '26RBS01-092'], eternal: ['BS74-038', 'BS75-042', 'BS69-023', 'BS71-053', 'CB30-X04', 'BS04-010', 'BS10-063', 'BS60-022', 'BS13-X01'] };

test('AD-01 every deck is legal, has 40 cards, three Key Cards and a reason for each card', () => {
  for (const f in KEYS) for (const k of KEYS[f]) {
    const d = build(f, k); assert.ok(d.ok, k + ' ' + d.notes); assert.equal(count(d, () => true), 40, k); assert.equal(d.cards[k], 3, k);
    for (const id in d.cards) { assert.ok(d.why[id] && d.why[id].length, id); if (id !== k) assert.ok(!C[id].partial && !C[id].token && !/^TRAIN/.test(id), 'a card that can not be used: ' + id); }
    assert.ok(d.name.length <= 24 && d.name.length > 2, d.name); for (const b in d.bars) assert.ok(d.bars[b] >= 5 && d.bars[b] <= 100);
  }
});
test('AD-02 the same request gives the same deck; Build Another gives a different one', () => {
  const a = build('standard', '26RBS02-X01'), b = build('standard', '26RBS02-X01'), c = build('standard', '26RBS02-X01', { seed: 2, avoid: [a.cards] });
  assert.deepEqual(a.cards, b.cards); assert.notDeepEqual(a.cards, c.cards); assert.ok(c.ok); const both = Object.keys(a.cards).filter(id => c.cards[id]).length; assert.ok(Object.keys(a.cards).length - both >= 2, 'at least two other cards');
});
test('AD-03 what the Key Card needs is in the deck: Mirage, Manifest, Brave and Contract Advent', () => {
  assert.ok(count(build('eternal', 'BS75-042'), c => c.name.includes('Contractor Indra')) >= 2);
  assert.ok(count(build('eternal', 'BS69-008'), c => c.name.includes('Contractor Gaia')) >= 2);
  assert.ok(count(build('eternal', 'BS10-063'), c => c.type === 'Spirit' && c.cost >= 5) >= 9);
  assert.ok(count(build('eternal', 'BS44-X03'), (c, id) => id !== 'BS44-X03' && c.families.includes('Blade Beast')) >= 6);
});
test('AD-04 each play style moves the deck its way', () => {
  for (const [f, k] of [['standard', '26RBS01-X13'], ['standard', '26RBS02-X01'], ['eternal', 'BS69-023']]) {
    const b = build(f, k), s = x => build(f, k, { prefs: { style: x } }), fast = s('fast'), big = s('big'), con = s('control'), def = s('defence');
    assert.ok(avg(fast) < avg(b) && avg(b) < avg(big), `${k} cost ${avg(fast)} ${avg(b)} ${avg(big)}`);
    assert.ok(role(f, con, 'removal') + role(f, con, 'stop') >= role(f, b, 'removal') + role(f, b, 'stop'), k); assert.ok(role(f, def, 'stop') + role(f, def, 'life') >= role(f, b, 'stop') + role(f, b, 'life'), k);
    for (const d of [fast, big, con, def]) assert.ok(d.ok);
  }
});
test('AD-05 more / less of a kind, curve, colours and families', () => {
  const k = 'BS69-023', b = build('eternal', k), kind = (d, t) => count(d, c => c.type === t), p = x => build('eternal', k, { prefs: x });
  assert.ok(kind(p({ magic: 1 }), 'Magic') > kind(b, 'Magic')); assert.ok(kind(p({ magic: -1 }), 'Magic') <= 3); assert.ok(kind(p({ nexus: 1 }), 'Nexus') > kind(b, 'Nexus')); assert.ok(kind(p({ nexus: -1 }), 'Nexus') <= 3);
  assert.ok(kind(p({ brave: 1 }), 'Brave') > kind(b, 'Brave')); assert.equal(kind(p({ brave: -1 }), 'Brave'), 0);
  assert.ok(avg(p({ curve: -1 })) < avg(b) && avg(b) < avg(p({ curve: 1 })));
  assert.equal(count(p({ colors: 'mono' }), c => !(c.colors || [c.symbol]).includes('green')), 0);
  const two = p({ colors: ['red'] }); assert.equal(count(two, c => !(c.colors || [c.symbol]).some(x => ['green', 'red'].includes(x))), 0);
  const fam = p({ families: ['Soldier'] }), n = d => count(d, c => (c.families || []).includes('Soldier')); assert.ok(n(fam) > n(b), `${n(fam)} ${n(b)}`);
  assert.equal(count(p({ size: 50 }), () => true), 50);
});
test('AD-06 cards you keep stay, cards you ban never come back, impossible wishes are named', () => {
  const k = '26RBS02-X01', b = build('standard', k), ban = Object.keys(b.cards).filter(x => x !== k).slice(0, 4), d = build('standard', k, { prefs: { lock: { '26RBS01-006': 2 }, ban } });
  assert.equal(d.cards['26RBS01-006'], 2); for (const x of ban) assert.ok(!d.cards[x], x); assert.ok(d.ok);
  const e = build('standard', k, { prefs: { lock: { 'BS69-023': 3 } } }); assert.ok(!e.cards['BS69-023'] && e.ok && e.notes.some(x => /not legal/.test(x)));
  assert.ok(build('standard', 'BS69-023').error); assert.ok(build('standard', 'no-such-card').error);
  const two = build('eternal', 'BS74-CX03', { prefs: { lock: { 'BS75-CX03': 3 } } }); assert.ok(two.ok && !two.cards['BS75-CX03'] && two.notes.some(x => /Contract/.test(x)));
});
test('AD-07 a damaged wish list falls back to the defaults', () => {
  assert.deepEqual(JSON.parse(S.__eval(`JSON.stringify(adPrefs({style:'__proto__x',colors:['pink'],families:'x',magic:9,size:1e9,lock:{nope:3},ban:7}))`)), JSON.parse(S.__eval('JSON.stringify(AD_PREFS())')));
  assert.deepEqual(JSON.parse(S.__eval('JSON.stringify(adPrefs(null))')), JSON.parse(S.__eval('JSON.stringify(AD_PREFS())')));
});

test('AD-08 every wish moves the deck the right way: more / less Nexus and Magic against no wish, and each picked colour is played', () => {
  for (const key of ['26RBS02-X16', '26RBS02-069', '26RBS02-X01', '26RBS02-X10']) {
    const of = (p, t) => { const d = build('standard', key, { prefs: p }); return [Object.entries(d.cards).reduce((a, [i, n]) => a + (C[i].type === t ? n : 0), 0), d.notes.length]; };
    for (const [w, t] of [['nexus', 'Nexus'], ['magic', 'Magic']]) { const b = of({}, t)[0], [hi, note] = of({ [w]: 1 }, t), lo = of({ [w]: -1 }, t)[0]; assert.ok(hi >= b && (hi > b || note || hi >= 9), `${key} more ${t}: ${b} -> ${hi}`); assert.ok(lo < b || lo <= 3, `${key} less ${t}: ${b} -> ${lo}`); }
  }
  const d = build('standard', '26RBS02-X01', { prefs: { colors: ['red', 'blue'] } }), n = Object.entries(d.cards).reduce((a, [i, k]) => a + ((C[i].colors || [C[i].symbol]).includes('blue') ? k : 0), 0); assert.ok(n >= 6, `blue cards: ${n}`); assert.ok(d.ok);
});
