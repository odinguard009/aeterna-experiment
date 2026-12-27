// v0.284.0: Brave, Soul State and leaving the Field as in the official Eternal manual (pages "special cards" and "Contract Cards", FAQ) and the official card Q&A.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
import { PRE } from './lib/card_pre.mjs';
const X = ` const BV = def({ type: 'Brave', color: 'red', colors: ['red'], symbol: 'red', cost: 4, brave: { bp: 3000, costGe: 1 }, levels: [{ lv: 1, cores: 1, bp: 3000 }] });
  const con = (o = {}) => def({ contract: true, ...o }), foe = async a => { G.fxBy = 'opponent'; const s = put(O, plain); G.fxSrc = s; await actRun({ p: O, opp: P, src: s, ctx: {} }, a); G.fxBy = null; G.fxSrc = null; await flushBursts(); removeFrom(O.spirits, s); };
  const f = (b, s, c) => +braveFits(mkInst(b), put(P, s, c)), where = x => ['spirits', 'nexus', 'soulState', 'trash', 'hand', 'deck', 'banished'].find(z => P[z].includes(x));`;
const T = (name, code, want, decide) => test(name, async () => { const got = await run(PRE + X + 'const r = []; ' + code + '; return r;', decide); assert.deepEqual(got, want, JSON.stringify(got)); });
const pick = label => d => { const b = (d.buttons || []).find(x => x.label === label); return b ? b.value : undefined; };

T('a combined Brave adds BP+, cost, colour and symbol; Lv and family stay',
  `clr(); const s = put(P, def({ color: 'blue', cost: 3, families: ['A'] })); combineBrave(P, mkInst(BV), s); r.push(ccost(CARDS[s.id], s), bpOf(s), attackSymbols(s), ccolors(CARDS[s.id], s).sort().join(), cfam(CARDS[s.id], s).join());`, [7, 5000, 2, 'blue,red', 'A']);
T('the Spirit leaves: the Brave stays when cores for its Lv1 are found in the Reserve or on the Field, in the state of the combined Spirit',
  `clr(); P.reserve.n = 0; const o = put(P, plain, 4), s = put(P, plain, 0), b = mkInst(BV); combineBrave(P, b, s); s.exhausted = true; removeSpirit(P, s, 'destroyed', true); await flushBursts(); r.push(where(b), b.exhausted, b.cores, o.cores);
   clr(); P.reserve.n = 0; const t = put(P, plain, 0), c = mkInst(BV); combineBrave(P, c, t); bounceCard(P, t, 'hand'); await flushBursts(); r.push(where(c));`, ['spirits', true, 1, 3, 'hand'], pick('Keep it'));
T('... or the player lets it go: the cores go back to the card they came from',
  `clr(); P.reserve.n = 0; const o = put(P, plain, 4), s = put(P, plain, 0), b = mkInst(BV); combineBrave(P, b, s); removeSpirit(P, s, 'destroyed', true); await flushBursts(); r.push(where(b), o.cores);`, ['trash', 4], pick('Let it go'));
T('separate: both cards keep the exhausted state (Q&A BS10-086); without cores for Lv1 the Brave goes to the Trash and is not destroyed',
  `clr(); P.reserve.n = 3; const s = put(P, plain), b = mkInst(BV); combineBrave(P, b, s); s.exhausted = true; separateBrave(P, s); r.push(s.exhausted, b.exhausted, b.cores);
   clr(); P.reserve.n = 0; const t = put(P, plain), c = mkInst(BV); combineBrave(P, c, t); r.push(canSeparate(P, t), separateToTrash(P, t, c), where(c), !!t.brave);`, [true, true, 1, false, true, 'trash', false]);
T('exchange: a Brave moves to another card or two change places at once; the condition counts; an exhausted side exhausts the other',
  `clr(); P.reserve.n = 0; const s = put(P, plain), t = put(P, plain), u = put(P, def({ cost: 0 })), a = mkInst(BV), b = mkInst(BV); combineBrave(P, a, s); r.push(exchangeTargets(P, s, a).includes(t), exchangeTargets(P, s, a).includes(u)); s.exhausted = true; exchangeBrave(P, s, a, t); r.push(t.brave === a, !!s.brave, t.exhausted, P.spirits.length);
   s.exhausted = t.exhausted = false; combineBrave(P, b, s); r.push(exchangeBrave(P, s, b, t, a), s.brave === a, t.brave === b);`, [true, false, true, false, true, 3, true, true, true]);
T('the printed combine conditions: family, Ultimate only / also, Grandwalker Nexus by family, colour and name',
  `clr(); r.push(f('BS72-056', fam('Martial')), f('BS72-056', plain), f('BS29-056', ult({ cost: 3 })), f('BS29-056', def({ cost: 3 })), f('BS29-055', ult({ cost: 3 })), f('BS29-055', def({ cost: 3 })), f('BS29-055', def({ cost: 2 })));
   r.push(f('BS48-074', gw('X')), f('BS48-074', nx()), f('BS48-073', gw('X')), f('BS48-073', gw('X', { families: ['Grandwalker', 'Hindida'] })), f('BS50-077', gw('X', { color: 'white', colors: ['white'], symbol: 'white' })), f('BS50-077', gw('X')), f('BS71-063', 'BS71-CX03'), f('BS71-063', gw('Other')));`, [1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0]);
T('every Brave with a printed condition has it as data; no Brave combines with everything',
  `const L = Object.keys(CARDS).filter(k => CARDS[k].type === 'Brave' && CARDS[k].brave && CARDS[k].brave.on); r.push(L.length > 800, L.filter(k => CARDS[k].brave.on.some(m => m.t !== 'N' && Object.keys(m).length < 2)).length);`, [true, 0]);
T('one Brave per card; BS74-067 is not counted on a blue-only "Contractor Nuadha"; both add cost',
  `clr(); const n = put(P, 'BS71-CX03', 2), a = mkInst('BS71-063'), b = mkInst('BS74-067'), c = mkInst('BS71-064'); combineBrave(P, a, n); r.push(braveFits(c, n), braveFits(b, n)); combineBrave(P, b, n); r.push(bravesOf(n).length, ccost(CARDS[n.id], n), braveFits(c, n)); dropBrave(n, a); r.push(n.brave === b, braveFits(c, n));`, [false, true, 2, 8, false, true, true]);
const LEAVE = `for (const [id, a] of [[con(), { do: 'DESTROY' }], [con(), { do: 'BOUNCE_OPP', kind: 'spirit', to: 'hand' }], [con(), { do: 'BOUNCE_OPP', kind: 'spirit', to: 'deckBottom' }], [con(), { do: 'OPP_CORES_TO_RESERVE', targets: 1, each: 5 }], ['BS71-CX03', { do: 'DESTROY', nexus: true }], ['BS74-CX03', { do: 'BOUNCE_OPP', kind: 'nexus', to: 'hand' }]]) { clr(); P.void = 0; const x = put(P, id, 3); await foe(a); r.push(where(x)); if (CARDS[id].type === 'Nexus') r.push(P.void); }`;
T('a Contract card that leaves because of the opponent, in any way, may enter Soul State: Spirit cores to the Reserve, Grandwalker cores to the Void', LEAVE, ['soulState', 'soulState', 'soulState', 'soulState', 'soulState', 3, 'soulState', 3]);
T('... and the player may let it go where it would have gone', LEAVE, ['trash', 'hand', 'deck', 'trash', 'trash', 3, 'hand', 3], d => { const b = (d.buttons || []).find(x => /^To the /.test(x.label || '')); return b ? b.value : undefined; });
T('own effects do not give Soul State; a normal card never enters it; the "after your Spirit is destroyed" Burst stays silent for it',
  `clr(); let x = put(P, con()); removeSpirit(P, x, 'destroyed', false); await flushBursts(); r.push(where(x)); clr(); x = put(P, plain); await foe({ do: 'DESTROY' }); r.push(where(x));
   for (const id of [con(), plain]) { clr(); P.burst = mkInst(def({ burst: { when: 'ALLY_DESTROYED', actions: [{ do: 'DRAW', n: 2 }] } })); put(P, id); await foe({ do: 'DESTROY' }); r.push(P.hand.length); }`, ['trash', 'trash', 0, 2]);
T('pre-advent cards go to the same place as the card above them; a Contract card among them may enter Soul State',
  `for (const [u, a] of [[plain, { do: 'BOUNCE_OPP', kind: 'spirit', to: 'hand' }], [plain, { do: 'BOUNCE_OPP', kind: 'spirit', to: 'deckBottom' }], [con(), { do: 'BOUNCE_OPP', kind: 'spirit', to: 'hand' }], [con(), { do: 'DESTROY' }]]) { clr(); const x = put(P, plain), y = mkInst(u); x.under = [y]; await foe(a); r.push(where(x) + ',' + where(y)); }`, ['hand,hand', 'deck,deck', 'hand,soulState', 'trash,soulState']);

T('Nuadha and Mitra decks: Core Charge counts Spirits only unless a type is named; Madea deploys a Nexus only; Musketeer also answers a battle; Paanch does not return an Ultimate; two cores may go to two Spirits',
  `const top = (...i) => { P.deck = i.map(x => mkInst(x)).concat(cards(5)); }; clr(); top('BS74-072', fam('Awakened Dragon', { cost: 3 }), fam('Awakened Dragon', { cost: 2 })); const n = put(P, 'BS74-CX03', 0); await fire('SUMMONED', n); r.push(n.cores);
   for (const t of ['Spirit', 'Nexus']) { clr(); P.reserve.n = 5; top(fam('Scalostle', { type: t, levels: [{ lv: 1, cores: 0, bp: 1000 }] })); await atk('BS72-050', 1); r.push(P.nexus.length + P.spirits.length - 1); }
   for (const b of [1, 0]) { clr(); const x = put(P, 'BS71-CX03', 2), m = at(P, 'BS71-057', 2); if (b) m.brave = mkInst('BS71-063'); m.exhausted = true; await fireFx(P, 'BATTLE_WIN', m, { subject: m, attacking: true }); await flushBursts(); r.push(x.cores, m.exhausted); m.exhausted = true; await fireFx(P, 'BATTLE_WIN', m, { subject: m, attacking: true }); r.push(x.cores, m.exhausted); }
   for (const o of [ult({ cost: 1 }), def({ cost: 1 })]) { clr(); put(O, o); await atk('BS74-043', 2); r.push(O.spirits.length); }`, [1, 0, 1, 3, false, 4, true, 2, true, 2, true, 1, 0]);
test('VOID_TO_CARD spread: the player places the cores one by one', async () => {
  let k = 0; const got = await run(PRE + X + "clr(); const a = put(P, plain), b = put(P, plain); await actRun({ p: P, opp: O, src: a, ctx: {} }, { do: 'VOID_TO_CARD', n: 2, to: 'anySpirit', spread: true }); return [a.cores, b.cores];", d => (d.uids && d.uids.length ? d.uids[k++ % d.uids.length] : undefined));
  assert.equal(got[0] + got[1], 4); assert.equal(k, 2, 'two choices');
});
