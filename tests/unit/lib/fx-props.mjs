// K2 (v0.69.2) generated tests per compiled action: one quiet board per action of a shipped card, built from the action JSON alone.
// Each generator states the property its sentence promises (e.g. DESTROY bpLe N: an opposing Spirit at N BP is destroyed, one at
// N+1000 is not), so a promoted card needs no hand-written test unless its effect is new. Unknown keys or shapes are not guessed:
// caseFor() returns { skip: '<shape>' } and the test lists them, so coverage grows only where a generator exists.
// Boards use synthetic fixtures (fixtureCards()), never pack cards, so a card data change cannot break a generator.

export const FIX_PREFIX = 'FXP-';
const sid = (cost, bp) => `${FIX_PREFIX}S${cost}-${bp}`;        // vanilla red Spirit, LV1 at 1 core
const nid = cost => `${FIX_PREFIX}N${cost}`;                     // vanilla red Nexus
const FILL = `${FIX_PREFIX}F`;                                   // filler for decks

/** Keys that never change what an action does on a board (the trigger gate `if` is tested with the trigger, not the action). */
const IGNORED = new Set(['do', 'if', 'may']);      // may: the CPU always takes it

/** The shape key of an action: its verb plus its sorted keys, e.g. "DESTROY{bpLe,thenDraw}". */
export function shapeOf(a) { return `${a.do}{${Object.keys(a).filter(k => !IGNORED.has(k)).sort().join(',')}}`; }

const only = (a, allowed) => Object.keys(a).every(k => IGNORED.has(k) || allowed.includes(k));
const J = v => JSON.stringify(v);

/* Board helpers available to every body (evaluated in the page):
   P / O players (P.cpu so targets are chosen without a dialog), sp(id, q, cores), nx(id, q), dk(id, q), src (the card under test,
   placed on the field only when the action needs it), run(src, action, ctx) -> ctx after BS.runActions. A = the action the property is about, RA = the action run (equal, except in the mutation check). A body returns '' or an error. */
export const PRE = `BS.testSetup(); BS.SETTINGS.speed = 'instant'; const G = BS.G, P = G.p.player, O = G.p.opponent;
  P.cpu = true; O.cpu = true; for (const q of [P, O]) { q.spirits = []; q.nexus = []; q.soulState = []; q.burst = null; q.mirage = null; q.count = 0; q.revealed = []; q.trash = []; q.hand = []; q.deck = []; q.removed = []; q.reserve.n = 10; q.reserve.soul = false; q.tokens = {}; q.onceUsed = {}; q.life = 3; }
  const sp = (id, q = P, n = 1) => { const i = BS.mkInst(id); i.cores = n; q.spirits.push(i); return i; }, nx = (id, q = P) => { const i = BS.mkInst(id); i.cores = 0; q.nexus.push(i); return i; }, dk = (id, q = P) => { const i = BS.mkInst(id); q.deck.push(i); return i; };
  const place = id => { const k = BS.CARDS[id]; if (k.type === 'Nexus') return nx(id); const lv = (k.levels || [])[0]; return sp(id, P, Math.max(1, (lv && lv.cores) || 1)); };
  const run = async (src, a, ctx = {}) => { await BS.runActions({ p: P, opp: O, src, ctx }, { actions: [a] }); return ctx; };
  const gone = (t, q = O) => !q.spirits.includes(t) && !q.nexus.includes(t);`;

/* A fixture that matches a simple `match` (family / type / costLe / color): its id is derived from the match, so one card per match. */
const MATCH_KEYS = ['family', 'type', 'costLe', 'color', 'team', 'typeAny', 'keyword'];      // v265 keyword: the fixture card carries keywords:[kw]
const okMatch = m => m && Object.keys(m).every(k => MATCH_KEYS.includes(k)) && (!m.typeAny || m.typeAny.includes('Spirit')) && (!m.type || m.type === 'Spirit' || m.type === 'Nexus') && (!m.family || m.family.length > 0);
const mid = m => `${FIX_PREFIX}M-` + [...JSON.stringify(m)].reduce((h, ch) => (Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0), 2166136261).toString(36);
const fillMatches = m => !m.team && !m.keyword && (!m.family || m.family.includes('FXP')) && (!m.type || m.type === 'Spirit') && (m.costLe == null || m.costLe >= 1) && (!m.color || m.color === 'red');
function matchCard(m) {
  const type = m.type || 'Spirit', id = mid(m);
  return { id, name: id, type, color: [].concat(m.color || 'red')[0], cost: m.costLe != null ? m.costLe : 3, symbols: 1, levels: type === 'Nexus' ? [{ cores: 0 }] : [{ cores: 1, bp: 2000 }], families: m.family ? [m.family[0]] : ['FXM'], ...(m.team || m.keyword ? { desc: `${m.team ? `[Team: ${m.team}] ` : ''}${m.keyword ? `${m.keyword.replace(/^~/, '')} (fixture)` : ''}` } : {}) };      // parseCard drops keywords: cardHasKeyword reads "Kw (" from the text
}

/** Builds the fixture cards the cases need (import once with BS.importCards). */
export function fixtureCards(cases) {
  const need = new Map([[FILL, { id: FILL, name: FILL, type: 'Spirit', color: 'red', cost: 1, symbols: 1, levels: [{ cores: 1, bp: 1000 }], families: ['FXP'] }]]);
  for (const c of cases) for (const f of c.fix || []) {
    if (f.m) need.set(mid(f.m), matchCard(f.m));
    else if (f.n != null) need.set(nid(f.n), { id: nid(f.n), name: nid(f.n), type: 'Nexus', color: 'red', cost: f.n, symbols: 1, levels: [{ cores: 0 }], families: ['FXP'] });
    else need.set(sid(f.cost, f.bp), { id: sid(f.cost, f.bp), name: sid(f.cost, f.bp), type: 'Spirit', color: 'red', cost: f.cost, symbols: 1, levels: [{ cores: 1, bp: f.bp }], families: ['FXP'] });
  }
  return [...need.values()];
}

// One body per property; `A` is the action JSON as a literal, `S` the source card id.
function destroyCase(card, a) {
  if (a.ultimate) return only(a, ['ultimate']) && { body: `const before = O.spirits.length; await run(src, RA); return O.spirits.length === before ? '' : 'a non-Ultimate Spirit was destroyed by an Ultimate-only clause';` };      // v242 no Ultimate fixture: nothing may be destroyed
  if (!only(a, ['bpLe', 'costLe', 'coresLe', 'costLeSelf', 'nexus', 'costRank', 'exhaustedOnly', 'thenDraw', 'noFx', 'bpPer', 'costPerOwn'])) return null;      // bpPer: no own keyword Spirit in the fixture, so the plain bpLe bound holds
  if (a.costLe >= 30) return null;      // "any opposing Spirit": no card costs more
  const bounds = ['bpLe', 'costLe', 'coresLe', 'costLeSelf', 'nexus', 'costRank'].filter(k => a[k] != null);
  if (bounds.length !== 1) return null;
  const k = bounds[0], ex = a.exhaustedOnly ? 'true' : 'false', draw = a.thenDraw || 0;
  const fin = `if (${draw} && P.hand.length !== ${draw}) return 'thenDraw: hand ' + P.hand.length;`;
  if (k === 'nexus') return { fix: [{ n: 2 }], body: `const t = nx(${J(nid(2))}, O); for (let j = 0; j < 4; j++) dk(${J(FILL)});
      await run(src, RA); if (!gone(t)) return 'the opposing Nexus is still there'; if (!O.trash.includes(t)) return 'the Nexus is not in the Trash'; ${fin} return '';` };
  if (k === 'costRank') return { fix: [{ cost: 2, bp: 3000 }, { cost: 5, bp: 3000 }], body: `const lo = sp(${J(sid(2, 3000))}, O), hi = sp(${J(sid(5, 3000))}, O); for (let j = 0; j < 4; j++) dk(${J(FILL)});
      if (${ex}) { lo.exhausted = true; hi.exhausted = true; }
      await run(src, RA); const want = A.costRank === 'lowest' ? lo : hi, keep = want === lo ? hi : lo;
      if (!gone(want)) return 'the ' + A.costRank + ' cost Spirit survived'; if (gone(keep)) return 'the other Spirit was destroyed too'; ${fin} return '';` };
  // bound -> (at, over) fixtures
  let at, over, cores = 1;
  if (k === 'bpLe') { at = { cost: 3, bp: a.bpLe }; over = { cost: 3, bp: a.bpLe + 1000 }; }
  else if (k === 'costLe') { at = { cost: a.costLe, bp: 3000 }; over = { cost: a.costLe + 1, bp: 3000 }; }
  else if (k === 'costLeSelf') { const c0 = card.cost; if (!Number.isInteger(c0)) return null; at = { cost: c0, bp: 3000 }; over = { cost: c0 + 1, bp: 3000 }; }
  else { if (a.coresLe < 1) return null; at = { cost: 3, bp: 3000 }; over = at; cores = a.coresLe; }
  const overCores = k === 'coresLe' ? a.coresLe + 1 : 1;
  return { fix: [at, over], body: `for (let j = 0; j < 4; j++) dk(${J(FILL)});
      let t = sp(${J(sid(at.cost, at.bp))}, O, ${cores}); if (${ex}) t.exhausted = true;
      let ctx = await run(src, RA); if (!gone(t)) return 'a target at the bound (${k} ' + ${J(String(a[k] === true ? card.cost : a[k]))} + ') survived'; if (!O.trash.includes(t)) return 'the target is not in the Trash'; ${fin}
      ${PRE_RESET}
      t = sp(${J(sid(over.cost, over.bp))}, O, ${overCores}); if (${ex}) t.exhausted = true;
      ctx = await run(src, RA); if (gone(t)) return 'a target one step over the bound was destroyed'; if (ctx.did !== false) return 'no target, but the action reports done';
      if (${ex}) { ${PRE_RESET} t = sp(${J(sid(at.cost, at.bp))}, O, ${cores}); await run(src, RA); if (gone(t)) return 'exhaustedOnly: a ready target was destroyed'; }
      return '';` };
}
// clears both fields between two boards inside one body
const PRE_RESET = `for (const q of [P, O]) { q.spirits = q.spirits.filter(x => x === src); q.nexus = q.nexus.filter(x => x === src); q.trash = []; q.hand = []; q.deck = []; } for (let j = 0; j < 4; j++) dk(${J(FILL)});`;

function exhaustCase(a, heavy) {
  if (!heavy && a.lv != null && only(a, ['n', 'lv']) && a.n === 1) return { fix: [], body: `const cs = Object.values(BS.CARDS).filter(c => c.type === 'Spirit' && c.levels && c.levels.length >= 3 && c.levels[0].cores < c.levels[1].cores && c.levels[1].cores < c.levels[2].cores);
      if (!cs.length) return ''; const c = cs[0], hit = sp(c.id, O, c.levels[A.lv - 1].cores), miss = sp(c.id, O, c.levels[A.lv % 3].cores);
      await run(src, RA); if (!hit.exhausted) return 'the target of the chosen level was not exhausted'; return miss.exhausted ? 'a Spirit of another level was exhausted' : '';` };
  if (!only(a, heavy ? ['n', 'exhaustedOnly'] : ['n', 'costLe', 'oppChooses'])) return null;
  const c0 = a.costLe != null ? a.costLe : 3, flag = heavy ? 'heavy' : 'exhausted';
  const fix = [{ cost: c0, bp: 3000 }].concat(a.costLe != null ? [{ cost: c0 + 1, bp: 9000 }] : []);
  return { fix, body: `const L = []; for (let j = 0; j < A.n + 1; j++) L.push(sp(${J(sid(c0, 3000))}, O));
      const big = ${a.costLe != null ? `sp(${J(sid(c0 + 1, 9000))}, O)` : 'null'};
      ${a.exhaustedOnly ? 'L.forEach(t => { t.exhausted = true; });' : ''}
      await run(src, RA); const k = L.filter(t => t.${flag}).length;
      if (k !== A.n) return '${flag} ' + k + ' of ' + (A.n + 1) + ' matching Spirits, want ' + A.n;
      if (big && big.${flag}) return 'a Spirit over the cost bound was ${flag}';
      ${heavy ? '' : "if (O.spirits.some(t => t.heavy)) return 'a plain exhaust gave Heavy Exhaust';"} return '';` };
}

function bounceCase(a) {
  if (a.all) return only(a, ['all', 'kind', 'to', 'bpLe']) && a.kind === 'spirit' && { fix: [{ cost: 3, bp: a.bpLe }, { cost: 3, bp: a.bpLe + 1000 }], body: `const a1 = sp(${J(sid(3, a.bpLe))}, O), a2 = sp(${J(sid(3, a.bpLe))}, O), big = sp(${J(sid(3, a.bpLe + 1000))}, O); await run(src, RA); return gone(a1) && gone(a2) && !gone(big) && O.hand.includes(a1) && O.hand.includes(a2) ? '' : 'BOUNCE all: wrong set returned';` };      // v242
  if (a.match) {      // v255 match: only an opposing Spirit that matches is returned
    if (!only(a, ['kind', 'to', 'match']) || a.kind !== 'spirit' || !['hand', 'deckBottom'].includes(a.to)) return null;
    return { fix: [], body: `const yes = Object.values(BS.CARDS).find(c => c.type === 'Spirit' && fxMatch(c, A.match)), no = Object.values(BS.CARDS).find(c => c.type === 'Spirit' && !fxMatch(c, A.match)); if (!yes || !no) return '';
      for (let j = 0; j < 3; j++) dk(${J(FILL)}, O);
      const t = sp(yes.id, O), u = sp(no.id, O); await run(src, RA); if (!gone(t)) return 'the matching target is still on the field'; return gone(u) ? 'a non-matching target was returned' : '';` };
  }
  if (!only(a, ['kind', 'to', 'bpLe', 'costLe', 'exhaustedOnly', 'n', 'refreshedOnly'])) return null;
  if (!['spirit', 'nexus', 'any'].includes(a.kind) || !['hand', 'deckBottom'].includes(a.to)) return null;
  const nexus = a.kind === 'nexus', cost = a.costLe != null ? a.costLe : 3, bp = a.bpLe != null ? a.bpLe : 3000, ex = a.exhaustedOnly ? 'true' : 'false';
  const at = nexus ? { n: cost } : { cost, bp };
  const over = a.costLe != null ? (nexus ? { n: cost + 1 } : { cost: cost + 1, bp }) : a.bpLe != null ? { cost, bp: bp + 1000 } : null;
  const mk = f => f.n != null ? `nx(${J(nid(f.n))}, O)` : `sp(${J(sid(f.cost, f.bp))}, O)`;
  const k = a.n || 1, where = a.to === 'hand' ? `O.hand.includes(t)` : `O.deck.slice(-${k}).includes(t)`;
  return { fix: [at].concat(over ? [over] : []), body: `for (let j = 0; j < 3; j++) dk(${J(FILL)}, O);
      let t = ${mk(at)}; if (${ex}) t.exhausted = true; const xs = []; for (let j = 1; j < ${k}; j++) xs.push(${mk(at)}); if (${ex}) xs.forEach(x => { x.exhausted = true; });
      let ctx = await run(src, RA); if (!gone(t) || xs.some(x => !gone(x))) return 'a matching target is still on the field'; if (!(${where})) return 'the target did not go to ${a.to}';
      ${over ? `${PRE_RESET} t = ${mk(over)}; if (${ex}) t.exhausted = true; ctx = await run(src, RA); if (gone(t)) return 'a target over the bound was returned';` : ''}
      if (${ex}) { ${PRE_RESET} t = ${mk(at)}; await run(src, RA); if (gone(t)) return 'exhaustedOnly: a ready target was returned'; }
      return '';` };
}

function bpMinusCase(a) {
  if (a.perTrash != null) {      // v196 "for each <match> card in your Trash, this BP- decreases n further"
    if (!only(a, ['n', 'zeroDestroy', 'perTrash']) || !a.perTrash || !a.perTrash.match) return null;
    return { fix: [{ cost: 3, bp: 15000 }], body: `const cand = Object.values(BS.CARDS).find(c => fxMatch(c, A.perTrash.match)); if (!cand) return '';
      P.trash.push(BS.mkInst(cand.id), BS.mkInst(cand.id)); const t = sp(${J(sid(3, 15000))}, O);
      await run(src, RA); const want = 15000 - (A.n + 2 * A.perTrash.n); return BS.bpOf(t) === want ? '' : 'BP ' + BS.bpOf(t) + ', want ' + want;` };
  }
  if (!only(a, ['n', 'zeroDestroy', 'zeroBottom', 'nPer', 'nLegacy'])) return null;
  return { fix: [{ cost: 3, bp: a.n + 1000 }, { cost: 3, bp: a.n }], body: `let t = sp(${J(sid(3, a.n + 1000))}, O);
      await run(src, RA); if (BS.bpOf(t) !== 1000) return 'BP after -' + A.n + ' is ' + BS.bpOf(t) + ', want 1000'; if (gone(t)) return 'a Spirit with BP left was destroyed';
      ${PRE_RESET} t = sp(${J(sid(3, a.n))}, O); await run(src, RA);
      if ((A.zeroDestroy || A.zeroBottom) && !gone(t)) return 'zeroDestroy: a Spirit at 0 BP survived';
      if (!A.zeroDestroy && !A.zeroBottom && gone(t)) return 'a Spirit at 0 BP was destroyed without a destroy clause (Eternal FAQ p. 68)';
      return '';` };
}

function simple(card, a) {
  const spirit = card.type === 'Spirit';
  switch (a.do) {
    case 'MILL_OPP': return only(a, ['n']) && { body: `for (let j = 0; j < A.n + 2; j++) dk(${J(FILL)}, O); await run(src, RA); return O.deck.length === 2 && O.trash.length === A.n ? '' : 'deck ' + O.deck.length + ', trash ' + O.trash.length;` };      // v584 sweep: "discard N cards from the opposing decktop"
    case 'DRAW_TO': return only(a, ['n']) && { body: `for (let j = 0; j < A.n + 2; j++) dk(${J(FILL)}); P.hand.push(BS.mkInst(${J(FILL)})); await run(src, RA); const h1 = P.hand.length; await run(src, RA); return h1 === A.n && P.hand.length === A.n && P.deck.length === 3 ? '' : 'hand ' + h1 + ' then ' + P.hand.length + ', deck ' + P.deck.length;` };      // draws up to N in Hand, and nothing more once there
    case 'BP_SET': return only(a, ['n']) && { body: `const t = sp(${J(FILL)}, O), b0 = BS.bpOf(t); await run(src, RA); const b1 = BS.bpOf(t); G.turnNo++; return b1 === A.n && BS.bpOf(t) === b0 ? '' : 'BP ' + b1 + ' then ' + BS.bpOf(t) + ' (printed ' + b0 + ')';` };      // v584: N BP this turn only
    case 'OPP_CARD_LOCK_TURN': return only(a, ['color', 'notColor']) && { body: `const k = BS.CARDS[${J(FILL)}], cols = k.colors && k.colors.length ? k.colors : [k.symbol], hit = A.notColor ? !cols.includes(A.notColor) : cols.includes(A.color); const ok0 = BS.summonOK(O, k); await run(src, RA); const ok1 = BS.summonOK(O, k), me = BS.summonOK(P, k); G.turnNo++; return ok0 && ok1 === !hit && me && BS.summonOK(O, k) ? '' : 'before ' + ok0 + ', locked turn ' + ok1 + ' (hit ' + hit + '), owner ' + me;` };      // v584: the opponent only, this turn only
    case 'HAND_TO_BOTTOM': return only(a, ['n', 'forced']) && { body: `for (let i = 0; i <= A.n; i++) P.hand.push(BS.mkInst(${J(FILL)})); const bd = P.deck.length; await run(src, RA); return P.hand.length === 1 && P.deck.length === bd + A.n ? '' : 'hand ' + P.hand.length + ', deck ' + P.deck.length;` };
    case 'TRASH_CORES_TO': return a.toLife === true && only(a, ['n', 'toLife']) && { body: `P.trashCores.n = A.n + 1; const l0 = P.life; await run(src, RA); return P.life - l0 === A.n && P.trashCores.n === 1 ? '' : 'life +' + (P.life - l0) + ' trash ' + P.trashCores.n;` };      // v177
    case 'DRAW': return only(a, ['n', 'dbl']) && { body: `for (let j = 0; j < 6; j++) dk(${J(FILL)}); const top = P.deck.slice(0, A.n * 2); await run(src, RA);
      const want = A.dbl != null ? A.n * 2 : A.n; if (P.hand.length !== want || P.deck.length !== 6 - want) return 'hand ' + P.hand.length + ' deck ' + P.deck.length; if (top.slice(0, want).some(x => !P.hand.includes(x))) return 'not drawn from the top'; return '';` };
    case 'TREAT_LV2':
      if (!only(a, ['self', 'battle']) || !a.self || !a.battle || (card.levels || []).length < 2) return null;
      return { onField: true, body: `G.attacker = src; G.battleNo = 7; const lv0 = BS.lvNo(src); await run(src, RA);      // v0.202.0 TREAT_LV2 battle
        if (BS.lvNo(src) <= lv0) return 'LV ' + BS.lvNo(src) + ' (was ' + lv0 + ')'; G.attacker = null; return '';` };
        case 'GRANT_FLAG': return only(a, ['flag', 'match']) && a.flag === 'MUST_BLOCK' && { body: `const t = sp(${J(FILL)}, P); await run(src, RA);      // v209 a one-turn granted flag
        return t.grantFlag === A.flag && t.grantFlagTurn === G.turnNo ? '' : 'grant ' + t.grantFlag + ' turn ' + t.grantFlagTurn;` };
    case 'DISCARD_ALL_HAND': return only(a, []) && { body: `for (let j = 0; j < 3; j++) P.hand.push(BS.mkInst(${J(FILL)})); await run(src, RA); return P.hand.length === 0 && P.trash.length === 3 ? '' : 'hand ' + P.hand.length + ' trash ' + P.trash.length;` };      // v169
    case 'DRAW_BOTTOM': return only(a, ['n']) && { body: `for (let j = 0; j < 6; j++) dk(${J(FILL)}); const bot = P.deck.slice(6 - A.n); await run(src, RA);
      if (P.hand.length !== A.n || P.deck.length !== 6 - A.n) return 'hand ' + P.hand.length + ' deck ' + P.deck.length; if (bot.some(x => !P.hand.includes(x))) return 'not drawn from the bottom'; return '';` };
    case 'MILL': return only(a, ['n']) && { body: `for (let j = 0; j < 7; j++) dk(${J(FILL)}); const top = P.deck.slice(0, A.n); await run(src, RA);
      if (P.trash.length !== A.n || P.deck.length !== 7 - A.n || top.some(x => !P.trash.includes(x))) return 'trash ' + P.trash.length + ' deck ' + P.deck.length; return '';` };
    case 'CRUSH':
      if (!only(a, ['n'])) return null;
      if (a.n === 'lv') return spirit && { onField: true, body: `for (let j = 0; j < 7; j++) dk(${J(FILL)}, O); const n = BS.lvNo(src); await run(src, RA);
      return O.trash.length === n && O.deck.length === 7 - n ? '' : 'Crush LV' + n + ': opposing trash ' + O.trash.length;` };
      return Number.isInteger(a.n) && { body: `for (let j = 0; j < 7; j++) dk(${J(FILL)}, O); const top = O.deck.slice(0, A.n); await run(src, RA);
      if (O.trash.length !== A.n || O.deck.length !== 7 - A.n || top.some(x => !O.trash.includes(x))) return 'opposing trash ' + O.trash.length + ' deck ' + O.deck.length; if (P.trash.length) return 'own cards were discarded'; return '';` };
    case 'BY': return only(a, ['ask', 'cost', 'then']) && ['PAY_COST', 'DISCARD_HAND'].includes(a.cost.do) && { body: `P.reserve.n = 0; P.reserve.soul = false; for (let i = 0; i < 6; i++) { dk('${FILL}'); dk('${FILL}', O); } sp('${sid(3, 3000)}', O); nx('${nid(3)}', O);
      const snap = () => JSON.stringify([P, O].map(q => [q.hand.length, q.deck.length, q.trash.length, q.count, q.life, q.reserve.n, q.spirits.map(x => [x.id, x.cores, x.exhausted, BS.bpOf(x)]), q.nexus.map(x => [x.id, x.cores])])), b = snap(), c = await run(src, RA); if (snap() !== b) return 'something happened although the cost could not be paid'; return c.did === false ? '' : 'an unpaid cost counts as paid';` };
    case 'COUNTER': return only(a, ['n', 'max']) && { body: `await run(src, RA); const want = A.max != null ? Math.min(A.n, A.max) : A.n; if (P.count !== want) return 'count ' + P.count + ', want ' + want;
      P.count = A.max != null ? A.max : 0; if (A.max != null) { await run(src, RA); if (P.count !== A.max) return 'the counter went over its maximum'; } return '';` };
    case 'SUMMON_HAND': {      // v0.206 "You can deploy a <colour> Nexus card from your Hand, without paying the cost."
      if (!(a.from === 'hand' && a.types && a.types.length === 1 && a.types[0] === 'Nexus' && only(a, ['from', 'match', 'types']) && okMatch(a.match))) return null;
      const m = Object.assign({}, a.match, { type: 'Nexus' });
      return { fix: [{ m }], body: `P.hand = [BS.mkInst(${J(mid(m))})]; const n0 = P.nexus.length; await run(src, RA); return P.nexus.length === n0 + 1 && P.hand.length === 0 ? '' : 'nexus ' + n0 + ' -> ' + P.nexus.length + ', hand ' + P.hand.length;` };
    }
    case 'VOID_TO_SELF': return only(a, ['n']) && Number.isInteger(a.n) && { onField: true, body: `const n0 = src.cores; await run(src, RA); return src.cores === n0 + A.n ? '' : 'cores ' + n0 + ' -> ' + src.cores + ', want +' + A.n;` };
    case 'VOID_TO_RESERVE': return (a.perLv ? only(a, ['perLv']) : only(a, ['n'])) && { body: `const r = P.reserve.n; await run(src, RA); const want = A.perLv ? BS.lvNo(src) : A.n; return P.reserve.n === r + want ? '' : 'reserve ' + r + ' -> ' + P.reserve.n + ', want +' + want;` };      // v242 perLv
    case 'VOID_TO_TRASH': return only(a, ['n']) && { body: `const t = P.trashCores.n, r = P.reserve.n; await run(src, RA); return P.trashCores.n === t + A.n && P.reserve.n === r ? '' : 'trash cores ' + t + ' -> ' + P.trashCores.n;` };
    case 'VOID_TO_LIFE': return only(a, ['n']) && { body: `const l = P.life; await run(src, RA); return P.life === l + A.n ? '' : 'life ' + l + ' -> ' + P.life;` };
    case 'VOID_TO_CARD':
      if (a.to === 'attacker' && only(a, ['n', 'to'])) return { body: `const t = sp(${J(FILL)}, P, 1), r = P.reserve.n; await run(src, RA, { attacker: t }); return t.cores === 1 + A.n && P.reserve.n === r ? '' : 'attacker cores 1 -> ' + t.cores;` };      // v0.77
      if (a.orReserve && only(a, ['n', 'to', 'orReserve']) && ['self', 'anySpirit'].includes(a.to)) return (spirit || a.to === 'anySpirit') && { onField: a.to === 'self', body: `const t = A.to === 'self' ? src : sp(${J(FILL)}, P, 1), c0 = t.cores, r = P.reserve.n; await run(src, RA);
      if (t.cores !== c0 + A.n || P.reserve.n !== r) return 'the CPU did not put the core on the Spirit: ' + c0 + ' -> ' + t.cores;
      ${PRE_RESET} P.spirits = []; const r2 = P.reserve.n; await run(src, RA); return P.reserve.n === r2 + A.n ? '' : 'no Spirit: reserve ' + r2 + ' -> ' + P.reserve.n;` };      // v0.77: CPU takes the Spirit, else the Reserve
      if (only(a, ['n', 'to', 'match']) && ['anySpirit', 'anyNexus'].includes(a.to) && a.match && Object.keys(a.match).every(k => k === 'family') && okMatch(a.match)) {      // v0.163 "Target a <family> Spirit/Nexus you control. Put a core from the Void to it."
        const m = a.to === 'anyNexus' ? Object.assign({}, a.match, { type: 'Nexus' }) : a.match;
        return { fix: [{ m }], body: `const t = A.to === 'anyNexus' ? nx(${J(mid(m))}) : sp(${J(mid(m))}, P, 1), o = sp(${J(FILL)}, P, 1), c0 = t.cores; await run(src, RA); return t.cores === c0 + A.n && o.cores === 1 ? '' : 'matching ' + c0 + ' -> ' + t.cores + ', other ' + o.cores;` };
      }
      if ((a.perNexus || a.perOtherSpirit) && a.to === 'self' && only(a, ['n', 'to', a.perNexus ? 'perNexus' : 'perOtherSpirit'])) return spirit && { onField: true, body: `P.void = 30; const c0 = src.cores; ${a.perNexus ? `nx(${J(FILL)}); nx(${J(FILL)});` : `sp(${J(FILL)}, P, 1); sp(${J(FILL)}, P, 1);`} const k = A.perNexus ? P.nexus.length : P.spirits.filter(x => x !== src).length; await run(src, RA); return src.cores === c0 + k * A.n ? '' : 'cores ' + c0 + ' -> ' + src.cores + ', want +' + k * A.n;` };      // v261 per Nexus / per other Spirit
      if (!only(a, ['n', 'to'])) return null;
      if (a.to === 'self') return spirit && { onField: true, body: `const c0 = src.cores, r = P.reserve.n; await run(src, RA); if (src.cores !== c0 + A.n) return 'cores ' + c0 + ' -> ' + src.cores; return P.reserve.n === r ? '' : 'the cores came from the Reserve';` };
      return a.to === 'anySpirit' && { body: `const t = sp(${J(FILL)}, P, 1); await run(src, RA); return t.cores === 1 + A.n ? '' : 'cores 1 -> ' + t.cores;` };
    case 'CORE_TO_ALLY': {      // v195 up to n cores go from this Spirit to one of your matching Spirits
      if (!only(a, ['n', 'upto', 'match']) || !spirit || !okMatch(a.match)) return null;
      return { onField: true, fix: [{ m: a.match }], body: `const t = sp(${J(mid(a.match))}, P, 1); const c0 = [src.cores, t.cores]; await run(src, RA);
      const moved = c0[0] - src.cores; return moved > 0 && moved <= A.n && t.cores === c0[1] + moved ? '' : 'cores ' + c0 + ' -> ' + [src.cores, t.cores];` };
    }
    case 'CORE_ANY_FROM_ALLY':      // v196 Re Awaken: any number of cores from one own Spirit to this Spirit
      return only(a, []) && spirit && { onField: true, body: `const t = sp(${J(FILL)}, P, 3); const c0 = [src.cores, t.cores]; await run(src, RA);
      const moved = src.cores - c0[0]; return moved > 0 && t.cores === c0[1] - moved ? '' : 'cores ' + c0 + ' -> ' + [src.cores, t.cores];` };
    case 'LIFE_CAP_ONE': {      // v196 "your Life can only be reduced by one by that"
      if (!only(a, ['match', 'symbols']) || !okMatch(a.match) || a.symbols !== 1) return null;
      return { fix: [{ m: a.match }], body: `const t = sp(${J(mid(a.match))}, O, 1); await run(src, RA);
      return t.lifeCapTurn && t.lifeCapTurn.cap === 1 && t.lifeCapTurn.turn === G.turnNo ? '' : 'no Life cap on the target';` };
    }
    case 'USE_FLASH': {      // v196 "you can use the Flash effect of a matching Magic card from your Hand, without paying the cost"
      if (!only(a, ['match']) || !okMatch(a.match)) return null;
      return { fix: [{ m: a.match }], body: `const cand = Object.values(BS.CARDS).find(c => c.type === 'Magic' && fxMatch(c, A.match)); if (!cand) return '';
      const h = BS.mkInst(cand.id); P.hand.push(h); const t = sp(${J(sid(3, 2000))}, O, 1); const own = sp(${J(FILL)}, P, 1); own.exhausted = true; G.step = 5; G.active = P.key;
      if (!BS.magicUsable(P, h, 'flash', true)) return '';      // e.g. a Flash card whose own conditions are not met on this board
      await run(src, RA); return P.trash.includes(h) && !P.hand.includes(h) ? '' : 'the matching Magic card was not used from the Hand';` };
    }
    case 'BP_PLUS':
      if (a.pickPerLegacy === true && only(a, ['n', 'to', 'pick', 'pickPerLegacy']) && spirit && (a.to || 'self') === 'own') {      // v195 "for each EX Symbol banished via this Legacy, target +1 Spirits"
        return { onField: true, body: `src.legacyN = 1; const ts = [sp(${J(FILL)}, P, 1), sp(${J(FILL)}, P, 1), sp(${J(FILL)}, P, 1)]; const all = [src].concat(ts), b = all.map(x => BS.bpOf(x));
        await run(src, RA); const gained = all.filter((x, i) => BS.bpOf(x) === b[i] + A.n).length; return gained === A.pick + 1 ? '' : 'gained on ' + gained + ', want ' + (A.pick + 1);` };
      }
      if (only(a, ['n', 'per']) && spirit && a.per && ['Spirit', 'Nexus'].includes(a.per.type) && Object.keys(a.per).every(k => k === 'type')) {      // v0.163 "For each Nexus you control, this Spirit gains +N BP": counted when it resolves
        const nex = a.per.type === 'Nexus';
        return { onField: true, fix: nex ? [{ n: 2 }] : [], body: `${nex ? `nx(${J(nid(2))}); nx(${J(nid(2))});` : `sp(${J(FILL)}, P, 1); sp(${J(FILL)}, P, 1);`} const want = ${nex ? 2 : 'P.spirits.length'}, b = BS.bpOf(src); await run(src, RA); return BS.bpOf(src) === b + A.n * want ? '' : 'BP ' + b + ' -> ' + BS.bpOf(src) + ', want +' + A.n * want;` };
      }
      if (a.perReserve === true && only(a, ['n', 'perReserve']) && spirit) return { onField: true, body: `const b = BS.bpOf(src), k = P.reserve.n; await run(src, RA); return BS.bpOf(src) === b + A.n * k ? '' : 'BP ' + b + ' -> ' + BS.bpOf(src) + ' with ' + k + ' Reserve cores';` };      // v0.195 "+N BP for each core in your Reserve"
      if (!only(a, ['n', 'to']) || !spirit || !['self', 'attacker', 'own', undefined].includes(a.to)) return null;
      if (a.to === 'own') return { onField: true, body: `const t = sp(${J(FILL)}, P, 1), b = [BS.bpOf(src), BS.bpOf(t)], o = sp(${J(FILL)}, O, 1); await run(src, RA);
      if (BS.bpOf(src) !== b[0] + A.n || BS.bpOf(t) !== b[1] + A.n) return 'own Spirits: ' + b + ' -> ' + [BS.bpOf(src), BS.bpOf(t)]; return BS.bpOf(o) === 1000 ? '' : 'an opposing Spirit got BP';` };
      return { onField: true, body: `const b = BS.bpOf(src); await run(src, RA, A.to === 'attacker' ? { attacker: src } : {}); return BS.bpOf(src) === b + A.n ? '' : 'BP ' + b + ' -> ' + BS.bpOf(src);` };
    case 'SHOW_RETURN':
      if (a.match == null && only(a, ['max']) && a.max === 1) return { body: `P.hand.push(BS.mkInst(${J(FILL)})); for (let j = 0; j < 6; j++) dk(${J(FILL)}); await run(src, RA); return P.hand.length === 0 && P.deck.length === 7 ? '' : 'hand ' + P.hand.length + ', deck ' + P.deck.length;` };      // v0.184 "return a card from your Hand" (any card)
      if (!only(a, ['max', 'min', 'match', 'drawEach', 'drawIf']) || !okMatch(a.match)) return null;      // v0.165 the CPU returns every matching card up to max
      return { fix: [{ m: a.match }], body: `for (let i = 0; i < A.max; i++) P.hand.push(BS.mkInst(${J(mid(a.match))})); for (let j = 0; j < 6; j++) dk(${J(FILL)}); await run(src, RA);
        const drew = A.drawEach ? A.max : (A.drawIf && A.drawIf.n === A.max ? A.drawIf.draw : 0); return P.hand.length === drew && P.deck.length === 6 + A.max - drew ? '' : 'hand ' + P.hand.length + ', deck ' + P.deck.length + ', want hand ' + drew;` };
    case 'REFRESH':
      if (a.to === 'subject' && only(a, ['to'])) return { onField: true, body: `const t = sp(${J(FILL)}, P, 1); t.exhausted = true; await run(src, RA, { subject: t }); return t.exhausted ? 'the winning Spirit is still exhausted' : '';` };      // v0.78 ALLY_BATTLE_WIN subject
      return only(a, []) && (spirit || card.type === 'Nexus') && { onField: true, body: `src.exhausted = true; await run(src, RA); return src.exhausted ? 'still exhausted' : '';` };
    case 'AWAKEN': return only(a, []) && spirit && { onField: true, body: `const t = sp(${J(FILL)}, P, 3), b = src.cores; await run(src, RA); return src.cores > b && t.cores === 1 ? '' : 'cores ' + b + ' -> ' + src.cores + ', other ' + t.cores;` };      // v0.184 spare cores of the other Spirits move here
    case 'DISCARD_OPP_BURST': return only(a, []) && { body: `O.burst = BS.mkInst(${J(FILL)}); const b = O.burst; P.burst = BS.mkInst(${J(FILL)}); await run(src, RA); return !O.burst && O.trash.includes(b) && P.burst ? '' : 'opposing Burst set: ' + !!O.burst + ', own Burst set: ' + !!P.burst;` };
    case 'REFRESH': return only(a, []) && spirit && { onField: true, body: `const o = sp(${J(sid(3, 2000))}); o.exhausted = src.exhausted = true; await run(src, RA); return !src.exhausted && o.exhausted ? '' : 'this card exhausted: ' + src.exhausted + ', the other one: ' + o.exhausted;` };
    case 'DESTROY_SELF': return only(a, []) && spirit && { onField: true, body: `await run(src, RA); return gone(src) ? '' : 'the Spirit is still on the Field';` };
    case 'CURSE': return only(a, []) && spirit && { onField: true, body: `const t = sp(${J(FILL)}, O, 1); G.attacker = src; G.blocker = t; G.eob = []; G.battleResolved = true;
      await run(src, RA); if (gone(t)) return 'Curse destroyed before the end of the battle'; await BS.endOfBattle(); G.attacker = null; G.blocker = null; G.eob = null; G.battleResolved = false;
      return gone(t) ? '' : 'the blocker survived Curse';` };      // v0.78
    case 'RUMBLE': return only(a, ['n']) && spirit && { onField: true, body: `for (let j = 0; j < 9; j++) dk(${J(FILL)}, O); G.attacker = src; G.blocker = null; G.eob = []; const d = O.deck.length, t = O.trash.length;
      await run(src, RA); if (O.deck.length !== d) return 'discarded before the end of the battle'; await BS.endOfBattle(); G.attacker = null; G.eob = null;
      return O.deck.length === d - A.n && O.trash.length === t + A.n ? '' : 'deck ' + d + ' -> ' + O.deck.length + ', trash ' + t + ' -> ' + O.trash.length;` };      // v0.185 unblocked Rumble: n cards from the opposing decktop at the end of the battle
    case 'END_BATTLE': return only(a, ['then']) && spirit && { onField: true, body: `G.attacker = src; G.eob = []; await run(src, RA); if (G.eob.length !== 1) return 'the effect was not queued for the end of the battle';
      P.spirits = P.spirits.filter(x => x !== src); const snap = () => JSON.stringify([P.hand.length, O.hand.length, O.spirits.length, P.trash.length]); const s0 = snap();
      await BS.endOfBattle(); G.attacker = null; G.eob = null; return snap() === s0 ? '' : 'it resolved although its source left the Field';` };      // v0.78
    case 'REVEAL_PICK': {
      if (!only(a, ['n', 'match', 'rest', 'diffName']) || !okMatch(a.match) || !['bottom', 'trash'].includes(a.rest)) return null;
      const M = mid(a.match), miss = fillMatches(a.match) ? '' : `${PRE_RESET} for (let j = 0; j < 2; j++) dk(${J(FILL)}); const ctx = await run(src, RA); if (P.hand.length) return 'a card that does not match was added'; if (ctx.did !== false) return 'nothing added, but the action reports done';`;
      return { fix: [{ m: a.match }], body: `P.deck = []; dk(${J(M)}); for (let j = 0; j < 5; j++) dk(${J(FILL)}); const top = P.deck.slice(0, A.n); await run(src, RA);
      if (P.hand.length !== 1 || P.hand[0].id !== ${J(M)}) return 'the matching card was not added: hand ' + P.hand.map(x => x.id);
      if (A.rest === 'trash' ? (P.trash.length !== A.n - 1 || P.deck.length !== 6 - A.n) : (P.trash.length || P.deck.length !== 5 || top.slice(1).some(x => !P.deck.slice(-(A.n - 1)).includes(x)))) return 'rest ' + A.rest + ': trash ' + P.trash.length + ' deck ' + P.deck.length;
      if (P.revealed.length) return 'cards stay revealed';
      ${miss} return '';` };
    }
    case 'BP_TARGET':      // v0.169 battle-length BP on this Spirit (to:self) or on one of your fighting Spirits (to:pick, the CPU boosts its attacker)
      if (!only(a, ['n', 'to', 'battle', 'per']) || (a.per && (a.per.type !== 'Spirit' || typeof a.per.family !== 'string')) || a.battle !== true || !['self', 'pick'].includes(a.to) || (a.to === 'self' && !spirit)) return null;
      return { onField: a.to === 'self', body: `const foe = sp(${J(FILL)}, O, 1), t = A.to === 'self' ? src : sp(${J(FILL)}, P, 1); G.attacker = t; G.blocker = foe; G.battleNo = 1;
        const b = BS.bpOf(t); await run(src, RA); const got = BS.bpOf(t) - b; G.attacker = null; G.blocker = null; const want = A.n * (A.per ? P.spirits.filter(x => (BS.CARDS[x.id].families || []).includes(A.per.family)).length : 1); return got === want ? '' : 'battle BP +' + got + ', want +' + want;` };
    case 'CANT_BLOCK_OPP':      // v0.172 the picked opposing Spirit can't block this battle (v159 n targets, costLe)
      return only(a, ['n', 'costLe', 'lv']) && spirit && { onField: true, body: `const T = []; for (let i = 0; i < (A.n || 1); i++) T.push(sp(${J(FILL)}, O, 1)); G.attacker = src; G.battleNo = 1; await run(src, RA); G.attacker = null;
        if ((A.costLe != null && BS.CARDS[${J(FILL)}].cost > A.costLe) || (A.lv === 1 && BS.CARDS[${J(FILL)}].levels[0].cores > 1)) return ''; return T.every(t => t.noBlockB === 1) ? '' : 'an opposing Spirit was not marked';` };
    case 'SYMBOLS_SET':      // v160 the Spirit's attack symbol count is set for this turn / this battle
      return only(a, ['n', 'battle', 'self']) && spirit && { onField: true, body: `G.attacker = src; G.battleNo = 3; await run(src, RA); G.attacker = null; const t = P.spirits.find(x => x.symSet);
        return t && t.symSet.n === A.n && t.symSet.battle === (A.battle ? 3 : 0) && t.symSet.turn === G.turnNo ? '' : 'symSet not set';` };
    case 'NO_BP_DESTROY_TURN':      // v162 one of your matching Spirits carries noBpTurn = this turn
      return only(a, ['match']) && spirit && okMatch(a.match) && { onField: true, fix: [{ m: a.match }], body: `sp(${J(mid(a.match))}, P, 1); G.turnNo = 6; await run(src, RA); return P.spirits.some(x => x.noBpTurn === 6) ? '' : 'noBpTurn not set';` };
    case 'REVEAL_SUMMON': {      // v166 a matching revealed Spirit enters the Field; the rest go to the deckbottom
      if (!only(a, ['n', 'count', 'match', 'diffName']) || !okMatch(a.match)) return null;
      const M = mid(a.match);
      return { fix: [{ m: a.match }], body: `P.deck = []; dk(${J(M)}); for (let j = 0; j < 5; j++) dk(${J(FILL)}); await run(src, RA);
      if (!P.spirits.some(x => x.id === ${J(M)})) return 'the matching Spirit was not summoned'; if (P.deck.length !== 5 || P.revealed.length) return 'rest not on the deckbottom: deck ' + P.deck.length; return '';` };
    }
    case 'LIFE_HIT_NEXUS':      // v167 the picked Spirit (ctx.picked) carries lifeHitNexus for this turn
      return only(a, ['costLe']) && { body: `const t = sp(${J(FILL)}, P, 1); G.turnNo = 7; await run(src, RA, { picked: t }); return t.lifeHitNexus && t.lifeHitNexus.turn === 7 && t.lifeHitNexus.costLe === A.costLe ? '' : 'lifeHitNexus not set';` };
    case 'MUST_ATTACK_OPP':      // v164 the picked opposing Spirit carries mustAtk = this turn
      return only(a, ['costLe']) && { body: `const t = sp(${J(FILL)}, O, 1); G.turnNo = 7; await run(src, RA);
        if (A.costLe != null && BS.CARDS[${J(FILL)}].cost > A.costLe) return ''; return t.mustAtk === 7 ? '' : 'mustAtk not set';` };
    case 'BLOCK_TAX':      // v178 the attacker carries blockTax {battleNo, kind} for this battle
      return only(a, ['kind', 'toSubject']) && spirit && { onField: true, body: `G.attacker = src; G.battleNo = 4; await run(src, RA, { attacker: src }); const m = src.blockTax; G.attacker = null; return m && m.battleNo === 4 && m.kind === A.kind ? '' : 'blockTax not set';` };
    case 'CANT_BE_BLOCKED_BY':      // v0.175 the attacker carries noBlockBy for this battle only (v191 costLe / bpLe kinds included)
      return only(a, ['color', 'levels', 'keyword', 'highSpeed', 'costLe', 'costGe', 'bpLe', 'coresLe', 'noSoul', 'all']) && spirit && { onField: true, body: `G.attacker = src; G.battleNo = 4; await run(src, RA); const m = src.noBlockBy; G.attacker = null; return m && m.battleNo === 4 ? '' : 'noBlockBy not set';` };
    case 'UNBLOCKABLE_PICK':      // v157 one of your Spirits (not this one with `other`) can't be blocked this turn (or by BP <= bpLe)
      return only(a, ['bpLe', 'other']) && spirit && { onField: true, body: `const t = sp(${J(FILL)}, P, 1); G.turnNo = 5; await run(src, RA); if (src.noBlockTurn === 5 || (src.noBlockTurnBp && src.noBlockTurnBp.turn === 5)) return A.other ? 'other: this Spirit was picked' : '';
      const m = A.bpLe != null ? t.noBlockTurnBp : t.noBlockTurn; return A.bpLe != null ? (m && m.turn === 5 && m.bpLe === A.bpLe ? '' : 'noBlockTurnBp not set') : (m === 5 ? '' : 'noBlockTurn not set');` };
    case 'SELF_TO_HAND':      // v0.180 this Spirit goes from the Field back to its owner's Hand
      return only(a, []) && spirit && { onField: true, body: `await run(src, RA); return !P.spirits.includes(src) && P.hand.includes(src) ? '' : 'the Spirit did not return to the Hand';` };
    case 'RETURN_TRASH':      // v0.182 a matching card goes from the Trash to the Hand
      if (!only(a, ['match', 'anyType', 'all']) || !okMatch(a.match) || (a.match.type === 'Nexus' && !a.anyType)) return null;
      if (a.all) return { fix: [{ m: a.match }], body: `const t1 = BS.mkInst(${J(mid(a.match))}), t2 = BS.mkInst(${J(mid(a.match))}); P.trash.push(t1, t2); await run(src, RA); return P.hand.includes(t1) && P.hand.includes(t2) && !P.trash.includes(t1) ? '' : 'RETURN_TRASH all: a matching card stayed in the Trash';` };      // v242
      return { fix: [{ m: a.match }], body: `const t = BS.mkInst(${J(mid(a.match))}); P.trash.push(t); await run(src, RA); return P.hand.includes(t) && !P.trash.includes(t) ? '' : 'the card did not return to the Hand';` };
    case 'DESTROY_ANY':      // v0.183 either side is legal; with only an opposing target (and a CPU-safe fixture) that one goes
      if (!only(a, ['kind', 'exhaustedOnly', 'bpLe'])) return null;
      if (a.bpLe) return { fix: [{ cost: 3, bp: a.bpLe }, { cost: 3, bp: a.bpLe + 1000 }], body: `const t = sp(${J(sid(3, a.bpLe))}, O), r = sp(${J(sid(3, a.bpLe + 1000))}, O); await run(src, RA); return gone(t) && !gone(r) ? '' : 'wrong Spirit destroyed';` };
      return a.kind === 'nexus'
        ? { fix: [{ n: 2 }], body: `const t = nx(${J(nid(2))}, O); await run(src, RA); return gone(t) && O.trash.includes(t) ? '' : 'the Nexus survived';` }
        : { fix: [{ cost: 3, bp: 3000 }], body: `const t = sp(${J(sid(3, 3000))}, O); t.exhausted = true; const r = sp(${J(sid(3, 3000))}, O); await run(src, RA); return gone(t) && !gone(r) && O.trash.includes(t) ? '' : 'wrong Spirit destroyed';` };
    case 'DESTROY_EVERY': {      // v0.183 every opposing Spirit that matches goes, one just outside the limit stays
      if (!only(a, ['bpLe', 'costLe', 'costIs', 'opposing'])) return null;
      const hit = a.bpLe != null ? sid(3, a.bpLe) : sid(a.costLe != null ? a.costLe : a.costIs, 1000), miss = a.bpLe != null ? sid(3, a.bpLe + 1000) : sid((a.costLe != null ? a.costLe : a.costIs) + 1, 1000);
      return { fix: a.bpLe != null ? [{ cost: 3, bp: a.bpLe }, { cost: 3, bp: a.bpLe + 1000 }] : [{ cost: a.costLe != null ? a.costLe : a.costIs, bp: 1000 }, { cost: (a.costLe != null ? a.costLe : a.costIs) + 1, bp: 1000 }], body: `const lo = sp(${J(hit)}, O), hi = sp(${J(miss)}, O); await run(src, RA); return gone(lo) && !gone(hi) ? '' : 'wrong Spirits destroyed';` };
    }
    case 'DESTROY_NEXUS_ALL': {      // v0.183 matching opposing Nexuses go, a non-matching one stays
      if (!only(a, ['opposing', 'lv', 'withCore']) || (a.lv != null && a.lv !== 1)) return null;
      return { fix: [{ n: 2 }], body: `const t = nx(${J(nid(2))}, O); t.cores = 1; await run(src, RA); return gone(t) && O.trash.includes(t) ? '' : 'the Nexus survived';` };
    }
    case 'DISCARD_HAND':      // v0.180 the CPU discards exactly n cards of its Hand
      return only(a, ['n']) && { body: `for (let j = 0; j < A.n + 2; j++) P.hand.push(BS.mkInst(${J(FILL)})); await run(src, RA); return P.hand.length === 2 && P.trash.length === A.n ? '' : 'hand ' + P.hand.length + ', trash ' + P.trash.length;` };
    case 'DRAW_UNTIL':      // v0.185 draw until the Hand holds n
      return only(a, ['n']) && { body: `for (let j = 0; j < A.n + 2; j++) dk(${J(FILL)}); await run(src, RA); return P.hand.length === A.n ? '' : 'hand ' + P.hand.length;` };
    case 'DEPLOY_TRASH': {      // v0.185 a matching Nexus in the Trash is deployed free
      if (!only(a, ['match']) || !okMatch(a.match)) return null;
      const sv = a.match.type === 'Spirit', M = { ...a.match, type: sv ? 'Spirit' : 'Nexus' };      // v0.199 Spirit: summoned instead
      return { fix: [{ m: M }], body: `const t = BS.mkInst(${J(mid(M))}); P.trash.push(t); await run(src, RA); return (${sv} ? P.spirits : P.nexus).includes(t) ? '' : 'the card stayed in the Trash';` };
    }
    case 'NO_REFRESH_OPP':      // v0.172 an exhausted opposing Spirit skips its next Refresh Step
      return only(a, []) && { onField: true, body: `const t = sp(${J(FILL)}, O, 1); t.exhausted = true; G.turnNo = 3; await run(src, RA); return t.noRefreshT === 4 ? '' : 'noRefreshT ' + t.noRefreshT;` };
    case 'LIFE_CORE_SHIELD':      // v0.199 the owner's Life takes no attack damage from opposing Spirits with that many cores (turn or battle)
      return only(a, ['cores', 'battle']) && { body: `G.battleNo = 1; P.coreShield = null; await run(src, RA); const s = P.coreShield; return s && s.cores === A.cores && s.turn === G.turnNo && (A.battle ? s.b === 1 : s.b == null) ? '' : 'coreShield ' + JSON.stringify(s);` };
    case 'NO_BURST_BATTLE':      // v0.199 the opponent can't activate Burst this battle
      return only(a, []) && { body: `G.noBurst = null; G.attacker = sp(${J(FILL)}, P, 1); await run(src, RA); const got = G.noBurst; G.attacker = null; G.noBurst = null; return got === O.key ? '' : 'noBurst ' + got;` };
    case 'LIFE_TO_RESERVE':      // v0.199 N opposing Life go to the opposing Reserve
      return only(a, ['n']) && { body: `O.life = 5; O.hand.length = 0; const r0 = O.reserve.n; await run(src, RA); return O.life === 5 - A.n && O.reserve.n === r0 + A.n ? '' : 'life ' + O.life + ', reserve +' + (O.reserve.n - r0);` };
    case 'REFRESH_SPIRIT':
      if (a.perBp != null && only(a, ['match', 'perBp']) && spirit && a.match && okMatch(a.match)) {      // v195 "for every 10000 BP this Spirit has, target a Cost N or less Spirit you control. Refresh them."
        return { onField: true, fix: [{ cost: 3, bp: 1000 }, { cost: 3, bp: 1000 }], body: `src.bpMod = 20000 - BS.bpOf(src); const ts = [sp(${J(sid(3, 1000))}, P, 1), sp(${J(sid(3, 1000))}, P, 1)]; for (const t of ts) t.exhausted = true;
        await run(src, RA); const done = ts.filter(t => !t.exhausted).length; return done === Math.floor(BS.bpOf(src) / A.perBp) ? '' : 'refreshed ' + done + ', want ' + Math.floor(BS.bpOf(src) / A.perBp);` };
      }
      if (only(a, ['match']) && a.match && okMatch(a.match)) return { fix: [{ m: a.match }], body: `const t = sp(${J(mid(a.match))}, P, 1); t.exhausted = true; await run(src, RA); return t.exhausted ? 'not refreshed' : '';` };      // v144 one matching exhausted Spirit
      if (only(a, ['match', 'n', 'all']) && (a.n != null || a.all) && (a.match == null || okMatch(a.match)) && !(a.n != null && a.all)) {      // v0.169 up to N / all matching exhausted Spirits
        const M = a.match ? mid(a.match) : FILL, k = a.all ? 3 : a.n;
        return { fix: a.match ? [{ m: a.match }] : [], body: `const ts = []; for (let j = 0; j < ${k + (a.all ? 0 : 1)}; j++) { const t = sp(${J(M)}, P, 1); t.exhausted = true; ts.push(t); } await run(src, RA);
        const done = ts.filter(t => !t.exhausted).length; return done === ${a.all ? k : a.n} ? '' : 'refreshed ' + done + ' of ' + ts.length + ', want ' + ${a.all ? k : a.n};` };
      }
      if (only(a, ['match', 'count']) && a.count >= 2 && a.match && okMatch(a.match)) return { fix: [{ m: a.match }], body: `const ts = []; for (let j = 0; j <= A.count; j++) { const t = sp(${J(mid(a.match))}, P, 1); t.exhausted = true; ts.push(t); } await run(src, RA);      // v265 count: refresh up to N matching exhausted Spirits
        const done = ts.filter(t => !t.exhausted).length; return done === A.count ? '' : 'refreshed ' + done + ', want ' + A.count;` };
      if (only(a, ['match', 'bp']) && okMatch(a.match)) return { fix: [{ m: a.match }], body: `const t = sp(${J(mid(a.match))}, P, 1); t.exhausted = true; await run(src, RA); if (t.exhausted) return 'the matching Spirit is still exhausted';
      ${fillMatches(a.match) ? '' : `${PRE_RESET} const f = sp(${J(FILL)}, P, 1); f.exhausted = true; await run(src, RA); if (!f.exhausted) return 'a Spirit that does not match was refreshed';`} return '';` };
      return only(a, ['bp']) && { body: `const t = sp(${J(FILL)}, P, 1); t.exhausted = true; await run(src, RA); return t.exhausted ? 'still exhausted' : '';` };
    case 'EXHAUST_OWN':      // v0.200 exhaust one of your matching Spirits
      return only(a, ['match']) && a.match && okMatch(a.match) && { fix: [{ m: a.match }], body: `const t = sp(${J(mid(a.match))}, P, 1); t.exhausted = false; await run(src, RA); return t.exhausted ? '' : 'the matching Spirit is still refreshed';` };
    case 'REFRESH_SPIRIT':
      if (only(a, ['self', 'noAttack']) && a.self) return { onField: true, body: `src.exhausted = true; await run(src, RA);      // v0.197 "this Spirit can refresh"
        if (src.exhausted) return 'not refreshed';
        return A.noAttack ? (src.noAtkTurn === G.turnNo ? '' : 'noAttack was not marked') : '';` };
    case 'OPP_DISCARD':      // v0.75 "the opponent discards n cards"
      if (!only(a, ['n'])) return null;
      return { body: `for (let j = 0; j <= A.n; j++) O.hand.push(BS.mkInst(${J(FILL)})); const h0 = O.hand.length;
        await run(src, RA); return O.hand.length === h0 - A.n ? '' : 'opponent hand ' + O.hand.length + ' (was ' + h0 + ')';` };
    case 'GRANT_BLOCKS_AS_ATTACKS':      // v218 every matching Spirit activates its When Blocks effects at When Attacks this turn
      if (!only(a, ['match']) || !okMatch(a.match)) return null;
      return { fix: [{ m: a.match }, { m: a.match }], body: `const ts = [sp(${J(mid(a.match))}, P, 1), sp(${J(mid(a.match))}, P, 1)];
        await run(src, RA); return ts.every(t => t.blocksAsAtkTurn === G.turnNo) ? '' : 'the grant did not mark the matching Spirits';` };
    case 'DESTROY_OWN_NEXUS':      // v223 one of your Nexuses is destroyed
      if (!only(a, [])) return null;
      return { body: `const n0 = P.nexus.length; await run(src, RA); return P.nexus.length === n0 - 1 ? '' : 'no Nexus was destroyed';` };
    case 'CORES_ANY_TO_RESERVE':      // v212 "one core each from N Spirits you or the opponent controls"
      if (!only(a, ['total', 'excludeSelf', 'thenVoidCore']) || !a.excludeSelf) return null;
      return { onField: true, body: `const ts = []; for (let j = 0; j < A.total; j++) ts.push(sp(${J(sid(3, 2000))}, P, 2));      // no depletion: no Void core
        const r0 = P.reserve.n, t0 = ts.reduce((n, x) => n + x.cores, 0);
        await run(src, RA); const loss = t0 - ts.reduce((n, x) => n + x.cores, 0), res = P.reserve.n - r0;
        return loss === A.total && res === A.total ? '' : 'cores lost ' + loss + ', reserve +' + res;` };
    case 'EXHAUST_SELF':      // v0.195 this Spirit exhausts itself; v0.197 a Nexus too
      return only(a, []) && (spirit || card.type === 'Nexus') && { onField: true, body: `src.exhausted = false; await run(src, RA); return src.exhausted ? '' : 'the card is still refreshed';` };
    case 'REFRESH_NEXUS':      // v0.195 refresh one of your exhausted Nexuses
      return only(a, []) && { fix: [{ n: 2 }], body: `const t = nx(${J(nid(2))}, P); t.exhausted = true; await run(src, RA); return t.exhausted ? 'the Nexus is still exhausted' : '';` };
    case 'RESERVE_TO_LIFE':      // v191 n cores from the Reserve go to the Life (Soul Core untouched)
      return only(a, ['n']) && { body: `P.reserve.n = A.n + 2; P.life = 3; await run(src, RA); return P.life === 3 + A.n && P.reserve.n === 2 ? '' : 'life 3 -> ' + P.life + ', reserve ' + P.reserve.n;` };
    case 'OPP_CORES_TO_TRASH':      // v242 one opposing core goes to the opposing Trash
      return only(a, ['total', 'costLe']) && { fix: [], body: `const t = sp(${J(FILL)}, O, 12); const t0 = O.trashCores.n, c0 = t.cores; await run(src, RA); const want = Math.min(A.total, 12); return O.trashCores.n === t0 + want && t.cores === c0 - want ? '' : 'OPP_CORES_TO_TRASH: trash ' + t0 + ' -> ' + O.trashCores.n + ', want +' + want;` };
    case 'OPP_CORES_TO_RESERVE':
      if (a.perSource) {      // v242 per-source totals
        if (!only(a, ['perSource', 'perMatch'])) return null;
        if (a.perSource === 'own') return { fix: [], body: `const t = sp(${J(FILL)}, O, 3); const c0 = t.cores; await run(src, RA); return t.cores === c0 ? '' : 'perSource own without a matching Spirit still moved a core';` };
        if (a.perSource === 'nexus') return { fix: [{ n: 2 }], body: `const t = sp(${J(FILL)}, O, 3); nx(${J(nid(2))}, P); const c0 = t.cores; await run(src, RA); return t.cores === c0 - 1 ? '' : 'perSource nexus: no core moved';` };
        if (a.perSource === 'ownSymColors') return { fix: [{ n: 2 }], body: `const t = sp(${J(FILL)}, O, 3); nx(${J(nid(2))}, P); const c0 = t.cores; await run(src, RA); return t.cores < c0 ? '' : 'perSource ownSymColors: no core moved';` };      // v548 one core per own symbol colour
        if (a.perSource === 'srcLv') return { fix: [], body: `const t = sp(${J(FILL)}, O, 3); const c0 = t.cores; await run(src, RA); return t.cores < c0 ? '' : 'perSource srcLv: no core moved';` };      // v336 one core per level of the source
        return { fix: [], body: `const t = sp(${J(FILL)}, O, 3); const c0 = t.cores; await run(src, RA); return t.cores === c0 - 1 ? '' : 'perSource oppColors: no core moved';` };      // one colour on the opposing field
      }
      if (a.targets === 1 && only(a, ['targets', 'each', 'costLe', 'exhaustedOnly', 'coresLe', 'keepOne', 'untilOne', 'drawPerDepleted']) && !(a.drawPerDepleted && (a.keepOne || a.untilOne))
        && ['costLe', 'exhaustedOnly', 'coresLe', 'keepOne', 'untilOne', 'drawPerDepleted'].some(k => a[k] != null)) {      // v0.77 filters / floors / draw on depletion
        const T = a.costLe != null ? sid(a.costLe, 1000) : FILL, K = a.coresLe != null ? Math.min(a.coresLe, 4) : 4;
        return { fix: a.costLe != null ? [{ cost: a.costLe, bp: 1000 }, { cost: a.costLe + 1, bp: 1000 }] : [], body: `const ex = ${a.exhaustedOnly ? 'true' : 'false'}, mk = (id, n, e) => { const i = sp(id, O, n); i.exhausted = e; return i; };
      const D = []; ${a.costLe != null ? `D.push(mk(${J(sid(a.costLe + 1, 1000))}, ${K}, ex));` : ''} ${a.exhaustedOnly ? `D.push(mk(${J(T)}, ${K}, false));` : ''} ${a.coresLe != null ? `D.push(mk(${J(T)}, ${a.coresLe + 1}, ex));` : ''}
      const d0 = D.map(x => x.cores);
      if (A.drawPerDepleted) { for (let j = 0; j < 3; j++) dk(${J(FILL)}); const t = mk(${J(T)}, Math.min(A.each, ${K}), ex); const h = P.hand.length; await run(src, RA);
        if (O.spirits.includes(t) || P.hand.length !== h + 1) return 'depleted target: hand ' + h + ' -> ' + P.hand.length; }
      else { const t = mk(${J(T)}, ${K}, ex); await run(src, RA); const want = A.untilOne ? 1 : A.keepOne ? Math.max(1, ${K} - A.each) : ${K} - A.each;
        if (t.cores !== want) return 'target cores ${K} -> ' + t.cores + ', want ' + want; }
      return D.every((x, j) => x.cores === d0[j]) ? '' : 'a Spirit outside the filter lost cores';` };
      }
      if (only(a, ['targets', 'each', 'blockerOnly']) && a.blockerOnly) {      // v191 "target an opposing blocking Spirit": only G.blocker loses the cores
        return { body: `const blk = sp(${J(FILL)}, O, A.each + 2); const other = sp(${J(FILL)}, O, A.each + 2); G.attacker = sp(${J(FILL)}, P, 1); G.blocker = blk;
      const r = O.reserve.n; await run(src, RA); G.blocker = null; G.attacker = null;
      return blk.cores === 2 && other.cores === A.each + 2 && O.reserve.n === r + A.each ? '' : 'blocker ' + blk.cores + ', other ' + other.cores + ', reserve ' + r + ' -> ' + O.reserve.n;` };
      }
      if (!only(a, ['targets', 'each'])) return null;
      return { body: `const L = []; for (let j = 0; j < A.targets + 1; j++) L.push(sp(${J(FILL)}, O, A.each + 2)); const r = O.reserve.n, before = L.reduce((s, t) => s + t.cores, 0);
      await run(src, RA); const moved = before - L.reduce((s, t) => s + t.cores, 0), hit = L.filter(t => t.cores < A.each + 2);
      if (moved !== A.targets * A.each || O.reserve.n !== r + moved) return 'moved ' + moved + ' cores, want ' + A.targets * A.each;
      if (hit.length !== A.targets || hit.some(t => t.cores !== 2)) return 'hit ' + hit.length + ' Spirits unevenly'; return '';` };
    default: return undefined;
  }
}

/* v0.270.0 shapes: this Spirit refreshes itself; core removal that may take the Soul Core; +BP for your matching Spirits */
function extraCase(card, a) {
  if (a.do === 'REFRESH_SPIRIT' && a.self === true && only(a, ['self']) && card.type === 'Spirit') return { onField: true, body: `const o = sp(${J(FILL)}, P, 1); src.exhausted = true; o.exhausted = true; await run(src, RA); return !src.exhausted && o.exhausted ? '' : 'self exhausted ' + src.exhausted + ', other ' + o.exhausted;` };
  if (a.do === 'OPP_CORES_TO_RESERVE' && a.soulToo && only(a, ['soulToo', 'targets', 'each', 'costLe', 'coresLe', 'untilOne', 'exhaustedOnly'])) {
    const T = a.costLe != null ? sid(a.costLe, 1000) : FILL;
    return { fix: a.costLe != null ? [{ cost: a.costLe, bp: 1000 }, { cost: a.costLe + 1, bp: 1000 }] : [], body: `const mk = (id, n) => { const i = sp(id, O, n); i.soul = true; i.exhausted = ${a.exhaustedOnly ? 'true' : 'false'}; return i; };
      ${a.costLe != null ? `const out = mk(${J(sid(a.costLe + 1, 1000))}, 1);` : 'const out = null;'} const L = []; for (let j = 0; j < A.targets; j++) L.push(mk(${J(T)}, A.untilOne ? 2 : A.each - 1));
      await run(src, RA); if (out && (out.cores !== 1 || !out.soul)) return 'a Spirit outside the filter lost a core';
      return A.untilOne ? (L.every(x => x.cores === 0 && x.soul) ? '' : 'the Soul Core has to be the last core') : L.every(x => gone(x)) && O.reserve.soul ? '' : 'the Soul Core stayed';` };
  }
  if (a.do === 'TARGET_OWN' && a.op === 'bp' && a.match && okMatch(a.match) && a.match.type !== 'Nexus' && only(a, ['op', 'bp', 'match', 'n', 'step'])) return { fix: [{ m: a.match }], body: `const L = []; for (let j = 0; j < (A.n || 1) + 1; j++) L.push(sp(${J(mid(a.match))}, P, 1)); const b = L.map(x => BS.bpOf(x)); await run(src, RA);
      const up = L.filter((x, j) => BS.bpOf(x) === b[j] + A.bp).length; return up === (A.n || 1) ? '' : up + ' Spirits got the BP';` };
  return null;
}

/** The generated case for one action of a card: { name, fix, onField, body } or { skip: shape }. */
export function caseFor(card, ei, ai, a) {
  if (a.may) a = Object.fromEntries(Object.entries(a).filter(([k]) => k !== 'may'));      // only an owner prompt around the action
  let r;
  if (a.do === 'CHOOSE_ONE') r = a.options.every(o => o.length === 1 && o[0].do === 'DRAW_BOTTOM' || o.length === 1 && o[0].do === 'DRAW') && a.options.every(o => o[0].n === a.options[0][0].n) ? { fix: [], body: `for (let j = 0; j < 6; j++) dk(${J(FILL)}); const h = P.hand.length; await run(src, RA); return P.hand.length - h === A.options[0][0].n ? '' : 'the chosen draw did not give ' + A.options[0][0].n + ' cards';` } : null;
  else if (a.do === 'DESTROY') r = destroyCase(card, a);
  else if (a.do === 'EXHAUST_OPP') r = exhaustCase(a, false);
  else if (a.do === 'HEAVY_EXHAUST_OPP') r = exhaustCase(a, true);
  else if (a.do === 'BOUNCE_OPP') r = bounceCase(a);
  else if (a.do === 'BP_MINUS') r = bpMinusCase(a);
  else r = extraCase(card, a) || simple(card, a);
  if (!r) return { skip: shapeOf(a), id: card.id };
  const A = Object.fromEntries(Object.entries(a).filter(([k]) => k !== 'if'));
  return { name: `${card.id} e${ei}.a${ai} ${shapeOf(a)}`, id: card.id, fix: r.fix || [], onField: !!r.onField,
    body: `const A = ${J(A)}; const RA = A; const src = ${r.onField ? `place(${J(card.id)})` : `BS.mkInst(${J(card.id)})`};\n${r.body}` };
}

/** Every action of every card with complete effects (fxComplete), in card order. */
export function casesFor(cards) {
  const out = [];
  for (const c of cards) {
    if (!c.fxComplete) continue;
    (c.effects || []).forEach((e, ei) => (e.actions || []).forEach((a, ai) => out.push(caseFor(c, ei, ai, a))));
  }
  return out;
}
