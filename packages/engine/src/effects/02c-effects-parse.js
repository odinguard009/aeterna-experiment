const canPlaceFree = (p, inst) => { const k = CARDS[inst.id]; return (k.type === 'Spirit' || k.type === 'Ultimate' || k.type === 'Nexus') && summonOK(p, k) && minCores(k, p) <= coresAvailable(p); };
const canPlaceBraveFree = (p, inst) => CARDS[inst.id].type === 'Brave' && minCores(CARDS[inst.id], p) <= coresAvailable(p);        // v0.37: an effect may summon a Brave card as a Spirit (Lv1), without paying its cost
function trashSummonLock(p, inst) {      // v422 OPP_TRASH_SUMMON_LOCK (Shimavajdra): the opponent summons from the Trash -> this turn the effects of their Spirits can't activate
  if (!G || !p.trash.includes(inst)) return;
  const foe = G.p[other(p.key)];
  if (fieldList(foe).some(src => (CARDS[src.id].effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'OPP_TRASH_SUMMON_LOCK' && (!e.lv || e.lv.includes(lvNo(src))) && fxIf(foe, p, e.if, { selfInst: src })))) { foe.fxLockTurn = G.turnNo; log(`${CARDS[inst.id].name}: the effects of ${poss(p)} Spirits can't activate during this turn.`); }
}
/* v450 STATIC NO_FREE_SUMMON (Onnendama BS61-008): a Spirit summoned by an effect other than a Burst/Magic resolving from the Burst zone must have its original cost paid (printed cost, no reduction), else it is not summoned. */
const freeSummonLocked = (p, inst) => !!G && CARDS[inst.id].type === 'Spirit' && p.limbo !== inst && [p, G.p[other(p.key)]].some(side => !(side !== p && p.canSummon === G.turnNo) && fieldList(side).some(src => (CARDS[src.id].effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'NO_FREE_SUMMON' && (!e.lv || e.lv.includes(lvNo(src))))));
async function summonFree(p, inst, opts) {           // summon/deploy without paying the cost (Lv1 cores still come from your cores)
  const card = CARDS[inst.id];
  if (freeSummonLocked(p, inst)) { log(`${card.name}: its original cost must be paid to be summoned.`); return summonPaid(p, inst, { ...opts, costN: card.cost }); }
  trashSummonLock(p, inst); inst.viaDeck = p.deckSum === inst; p.deckSum = null;      // v614 "if summoned from the deck" (revealed/discarded decktop summons mark p.deckSum)
  inst.fromTrash = p.trash.includes(inst); removeFrom(p.hand, inst); removeFrom(p.soulState, inst); removeFrom(p.trash, inst); removeFrom(p.standby, inst); inst.inSoulState = false; inst.fxUsed = {}; if (p.limbo === inst) p.limbo = null;       // a Burst card that is summoned leaves the resolving zone
  inst.viaFC = !!(opts && opts.formChange); inst.viaHS = false; inst.legacyN = 0; inst.viaFx = true; if (opts && opts.viaShaman) inst.viaShamanTurn = G.turnNo;      // v201 Shamanism summon mark
  inst.showBy = (opts && opts.showBy) || null; inst.viaKind = opts && opts.manifest ? 'mani' : inst.showBy ? 'show' : FX_CUR && FX_CUR.burst && FX_CUR.p === p ? 'burst' : null; inst.soulPaid = false; inst.soulLost = false; inst.mirage = false; inst.cores = 0; inst.soul = false; inst.exhausted = false; inst.heavy = false; inst.noAB = false; inst.summonedTurn = G.turnNo; inst.bpMod = 0;
  if (card.type === 'Spirit' || card.type === 'Brave' || card.type === 'Ultimate') {
    if (opts && opts.soul) inst.soul = true;                                   // v0.46 Ultra Manifest: the Soul Core is already on this card
    const got = takeCores(p, Math.max(0, minCores(card, p) - (inst.soul ? 1 : 0)), inst.uid);
    inst.cores += got.n; if (got.soul) inst.soul = true;
    p.spirits.push(inst);
    if ((card.type === 'Spirit' && flagActive(p, 'FX_SUMMON_EXHAUSTED', inst)) || ((card.type === 'Spirit' || card.type === 'Ultimate') && flagActive(p, 'SUMMON_EXHAUSTED', inst))) inst.exhausted = true;      // v368 BS35-026: opposing effect summons enter exhausted
  } else deployNexus(p, inst);
  log(`${who(p)} ${card.type !== 'Nexus' ? (p.cpu ? 'summons' : 'summon') : (p.cpu ? 'deploys' : 'deploy')} ${card.name} without paying the cost.`);
  checkDepletion(p);
  io.view({ type: 'board' }); await wait(350);
  if (!G.over && fieldList(p).includes(inst)) {
    const evs = [{ owner: p, trigger: 'SUMMONED', src: inst, ctx: opts && opts.noFx ? { noSelfFx: true } : undefined }];      // v0.180 noFx: "any (When Summoned) effects can't activate" for the card summoned by this effect
    if (opts && opts.manifest && !isMainStep()) evs.push({ owner: p, trigger: 'MANIFEST', src: inst, ctx: undefined });   // official: When Manifests activates together with the summon effects, not in the Main Step
    await fireFxMulti(evs);
  }
  return true;                                          // v0.37: callers (REVEAL_DEPLOY) tell a summon that happened from one that did not
}
const canPlacePaid = (p, inst, noTribute) => { const k = CARDS[inst.id]; return (k.type === 'Spirit' || k.type === 'Ultimate' || k.type === 'Nexus') && canPlayCard(p, inst, noTribute); };
const canPlaceBy = (p, inst, pay, noTribute) => pay ? canPlacePaid(p, inst, noTribute) : canPlaceFree(p, inst);
async function summonPaid(p, inst, opts) {                  // official: "summon/deploy" without "without paying the cost" pays the cost (with cost reduction)
  if (opts && opts.costN != null ? !canPlaceN(p, inst, opts.costN) : !canPlacePaid(p, inst, opts && opts.noTribute)) return false;      // v0.183 noTribute: "summon without using Tribute" (the cost is still paid)
  const card = CARDS[inst.id]; let c = opts && opts.costN != null ? opts.costN : effCost(p, card); const L = minCores(card, p);
  if (opts && opts.viaShaman) { inst.viaShamanTurn = G.turnNo; if (card.shamanReduction) c = Math.max(0, c - (Object.values(card.reduction || {}).reduce((a, b) => a + b, 0))); }      // v201 Shamanism: fulfill all reduction symbols
  let plan = null;
  if (wantPayChoice(p, c, L)) { plan = await askPayment(p, card, c, L); if (!plan) return false; }
  if (p.limbo === inst) p.limbo = null; trashSummonLock(p, inst); inst.viaDeck = p.deckSum === inst; p.deckSum = null;
  summon(p, inst, plan, opts); if (opts && opts.hs) inst.viaHS = true; p.simul = null; if (!(opts && opts.noTribute)) await tributePay(p, inst); io.view({ type: 'board' }); await wait(350);
  if (!G.over && fieldList(p).includes(inst)) await fireFx(p, 'SUMMONED', inst, opts && opts.noFx ? { noSelfFx: true } : undefined);
  return true;
}
async function tributePay(p, inst) {      // v0.182 Tribute: after the cost is paid, send all cores of one of your matching Spirits to the Trash/Void (a Soul Core stays and returns to the Reserve when it depletes)
  const k = CARDS[inst.id], L = tributeList(p, k).filter(s => s !== inst);
  if (!k.tribute || !L.length) return;
  const safe = s => !s.exhausted && flagActive(p, 'TRIBUTE_SAFE', s), s = p.cpu ? L.slice().sort((a, b) => (Number(safe(b)) - Number(safe(a))) || totalCores(a) - totalCores(b))[0] : await chooseCard({ p }, L, 'Tribute', `Send all cores from one of your Spirits to the ${k.tribute.to === 'void' ? 'Void' : 'Trash'}.`, false);   // shortcut: the human pick is by card id, so same-name Spirits are not told apart; upgrade with a uid pick if it matters
  if (safe(s)) { s.exhausted = true; log(`${CARDS[inst.id].name}: Tribute, ${CARDS[s.id].name} is exhausted instead (its cores count as sent).`); await fireFx(p, 'TRIBUTED', s); return; }      // v0.183 TRIBUTE_SAFE
  const n = s.cores; coreEvN(p, s.uid, k.tribute.to, n, false); s.cores = 0;
  if (k.tribute.to === 'void') p.void += n; else p.trashCores.n += n;
  log(`${CARDS[inst.id].name}: Tribute, ${n} core${n === 1 ? '' : 's'} from ${CARDS[s.id].name} go to the ${k.tribute.to === 'void' ? 'Void' : 'Trash'}.`);
  if (!G.over && fieldList(p).includes(s)) await fireFx(p, 'TRIBUTED', s);      // v0.183 "becomes the target of Tribute"
  checkDepletion(p);
}
const summonBy = (p, inst, pay, opts) => pay ? summonPaid(p, inst, opts) : summonFree(p, inst, opts);
const PER_TXT = { Counter: 'counters', Spirit: 'Spirits', Nexus: 'Nexuses', Hand: 'cards in the Hand', NexusBrave: 'Braved Nexuses', NameAll: 'named cards (incl. Soul State/pre-advent)', SpiritNexus: 'Spirits/Nexuses', Milled: 'cards discarded from the deck', EventN: 'cards drawn', Destroyed: 'destroyed' };
function fxDescribe(e) { return (e.invoke && e.cost ? invokeCostText(e.cost) + ' ▶ ' : '') + e.actions.map(a => (a.timesPer ? `for every ${a.timesPer.n} ${PER_TXT[a.timesPer.per.type]}${a.timesPer.per.side === 'opp' ? ' the opponent has' : ''}, ` : '') + (a.may ? 'you can ' : '') + FX_ACTIONS[a.do].txt(a) + (a.againPer ? ` (once more for every ${a.againPer.n} ${PER_TXT[a.againPer.per.type]}${a.againPer.per.side === 'opp' ? ' the opponent has' : ''})` : '')).join(', then '); }
const BURST_WHEN = { LIFE_DECREASE: 'After your Life is reduced', LIFE_ANY: 'After your Life or the opposing Life is reduced', ALLY_DESTROYED: 'After your Spirit is destroyed by the opponent', ALLY_LOST: 'After your Spirit is depleted/destroyed by the opponent', OPP_SUMMON_FX: "After an opposing Spirit's (When Summoned) effect activates", OPP_HAND_UP: 'After the opposing Hand increases with an opposing effect', OPP_ATTACK: 'After an opposing Spirit attacks', OPP_SUMMON_ADV_FX: "After an opposing Spirit's (When Summoned/Advents) effect resolves" };   // v0.71 OPP_ATTACK, OPP_SUMMON_ADV_FX
function parseCond(c) {
  if (typeof c !== 'object' || c === null) return { error: 'effect "if" must be an object' };
  for (const [k, v] of Object.entries(c)) {
    if (k === 'not') { const sub = parseCond(v); if (sub.error || Object.keys(v).length === 0 || 'not' in v) return { error: 'condition "not" must hold one valid condition (no nesting): ' + (sub.error || 'empty') }; continue; }      // v0.135
    const okInt = ['oppCounterLe', 'symColorsGe', 'oppLifeGe', 'blocksGe', 'oppExhaustedGe', 'oppReserveGe', 'reserveGe', 'handLe', 'handGe', 'lifeLe', 'anyLifeLe', 'counterGe', 'bedsGe', 'soulGe', 'oppHandGe', 'voidGe', 'soulLe', 'putGe', 'lifeGe', 'oppRemovedGe', 'oppBanishedGe', 'removedGe', 'oppSpiritsLe', 'oppNexusGe', 'oppTrashGe', 'selfBpGe', 'blockerBpLe', 'attackerCostLe', 'oppRefreshedLe', 'legacyGe', 'crushedSpiritGe', 'selfLvGe', 'selfReductionGe', 'underCostGe'].includes(k) && Number.isInteger(v);
    const okStr = ((k === 'controlName' || k === 'controlLv2' || k === 'hasName' || k === 'soulOn' || k === 'selfNameHas' || k === 'nexusBraved' || k === 'pickedKeyword' || k === 'pickedFamily' || k === 'underFamily' || k === 'underName' || k === 'milledFamily' || k === 'hasNameAny' || k === 'hasNameUnder' || k === 'attackerKeyword' || k === 'blockerKeyword') && typeof v === 'string' && v.length > 0 && v.length <= 60) || (k === 'hasNameAny' && Array.isArray(v) && v.length > 0 && v.every(y => typeof y === 'string' && y))
      || (k === 'controlName' && Array.isArray(v) && v.length > 1 && v.length <= 4 && v.every(y => typeof y === 'string' && y.length > 0 && y.length <= 60));
    const okCol = (k === 'trashAllColor' && COLORS.includes(v)) || k === 'hasSymbol' && (COLORS.includes(v) || (Array.isArray(v) && v.length >= 2 && v.length <= 3 && v.every(y => COLORS.includes(y))));      // v0.184: a list = all of those symbols
    const okStep = k === 'step' && STEPS.includes(v);
    const okBool = (k === 'anyHeavy' || k === 'counterGeOpp' || k === 'viaDeck' || k === 'advented' || k === 'symColorsPlain' || k === 'srcSoul' || k === 'subjViaEffect' || k === 'outsideDraw' || k === 'firstBattle' || k === 'idle' || k === 'depleted' || k === 'attackerRefreshed' || k === 'selfExhausted' || k === 'soulInTrash' || k === 'soulInReserve' || k === 'byOpp' || k === 'byOppFx' || k === 'utHit' || k === 'prev' || k === 'sealed' || k === 'oppTurn' || k === 'attackStep' || k === 'selfAttacking' || k === 'selfBlocked' || k === 'sameLvBattle' || k === 'firstAttack' || k === 'firstBlock' || k === 'oppRemovedSpirit' || k === 'oppNoAB' || k === 'oppAllCantAB' || k === 'burstSet' || k === 'mirageSet' || k === 'oppBurstSet' || k === 'soulPaid' || k === 'selfSoul' || k === 'fewerSpirits' || k === 'viaFormChange' || k === 'viaHS' || k === 'viaLegacy' || k === 'viaMagirrate' || k === 'viaEffect' || k === 'oppLostByFx' || k === 'oppDepleted' || k === 'ownLostSpirit' || k === 'oppLifeReduced' || k === 'byBattle' || k === 'trashNoEx' || k === 'handLeOpp') && typeof v === 'boolean';
    const okNexus = k === 'nexusGe' && v && typeof v === 'object' && (v.soul == null || v.soul === true) && (v.n == null || (Number.isInteger(v.n) && v.n >= 1 && v.n <= 5)) && (v.colors == null || (Array.isArray(v.colors) && v.colors.length && v.colors.every(y => COLORS.includes(y))))
      && (v.family == null || (typeof v.family === 'string' && v.family)) && (v.mono == null || v.mono === true) && Object.keys(v).every(y => ['n', 'colors', 'family', 'mono', 'soul'].includes(y));   // v0.77
    const okCtrl = k === 'ctrl' && [].concat(v).length > 0 && [].concat(v).every(x => x && typeof x === 'object' && ['Spirit', 'Ultimate', 'Both'].includes(x.type) && (x.n == null || (Number.isInteger(x.n) && x.n >= 1 && x.n <= 6)) && (x.nLe == null || (Number.isInteger(x.nLe) && x.nLe >= 0 && x.nLe <= 5)) && (x.keyword == null || (typeof x.keyword === 'string' && x.keyword)) && (x.other == null || x.other === true) && (x.soul == null || x.soul === true) && (x.nexus == null || x.nexus === true)
      && (x.colors == null || (Array.isArray(x.colors) && x.colors.length && x.colors.every(y => COLORS.includes(y)))) && (x.costGe == null || Number.isInteger(x.costGe)) && (x.costLe == null || Number.isInteger(x.costLe)) && (x.costIn == null || (Array.isArray(x.costIn) && x.costIn.length && x.costIn.every(Number.isInteger))) && (x.family == null || (typeof x.family === 'string' && x.family) || (Array.isArray(x.family) && x.family.length > 1 && x.family.every(f => typeof f === 'string' && f)))
      && (x.exhausted == null || x.exhausted === true) && (x.refreshed == null || x.refreshed === true) && (x.bpGe == null || Number.isInteger(x.bpGe)) && (x.symbolsGe == null || (Number.isInteger(x.symbolsGe) && x.symbolsGe >= 1 && x.symbolsGe <= 5)) && (x.noText == null || x.noText === true) && (x.hasEx == null || x.hasEx === true) && (x.braved == null || x.braved === true) && (x.name == null || (typeof x.name === 'string' && x.name) || (Array.isArray(x.name) && x.name.length > 0 && x.name.every(n => typeof n === 'string' && n))) && (x.team == null || (typeof x.team === 'string' && x.team)) && Object.keys(x).every(y => ['notName', 'n', 'nLe', 'type', 'colors', 'costGe', 'costLe', 'costIn', 'family', 'exhausted', 'refreshed', 'keyword', 'other', 'bpGe', 'noText', 'name', 'nexus', 'team', 'hasEx', 'symbolsGe', 'braved', 'soul'].includes(y)));   // v333 symbolsGe; v0.171 nexus; v0.71 "if you control any <colour/family> Spirit/Ultimate" (same shape as summonIf.ctrl)
    const okS1 = (k === 'lifeReduced' && typeof v === 'boolean')
      || (k === 'ownDestroyedTurn' && (typeof v === 'boolean' || (!!v && typeof v === 'object' && Object.keys(v).every(y => ['color', 'hasTrigger'].includes(y)) && (v.color == null || COLORS.includes(v.color)) && (v.hasTrigger == null || FX_TRIGGERS.includes(v.hasTrigger)))))      // v206: the object form filters {color, hasTrigger}
      || (k === 'allHave' && allHaveShapeOK(v) && Object.keys(v).every(y => ['family', 'familyAny', 'team', 'costIn', 'color', 'spiritsOnly', 'nexusOnly'].includes(y)))
      || (k === 'ctrlFamily' && !!v && typeof v === 'object' && Array.isArray(v.any) && v.any.length > 0 && v.any.every(x => typeof x === 'string' && x) && typeof v.is === 'boolean' && Object.keys(v).every(y => ['any', 'is', 'withNexus', 'withMirage', 'soul'].includes(y)) && (v.withNexus == null || v.withNexus === true) && (v.soul == null || v.soul === true));   // v0.88 S1 (02p)
    const okSym = ((k === 'pickedCostIn' || k === 'counterIn') && Array.isArray(v) && v.length > 0 && v.length <= 16 && v.every(Number.isInteger)) || k === 'symbolsOnGe' && !!v && typeof v === 'object' && COLORS.includes(v.color) && Number.isInteger(v.n) && v.n >= 1 && v.n <= 10 && Object.keys(v).every(y => ['color', 'n'].includes(y));      // v0.168
    const okMirCol = k === 'mirageColor' && Array.isArray(v) && v.length > 0 && v.every(y => COLORS.includes(y));      // v364
    const okOnlySym = k === 'onlySymbols' && COLORS.includes(v);      // v0.179
    const okByOwn = k === 'byOwnFx' && !!v && typeof v === 'object' && Array.isArray(v.family) && v.family.length > 0 && v.family.every(x => typeof x === 'string' && x);
    const okTrash = (k === 'trashGe' || k === 'removedMatchGe') && !!v && typeof v === 'object' && Number.isInteger(v.n) && v.n >= 1 && v.n <= 20 && hasMatch(v.match);
    const okMagic = k === 'magicUsed' && !!v && typeof v === 'object' && [].concat(v.name || [], v.family || []).every(x => typeof x === 'string')
      && (v.type == null || ['Spirit', 'Nexus', 'Magic', 'Brave'].includes(v.type)) && Object.keys(v).every(y => ['name', 'family', 'type', 'color', 'costGe', 'costLe', 'team', 'main'].includes(y)) && (v.team == null || typeof v.team === 'string');   // v0.116 "if you used a <family> Magic card this turn"
    const okTrashM = k === 'trashAllMatch' && hasMatch(v);
    const okOppCtrl = (k === 'ownCtrlMatch' || k === 'oppCtrlMatch' || k === 'milledMatch' || k === 'discardedMatch') && hasMatch(v);      // v198 "If the opponent controls a Cost N or less Spirit"
    if (!cond2Ok(k, v) && !okInt && !okStr && !okBool && !okCol && !okStep && !okCtrl && !okNexus && !okS1 && !okTrash && !okByOwn && !okMagic && !okOppCtrl && !okTrashM && !okSym && !okOnlySym && !okMirCol) return { error: `unknown or invalid condition "${k}" (${[...FX_COND_KEYS].join(', ')})` };
  }
  return { cond: Object.assign({}, c) };
}
function parseActionList(list) {                    // validates every action; an action may carry its own "if"
  const out = [];
  for (const a of list) {
    const def = a && Object.prototype.hasOwnProperty.call(FX_ACTIONS, a.do) ? FX_ACTIONS[a.do] : null;
    if (!def) return { error: `unknown action "${a && a.do}" (${Object.keys(FX_ACTIONS).join(', ')})` };
    const bare = Object.assign({}, a); delete bare.may; delete bare.againPer; delete bare.timesPer;      // v589 generic keys are checked below, not by each action's own chk
    if (!def.chk(bare)) return { error: `invalid parameters for action ${a.do}` };
    if (a.may != null && a.may !== true) return { error: `"may" must be true (action ${a.do})` };      // v587 "Then, you can <action>": the owner is asked (CPU: yes)
    if (a.againPer != null && !(a.againPer && perOk(a.againPer.per) && Number.isInteger(a.againPer.n) && a.againPer.n >= 1 && a.againPer.n <= 5)) return { error: `invalid againPer for action ${a.do} ({per:{type}, n:1-5})` };      // v586 "for every N <per>, this effect activates once more"
    if (a.timesPer != null && !(a.againPer == null && a.timesPer && perOk(a.timesPer.per) && Number.isInteger(a.timesPer.n) && a.timesPer.n >= 1 && a.timesPer.n <= 10)) return { error: `invalid timesPer for action ${a.do} ({per:{type}, n:1-10}, not with againPer)` };      // v592
    const o = JSON.parse(JSON.stringify(a));
    if (a.if != null) { const r = parseCond(a.if); if (r.error) return r; o.if = r.cond; }
    out.push(o);
  }
  return { actions: out };
}
/* v0.263 a Magic / Burst block of a card that also names Ultimates: true, or the action indices whose sentence says "Spirit" only */
const spiritFlag = v => v === true || (Array.isArray(v) && v.length > 0 && v.every(Number.isInteger));
function parseBurst(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { error: '"burst" must be an object like {"when":"LIFE_DECREASE","actions":[...]}' };
  if (!Object.prototype.hasOwnProperty.call(BURST_WHEN, b.when)) return { error: `burst "when" must be one of ${Object.keys(BURST_WHEN).join(', ')}` };
  if (!Array.isArray(b.actions) || !b.actions.length || b.actions.length > 5) return { error: 'burst needs 1-5 "actions"' };
  const r = parseActionList(b.actions); if (r.error) return { error: 'burst: ' + r.error };
  const o = { when: b.when, actions: r.actions };
  if (b.if != null) { const c = parseCond(b.if); if (c.error) return { error: 'burst: ' + c.error }; o.if = c.cond; }
  if (spiritFlag(b.spiritOnly)) o.spiritOnly = b.spiritOnly;
  if (b.noUlt === true) { if (b.when !== 'OPP_ATTACK') return { error: 'burst: "noUlt" only with OPP_ATTACK' }; o.noUlt = true; }   // v0.71
  if (b.types != null) { if (!Array.isArray(b.types) || !b.types.length || b.types.some(x => !['Spirit', 'Ultimate', 'Brave', 'Nexus'].includes(x))) return { error: 'burst: "types" must list Spirit / Ultimate / Brave / Nexus' }; o.types = b.types.slice(); }      // the card types the Burst condition names
  if (b.soulAt != null) { if (!Number.isInteger(b.soulAt) || b.soulAt < 1 || b.soulAt > 10) return { error: 'burst: "soulAt" must be an integer 1-10' }; o.soulAt = b.soulAt; }   // v435 Soul Burst: cards needed in Soul State
  if (b.thenFlash === true) o.thenFlash = true;           // v0.44 "Then by paying the cost, activate this card's (Flash) effect"
  if (b.thenMain === true) o.thenMain = true;             // v0.47 Dana Draw: "Then, by paying the cost, activate the Main effect of this card"
  if (b.also != null) {                                   // v0.47 Dana Draw: "When your Scalostle Brave is summoned, if ..., you can immediately activate this set card"
    const x = b.also;
    if (!x || !['BRAVE_SUMMONED', 'ALLY_ATTACK', 'SOUL_PLACED', 'OPP_REMOVED', 'ALLY_LEAVES'].includes(x.when) || (x.match != null && !hasMatch(x.match))) return { error: 'burst "also" must look like {"when":"BRAVE_SUMMONED","match":{...},"if":{...}}' };
    o.also = { when: x.when, match: x.match || null };
    if (x.if != null) { const c = parseCond(x.if); if (c.error) return { error: 'burst.also: ' + c.error }; o.also.if = c.cond; }
  }
  return { burst: o };
}
function parseEffects(arr) {
  if (arr == null) return { effects: null };
  if (!Array.isArray(arr) || arr.length > 10) return { error: '"effects" must be a list of up to 10 effects' };
  const out = [];
  for (const e of arr) {
    if (!e || typeof e !== 'object' || !FX_TRIGGERS.includes(e.trigger)) return { error: `effect trigger must be one of ${FX_TRIGGERS.join(', ')}` };
    const o = { trigger: e.trigger };
    if (e.spiritOnly === true || (Array.isArray(e.spiritOnly) && e.spiritOnly.length && e.spiritOnly.every(Number.isInteger))) o.spiritOnly = e.spiritOnly;      // true, or the action indices it covers      // v0.259 this effect's sentence says "Spirit" only, on a card that also names Ultimates
    if (e.lv != null) { if (!Array.isArray(e.lv) || !e.lv.length || e.lv.some(x => !Number.isInteger(x) || x < 1 || x > 6)) return { error: 'effect "lv" must be a list of levels 1-6' }; o.lv = e.lv.slice(); }
    if (e.caSrc != null) { if (e.caSrc !== true) return { error: 'effect "caSrc" must be true (Contract Pre-Advent: also an effect of the Spirit that Contract Advented onto this card)' }; o.caSrc = true; }
    if (e.oc != null) { if (e.oc !== true) return { error: 'effect "oc" must be true ([During OC], needs the card\'s "overCount")' }; o.oc = true; }
    if (e.if != null) {
      if (typeof e.if !== 'object') return { error: 'effect "if" must be an object' };
      const cr = parseCond(e.if); if (cr.error) return { error: cr.error };
      o.if = cr.cond;
    }
    if (e.match != null && e.match.anyOf != null) { const A = e.match.anyOf; if (!Array.isArray(A) || A.length < 2 || A.length > 3 || !A.every(x => x && typeof x === 'object' && !x.anyOf && hasMatch(x)) || Object.keys(e.match).length !== 1) return { error: '"match.anyOf" must be 2-3 match objects and nothing else' }; o.match = { anyOf: JSON.parse(JSON.stringify(A)) }; }      // v420
    else if (e.match != null) { const m = e.match; if (typeof m !== 'object' || [].concat(m.name || [], m.family || [], m.familyAll || []).some(x => typeof x !== 'string')) return { error: '"match" must look like {"name":["Crimson"],"family":["Lava Fish"]}' }; if (m.costGe != null && !Number.isInteger(m.costGe)) return { error: '"match.costGe" must be a whole number' }; if (m.type != null && !['Spirit', 'Nexus', 'Magic', 'Brave', 'Ultimate'].includes(m.type)) return { error: '"match.type" must be Spirit, Nexus, Magic, Brave or Ultimate' }; if (m.keyword != null && (typeof m.keyword !== 'string' || !m.keyword.trim())) return { error: '"match.keyword" must be a string' }; if (m.notKeyword != null && (typeof m.notKeyword !== "string" || !m.notKeyword.trim())) return { error: "\"match.notKeyword\" must be a keyword name" }; if (m.keywordAny != null && !(Array.isArray(m.keywordAny) && m.keywordAny.length >= 2 && m.keywordAny.length <= 4 && m.keywordAny.every(x => typeof x === 'string' && x.trim()))) return { error: '"match.keywordAny" must be a list of 2-4 keywords' }; o.match = { typeAny: Array.isArray(m.typeAny) ? m.typeAny.map(String) : undefined, name: m.name ? m.name.map(String) : undefined, family: m.family ? m.family.map(String) : undefined, familyAll: m.familyAll ? m.familyAll.map(String) : undefined, keyword: m.keyword ? String(m.keyword) : undefined, notKeyword: typeof m.notKeyword === "string" && m.notKeyword.trim() ? m.notKeyword : undefined, keywordAny: Array.isArray(m.keywordAny) && m.keywordAny.length >= 2 && m.keywordAny.length <= 4 && m.keywordAny.every(x => typeof x === 'string' && x) ? m.keywordAny.slice() : undefined, noText: m.noText === true || undefined, costGe: m.costGe != null ? m.costGe : undefined, costLe: Number.isInteger(m.costLe) ? m.costLe : undefined, costIn: Array.isArray(m.costIn) && m.costIn.length >= 1 && m.costIn.length <= 8 && m.costIn.every(x => Number.isInteger(x) && x >= 0 && x <= 30) ? m.costIn.slice() : undefined, type: m.type || undefined, color: m.color || undefined, notColor: Array.isArray(m.notColor) && m.notColor.length >= 1 && m.notColor.every(x => typeof x === 'string') ? m.notColor.slice() : undefined, notName: Array.isArray(m.notName) && m.notName.length >= 1 && m.notName.every(x => typeof x === 'string') ? m.notName.slice() : undefined, mono: m.mono === true || undefined, advented: typeof m.advented === 'boolean' ? m.advented : undefined, hasSoul: typeof m.hasSoul === 'boolean' ? m.hasSoul : undefined, noUlt: m.noUlt === true || undefined, noBraveCost: m.noBraveCost === true || undefined, symbolsGe: Number.isInteger(m.symbolsGe) && m.symbolsGe >= 1 && m.symbolsGe <= 5 ? m.symbolsGe : undefined, hasBrave: m.hasBrave === true ? true : undefined, noBrave: m.noBrave === true ? true : undefined, hasBurst: m.hasBurst === true ? true : undefined, colorsGe: Number.isInteger(m.colorsGe) && m.colorsGe >= 2 && m.colorsGe <= 6 ? m.colorsGe : undefined, redColorsGe: Number.isInteger(m.redColorsGe) && m.redColorsGe >= 2 && m.redColorsGe <= 5 ? m.redColorsGe : undefined, bpLe: Number.isInteger(m.bpLe) && m.bpLe >= 0 ? m.bpLe : undefined, team: typeof m.team === "string" && m.team ? m.team : undefined, exhausted: typeof m.exhausted === "boolean" ? m.exhausted : undefined, heavy: m.heavy === true || undefined, hasEx: m.hasEx === true || undefined, viaDeckTurn: m.viaDeckTurn === true || undefined, exact: m.exact === true || undefined, cantAB: m.cantAB === true ? true : undefined, bpGe: Number.isInteger(m.bpGe) && m.bpGe >= 0 ? m.bpGe : undefined, bpBoosted: m.bpBoosted === true || undefined, originalNexus: m.originalNexus === true || undefined, coresGe: Number.isInteger(m.coresGe) && m.coresGe >= 1 && m.coresGe <= 9 ? m.coresGe : undefined, coresLe: Number.isInteger(m.coresLe) && m.coresLe >= 0 && m.coresLe <= 9 ? m.coresLe : undefined }; }
    if (e.trigger === 'STATIC' && e.flag === 'REMAIN_MILL_OPP') { if (e.every === true) o.every = true; if (e.battle === true) o.battle = true; }
    if (e.trigger === 'STATIC' && e.flag != null) {
      if (!STATIC_FLAGS.includes(e.flag)) return { error: `STATIC "flag" must be one of ${STATIC_FLAGS.join(', ')}` };
      o.flag = e.flag; if (e.zone === 'mirage') o.zone = 'mirage'; if (e.attackingOnly) o.attackingOnly = true; if (e.to === 'opp' && e.flag !== 'CANT_ATTACK' && e.flag !== 'CANT_BLOCK' && e.flag !== 'FX_SUMMON_EXHAUSTED' && e.flag !== 'SUMMON_EXHAUSTED' && e.flag !== 'OPP_DESTROY_NO_FX' && e.flag !== 'NO_REFRESH') return { error: 'STATIC "to":"opp" is only for CANT_ATTACK / CANT_BLOCK / FX_SUMMON_EXHAUSTED / SUMMON_EXHAUSTED / NO_REFRESH' }; o.to = e.to === 'own' || e.to === 'all' || e.to === 'opp' ? e.to : 'self'; if (e.braved === true) o.braved = true;      // v0.60 [When Braved] static effects
      if (e.flag === 'UNAFFECTED' && e.exceptOwn === true) o.exceptOwn = true;      // v566 unaffected by every effect except its own (own side too)
      if (e.spiritFx === true && e.flag === 'NO_END_ATTACK') o.spiritFx = true;      // v623 "can't end the Attack Step via Spirit effects"
      if (e.flag === 'UNAFFECTED' && e.soulToo === true) o.soulToo = true;      // v460 also while in Soul State
      if (e.flag === 'CORE_SAFE') {                               // v190 "the cores can't be moved / can't be brought to less than one"
        if (!['move', 'floor', 'floor2', 'floor3'].includes(e.mode)) return { error: 'CORE_SAFE "mode" must be move, floor, floor2 or floor3' };
        o.mode = e.mode; o.to = ['self', 'own', 'oppBlockers', 'every'].includes(e.to) ? e.to : 'self';
        if (o.to !== 'self' && o.to !== 'every' && !o.match) return { error: 'CORE_SAFE "to" own/oppBlockers needs a "match"' };
      }
      if (e.flag === 'REMOVED_LOCK') { if (!COLORS.includes(e.gwColor)) return { error: 'REMOVED_LOCK needs a "gwColor"' }; o.gwColor = e.gwColor; }      // v480 "while you control a <color> Grandwalker Nexus, the opposing Removed Zone can't be used"
      if (e.flag === 'EXTRA_REDUCTION' || e.flag === 'SUMMON_SYMBOL') {                          // v0.40: "all your Thunderive cards gain an extra yellow reduction symbol" (Indra Contract Field, Shimavajdra)
        if (!COLORS.includes(e.color)) return { error: e.flag + ' needs a "color"' };
        o.color = e.color; o.n = Number.isInteger(e.n) && e.n >= 1 && e.n <= 3 ? e.n : 1;
        if (e.perSpirit != null) { const m = e.perSpirit; if (e.flag !== 'SUMMON_SYMBOL' || !m || !Array.isArray(m.costIn) || !m.costIn.length || m.costIn.length > 8 || !m.costIn.every(Number.isInteger) || Object.keys(m).length !== 1) return { error: '"perSpirit" (SUMMON_SYMBOL only) must look like {"costIn":[2]}' }; o.perSpirit = { costIn: m.costIn.slice() }; }      // v0.196 "all your Cost 2 Spirits gain an extra symbol": one per such Spirit
      }
      if (e.flag === 'CHARGE') {                                  // v250 Charge
        if (!['cores', 'mill', 'bp', 'bpMinus', 'exhaust', 'refresh'].includes(e.kind)) return { error: 'CHARGE "kind" must be cores, mill, bp, bpMinus, exhaust or refresh' };
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 30000) return { error: 'CHARGE needs a whole-number "n"' };
        o.kind = e.kind; o.n = e.n; if (e.noUlt === true) o.noUlt = true; if (e.perCounter === true) o.perCounter = true;      // v615
      }
      if (e.flag === 'FREE_REDUCTION' && e.noStack === true) o.noStack = true;
      if (e.flag === 'FREE_REDUCTION' && e.colors != null) { if (!Array.isArray(e.colors) || !e.colors.length || !e.colors.every(x => COLORS.includes(x))) return { error: 'FREE_REDUCTION "colors" must be a list of colors' }; o.colors = e.colors.slice(); }
      if (e.flag === 'FREE_REDUCTION' && e.n != null) { if (!Number.isInteger(e.n) || e.n < 1 || e.n > 9) return { error: 'FREE_REDUCTION "n" must be 1-9' }; o.n = e.n; }
      if (e.flag === 'FREE_REDUCTION' && e.oppAtk != null) { if (!Number.isInteger(e.oppAtk) || e.oppAtk < 1 || e.oppAtk > 5) return { error: 'FREE_REDUCTION "oppAtk" must be 1-5' }; o.oppAtk = e.oppAtk; }      // v582 more symbols in the opposing Attack Step
      if (e.flag === 'TREAT_LV3' && e.n != null) { if (e.n !== 2) return { error: 'TREAT_LV3 "n" must be 2 (default 3)' }; o.n = 2; }      // v0.184 "treated as being at LV2"
      if (e.flag === 'HAND_COST') {                               // v0.186 "The cost of all <family> Spirit cards in your Hand becomes N"
        if (!Number.isInteger(e.n) || e.n < 0 || e.n > 30) return { error: 'HAND_COST needs a whole-number "n" (0-30)' };
        if (!o.match) return { error: 'HAND_COST needs a "match"' };
        o.n = e.n;
      }
      if (e.flag === 'NO_BLOCK_SHAMAN') {                          // v201 "all your Spirits summoned via Shamanism this turn can't be blocked by opposing Cost 3 or less Spirits"
        if (!Number.isInteger(e.costLe) || e.costLe < 0 || e.costLe > 30) return { error: 'NO_BLOCK_SHAMAN needs a whole-number "costLe" (0-30)' };
        o.costLe = e.costLe;
      }
      if (e.flag === 'TRASH_LOCK') {                               // v577 "cards without <family> in either Trash are unaffected by other effects and their effects can't be used"
        if (!Array.isArray(e.exceptFamily) || !e.exceptFamily.length || e.exceptFamily.some(x => typeof x !== 'string')) return { error: 'TRASH_LOCK needs "exceptFamily" (a list of family names)' };
        o.exceptFamily = e.exceptFamily.slice();
      }
      if (e.flag === 'LIFE_CAP_EACH') { if (e.symbolsGe != null) { if (!Number.isInteger(e.symbolsGe) || e.symbolsGe < 1 || e.symbolsGe > 9) return { error: 'LIFE_CAP_EACH "symbolsGe" must be 1-9' }; o.symbolsGe = e.symbolsGe; } if (e.fx === true) o.fx = true; }
      if (e.flag === 'DESTROY_UNPREVENTABLE') {                    // v576 "your Destruction Effects can't be prevented by opposing Cost N or less Spirit/Ultimate effects"
        if (!Number.isInteger(e.costLe) || e.costLe < 0 || e.costLe > 30) return { error: 'DESTROY_UNPREVENTABLE needs a whole-number "costLe" (0-30)' };
        o.costLe = e.costLe;
      }
      if (e.flag === 'BP_VIA_SHAMAN') {                            // v201 "all your Spirits summoned via Shamanism this turn gain +N BP"
        if (!Number.isInteger(e.n) || e.n < 1000 || e.n > 5000 || e.n % 1000 !== 0) return { error: 'BP_VIA_SHAMAN needs a whole-number "n" (1000-5000, step 1000)' };
        o.n = e.n;
      }
      if (e.flag === 'IGNORE_SUMMON_COND') {                      // v379 "ignore the summon conditions of all your <match> Ultimate cards"
        if (!hasMatch(e.match)) return { error: 'IGNORE_SUMMON_COND needs a "match"' };
        o.to = 'self';
      }
      if (e.flag === 'ULT_SYMBOL_AS') {                           // v379 "all your Ultimate symbols are also treated as Red/Blue symbols"
        if (!Array.isArray(e.colors) || !e.colors.length || e.colors.length > 3 || !e.colors.every(c => COLORS.includes(c))) return { error: 'ULT_SYMBOL_AS needs "colors" (1-3 of the six colours)' };
        o.colors = e.colors.slice(); o.to = 'self';
      }
      if (e.flag === 'MAGIC_WALL') {                              // v392 Ice Wall / {{iw|colours}}: exhaust this Spirit to negate an opposing Magic of those colours
        if (!Array.isArray(e.colors) || !e.colors.length || e.colors.length > 6 || !e.colors.every(c => COLORS.includes(c))) return { error: 'MAGIC_WALL needs "colors" (the six colours)' };
        o.colors = e.colors.slice();
      }
      if (e.flag === 'ALSO_TREATED') {                            // v384 "this Spirit's color and symbol are also treated as Red" (self, level-gated)
        if (!Array.isArray(e.colors) || !e.colors.length || e.colors.length > 7 || !e.colors.every(c => COLORS.includes(c) || (c === 'ultimate' && e.symbol === true && e.color !== true))) return { error: 'ALSO_TREATED needs "colors" (the six colours; "ultimate" with symbol only)' };
        if (e.symbol !== true && e.color !== true) return { error: 'ALSO_TREATED needs "symbol":true and/or "color":true' };
        if (e.match != null || (e.to != null && e.to !== 'self')) return { error: 'ALSO_TREATED is applies to this card only (an `if` is allowed)' };
        if (e.summoning != null) { if (!hasMatch(e.summoning) || e.symbol !== true) return { error: 'ALSO_TREATED "summoning" must be a match (with "symbol")' }; o.summoning = e.summoning; }      // v661 only while such a card is being paid for
        o.colors = e.colors.slice(); o.to = 'self'; if (e.symbol === true) o.symbol = true; if (e.color === true) o.color = true;
      }
      if (e.flag === 'EXTRA_SYMBOL') {                            // v193 "this Nexus gains an extra Blue symbol" (a conditional extra Field symbol)
        if (!COLORS.includes(e.color)) return { error: 'EXTRA_SYMBOL needs a "color"' };
        o.color = e.color; o.n = Number.isInteger(e.n) && e.n >= 1 && e.n <= (e.replace === true ? 6 : 3) ? e.n : 1; if (e.noStack === true && e.to === 'own') o.noStack = true; if (e.replace === true && e.to !== 'own') o.replace = true;      // v555 replace: "change this Spirit's symbols to N <colour> symbols"
      }
      if (e.flag === 'SUMMON_DISCOUNT') {                         // v391 "when you're summoning <match>, its cost gets -N" (own field; summonDiscountOf in effCost)
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 3) return { error: 'SUMMON_DISCOUNT needs a whole-number "n" (1-3)' };
        if (!o.match) return { error: 'SUMMON_DISCOUNT needs a "match"' };
        o.n = e.n;
      }
      if (e.flag === 'COST_PLUS') {                               // v529 "the cost of every <match> Spirit in refreshed state you control gets +n" (ccost, 02z)
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 3 || !o.match !== (o.to === 'self')) return { error: 'COST_PLUS needs "n" (1-3), a "match" with to: own' };
        o.n = e.n;
      }
      if (e.flag === 'MAGIC_COST_EXHAUST') {                      // v528 "treat up to n costs of a <match> Magic as paid by exhausting this Nexus" (magicDiscount, 02z)
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 2 || !o.match) return { error: 'MAGIC_COST_EXHAUST needs "n" (1-2) and a "match"' };
        o.n = e.n;
      }
      if (e.flag === 'SUMMON_TAX') {                              // v180 "the opponent can't summon <match> unless they pay N extra cost" (effCost of the opposing player)
        if (e.perCounter != null) { if (e.n != null || !Number.isInteger(e.perCounter) || e.perCounter < 1 || e.perCounter > 5) return { error: 'SUMMON_TAX perCounter needs a whole number 1-5 and no "n"' }; o.perCounter = e.perCounter; }      // v640
        else if (!Number.isInteger(e.n) || e.n < 1 || e.n > 3) return { error: 'SUMMON_TAX needs a whole-number "n" (1-3)' };
        if (!o.match) return { error: 'SUMMON_TAX needs a "match"' };
        if (e.n != null) o.n = e.n;
        if (e.anyType != null) { if (e.anyType !== true) return { error: 'SUMMON_TAX anyType must be true' }; o.anyType = true; }
      }
      if (e.flag === 'NO_ATTACK_LIFE') {                          // v0.186 attacks of Cost N or less Spirits can't reduce either Life
        if (e.costIn != null) {                                   // v308 costIn [3,4] + noTribute: "Cost 3/4 Spirits without Tribute"
          if (!Array.isArray(e.costIn) || !e.costIn.length || !e.costIn.every(x => Number.isInteger(x) && x >= 0 && x <= 30) || e.costLe != null || (e.noTribute != null && e.noTribute !== true)) return { error: 'NO_ATTACK_LIFE costIn needs a list of costs (and no costLe)' };
          o.costIn = e.costIn; if (e.noTribute) o.noTribute = true;
        } else {
          if (!Number.isInteger(e.costLe) || e.costLe < 0 || e.costLe > 30) return { error: 'NO_ATTACK_LIFE needs a whole-number "costLe" (0-30)' };
          o.costLe = e.costLe;
        }
      }
      if (e.flag === 'IMMORTALITY') {                             // v0.183 {{Immortality|Cost N/M}} / {{Immortality|<family>}} (engine immortalCands)
        const ci = e.costIn, fam = e.family;
        if (!(ci != null) === !(fam != null)) return { error: 'IMMORTALITY needs "costIn" or "family"' };
        if (ci != null) { if (!Array.isArray(ci) || !ci.length || ci.length > 8 || ci.some(x => !Number.isInteger(x) || x < 0 || x > 30)) return { error: 'IMMORTALITY "costIn" must be a list of costs 0-30' }; o.costIn = ci.slice(); }
        else { if (typeof fam !== 'string' || !fam || fam.length > 60) return { error: 'IMMORTALITY "family" must be a family name' }; o.family = fam; }
      }
      if (e.flag === 'CAMOU') { if (!Number.isInteger(e.n) || e.n < 1 || e.n > 5) return { error: 'CAMOU needs a whole-number "n" (1-5)' }; o.n = e.n; }      // v158
      if (e.flag === 'DRAW_PLUS') {                               // v0.181 extra cards in your Draw Step
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 3) return { error: 'DRAW_PLUS needs a whole-number "n" (1-3)' };
        o.n = e.n; if (e.noStack === true) o.noStack = true;      // v594 (Can't Stack)
      }
      if (e.flag === 'RUMBLE_PLUS') {                             // v210 "the number of cards specified by your Rumble gets +n"
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 3) return { error: 'RUMBLE_PLUS needs a whole-number "n" (1-3)' };
        o.n = e.n;
      }
      if (e.flag === 'UNBLOCKABLE_LOW') {                         // v213 "can't be blocked by opposing N BP or less Spirits"
        if (e.blockerType != null) { if (e.blockerType !== 'Ultimate' || e.bpLe != null) return { error: 'UNBLOCKABLE_LOW "blockerType" must be "Ultimate" and replaces "bpLe"' }; o.blockerType = 'Ultimate'; }      // v349 "can't be blocked by opposing Ultimates"
        else if (e.noAdvent != null) { if (e.noAdvent !== true || e.bpLe != null) return { error: 'UNBLOCKABLE_LOW "noAdvent" must be true and replaces "bpLe"' }; o.noAdvent = true; }      // v474 "can't be blocked by opposing Spirits without Advent"
        else if (e.noSoul != null) { if (e.noSoul !== true || e.bpLe != null) return { error: 'UNBLOCKABLE_LOW "noSoul" must be true and replaces "bpLe"' }; o.noSoul = true; }      // v546 "can't be blocked by opposing Spirits/Ultimates without (Soul Core)"
        else if (e.notHighest != null) { if (e.notHighest !== true || e.bpLe != null) return { error: 'UNBLOCKABLE_LOW "notHighest" must be true and replaces "bpLe"' }; o.notHighest = true; }      // v0.219 "the opponent can only block with their Spirit with the highest BP"
        else if (e.coresLe != null) { if (e.bpLe != null || !Number.isInteger(e.coresLe) || e.coresLe < 0 || e.coresLe > 10) return { error: 'UNBLOCKABLE_LOW "coresLe" (0-10) replaces "bpLe"' }; o.coresLe = e.coresLe; }      // v408 "can't be blocked by opposing Spirits with N cores or less"
        else { if (!Number.isInteger(e.bpLe) || e.bpLe < 0 || e.bpLe > 999999) return { error: 'UNBLOCKABLE_LOW needs a whole-number "bpLe"' };
        o.bpLe = e.bpLe; }
      }
      if (e.flag === 'LOW_ATK_ONCE') {                            // v214 "Cost N or less Spirits can only attack once per turn in total"
        if (!Number.isInteger(e.costLe) || e.costLe < 0 || e.costLe > 30) return { error: 'LOW_ATK_ONCE needs a whole-number "costLe"' };
        o.costLe = e.costLe;
      }
      if (e.flag === 'OPP_LEAVE_DRAW') {                          // v422 "when an opposing Spirit under can't attack/block leaves due to your effect, draw N from the deckbottom"
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 4) return { error: 'OPP_LEAVE_DRAW needs a whole-number "n" (1-4)' };
        o.n = e.n;
      }
      if (e.flag === 'SYM_FIXED_ON_SUMMON') {                     // v422 "when summoning a <match> card, this Spirit's symbol is fixed as <n> <color> symbols" (Shimavajdra)
        if (!hasMatch(e.match) || !COLORS.includes(e.color) || !Number.isInteger(e.n) || e.n < 1 || e.n > 3) return { error: 'SYM_FIXED_ON_SUMMON needs "match", a "color" and "n" (1-3)' };
        o.match = e.match; o.color = e.color; o.n = e.n;
      }
      if (e.flag === 'BLOCK_TAX') {                               // v219 "the opponent can't block your X Spirits unless they pay N costs"
        if (!hasMatch(e.match) && e.kind !== 'magic') return { error: 'BLOCK_TAX needs a "match"' };
        if (e.kind === 'spiritCore' || e.kind === 'magic') { o.match = e.match; o.kind = e.kind; } else {      // 02zb
        if (!Number.isInteger(e.pay) || e.pay < 1 || e.pay > 3) return { error: 'BLOCK_TAX needs a whole-number "pay" (1-3)' };
        o.match = e.match; o.pay = e.pay; if (e.cost === true) o.cost = true; }
      }
      if (e.flag === 'NO_OPP_BURST') {                            // v340 "while your <match> Spirit is attacking/battling, the opponent can't activate Bursts"
        if (e.mode !== 'step' && (!hasMatch(e.match) || !['attacking', 'battling'].includes(e.mode))) return { error: 'NO_OPP_BURST needs "match" and "mode"' };
        o.match = e.match; o.mode = e.mode; if (e.burstType === 'Spirit') o.burstType = 'Spirit';
      }
      if (STATIC_PARSE[e.flag]) { const r = STATIC_PARSE[e.flag](e, o); if (r) return { error: `${e.flag}: ${r}` }; }
      if (e.flag === 'MILL_OPP_PLUS') { if (Number.isInteger(e.n) && e.n >= 1 && e.n <= 5) o.n = e.n; if (e.magic === true) o.magic = true; if (e.crush === true) o.crush = true; if (e.noStack === true) o.noStack = true; }
      if (e.flag === 'ZERO_BP_DECKBOTTOM') {                      // v221 "opposing Spirits destroyed at 0 BP are returned to the deckbottom"
        if (!hasMatch(e.match)) return { error: 'ZERO_BP_DECKBOTTOM needs a "match"' };
        o.match = e.match;
      }
      if (e.flag === 'LIFE_HIT_PLUS') {                           // v222 "when this Spirit's attack would reduce the opposing Life, reduce +N Life"
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 2) return { error: 'LIFE_HIT_PLUS needs a whole-number "n" (1-2)' };
        o.n = e.n;
      }
      if (e.flag === 'ATK_TAX') {                                 // v223 "when an opposing LVn Spirit would attack, unless it pays N costs, it can't attack"
        if (e.costLe != null ? !Number.isInteger(e.costLe) || e.costLe < 0 || e.costLe > 30 || e.lvLimit != null : !Number.isInteger(e.lvLimit) || e.lvLimit < 1 || e.lvLimit > 4) return { error: 'ATK_TAX needs a whole-number "lvLimit" (1-4) or "costLe" (v496: the attacker costs that or less)' };
        if (!Number.isInteger(e.pay) || e.pay < 1 || e.pay > 3) return { error: 'ATK_TAX needs a whole-number "pay" (1-3)' };
        o.lvLimit = e.lvLimit; o.costLe = e.costLe; o.pay = e.pay; if (e.noStack === true) o.noStack = true; if (e.nexusBrave === true) o.nexusBrave = true;      // v565 nexusBrave: the Nexus gains it while a Brave is combined (BS72-066)
      }
      if (e.flag === 'COST_RELIEF') {                             // v224 "when you would pay costs via your X effects, you can exhaust this Nexus: treat one cost as paid"
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 2) return { error: 'COST_RELIEF needs a whole-number "n" (1-2)' };
        if (typeof e.forTeam !== 'string' || !e.forTeam) return { error: 'COST_RELIEF needs "forTeam" (the team whose effects are paid for)' };
        o.n = e.n; o.forTeam = e.forTeam;
      }
      if ((e.flag === 'UNAFFECTED' || e.flag === 'NO_TARGET') && e.from != null) {               // v0.58 Armor / Heavy Armor / Ultra Armor / "unaffected by opposing <colour> <types> effects"
        const f = e.from, TY = ['Spirit', 'Brave', 'Nexus', 'Magic', 'Ultimate'];
        if (typeof f !== 'object' || (f.colors != null && (!Array.isArray(f.colors) || !f.colors.length || f.colors.some(x => !COLORS.includes(x))))
          || (f.types != null && (!Array.isArray(f.types) || !f.types.length || f.types.some(x => !TY.includes(x))))
          || (f.oppField != null && f.oppField !== true) || (f.kind != null && !FROM_KINDS[f.kind]) || (f.costLe != null && !(Number.isInteger(f.costLe) && f.costLe >= 0 && f.costLe <= 20) && f.costLe !== 'self' && f.costLe !== 'counters')) return { error: 'UNAFFECTED "from" must look like {"colors":["purple"],"types":["Spirit","Magic"],"costLe":5|"self"|"counters"}' };
        o.from = {}; if (f.kind) o.from.kind = f.kind; if (f.colors) o.from.colors = f.colors.slice(); if (f.types) o.from.types = f.types.slice(); if (f.costLe != null) o.from.costLe = f.costLe; if (f.oppField) o.from.oppField = true;
      }
      if (e.flag === 'COST_DESTROY_PLUS') {                       // v0.37: the limit of your "Cost Destruction effects" +n (optionally per Saga Brave you control, optionally only for sources of a family)
        if (!Number.isInteger(e.n) || e.n < 1 || e.n > 10) return { error: 'COST_DESTROY_PLUS needs a whole-number "n" (1-10)' };
        o.n = e.n; if (e.perSagaBrave === true) o.perSagaBrave = true; if (e.nexusBrave === true) o.nexusBrave = true;
        if (e.srcFamily != null) { if (!Array.isArray(e.srcFamily) || e.srcFamily.some(x => typeof x !== 'string')) return { error: '"srcFamily" must be a list of family names' }; o.srcFamily = e.srcFamily.slice(); }
      }
    } else if (e.trigger === 'STATIC') {
      if (!Number.isInteger(e.bp) || e.bp === 0 || Math.abs(e.bp) > 30000) return { error: 'STATIC effect needs a whole-number "bp"' };
      o.bp = e.bp; o.to = e.to === 'own' ? 'own' : 'self'; if (e.zone === 'mirage') o.zone = 'mirage'; if (e.attackingOnly) o.attackingOnly = true; if (e.blockingOnly) o.blockingOnly = true; if (e.fightingOnly === true) o.fightingOnly = true; if (e.noStack === true) o.noStack = true; if (e.targetRefreshed === true) o.targetRefreshed = true; if (e.other === true && e.to === 'own') o.other = true; if (e.braved === true) o.braved = true; if (e.braveSide) o.braveSide = e.braveSide;
      if (e.per != null) { if (!perOk(e.per) || (o.to !== 'self' && o.to !== 'own')) return { error: 'STATIC "per" must look like {"type":"Spirit","family":"X"} (to: self or own)' }; o.per = JSON.parse(JSON.stringify(e.per)); }   // v0.72
      if (e.besides === true) { if (!o.per) return { error: 'STATIC "besides" needs per' }; o.besides = true; }      // v0.195 "Besides this Spirit, for each X ..."
      if (e.perCores === true) { if (o.to !== 'self' || o.per) return { error: 'STATIC "perCores" needs to: self and no per' }; o.perCores = true; }
      if (e.perSymbolColors === true) { if (o.to !== 'self' || o.per) return { error: 'STATIC "perSymbolColors" needs to: self and no per' }; o.perSymbolColors = true; }      // v232 "for each symbol colour you have"      // v0.185 "This Spirit gains +N BP for each core on it."
      if (e.perReserve === true) { if (o.to !== 'self' || o.per || o.perHand) return { error: 'STATIC "perReserve" needs to: self and no per' }; o.perReserve = true; }      // v0.195 "+N BP for each core in your Reserve"
      if (e.perCounter === true) { if (o.to !== 'self' || o.per) return { error: 'STATIC "perCounter" needs to: self and no per' }; o.perCounter = true; }      // v365 "This Spirit gains +N BP for each counter you have."
      if (e.perHand === true) { if (o.to !== 'self' || o.per) return { error: 'STATIC "perHand" needs to: self and no per' }; o.perHand = true; }      // v0.180 "This Spirit gains +N BP for each card in your Hand."
    } else {
      if (!Array.isArray(e.actions) || !e.actions.length || e.actions.length > 6) return { error: 'every triggered effect needs 1-6 "actions"' };
      const ar = parseActionList(e.actions); if (ar.error) return { error: ar.error };
      o.actions = ar.actions;
      if (e.braved === true) o.braved = true; if (e.braveSide != null) { if (!e.braved || (e.braveSide !== 'L' && e.braveSide !== 'R')) return { error: '"braveSide" is L or R on a braved effect' }; o.braveSide = e.braveSide; }      // Imagine Brave side effects (06b-brave.js)
      if (typeof e.subjBraved === 'string' && e.subjBraved && e.trigger === 'ALLY_ATTACKS') o.subjBraved = e.subjBraved;   // v0.45: "when your <family> Brave Spirit attacks" (Agateram Unleash)                      // [During Brave]: only while a Brave is combined with this Spirit (v0.37)
      if (e.anyLeave === true && e.trigger === 'ALLY_NEXUS_DESTROYED') o.anyLeave = true; if (e.noBurst === true) o.noBurst = true; else if (e.noBurst != null) { const r = parseCond(e.noBurst); if (r.error) return r; o.noBurst = r.cond; }      // v669 "if <cond>, the opposing Burst can't activate via this effect"
      if (e.optional) o.optional = true; if (e.once) o.once = true; if (e.once && e.oncePer === 'step') o.oncePer = 'step'; if (e.sameName) { if (!e.once) return { error: '"sameName" needs "once": true (it only widens Once Per Turn to the card name)' }; o.sameName = true; } if (e.alsoAdvent && (e.trigger === 'SUMMONED' || e.trigger === 'ALLY_SUMMONED' || e.trigger === 'OPP_SUMMONED')) o.alsoAdvent = true; if (e.self && (e.trigger === 'EXHAUSTED_FX' || e.trigger === 'SOUL_PLACED' || e.trigger === 'ALLY_LIFE_HIT' || e.trigger === 'ALLY_BLOCKED' || e.trigger === 'ALLY_UNBLOCKED' || e.trigger === 'ALLY_BATTLE_END' || e.trigger === 'ALLY_DESTROYS')) o.self = true; if (e.nexusBrave === true) o.nexusBrave = true;
      if (e.other === true && /^(ALLY_|RUMBLE_DISCARD$)/.test(e.trigger)) o.other = true; if (e.exOnly === true && e.trigger === 'RUMBLE_DISCARD') o.exOnly = true; if (e.anyCause === true && e.trigger === 'OWN_DISCARD') o.anyCause = true;      // v0.185 Rumble discard: exOnly = at least one discarded card has an EX Symbol; other = besides the Rumble's own Spirit
      if (e.diffName === true && /^ALLY_/.test(e.trigger)) o.diffName = true;      // v0.197 "with a different name from this Spirit's"
      if (e.costLeCounters === true) o.costLeCounters = true; if (e.notBurstMani === true && e.trigger === 'OPP_SUMMONED') o.notBurstMani = true;
      if (e.viaHoly === true && e.trigger === 'LIFE_UP') o.viaHoly = true;      // v578 LIFE_UP only via Holy Life
      if (e.each === true) o.each = true; if (e.noStack === true) o.noStack = true;      // v0.40: "your other X" / "(Can't Stack)"
      if (e.attackingOnly === true && (e.trigger === 'BATTLE_WIN' || e.trigger === 'ALLY_BATTLE_WIN')) o.attackingOnly = true;   // v0.72 (During Attack): only as the attacker
      if (e.lifeFx != null) { if (e.trigger !== 'ALLY_LIFE_HIT' || !['any', 'by'].includes(e.lifeFx)) return { error: '"lifeFx" (ALLY_LIFE_HIT only) must be "any" or "by"' }; o.lifeFx = e.lifeFx; } if (e.byAttack === true && e.trigger === 'OWN_LIFE_HIT') o.byAttack = true;      // v670
      if (e.blockingOnly === true && (e.trigger === 'BATTLE_WIN' || e.trigger === 'ALLY_BATTLE_WIN')) o.blockingOnly = true;   // v0.74 (When Blocks) battle result: only as the blocker
      if (e.alsoBlocks && e.trigger === 'ATTACKS') o.alsoBlocks = true; if (e.alsoDepleted === true && (e.trigger === 'DESTROYED' || e.trigger === 'OPP_DESTROYED_FX')) o.alsoDepleted = true;      // v0.177 "(When Depleted/Destroyed by the Opponent)"
      if (e.trigger === 'EXHAUSTED_FX') { if (['own', 'opp', 'any'].includes(e.exSide)) o.exSide = e.exSide; if (['own', 'opp', 'any'].includes(e.cause)) o.cause = e.cause; }      // v0.199 "your Spirits" / "the opposing Spirits" exhausted by your effect
      if (e.trigger === 'EXHAUSTED_FX' && e.match != null) { if (!hasMatch(e.match)) return { error: 'EXHAUSTED_FX "match" must look like {"family":["Cyantree"]}' }; o.match = e.match; }      // v220
      if (e.trigger === 'OPP_DESTROYED_FX' || e.trigger === 'EXHAUSTED_FX') {      // v0.196 "When opposing Spirits are destroyed by your effect"
        if (e.zeroBp === true) o.zeroBp = true;
        if (e.bySrc != null) { const b = e.bySrc; if (!b || typeof b !== 'object' || (b.type != null && !['Spirit', 'Magic'].includes(b.type)) || (b.family != null && !(Array.isArray(b.family) && b.family.length && b.family.length <= 4 && b.family.every(x => typeof x === 'string'))) || (b.type == null && b.family == null && b.self !== true)) return { error: '"bySrc" must look like {"type":"Spirit","family":["X"]}' }; o.bySrc = { type: b.type, family: b.family, self: b.self === true || undefined }; }
      }
      if (e.zone === 'hand' && (e.trigger === 'ACTIVATE' || zoneHas('hand', e.trigger))) o.zone = 'hand';
      if (e.zone === 'trash' && (e.trigger === 'LIFE_GUARD' || e.trigger === 'ACTIVATE')) o.zone = 'trash'; if (e.zone === 'field' && e.trigger === 'ACTIVATE') o.zone = 'field'; if (e.zone === 'mirage' && (e.trigger === 'ACTIVATE' || e.trigger === 'END_STEP' || e.trigger === 'OPP_END_STEP' || e.trigger === 'ALLY_ATTACKS' || e.trigger === 'OPP_REMOVED' || e.trigger === 'OWN_DISCARD' || e.trigger === 'ALLY_SUMMONED' || e.trigger === 'COUNTER_UP')) o.zone = 'mirage';      // v449 Mirage Flash (BS60-014)
           // v432 ACTIVATE from the Trash (BS75-028)
      if (['trash', 'soul'].includes(e.zone) && zoneHas(e.zone, e.trigger)) o.zone = e.zone;      // v155 the effect works from the Trash ("you can return this card from the Trash")
      if (e.trigger === 'BP_REACHED') { if (e.rise === true && e.bpGe == null) o.rise = true; else if (e.rise != null || !(Number.isInteger(e.bpGe) && e.bpGe >= 1000 && e.bpGe <= 100000)) return { error: 'BP_REACHED needs bpGe (1000-100000) or rise: true' }; else o.bpGe = e.bpGe; if (e.self === true) o.self = true; if (e.match != null) { if (!hasMatch(e.match)) return { error: 'BP_REACHED "match" must look like {"team":"GAIM"}' }; o.match = e.match; } }      // v217
      if (e.heavyOnly === true && e.trigger === 'EXHAUSTED_FX') o.heavyOnly = true;      // v155 "heavily exhausted"
      if (e.onceGame != null) { if (e.onceGame !== true) return { error: '"onceGame" must be true (Once per game)' }; o.once = true; o.onceGame = true; }      // v636 "Once per game": per player and card name, never reset
      if (e.onceKey != null) { if (!/^[A-Za-z0-9_-]{1,20}$/.test(String(e.onceKey))) return { error: '"onceKey" must be a short name' }; o.onceKey = String(e.onceKey); }
      if (e.trigger === 'ACCEL') {                       // v0.50 Accel: used from the Hand by paying the Accel cost, then the card goes to the Removed Zone
        if (!Number.isInteger(e.cost) || e.cost < 0 || e.cost > 15) return { error: 'ACCEL needs a whole-number "cost" (0-15)' };
        o.cost = e.cost; o.timing = Array.isArray(e.timing) && e.timing.length && e.timing.every(x => ['MAIN', 'FLASH'].includes(x)) ? e.timing.slice() : null;
        if (!o.timing) return { error: 'ACCEL needs "timing": ["MAIN"] or ["FLASH"]' };
        if (e.reduction != null) { if (typeof e.reduction !== 'object' || Object.entries(e.reduction).some(([k, n]) => !(COLORS.includes(k) || k === 'all') || !Number.isInteger(n) || n < 1 || n > 5)) return { error: 'ACCEL "reduction" must look like {"white":2}' }; o.reduction = Object.assign({}, e.reduction); }
        if (e.cpuSkip) o.cpuSkip = true;
        if (e.flashOnly === true) o.flashOnly = true;       // v535: "Flash - ..." from the Hand that is not usable in the Main Step (BS35-XX02)
        if (e.discard === true) o.discard = true;           // v512: "By discarding this card from the Hand" (BS75-X02): the card goes to the Trash instead of the Removed Zone
      }
      if (e.trigger === 'ACTIVATE') {
        if (e.silverWheel === true) o.silverWheel = true;   // v0.50 "Flash - Silver Wheel": fires SILVER_WHEEL after it resolves
        o.once = e.once !== false; if (e.sameName) o.sameName = true; if (e.cpuSkip) o.cpuSkip = true; if (e.nexusBrave === true) o.nexusBrave = true;
        o.timing = Array.isArray(e.timing) && e.timing.every(x => ['MAIN', 'FLASH', 'ATTACK'].includes(x)) && e.timing.length ? e.timing.slice() : ['MAIN'];
        if (e.invoke === true) {      // v0.68 Invoke (02l-effects-invoke.js): when / oncePer / Invoke costs
          const r = invokeParse(e, o); if (r) return { error: r };
        } else if (e.cost != null) {
          if (typeof e.cost !== 'object' || (e.cost.nexusToVoid == null && e.cost.exhaustSelf !== true && e.cost.discardSelf !== true) || (e.cost.nexusToVoid != null && (!Number.isInteger(e.cost.nexusToVoid) || e.cost.nexusToVoid < 1 || e.cost.nexusToVoid > 5)) || (e.cost.exhaustSelf != null && e.cost.exhaustSelf !== true)) return { error: 'ACTIVATE "cost" must look like {"nexusToVoid":3} or {"exhaustSelf":true}' };
          o.cost = {}; if (e.cost.discardSelf) o.cost.discardSelf = true; if (e.cost.nexusToVoid != null) o.cost.nexusToVoid = e.cost.nexusToVoid; if (e.cost.exhaustSelf) o.cost.exhaustSelf = true;   // v0.38: "by exhausting this Nexus"
        }
      }
    }
    out.push(o);
  }
  return { effects: out.length ? out : null };
}
