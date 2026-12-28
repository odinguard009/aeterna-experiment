/* Generic actions, conditions and marks added for the Standard sets 26RSD11, 26RSD12 and 26RCB02 (schema 662). */
/* What an effect of a player did this turn: G.p[x].turnNotes = {t, L: [{k, fam}]}.
   k 'milled' (own effects discarded from the opposing Deck), 'depleted' / 'returned' (an opposing card left through an own effect; fam = the families of
   the card whose effect it was), 'lost' (an own Spirit was destroyed, any cause; fam = its own families). Read by the conditions below. */
function turnNote(p, k, inst, cards, crush) {
  if (!p || !G) return;
  if (!p.turnNotes || p.turnNotes.t !== G.turnNo) p.turnNotes = { t: G.turnNo, L: [] };
  p.turnNotes.L.push({ k, fam: inst && CARDS[inst.id] ? (CARDS[inst.id].families || []).slice() : [] });
  if (k === 'milled' && inst && G.evQ && zoneHears(p, 'OPP_MILLED')) G.evQ.push({ type: 'OPP_MILLED', key: p.key, src: inst, cards, crush });
}
const turnNoted = (p, k, fam) => !!G && !!p.turnNotes && p.turnNotes.t === G.turnNo && p.turnNotes.L.some(x => x.k === k && (!fam || x.fam.includes(fam)));
const fxLeft = (owner, k) => { if (G && G.fxBy && G.fxBy !== owner.key) turnNote(G.p[G.fxBy], k, G.fxSrc); };

FX_TRIGGERS.push('ALLY_SUMMON_FX', 'OPP_REFRESHED', 'OPP_BP0'); STATIC_FLAGS.push('MILL_OPP_PLUS');
Object.assign(FX_TRIGGER_TEXT, { ALLY_SUMMON_FX: 'When your Spirit activates its When Summoned effect', OPP_REFRESHED: 'When an opposing Spirit refreshes', OPP_BP0: 'When an opposing Spirit is brought to 0 BP' });
/* conditions: milledOppTurn (bool), depletedByFam / returnedByFam / lostFam / legacyFam ("<family>"), pickedMatch {match}, pickedBpGe */
const FX_COND2 = {
  /* twoOf [match, match]: "a red and a purple Spirit": two different Spirits of yours (Q&A BS09-072: one Spirit of both colours is not enough) */
  twoOf: { ok: v => Array.isArray(v) && v.length === 2 && v.every(hasMatch), is: (o, v) => o.spirits.some(a => fxMatch(CARDS[a.id], v[0], a) && o.spirits.some(b => b !== a && fxMatch(CARDS[b.id], v[1], b))) },
  /* v682 hasContract "<name>": a Contract Spirit with that name on your Field, in your Soul State or under a Spirit; ownColorsGe {n, match}: your <match> cards have N or more colours together (one card of six colours is enough, official Q&A CB31-004) */
  hasContract: { ok: v => (typeof v === 'string' && !!v) || (hasMatch(v) && (v.noSoul == null || v.noSoul === true)), is: (o, v) => { const F = fieldList(o), { noSoul, ...m } = typeof v === 'string' ? { name: [v] } : v; return F.concat(noSoul ? [] : o.soulState, ...F.map(f => f.under || [])).some(f => fxMatch(CARDS[f.id], { type: 'Spirit', ...m, contract: true })); } },      // v689 a match; noSoul: pre-advent cards count, the Soul State does not
  viaTrash: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.selfInst && x.selfInst.fromTrash) === v },      // v689 (When Summoned) "if it was summoned from the Trash"
  ownColorsGe: { ok: v => !!v && Number.isInteger(v.n) && v.n >= 2 && hasMatch(v.match), is: (o, v) => new Set(fieldList(o).filter(f => fxMatch(CARDS[f.id], v.match, f)).flatMap(f => ccolors(CARDS[f.id], f).filter(c => COLORS.includes(c)))).size >= v.n },
  viaManifest: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.selfInst && x.selfInst.viaKind === 'mani') === v },
  /* v673 every: [conditions]: all of them (for two conditions with the same key); subjLvIn: the level of the Spirit the trigger names; onlyOwn {match, type}: "if your only <type>s are <match>" (Soul State and pre-advent cards included for Spirits);
     haveAny <match>: a card on your Field, a Brave combined there or your set Mirage; peekedOdd: the Cost seen by PEEK_OPP_BURST; ownSummonNo: this is your Nth summon this turn */
  every: { ok: v => Array.isArray(v) && v.length > 1 && v.every(x => !!x && typeof x === 'object' && Object.keys(x).every(k => FX_COND_KEYS.has(k))), is: (o, v, x) => v.every(q => fxIf(o, G.p[other(o.key)], q, x)) },
  subjLvIn: { ok: v => Array.isArray(v) && v.length > 0 && v.every(Number.isInteger), is: (o, v, x) => !!(x && x.subject) && v.includes(lvNo(x.subject)) },
  onlyOwn: { ok: v => !!v && ['Spirit', 'Nexus'].includes(v.type) && hasMatch(v.match), is: (o, v) => {
    const L = v.type === 'Nexus' ? o.nexus : o.spirits.concat(o.soulState.filter(s => CARDS[s.id].type === 'Spirit'), o.spirits.flatMap(s => s.under || []));
    return L.length > 0 && L.every(s => fxMatch(CARDS[s.id], v.match, s)); } },
  haveAny: { ok: v => hasMatch(v), is: (o, v) => fieldList(o).flatMap(s => [s, ...bravesOf(s)]).concat(o.mirage ? [o.mirage] : []).some(s => fxMatch(CARDS[s.id], v, s)) },
  /* v673 haveSoul: like haveAny, Spirits only, with the Soul State; nameTotal {n, match}: matching cards on the Field, in the Trash and under Spirits together; selfIs / selfBraved: the card with the effect */
  haveSoul: { ok: v => hasMatch(v), is: (o, v) => o.spirits.concat(o.soulState.filter(s => CARDS[s.id].type === 'Spirit')).some(s => fxMatch(CARDS[s.id], v, s)) },
  nameTotal: { ok: v => !!v && Number.isInteger(v.n) && v.n >= 1 && hasMatch(v.match), is: (o, v) => fieldList(o).flatMap(s => [s].concat(s.under || [])).concat(o.trash).filter(s => fxMatch(CARDS[s.id], v.match)).length >= v.n },
  selfIs: { ok: v => hasMatch(v), is: (o, v, x) => !!(x && x.selfInst && CARDS[x.selfInst.id]) && fxMatch(CARDS[x.selfInst.id], v, x.selfInst) },
  selfBraved: { ok: v => typeof v === 'boolean' || hasMatch(v), is: (o, v, x) => { const f = x && x.selfInst; return typeof v === 'boolean' ? !!(f && f.brave) === v : !!f && bravesOf(f).some(b => fxMatch(CARDS[b.id], v, b)); } },      // v691 a match: "while combined with <name>"
  /* v691 soulNexus <match>: a Nexus of yours on the Field or in the Soul State */
  soulNexus: { ok: v => hasMatch(v), is: (o, v) => o.nexus.concat(o.soulState.filter(s => CARDS[s.id].type === 'Nexus')).some(s => fxMatch(CARDS[s.id], v, s)) },
  viaFxOf: { ok: v => hasMatch(v), is: (o, v, x) => { const s = x && 'fxSrc' in x ? x.fxSrc : FX_CUR && FX_CUR.p === o ? FX_CUR.src : null; return !!s && !!CARDS[s.id] && fxMatch(CARDS[s.id], v, s); } },      // "when an effect of your <match> sets a Burst"
  peekedOdd: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!x && x.peekCost != null && (x.peekCost % 2 === 1) === v },
  /* viaAdvent 'any' | 'contract' (ALLY_SUMMONED with alsoAdvent: the event is an Advent, not a summon); subjViaHS / subjManifest: how the summoned ally came; ownAttacker: "while your <match> is attacking" */
  viaAdvent: { ok: v => ['any', 'contract'].includes(v), is: (o, v, x) => !!x && !!x.adv && (v === 'any' || !!(x.subject && x.subject.caSrc)) },
  subjViaHS: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.subject && x.subject.viaHS) === v },
  subjManifest: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.subject && x.subject.viaKind === 'mani') === v },
  subjFromTrash: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.subject && x.subject.fromTrash) === v },      // v672 "when a Spirit is summoned from your Trash"
  viaShowUp: { ok: v => v === true || hasMatch(v), is: (o, v, x) => !!(x && x.selfInst && x.selfInst.viaKind === 'show') && (v === true || fxMatch(CARDS[x.selfInst.showBy], v)) },      // v673 "if summoned via (a <match> Spirit's) Show Up"
  subjViaShowUp: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.subject && x.subject.viaKind === 'show') === v },
  viaBurst: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.selfInst && x.selfInst.viaKind === 'burst') === v },      // v672 "if summoned via a Burst effect"
  ownAttacker: { ok: v => hasMatch(v), is: (o, v) => !!G && !!G.attacker && o.spirits.includes(G.attacker) && fxMatch(CARDS[G.attacker.id], v, G.attacker) },
  milledOppTurn: { ok: v => typeof v === 'boolean', is: (o, v) => turnNoted(o, 'milled') === v },
  depletedByFam: { ok: v => typeof v === 'string' && !!v, is: (o, v) => turnNoted(o, 'depleted', v) },
  returnedByFam: { ok: v => typeof v === 'string' && !!v, is: (o, v) => turnNoted(o, 'returned', v) },
  lostFam: { ok: v => typeof v === 'string' && !!v, is: (o, v) => turnNoted(o, 'lost', v) },
  legacyMatchGe: { ok: v => !!v && Number.isInteger(v.n) && v.n >= 1 && hasMatch(v.match), is: (o, v, x) => !!x && !!x.selfInst && (x.selfInst.legacyN || 0) >= v.n && (x.selfInst.legacyCards || []).filter(id => fxMatch(CARDS[id], v.match)).length >= v.n },      // v671 "if you banished N or more <X> cards via this Legacy"
  legacyFam: { ok: v => typeof v === 'string' && !!v, is: (o, v, x) => !!x && !!x.selfInst && (x.selfInst.legacyN || 0) > 0 && (x.selfInst.legacyCards || []).some(id => (CARDS[id].families || []).includes(v)) },
  pickedMatch: { ok: v => hasMatch(v), is: (o, v, x) => !!x && !!x.picked && fxMatch(CARDS[x.picked.id], v, x.picked) },
  ownBraveColor: { ok: v => COLORS.includes(v), is: (o, v) => fieldList(o).some(s => [s, ...bravesOf(s)].some(b => b && CARDS[b.id].type === 'Brave' && ccolors(CARDS[b.id], b).includes(v))) },      // v671 "if you have a <color> Brave": combined or in Spirit state
  battleBlocked: { ok: v => typeof v === 'boolean', is: (o, v) => (!!G && G.blockedNo === G.battleNo) === v },      // v671 "at the end of a blocked battle"
  setGe: { ok: v => Number.isInteger(v) && v >= 1 && v <= 3, is: (o, v) => (o.burst ? 1 : 0) + (o.mirage && o.mirage !== o.burst ? 1 : 0) >= v },      // v671 "if you have N or more cards set": the Burst and the Mirage
  fieldGe: { ok: v => !!v && Number.isInteger(v.n) && v.n >= 1 && hasMatch(v.match), is: (o, v) => [...new Set(fieldList(o).flatMap(s => [s, ...bravesOf(s)]))].filter(b => b && fxMatch(CARDS[b.id], v.match, b)).length >= v.n },      // v672 "if you have N or more <X> cards in total": combined Braves count
  symbolAny: { ok: v => Array.isArray(v) && v.length >= 1 && v.every(k => COLORS.includes(k)), is: (o, v) => v.some(k => (symbolsOn(o)[k] || 0) >= 1) },      // v671 "if you have a Red/Purple/Yellow symbol"
  destroyedBpLe: { ok: v => Number.isInteger(v) && v >= 1000, is: (o, v, x) => !!x && x.destroyedBp != null && x.destroyedBp <= v },      // v673 "if this effect destroyed a target with BP N or less"
  pickedBpGe: { ok: v => Number.isInteger(v) && v >= 1000, is: (o, v, x) => !!x && !!x.picked && o.spirits.includes(x.picked) && bpOf(x.picked) >= v },
};
for (const k of Object.keys(FX_COND2)) FX_COND_KEYS.add(k);
const cond2Ok = (k, v) => Object.prototype.hasOwnProperty.call(FX_COND2, k) && FX_COND2[k].ok(v);
const cond2Is = (owner, c, ctx) => Object.keys(c).every(k => !Object.prototype.hasOwnProperty.call(FX_COND2, k) || FX_COND2[k].is(owner, c[k], ctx));

/* GRANT_FX later: "during this turn, when your <match> Spirit attacks, ..." belongs to the player, not to the Spirits on the field: a Spirit summoned after the Magic has it too.
   The attacker gets the effect for its battle when the attack is declared (08-battle.js). */
function turnGrantAdd(c, a) {
  const p = c.p; (p.turnGrants = (p.turnGrants || []).filter(g => g.turnNo === G.turnNo)).push({ e: parseEffects([a.fx]).effects[0], match: a.match, turnNo: G.turnNo });
  log(`${CARDS[c.src.id].name}: works this turn when your matching Spirits attack.`);
}
function turnGrantsOn(p, att) {
  for (const g of p.turnGrants || []) if (g.turnNo === G.turnNo && (!g.match || fxMatch(CARDS[att.id], g.match, att))) (att.grantFx = att.grantFx || []).push({ e: g.e, until: 'battle', turnNo: G.turnNo, battleNo: G.battleNo });
}

/* STATIC MILL_OPP_PLUS {n} ("all your Spirits discard +N cards from the opposing Deck via their effects"): only when at least one card is discarded (Q31968). */
function millOppPlus(p, src) {
  const st = G && src && CARDS[src.id].type; if (st !== 'Spirit' && st !== 'Magic') return 0;
  const opp = G.p[other(p.key)]; let n = 0;
  for (const f of fieldList(p)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && !e.crush && e.flag === 'MILL_OPP_PLUS' && (st === 'Spirit' || e.magic) && (!e.lv || e.lv.includes(lvNo(f))) && fxIf(p, opp, e.if, { selfInst: f })) n += e.n || 1;
  return n;
}
/* RUMBLE_BONUS {n}: "target your attacking Spirit; during this battle, the number of its Rumble gets +n" (added before the blocker's cost is subtracted) */
FX_ACTIONS.RUMBLE_BONUS = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && Object.keys(a).every(k => ['do', 'if', 'n'].includes(k)),
  txt: a => `during this battle, the Rumble number of your attacking Spirit gets +${a.n}`,
  can: c => !!G.attacker && c.p.spirits.includes(G.attacker) && cardHasKeyword(CARDS[G.attacker.id], 'Rumble'),
  run: async (c, a) => { const t = G.attacker; if (!FX_ACTIONS.RUMBLE_BONUS.can(c)) { c.ctx.did = false; return; } t.rumbleB = { b: G.battleNo, n: (t.rumbleB && t.rumbleB.b === G.battleNo ? t.rumbleB.n : 0) + a.n }; log(`${_nm(c)}: the Rumble number of ${CARDS[t.id].name} gets +${a.n} during this battle.`); } };
const rumbleBonus = s => (s && s.rumbleB && s.rumbleB.b === G.battleNo ? s.rumbleB.n : 0);

/* TARGET_OPP {n, upTo, nPer: {per, n}, plusPer: per, by: 'opp', <filters>, need: <condition>, then: <one action> | mark}: "Target N opposing Spirits <filter>. <do this to them>."
   The targets are picked once (by: 'opp' = the opponent chooses); `then` is any action on opposing Spirits, run once per target with only that Spirit as candidate (ctx.only).
   mark: noBlockTurn / noBlockBattle "it can't block", noLifeBattle "during this battle, your Life can't be reduced by it", soulToReserve "send its Soul Core to the Reserve". */
const TARGET_FILTERS = {
  costLe: (t, v) => ccost(CARDS[t.id], t) <= v, bpLe: (t, v) => bpOf(t) <= v, lv: (t, v) => lvNo(t) === v, coresGe: (t, v) => totalCores(t) >= v, coresLe: (t, v) => totalCores(t) <= v,
  noSoul: t => !t.soul, soul: t => !!t.soul, exhausted: t => !!t.exhausted, refreshed: t => !t.exhausted, fighting: t => t === G.attacker || t === G.blocker, attacking: t => t === G.attacker,
};
const TARGET_MARKS = {
  noBlockTurn: { txt: "can't block during this turn", go: t => { t.noBlockT = G.turnNo; } },
  noBlockBattle: { txt: "can't block during this battle", go: t => { t.noBlockB = G.battleNo; } },
  noLifeBattle: { txt: "can't reduce your Life during this battle", go: (t, c) => { t.lifeShield = { turn: G.turnNo, key: c.p.key, b: G.battleNo }; } },
  soulToReserve: { txt: 'loses its Soul Core to the Reserve', go: (t, c) => { if (!t.soul) return; coreEvN(c.opp, t.uid, 'reserve', 0, true); t.soul = false; c.opp.reserve.soul = true; checkDepletion(c.opp); } },
};
FX_ACTIONS.TARGET_OPP = {
  chk: a => Object.entries(a).every(([k, v]) => k === 'do' || k === 'if' || (k in TARGET_FILTERS ? (/(Le|Ge|^lv)$/.test(k) ? Number.isInteger(v) && v >= 0 : v === true)
    : k === 'n' ? Number.isInteger(v) && v >= 1 && v <= 3 : k === 'upTo' ? v === true : k === 'by' ? v === 'opp' : k === 'nPer' ? !!v && perOk(v.per) && Number.isInteger(v.n) && v.n >= 1 && v.n <= 5 : k === 'plusPer' ? perOk(v)
    : k === 'need' ? !!v && !parseCond(v).error : k === 'mark' ? v in TARGET_MARKS && a.then == null : k === 'then' ? !!v && v.do !== 'TARGET_OPP' && v.do !== 'BY' && !parseActionList([v]).error : false)) && (a.then != null || a.mark != null),
  txt: a => `${a.by ? 'the opponent targets' : 'target'} ${a.nPer ? 'an opposing Spirit for every ' + a.nPer.n + ' matching Spirits you control' : a.n > 1 ? (a.upTo ? 'up to ' : '') + a.n + ' opposing Spirits' : 'an opposing Spirit'}${a.exhausted ? ' (exhausted)' : a.refreshed ? ' (refreshed)' : ''}${a.costLe != null ? ' of cost ' + a.costLe + ' or less' : ''}${a.coresGe ? ' with ' + a.coresGe + ' or more cores' : ''}: ${a.mark ? 'it ' + TARGET_MARKS[a.mark].txt : FX_ACTIONS[a.then.do].txt(a.then)}`,
  cands: (c, a) => c.opp.spirits.filter(t => Object.keys(TARGET_FILTERS).every(k => a[k] == null || TARGET_FILTERS[k](t, a[k]))),
  count: (c, a) => (a.nPer ? Math.floor(perCount(c.p, a.nPer.per, c.opp) / a.nPer.n) : a.n || 1) + (a.plusPer ? perCount(c.p, a.plusPer, c.opp) : 0),
  can: (c, a) => FX_ACTIONS.TARGET_OPP.count(c, a) > 0 && (!a.need || fxIf(c.p, c.opp, a.need, { selfInst: c.src, selfUid: c.src.uid })) && FX_ACTIONS.TARGET_OPP.cands(c, a).length > 0,
  run: async (c, a) => {
    if (!FX_ACTIONS.TARGET_OPP.can(c, a)) { c.ctx.did = false; return; }
    const L = FX_ACTIONS.TARGET_OPP.cands(c, a), n = Math.min(L.length, FX_ACTIONS.TARGET_OPP.count(c, a)), T = [];
    if (a.by) for (let j = 0; j < n; j++) {      // the CPU gives up its weakest Spirits
      const R = L.filter(t => !T.includes(t)), t = c.opp.cpu ? R.slice().sort((x, y) => (bpOf(x) - bpOf(y)) || (x.cores - y.cores))[0] : await fxPickTarget(Object.assign({}, c, { p: c.opp, opp: c.p }), R, `✨ <b>${esc(_nm(c))}</b><br>The opponent's effect: choose one of your Spirits (glowing).`);
      if (!t) break; T.push(t);
    } else T.push(...await pickOppSpirits(c, L, n, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Spirit${n > 1 ? 's' : ''} to target (glowing).`, a.upTo));
    let did = false;
    for (const t of T) {
      if (G.over || !c.opp.spirits.includes(t)) continue;
      if (a.mark) { TARGET_MARKS[a.mark].go(t, c); log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} ${TARGET_MARKS[a.mark].txt}.`); did = true; continue; }
      const keep = c.ctx.only; c.ctx.only = [t]; c.ctx.did = true;
      try { if (actCan(c, a.then)) await actRun(c, a.then); else c.ctx.did = false; } finally { c.ctx.only = keep; }
      if (c.ctx.did !== false) did = true;
    }
    c.ctx.did = did; io.view({ type: 'board' });
  } };

/* TARGET_OWN {names, match, n, op, bp, fx, noAttackLe}: "Target your "A" and "B", one of each" (names: one Spirit per name, the ones you have) or n (1-3) matching Spirits.
   op: 'bp' (+bp this turn; step: true = during this step only), 'refresh', 'bpOrRefresh' ("if it's refreshed, +N BP this turn; if it's exhausted, refresh it"), 'fx' (gives an effect this turn).
   noAttackLe (with refresh): "if N or less Spirits were targeted, they can't attack this turn" (Q31984: also one that was already refreshed). */
FX_ACTIONS.TARGET_OWN = {
  chk: a => Object.keys(a).every(k => ['do', 'if', 'names', 'match', 'n', 'op', 'bp', 'fx', 'step', 'noAttackLe'].includes(k)) && (a.step == null || (a.step === true && a.op === 'bp')) && ['bp', 'refresh', 'bpOrRefresh', 'fx'].includes(a.op) && (a.match == null || hasMatch(a.match)) && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && !a.names))
    && (a.names == null || (Array.isArray(a.names) && a.names.length >= 2 && a.names.length <= 4 && a.names.every(x => typeof x === 'string' && x))) && (/^bp/.test(a.op) ? Number.isInteger(a.bp) && a.bp >= 1000 : a.bp == null)
    && (a.op === 'fx' ? !!a.fx && a.fx.trigger !== 'STATIC' && !parseEffects([a.fx]).error : a.fx == null) && (a.noAttackLe == null || (a.op === 'refresh' && Number.isInteger(a.noAttackLe))),
  txt: a => `target ${a.names ? 'your ' + a.names.map(x => '"' + x + '"').join(' and ') + ', one of each' : a.n > 1 ? a.n + ' of your matching Spirits' : 'one of your matching Spirits'}: ${a.op === 'bp' ? '+' + a.bp + ' BP this ' + (a.step ? 'step' : 'turn') : a.op === 'refresh' ? 'refresh' : a.op === 'fx' ? 'it gains an effect this turn' : '+' + a.bp + ' BP this turn if it is refreshed, refresh it if it is exhausted'}`,
  cands: (c, a) => ownTargetCands(c, { match: a.match }).filter(s => !a.names || a.names.some(n => CARDS[s.id].name.includes(n))),
  can: (c, a) => { const L = FX_ACTIONS.TARGET_OWN.cands(c, a); return a.op === 'refresh' ? L.some(s => s.exhausted) : L.length > 0; },
  run: async (c, a) => {
    const L = FX_ACTIONS.TARGET_OWN.cands(c, a), T = [], worth = s => (a.op === 'refresh' || a.op === 'bpOrRefresh' ? (s.exhausted ? 1e6 : 0) : 0) + bpOf(s);
    const groups = a.names ? a.names.map(n => () => L.filter(s => CARDS[s.id].name.includes(n) && !T.includes(s))) : Array.from({ length: a.n || 1 }, () => () => L.filter(s => !T.includes(s)));
    for (let j = 0; j < groups.length; j++) {
      const R = groups[j](); if (!R.length) continue;
      const t = R.length === 1 ? R[0] : c.p.cpu ? R.slice().sort((x, y) => worth(y) - worth(x))[0] : await fxPickTarget(c, R, `✨ <b>${esc(_nm(c))}</b><br>Tap one of your ${a.names ? '"' + esc(a.names[j]) + '"' : 'Spirits'} (glowing).`);
      if (t) T.push(t);
    }
    if (!T.length) { c.ctx.did = false; return; }
    c.ctx.picked = T[0];
    for (const t of T) {
      const up = a.op === 'refresh' || (a.op === 'bpOrRefresh' && t.exhausted);
      if (a.op === 'fx') { const e = parseEffects([a.fx]).effects[0]; (t.grantFx = (t.grantFx || []).filter(g => g.until === 'battle' ? g.battleNo === G.battleNo : g.turnNo === G.turnNo)).push({ e, until: 'turn', turnNo: G.turnNo, battleNo: G.battleNo }); log(`${_nm(c)}: ${CARDS[t.id].name} gains an effect this turn.`); }
      else if (a.step) { const o = t.bpStep; t.bpStep = { t: G.turnNo, s: G.step, n: a.bp + (o && o.t === G.turnNo && o.s === G.step ? o.n : 0) }; log(`${_nm(c)}: ${CARDS[t.id].name} gains +${a.bp} BP this step.`); }
      else if (!up) { t.bpMod = (t.bpMod || 0) + a.bp; log(`${_nm(c)}: ${CARDS[t.id].name} gains +${a.bp} BP this turn.`); }
      else if (t.exhausted) { refreshOne(t); log(`${CARDS[t.id].name} is refreshed.`); await fireFx(c.p, 'REFRESHED', t, {}); }
      if (a.noAttackLe != null && T.length <= a.noAttackLe) { t.noAtkTurn = G.turnNo; log(`${CARDS[t.id].name} can't attack this turn.`); }
    }
    io.view({ type: 'board' });
  } };

/* REVEAL_DISCARD {match}: "reveal a card from your decktop; if it's a <match> card, discard it. Return the rest to the decktop or deckbottom" */
FX_ACTIONS.REVEAL_DISCARD = { chk: a => hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'match'].includes(k)),
  txt: () => 'reveal a card from your decktop; discard it if it matches, else return it to the decktop or the deckbottom', can: c => c.p.deck.length > 0,
  run: async (c, a) => {
    c.p.revealed = c.p.deck.splice(0, 1); const x = c.p.revealed[0]; if (!x) { c.ctx.did = false; return; }
    log(`${_nm(c)}: ${who(c.p)} ${c.p.cpu ? 'reveals' : 'reveal'} ${CARDS[x.id].name}.`); io.view({ type: 'board' }); await revealedFx(c.p); c.p.revealed.length = 0; c.ctx.picked = x;
    if (fxMatch(CARDS[x.id], a.match)) { c.p.trash.push(x); log(`${_nm(c)}: ${CARDS[x.id].name} is discarded.`); io.view({ type: 'board' }); return; }
    c.ctx.did = false;
    const top = !c.p.cpu && (await ask({ title: `✨ ${_nm(c)}`, peek: true, html: 'Return the revealed card to the top or the bottom of your Deck?', cards: cardIds([x]), buttons: [{ label: 'Decktop', cls: 'primary', value: true }, { label: 'Deckbottom', cls: 'blue', value: false }] }, c.p.key)) === true;
    if (top) c.p.deck.unshift(x); else c.p.deck.push(x);
  } };
/* HAND_DOWN_TO_OPP: "return cards from your Hand to the deckbottom in any order until it has as many cards as the opposing Hand or less" */
FX_ACTIONS.HAND_DOWN_TO_OPP = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'return cards from your Hand to the deckbottom until you have no more than the opponent',
  can: c => c.p.hand.length > c.opp.hand.length,
  run: async c => {
    let k = 0;
    while (c.p.hand.length > c.opp.hand.length) {
      const L = c.p.hand, d = (c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${_nm(c)}`, `Return a card from your Hand to the deckbottom (${L.length - c.opp.hand.length} left).`, false)) || L[0];
      removeFrom(c.p.hand, d); c.p.deck.push(d); k++;
    }
    if (!k) { c.ctx.did = false; return; }
    log(`${_nm(c)}: ${k} card${k === 1 ? '' : 's'} from ${poss(c.p)} Hand return to the deckbottom.`); io.view({ type: 'board' });
  } };
/* SUMMON_SELF_TRASH_PAID: "you can summon this card from the Trash" (its cost is paid as usual) */
FX_ACTIONS.SUMMON_SELF_TRASH_PAID = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'summon this card from the Trash (paying its cost)',
  can: c => c.p.trash.includes(c.src) && !trashLocked(c.src) && canPlacePaid(c.p, c.src),
  run: async c => { c.ctx.did = FX_ACTIONS.SUMMON_SELF_TRASH_PAID.can(c) && !!(await summonPaid(c.p, c.src)); } };

/* ACTIVATE_SUMMONED self: "activate one of this Spirit's When Summoned effects" (Encore). Whoever activates it, the effect's own condition must hold and ALLY_SUMMON_FX hears it. */
(() => {
  const A = FX_ACTIONS.ACTIVATE_SUMMONED, chk = A.chk, cands = A.cands, txt = A.txt;
  A.eff = (c, t) => fxEntries(t).map(x => x.e).find(e => e.trigger === 'SUMMONED' && !(e.lv && !e.lv.includes(lvNo(t))) && !e.alsoAdvent && fxIf(c.p, c.opp, e.if, { selfInst: t, selfUid: t.uid }) && fxCan({ p: c.p, opp: c.opp, src: t, ctx: { selfInst: t, selfUid: t.uid } }, e));
  A.chk = a => a.self === true ? a.match == null : a.self == null && chk(a);
  A.txt = a => a.self ? "activate one of this Spirit's When Summoned effects" : txt(a);
  A.cands = (c, a) => a.self ? [c.src].filter(s => c.p.spirits.includes(s) && !s.noFx && !!A.eff(c, s)) : cands(c, a);
})();
/* the activated effect itself says "you can": a human may decline it */
const yesNo = async (c, t, e) => c.p.cpu !== false || !!(await ask({ title: `✨ ${CARDS[t.id].name}`, peek: true, cards: cardIds([t]), html: `<span class="fx-tag fxt-opt">Optional</span> You can ${esc(fxDescribe(e))}.`,
  buttons: [{ label: 'Yes · Use Effect', cls: 'primary', value: true }, { label: 'No · Skip', cls: 'cancel', value: false }] }, c.p.key));
/* ALLY_SUMMON_FX "when your <match> Spirit activates its When Summoned effect": queued behind the effect that just resolved */
function summonFxDone(p, s) {
  if (!G || G.over || !fieldList(p).some(f => fxEntries(f).some(({ e }) => e.trigger === 'ALLY_SUMMON_FX'))) return;
  G.derivedQ = (G.derivedQ || []).concat([{ owner: p, trigger: 'ALLY_SUMMON_FX', src: null, ctx: { subject: s } }]);
}
/* OPP_BP0 "when an opposing Spirit is brought to 0 BP" (BS73-043): once each time its BP falls to 0, whether or not it then leaves the Field; looked at after every effect and right before a Spirit leaves. */
function bp0Scan() {
  if (!G || !G.evQ) return;
  for (const o of [G.p.player, G.p.opponent]) {
    if (!fieldList(G.p[other(o.key)]).some(f => fxEntries(f).some(({ e }) => e.trigger === 'OPP_BP0'))) continue;
    for (const s of o.spirits) { const k = lvIndex(s); if (k < 0) continue;
      if (bpOf(s) > 0) s.bp0 = false; else if (!s.bp0 && (CARDS[s.id].levels[k] || {}).bp > 0) { s.bp0 = true; G.evQ.push({ type: 'OPP_BP0', key: o.key, inst: s }); } }
  }
}
/* OPP_REFRESHED "when an opposing Spirit refreshes" (from exhausted to refreshed) */
function refreshedEv(t) {
  const o = ownerOf(t); if (!o || !G.evQ || CARDS[t.id].type !== 'Spirit') return;
  if (fieldList(G.p[other(o.key)]).some(f => fxEntries(f).some(({ e }) => e.trigger === 'OPP_REFRESHED'))) G.evQ.push({ type: 'OPP_REFRESHED', key: o.key, inst: t });
}

/* bpPer {n, keyword | family (other: true = besides this Spirit) | per}: "for each <Spirit with X | X family Spirit | exhausted White Spirit> you control, the targeting BP gets +n" */
const bpPerN = (c, q) => q.n * (q.per ? perCount(c.p, q.per, c.opp) : c.p.spirits.filter(x => q.family ? !(q.other && x === c.src) && !isUlt(x) && cfam(CARDS[x.id], x).includes(q.family) : instKeyword(CARDS[x.id], x, q.keyword)).length);
/* EXHAUST_OWN_NEXUS {match}: "target one of your <X> Nexuses. Exhaust it" (then {if: {prev: true}}) */
FX_ACTIONS.EXHAUST_OWN_NEXUS = { chk: a => Object.keys(a).every(k => ['do', 'if', 'may', 'match'].includes(k)) && (a.match == null || hasMatch(a.match)), txt: () => 'exhaust one of your matching Nexuses',
  cands: (c, a) => c.p.nexus.filter(n => !n.exhausted && fxMatch(CARDS[n.id], a.match, n)), can: (c, a) => FX_ACTIONS.EXHAUST_OWN_NEXUS.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.EXHAUST_OWN_NEXUS.cands(c, a), t = !L.length ? null : c.p.cpu ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap one of your Nexuses to exhaust (glowing).`);
    if (!t) { c.ctx.did = false; return; } t.exhausted = true; log(`${_nm(c)}: ${CARDS[t.id].name} is exhausted.`); io.view({ type: 'board' });
  } };
/* OPP_CORES_TO_RESERVE soulToo: true (the default since 2026-12-27, kept for older data) = "(The opponent chooses which core to send)" without "besides (Soul Core)": the Soul Core goes when no normal core is left, so a
   Spirit that holds only the Soul Core can be targeted and depleted. The opponent is assumed to keep the Soul Core as long as possible.
   v669 pool: N (instead of each) = "a total of N cores from up to <targets> Spirits"; drawOne: "if any is depleted, draw a card" (one card, not one per target). */
(() => {
  const O = FX_ACTIONS.OPP_CORES_TO_RESERVE, chk = O.chk, cands = O.cands, can = O.can, run = O.run, txt = O.txt, KEYS = ['do', 'if', 'may', 'cost', 'soulToo', 'noSoul', 'pool', 'drawOne', 'targets', 'each', 'costLe', 'coresLe', 'exhaustedOnly', 'blockerOnly', 'fighting', 'keepOne', 'untilOne', 'eachPer', 'eachLegacy'];
  const own = a => !!a && (!!a.soulToo || a.pool != null || !!a.drawOne), strip = a => { const o = Object.assign({ each: 1 }, a); delete o.soulToo; delete o.pool; delete o.drawOne; return o; };
  const has = (t, a) => fxCores(t, a), floor = a => a.untilOne || a.keepOne ? 1 : 0;
  O.chk = a => !own(a) ? chk(a) : [a.soulToo, a.drawOne].every(v => v == null || v === true) && (a.pool == null || (Number.isInteger(a.pool) && a.pool >= 1 && a.pool <= 7 && a.each == null && !a.untilOne)) && Object.keys(a).every(k => KEYS.includes(k)) && Number.isInteger(a.targets) && a.targets >= 1 && a.targets <= 4 && chk(Object.assign(strip(a), a.untilOne ? { targets: 1 } : {}));
  O.txt = a => !own(a) ? txt(a) : a.pool != null ? `send a total of ${a.pool} cores from up to ${a.targets} opposing ${a.costLe != null ? 'Cost ' + a.costLe + ' or less ' : ''}Spirits to the Reserve${a.drawOne ? '; if any is depleted, draw a card' : ''}` : txt(strip(a)) + (a.drawOne ? '; if any is depleted, draw a card' : '');
  O.cands = (c, a) => !own(a) ? cands(c, a) : c.opp.spirits.filter(t => has(t, a) > 0 && totalCores(t) > floor(a) && !fxImmune(c.opp, t) && (a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe) && (a.coresLe == null || totalCores(t) <= a.coresLe)
    && (!a.exhaustedOnly || t.exhausted) && (!a.blockerOnly || t === G.blocker) && (!a.fighting || t === G.attacker || t === G.blocker));
  O.can = (c, a) => !own(a) ? can(c, a) : O.cands(c, a).length > 0;
  O.run = async (c, a) => {
    if (!own(a)) return run(c, a);
    const ttl = `✨ <b>${esc(_nm(c))}</b><br>`, L = O.cands(c, a), T = L.length ? await pickOppSpirits(c, L, a.targets, `${ttl}Tap the opposing Spirit${a.targets > 1 ? 's' : ''} to send cores from (glowing).`) : []; let moved = 0;
    const max = t => Math.max(0, Math.min(has(t, a), totalCores(t) - floor(a), coreSafeMode(c.opp, t) ? coreTakeCap(c.opp, t, Infinity) : Infinity)), amount = new Map();
    if (a.pool == null) for (const t of T) amount.set(t, Math.min(max(t), a.untilOne ? Infinity : a.each + (a.eachPer ? perCount(c.p, a.eachPer) : 0) + (a.eachLegacy ? c.src.legacyN || 0 : 0)));
    else for (let k = a.pool; k > 0; k--) {
      const R = T.filter(t => (amount.get(t) || 0) < max(t)); if (!R.length) break;
      const need = t => totalCores(t) - (amount.get(t) || 0) - minCores(CARDS[t.id]) + 1, t = R.length === 1 ? R[0] : c.p.cpu ? R.slice().sort((x, y) => Number(need(x) > k) - Number(need(y) > k) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, R, `${ttl}Tap the Spirit that loses a core (${a.pool - k + 1}/${a.pool}).`) || R[0];
      amount.set(t, (amount.get(t) || 0) + 1);
    }
    for (const [t, n] of amount) {
      if (n < 1) continue;
      if (!await takeFx(c.opp, t, n, 'reserve', a)) continue;
      moved += n; log(`${_nm(c)}: ${n} core${n === 1 ? '' : 's'} from ${poss(c.opp)} ${CARDS[t.id].name} go to the Reserve.`);
    }
    if (!moved) { c.ctx.did = false; return; }
    checkDepletion(c.opp);
    if (a.drawOne && T.some(t => !c.opp.spirits.includes(t))) handUp(c.p, draw(c.p, 1));
    io.view({ type: 'board' });
  };
})();

/* v669 small filters: BOUNCE_OPP noBraveBp ("ignoring the BP+ of Braves"), BOUNCE_OPP both (with all: "return all N BP or less Spirits", either side);
   EXHAUST_OPP notBattling, HEAVY_EXHAUST_OPP fighting ("an attacking/blocking Spirit") */
(() => {
  const inBattle = t => t === G.attacker || t === G.blocker;
  const E = FX_ACTIONS.EXHAUST_OPP, eChk = E.chk, eCands = E.cands, H = FX_ACTIONS.HEAVY_EXHAUST_OPP, hChk = H.chk, hCands = H.cands;
  E.chk = a => (a.notBattling == null || a.notBattling === true) && eChk(Object.assign({}, a, { notBattling: undefined }));
  E.cands = (c, a) => eCands(c, a).filter(t => !a || !a.notBattling || !inBattle(t));
  H.chk = a => (a.fighting == null || a.fighting === true) && hChk(Object.assign({}, a, { fighting: undefined }));
  H.cands = (c, a) => hCands(c, a).filter(t => !a || !a.fighting || inBattle(t));
  const B = FX_ACTIONS.BOUNCE_OPP, chk = B.chk, cands = B.cands, run = B.run, can = B.can;
  B.chk = a => [a.noBraveBp, a.both].every(v => v == null || v === true) && (!a.both || (a.all === true && a.kind === 'spirit')) && chk(a);
  B.cands = (c, a) => !a.noBraveBp ? cands(c, a) : cands(c, Object.assign({}, a, { bpLe: undefined })).filter(t => bpOf(t) - braveBp(t) <= a.bpLe);
  const mine = (c, a) => !a.both ? [] : c.p.spirits.filter(t => bpOf(t) <= a.bpLe && spiritReach(c.p, t, c));
  B.can = (c, a) => can(c, a) || mine(c, a).length > 0;
  B.run = async (c, a) => { const own = mine(c, a); if (!a.both || B.cands(c, a).length) await run(c, a); for (const t of own) bounceCard(c.p, t, a.to); if (own.length) { c.ctx.did = true; io.view({ type: 'board' }); } };
})();
FX_ACTIONS.DISCARD_FIELD_MAGIC.cands = (c, a) => (c.opp.fieldMag || []).filter(x => CARDS[x.id].cost <= a.costLe);
FX_ACTIONS.DISCARD_FIELD_MAGIC.can = (c, a) => FX_ACTIONS.DISCARD_FIELD_MAGIC.cands(c, a).length > 0;
FX_ACTIONS.DISCARD_FIELD_MAGIC.run = async (c, a) => { const L = FX_ACTIONS.DISCARD_FIELD_MAGIC.cands(c, a), t = L.length < 2 ? L[0] : await chooseCard(c, L, `✨ ${_nm(c)}`, 'Choose the Magic card on the opposing Field to discard.'); c.ctx.did = !!t; if (!t) return;
  removeFrom(c.opp.fieldMag, t); c.opp.trash.push(t); log(`${_nm(c)}: ${CARDS[t.id].name} is discarded from ${poss(c.opp)} Field.`); io.view({ type: 'board' }); };

/* Invoke costs of these sets (called from 02l):
   coreFromOwn {match, exhausted}: "Send a core from one of your exhausted <X> to the Trash"; exhaustSelfOr {kind, match}: "Exhaust this Spirit or one of your <X>" */
const INVOKE_COSTS2 = {
  coreFromOwn: { ok: v => !!v && invokeMatchOK(v.match) && (v.exhausted == null || v.exhausted === true) && Object.keys(v).every(k => ['match', 'exhausted'].includes(k)),
    cands: (p, f, v) => p.spirits.filter(s => totalCores(s) > 0 && (!v.exhausted || s.exhausted) && fxMatch(CARDS[s.id], v.match, s)),
    txt: v => `send a core from one of your ${v.exhausted ? 'exhausted ' : ''}${v.match && v.match.name ? '"' + v.match.name.join('"/"') + '"' : 'Spirits'} to the Trash`,
    pay: async (p, f, t) => { const soul = t.cores < 1; coreEvN(p, t.uid, 'trash', soul ? 0 : 1, soul); if (soul) { t.soul = false; p.trashCores.soul = true; } else { t.cores--; p.trashCores.n++; } log(`${CARDS[f.id].name}: a core from ${CARDS[t.id].name} goes to the Trash (cost).`); checkDepletion(p); },
    best: L => L.slice().sort((a, b) => (spare(b) - spare(a)) || (bpOf(a) - bpOf(b)))[0], ask: 'Tap the Spirit that sends a core to the Trash (the cost).' },
  handToBottom: { ok: v => !!v && invokeMatchOK(v.match) && Object.keys(v).every(k => ['match'].includes(k)),      // v671 "Show an <X> card in your Hand to the opponent. Return it to the deckbottom" (RPX26-02)
    cands: (p, f, v) => p.hand.filter(h => fxMatch(CARDS[h.id], v.match)),
    txt: v => `show ${v.match && v.match.family ? 'a "' + v.match.family.join('"/"') + '" card' : 'a card'} in your Hand and return it to the deckbottom`,
    pick: (p, f, L) => chooseCard({ p, opp: G.p[other(p.key)], src: f, ctx: {} }, L, `✨ ${CARDS[f.id].name}`, 'Show a card in your Hand and return it to the deckbottom (the cost).', true),
    pay: async (p, f, t) => { removeFrom(p.hand, t); p.deck.push(t); log(`${CARDS[f.id].name}: ${who(p)} ${p.cpu ? 'shows' : 'show'} ${CARDS[t.id].name} and ${p.cpu ? 'returns' : 'return'} it to the deckbottom (cost).`); },
    best: L => L.slice().sort((a, b) => CARDS[a.id].cost - CARDS[b.id].cost)[0] },
  exhaustSelfOr: { ok: v => !!v && ['nexus', 'spirit'].includes(v.kind) && invokeMatchOK(v.match) && Object.keys(v).every(k => ['kind', 'match'].includes(k)),
    cands: (p, f, v) => (f.exhausted ? [] : [f]).concat(exhaustOwnCands(p, f, v).filter(t => t !== f)),
    txt: () => 'exhaust this card or one of your matching cards',
    pay: async (p, f, t) => { t.exhausted = true; if (p.spirits.includes(t)) exhaustedLater(p, f, [t]); log(`${CARDS[f.id].name}: ${CARDS[t.id].name} is exhausted (cost).`); },
    best: (L, f) => L.find(t => t !== f) || L[0], ask: 'Tap the card to exhaust (the cost).' },
};
const invokeCost2 = c => c && Object.keys(INVOKE_COSTS2).find(k => c[k] != null);
async function payInvokeCost2(p, f, c) {
  const k = invokeCost2(c), D = INVOKE_COSTS2[k], L = D.cands(p, f, c[k]); if (!L.length) return false;
  const t = p.cpu ? D.best(L, f) : D.pick ? await D.pick(p, f, L) : await fxPickTarget({ p, opp: G.p[other(p.key)], src: f, ctx: {} }, L, `✨ <b>${esc(CARDS[f.id].name)}</b><br>${D.ask}`);
  if (!t) return false;
  await D.pay(p, f, t); return true;
}
/* the CPU uses an Encore when the paying Spirit keeps its Lv1 cores */
const cpuCostOK2 = (p, f, c) => { const k = invokeCost2(c); return !k || (k === 'coreFromOwn' ? INVOKE_COSTS2[k].cands(p, f, c[k]).some(s => spare(s) >= 1) : INVOKE_COSTS2[k].cands(p, f, c[k]).some(t => t !== f || G.active !== p.key)); };

/* STATIC BLOCK_TAX kind 'spiritCore' (26RCB02-X03, Q31985): "the opponent can't block unless they send a core from their Spirits to the Reserve"; not the blocker's only core */
const taxCoreCands = (D, s) => D.spirits.filter(x => (x === s ? totalCores(x) > 1 : totalCores(x) > 0));
function blockTaxStatic(att, kind) {
  const A = ownerOf(att), opp = A && G.p[other(A.key)];
  return !!A && fieldList(A).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'BLOCK_TAX' && e.kind === kind && (!e.lv || e.lv.includes(lvNo(f))) && (!e.oc || ocActive(f)) && fxIf(A, opp, e.if || {}, { selfInst: f }) && fxMatch(CARDS[att.id], e.match, att)));
}
/* v669 kind 'magic' (BS71-X09): "the opponent can't block unless they discard a Magic card from their Hand" */
const taxMagicCands = D => D.hand.filter(x => CARDS[x.id].type === 'Magic');
async function payTaxMagic(D, att) {
  const L = taxMagicCands(D); if (!L.length) return false;
  let t = D.cpu ? L.slice().sort((a, b) => CARDS[a.id].cost - CARDS[b.id].cost)[0] : null;
  if (!D.cpu) { const v = await ask({ title: '🛡 Block cost', peek: true, html: `Discard a Magic card from your Hand to block ${esc(CARDS[att.id].name)}?`, buttons: L.map(x => ({ label: `Discard ${CARDS[x.id].name}`, cls: 'primary', value: x.uid })).concat([{ label: 'Do not block', cls: 'cancel', value: 'no' }]) }, D.key); t = L.find(x => x.uid === v) || null; }
  if (!t) return false;
  removeFrom(D.hand, t); D.trash.push(t); log(`${who(D)} ${D.cpu ? 'discards' : 'discard'} ${CARDS[t.id].name} to block.`); await handDiscardedFx(D, t); return true;
}
async function payTaxCore(D, att, s) {
  const L = taxCoreCands(D, s); if (!L.length) return false;
  const t = D.cpu ? L.slice().sort((a, b) => (spare(b) - spare(a)) || (bpOf(a) - bpOf(b)))[0] : await fxPickTarget({ p: D, opp: G.p[other(D.key)], src: att, ctx: {} }, L, `🛡 <b>${esc(CARDS[s.id].name)}</b><br>Tap the Spirit that sends a core to the Reserve, so that it can block.`);
  if (!t) return false;
  const soul = t.cores < 1; coreEvN(D, t.uid, 'reserve', soul ? 0 : 1, soul);
  if (soul) { t.soul = false; D.reserve.soul = true; } else { t.cores--; D.reserve.n++; }
  log(`${who(D)} ${D.cpu ? 'sends' : 'send'} a core from ${CARDS[t.id].name} to the Reserve to block.`); checkDepletion(D); io.view({ type: 'board' });
  return D.spirits.includes(s);
}
/* card field legacyExFor {family}: "when you activate the Legacy of your <family> card, the symbol of this card in the Trash can be treated as an EX Symbol" (26RCB02-010) */
const legacyExFor = (t, card) => { const x = CARDS[t.id] && CARDS[t.id].legacyExFor; return !!x && (card.families || []).includes(x.family); };
/* BOUNCE_OPP noTR: true = "target an opposing Nexus that isn't during True Release" (26RCB02-042) */
(() => {
  const B = FX_ACTIONS.BOUNCE_OPP, chk = B.chk, cands = B.cands;
  B.chk = a => (a.noTR == null || (a.noTR === true && a.kind === 'nexus')) && chk(a);
  B.cands = (c, a) => cands(c, a).filter(t => !a.noTR || !(CARDS[t.id].trueRelease && lvNo(t) >= 2));
})();

/* v324 CANT_ATTACK_BLOCK_ALL {costLe | costIn | opp:true (every opposing Spirit, no cost filter)}: "During this turn, all Cost N or less (or Cost A/B) Spirits can't attack nor block." Both fields; protected Spirits are skipped (fxImmune); lasts to the End Step like CANT_ATTACK_BLOCK turn:true. */
FX_ACTIONS.CANT_ATTACK_BLOCK_ALL = {
  chk: a => Object.keys(a).every(k => ['do', 'if', 'costLe', 'costIn', 'opp'].includes(k)) && (a.opp === true ? a.costLe == null && a.costIn == null : ((Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30) !== (Array.isArray(a.costIn) && a.costIn.length > 0 && a.costIn.every(Number.isInteger)))),
  txt: a => a.opp ? "during this turn, every opposing Spirit can't attack/block" : `during this turn, all Spirits with cost ${a.costLe != null ? a.costLe + ' or less' : a.costIn.join('/')} can't attack/block`,
  cands: (c, a) => (a.opp ? [c.opp] : [c.p, c.opp]).flatMap(side => side.spirits.filter(s => !s.noAB && (a.opp || (a.costLe != null ? ccost(CARDS[s.id], s) <= a.costLe : a.costIn.includes(ccost(CARDS[s.id], s)))) && (side === c.p || !fxImmune(c.opp, s, c)))),
  can: (c, a) => FX_ACTIONS.CANT_ATTACK_BLOCK_ALL.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.CANT_ATTACK_BLOCK_ALL.cands(c, a); c.ctx.did = L.length > 0;
    for (const t of L) { t.noAB = true; t.noABTurn = G.turnNo; }
    for (const side of a.opp ? [c.opp] : [c.p, c.opp]) turnAll(c, side.key, { noAB: true }, { costLe: a.costLe, costIn: a.costIn }, side === c.opp);      // later arrivals too (FAQ Targeting Q4)
    if (L.length) { log(`${CARDS[c.src.id].name}: ${L.length} Spirit${L.length === 1 ? '' : 's'} can't attack/block during this turn.`); io.view({ type: 'board' }); }
  } };
/* v419 CANT_ATTACK_PICK {match?}: "Target an opposing <match> Spirit/Ultimate. During this turn, it can't attack." One target (fxImmune respected); sets noAtkTurn (read by cantAttack). */
FX_ACTIONS.CANT_ATTACK_PICK = {
  chk: a => (a.match == null || hasMatch(a.match)) && Object.keys(a).every(k => ['do', 'if', 'match'].includes(k)),
  txt: a => `target an opposing ${a.match ? 'matching ' : ''}Spirit/Ultimate. During this turn, it can't attack`,
  cands: (c, a) => c.opp.spirits.filter(t => t.noAtkTurn !== G.turnNo && !fxImmune(c.opp, t, c) && (!a.match || fxMatch(CARDS[t.id], a.match, t))),
  can: (c, a) => FX_ACTIONS.CANT_ATTACK_PICK.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.CANT_ATTACK_PICK.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
    const [t] = await pickOppSpirits(c, L, 1, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit that can't attack this turn (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t.noAtkTurn = G.turnNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} can't attack during this turn.`); io.view({ type: 'board' });
  } };

/* v670 EITHER_SIDE {then, n?, upTo?}: old texts that say "a Spirit" (not "an opposing Spirit"): the owner may also pick a Spirit of their own. `then` is DESTROY / EXHAUST_OPP / BOUNCE_OPP /
   OPP_CORES_TO_RESERVE, run as it is on an opposing pick (ctx.only); the same thing is done here to an own one. shortcut: the CPU always picks the opposing side, upgrade when its own side pays off. */
const EITHER_OPS = {
  DESTROY: (c, t) => { removeSpirit(c.p, t, 'destroyed', false); checkDepletion(c.p); },
  EXHAUST_OPP: async (c, t) => { t.exhausted = true; log(`${CARDS[t.id].name} is exhausted.`); await exhaustedFx(c.p, c.src, [t]); },
  BOUNCE_OPP: (c, t, x) => { bounceCard(c.p, t, x.to); checkDepletion(c.p); },
  OPP_CORES_TO_RESERVE: (c, t) => { if (t.cores > 0) { coreEv(c.p, 'core', t.uid, 'reserve'); t.cores--; c.p.reserve.n++; } else { t.soul = false; c.p.reserve.soul = true; } log(`A core from ${CARDS[t.id].name} goes to the Reserve.`); checkDepletion(c.p); },
};
const eitherOwn = (c, x) => c.p.cpu ? [] : c.p.spirits.filter(t => (x.bpLe == null || bpOf(t) <= x.bpLe) && (x.costLe == null || ccost(CARDS[t.id], t) <= x.costLe) && (!x.bpEqSelf || (t !== c.src && bpOf(t) === bpOf(c.src)))
  && (!x.match || fxMatch(CARDS[t.id], x.match, t)) && (x.do !== 'EXHAUST_OPP' || !t.exhausted) && (x.do !== 'OPP_CORES_TO_RESERVE' || t.cores > 0 || t.soul));
FX_ACTIONS.EITHER_SIDE = {
  chk: a => !!a.then && !!EITHER_OPS[a.then.do] && !!FX_ACTIONS[a.then.do].chk(a.then) && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 3)) && (a.upTo == null || a.upTo === true) && Object.keys(a).every(k => ['do', 'then', 'n', 'upTo', 'if', 'may'].includes(k)),
  txt: a => `${FX_ACTIONS[a.then.do].txt(a.then)}${a.n > 1 ? ` (${a.upTo ? 'up to ' : ''}${a.n} times)` : ''}, or do it to a Spirit of your own`,
  cands: (c, a) => FX_ACTIONS[a.then.do].cands(c, a.then).filter(t => c.opp.spirits.includes(t)).concat(eitherOwn(c, a.then)),
  can: (c, a) => FX_ACTIONS.EITHER_SIDE.cands(c, a).length > 0,
  run: async (c, a) => {
    const done = []; c.ctx.did = false;
    for (let i = 0; i < (a.n || 1); i++) {
      const L = FX_ACTIONS.EITHER_SIDE.cands(c, a).filter(t => !done.includes(t)); if (!L.length) break;
      if (i && a.upTo && !c.p.cpu && !await ask({ title: '✨ ' + esc(CARDS[c.src.id].name), html: 'Pick another Spirit?', buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'blue', value: false }] }, c.p.key)) break;
      const t = c.p.cpu ? null : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap a Spirit of either side (glowing).`); if (!t && !c.p.cpu) break;
      if (t) done.push(t);
      if (t && c.p.spirits.includes(t)) { await EITHER_OPS[a.then.do](c, t, a.then); c.ctx.did = true; continue; }
      const keep = c.ctx.only; if (t) c.ctx.only = [t]; c.ctx.did = true;
      try { await actRun(c, a.then); } finally { c.ctx.only = keep; }
    }
    if (done.length) c.ctx.did = true; io.view({ type: 'board' });
  } };
/* moved from 02p (part size limit) */
let payBlockTax = async function (D, att, s) {                // true = the Spirit may block (tax paid or none)
  if ((blockTaxStatic(att, 'spiritCore') && !(await payTaxCore(D, att, s))) || (blockTaxStatic(att, 'magic') && !(await payTaxMagic(D, att)))) return false;      // 02zb
  let q = att.blockTax; if (!q || q.battleNo !== G.battleNo) q = null;
  if (!q) {      // v219 STATIC BLOCK_TAX on the attacker's owner ("they can't block unless they pay N costs")
    const A = ownerOf(att), opp = A && G.p[other(A.key)];
    if (A) for (const f of fieldList(A)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'BLOCK_TAX' && !e.kind && (!e.lv || e.lv.includes(lvNo(f))) && (!e.oc || ocActive(f)) && fxIf(A, opp, e.if || {}, { selfInst: f }) && fxMatch(CARDS[att.id], e.match, att)) { q = { kind: e.cost ? 'cost' : 'reserve', pay: e.pay }; break; }
  }
  if (!q) return true;
  if (q.kind === 'cost' ? coresForFx(D, s) < q.pay : q.kind === 'reserve' && D.reserve.n < (q.pay || 1)) return false;      // v670 the whole price or no block; 'cost' may come from the Field too
  const verb = q.kind === 'cost' ? `pay ${q.pay} cost${q.pay === 1 ? '' : 's'}` : q.kind === 'reserve' ? 'send a core from your Reserve to the Trash' : 'exhaust another Spirit';
  const go = D.cpu ? true : await ask({ title: '🛡 Block cost', html: `${esc(CARDS[s.id].name)} can only block if you ${verb}. Pay?`, buttons: [{ label: 'Pay and block', cls: 'primary', value: true }, { label: 'Cancel', cls: 'cancel', value: false }] }, D.key);
  if (!go) return false;
  if (q.kind === 'cost') { if (!(await payInvokeCost(D, s, { pay: q.pay }))) return false; }
  else if (q.kind === 'reserve') { const n = q.pay || 1; D.reserve.n -= n; D.trashCores.n += n; }
  else { const L = D.spirits.filter(x => x !== s && !x.exhausted).sort((x, y) => bpOf(x) - bpOf(y)); (D.cpu ? L[0] : await chooseCard({ p: D }, L, '🛡 Block cost', 'Choose the Spirit to exhaust.', false)).exhausted = true; }
  log(`${who(D)} ${D.cpu ? 'pays' : 'pay'} to block: ${verb}.`); io.view({ type: 'board' }); return true;
}

/* v671 FREE_REDUCTION colors: "fulfill one of its red/yellow reduction symbols" = one more symbol that counts as any of these colours */
function freeRedSyms(p, card) {
  const out = []; if (!G) return out;
  for (const src of fieldList(p).concat(p.mirage || [])) for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'FREE_REDUCTION' && e.colors && (e.zone === 'mirage') === (src === p.mirage) && (!e.lv || e.lv.includes(lvNo(src))) && fxMatch(card, e.match) && fxIf(p, G.p[other(p.key)], e.if, { selfInst: src })) for (let i = 0; i < (e.n || 1); i++) out.push(e.colors);
  return out;
}
/* v671 a Spirit that is given Clash ("Give all your <X> Spirits Clash": STATIC MUST_BLOCK to:'own' on a card that prints Clash, or GRANT_FLAG) is a Spirit with Clash */
const clashGiven = i => { const o = ownerOf(i); return !!o && flagActive(o, 'MUST_BLOCK', i, (e, h) => e.granted === true || (e.to === 'own' && !!h && cardHasKeyword(CARDS[h.id], 'Clash'))); };
const instKeyword = (card, i, kw) => (cardHasKeyword(card, kw) && !setOnlyKw(card, i, kw)) || (!!i && !!G && /^(clash|rage)$/i.test(kw) && clashGiven(i));
/* v671 DESTROY_BOTH {n, bpLe, draw}: "Target a total of n <bpLe> BP or less Spirits you or the opponent controls. Destroy them. For each Spirit destroyed, draw a card" (own Spirits count and must be named, Q31889) */
FX_ACTIONS.DESTROY_BOTH = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7 && Number.isInteger(a.bpLe) && a.bpLe >= 1000 && a.bpLe <= 100000 && (a.draw == null || a.draw === true) && Object.keys(a).every(k => ['do', 'if', 'n', 'bpLe', 'draw'].includes(k)),
  txt: a => `destroy a total of ${a.n} ${a.bpLe} BP or less Spirits on both sides${a.draw ? ' and draw a card for each one destroyed' : ''}`, can: () => true,
  run: async (c, a) => {
    const all = [c.opp, c.p].flatMap(q => q.spirits.filter(s => !isUlt(s) && bpOf(s) <= a.bpLe && spiritReach(q, s, c) && !(q === c.opp && fxImmune(q, s, c)))), got = [];
    while (got.length < a.n && got.length < all.length) {
      const L = all.filter(s => !got.includes(s));
      const t = all.length <= a.n ? L[0] : c.p.cpu ? L.slice().sort((x, y) => (c.p.spirits.includes(x) - c.p.spirits.includes(y)) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap a Spirit to destroy (${got.length + 1}/${a.n}).`) || L[0];
      got.push(t);
    }
    let k = 0;
    for (const s of got) { const q = c.opp.spirits.includes(s) ? c.opp : c.p; if (!q.spirits.includes(s)) continue; removeSpirit(q, s, 'destroyed', q === c.opp); if (!q.spirits.includes(s)) k++; }
    checkDepletion(c.opp); checkDepletion(c.p); c.ctx.did = k > 0; c.ctx.destroyedN = k; io.view({ type: 'board' });
    if (a.draw && k) await FX_ACTIONS.DRAW.run(c, { do: 'DRAW', n: k });
  } };

/* v671 "All your Green Spirits are unaffected by ...": a STATIC protection, level or symbol effect given to several cards reaches a Nexus on the Field only when its match names the type (type / typeAny, also inside anyOf). */
const NO_NEXUS = new Set(['UNAFFECTED', 'NO_TARGET', 'NO_RETURN', 'NO_DESTROY_OPP', 'CORE_SAFE', 'REMAIN_DESTROY', 'REMAIN_RETURN', 'REMAIN_LIFE', 'LV_PLUS', 'TREAT_HIGHEST', 'LV_COST_FIXED', 'EXTRA_SYMBOL', 'SOUL_TREATED']);
const notNexus = (e, t) => NO_NEXUS.has(e.flag) && CARDS[t.id].type === 'Nexus' && !t.asSpirit && [G.p.player, G.p.opponent].some(p => p.nexus.includes(t))
  && ![e.match || {}].concat((e.match && e.match.anyOf) || []).some(m => m.type || m.typeAny);

/* v671 SELF_SOUL_TO {to:'trash'|'reserve'|'ally'}: "by sending the Soul Core on this Spirit to the Trash / your Reserve / another of your Spirits" (the cost of a BY; ctx.did = false without it) */
FX_ACTIONS.SELF_SOUL_TO = { chk: a => ['trash', 'reserve', 'ally'].includes(a.to) && Object.keys(a).every(k => ['do', 'if', 'to'].includes(k)),
  txt: a => `send the Soul Core on this Spirit to ${a.to === 'trash' ? 'the Trash' : a.to === 'reserve' ? 'your Reserve' : 'another of your Spirits'}`,
  can: (c, a) => !!c.src.soul && c.p.spirits.includes(c.src) && (a.to !== 'ally' || c.p.spirits.length > 1),
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.SELF_SOUL_TO.can(c, a)) return;
    let t = null;
    if (a.to === 'ally') { const L = c.p.spirits.filter(x => x !== c.src); t = c.p.cpu || L.length === 1 ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the Spirit that receives the Soul Core (glowing).`); if (!t) return; }
    c.src.soul = false; if (t) t.soul = true; else (a.to === 'trash' ? c.p.trashCores : c.p.reserve).soul = true;
    if (!t) coreEvN(c.p, c.src.uid, a.to, 0, true);
    c.ctx.did = true; log(`${_nm(c)}: ${poss(c.p)} Soul Core goes to ${t ? CARDS[t.id].name : a.to === 'trash' ? 'the Trash' : 'the Reserve'}.`); checkDepletion(c.p); io.view({ type: 'board' });
  } };
/* v671 FIELD_CORE_TO_VOID: "send a core from your Field or your Trash to the Void" (BSC22-007; the owner chooses, the Soul Core stays) */
FX_ACTIONS.FIELD_CORE_TO_VOID = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'send a core from your Field or your Trash to the Void', can: () => true,
  run: async c => {
    const p = c.p, L = fieldList(p).filter(x => x.cores > 0), T = p.trashCores.n > 0; c.ctx.did = false; if (!T && !L.length) return;
    const trash = T && (p.cpu || !L.length || (await ask({ title: `✨ ${esc(_nm(c))}`, peek: true, html: 'Send a core to the Void from:', buttons: [{ label: 'Trash', cls: 'primary', value: true }, { label: 'Field', cls: 'purple', value: false }] }, p.key)) !== false);
    if (trash) { coreEvN(p, 'trash', 'void', 1, false); p.trashCores.n--; }
    else { const t = L.length === 1 ? L[0] : p.cpu ? L.slice().sort((x, y) => y.cores - x.cores)[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the card that loses a core (glowing).`) || L[0]; coreEvN(p, t.uid, 'void', 1, false); t.cores--; }
    p.void += 1; c.ctx.did = true; log(`${_nm(c)}: a core from ${poss(p)} ${trash ? 'Trash' : 'Field'} goes to the Void.`); checkDepletion(p); io.view({ type: 'board' });
  } };
/* v671 card field alsoNamed {name, trashGe} (CB34-RV011): "while there are N or more <name> Spirit cards in your Trash, this card/Nexus is also treated as <name>"; also in the Hand and the Trash.
   v673 without trashGe: always; counterGe: with N or more counters; field: only on the Field */
const alsoNamed = (card, inst) => alsoNamed1(card, inst) + givenName(card, inst);
function alsoNamed1(card, inst) {
  const q = card.alsoNamed; if (q && q.trashGe == null && q.counterGe == null && !q.field) return ' ' + q.name;      // "this card/Spirit is also treated as <name>": in every zone
  if (!q || !G || !inst) return '';
  const o = ownerOf(inst) || ['player', 'opponent'].map(k => G.p[k]).find(p => p.hand.includes(inst) || p.trash.includes(inst)), nm = q.name.toLowerCase();
  if (q.trashGe == null) return !!o && (q.counterGe == null || o.count >= q.counterGe) && (!q.field || fieldList(o).includes(inst)) ? ' ' + q.name : '';
  return o && o.trash.filter(x => CARDS[x.id].type === 'Spirit' && CARDS[x.id].name.toLowerCase().includes(nm)).length >= q.trashGe ? ' ' + q.name : '';
}
/* v671 every opposing-Deck discard (MILL_OPP, Crush, Rumble, SACRIFICE_RUMBLE) asks here first: true = nothing may be discarded.
   STATIC DECK_LOCK_ON_MILL {match} (BS75-062): "when the opponent would activate any Deck-discarding effect, by sending your Soul Core to a <match> Nexus, cards can't be discarded from either deck this turn".
   `o` = the player whose Deck would be discarded. The CPU answers when its Deck is getting thin. */
async function deckGuard(o) {
  if (deckDiscardLocked() || zoneStatic(o, 'DECK_SAFE')) return true;
  const opp = G.p[other(o.key)];
  for (const f of fieldList(o)) for (const { e } of fxEntries(f)) {
    if (e.trigger !== 'STATIC' || e.flag !== 'DECK_LOCK_ON_MILL' || (e.lv && !e.lv.includes(lvNo(f)))) continue;
    const c = { p: o, opp, src: f, ctx: {} }, a = { do: 'SOUL_TO_NEXUS', match: e.match };
    if (!FX_ACTIONS.SOUL_TO_NEXUS.can(c, a)) continue;
    const go = o.cpu ? o.deck.length <= 15 : await ask({ title: `✨ ${esc(_nm(c))}`, peek: true, html: "The opponent discards cards from your Deck. Send your Soul Core to your Nexus, so that no card is discarded from either Deck this turn?", buttons: [{ label: 'Send the Soul Core', cls: 'purple', value: true }, { label: 'No', cls: 'cancel', value: false }] }, o.key);
    if (!go) continue;
    await FX_ACTIONS.SOUL_TO_NEXUS.run(c, a);
    if (c.ctx.did !== false) { await FX_ACTIONS.DECK_LOCK_TURN.run(c, {}); return true; }
  }
  return false;
}
/* v671 SELF_CORES_EXHAUST {per}: "put any number of this Spirit's cores in your Reserve; for every <per> of them, exhaust an opposing Spirit" (BSC22-072). The CPU keeps the cores of its Lv1. */
FX_ACTIONS.SELF_CORES_EXHAUST = { chk: a => Number.isInteger(a.per) && a.per >= 1 && a.per <= 5 && Object.keys(a).every(k => ['do', 'if', 'per'].includes(k)),
  txt: a => `put any number of this Spirit's cores in your Reserve; for every ${a.per} of them, exhaust an opposing Spirit`, can: c => c.p.spirits.includes(c.src) && c.src.cores > 0,
  run: async (c, a) => {
    const s = c.src, max = s.cores; c.ctx.did = false; if (!c.p.spirits.includes(s) || max < 1) return;
    const want = a.per * c.opp.spirits.filter(x => !x.exhausted && spiritReach(c.opp, x, c)).length;
    const n = c.p.cpu ? Math.floor(Math.min(want, Math.max(0, spare(s))) / a.per) * a.per
      : await ask({ title: `✨ ${esc(_nm(c))}`, peek: true, html: `Put how many cores of this Spirit in your Reserve? (every ${a.per} exhaust an opposing Spirit)`, buttons: Array.from({ length: max + 1 }, (_, k) => ({ label: k ? String(k) : 'None', cls: k ? 'primary' : 'cancel', value: k })) }, c.p.key) || 0;
    if (!n) return;
    const m = Math.min(n, s.cores); coreEvN(c.p, s.uid, 'reserve', m, false); s.cores -= m; c.p.reserve.n += m; c.ctx.did = true;
    log(`${_nm(c)}: ${m} core${m === 1 ? '' : 's'} go to ${poss(c.p)} Reserve.`);
    const k = Math.floor(m / a.per), x = { do: 'EXHAUST_OPP', n: k }; if (k && FX_ACTIONS.EXHAUST_OPP.can(c, x)) await FX_ACTIONS.EXHAUST_OPP.run(c, x);
    c.ctx.did = true; checkDepletion(c.p); io.view({ type: 'board' });
  } };
