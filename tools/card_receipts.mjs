#!/usr/bin/env node
// Card receipts (owner 2026-12-26: "make sure every complete card has the right effect"): each effect of a card is really run in the engine and what changed is written down in plain words,
// next to the card text, so a reader compares the text with what HAPPENED, not with the effect data.
//   node tools/card_receipts.mjs ID [ID ...] | --file ids.txt | --random N [--seed S] [--out FILE]      output: build/receipts.md (git-ignored)
// Two boards: "full" holds Spirits, cards in the Hand / Trash / deck that fit every match the effect names; "bare" holds only the card (an effect with a condition should stay silent there).
import { loadEngine } from '../packages/engine/headless.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const E = loadEngine({ format: 'eternal', fixtures: true });
const jp = existsSync(arg('--text', 'x')) ? JSON.parse(readFileSync(arg('--text'), 'utf8')) : {};      // --text file.json {id: {textJp: [...]}}: the official text instead of the English one
const all = JSON.parse(await E.__eval(`JSON.stringify(Object.keys(CARDS).filter(k => CARDS[k].implemented && !CARDS[k].token && ((CARDS[k].effects || []).length || CARDS[k].burst || CARDS[k].magic)))`));
let ids = process.argv.slice(2).filter(x => all.includes(x));
if (arg('--file')) ids = readFileSync(arg('--file'), 'utf8').split(/\s+/).filter(x => all.includes(x));
if (arg('--random')) { let s = Number(arg('--seed', 1)); const p = all.slice(); while (ids.length < Number(arg('--random'))) { s = (s * 48271) % 2147483647; ids.push(p.splice(s % p.length, 1)[0]); } }

await E.__eval(`globalThis.__rc = (() => {
  const noFx = c => Object.assign({}, c, { effects: [], burst: undefined, implemented: true, brave: c.brave && {}, magic: undefined, handCost: undefined });
  const fits = (m, field) => { const L = Object.keys(CARDS).filter(k => !k.startsWith('RC-') && !CARDS[k].token && (!field || ['Spirit', 'Ultimate', 'Nexus'].includes(CARDS[k].type)) && (() => { try { return fxMatch(CARDS[k], m); } catch (e) { return false; } })());
    const k = L.find(x => CARDS[x].type === 'Spirit' && CARDS[x].cost >= 3) || L[0]; if (!k) return null; const id = 'RC-' + k; if (!CARDS[id]) CARDS[id] = Object.assign(noFx(CARDS[k]), { id }); return id; };
  const matches = e => { const out = []; const walk = (o, key) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(x => walk(x, key)); if (key && key !== 'from' && !o.do && !o.trigger && hasMatch(o)) out.push(o);
    for (const k in o) { if (/Name|NameAny$/.test(k) && k !== 'notName' && [].concat(o[k]).every(x => typeof x === 'string')) for (const n of [].concat(o[k])) out.push({ name: [n] }); else walk(o[k], k); } }; walk(e, ''); if (e.match && hasMatch(e.match)) out.push(e.match); return out; };
  const put = (p, id, lv) => { const x = mkInst(id), c = CARDS[id], l = (c.levels || [])[Math.min(lv, (c.levels || []).length) - 1]; x.cores = Math.max(1, l ? l.cores : 1); (c.type === 'Nexus' ? p.nexus : p.spirits).push(x); return x; };
  const snap = () => { const o = {}; for (const k of ['player', 'opponent']) { const p = G.p[k], w = k === 'player' ? 'own ' : 'opp ';
      for (const [n, v] of [['Life', p.life], ['Hand', p.hand.length], ['Deck', p.deck.length], ['Trash', p.trash.length], ['Removed', (p.removed || []).length], ['Reserve', p.reserve.n + (p.reserve.soul ? 1 : 0)], ['TrashCores', p.trashCores.n + (p.trashCores.soul ? 1 : 0)], ['Count', p.count || 0], ['Burst', p.burst ? 1 : 0], ['SoulState', (p.soulState || []).length]]) o[w + n] = v;
      for (const s of p.spirits.concat(p.nexus)) { const c = CARDS[s.id]; let sy = ''; try { sy = JSON.stringify(symbolsOf ? symbolsOf(s) : ''); } catch (e) { }
        o[w + c.type + ' ' + c.name + ' #' + s.uid] = [c.type === 'Nexus' ? '' : 'BP' + bpOf(s), 'LV' + lvNo(s), 'cores' + totalCores(s), s.exhausted ? 'EXHAUSTED' : 'ready', s.heavy ? 'HEAVY' : '', sy].filter(Boolean).join(' '); } } return o; };
  /* every field of both players: an effect that writes a log line but changes nothing at all is reported as NO STATE CHANGE */
  const deep = () => { const seen = new WeakSet(); return JSON.stringify([G.p, Object.fromEntries(Object.entries(G).filter(([k, v]) => !/^(history|log)$/.test(k) && (v == null || typeof v !== 'object')))], (k, v) => { if (v && typeof v === 'object') { if (seen.has(v)) return 0; seen.add(v); } return v instanceof Set ? [...v] : typeof v === 'function' ? 0 : v; }); };
  const diff = (a, b) => { const out = []; for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) if (a[k] !== b[k]) out.push(typeof a[k] === 'number' ? k + ' ' + a[k] + '>' + b[k] : a[k] == null ? '+' + k + ' (' + b[k] + ')' : b[k] == null ? '-' + k : k + ': ' + a[k] + ' > ' + b[k]); return out.map(x => x.replace(/ #\\w+/g, '')); };
  const self = ['SUMMONED', 'ATTACKS', 'BLOCKS', 'DESTROYED', 'LEAVES', 'BATTLE_WIN', 'EXHAUSTED_FX', 'BP_REACHED', 'ADVENT', 'MANIFEST', 'REFRESHED', 'TRIBUTED', 'ADVENT_SOURCE', 'NEXUS_EXHAUST'];
  return async (id, i, full) => {
    const card = CARDS[id], e = i === 'burst' || i === 'magic' ? card[i] : card.effects[i], P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = 'player'; G.turnNo = 5; const plain = fits({ cost: 3, type: 'Spirit', color: 'white', costGe: 3 });
    for (const p of [P, O]) { p.spirits = []; p.nexus = []; p.hand = []; p.trash = []; p.removed = []; p.burst = null; p.life = 4; p.count = full ? 9 : 0; p.void = 99; p.reserve.n = full ? 12 : 3; p.reserve.soul = true; p.trashCores.n = 5; p.trashCores.soul = false; p.deck = Array.from({ length: 25 }, () => mkInst(plain)); }
    const lv = e.lv ? Math.max(...e.lv) : 1, big = fits({ type: 'Spirit', costGe: 8 }), nx = fits({ type: 'Nexus' }), ult = fits({ type: 'Ultimate' }), mg = fits({ type: 'Magic' }), cheap = fits({ type: 'Spirit', costLe: 2 });
    let me = null; if (['Spirit', 'Ultimate', 'Nexus', 'Brave'].includes(card.type) && i !== 'burst') { if (e.braved && card.type === 'Brave') { me = put(P, big, 3); me.brave = mkInst(id); if (e.braveSide) me.braveSide = e.braveSide; me.exhausted = /ATTACK|WIN|LIFE_HIT|END_STEP/.test(e.trigger); } else if (e.zone === 'hand') { me = mkInst(id); P.hand.push(me); } else if (e.zone === 'mirage') { me = mkInst(id); P.mirage = me; me.mirage = true; } else { me = put(P, id, lv); if (e.braved) me.brave = mkInst(Object.keys(CARDS).find(k => CARDS[k].type === 'Brave' && CARDS[k].brave && !(CARDS[k].effects || []).length)); } }
    if (e.zone === 'field') { me = mkInst(id); (P.fieldMag = P.fieldMag || []).push(me); }
    let subj = null; const foes = [cheap, plain, big].map(k => put(O, k, 1)); foes[2].exhausted = true; foes[1].cores = 4;
    if (full) { put(O, ult, 1); put(O, nx, 1).cores = 3; O.hand = [plain, mg, big].map(k => mkInst(k)); O.trash = [plain, mg, big].map(k => mkInst(k)); O.burst = mkInst(mg);
      for (const m of matches(e)) { const k = fits(m), f = fits(m, true); if (f) { const a = put(P, f, 3); subj = subj || (e.match && fxMatch(CARDS[f], e.match) ? a : null); put(P, f, 1); } if (k) { P.hand.push(mkInst(k)); P.trash.push(mkInst(k)); P.trash.push(mkInst(k)); P.deck.splice(1, 0, mkInst(k)); } }
      put(P, big, 1); P.hand.push(mkInst(plain), mkInst(plain)); P.trash.push(mkInst(plain), mkInst(mg)); }
    if (!subj) subj = put(P, plain, 1);
    const t = e.trigger || '', opp = /^OPP_/.test(t), atk = /ATTACK|BLOCK|BATTLE|DESTROY|DIED|LIFE_HIT/.test(t); G.step = STEPS.indexOf(atk || (e.if && e.if.attackStep) || (e.timing || []).includes('ATTACK') ? 'ATTACK' : t === 'END_STEP' ? 'END' : 'MAIN');
    if (/^OPP_(START|END|ATTACK)|BLOCKS$|OWN_LIFE_HIT|LIFE_GUARD/.test(t)) G.active = 'opponent';
    if (t === 'STATIC') { const h = P.hand.map(x => [CARDS[x.id].name, effCost(P, CARDS[x.id])]); G.step = STEPS.indexOf(e.if && e.if.attackStep ? 'ATTACK' : 'MAIN'); const b = snap(); const keep = card.effects; card.effects = keep.filter((_, j) => j !== i); const a = snap(), c0 = P.hand.map(x => effCost(P, CARDS[x.id])); card.effects = keep; return { diff: diff(a, b).concat(h.filter((x, j) => x[1] !== c0[j]).map((x, j) => 'cost of ' + x[0] + ' in Hand ' + c0[j] + '>' + x[1])), log: [] }; }
    if (t === 'ATTACKS' && me) me.exhausted = true; if (subj && !/ATTACK|BLOCK/.test(t)) subj.exhausted = true; const a = snap(), d0 = deep(), n0 = G.history.length;
    if (i === 'magic') { const m = mkInst(id); P.hand.push(m); const T = (e.timing || ['MAIN'])[0]; if (T === 'FLASH') G.step = STEPS.indexOf('ATTACK'); await castMagic(P, { inst: m, target: T === 'FLASH' ? subj : null, plan: null, ctx: T === 'FLASH' ? 'flash' : 'main', free: true }); }
    else if (i === 'burst') { P.burst = mkInst(id); G.active = 'opponent'; G.step = STEPS.indexOf('ATTACK'); await maybeBurst(P, e.when, { attacker: foes[1], subject: foes[1], byOpp: true }); }
    else if (t === 'ACTIVATE') { const T = (e.timing || ['MAIN'])[0]; if (T === 'FLASH') G.step = STEPS.indexOf('ATTACK'); const ok = activatable(P, me, T).some(x => x.idx === i); if (!ok) return { diff: [], log: ['(not usable here)'] }; await activateFx(P, me, i); }
    else if (t === 'DESTROYED' && card.type === 'Nexus') { G.fxBy = 'opponent'; await FX_ACTIONS.DESTROY.run({ p: O, opp: P, src: foes[0], ctx: {} }, { do: 'DESTROY', nexus: true }); await flushBursts(); G.fxBy = null; }
    else if (/^(DESTROYED|LEAVES|ALLY_DIED|ALLY_LEAVES|ALLY_LOST)$/.test(t)) { G.fxBy = 'opponent'; removeSpirit(P, self.includes(t) ? me : subj, 'destroyed', true); await flushBursts(); G.fxBy = null; }
    else { const by = /DESTROYED|LEAVES|DIED|LOST|LIFE_HIT/.test(t); if (by) G.fxBy = 'opponent'; const x = opp ? foes[1] : subj, own = self.includes(t); if (/ATTACKS$/.test(t)) G.attacker = own ? me : x; if (own && t === 'ATTACKS') me.exhausted = true; if (t === 'BLOCKS') G.attacker = foes[1];
      await fireFx(P, t, own ? me : null, { attacker: G.attacker || foes[1], blocker: own ? me : foes[1], subject: x, byOpp: by, target: foes[1], destroyed: foes[1] }); G.fxBy = null; }
    return { same: d0 === deep(), diff: diff(a, snap()), log: G.history.slice(n0).map(x => String(x).replace(/<[^>]+>/g, '')).filter(x => !/^Effect · Sim|\\]: |: \\[(When|Your|Activate)/.test(x) || /skipped/.test(x)).map(x => x.replace(/^Effect · /, '').split(CARDS[id].name).join('~').replace(/Sim A/g, 'own').replace(/Sim B/g, 'opp')).slice(0, 14) }; };
})()`);
const one = async (id, i, full) => { E.testSetup(); E.bindHost({ name: 'receipts', view() {}, log() {}, async decide(seat, d) { return E.cpuAnswer(seat, JSON.parse(JSON.stringify(d))); } });
  try { return JSON.parse(await Promise.race([E.__eval(`globalThis.__rc(${JSON.stringify(id)}, ${JSON.stringify(i)}, ${full}).then(x => JSON.stringify(x))`), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000))])); } catch (x) { return { diff: [], log: ['ERROR ' + String((x && x.message) || x).slice(0, 200)] }; } };
const out = []; let silent = 0, err = 0;
for (const id of ids) {
  const c = JSON.parse(await E.__eval(`JSON.stringify({ n: CARDS[${JSON.stringify(id)}].name, t: CARDS[${JSON.stringify(id)}].type, x: CARDS[${JSON.stringify(id)}].desc || CARDS[${JSON.stringify(id)}].text, e: (CARDS[${JSON.stringify(id)}].effects || []).map(e => [e.trigger + (e.flag ? ':' + e.flag : ''), e.lv, e.zone]), m: !!CARDS[${JSON.stringify(id)}].magic, b: !!CARDS[${JSON.stringify(id)}].burst })`));
  const j = jp[id] || {}; out.push(`## ${id} ${c.n} (${c.t})`, `TEXT: ${[].concat(j.textJp || c.x || '').join(' ')}`);
  const fired = new Set();      // effects with the same trigger answer together: one receipt for all of them
  for (const i of c.e.map((_, k) => k).filter(k => { const q = /^(STATIC|ACTIVATE)/.test(c.e[k][0]) ? k : c.e[k][0] + c.e[k][2]; if (fired.has(q)) return false; fired.add(q); return true; }).concat(c.m ? ['magic'] : [], c.b ? ['burst'] : [])) {
    const f = await one(id, i, true), b = await one(id, i, false), head = typeof i === 'number' ? `${c.e[i][0]} ${c.e[i][1] ? 'LV' + c.e[i][1].join('/') : ''}` : i.toUpperCase();
    if (!f.diff.length) silent++; if (f.log.concat(b.log).some(x => /^ERROR/.test(x))) err++;
    out.push(`- ${head} | FULL: ${f.diff.join('; ') || 'nothing'}${f.log.length ? ' | log: ' + f.log.join(' / ') : ''}${f.same && f.log.length ? ' | NO STATE CHANGE' : ''}`, `  BARE: ${b.diff.join('; ') || 'nothing'}`);
  }
  out.push('');
}
writeFileSync(arg('--out', 'build/receipts.md'), out.join('\n'));
console.log(`${ids.length} cards, ${out.filter(x => x.startsWith('- ')).length} effects; ${silent} changed nothing on the full board, ${err} errors -> build/receipts.md`);
process.exit(0);
