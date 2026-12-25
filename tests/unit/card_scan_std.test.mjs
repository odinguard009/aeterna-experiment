// Detailed scan of every Standard card against the official Japanese text (docs/reports/card-scan-2026-12.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
const T = (name, code, want) => test(name, async () => assert.deepEqual(await run(code), want));

T('"via this Legacy, N or more <Team> cards": other cards do not count', `const r = [];
  for (const [id, team] of [['26RDB01-028', 'Green Wave'], ['26RDB01-X02', 'Red Stella']]) { const c = CARDS[id].effects.find(e => e.trigger === 'SUMMONED').if, s = mkInst(id), t = def({}), o = def({}); CARDS[t].text = CARDS[t].desc = '[Team: ' + team + ']';
    for (const L of [[t, t, t], [t, t, o], [o, o, o]]) { s.legacyCards = L; s.legacyN = L.length; r.push(!!fxIf(P, O, c, { selfInst: s })); } } return r;`, [true, false, false, true, false, false]);
T('26RBS03-028 / -031 look for the family, not a team', `return ['26RBS03-028', '26RBS03-031'].map(id => { const s = JSON.stringify(CARDS[id].effects); return [/"team":"Primeval/.test(s), /"family":"Primeval Floodragon"/.test(s)]; });`, [[false, true], [false, true]]);
T('[Song Run] once per turn is one limit for both cards; [Soul Awakening] for every copy', `const e = id => CARDS[id].effects.find(x => x.onceKey && x.onceKey.startsWith('kw-')), a = mkInst('26RDB01-043'), b = mkInst('26RDB01-045'), x = mkInst('26RBS03-X03'), y = mkInst('26RBS03-X03');
  const u = (i) => usedThisTurn(P, i, 0, e(i.id)), r = [u(a), u(b)]; markUsed(P, a, 0, e(a.id)); r.push(u(a), u(b), u(x)); markUsed(P, x, 0, e(x.id)); r.push(u(y)); G.turnNo += 2; r.push(u(b), u(y)); return r;`, [false, false, true, true, false, true, false, false]);
T('26RDB01-041 answers only while it attacks itself', `return CARDS['26RDB01-041'].effects.find(e => e.trigger === 'OPP_DIED').if.selfAttacking;`, true);
T('26RSD01-012: the Trash core comes back also when no Nexus was destroyed', `const s = put(P, def({ colors: ['red'], color: 'red' })); s.exhausted = true; O.nexus = []; P.trashCores.n = 2; const r0 = P.reserve.n;
  await runActions({ p: P, opp: O, src: mkInst('26RSD01-012'), ctx: {} }, CARDS['26RSD01-012'].magic.by.MAIN, 'MAIN'); return [P.reserve.n - r0, P.trashCores.n];`, [1, 1]);
T('"Then, B" does not wait for A', `const bad = []; for (const [id, d] of [['BS14-100', 'REFRESH_SPIRIT'], ['BS60-055', 'DRAW'], ['BS61-023', 'EXHAUST_OPP'], ['BS66-002', 'DRAW'], ['BS67-027', 'BP_TARGET'], ['BS70-001', 'DRAW'], ['BS70-003', 'DRAW']])
  { const c = CARDS[id], L = []; const w = o => { if (o && typeof o === 'object') { if (o.do === d) L.push(o); Object.values(o).forEach(w); } }; w(c.effects); w(c.magic); if (!L.length || L.some(a => a.if && a.if.prev === true)) bad.push(id); } return bad;`, []);
