/* ---------------------------------------------------------------------
   RULES HELPERS
   --------------------------------------------------------------------- */
const fieldList = p => (G && G.turnAll && G.turnAll.length && turnAllSide(p), p.spirits.concat(p.nexus));      // 02e turnAll: Spirits arriving under an "all Spirits this turn" effect
/* v0.42.1 (manual pp. 22, 26, 42): the cores on a Grandwalker (or Grandstone) Nexus cannot pay costs, cannot be moved by the player and are not
   counted as cores on the Field; only effects put them on / take them off. The Soul Core is not covered by these pages and is left as it was. */
const isGW = f => { const k = CARDS[f.id]; return !!k && k.type === 'Nexus' && (k.families || []).some(x => x === 'Grandwalker' || x === 'Grandstone'); };
const freeCores = f => isGW(f) ? 0 : f.cores;                   // normal cores of a card that the player may use or move
const freeTotal = f => freeCores(f) + (f.soul && !isGW(f) ? 1 : 0);      // GW Nexus cores, Soul Core included, never pay (manual p. 25)
const totalCores = i => i.cores + (i.soul ? 1 : 0);
const reserveTotal = p => p.reserve.n + (p.reserve.soul ? 1 : 0) - taxView(p);
const minCores = (card, p) => (isSpiritForm(card) ? card.levels[0].cores : 0) + (p ? lvCostRaise(p, card) : 0);      // p = who puts it on the Field: an LV cost raised this turn counts while summoning/deploying (official Q&A Q28907/Q28908)
/* a card that stands on the Field as a Spirit: Spirits, and Braves that are not combined (Spirit form, manual p. 34). A Brave without level data can only be combined directly. */
const isSpiritForm = card => !!card && (card.type === 'Spirit' || card.type === 'Ultimate' || (card.type === 'Brave' && card.levels.length > 0));
/* v0.46 Ultimates stand on the Field like Spirits (attack, block, BP, depletion) but are not Spirits: Braves and Contract Advent need a Spirit.
   Their levels start at LV3 (lvBase 3); lvNo = the printed LV number, which is what effect "lv" lists use. */
const isUlt = i => !!i && !!CARDS[i.id] && CARDS[i.id].type === 'Ultimate';
const lvBase = card => (card && card.lvBase) || 1;
const lvNo = i => lvIndex(i) + lvBase(CARDS[i.id]);
/* Summon condition (Ultimates, {{sumcon|...}}): checked for every summon or Advent of the card; house reading v0.46 (manual page not read this session) */
const summonOK = (p, card) => !card || (!sumLocked(p, card) && !cardUseLocked(p, card) && (!card.summonIf || (!!G && (fxIf(p, G.p[other(p.key)], card.summonIf, null) || ignoreSumCond(p, card)))));
/* v584 OPP_CARD_LOCK_TURN: p.useLock = { t, color | notColor }: this turn the player can't use cards of that colour (or of any other colour) from the Hand: summon, deploy, Magic, Accel */
function cardUseLocked(p, card) {
  const u = p && p.useLock; if (!u || !G || u.t !== G.turnNo || !card) return false;
  const cols = card.colors && card.colors.length ? card.colors : [card.symbol];
  return u.notColor ? !cols.includes(u.notColor) : cols.includes(u.color);
}
/* v379 STATIC IGNORE_SUMMON_COND: "ignore the summon conditions of all your <match> Ultimate cards" (a source on your Field at an active level) */
function ignoreSumCond(p, card) {
  const opp = G.p[other(p.key)];
  for (const src of fieldList(p)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'IGNORE_SUMMON_COND' && (!e.lv || e.lv.includes(L)) && fxMatch(card, e.match) && fxIf(p, opp, e.if, { selfInst: src })) return true; }
  return false;
}
/* v384 STATIC ALSO_TREATED (to self): "this Spirit's color and symbol are also treated as <colours>": symbol:true / color:true add them to the symbols / colours; level-gated, Field only */
let SUM_CARD = null;      // the card whose cost is worked out now (ALSO_TREATED `summoning`: "when you're summoning a <match> card, this Nexus's symbols are also treated as ...", SD57-006)
function alsoTreated(i, what) {      // v417: a STATIC ALSO_TREATED may carry an `if` ("while you control a Purple Grandstone Nexus")
  if (!G || !i || !CARDS[i.id] || !(fieldList(G.p.player).includes(i) || fieldList(G.p.opponent).includes(i))) return [];
  const L = lvNo(i), out = [], own = fieldList(G.p.player).includes(i) ? G.p.player : G.p.opponent;
  for (const { e } of fxEntries(i)) if (e.trigger === 'STATIC' && e.flag === 'ALSO_TREATED' && e.to !== 'own' && e[what] && (!e.summoning || (SUM_CARD && fxMatch(SUM_CARD, e.summoning))) && (!e.lv || e.lv.includes(L)) && (!e.if || fxIf(own, G.p[other(own.key)], e.if, { selfInst: i, srcInst: i }))) for (const c of e.colors) if (!out.includes(c)) out.push(c);
  return what === 'symbol' ? sumAlso(own, i, out) : out;
}
const alsoSyms = (i, arr) => { const x = alsoTreated(i, 'symbol'); return x.length ? arr.map(a => a.concat(x.filter(c => !a.includes(c)))) : arr; };
/* v379 STATIC ULT_SYMBOL_AS: "your Ultimate symbols are also treated as <colours> symbols" (each symbol of a matching Ultimate gains those attributes) */
function ultSymbolExtra(p, card) {
  const out = [], opp = G.p[other(p.key)];
  for (const src of fieldList(p)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'ULT_SYMBOL_AS' && (!e.lv || e.lv.includes(L)) && (!e.match || fxMatch(card, e.match)) && fxIf(p, opp, e.if, { selfInst: src })) for (const c of e.colors) if (!out.includes(c)) out.push(c); }
  return out;
}
const spare = f => coreLocked(f) ? 0 : totalCores(f) - minCores(CARDS[f.id]) - lvCostUp(f);
const coresAvailable = p => reserveTotal(p) + fieldList(p).reduce((s, i) => s + freeTotal(i), 0);
/* Official rule (Eternal manual): the Lv of a Contract Grandwalker Nexus ("...Contractor ...") is decided by your Count, not by the cores on it. levels[].cores is then the Count needed. */
function isCountLv(card) { return card.type === 'Nexus' && (card.families || []).includes('Grandwalker') && /Contractor/i.test(card.name); }
let _tl3 = false;      // re-entrancy guard: flagActive reads lvNo, which reads lvIndex
function treatLv3(i) {      // the level (2 or 3) the Spirit is treated as being at, 0 = none
  if (_tl3 || !G || !(CARDS[i.id].effects || []).some(e => e.flag === 'TREAT_LV3')) return 0;
  const o = ownerOf(i); if (!o || !o.spirits.includes(i)) return 0;
  _tl3 = true; try { return [3, 2].find(n => flagActive(o, 'TREAT_LV3', i, e => (e.n || 3) === n)) || 0; } finally { _tl3 = false; }
}
// ids of cards with a TREAT_HIGHEST flag, built once (a per-call scan made lvIndex cubic on a big Field: the E23 hang, 2026-11-02)
let TH_IDS = null;
const thIds = () => TH_IDS || (TH_IDS = new Set(Object.keys(CARDS).filter(k => (CARDS[k].effects || []).some(e => e.flag === 'TREAT_HIGHEST'))));
let _th = false;  // v322 re-entrancy guard
function treatHighest(i) {      // STATIC TREAT_HIGHEST: "all your <match> Spirits are treated as being on their highest level"
  if (_th || !G) return false;
  const o = ownerOf(i); if (!o || !o.spirits.includes(i)) return false;
  if (!fieldList(o).some(f => thIds().has(f.id) || bravesOf(f).some(b => thIds().has(b.id)))) return false;      // cheap exit: only a source on the Field with the flag can matter
  _th = true; try { return flagActive(o, 'TREAT_HIGHEST', i); } finally { _th = false; }
}
let _lp = false;  // v341 re-entrancy guard
function lvPlusStatic(i) {      // STATIC LV_PLUS: how many levels higher; every source counts (Q&A BS41-083, SD70-006)
  if (_lp || !G) return 0;
  const o = ownerOf(i); if (!o || !o.spirits.includes(i)) return 0;
  if (!fieldList(o).concat(o.mirage || []).some(f => (CARDS[f.id].effects || []).some(e => e.flag === 'LV_PLUS'))) return 0;
  _lp = true; try { return [...fieldList(o), undefined].filter(f => flagActive(o, 'LV_PLUS', i, (e, src) => src === f)).length; } finally { _lp = false; }
}
function lvIndex(i) {
  const card = CARDS[i.id], L = card.levels; let t, k = -1;
  if (card.countLv) { const o = ownerOf(i); t = o ? o.count : 0; } else t = totalCores(i);
  const up = lvCostUp(i); for (let j = 0; j < L.length; j++) if (t >= L[j].cores + up) k = j;
  if (k >= 0 && k < 2 && L.length > 1) { const n = treatLv3(i); if (n && L.length >= n && k < n - 1) k = n - 1; }      // v0.181 STATIC TREAT_LV3 / v0.184 n:2 = LV2
  if (i.lv2Battle && G && G.attacker && i.lv2Battle === G.battleNo && L.length > 1 && k < 1) k = 1;      // v0.196 TREAT_LV2 battle:true (Level Up)
  if (i.lv1Battle && G && G.battleNo != null && i.lv1Battle === G.battleNo && k > 0) k = 0;      // v205 TREAT_LV1 battle
  if (i.lv2Turn && L.length > 1 && k < 1) k = 1;      // v0.196 TREAT_LV2 action
  if ((turnAllStamp(i), i.lvHighTurn || treatHighest(i)) && L.length > 1) k = L.length - 1;      // v184 TREAT_LV2 highest
  const lp = lvPlusStatic(i); if (lp) k = Math.min(L.length - 1, Math.max(k, 0) + lp);
  if (i.lv1Turn && k > 0) k = 0;      // v326 TREAT_LV1 turn:true
  if (i.lvPlusTurn) k = Math.min(L.length - 1, Math.max(k, 0) + i.lvPlusTurn);      // LV_UP_TURN: a number, after "treated as LV1" (Q&A BS03-141, BS08-079)
  if (card.trueRelease && i.soul && L.length > 1 && k < 1) k = 1;   // v0.66 True Release (Standard CR 12-2-1-1): the Soul Core alone fulfils LV2 (a rule, not an effect)
  return k;
}
function bpOf(i) { const k = lvIndex(i); if (k < 0) return 0; const b = i.asSpirit ? (i.gpBp || (k ? 7000 : 5000)) : CARDS[i.id].levels[k].bp; if (b == null) return 0; const m = bpMods(i);
  return Math.max(0, i.bpSet && G && i.bpSet.t === G.turnNo ? i.bpSet.n + m - i.bpSet.m : b + m); }      // v584 BP_SET: "becomes N BP this turn" replaces the printed BP; BP changes after it still count
const bpMods = i => turnAllStamp(i) + (i.bpMod || 0) + (i.bpStep && G && i.bpStep.t === G.turnNo && i.bpStep.s === G.step ? i.bpStep.n : 0) + bpBattle(i) + liveBp(i) + staticBp(i) + braveBp(i) + (ocActive(i) ? CARDS[i.id].overCount.bp : 0);
/* Over Count (Eternal manual p. 60): active while the owner's Count meets the card's OC condition, whatever the Spirit's Lv; adds its BP like a combined Brave */
function ocActive(i) { const oc = CARDS[i.id] && CARDS[i.id].overCount; if (!oc || !G) return false; const o = ownerOf(i); return !!o && o.count >= oc.count; }
/* Tokens (Eternal manual p. 56-57 + official "How to Use Token Cards" page): prepared outside the Deck before the game (no limit per kind,
   not refilled during the game); placed only by "send out" effects, without paying the cost but with cores for at least Lv1 from the
   Field or Reserve (not a summon); on the Field a Token Spirit is a Spirit; when it leaves the Field it returns to the Token supply. */
const TOKEN_SUPPLY = 10;                      // house choice: each kind of Token the deck can send out is prepared 10 times
function tokenIdsOf(id) {
  const c = CARDS[id], out = [];
  const m = c && c.magic, lists = ((c && c.effects) || []).map(e => e.actions || []).concat(m ? [m.actions || []].concat(Object.values(m.by || {}).map(b => b.actions || [])) : []);   // v0.197 Magic can send out Tokens
  for (const l of lists) for (const a of l) if (a.do === 'SEND_TOKEN' && CARDS[a.token]) out.push(a.token);
  return out;
}
function prepareTokens(p, counts) { p.tokens = {}; for (const id of Object.keys(counts)) for (const t of tokenIdsOf(id)) p.tokens[t] = TOKEN_SUPPLY; }
const tokenCoreRoom = p => reserveTotal(p) + fieldList(p).reduce((n, f) => n + Math.max(0, spare(f)), 0);
const canSendToken = (p, id) => !!CARDS[id] && !!p.tokens && (p.tokens[id] || 0) > 0 && tokenCoreRoom(p) >= minCores(CARDS[id], p);
function sendToken(p, id) {
  if (!canSendToken(p, id)) return null;
  p.tokens[id]--;
  const t = mkInst(id); t.token = true; t.summonedTurn = G.turnNo;
  const got = takeCores(p, minCores(CARDS[id], p), t.uid); t.cores = got.n; t.soul = got.soul;
  (CARDS[id].type === 'Nexus' ? p.nexus : p.spirits).push(t);      // v514 a Token Nexus (Fungal Bed) joins the Nexuses
  log(`${who(p)} ${p.cpu ? 'sends' : 'send'} out a "${CARDS[id].name}" Token.`);
  checkDepletion(p);
  return t;
}
function tokenHome(p, t) { if (t.id === BUNSHIN_ID) return; t.cores = 0; t.soul = false; t.exhausted = false; t.heavy = false; t.noAB = false; t.bpMod = 0; t.symBattle = 0; p.tokens = p.tokens || {}; p.tokens[t.id] = (p.tokens[t.id] || 0) + 1; }
/* symbols an attacker takes from the Life: its own, a combined Brave's (manual p. 34) and "+N symbol during this battle" effects */
const symTurnCols = i => (turnAllStamp(i), i.symTurn) && G && i.symTurn.turn === G.turnNo ? i.symTurn.cols.filter(x => !x.c || (G.attacker && x.b === G.battleNo)).map(x => x.c || x) : [];   // v0.44 "during this turn, an extra Red symbol"
const symZeroAllOn = (q, i) => q.symZeroAll === G.turnNo && !fxImmune(q, i, q.symZeroBy);    // v0.58: an unaffected later arrival keeps its symbols
const symSetOn = i => !!i.symSet && i.symSet.turn === G.turnNo && (!i.symSet.battle || i.symSet.battle === G.battleNo);   // v160 SYMBOLS_SET
const attackSymbols = i => { if (symAllColorsOn(i)) return 6;
  const z = i.symZeroColor && i.symZeroColor.turn === G.turnNo ? i.symZeroColor.color : null;
  const base = symZeroOn(i) ? 0 : symSetOn(i) ? i.symSet.n : (Math.max(0, (CARDS[i.id].symbols || 0) + bravesOf(i).reduce((n, b) => n + (CARDS[b.id].symbols || 0), 0)) + extraSymbolsOf(G.p.player.spirits.includes(i) ? G.p.player : G.p.opponent, i).length) + (i.symLockBattle != null && i.symLockBattle === G.battleNo ? (i.symLockN || 0) : (i.symBattle || 0) + symTurnCols(i).length);
  const lost = i.symLoseTurn === G.turnNo ? 1 : 0;      // v0.205 SYMBOL_LOSE_OPP: "it loses one of its symbols" (whichever symbol the owner picks)
  return Math.max(0, (z && symbolAttrs(CARDS[i.id]).some(a => [].concat(a).includes(z)) ? Math.max(0, base - 1) : base) - lost); };
/* Symbols (Eternal rule manual VER.17.0): each printed symbol has one or more attributes.
   colour; "ultimate" (Ultimates, p. 39: reduces only Ultimate reduction symbols); "god" (Grandwalker Nexuses, p. 42: never reduces the six colours);
   a Contract Grandwalker Nexus has a coloured God symbol = God + its colour (p. 44). symbolColors entries: a colour, "ultimate", "god" or "god-<colour>".
   A multicolour card's plain symbols count as each of its colours (house reading; the manual does not say). */
function symAttrs(e) { if (e.startsWith('god-')) return ['god', e.slice(4)]; return [e]; }
function symbolAttrs(card) {
  if (!card || card.type === 'Magic') return [];
  if (card.symbolColors && card.symbolColors.length) return card.symbolColors.map(symAttrs);
  const n = Math.max(0, card.symbols || 0), cols = card.colors && card.colors.length ? card.colors : [card.symbol];
  let one = cols;
  if (card.type === 'Ultimate') one = ['ultimate'];
  else if (card.type === 'Nexus' && (card.families || []).includes('Grandwalker')) one = /Contractor/i.test(card.name) ? ['god', card.symbol] : ['god'];
  return Array.from({ length: n }, () => one.slice());
}
/* v193 EXTRA_SYMBOL (STATIC to:'self'): "this Nexus/Spirit gains an extra <colour> symbol" (a conditional extra Field symbol while it stays on the Field) */
function extraSymbolsOf(owner, i) {
  if (!G || !owner || !i) return [];
  const opp = G.p[other(owner.key)], out = [], L = lvNo(i);
  for (const { e } of fxEntries(i)) {
    if (e.trigger !== 'STATIC' || e.flag !== 'EXTRA_SYMBOL' || (e.lv && !e.lv.includes(L))) continue;
    if (!fxIf(owner, opp, e.if, { selfInst: i })) continue;
    if (e.to === 'own') continue;
    for (let k = 0; k < (e.n || 1); k++) out.push([e.color]);
  }
  const seen = new Set();      // v661 (Can't Stack): one copy per card name
  for (const src of withMirage(owner)) { const SL = lvNo(src);      // v358 to:'own' + match: "all your Cost 6 or more Thunderive Spirits gain an extra Yellow symbol"
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'EXTRA_SYMBOL' || e.to !== 'own' || !mirZoneOK(owner, src, e) || (e.lv && !e.lv.includes(SL)) || !fxMatch(CARDS[i.id], e.match, i) || notNexus(e, i) || notForUlt(src, i) || !fxIf(owner, opp, e.if, { selfInst: src })) continue;
      if (e.noStack) { const nk = nameOf(src); if (seen.has(nk)) continue; seen.add(nk); }
      for (let k = 0; k < (e.n || 1); k++) out.push([e.color].concat(e.also || [])); } }
  return out;
}
/* symbols usable for cost reduction: Field cards only (not Soul State, p. 55, unless the card being paid says so; not the Burst Area, p. 49) */
function fieldSymbols(p, withSoulState, withStandby) {     // withStandby: cost reduction also counts cards waiting in Standby (v0.57.0)
  const out = [];
  for (const i of fieldList(p).concat(withSoulState ? p.soulState : [], withStandby ? (p.standby || []) : [])) if (!(SUM_CARD && p.simul && p.simul.includes(i))) for (const a of symStrip(i, alsoSyms(i, (symReplaced(p, i) ? [] : CARDS[i.id].type === 'Ultimate' && G ? symbolAttrs(CARDS[i.id]).map(a => a.concat(ultSymbolExtra(p, CARDS[i.id]).filter(c => !a.includes(c)))) : symbolAttrs(CARDS[i.id])).concat(bravesOf(i).flatMap(b => symbolAttrs(CARDS[b.id])), symTurnCols(i).map(k => [k]), fieldList(p).includes(i) ? extraSymbolsOf(p, i) : [])))) out.push(a);
  return out;
}
function symbolsOn(p, withSoulState) {        // count per attribute (a two-attribute symbol counts in both)
  const s = {};
  for (const a of fieldSymbols(p, withSoulState)) for (const k of a) s[k] = (s[k] || 0) + 1;
  return s;
}
/* reduction = how many reduction symbols can each be matched to a different Field symbol of a matching attribute
   ("all" = six-colour reduction symbol, matched by any coloured symbol, p. 25) */
function reductionOf(card, syms, extra) {
  const slots = (extra || []).slice();
  for (const [k, n] of Object.entries(card.reduction || {})) for (let i = 0; i < n; i++) slots.push(card.reductionAllColors && COLORS.includes(k) ? 'all' : card.reductionAlso ? [k].concat(card.reductionAlso) : k);      // v605 "this card's reduction symbols are also treated as every other color"
  if (!slots.length || !syms.length) return 0;
  const fits = (k, a) => (k === 'all' ? a.some(x => COLORS.includes(x)) : Array.isArray(k) ? k.some(x => a.includes(x)) : a.includes(k));      // array: reductionAlso ("also treated as Yellow")
  const owner = new Array(syms.length).fill(-1);
  const tryAssign = (si, seen) => {
    for (let j = 0; j < syms.length; j++) {
      if (seen[j] || !fits(slots[si], syms[j])) continue;
      seen[j] = true;
      if (owner[j] < 0 || tryAssign(owner[j], seen)) { owner[j] = si; return true; }
    }
    return false;
  };
  let r = 0;
  for (let si = 0; si < slots.length; si++) if (tryAssign(si, [])) r++;
  return r;
}
/* v0.45 OPP_NO_BLOCK: the lock holds this turn while its source stays on its owner's Field at minLv or higher */
function noBlockActive(D) {
  const L = D && D.noBlock; if (!L || !G || L.turn !== G.turnNo) return false;
  const src = fieldList(G.p[L.owner]).find(i => i.uid === L.uid);
  return !!src && lvNo(src) >= L.minLv;
}
/* v0.40: STATIC EXTRA_REDUCTION of your Field cards ("all your Thunderive cards gain an extra yellow reduction symbol"): extra slots for the card being paid */
function extraReduction(p, card) {
  if (!G) return []; const out = selfReduction(p, card), opp = G.p[other(p.key)];
  for (const src of fieldList(p)) {
    const L = lvNo(src);
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'EXTRA_REDUCTION' || (e.lv && !e.lv.includes(L)) || !fxMatch(card, e.match) || !fxIf(p, opp, e.if)) continue;
      for (let i = 0; i < (e.n || 1); i++) out.push(e.color);
    }
  }
  return out;
}
/* v0.196 STATIC SUMMON_SYMBOL {color, n, match}: "when you're summoning a <match> card, this Nexus/Spirit gains an extra <colour> symbol": extra Field symbols for the card being paid */
function summonSymbols(p, card) {
  const out = []; if (!G) return out; const opp = G.p[other(p.key)];
  for (const src of fieldList(p)) {
    const L = lvNo(src);
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'SUMMON_SYMBOL' || (e.lv && !e.lv.includes(L)) || !fxMatch(card, e.match) || !fxIf(p, opp, e.if, { selfInst: src })) continue;
      const k = e.perSpirit ? p.spirits.filter(s => fxMatch(CARDS[s.id], e.perSpirit)).length : e.perField ? fieldMagN(p, e.perField) : e.n || 1;
      for (let i = 0; i < k; i++) out.push(...alsoSyms(src, [[e.color]]));
    }
  }
  return out;
}
/* v0.69 LEGACY (= Succession; Standard CR 12-2-1-3, Fandom Q&A 31541-31543, 31620, 31866): summoning / casting a card with Legacy you may banish EX-symbol
   cards of the reduction colour from your Trash, one per reduction symbol, before the Field symbols reduce the cost; none banished = Legacy not activated;
   never with a fixed cost (costAlt). House reading: applied automatically with the fewest EX cards that give the lowest cost (a Field symbol that can pay
   a reduction symbol saves an EX card). EX colour = the card's colour(s) (no two-colour EX card exists in block A). */
/* v0.205 EX_SYMBOL_TRASH: a Trash card is also an EX-symbol card while its exMark matches the current turn and step */
const hasExSym = t => !!CARDS[t.id] && (CARDS[t.id].exSymbols > 0 || (!!t.exMark && !!G && t.exMark.turn === G.turnNo && t.exMark.step === G.step));
/* v0.186 STATIC HAND_COST {n, match} ("The cost of all <family> Spirit cards in your Hand becomes N"): the base cost of a matching card the owner pays for */
function handCostSet(p, card) {
  if (!G) return null; if (card.costLife) return p.life; const opp = G.p[other(p.key)];
  for (const src of fieldList(p)) {
    const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'HAND_COST' && !(e.lv && !e.lv.includes(L)) && fxMatch(card, e.match) && fxIf(p, opp, e.if, { selfInst: src })) return e.n;
  }
  if (card.handCost && Number.isInteger(card.handCost.n) && fxIf(p, opp, card.handCost.if, { selfInst: card })) return card.handCost.n;      // v198 card field handCost {n, if}: "this card in Hand becomes Cost N"
  return null;
}
function summonTaxOf(p, card) {                  // v180 STATIC SUMMON_TAX on the opposing field: extra cost to summon a matching card
  if (!G) return 0; const opp = G.p[other(p.key)]; let n = 0;
  for (const src of fieldList(opp)) { const L = lvNo(src);      // v640 anyType: every card type; perCounter
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'SUMMON_TAX' && !(p.canSummon === G.turnNo && cardSays(/can't summon/i, src.id)) && (card.type === 'Spirit' || e.anyType) && !(e.lv && !e.lv.includes(L)) && !(e.anyType && !hasMatch(e.match) && !p.removed.some(r => CARDS[r.id] === card) && handLocked(p, { p: opp }, null)) && fxMatch(card, e.match) && fxIf(opp, p, e.if, { selfInst: src })) n += e.perCounter ? Math.floor(opp.count / e.perCounter) : e.n; }
  return n;
}
function summonDiscountOf(p, card) {             // v391 STATIC SUMMON_DISCOUNT: "when summoning <match>, cost -N"
  if (!G) return 0; if (card.type !== 'Spirit') return magicDiscount(p, card); const opp = G.p[other(p.key)]; let n = 0;
  for (const src of fieldList(p)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'SUMMON_DISCOUNT' && !(e.lv && !e.lv.includes(L)) && fxMatch(card, e.match) && fxIf(p, opp, e.if, { selfInst: src })) n += e.n; }
  return n;
}
const trashSymsOn = (p, card) => !!card && (card.trashSymbols || (!!G && fieldList(p).some(f => { const L = lvNo(f); return fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'TRASH_SYMBOLS' && (!e.lv || e.lv.includes(L)) && (!e.match || fxMatch(card, e.match))); })) || !!(card.trashSymbolsIf && (p.attacksThisTurn || 0) >= card.trashSymbolsIf.attacksGe));      // v192 trashSymbolsIf {attacksGe: "if you've made N or more attacks this turn"}
function effCost(p, card) {                       // cost reduction is mandatory when possible
  let syms; SUM_CARD = card; try { syms = fieldSymbols(p, card.soulReduce, true); } finally { SUM_CARD = null; }
  if (trashSymsOn(p, card)) for (const t of p.trash) for (const x of cardSyms(CARDS[t.id])) syms.push(x);   // v0.47 Lightning Tempest: "you can also use symbols from your Trash to reduce the cost; v192 trashSymbolsIf {attacksGe} ("if you've made N or more attacks this turn")
  for (const x of summonSymbols(p, card)) syms.push(x);
  symFixedOnSummon(p, card, syms); syms.push(...freeRedSyms(p, card)); if (redLock(p, card)) syms = [];
  const extra = extraReduction(p, card), lp = legacyPlan(p, card, syms, extra);
  const r = lp ? lp.total : reductionOf(card, syms, extra);
  const hc = handCostSet(p, card), base = hc == null ? card.cost : hc;
  const per = card.costPer ? Math.min(card.costPer.max, card.costPer.n * costPerCount(p, card.costPer)) : 0;      // v0.196 costPer
  const redTotal = Object.values(card.reduction || {}).reduce((a, b) => a + b, 0);
  const redIf = card.reduceIf && G && fxIf(p, G.p[other(p.key)], card.reduceIf, {}) ? (card.reducePerOppReserve ? Math.min(redTotal, G.p[other(p.key)].reserve.n + (G.p[other(p.key)].reserve.soul ? 1 : 0)) : redTotal) : 0;      // v208 "When summoning this card, if <cond>, fulfill all / one per opposing Reserve core of its reduction symbols"
  const redAll = card.reduceAllSlotsGe != null && redTotal + extra.length >= card.reduceAllSlotsGe ? redTotal + extra.length : 0;      // v423 "if this card has N or more reduction symbols, fulfill all of them"
  return Math.max(0, (costAltActive(p, card) ? Math.min(base, card.costAlt.cost) : base) - Math.max(r, redIf, redAll, freeRed(p, card, r, redTotal + extra.length)) - per - summonDiscountOf(p, card)) + summonTaxOf(p, card);
}
const tributeList = (p, c) => !c.tribute ? [] : p.spirits.filter(s => { const k = CARDS[s.id]; return c.tribute.costGe != null ? k.cost >= c.tribute.costGe : (k.families || []).includes(c.tribute.family); });      // v0.182 Tribute: your Spirits that can be sacrificed
function canPlayCard(p, inst, noTribute) { const c = CARDS[inst.id]; return summonOK(p, c) && effCost(p, c) + minCores(c, p) <= coresAvailable(p) && (noTribute || !c.tribute || tributeList(p, c).length > 0); }

/* take n cores: Reserve first, then spare field cores, then the Soul Core last */
function takeCores(p, n, excludeUid) {
  const got = { n: 0, soul: false };
  const cands = () => fieldList(p).filter(f => f.uid !== excludeUid);
  while (got.n + (got.soul ? 1 : 0) < n) {
    if (p.reserve.n > 0) { p.reserve.n--; got.n++; continue; }
    const sp = cands().filter(f => freeCores(f) > 0 && spare(f) > 0).sort((a, b) => spare(b) - spare(a));
    if (sp.length) { sp[0].cores--; got.n++; continue; }
    if (p.reserve.soul) { p.reserve.soul = false; got.soul = true; continue; }
    const any = cands().filter(f => freeCores(f) > 0);
    if (any.length) { any[0].cores--; got.n++; continue; }
    const sc = cands().filter(f => f.soul && !isGW(f));      // GW Nexus cores never pay costs (manual p. 25)
    if (sc.length) { sc[0].soul = false; got.soul = true; continue; }
    break;
  }
  return got;
}
function payCost(p, c, plan) {      // v0.176: returns true when the Soul Core was among the paid cores ("If (Soul Core) was used to pay the summon cost")
  let soul = false;
  if (plan) {
    coreEvN(p, 'reserve', 'trash', plan.reserve, plan.rsoul);
    for (const [u, k] of Object.entries(plan.by)) coreEvN(p, Number(u), 'trash', k, false);
    if (plan.fsoul) coreEv(p, 'soul', plan.fsoul, 'trash');
    p.reserve.n -= plan.reserve; p.trashCores.n += plan.reserve;
    for (const [u, k] of Object.entries(plan.by)) { const f = fieldList(p).find(x => x.uid === Number(u)); f.cores -= k; p.trashCores.n += k; }
    if (plan.rsoul) { p.reserve.soul = false; p.trashCores.soul = true; soul = true; }
    if (plan.fsoul) { const f = fieldList(p).find(x => x.uid === plan.fsoul); if (f) { f.soul = false; p.trashCores.soul = true; soul = true; } }
  } else {
    const got = takeCores(p, c, null); p.trashCores.n += got.n; if (got.soul) { p.trashCores.soul = true; soul = true; }
  }
  return soul;
}

function checkDepletion(p) { coreCap(p); // Depletion is not Destruction
  let again = true;
  while (again) {
    again = false;
    for (const s of p.spirits.slice()) {
      if (totalCores(s) < CARDS[s.id].levels[0].cores + lvCostUp(s)) { removeSpirit(p, s, 'depleted', false); again = true; }
    }
  }
  if (lvRaised(p)) for (const n of p.nexus.slice()) if (totalCores(n) < lvCostUp(n)) removeNexus(p, n, 'depleted');      // only a raised LV cost depletes a Nexus
}
/* v0.73 "When this Spirit would leave the Field due to the opponent / due to opposing effects" (LEAVES): queued when a Spirit with such an
   effect leaves by an opposing effect (destroyed, depleted, returned, removed) or by BP comparison; the card waits in Standby (Trash) or
   resolves from its new zone (Hand / Deck), as (When Destroyed) does (house reading: the effect resolves just after it left). */
function leaveEvent(p, s, byOpp, byOppFx) {
  s.hushed = !!s.noFx; s.leftByFx = !!byOppFx; s.leftWv = (G && G.wave) || null; allyLeaves(p, s, byOpp, byOppFx);
  if (!byOpp || s.noFx || !G || !G.evQ || !(CARDS[s.id].effects || []).concat((s.grantFx || []).filter(g => g.until === 'battle' ? g.battleNo === G.battleNo : g.turnNo === G.turnNo).map(g => g.e), deadFx(s)).some(e => e.trigger === 'LEAVES')) return;
  G.evQ.push({ type: 'LEAVES', key: p.key, inst: s, byOppFx: !!byOppFx });
}
function removeSpirit(p, s, why, byOpponent) {      // v710 around the removal: BP_NO_REMAIN / BRAVE_NO_REMAIN of the effect that destroys it (02zp)
  if (why !== 'destroyed' || byOpponent === 'battle' || !G || !G.fxBy || G.fxBy === p.key || (!fxNoRemain && isUlt(s))) return removeSpirit0(p, s, why, byOpponent);
  const was = braveStuck, wasN = s.noRemain; braveStuck = fxNoRemain || bravesFall(G.p[G.fxBy], G.fxSrc); if (fxNoRemain) s.noRemain = true;
  try { return removeSpirit0(p, s, why, byOpponent); } finally { braveStuck = was; if (wasN) s.noRemain = wasN; else delete s.noRemain; }
}
function removeSpirit0(p, s, why, byOpponent) {
  if (why === 'destroyed' && p.spirits.includes(s) && !(G && G.fxUnprev && G.fxBy !== p.key) && (flagActive(p, 'NO_DESTROY', s) || gpShield(p, s, byOpponent))) { log(`${CARDS[s.id].name} cannot be destroyed.`); return 'safe'; }      // v353 STATIC NO_DESTROY (any cause, battle included)
  if (why === 'destroyed' && byOpponent !== 'battle' && G && G.fxBy && (G.fxBy !== p.key || fxSafe(p, s)) && p.spirits.includes(s) && (flagActive(p, 'NO_DESTROY_OPP', s, unprevPred) || kindSafe(p, s, 'destroy'))) { log(`${CARDS[s.id].name} cannot be destroyed by opposing effects.`); return 'safe'; }      // v252 STATIC NO_DESTROY_OPP
  if (why === 'destroyed' && byOpponent !== 'battle' && G && G.fxBy && G.fxBy !== p.key && !s.noRemain && p.spirits.includes(s) && flagActive(p, 'REMAIN_DESTROY', s)) { s.exhausted = true; log(`${CARDS[s.id].name} remains on the Field, exhausted.`); return; }      // v404 "can remain on the Field, exhausted"
  if ((why === 'destroyed' || why === 'depleted') && leaveHook(p, s, why, byOpponent === 'battle')) return;      // v422
  const lv = p.spirits.includes(s) ? lvIndex(s) : -1;
  const kill = (why === 'destroyed' || why === 'depleted') && byOpponent !== 'battle' && !!G && !!G.evQ && !!G.fxBy && G.fxBy !== p.key && zoneHears(G.p[G.fxBy], 'OPP_DESTROYED_FX'),      // v0.196 someone can react to "opposing Spirits destroyed by your effect"
    bp0 = kill ? bpOf(s) : 0, bpAt = why === 'destroyed' ? bpOf(s) : 0;      // v192 OPP_DIED carries the BP it had when it was destroyed
  if (!removeFrom(p.spirits, s)) return; s.lostEx = s.exhausted; s.leftWhy = { w: why, t: G ? G.turnNo : 0 };
  if (why === 'destroyed' && CARDS[s.id].type === 'Nexus' && nexusDeathHears(p)) evPush({ type: 'NEXUS_DIED', key: p.key, inst: s, byBattle: byOpponent === 'battle' });      // v223      // v189 "your Spirits that are originally Nexuses are destroyed"
  if ((why === 'destroyed' || why === 'depleted') && byOpponent !== 'battle' && G && G.fxBy && G.fxBy !== p.key) { G.p[G.fxBy].oppFxLossTurn = G.turnNo; if (why === 'depleted') G.p[G.fxBy].oppDepletedTurn = G.turnNo; }      // v0.196 condition oppLostByFx; v0.199 oppDepleted
  if (why === 'destroyed' && byOpponent !== 'battle' && G && G.fxBy === p.key) {      // v0.200 condition ownDestroyedTurn; v206 remembers what was destroyed (colour + a When Destroyed effect) for the filtered form
    if (p.ownFxDestroyTurn !== G.turnNo) { p.ownFxDestroyTurn = G.turnNo; p.ownFxDestroyCards = []; }
    const k = CARDS[s.id];
    p.ownFxDestroyCards.push({ color: (k.colors && k.colors.length ? k.colors : [k.symbol])[0] || 'none', triggers: (k.effects || []).map(e => e.trigger) });
  }
  killMark(p, s, byOpponent); s.lostFxSrc = G && G.fxBy === p.key && G.fxSrc ? G.fxSrc : null;      // v0.197 condition byOwnFx (the card of the own effect that removed it)
  if (why === 'destroyed' && G) { p.lostSpiritTurn = G.turnNo; turnNote(p, 'lost', s); }
  if (G) G.leaveWhy = why; if (why === 'depleted') fxLeft(p, 'depleted');
  if (why === 'destroyed' && G && G.evQ && !s.token && allyDiedHears(p, s)) evPush({ type: 'DIED', key: p.key, inst: s, byBattle: byOpponent === 'battle', byOpp: byOpponent === 'battle' || (!!G.fxBy && G.fxBy !== p.key) });      // v155 ALLY_DIED; v191 byBattle ("destroyed via BP comparison")
  if (why === 'destroyed' && G && G.evQ && oppDiedHears(p)) evPush({ type: 'OPP_DIED', key: p.key, inst: s, bp: bpAt });      // v192
  if (why === 'destroyed' && byOpponent !== 'battle' && G && G.evQ && G.fxBy === p.key && zoneHears(p, 'OPP_DESTROYED_FX')) evPush({ type: 'FXKILL', own: true, key: p.key, bp: bpAt, src: G.fxSrc || null, inst: s });      // v710 anySide: "destroys Spirits you or the opponent controls"
  if (kill) evPush({ type: 'FXKILL', key: G.fxBy, bp: bp0, src: G.fxSrc || null, depl: why === 'depleted', inst: s });
  s.lostLv = lv < 0 && why === 'depleted' && s.lvWas != null && G && G.fxBy && G.fxBy !== p.key ? s.lvWas : lv; s.soulLost = s.soul;      // v0.176: the Soul Core it held when it left ("If (Soul Core) is on this Spirit" in a Destroyed trigger)
  const oppFx = byOpponent === true || (byOpponent !== 'battle' && !!G && !!G.fxBy && G.fxBy !== p.key);   // v0.73: by an opposing effect (byOpponent 'battle' = BP comparison)
  const depl = why === 'depleted' && oppFx;      // v0.177: depleted by an opposing effect wakes only the "(When Depleted/Destroyed by the Opponent)" effects (alsoDepleted)
  if (fxOffNow(s) || (G && G.p[other(p.key)].fxLockTurn === G.turnNo)) s.noFx = true;      // v706 its effects can't activate now, the ones for leaving included
  if ((why === 'destroyed' || depl) && !s.noFx && G && G.evQ && (CARDS[s.id].effects || []).concat((s.grantFx || []).filter(g => g.turnNo === G.turnNo).map(g => g.e), deadFx(s)).some(e => e.trigger === 'DESTROYED' && (!depl || e.alsoDepleted))) G.evQ.push({ type: 'DESTROYED', key: p.key, inst: s, byOpp: !!byOpponent || depl, byOppFx: oppFx, depl });
  leaveEvent(p, s, !!byOpponent || oppFx, oppFx);   // (When Destroyed), manual p. 31; noFx = "the effects of the destroyed target can't activate"
  delete s.noFx;
  s.lostCores = s.cores;      // v279 "the number of cores that were on this Spirit when it was destroyed"
  if (!isGW(s)) coreEvN(p, s.uid, 'reserve', s.cores, s.soul);          // v0.149.0: the cores of a destroyed / depleted Spirit fly to the Reserve
  releaseCores(p, s);      // a Grandwalker Nexus treated as a Spirit: to the Void
  s.cores = 0; s.soul = false; s.exhausted = false; s.heavy = false; s.noAB = false; s.bpMod = 0; s.lv2Turn = false; s.lvHighTurn = false; s.lv1Turn = false; s.lvPlusTurn = false; s.lv2Battle = null; s.fxOffT = null; s.fxOffB = null; s.noBlockBtl = null; s.bpB = null; s.fxBattle = null; s.symBattle = 0; s.symLockBattle = null; s.symLockN = 0;      // v0.68: battle BP / Once Per Battle end when it leaves; v189 battle symbol marks
  s.lostB = G && why !== 'returned' ? G.battleNo : 0; const foe = !!byOpponent || oppFx; underLeave(p, s, p.trash, foe);      // Contract cards under it: Soul State
  shedBrave(p, s, p.trash);
  if (s.token) {                                 // Token rule 3: back to the Token supply, never the Trash, so "after destroyed" Bursts cannot activate
    tokenHome(p, s); log(`${poss(p)} ${CARDS[s.id].name} Token is ${why} and returns to the Token supply.`);
    if (G && G.evQ && ((why === 'destroyed' && byOpponent) || why === 'depleted')) evPush({ type: 'LOST', key: p.key, inst: s, depl: why === 'depleted', byOpp: !!(byOpponent || oppFx) });      // v212 depleted/byOpp
    return;
  }
  if (soulInstead(p, s, p.trash, foe)) {      // it is not in the Trash, so an "after your Spirit is destroyed" Burst can't activate (official manual)
    if (G && G.evQ && (why === 'destroyed' || why === 'depleted')) evPush({ type: 'LOST', key: p.key, inst: s, depl: why === 'depleted', byOpp: true });
    return;
  }
  log(`${poss(p)} ${CARDS[s.id].name} is ${why}.`);
  if (why === 'destroyed' && G && G.evQ && STEPS[G.step] === 'ATTACK' && p.trash.some(x => (CARDS[x.id].effects || []).some(e => e.flag === 'IMMORTALITY'))) G.evQ.push({ type: 'IMMORTAL', key: p.key, inst: s });      // v0.183 Immortality (02j)
  if (why === 'destroyed' && byOpponent && G && G.burstQ) G.burstQ.push({ key: p.key, inst: s });
  else if (depl && G && G.burstQ) G.burstQ.push({ key: p.key, when: 'ALLY_LOST', inst: s });      // v388 Burst "After your Spirit is depleted/destroyed by the opponent"
  if (G && G.evQ && ((why === 'destroyed' && byOpponent) || why === 'depleted')) evPush({ type: 'LOST', key: p.key, inst: s, depl: why === 'depleted', byOpp: !!(byOpponent || oppFx) });      // v212 depleted/byOpp
  const zbDeck = why === 'destroyed' && bpAt === 0 && G && G.fxBy && G.fxBy !== p.key && fieldList(G.p[G.fxBy]).some(f => { const L = lvNo(f), oppp = G.p[other(G.fxBy)];
    return fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'ZERO_BP_DECKBOTTOM' && (!e.lv || e.lv.includes(L)) && (!e.oc || ocActive(f)) && fxIf(G.p[G.fxBy], oppp, e.if || {}, { selfInst: f }) && fxMatch(CARDS[s.id], e.match, s)); });      // v221
  if (zbDeck) { p.deck.push(s); log(`${poss(p)} ${CARDS[s.id].name} is destroyed at 0 BP and returns to the deckbottom.`); return; }
  if (G && G.evQ && G.evQ.some(e => e.inst === s && (e.type === 'DESTROYED' || e.type === 'LEAVES' || (e.type === 'LOST' && lostHeard(p, s))))) { s.standbyTo = 'trash'; p.standby.push(s); }   // v0.57.0 Standby (JP 17.0 item 4): waits while its leave triggers resolve
  else p.trash.push(s);
}
/* v0.57.0 Standby state (JP 17.0 revision notice item 4): a card that left the Field waits in p.standby while the queued
   events naming it (When Destroyed, ally lost) resolve; its symbols still reduce costs (fieldSymbols withStandby); then it
   goes to its destination (standbyTo: 'trash' or 'removed'). force = release every waiting card (new turn, game over). */
const allyDiedHears = (p, s) => zoneHears(p, 'ALLY_DIED', s) || zoneHears(p, 'SPIRIT_DIED', s) || zoneHears(G.p[other(p.key)], 'SPIRIT_DIED');      // v191 "When your X Spirit is destroyed": Field watchers too, not only Trash cards
const oppDiedHears = p => !!G && !!G.evQ && zoneHears(G.p[other(p.key)], 'OPP_DIED');      // v192 "When opposing Spirits are destroyed"
const lostHeard = (p, s) => zoneHears(p, 'ALLY_LOST', s);   // someone can react to "an ally is lost"
function leaveStandby(p, s) {
  if (!removeFrom(p.standby, s)) return;
  const to = s.standbyTo || 'trash'; delete s.standbyTo;
  (to === 'removed' ? p.removed : p.trash).push(s);
}
function releaseStandby(force) {
  if (!G || !G.p) return;
  for (const k of ['player', 'opponent']) {
    const p = G.p[k]; if (!p || !p.standby) continue;
    for (const s of p.standby.slice()) if (force || !(G.evQ || []).some(e => e.inst === s)) leaveStandby(p, s);
  }
}
const poss = p => (p.key === 'player' && !p.cpu ? 'Your' : p.name + "'s");
const who = p => (p.key === 'player' && !p.cpu ? 'You' : p.name);

/* Key Card draws (house rule; owner 2026-11-15: +20%): with no copy in Hand or Field a draw takes a Key copy at KEY_WEIGHT x its
   natural chance, else a non-Key card; one rng() read, only while active (decks without a Key draw as before). */
const keyDrawActive = p => !!p.keySpirit && !(G && G.over) && !p.hand.some(h => h.id === p.keySpirit) && !fieldList(p).some(f => f.id === p.keySpirit);
function drawKeyFirst(p) {   // the pick moves to the front; later natural draws keep their order
  const ks = p.keySpirit, keys = [], rest = [];
  p.deck.forEach((d, i) => (d.id === ks ? keys : rest).push(i));
  if (!keys.length || !rest.length) return;
  const q = Math.min(1, KEY_WEIGHT * keys.length / p.deck.length), r = rng();
  const ix = r < q ? keys[Math.min(keys.length - 1, Math.floor(r / q * keys.length))] : rest[Math.min(rest.length - 1, Math.floor((r - q) / (1 - q) * rest.length))];
  if (ix) p.deck.unshift(p.deck.splice(ix, 1)[0]);
}
function draw(p, n) {
  let k = 0;
  if (typeof drawLocked === 'function' && drawLocked(p)) return 0;
  if (n > 1 && G && G.step !== 2 && typeof drawOneOnly === 'function' && drawOneOnly()) n = 1;
  for (; k < n && (upTop(p) || p.deck.length); k++) { if (upTop(p)) { p.hand.push(p.deckUp.shift()); continue; } if (p.keySpirit && keyDrawActive(p)) drawKeyFirst(p); p.hand.push(p.deck.shift()); }
  drawnEv(p, k);
  return k;
}
/* the owner's Hand grew by k through an own effect: the opponent sees an "opposing Hand increase" */
function handUp(p, k) { if (G && !G.over && k !== 0 && G.evQ) G.evQ.push({ type: 'HAND_UP', key: p.key, k, byOppFx: G.fxBy !== other(p.key), src: G.fxSrc, mute: drawnUp(p) }); }
function summon(p, inst, plan, opts) {
  if (CARDS[inst.id].type === 'Magic') return;      // PF1: a Magic is never summoned/deployed
  const card = CARDS[inst.id]; let c = opts && opts.costN != null ? opts.costN : effCost(p, card);
  if (opts && opts.viaShaman && card.shamanReduction) c = Math.max(0, card.cost - Object.values(card.reduction || {}).reduce((a, b) => a + b, 0)) + summonTaxOf(p, card);      // v201 "When summoning this card via Shamanism, fulfill all its reduction symbols"
  legacyPay(p, inst); io.view({ type: 'played', side: p.key, id: inst.id });
  inst.how = opts && opts.hs ? 'highSpeed' : cameFrom(p, inst); inst.noCharge = p.noChargeNow === true;
  inst.fromTrash = p.trash.includes(inst); removeFrom(p.hand, inst); removeFrom(p.soulState, inst); removeFrom(p.removed, inst); removeFrom(p.trash, inst); inst.inSoulState = false; inst.mirage = false; inst.fxUsed = {};   // Contract FAQ Q3: a new summon resets 'once per turn'; v0.50: Accel Spirits are summoned from the Removed Zone; v0.183 Immortality from the Trash
  const q = plan && plan.place && isSpiritForm(card) && validPlace(p, plan, minCores(card, p)) ? plan.place : null;      // Manual placement, checked against the state before the payment
  if (card.costAlt && card.costAlt.once && !(opts && opts.costN != null) && costAltActive(p, card)) (p.onceUsed = p.onceUsed || {})['costalt:' + plainName(card)] = G.turnNo;      // (Once per Turn: Same Name)
  const soulPaid = payCost(p, c, plan);
  inst.viaFC = false; inst.viaHS = false; inst.viaFx = false; inst.viaKind = null; inst.soulPaid = soulPaid; inst.soulLost = false; inst.cores = 0; inst.soul = false; inst.exhausted = false; inst.heavy = false; inst.noAB = false; inst.summonedTurn = G.turnNo; inst.bpMod = 0;
  if (isSpiritForm(card)) {
    let got;
    if (q) {
      got = { n: q.reserve | 0, soul: !!q.rsoul || !!q.fsoul }; p.reserve.n -= got.n; if (q.rsoul) p.reserve.soul = false;
      for (const [u, k] of Object.entries(q.by)) { fieldList(p).find(x => x.uid === Number(u)).cores -= k; got.n += k; }
      if (q.fsoul) fieldList(p).find(x => x.uid === q.fsoul).soul = false;
    } else got = takeCores(p, minCores(card, p), inst.uid);
    inst.cores += got.n; if (got.soul) inst.soul = true;
    p.spirits.push(inst);
    if (flagActive(p, 'SUMMON_EXHAUSTED', inst)) inst.exhausted = true;      // v403 BS53-026: "they are summoned in exhausted state"
  } else deployNexus(p, inst);
  log(`${who(p)} ${isSpiritForm(card) ? (p.cpu ? 'summons' : 'summon') : (p.cpu ? 'deploys' : 'deploy')} ${card.name} (paid ${c}).`);
  checkDepletion(p);
}
function setBurst(p, inst, mirage) {          // the Burst Area holds one card: a face-down Burst or a face-up Mirage
  removeFrom(p.hand, inst);
  if (mirage) {                                   // official rule: a Burst and a Mirage can both be in the Burst Area; a replaced Mirage returns to the Hand
    if (p.mirage) { p.mirage.mirage = false; p.hand.push(p.mirage); log(`${CARDS[p.mirage.id].name} returns to the Hand.`); }
    inst.mirage = true; p.mirage = inst; p.mirageSetThisTurn = true;
  } else {
    if (p.burst) { p.burst.mirage = false; p.trash.push(p.burst); }     // setting another Burst discards the old one
    inst.mirage = false; p.burst = inst; p.burstSetThisTurn = true;
  }
  log(mirage ? `${who(p)} ${p.cpu ? 'sets' : 'set'} a Mirage face up: ${CARDS[inst.id].name}.` : `${who(p)} ${p.cpu ? 'sets' : 'set'} a Burst.`);
}
/* v382 "When you / the opponent set(s) a Burst": BURST_SET for the setter's Field, OPP_BURST_SET for the other side (face-up Mirages do not count) */
async function fireBurstSet(p) { if (!G || G.over) return; await fireFxBoth([{ owner: p, trigger: 'BURST_SET', src: null, ctx: { fxSrc: FX_CUR && FX_CUR.p === p ? FX_CUR.src : null } }, { owner: G.p[other(p.key)], trigger: 'OPP_BURST_SET', src: null, ctx: {} }]); }
const mirageCost = (p, card) => Math.max(0, card.mirage.cost - reductionOf({ reduction: card.mirage.reduction }, fieldSymbols(p, false, true)));      // v669 the Mirage cost has its own reduction symbols, filled by the Field like any cost
const mirageUsable = (p, inst) => !!CARDS[inst.id].mirage && !p.mirageSetThisTurn && mirageCost(p, CARDS[inst.id]) <= coresAvailable(p);

/* Magic cards: [Main] in the Main Step, [Flash] also in the Flash Timings of a battle */
function magicFx(card, ctx) {                       // a Magic card can have a different effect for Main and Flash: magic.by = { MAIN: {...}, FLASH: {...} }
  const m = card.magic; if (!m) return null;
  if (m.by) { const b = m.by[String(ctx || 'main').toUpperCase()]; return b ? Object.assign({ timing: m.timing }, b) : null; }
  return m;
}
const magicSources = (p, ctx) => p.hand.concat(p.trash.filter(t => CARDS[t.id].type === 'Magic' && magicTrashOK(p, t) && magicUsable(p, t, ctx))).concat(magicSoulSrc(p, ctx));
function magicTargets(p, inst, ctx) {                    // null = no target needed, [] = needed but none available
  const m = magicFx(CARDS[inst.id], ctx); if (!m || !m.effect) return null;
  const fx = MAGIC_FX[m.effect]; if (!fx.side) return null;
  const q = fx.side === 'opp' ? G.p[other(p.key)] : p;
  return q.spirits.filter(sp => fx.ok(sp, m.value, m) && !(q === p && notForUlt(inst, sp, m.spiritOnly)) && !(q !== p && fxImmune(q, sp, { p, src: inst })));   // v0.58: unaffected opposing Spirits are no target; v0.264.2: "your Spirit" wording keeps off your Ultimate
}
/* v0.64 Soul Magic (Standard CR 12-2-1-2; Q&A 31159-31161): "If you control any <colour> symbol, you can use it with just the Soul Core".
   The Soul Core must be where costs are paid from (Reserve or a Field card, not the Life or Trash); the Spirit that shows the
   only matching symbol may give it. soulMagicHolder prefers the Reserve, then a card that keeps its level, then any Field card. */
function soulMagicHolder(p) {
  if (p.reserve.soul) return 'reserve';
  const f = fieldList(p).filter(x => x.soul);
  return f.find(x => !isSpiritForm(CARDS[x.id]) || spare(x) >= 1) || f[0] || null;
}
function soulMagicOK(p, card) {
  if (!card || !card.soulMagic || !p) return false;
  if (soulMagicHolder(p) === null) return false;
  if (fieldSymbols(p).some(a => a.includes(card.soulMagic))) return true;
  const fm = /symbols of all your "([^"]+)" family Spirits\/Nexuses are also treated as/.exec(card.text || '');      // v0.205 Diva On Stage: every "Diva" Spirit/Nexus also counts as the Soul Magic colour
  return !!fm && fieldList(p).some(f => cfam(CARDS[f.id], f).includes(fm[1]));
}
/* who pays how: an explicit choice (ch.soulMagic true/false) wins; otherwise Soul Magic when the normal cost cannot be paid,
   or for the CPU when the normal cost is 3 or more (one core instead of many) */
function soulMagicPick(p, card, ch) {
  if (!soulMagicOK(p, card)) return false;
  if (ch && ch.soulMagic != null) return ch.soulMagic === true;
  const c = effCost(p, card);
  return c > coresAvailable(p) || (!!p.cpu && c >= 3);
}
function magicUsable(p, inst, ctx, free) {   // free: "without paying the cost" (USE_FLASH)
  const card = CARDS[inst.id]; if (!card || (card.type !== 'Magic' && !(card.magic && card.magic.alsoMagic && ctx === 'flash' && p.hand.includes(inst)))) return false;      // v371 alsoMagic: a Spirit "also treated as a Magic card" can be used from the Hand only
  if (noMagicHit(p, card)) return false;      // v421 OPP_NO_MAGIC
  if (cardUseLocked(p, card) || (noHand(p) && p.hand.includes(inst))) return false;      // v584 OPP_CARD_LOCK_TURN
  const timing = card.magic ? card.magic.timing : ['MAIN'];
  if (ctx === 'flash' && !timing.includes('FLASH')) return false;
  if (ctx !== 'flash' && card.magic && card.magic.noMain) return false;   // v0.44 (Can't Use in Main)
  if (card.magic && card.magic.once && !(card.magic.once === 'MAIN' && ctx === 'flash') && p.onceUsed && p.onceUsed[magicOnceKey(card, ctx)] === G.turnNo) return false;      // v303 once per turn
  if (!free && effCostM(p, card) > coresAvailable(p) && !soulMagicOK(p, card) && !nsfOK(p, card)) return false;   // v0.64: Soul Magic pays with the Soul Core only
  if (magicFromTrash(p, inst) && !magicTrashOK(p, inst)) return false;
  const fm = magicFxAt(p, inst, ctx); if (card.magic && card.magic.by && !fm) return false;
  if (fm && fm.if && !fxIf(p, G.p[other(p.key)], fm.if)) return false;
  if (fm && fm.effect === 'ACTIONS') {                  // v0.41: usable when at least one action has its condition met and something to act on
    const c = { p, opp: G.p[other(p.key)], src: inst, ctx: {} };
    const can = a => { c.spiritOnly = actionSpiritOnly(fm, a); return actCan(c, a); };
    if (fm.actions.some(a => a.cost && !can(a))) return false;   // v0.43: an action marked "cost" (e.g. "by discarding a Crimson from your Hand") must be payable
    if (p.cpu && !fm.actions.some(a => !a.cost && (!a.if || (!a.if.prev && fxIf(c.p, c.opp, a.if, c.ctx))) && can(a)) && !fm.actions.every(a => a.cost)) return false;
  }
  if (!p.cpu) return true;      // PF1: a player may use a Magic that would do nothing; the CPU skips it
  const t = magicTargets(p, inst, ctx);
  return !(t && !t.length);
}
function magicText(card) {
  const m = card.magic; if (!m) return card.desc;
  if (m.by) return Object.entries(m.by).map(([k, b]) => `[${k === 'MAIN' ? 'Main' : 'Flash'}] ${MAGIC_FX[b.effect].text(b.value, b)}`).join(' ');
  return `${m.timing.map(x => '[' + (x === 'MAIN' ? 'Main' : 'Flash') + ']').join('')} ${m.effect ? MAGIC_FX[m.effect].text(m.value, m) : card.desc}`;
}
/* v392 STATIC MAGIC_WALL {colors} ("{{iw|Red/Purple}} (Opposing Turn) When the opponent uses a Red/Purple Magic effect, by exhausting this Spirit, negate that effect"; Ice Wall):
   called by castMagic after the cost is paid and before the effect; a refreshed Spirit of the other player (on that player's own opponent's turn only) is exhausted to cancel the effect (the Magic card still goes to the Trash).
   Not applied to a Magic cast from the Burst. The CPU always negates; a human is asked. */
async function magicWallNegate(p, opp, inst) {
  if (!G || G.active !== p.key) return false;
  const k = CARDS[inst.id], cols = k.colors || [k.symbol];
  const walls = opp.spirits.filter(s => !s.exhausted && fxEntries(s).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'MAGIC_WALL' && !(e.lv && !e.lv.includes(lvNo(s))) && e.colors.some(x => cols.includes(x))));
  if (!walls.length) return false;
  let w = walls[0];
  if (!opp.cpu) {
    const v = await ask({ title: '🧊 ' + esc(k.name), html: `The opponent used ${esc(k.name)}. Exhaust a Spirit to negate its effect?`, buttons: walls.map(s => ({ label: 'Exhaust ' + CARDS[s.id].name, cls: 'primary', value: s.uid })).concat([{ label: 'No', cls: 'blue', value: null }]) }, opp.key);
    w = v == null ? null : walls.find(s => s.uid === v) || walls[0];
  }
  if (!w) return false;
  w.exhausted = true; log(`${who(opp)} exhausts ${CARDS[w.id].name}: the effect of ${k.name} is negated.`);
  return true;
}
async function castMagic(p, ch) {                         // ch = { inst, target, plan }
  if (p.limbo !== ch.inst) lifeTaxPay(p, ch.inst); if (G.over) return;
  if (!ch.free) magicTaxPay(p);      // v550 MAGIC_SOUL_TAX_TURN
  const inst = ch.inst, fromTrash = magicFromTrash(p, inst), card = (inst.chgZone = p.trash.includes(inst) ? 'trash' : p.removed.includes(inst) ? 'removed' : 'hand', CARDS[inst.id]), m = magicFxAt(p, inst, ch.ctx), free = !!ch.free, sm = !free && soulMagicPick(p, card, ch), alt = !sm && !free && costAltActive(p, card), c = free ? 0 : effCostM(p, card), opp = G.p[other(p.key)];
  if (!sm && !free) legacyPay(p, inst);
  if (alt) { p.onceUsed = p.onceUsed || {}; p.onceUsed['costalt:' + plainName(card)] = G.turnNo; if (card.costAlt.bed) bedPay(p); if (card.costAlt.exhaust) { const x = costAltExhaustPick(p, card.costAlt); if (x) { x.exhausted = true; log(`${CARDS[x.id].name} is exhausted to pay for the Magic.`); } } }
  if (card.magic && card.magic.once && !(card.magic.once === 'MAIN' && ch.ctx === 'flash')) { p.onceUsed = p.onceUsed || {}; p.onceUsed[magicOnceKey(card, ch.ctx)] = G.turnNo; }      // v303
  inst.soulPaid = false;
  const smHolder = sm ? soulMagicHolder(p) : null;              // chosen before the card leaves the Hand (symbols stay as they are)
  removeFrom(p.hand, inst); if (fromTrash) { removeFrom(p.trash, inst); payTrashUse(p, card); } if (magicFromSoul(p, inst)) { removeFrom(p.soulState, inst); inst.inSoulState = false; }
  if (sm) {                                                     // v0.64 Soul Magic: the whole cost is the Soul Core, which goes to the Trash
    inst.soulPaid = true;
    if (smHolder === 'reserve') p.reserve.soul = false; else smHolder.soul = false;
    p.trashCores.soul = true;
  } else if (!free) inst.soulPaid = payCost(p, c, ch.plan);      // v370 "If (Soul Core) was used to pay the cost" on a Magic
  log(`${who(p)} ${p.cpu ? 'casts' : 'cast'} ${card.name}${fromTrash ? ' from the Trash' : ''} (${free ? 'without paying the cost' : sm ? 'Soul Magic: paid the Soul Core' : 'paid ' + c}).`);
  io.view({ type: 'effect', side: p.key, id: inst.id, text: String(magicText(card)).replace(/^(\[[^\]]*\])+ /, '').slice(0, 200), trg: '', magic: true });   // v0.205.2: the Effect Active panel also shows a cast Magic (display only)
  checkDepletion(p);
  const fromBurst = p.limbo === inst;                       // v0.44: cast from the Burst (burstFlash); maybeBurst moves it to the Trash afterwards
  await bpReachedCheck(p, 'base');
  let neg = false; const prevLimbo = p.limbo; if (!fromBurst) p.limbo = inst;   // the card being resolved is in no zone: count it while its effect runs (SIM invariants)
  try {
    if (!fromBurst && (neg = await magicWallNegate(p, opp, inst) || await negateUse(p, opp, inst))) { /* negated */ }
    else if (m && m.effect) {
      const fx = MAGIC_FX[m.effect], t = ch.target;
      if (!fx.side) await fx.apply(p, opp, null, m.value, m, inst);
      else if (t && (fx.side === 'opp' ? opp : p).spirits.includes(t) && fx.ok(t, m.value, m) && !(fx.side === 'opp' && fxImmune(opp, t, { p, src: inst }))) { const by = G.fxBy; G.fxBy = p.key; try { fx.apply(p, opp, t, m.value, m); } finally { G.fxBy = by; } }
      else log(`${card.name}: no valid target remains.`);
    } else log(`${card.name}: this effect is not implemented in this build.`);
  } finally { if (!fromBurst && p.limbo === inst) p.limbo = prevLimbo; }
  if (fromTrash && !card.magic.rtn) { toBanished(p, inst); log(`${card.name} is banished (used from the Trash).`); }
  else if (!fromBurst) {
    const sa = card.magic && card.magic.summonAfter && !G.over && canPlaceFree(p, inst) && !(card.magic.summonOnce && p.onceUsed && p.onceUsed['sumafter:' + plainName(card)] === G.turnNo);      // v373 alsoMagic: may be summoned free instead of going to the Trash
    if (sa && (p.cpu || await ask({ title: '✨ ' + esc(card.name), html: 'Summon this card without paying the cost?', buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'blue', value: false }] }, p.key))) {
      if (card.magic.summonOnce) { p.onceUsed = p.onceUsed || {}; p.onceUsed['sumafter:' + plainName(card)] = G.turnNo; }
      await summonFree(p, inst);
    } else if (inst.toBottom || inst.toField || inst.chg || inst.toBanish) { magicRest(p, inst); if (inst.soulIn) { inst.soulIn = false; await soulStateCores(p, inst); } } else magicToTrash(p, inst);
  }
  if (G && G.attacker && G.battleMagic) G.battleMagic.push({ key: p.key, inst });      // v0.78 Brilliance: Magic used during this battle
  /* v0.116 "When you use a <family>/<colour> Magic card": the Magic is in the Trash by now; a Burst is not a use of a Magic card */
  if (!fromBurst && G && !G.over) {
    p.magicTurn = (p.magicTurn && p.magicTurn.turn === G.turnNo) ? p.magicTurn : { turn: G.turnNo, cards: [], main: [] };
    p.magicTurn.cards.push(inst.id); if (ch.ctx === 'main') (p.magicTurn.main = p.magicTurn.main || []).push(p.magicTurn.cards.length - 1);      // v670 main: cast for its Main effect
    await fireFx(p, 'MAGIC_USED', null, { subject: inst });
    if (ch.ctx === 'flash') await fireFx(p, 'FLASH_RESOLVED', null, { subject: inst });      // v582 "after your Flash effect resolves" (Release)
    if (!G.over) await bpReachedCheck(p, 'fire', ch.ctx === 'flash');
    if (!neg) await useTaxed(p); await fireFx(opp, 'OPP_MAGIC_USED', null, { subject: inst });      // v284 "when the opponent uses a Magic card"
  }
  checkDepletion(p); checkDepletion(opp);
}

/* manual core movement during the Main Step */
/* v0.126.0 U14d3: display-only record of one core moving (a uid or 'reserve' at each end); the web host flies it, other hosts ignore it */
const coreEv = (p, kind, from, to, nth) => (typeof from === 'number' && (to === 'void' ? nexusVoided(p, from) : nexusCoresDown(p, from)), io.view({ type: 'core', side: p.key, kind, from, to, nth }));
const coreEvN = (p, from, to, n, soul) => { for (let i = 0; i < Math.min(n, 5); i++) coreEv(p, 'core', from, to, i); if (soul) coreEv(p, 'soul', from, to, Math.min(n, 5)); };   // v0.149.0: n gems fly one after the other (display cue only)
function addCore(p, f) { if (p.reserve.n > 0) { coreEv(p, 'core', 'reserve', f.uid); p.reserve.n--; f.cores++; return true; } return false; }
function removeCore(p, f) { if (f.cores > 0) { coreEv(p, 'core', f.uid, 'reserve'); f.cores--; p.reserve.n++; checkDepletion(p); return true; } return false; }
function moveSoulTo(p, f) {
  if (f.soul) return 'already';
  if (p.reserve.soul) { coreEv(p, 'soul', 'reserve', f.uid); p.reserve.soul = false; f.soul = true; return 'ok'; }
  const from = fieldList(p).find(x => x.soul);
  if (!from) return 'none';
  if (spare(from) < 1) return 'deplete';
  coreEv(p, 'soul', from.uid, f.uid); from.soul = false; f.soul = true; return 'ok';
}
function moveCore(p, from, to) {
  if (from === to || from.cores < 1 || isGW(from) || isGW(to) || coreMoveLocked(p)) return false;     // manual p. 22: Grandwalker cores cannot be moved, nor moved onto one
  coreEv(p, 'core', from.uid, to.uid); from.cores--; to.cores++; checkDepletion(p); return true;
}
function swapSoul(p, withSoul, other) {       // Soul Core and a normal core trade places (totals unchanged, nothing depletes)
  if (!withSoul.soul || other.cores < 1 || withSoul === other || isGW(other) || isGW(withSoul)) return false;
  coreEv(p, 'soul', withSoul.uid, other.uid); coreEv(p, 'core', other.uid, withSoul.uid);
  withSoul.soul = false; withSoul.cores++; other.cores--; other.soul = true; return true;
}
function returnSoul(p, f) {
  if (!f.soul) return 'none';
  if (isSpiritForm(CARDS[f.id]) && spare(f) < 1) return 'deplete';
  coreEv(p, 'soul', f.uid, 'reserve'); f.soul = false; p.reserve.soul = true; return 'ok';
}

