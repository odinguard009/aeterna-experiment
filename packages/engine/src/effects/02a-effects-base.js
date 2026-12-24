/* ---------------------
   EFFECT ENGINE  (v0.11)  - card effects are DATA: card.effects = [ ... ]
   Triggered effect: { trigger, lv:[1,2], if:{...}, once:true, optional:true, match:{name:[..],family:[..]}, actions:[ {do:'DRAW', n:1}, ... ] }
   Static effect:    { trigger:'STATIC', lv:[2], if:{...}, bp:5000, to:'self'|'own', match:{...}, attackingOnly:true }
   Triggers: SUMMONED (this card enters), ATTACKS (this card attacks), ALLY_ATTACKS (one of your cards matching "match" attacks),
             ALLY_BLOCKED (your attacking card matching "match" is blocked; zone:'hand' = the effect works from the Hand),
             v0.33: BLOCKS (this card blocks; an ATTACKS effect with alsoBlocks:true also activates), DESTROYED (this card is destroyed; resolved with its level at destruction),
             REVEALED (this card is revealed from the deck by your effect), ALLY_DESTROYS (your attacker matching "match" destroys the blocker in battle)
             v0.55: BATTLE_WIN (this card attacked or blocked and only the opposing Spirit was destroyed by BP comparison, Standard CR 8-1-6-2);
             conditions byOpp (DESTROYED by an opposing effect or BP comparison, CR 12-2-1-12-1) and hasSymbol (Rush: "while you have a X symbol")
             v0.73: LEAVES (this card leaves the Field due to the opponent: destroyed, depleted, returned or removed by an opposing effect,
             or destroyed by BP comparison; resolved while it waits in Standby / from its new zone); condition byOppFx (by an opposing effect only)
   --------------------- */
const FX_COND_KEYS = new Set(['anyHeavy', 'viaDeck', 'counterGeOpp', 'oppCounterLe', 'advented', 'hasNameUnder', 'milledFamily', 'milledMatch', 'discardedMatch', 'removedMatchGe', 'hasNameAny', 'selfNameHas', 'trashAllMatch', 'symColorsPlain', 'controlLv2', 'srcSoul', 'symColorsGe', 'outsideDraw', 'firstBattle', 'oppLifeGe', 'idle', 'blocksGe', 'depleted', 'ownDestroyedTurn', 'trashNoEx', 'oppExhaustedGe', 'oppReserveGe', 'reserveGe', 'oppLifeReduced', 'byBattle', 'attackerRefreshed', 'selfExhausted', 'soulInTrash', 'soulInReserve', 'trashAllColor', 'pickedCostIn', 'pickedKeyword', 'handLe', 'handGe', 'soulGe', 'oppHandGe', 'voidGe', 'controlName', 'oppTurn', 'soulLe', 'putGe', 'hasName', 'prev', 'sealed', 'lifeLe', 'lifeGe', 'anyLifeLe', 'counterGe', 'bedsGe', 'counterIn', 'soulOn', 'attackStep', 'nexusBraved', 'oppSpiritsLe', 'oppNoAB', 'oppAllCantAB', 'oppNexusGe', 'oppTrashGe', 'oppRemovedGe', 'oppRemovedSpirit', 'byOpp', 'hasSymbol', 'removedGe', 'utHit', 'ctrl', 'step', 'burstSet', 'mirageSet', 'mirageColor', 'oppBurstSet', 'byOppFx', 'fewerSpirits', 'nexusGe', 'lifeReduced', 'allHave', 'ctrlFamily', 'magicUsed', 'viaFormChange', 'viaHS', 'viaLegacy', 'soulPaid', 'selfSoul', 'not', 'symbolsOnGe', 'onlySymbols', 'selfBpGe', 'viaEffect', 'subjViaEffect', 'selfAttacking', 'firstAttack', 'firstBlock', 'blockerBpLe', 'selfBlocked', 'sameLvBattle', 'oppCtrlMatch', 'oppRefreshedLe', 'legacyGe', 'viaMagirrate', 'blockerKeyword', 'oppLostByFx', 'oppDepleted', 'trashGe', 'ownLostSpirit', 'byOwnFx', 'attackerCostLe', 'attackerKeyword', 'pickedFamily', 'handLeOpp', 'crushedSpiritGe', 'selfLvGe', 'selfReductionGe', 'underCostGe', 'underFamily', 'underName', 'coresOnGe']);
const FX_TRIGGERS = ['END_ATTACK', 'FLASH_RESOLVED', 'REBORN', 'NEXUS_SOUL', 'HAND_DISCARDED', 'OWN_DISCARD', 'NEXUS_DOWN', 'LIFE_GUARD', 'OPP_LEFT_BY_BURST', 'SPIRIT_DIED', 'START_STEP', 'OPP_DRAWS', 'SUMMONED', 'REFRESHED', 'ALLY_NEXUS_DESTROYED', 'LIFE_UP', 'COUNTER_UP', 'OPP_DIED', 'ATTACKS', 'ALLY_ATTACKS', 'ALLY_BLOCKED', 'ALLY_BLOCKS', 'ALLY_SUMMONED', 'ADVENT', 'ACTIVATE', 'STATIC', 'OPP_HAND_UP', 'ALLY_LIFE_HIT', 'OWN_LIFE_HIT', 'ALLY_LOST', 'START_ATTACK', 'MIRAGE_OWN_LIFE', 'MIRAGE_OPP_LIFE', 'MIRAGE_SET', 'SOUL_PLACED', 'MANIFEST', 'BLOCKS', 'DESTROYED', 'REVEALED', 'ALLY_DESTROYS', 'OPP_REMOVED', 'ACCEL', 'SILVER_WHEEL', 'BATTLE_WIN', 'OPP_ATTACKS', 'LEAVES', 'ALLY_BATTLE_WIN', 'MAGIC_USED', 'OPP_MAGIC_USED', 'END_STEP', 'TRIBUTED', 'RUMBLE_DISCARD', 'OPP_DESTROYED_FX', 'NEXUS_EXHAUST', 'AMPLIFY', 'START_MAIN', 'END_MAIN', 'OPP_SUMMONED', 'OPP_START_ATTACK', 'DRAW_STEP', 'ALLY_BATTLE_END', 'ALLY_DIED', 'EXHAUSTED_FX', 'BP_REACHED', 'OPP_START_STEP', 'BURST_SET', 'OPP_BURST_SET', 'OWN_RETURNED', 'ALLY_LEAVES', 'OPP_END_STEP', 'BED_SENT'];
const FX_TRIGGER_TEXT = { REBORN: 'When Reborn', BURST_SET: 'When you set a Burst', OPP_BURST_SET: 'When the opponent sets a Burst', REFRESHED: 'When this Spirit refreshes', OPP_DIED: 'When opposing Spirits are destroyed', LIFE_UP: 'When your Life increases', COUNTER_UP: 'When your counter increases', ALLY_NEXUS_DESTROYED: 'When your Nexuses, or your Spirits that are originally Nexuses are destroyed', BP_REACHED: 'When the BP of your X Spirit becomes N or more', EXHAUSTED_FX: 'When Spirits are exhausted by your effect', ALLY_DIED: 'When your X Spirits are destroyed', ALLY_BATTLE_END: 'At the end of the battle of your X Spirit', DRAW_STEP: 'Your Draw Step', START_STEP: 'Your Start Step', OPP_START_STEP: 'Opposing Start Step', SPIRIT_DIED: 'When a Spirit is destroyed', START_MAIN: 'Start of Your Main Step', OPP_START_ATTACK: 'Start of Opposing Attack Step', OPP_END_STEP: 'Opposing End Step', BED_SENT: 'When your Fungal Bed Token is sent out', OPP_DESTROYED_FX: 'When opposing Spirits are destroyed by your effect', NEXUS_EXHAUST: 'When this Nexus exhausts', AMPLIFY: 'When your Spirit activates Amplify', RUMBLE_DISCARD: 'When cards are discarded from the opposing deck by your Rumble', TRIBUTED: 'When this Spirit becomes the target of Tribute', ALLY_BATTLE_WIN: 'When only the opposing Spirit is destroyed by BP comparison with your X', OPP_ATTACKS: 'When an opposing Spirit attacks', BATTLE_WIN: 'When Battles (only the opposing Spirit is destroyed by BP comparison)', ACCEL: 'Accel', SILVER_WHEEL: 'When you activate Silver Wheel', SUMMONED: 'When Summoned', ATTACKS: 'When Attacks', ALLY_ATTACKS: 'When an ally attacks', ALLY_BLOCKED: 'When an ally is blocked', ALLY_BLOCKS: 'When an ally blocks', ALLY_SUMMONED: 'When an ally is summoned', ADVENT: 'When Advents', ACTIVATE: 'Activate', OPP_DRAWS: 'When the opponent draws cards', OPP_HAND_UP: 'When the opposing Hand increases by an opposing effect', ALLY_LIFE_HIT: 'When an ally attack reduces the Life', OWN_LIFE_HIT: 'When your Life is reduced by an opposing attack', ALLY_LOST: 'When an ally is depleted/destroyed by the opponent', START_ATTACK: 'Start of your Attack Step', END_STEP: 'Your End Step', MIRAGE_OWN_LIFE: 'Mirage: when your Life is reduced', MIRAGE_OPP_LIFE: 'Mirage: when the opposing Life is reduced', MIRAGE_SET: 'Mirage: when this card is set', SOUL_PLACED: 'When your Soul Core is sent to a Nexus', MANIFEST: 'When Manifests', BLOCKS: 'When Blocks', DESTROYED: 'When Destroyed', LEAVES: 'When this Spirit would leave the Field due to the opponent', REVEALED: 'When revealed from the deck', ALLY_DESTROYS: 'When your X destroys an opposing Spirit in battle', OPP_REMOVED: 'When cards are put onto the opposing Removed Zone', MAGIC_USED: 'When you use a Magic card', OPP_MAGIC_USED: 'When the opponent uses a Magic card' };
/* v0.60.0 Brave completion: a Spirit combined with a Brave gains the Brave's [When Braved] / During (Spirit) Brave effects (braved:true; JP 合体時);
   braved:true is off while not combined; braveSide L/R: that Imagine side only. Indexed from BR_IDX. */
const BR_IDX = 200, GRANT_IDX = 300, CA_IDX = 400;
function fxEntries(f) {
  const card = CARDS[f.id], out = [];
  if (f.asSpirit && !f.gpBp) return out;      // v154 NEXUS_AS_SPIRIT: a Nexus treated as a Spirit activates no Nexus effects
  (card.effects || []).forEach((e, idx) => { if (!e.nexusBrave && (!e.braved || f.brave)) out.push({ e, idx }); });
  if (f.brave && card.type !== 'Nexus' && CARDS[f.brave.id]) (CARDS[f.brave.id].effects || []).forEach((e, j) => { if (e.braved && !e.nexusBrave && (!e.braveSide || e.braveSide === f.braveSide)) out.push({ e, idx: BR_IDX + j, fromBrave: true }); });
  if (f.caSrc && (f.under || []).includes(f.caSrc)) caEntries(f.caSrc).forEach((e, j) => { if (e) out.push({ e, idx: CA_IDX + j }); });
  if (f.grantFx) f.grantFx.forEach((g, j) => { if (G && (g.until === 'battle' ? g.battleNo === G.battleNo : g.turnNo === G.turnNo)) out.push({ e: g.e, idx: GRANT_IDX + j }); });      // v0.205 GRANT_FX: a temporarily granted effect (this turn / this battle)
  return G && (trashLocked(f) || heavyLocked(f)) ? [] : G && !fxLockBusy && (card.type === 'Spirit' || card.type === 'Ultimate') && fxLocked(f) ? out.filter(({ e }) => e.trigger === 'STATIC') : G && card.type === 'Nexus' && [G.p.player, G.p.opponent].some(p => p.nexus.includes(f) && (G.p[other(p.key)].fxLockTurn === G.turnNo || (G.p[other(p.key)].nexusLockLe != null && card.cost <= G.p[other(p.key)].nexusLockLe))) ? [] : G && card.type === 'Nexus' && [G.p.player, G.p.opponent].some(p => p.nexus.includes(f) && G.p[other(p.key)].nexusLockLv1) ? out.filter(({ e }) => !(e.lv && e.lv.includes(1))) : out;      // v617 NEXUS_LOCK lv1
}
/* v189 "When your Nexuses, or your Spirits that are originally Nexuses are destroyed": only queue the event while a card on the Field hears it */
const nexusDeathHears = p => !!G && !!G.evQ && fieldList(p).concat(p.hand, p.trash).some(f => fxEntries(f).some(({ e }) => e.trigger === 'ALLY_NEXUS_DESTROYED'));
function fxMatch(card, m, inst) {
  if (m && m.anyOf) return m.anyOf.some(x => fxMatch(card, x, inst));      // v420 OR of match objects
  if (!m || (!m.name && !m.underName && !m.notName && !m.notColor && !m.bpBoosted && !m.family && !m.familyAll && !m.keyword && !m.keywordAny && !m.notKeyword && !m.noText && !m.hasTrigger && m.costGe == null && m.costLe == null && !m.costIn && !m.type && !m.color && !m.noUlt && !m.team && m.symbolsGe == null && m.symbolsLe == null && m.redColorsGe == null && m.colorsGe == null && !m.hasBrave && !m.noBrave && !m.hasBurst && !m.noBurst && m.bpLe == null && m.bpGe == null && m.exhausted == null && m.heavy == null && m.cantAB == null && m.hasSoul == null && m.advented == null && m.coresGe == null && m.coresLe == null && !m.originalNexus && !m.colors && !m.grandwalker)) return true;      // v214 originalNexus is not an empty match
  if (m.notName && [].concat(m.notName).some(n => card.name.toLowerCase().includes(n.toLowerCase()))) return false;
  if (m.bpBoosted && !(inst && lvIndex(inst) >= 0 && bpOf(inst) > (card.levels[lvIndex(inst)].bp || 0))) return false;
  if (m.noUlt && card.type === 'Ultimate') return false;
  if ((m.colors || m.grandwalker) && !fxMatchExtra(card, m)) return false;      // D3: 02ab
  if (m.notColor && [].concat(m.notColor).some(x => (card.colors || [card.symbol]).concat(inst ? alsoTreated(inst, 'color') : []).includes(x))) return false;
  if (m.mono === true && (card.colors || [card.symbol]).length !== 1) return false;      // '<colour>-only': a multi-colour or six-colour card never qualifies (Effects FAQ Q13, manual p. 64)
  if (m.color && ![].concat(m.color).some(x => (card.colors || [card.symbol]).concat(inst ? alsoTreated(inst, 'color') : []).includes(x))) return false;
  if (m.costGe != null && ccost(card, inst) < m.costGe) return false;
  if (m.costLe != null && ccost(card, inst) > m.costLe) return false;
  if (m.costIn && !m.costIn.includes(ccost(card, inst))) return false;
  if (m.type && card.type !== m.type) return false;
  if (m.hasTrigger && !(card.effects || []).some(e => e.trigger === m.hasTrigger)) return false;
  if (m.typeAny && !m.typeAny.includes(card.type)) return false;
  if (m.team && !cardTeams(card).includes(m.team)) return false;
  if (m.originalNexus && card.type !== 'Nexus') return false;      // v214 originally a Nexus; v0.184 [Team: X] head line
  if (m.bpGe != null && !(inst && bpOf(inst) >= m.bpGe)) return false;
  if (m.coresGe != null && !(inst && totalCores(inst) >= m.coresGe)) return false;
  if (m.coresLe != null && !(inst && totalCores(inst) <= m.coresLe)) return false;
  if (m.hasSoul != null && !(inst && !!inst.soul === m.hasSoul)) return false;
  if (m.underName && !underHas(inst, m.underName)) return false;
  if (m.advented != null && !(inst && !!(inst.under || []).length === m.advented)) return false;      // v609 "During Advent": the Spirit has pre-advent cards
  if (m.exhausted != null && !(inst && !!inst.exhausted === m.exhausted)) return false;
  if (m.heavy != null && !(inst && !!inst.heavy === m.heavy)) return false;      // v0.266 'heavily exhausted'
  if (m.cantAB && !(inst && inst.noAB)) return false;      // v422 "under can't attack/block effects"
  if (m.bpLe != null && !(inst && bpOf(inst) <= m.bpLe)) return false;
  if (m.noBurst && (card.burst || /\{\{Burst\|/.test(card.desc || card.text || ''))) return false;
  if (m.hasBurst && !(card.burst || /\{\{Burst\|/.test(card.desc || card.text || ''))) return false;
  if (m.noBrave && inst && inst.brave) return false;
  if (m.hasBrave && !(inst && inst.brave)) return false;
  if (m.colorsGe != null && !((card.colors || [card.symbol]).length >= m.colorsGe)) return false;
  if (m.redColorsGe != null && !(Object.keys(card.reduction || {}).length >= m.redColorsGe)) return false;
  if (m.symbolsGe != null && !((card.symbols || 0) >= m.symbolsGe)) return false;
  if (m.symbolsLe != null && !((card.symbols || 0) <= m.symbolsLe)) return false;      // v595
  if (m.familyAll && !m.familyAll.every(n => cfam(card, inst).includes(n))) return false;
  if (m.keyword && !cardHasKeyword(card, m.keyword)) return false;
  if (m.notKeyword && cardHasKeyword(card, m.notKeyword)) return false;
  if (m.keywordAny && !m.keywordAny.some(k => cardHasKeyword(card, k))) return false;
  if (m.noText) { const t = String(card.desc || card.text || '').trim(); if (t && t !== 'Vanilla card (no effect text).') return false; }      // v0.90 S1 'with no printed effects'
  if (!m.name && !m.family) return true;
  return [].concat(m.name || []).some(n => card.name.toLowerCase().includes(n.toLowerCase())) || [].concat(m.family || []).some(n => cfam(card, inst).includes(n));
}
/* v0.70 STATIC BLOCK_EXHAUSTED ("This Spirit can block while exhausted", usually inside a step window): an exhausted Spirit may still block */
function oppAttackLock(p, s) {     
  if (!G || totalCores(s) !== 1) return false;
  const opp = G.p[other(p.key)];
  for (const src of fieldList(opp)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'NO_ATTACK_ONE_CORE' && !(e.lv && !e.lv.includes(L)) && fxIf(opp, p, e.if, { selfInst: src })) return true; }
  return false;
}
/* v357 STATIC SYM_ZERO_LOCKED: "The symbols of all opposing Spirits/Ultimates under can't attack/block effects are fixed as zero." p = owner of the Spirit s; read by attackSymbols. */
function symZeroLocked(p, s) {
  if (!G || !(s.noAB || flagActive(p, 'CANT_ATTACK', s) || flagActive(p, 'CANT_BLOCK', s))) return false;
  const opp = G.p[other(p.key)];
  for (const src of fieldList(opp)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'SYM_ZERO_LOCKED' && !(e.lv && !e.lv.includes(L)) && fxIf(opp, p, e.if, { selfInst: src })) return true; }
  return false;
}
/* v340 NO_OPP_BURST {match, mode:'attacking'|'battling'}: "While your <match> Spirit is attacking/battling, the opponent can't activate Bursts" (read by maybeBurst for the Burst owner) */
const burstLocked = owner => { if (!G) return false; const opp = G.p[other(owner.key)];
  for (const src of fieldList(opp)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) { if (e.trigger !== 'STATIC' || e.flag !== 'NO_OPP_BURST' || (e.lv && !e.lv.includes(L)) || !fxIf(opp, owner, e.if, { selfInst: src })) continue;
      const subj = f => f && fxMatch(CARDS[f.id], e.match, f) && fieldList(opp).includes(f);
      if (subj(G.attacker) || (e.mode === 'battling' && subj(G.blocker))) return true; } }
  return false; };
const cantAttack = (p, s) => (turnAllStamp(s), !!s.noAB) || (!!G && s.noAtkTurn === G.turnNo) || flagActive(p, 'CANT_ATTACK', s) || oppAttackLock(p, s) || lowAtkLocked(p, s) || isImagine(s);   // v214 LOW_ATK_ONCE; v0.170: the printed "This Spirit can't attack." (STATIC flag CANT_ATTACK) besides the effect lock noAB
const canBlockState = (p, s) => (turnAllStamp(s), !s.noAB) && !isImagine(s) && !(s.noBlockB && s.noBlockB === G.battleNo) && !(s.noBlockT != null && s.noBlockT === G.turnNo) && !flagActive(p, 'CANT_BLOCK', s) && (!s.exhausted || flagActive(p, 'BLOCK_EXHAUSTED', s) || (s.blockExB != null && s.blockExB === G.battleNo) || (s.blockExT != null && s.blockExT === G.turnNo));      // v312 BLOCK_EXHAUSTED_TURN; v0.89 S1: BLOCK_EXHAUSTED_OPP (02p)
/* v351 NO_DRAW_OUTSIDE: "Neither player can draw outside Draw Step" (read by draw(): any active copy on either Field blocks draws unless G.step is the Draw Step) */
const drawLocked = () => { if (!G || G.over) return false; if (removedDrawLocked()) return true; if (G.step === 2) return false;
  for (const q of [G.p.player, G.p.opponent]) for (const src of fieldList(q)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'NO_DRAW_OUTSIDE' && (!e.lv || e.lv.includes(L)) && fxIf(q, G.p[other(q.key)], e.if, { selfInst: src })) return true; }
  return false; };
function fxIf(owner, opp, c, ctx) {
  if (!c) return true;
  for (const k in c) if (!FX_COND_KEYS.has(k)) return fxUnknown('condition', k);     // v0.59.4 strict effects
  if (c.soulGe != null && !(owner.soulState.length >= c.soulGe)) return false;
  if (c.oppHandGe != null && !(opp.hand.length >= c.oppHandGe)) return false;
  if (c.handLeOpp != null && (owner.hand.length <= opp.hand.length) !== c.handLeOpp) return false;
  if (c.handLe != null && !(owner.hand.length <= c.handLe)) return false;      // v0.166 "If your Hand is five or less"
  if (c.handGe != null && !(owner.hand.length >= c.handGe)) return false;
  if (c.voidGe != null && !(owner.void >= c.voidGe)) return false;
  if (c.controlName != null && ![].concat(c.controlName).some(n => fieldList(owner).some(f => CARDS[f.id].name.toLowerCase().includes(String(n).toLowerCase())))) return false;
  if (c.controlLv2 != null && !fieldList(owner).some(f => lvNo(f) === 2 && CARDS[f.id].name.toLowerCase().includes(c.controlLv2.toLowerCase()))) return false;      // v541
  if (c.oppTurn != null && (G.active !== owner.key) !== c.oppTurn) return false;
  if (c.soulLe != null && !(owner.soulState.length <= c.soulLe)) return false;
  if (c.putGe != null && !((ctx && ctx.put || 0) >= c.putGe)) return false;
  if (c.hasName != null) { const nm = String(c.hasName).toLowerCase(); if (!fieldList(owner).concat(owner.soulState).some(f => CARDS[f.id].name.toLowerCase().includes(nm))) return false; }
  if (c.prev != null && !!(ctx && ctx.prev) !== c.prev) return false;
  if (c.sealed != null && isSealed(owner) !== c.sealed) return false;        // v0.48 [During Seal]
  if (c.lifeLe != null && !(owner.life <= c.lifeLe)) return false;
  if (c.lifeGe != null && !(owner.life >= c.lifeGe)) return false;
  if (c.anyLifeLe != null && !(owner.life <= c.anyLifeLe || opp.life <= c.anyLifeLe)) return false;
  if (c.counterGe != null && !(owner.count >= c.counterGe)) return false;
  if (c.counterGeOpp != null && ((owner.count || 0) >= (opp.count || 0)) !== c.counterGeOpp) return false;      // v591 "a number of counters equal or greater than that of the opponent's"
  if (c.oppCounterLe != null && !((opp.count || 0) <= c.oppCounterLe)) return false;      // v591 "while the opponent has N or less counters"
  if (c.bedsGe != null && !bedsGeOk(owner, c.bedsGe)) return false;
  if (c.counterIn != null && !c.counterIn.includes(owner.count)) return false;
  if (c.soulOn != null) { const nm = String(c.soulOn).toLowerCase(); if (!owner.nexus.some(n => n.soul && CARDS[n.id].name.toLowerCase().includes(nm))) return false; }
  if (c.attackStep != null && (G.step === 5) !== c.attackStep) return false;
  if (c.step != null && G.step !== STEPS.indexOf(c.step)) return false;
  if (c.nexusBraved != null) { const nm = String(c.nexusBraved).toLowerCase(); if (!owner.nexus.some(n => n.brave && CARDS[n.id].name.toLowerCase().includes(nm))) return false; }   // "if you control any braved Contractor Nuadha" (v0.37)
  if (c.oppSpiritsLe != null && !(opp.spirits.length <= c.oppSpiritsLe)) return false;      // v0.39: "if the opponent doesn't control any Spirit"
  if (c.oppExhaustedGe != null && opp.spirits.filter(x => x.exhausted).length < c.oppExhaustedGe) return false;      // v207 "if the opponent controls N or more exhausted Spirits"
  if (c.reserveGe != null && (owner.reserve.n + (owner.reserve.soul ? 1 : 0)) < c.reserveGe) return false;      // v258 "while there is any core in your Reserve"
  if (c.oppReserveGe != null && (opp.reserve.n + (opp.reserve.soul ? 1 : 0)) < c.oppReserveGe) return false;      // v208 "if there are N or more cores in the opposing Reserve"
  if (c.depleted != null && !!(ctx && ctx.depl) !== c.depleted) return false;      // v212 "depleted (not destroyed) by an opposing effect"
  if (c.oppAllCantAB != null && opp.spirits.every(s => s.noAB) !== c.oppAllCantAB) return false;      // v422 "no opposing Spirits that can attack/block"
  if (c.oppNoAB != null && opp.spirits.some(s => s.noAB) !== c.oppNoAB) return false;      // v0.40: "if any opposing Spirit is under can't attack/block effects"
  if (c.oppTrashGe != null && !(opp.trash.length >= c.oppTrashGe)) return false;      // v0.195 "If there are N or more cards in the opposing Trash"
  if (c.oppNexusGe != null && !(opp.nexus.length >= c.oppNexusGe)) return false;           // v0.40: "if the opponent controls any Nexus"
  if (c.oppRemovedGe != null && !(opp.removed.length >= c.oppRemovedGe)) return false;      // v0.38: cards in the opposing Removed Zone
  if (c.oppRemovedSpirit != null && opp.removed.some(t => ['Spirit', 'Ultimate'].includes(CARDS[t.id].type)) !== c.oppRemovedSpirit) return false;
  if (c.anyHeavy != null && owner.spirits.concat(opp.spirits).some(x => x.heavy) !== c.anyHeavy) return false;      // v0.266 'you or the opponent controls any heavily exhausted'
  if (c.byOpp != null && !!(ctx && ctx.byOpp) !== c.byOpp) return false;                  // v0.55 "(When Destroyed by the Opponent)"
  if (c.byOppFx != null && !!(ctx && ctx.byOppFx) !== c.byOppFx) return false;            // v0.73 "destroyed by / would leave the Field due to opposing effects" (not BP comparison)
  if (c.byBattle != null && !!(ctx && ctx.byBattle) !== c.byBattle) return false;          // v191 "destroyed via BP comparison"
  if (c.symColorsGe != null && !(COLORS.filter(k => (symbolsOn(owner)[k] || 0) >= 1).length + (c.symColorsPlain ? 0 : grandFieldColors(owner)) >= c.symColorsGe)) return false;   // v387 Six Heaven Rush: "two or more symbol colors"
  if (c.hasSymbol != null && ![].concat(c.hasSymbol).every(k => (symbolsOn(owner)[k] || 0) >= 1)) return false;   // v0.55 Rush: a Field symbol of that colour
  if (c.onlySymbols != null) { const sy = symbolsOn(owner); if (!((sy[c.onlySymbols] || 0) >= 1) || Object.keys(sy).some(k => k !== c.onlySymbols && sy[k] > 0)) return false; }      // v0.179 "only White symbols on your Field" (at least one, none of another colour)
  if (c.firstBlock != null && ((owner.blocksThisTurn || 0) <= 1) !== c.firstBlock) return false;      // v0.196 (counter bumped when the block is declared; BLOCKS fires after)
  if (c.firstAttack != null && ((owner.attacksThisTurn || 0) <= 1) !== c.firstAttack) return false;      // v0.185 (counter bumped when the attack is declared; the attack triggers fire after)
  if (c.symbolsOnGe != null && !((symbolsOn(owner)[c.symbolsOnGe.color] || 0) >= c.symbolsOnGe.n)) return false;      // v0.168 "If you control/have three or more White symbols"
  if (c.crushedSpiritGe != null && !((ctx && ctx.crushed || []).filter(x => ['Spirit', 'Ultimate', 'Token Spirit'].includes(CARDS[x.id].type)).length >= c.crushedSpiritGe)) return false;      // v394 "when this Spirit's Crush discards any Spirit card"
  if (c.milledMatch != null && !((ctx && ctx.milled) || []).some(x => fxMatch(CARDS[x.id], c.milledMatch))) return false;      // v603 "if that's a <match> card" (after MILL)
  if (c.discardedMatch != null && !((ctx && ctx.discarded) || []).some(x => fxMatch(CARDS[x.id], c.discardedMatch))) return false;      // v604 OWN_DISCARD: "when <match> cards are discarded from your Hand"
  if (c.milledFamily != null && !((ctx && ctx.milled) || []).some(x => (CARDS[x.id].families || []).includes(c.milledFamily))) return false;      // v589 "When this effect discards any <family> card" (after MILL)
  if (c.hasNameAny != null) { const nm = c.hasNameAny.toLowerCase(), F = fieldList(owner); if (!F.concat(owner.soulState, ...F.map(f => f.under || [])).some(f => CARDS[f.id].name.toLowerCase().includes(nm))) return false; }      // v589 "if you control any <name>, including being in Soul State/pre-advent"
  if (c.hasNameUnder != null) { const nm = c.hasNameUnder.toLowerCase(), F = fieldList(owner); if (!F.concat(...F.map(f => f.under || [])).some(f => CARDS[f.id].name.toLowerCase().includes(nm))) return false; }      // v610 "... including being pre-advent" (not Soul State)
  if (c.advented != null && !!(ctx && ctx.selfInst && ctx.selfInst.under && ctx.selfInst.under.length) !== c.advented) return false;      // v588 "During Advent": this Spirit has pre-advent cards
  if (c.underName && !(ctx && ctx.selfInst && (ctx.selfInst.under || []).some(u => CARDS[u.id].name === c.underName))) return false;      // v597 "if there is any <name> among this Spirit's pre-advent cards"
  if (c.underFamily && !(ctx && ctx.selfInst && ctx.selfInst.under.some(u => (CARDS[u.id].families || []).includes(c.underFamily)))) return false;      // v474
  if (c.underCostGe != null && !(ctx && ctx.selfInst && ctx.selfInst.under.some(u => CARDS[u.id].cost >= c.underCostGe))) return false;      // v425 "a Cost N or more card among the pre-Advent cards"
  if (c.selfReductionGe != null && !(ctx && ctx.selfInst && Object.values(CARDS[ctx.selfInst.id].reduction || {}).reduce((a, b) => a + b, 0) + extraReduction(owner, CARDS[ctx.selfInst.id]).length >= c.selfReductionGe)) return false;      // v423 "if this card has N or more reduction symbols"
  if (c.selfLvGe != null && !(ctx && ctx.selfInst && lvNo(ctx.selfInst) >= c.selfLvGe)) return false;      // v394 level gate inside a shared effect
  if (c.removedGe != null && !((ctx && ctx.removedN || 0) >= c.removedGe)) return false;   // cards this effect put onto the opposing Removed Zone
  if (c.utHit != null && !!(ctx && ctx.utHit) !== c.utHit) return false;               // v0.56 Ultimate Trigger hit
  if (c.mirageColor != null && !(owner.mirage && (CARDS[owner.mirage.id].colors || [CARDS[owner.mirage.id].color, CARDS[owner.mirage.id].symbol]).some(x => c.mirageColor.includes(x)))) return false;      // v364 "if you have a Purple/White Mirage set"
  if (c.mirageSet != null && !!owner.mirage !== c.mirageSet) return false;      // v341 "if you have a Mirage set" (a face-up card in the Burst Area)
  if (c.burstSet != null && !!(owner.burst && !owner.burst.mirage) !== c.burstSet) return false;      // v0.71 "if/while you have a (set) Burst" (face-down card in the Burst Area)
  if (c.oppBurstSet != null && !!(opp.burst && !opp.burst.mirage) !== c.oppBurstSet) return false;   // v0.71 "while the opponent has a set Burst"
  if (c.ctrl != null && ![].concat(c.ctrl).every(q => q.nLe != null ? ctrlCount(owner, q, ctx) <= q.nLe : ctrlCount(owner, q, ctx) >= (q.n == null ? 1 : q.n))) return false;   // v0.56 Ultimate summon conditions
  if (c.fewerSpirits != null && (spiritCount(owner) < spiritCount(opp)) !== c.fewerSpirits) return false;   // v0.77 "if you control fewer Spirits than the opponent" (Spirits only, counted when it resolves)
  if (c.nexusGe != null && !(perCount(owner, Object.assign({ type: 'Nexus' }, c.nexusGe, { n: undefined })) >= (c.nexusGe.n || 1))) return false;   // v0.77 "if you control a <colour> Nexus"
  if (c.trashGe && owner.trash.filter(t => fxMatch(CARDS[t.id], c.trashGe.match)).length < c.trashGe.n) return false;   // v0.196 "two or more <family> Magic cards in your Trash"
  if (c.removedMatchGe && owner.removed.filter(t => fxMatch(CARDS[t.id], c.removedMatchGe.match)).length < c.removedMatchGe.n) return false;      // v605 "while there are N or more <match> cards on your Removed Zone"
  if (c.oppDepleted != null && (owner.oppDepletedTurn === G.turnNo) !== c.oppDepleted) return false;   // v0.199 "an opposing Spirit was depleted by your effect this turn"
  if (c.oppLostByFx != null && (owner.oppFxLossTurn === G.turnNo) !== c.oppLostByFx) return false;   // v0.196 "an opposing Spirit was depleted/destroyed by your effect this turn"
  if (c.byOwnFx && !(ctx && ctx.selfInst && ctx.selfInst.lostFxSrc && (CARDS[ctx.selfInst.lostFxSrc.id].families || []).some(x => c.byOwnFx.family.includes(x)))) return false;   // v0.197 "destroyed by your <family> effect"
  if (c.ownLostSpirit != null && (owner.lostSpiritTurn === G.turnNo) !== c.ownLostSpirit) return false;   // v0.197 "if your Spirit is destroyed this turn"
  if (c.ownDestroyedTurn != null) {     
    const on = owner.ownFxDestroyTurn === G.turnNo, L = owner.ownFxDestroyCards || [];
    if (c.ownDestroyedTurn === false) { if (on) return false; }
    else if (c.ownDestroyedTurn === true) { if (!on) return false; }
    else { const q = c.ownDestroyedTurn; if (!(on && (!q.color || L.some(x => x.color === q.color)) && (!q.hasTrigger || L.some(x => (x.triggers || []).includes(q.hasTrigger))))) return false; }
  }
  if (c.lifeReduced != null && (owner.lifeRedTurn === G.turnNo) !== c.lifeReduced) return false;   // v0.88 S1 "if your Life was reduced (during) this turn"
  if (c.oppLifeReduced != null && (opp.lifeRedTurn === G.turnNo) !== c.oppLifeReduced) return false;      // v189 "If the opposing Life wasn't reduced this turn"
  if (c.not != null && fxIf(owner, opp, c.not, ctx)) return false;      // v0.135 "unless C": the otherwise branch of an "If C, B instead" pair
  if (c.subjViaEffect != null && !!(ctx && ctx.subjViaFx) !== c.subjViaEffect) return false;      // v367 "when your X is summoned via an effect" (the summoned subject, not this card)
  if (c.viaLegacy != null && !!(ctx && ctx.viaLegacy) !== c.viaLegacy) return false;
  if (c.legacyGe != null && !((ctx && ctx.selfInst && (ctx.selfInst.legacyN || 0)) >= c.legacyGe)) return false;      // v201 "when N or more cards were banished via this Legacy"
  if (c.viaMagirrate != null && !!(ctx && ctx.viaMagirrate) !== c.viaMagirrate) return false;      // v205 "if this card was used via Magirrate"
  if (c.blockerKeyword != null && !(G && G.blocker && fieldList(owner).includes(G.blocker) && cardHasKeyword(CARDS[G.blocker.id], c.blockerKeyword))) return false;      // v205 Magirrate blocking; v0.195 "summoned using Legacy"
  if (c.viaDeck != null && !!(ctx && ctx.selfInst && ctx.selfInst.viaDeck) !== c.viaDeck) return false;      // v614
  if (c.viaHS != null && !!(ctx && ctx.viaHS) !== c.viaHS) return false;      // v0.194 Rush chain: only when this Spirit was summoned with High Speed
  if (c.pickedCostIn != null && !(ctx && ctx.picked && c.pickedCostIn.includes(CARDS[ctx.picked.id].cost))) return false;      // v0.196 "If that's Cost 2/4/6/8" (the card revealed by REVEAL_PICK peek)
  if (c.pickedFamily != null && !(ctx && ctx.picked && (CARDS[ctx.picked.id].families || []).includes(c.pickedFamily))) return false;      // v0.205 "if the discarded card has the X family"
  if (c.pickedKeyword != null && !(ctx && ctx.picked && (CARDS[ctx.picked.id].desc || '').includes('{{' + c.pickedKeyword + '|'))) return false;      // v0.196 "if it has Form Change" (the Spirit picked by BP_TARGET)
  if (c.viaFormChange != null && !!(ctx && ctx.viaFC) !== c.viaFormChange) return false;      // v0.135 "If summoned via Form Change" (false = the otherwise branch)
  if (c.soulPaid != null && !!(ctx && ctx.selfInst && ctx.selfInst.soulPaid) !== c.soulPaid) return false;      // v0.176 "If (Soul Core) was used to pay the summon cost"
  if (c.srcSoul != null && !!(ctx && ctx.srcInst && (ctx.srcInst.soul || soulTreated(ctx.srcInst))) !== c.srcSoul) return false;
  if (c.selfSoul != null && !!(ctx && ctx.selfInst && (ctx.selfInst.soul || ctx.selfInst.soulLost || soulTreated(ctx.selfInst))) !== c.selfSoul) return false;
  if (c.selfBlocked != null && !!(ctx && ctx.selfInst && G.attacker === ctx.selfInst && G.blocker) !== c.selfBlocked) return false;      // v0.185 "this Spirit is being blocked"
  if (c.sameLvBattle != null && !!(ctx && ctx.selfInst && G.attacker && G.blocker && (G.attacker === ctx.selfInst || G.blocker === ctx.selfInst) && lvNo(G.attacker) === lvNo(G.blocker)) !== c.sameLvBattle) return false;      // v337 "blocked by / blocking a Spirit with the same LV"
  if (c.blockerBpLe != null && !(ctx && ctx.blocker && bpOf(ctx.blocker) <= c.blockerBpLe)) return false;      // v0.185 "blocked by an opposing N BP or less Spirit" (ALLY_BLOCKED)
  if (c.coresOnGe != null && !fieldList(owner).some(f => f.cores >= c.coresOnGe.n && fxMatch(CARDS[f.id], c.coresOnGe.match, f))) return false;      // v561 "five or more cores on one of your Blue Contractor"
  if (c.oppCtrlMatch != null && !fieldList(opp).some(f => fxMatch(CARDS[f.id], c.oppCtrlMatch, f))) return false;      // v198 "If the opponent controls a <match>"
  if (c.oppRefreshedLe != null && opp.spirits.filter(sp => !sp.exhausted).length > c.oppRefreshedLe) return false;      // v198 "If the opponent controls one or less refreshed Spirit"
  if (c.selfBpGe != null && !(ctx && ctx.selfInst && bpOf(ctx.selfInst) >= c.selfBpGe)) return false;      // v0.181 "If this Spirit has N BP or more" (BP when the effect resolves)
  if (c.attackerRefreshed != null && !!(G.attacker && !G.attacker.exhausted) !== c.attackerRefreshed) return false;      // v158 "if the attacking Spirit is in refreshed state"
  if (c.selfExhausted != null && !!(ctx && ctx.selfInst && ctx.selfInst.exhausted) !== c.selfExhausted) return false;      // v143 "if this Spirit is in exhausted state"
  if (c.soulInTrash != null && !!owner.trashCores.soul !== c.soulInTrash) return false;      // v142 "if the Soul Core is in your Trash"
  if (c.soulInReserve != null && !!owner.reserve.soul !== c.soulInReserve) return false;      // v165 "if the Soul Core is in your Reserve"
  if (c.trashAllMatch != null && !owner.trash.every(t => fxMatch(CARDS[t.id], c.trashAllMatch))) return false;      // v550 "every card in your Trash is <match>" (BSC48-CX02)
  if (c.trashAllColor != null && !owner.trash.every(t => { const k = CARDS[t.id]; return (k.colors || [k.color, k.symbol]).includes(c.trashAllColor); })) return false;      // v138 "all cards in your Trash are <colour>"
  if (c.trashNoEx != null && owner.trash.some(t => hasExSym(t)) === c.trashNoEx) return false;      // v206 "if there are no EX Symbols in your Trash" (true = the Trash holds none)
  if (c.selfNameHas != null && !(ctx && ctx.selfInst && CARDS[ctx.selfInst.id].name.includes(c.selfNameHas))) return false;      // v553 "braved to a God-Sechs-named Spirit" (host name)
  if (c.attackerKeyword != null && !(G.attacker && owner.spirits.includes(G.attacker) && cardHasKeyword(CARDS[G.attacker.id], c.attackerKeyword))) return false;      // v147 "If your Spirit with Clash is attacking"
  if (c.attackerCostLe != null && !(G.attacker && CARDS[G.attacker.id].cost <= c.attackerCostLe)) return false;      // v135 "blocks an opposing Cost N or less Spirit"
  if (c.selfAttacking != null && !!(ctx && ctx.selfInst && G.attacker === ctx.selfInst) !== c.selfAttacking) return false;      // v0.185 "(During Attack)": this Spirit is the attacker
  if (c.viaEffect != null && !!(ctx && ctx.selfInst && ctx.selfInst.viaFx) !== c.viaEffect) return false;      // v0.181 "If this Spirit is summoned via an effect" (viaFx)
  if (c.allHave != null && !allHaveOK(owner, c.allHave)) return false;
  if (c.outsideDraw != null && (G.step !== STEPS.indexOf('DRAW')) !== c.outsideDraw) return false;      // v236 "outside of the Draw Step"
  if (c.firstBattle != null && (G.battleNo === 1) !== c.firstBattle) return false;      // v230 "the first battle during this turn"
  if (c.oppLifeGe != null && opp.life < c.oppLifeGe) return false;      // v230 "the opposing Life is N or more"
  if (c.blocksGe != null && owner.spirits.filter(f => (CARDS[f.id].effects || []).some(x => x.trigger === 'BLOCKS')).length < c.blocksGe) return false;      // v218 "three or more Spirits with When Blocks effects"
  if (c.idle != null && !!(G && ctx && (ctx.subject === G.attacker || ctx.subject === G.blocker)) === c.idle) return false;     
  if (c.ctrlFamily != null && (c.ctrlFamily.withNexus ? fieldList(owner) : owner.spirits).concat(c.ctrlFamily.withMirage && owner.mirage ? [owner.mirage] : []).some(f => (!c.ctrlFamily.soul || f.soul) && c.ctrlFamily.any.some(x => cfam(CARDS[f.id], f).includes(x))) !== c.ctrlFamily.is) return false;   // v0.89 S1 "if you control any X/Y family Spirit"
  if (c.magicUsed != null && !(owner.magicTurn && owner.magicTurn.turn === G.turnNo && owner.magicTurn.cards.some(id => fxMatch(CARDS[id], c.magicUsed)))) return false;   // v0.116 "if you used a <family>/<colour> Magic card this turn"
  return true;
}
/* v0.56 "you control N or more <colour/cost/family> Spirits/Ultimates" (Ultimate summon conditions, {{Sumcon|...}}):
   q = { n, type: 'Spirit'|'Ultimate'|'Both', colors: [any of], costGe, family }; counts the owner's Spirit-form cards on the Field */
const fxNoText = k => { const t = String(k.desc || k.text || '').trim(); return !t || t === 'Vanilla card (no effect text).'; };      // v0.167 ctrl.noText: "a Spirit with no printed effects"
const ctrlCount = (owner, q, ctx) => owner.spirits.concat(q.nexus ? owner.nexus : []).filter(f => { const k = CARDS[f.id], u = k.type === 'Ultimate';
  if (q.other && ctx && ctx.selfUid === f.uid) return false;      // v0.150 "another / besides this Spirit"
  if (q.soul && !f.soul) return false;      // v552 "a Spirit with a Soul Core on it"
  if (q.keyword && !cardHasKeyword(k, q.keyword)) return false;      // v0.150 "a Spirit with Evolution"
  return (q.type === 'Both' || (q.type === 'Ultimate') === u) && (!q.colors || q.colors.some(x => (k.colors || [k.symbol]).includes(x)))
    && (q.costIn == null || q.costIn.includes(ccost(k, f))) && (q.costGe == null || ccost(k, f) >= q.costGe) && (q.costLe == null || ccost(k, f) <= q.costLe) && (q.bpGe == null || bpOf(f) >= q.bpGe) && (q.symbolsGe == null || (k.symbols || 0) >= q.symbolsGe) && (!q.noText || fxNoText(k)) && (!q.hasEx || k.exSymbols > 0) && (!q.braved || !!f.brave) && (!q.name || [].concat(q.name).some(n => k.name.includes(n))) && (!q.team || cardTeams(k).includes(q.team)) && (!q.family || [].concat(q.family).some(x => (k.families || []).includes(x))) && (!q.exhausted || f.exhausted) && (!q.refreshed || !f.exhausted); }).length;
const spiritCount = q => q.spirits.filter(f => CARDS[f.id].type !== 'Ultimate').length;      // v0.77 fewerSpirits
/* v0.72 "for each X you control": cards on the owner's Field matching per {type: 'Spirit'|'Nexus', colors, family, name (part of the name)}; the source itself counts */
const PER_TYPES = ['Spirit', 'Nexus', 'Hand', 'NexusBrave', 'Counter', 'NameAll', 'SpiritNexus', 'Milled'];      // v264 'Hand': cards in the Hand (side 'opp' = the opposing Hand), no other filter
const perOk = q => !!q && typeof q === 'object' && PER_TYPES.includes(q.type) && (q.colors == null || (Array.isArray(q.colors) && q.colors.length && q.colors.every(x => COLORS.includes(x))))
  && (q.family == null || typeof q.family === 'string' || (Array.isArray(q.family) && q.family.length > 0 && q.family.every(x => typeof x === 'string'))) && (q.name == null || typeof q.name === 'string') && (q.keyword == null || typeof q.keyword === 'string') && (q.team == null || typeof q.team === 'string') && (q.max == null || (Number.isInteger(q.max) && q.max >= 1 && q.max <= 10)) && (q.side == null || q.side === 'own' || q.side === 'opp') && (q.costLe == null || (Number.isInteger(q.costLe) && q.costLe >= 0 && q.costLe <= 30)) && (q.costGe == null || (Number.isInteger(q.costGe) && q.costGe >= 0 && q.costGe <= 30)) && (q.state == null || q.state === 'exhausted' || q.state === 'refreshed');      // v235 side/costLe/costGe; v254 state
const onlyCol = (k, col) => { const L = k.colors || [k.symbol]; return L.length === 1 && L[0] === col; };      // '<colour>-only' (Effects FAQ Q13): .symbol is the first colour of a multi-colour card
const perCount = (owner, q, opp, ctx) => { const o = q.side === 'opp' && opp ? opp : owner; if (q.type === 'Milled') return ((ctx && ctx.milled) || []).filter(x => !q.family || fxMatch(CARDS[x.id], { family: [].concat(q.family) })).length;      // v618 cards this effect discarded from the deck
  if (q.type === 'Hand') return Math.min(q.max != null ? q.max : Infinity, o.hand.length); if (q.type === 'Counter') return Math.min(q.max != null ? q.max : Infinity, (q.side === 'opp' && opp ? opp : owner).count); if (q.type === 'NameAll') { const F = fieldList(o); return F.concat(q.noSoul ? [] : o.soulState, ...F.map(f => f.under || [])).filter(f => CARDS[f.id].name.includes(q.name)).length; }      // v611 named cards incl. Soul State/pre-advent; v622 noSoul: pre-advent only
  if (q.type === 'NexusBrave') return Math.min(q.max != null ? q.max : Infinity, o.nexus.filter(f => f.brave).length); return Math.min(q.max != null ? q.max : Infinity, (q.type === 'Nexus' ? o.nexus : o.spirits.filter(f => CARDS[f.id].type !== 'Ultimate').concat(q.type === 'SpiritNexus' ? o.nexus : [])).filter(f => { const k = CARDS[f.id];
  return (!q.colors || q.colors.some(x => (k.colors || [k.color, k.symbol]).includes(x))) && (!q.mono || (k.colors || [k.symbol]).length === 1) && (!q.family || (Array.isArray(q.family) ? q.family : [q.family]).some(x => cfam(k, f).includes(x))) && (!q.name || k.name.includes(q.name)) && (!q.team || cardTeams(k).includes(q.team)) && (!q.keyword || cardHasKeyword(k, q.keyword)) && (q.costLe == null || (k.cost || 0) <= q.costLe) && (q.costGe == null || (k.cost || 0) >= q.costGe) && (!q.state || (q.state === 'exhausted') === !!f.exhausted); }).length); };      // v231 "(Max.N)"; v235 side:'opp' + cost bounds
function ownerOf(i) { if (!G) return null; for (const k of ['player', 'opponent']) if (fieldList(G.p[k]).includes(i)) return G.p[k]; return null; }
const STATIC_FLAGS = ['OPP_HEAVY_LOCK', 'SRC_DRAW_PLUS', 'CANT_BRAVE', 'REMAIN_MILL_OPP', 'REMAIN_COUNTER', 'NO_REFRESH', 'SIX_HEAVEN_COLOR', 'SET_UNAFFECTED', 'FREE_REDUCTION', 'OPP_HAND_FLASH_ONLY', 'BURST_ON_DISCARD', 'NO_DRAW_REMOVED', 'REMOVED_LOCK', 'BOUNCE_COST_PLUS', 'NO_OPP_HANDUP', 'EXHAUST_ON_CORE_PUT', 'NO_FREE_SUMMON', 'PURSUIT', 'REMAIN_LIFE', 'LEAVE_VOID_LIFE', 'OPP_LEAVE_DRAW', 'OPP_CAB_FX_LOCK', 'OPP_RETURN_FX_LOCK', 'OPP_TRASH_SUMMON_LOCK', 'SYM_FIXED_ON_SUMMON', 'REMAIN_RETURN', 'REMAIN_DESTROY', 'NEXUS_SWAP', 'SUMMON_EXHAUSTED', 'TRASH_SYMBOLS', 'LV_PLUS', 'MUST_BLOCK', 'LOW_ATK_ONCE', 'NO_RETURN', 'CORES_DRAW', 'UNAFFECTED_SOUL', 'COST_DESTROY_PLUS', 'EXTRA_REDUCTION', 'SUMMON_SYMBOL', 'SUMMON_DISCOUNT', 'MAGIC_WALL', 'NO_END_ATTACK', 'UNAFFECTED', 'HAND_UNAFFECTED', 'DRAW_ONE', 'BLOCK_EXHAUSTED', 'CANT_ATTACK', 'CANT_BLOCK', 'NO_DECK_DISCARD', 'NO_ATTACK_LIFE', 'HAND_COST', 'DRAW_PLUS', 'TREAT_LV3', 'TRIBUTE_SAFE', 'IMMORTALITY', 'NO_BLOCK_INFERIOR', 'NO_BP_COMPARE', 'CAMOU', 'SUMMON_TAX', 'CORE_SAFE', 'LIFE_CORE_TO_TRASH', 'EXTRA_SYMBOL', 'ALSO_TREATED', 'NO_BLOCK_SHAMAN', 'BP_VIA_SHAMAN', 'NO_ATTACK_ONE_CORE', 'RUMBLE_PLUS', 'UNBLOCKABLE_LOW', 'BLOCKS_AS_ATTACKS', 'BLOCK_TAX', 'ZERO_BP_DECKBOTTOM', 'LIFE_HIT_PLUS', 'ATK_TAX', 'COST_RELIEF', 'CHARGE', 'NO_DESTROY_OPP', 'MUST_ATTACK', 'TREAT_HIGHEST', 'NO_OPP_BURST', 'NO_DRAW_OUTSIDE', 'FX_SUMMON_EXHAUSTED', 'NO_DESTROY', 'SYM_ZERO_LOCKED', 'IGNORE_SUMMON_COND', 'ULT_SYMBOL_AS', 'OPP_DESTROY_NO_FX', 'LIFE_BED_SAVE', 'OPP_CORE_MOVE_LOCK', 'SYM_ALL_COLORS', 'SOUL_TREATED', 'DESTROY_UNPREVENTABLE', 'TRASH_LOCK', 'DISCARD_RELIEF'];
/* flag effects: MUST_BLOCK (opposing Spirits must block this attacker), NO_RETURN (cannot be returned by opposing effects), CORES_DRAW (draw once per turn when cores are sent by your effects),
   UNAFFECTED_SOUL (Ometeotl Contract Field: this card is unaffected by opposing effects while a Soul Core is on it),
   NO_END_ATTACK (v0.43: while the matching Spirit of the owner attacks, the opponent can't end the Attack Step via effects; Sunya Lv3, Crimson Crater Lv2) */
/* v0.58 STATIC UNAFFECTED {to:self|own, match, from:{colors,types}}: unaffected by OPPOSING effects of that source (no "from" = all); c = {p: owner of the effect, src}. Priority: "cannot be prevented" > "unaffected" > "cannot activate". */
const fxImmune = (owner, t, c) => fxImmuneWhy(!!t && (ultOutOfReach(owner, t, c || FX_CUR) || fxImmune0(owner, t, c)), t, c);
const fxImmune0 = (owner, t, c) => !!t && ((!!t.soul && flagActive(owner, 'UNAFFECTED_SOUL', t)) || (!!c && !!c.p && !!c.src && c.p !== owner && (unaffectedBy(owner, t, c.src) || (!!G && t.unaffTurn === G.turnNo) || (!!G && t.noMagicB != null && t.noMagicB === G.battleNo && CARDS[c.src.id].type === 'Magic') || (!!G && G.blocker === t && owner.blockUnaffTurn === G.turnNo)))) || (!!c && !!c.p && c.p !== owner && soulUnaff(owner, t));      // v310 BLOCKER_UNAFFECTED
function unaffectedBy(owner, t, src) {
  const k = CARDS[src.id]; if (!k) return false;
  const cols = k.colorlessIf && G && fxIf(G.p[other(owner.key)], owner, k.colorlessIf, {}) ? [] : (k.colors || [k.symbol]).concat(alsoTreated(src, 'color'));      // v384 ALSO_TREATED; v618 colorlessIf
  const lim = e => e.costLe == null ? Infinity : e.costLe === 'self' ? (CARDS[t.id] || {}).cost : e.costLe === 'counters' ? owner.count : e.costLe;     
  return flagActive(owner, 'UNAFFECTED', t, e => !e.from || (fromCols(e.from, cols, owner) && (!e.from.types || e.from.types.includes(k.type)) && (k.cost || 0) <= lim(e.from)));
}
/* v0.181 STATIC DRAW_PLUS {n} ("(Your Draw Step) You draw +N card(s)" / "increase the number of cards you draw by +N", optionally "If <cond>,"): extra cards in the owner's Draw Step */
function drawPlusOf(p) {
  if (!G) return 0;
  const opp = G.p[other(p.key)], seen = new Set(); let n = 0;
  for (const src of fieldList(p)) {
    const L = lvNo(src);
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'DRAW_PLUS' || (e.lv && !e.lv.includes(L)) || (e.oc && !ocActive(src)) || !fxIf(p, opp, e.if, { selfInst: src })) continue;
      if (e.noStack) { if (seen.has(CARDS[src.id].name)) continue; seen.add(CARDS[src.id].name); }      // v594 (Can't Stack)
      n += e.n;
    }
  }
  return n;
}
/* v0.186 STATIC NO_ATTACK_LIFE {costLe} ("Neither player's Life can be reduced by the attacks of Cost N or less Spirits."): while any Spirit/Nexus of either player carries it, an unblocked attack of a Spirit with cost <= N takes no Life */
const attackLifeLocked = att => !!G && ['player', 'opponent'].some(k => fieldList(G.p[k]).some(s => flagActive(G.p[k], 'NO_ATTACK_LIFE', s, e => e.costIn ? e.costIn.includes(ccost(CARDS[att.id], att)) && !(e.noTribute && cardHasKeyword(CARDS[att.id], 'Tribute')) : ccost(CARDS[att.id], att) <= e.costLe)));      // v308 costIn / noTribute
/* v0.180 STATIC NO_DECK_DISCARD ("Cards can't be discarded from either deck."): nothing goes from a Deck to a Trash  (v511 + G.deckLockTurn) */
const deckDiscardLocked = () => !!G && (G.deckLockTurn === G.turnNo || ['player', 'opponent'].some(k => fieldList(G.p[k]).some(s => flagActive(G.p[k], 'NO_DECK_DISCARD', s))));
/* v143 STATIC NO_BP_COMPARE (to:'all', usually if {selfAttacking:true}): "Neither player's Spirits would be destroyed by BP comparison" */
const bpCompareLocked = s => !!G && ['player', 'opponent'].some(k => flagActive(G.p[k], 'NO_BP_COMPARE', s));
function flagActiveField(owner, flag, subject, pred) {
  if (!STATIC_FLAGS.includes(flag)) return fxUnknown('flag', flag);                  // v0.59.4 strict effects
  if (!G || !owner || !subject) return false;
  if ((turnAllStamp(subject), subject.grantFlag) === flag && subject.grantFlagTurn === G.turnNo && !(pred && !pred({ flag, granted: true }))) return true;      // v209 GRANT_FLAG: "during this turn, give it: <keyword>"
  const opp = G.p[other(owner.key)];
  for (const side of [owner, opp]) for (const src of fieldList(side)) {      // v0.183 to:'all' reaches the Spirits of both players ("Cost 0/3 Spirits can't attack/block")
    const L = lvNo(src), sideOpp = side === owner ? opp : owner;
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== flag || e.zone === 'mirage' || (pred && !pred(e, src))) continue;      // zone mirage: only while set as Mirage (flagActive)
      if (side !== owner ? e.to !== 'all' && e.to !== 'opp' : e.to === 'opp') continue;     
      if (e.lv && !e.lv.includes(L)) continue;
      if (e.oc && !ocActive(src)) continue;
      if (e.to === 'own' || e.to === 'all' || e.to === 'opp' ? !fxMatch(CARDS[subject.id], e.match, subject) || notForUlt(src, subject, e.spiritOnly) : src !== subject) continue;
      if (!fxIf(side, sideOpp, e.if, { selfInst: src })) continue;
      return true;
    }
  }
  return false;
}
/* v190 CORE_SAFE (STATIC): core protection for the core-removal actions (02f/02n/02p/02t).
   mode 'move'  = "the cores can't be moved" (no core may leave the card)
   mode 'floor' = "the number of cores can't be brought to less than one" (all but one may leave)
   to 'self' / 'own' (+match) protects the owner's cards from OPPOSING effects only ("due to opposing effects");
   to 'oppBlockers' (+match on your attacker) protects the opposing Spirit that blocks your matching Spirit for this battle. */
function coreSafeMode(owner, target) {
  if (!G || !target || !owner) return null;
  if (mirageCoreSafe(owner, target) || coreSafeEvery(target)) return 'move';
  const opp = G.p[other(owner.key)];
  for (const side of [owner, opp]) for (const src of fieldList(side)) {
    const L = lvNo(src), sideOpp = side === owner ? opp : owner;
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'CORE_SAFE' || (e.lv && !e.lv.includes(L)) || (e.oc && !ocActive(src))) continue;
      if (!fxIf(side, sideOpp, e.if, { selfInst: src })) continue;
      if (side === owner) {
        if (!G.fxBy || G.fxBy === owner.key) continue;      // only opposing effects
        if (e.to === 'self' ? src === target : e.to === 'own' ? fxMatch(CARDS[target.id], e.match, target) : false) return e.mode;
      } else if (e.to === 'oppBlockers') {
        if (G.blocker !== target || !G.attacker || !fieldList(side).includes(G.attacker) || !fxMatch(CARDS[G.attacker.id], e.match, G.attacker)) continue;
        return e.mode;
      }
    }
  }
  return coreFloorMark(owner, target) ? 'floor3' : null;
}
const coreTakeCap = (owner, target, n) => { const mode = coreSafeMode(owner, target); return !mode ? n : mode === 'move' ? 0 : Math.max(0, Math.min(n, (target.cores || 0) - (+mode.slice(5) || 1))); };
/* v0.37 "Cost Destruction effects" (destroy a Spirit/Ultimate with cost N or less): the limit grows with STATIC COST_DESTROY_PLUS effects of the owner's Field cards and of a Brave combined with a Nexus
   (Bulwark Temple: +1 per Saga Brave for Celtica/Scalostle sources; Railgun on a Nexus: +1). src = the card whose effect destroys. */
function costDestroyBonus(p, src) {
  if (!G) return 0;
  const sagaBraves = () => fieldList(p).reduce((n, f) => n + (CARDS[f.id].type === 'Brave' && (CARDS[f.id].families || []).includes('Saga') ? 1 : 0) + (f.brave && (CARDS[f.brave.id].families || []).includes('Saga') ? 1 : 0), 0);
  let n = 0;
  const one = (e, f, L, braveSrc) => {
    if (e.trigger !== 'STATIC' || e.flag !== 'COST_DESTROY_PLUS') return;
    if (e.lv && !e.lv.includes(L)) return;
    if (e.srcFamily && !(src && (CARDS[src.id].families || []).some(x => e.srcFamily.includes(x)))) return;
    n += e.n * (e.perSagaBrave ? sagaBraves() : 1);
  };
  for (const f of fieldList(p)) {
    const card = CARDS[f.id], L = lvNo(f);
    for (const e of card.effects || []) if (!e.nexusBrave) one(e, f, L);
    if (f.brave && card.type === 'Nexus') for (const e of CARDS[f.brave.id].effects || []) if (e.nexusBrave) one(e, f, 0);
  }
  return n;
}
function coresSent(p, inst, n) {                      // call after your effect put n cores onto inst
  if (n > 0 && flagActive(p, 'CORES_DRAW', inst)) {
    const key = 'coresdraw:' + CARDS[inst.id].name; p.onceUsed = p.onceUsed || {};
    if (p.onceUsed[key] === G.turnNo) return; p.onceUsed[key] = G.turnNo;
    const k = draw(p, 1); log(`${CARDS[inst.id].name}: ${who(p)} ${p.cpu ? 'draws' : 'draw'} ${k} card (cores were sent to it).`); handUp(p, k);
  }
}
function rumblePlusOf(p) {      // v210 STATIC RUMBLE_PLUS {n}: "the number of cards specified by your Rumble gets +n"
  if (!G) return 0;
  const opp = G.p[other(p.key)]; let n = 0;
  for (const src of fieldList(p)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'RUMBLE_PLUS' && !(e.lv && !e.lv.includes(L)) && (!e.oc || ocActive(src)) && fxIf(p, opp, e.if, { selfInst: src })) n += e.n;
  }
  return n;
}
function staticBp(i) {
  if (!G || !(isSpiritForm(CARDS[i.id]) || i.gpBp)) return 0;      // v446 Grandphosis Nexus
  const o = ownerOf(i); if (!o) return 0;
  const opp = G.p[other(o.key)]; let sum = 0; const seenNS = new Set();
  for (const src of fieldList(o)) {
    const L = lvNo(src);
    for (const { e } of fxEntries(src)) {
      if (e.trigger === 'STATIC' && e.flag === 'BP_VIA_SHAMAN') { if ((!e.lv || e.lv.includes(L)) && i.viaShamanTurn === G.turnNo) sum += e.n; continue; }      // v201 +N BP to Spirits summoned via Shamanism this turn
      if (e.trigger !== 'STATIC' || !e.bp) continue;
      if (e.lv && !e.lv.includes(L)) continue;
      if (e.oc && !ocActive(src)) continue;
      if ((e.to || 'self') === 'self' ? src !== i : (e.match != null && !fxMatch(CARDS[i.id], e.match, i)) || notForUlt(src, i, e.spiritOnly)) continue;
      if (e.other && src === i) continue;      // 2026-11 sweep: "all your other Spirits gain +N BP" (P084): the source itself is left out
      if (e.targetRefreshed && i.exhausted) continue;      // v132 "Spirits in refreshed state gain +N BP"
      if (e.attackingOnly && G.attacker !== i) continue;
      if (e.blockingOnly && G.blocker !== i) continue;           // v0.159 (During Block)
      if (e.fightingOnly && G.attacker !== i && G.blocker !== i) continue;      // v0.168 "attacking/blocking Spirits"
      if (!fxIf(o, opp, e.if, { selfInst: i, srcInst: src, attacker: G.attacker, blocker: G.blocker })) continue;      // v229 ctx for "While ... on this Spirit" style conditions in static BP
      if (e.noStack) { const k = CARDS[src.id].name + ':' + e.bp + ':' + JSON.stringify(e.match || null); if (seenNS.has(k)) continue; seenNS.add(k); }      // v0.168 (Can't Stack): one copy counts
      sum += e.perCounter ? e.bp * (o.count || 0) : e.perHand ? e.bp * o.hand.length : e.perReserve ? e.bp * o.reserve.n : e.perCores ? e.bp * (i.cores || 0) : e.perSymbolColors ? e.bp * Object.values(symbolsOn(o)).filter(Boolean).length : e.per ? e.bp * (perCount(o, e.per, opp) - (e.besides && perCount({ spirits: [src], nexus: [src] }, e.per) ? 1 : 0)) : e.bp;      // v0.72 "For each X you control, this Spirit gains +N BP" (per)
    }
  }
  return sum;
}
/* official (Standard Comprehensive Rules 4-8-1/4-8-2, Eternal Rule Manual p.11/p.20): the Void is the supply of cores and has no limit;
   when it runs out, cores are added from outside the game. p.void is this player's Void; taking more than it holds adds new cores (made). */
/* v214 STATIC LOW_ATK_ONCE {costLe} ("Cost N or less Spirits can only attack once per turn in total"): while the flag is active on
   either side, only one such attack may be declared each turn. */
/* v218 "All the When Blocks effects of your X Spirits activate at When Attacks as well": a STATIC flag or a one-turn grant makes the
   Spirit's BLOCKS effects fire from its ATTACKS trigger too (collectFx appends them). */
function blocksAsAtkOn(owner, s) {
  if (!G || !owner || !s) return false;
  if (s.blocksAsAtkTurn === G.turnNo) return true;
  const opp = G.p[other(owner.key)];
  return fieldList(owner).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'BLOCKS_AS_ATTACKS'
    && (!e.lv || e.lv.includes(lvNo(f))) && (!e.to || e.to !== 'self' || f === s) && (!e.oc || ocActive(f)) && fxIf(owner, opp, e.if, { selfInst: f })
    && (!e.match || fxMatch(CARDS[s.id], e.match, s))));
}
/* v224 STATIC COST_RELIEF: exhaust one of your Nexuses ("when you would pay costs via your X effects") to treat one cost as paid.
   Can't Stack: one relief per turn per card. */
function exhaustCostRelief(p, exclude) {
  if (!G) return 0;
  const opp = G.p[other(p.key)];
  for (const f of p.nexus) {
    if (f === exclude || f.exhausted) continue;
    const L = lvNo(f);
    for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'COST_RELIEF' && (!e.lv || e.lv.includes(L)) && (!e.oc || ocActive(f))
      && f.coReliefTurn !== G.turnNo && (!e.match || fxMatch(CARDS[f.id], e.match, f)) && fxIf(p, opp, e.if || {}, { selfInst: f })) {
      f.exhausted = true; f.coReliefTurn = G.turnNo;
      log(`${CARDS[f.id].name} is exhausted: one cost is treated as paid.`);
      return e.n || 1;
    }
  }
  return 0;
}
function activeLowAtk() {
  if (!G) return 0;
  let lim = 0;
  for (const q of [G.p.player, G.p.opponent]) { const opp = G.p[other(q.key)];
    for (const f of fieldList(q)) { const L = lvNo(f);
      for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'LOW_ATK_ONCE' && !(e.lv && !e.lv.includes(L)) && (!e.to || e.to === 'self' || e.to === 'own') && (!e.oc || ocActive(f)) && fxIf(q, opp, e.if, { selfInst: f }) && Number.isInteger(e.costLe)) lim = Math.max(lim, e.costLe);
    } }
  return lim;
}
function lowAtkLocked(p, s) { const lim = activeLowAtk(); return !!lim && !!G && CARDS[s.id].cost <= lim && G.lowAtkTurn === G.turnNo; }
function takeFromVoid(p, n) { if (n <= 0) return 0; if (p.void < n) { p.made += n - p.void; p.void = n; } p.void -= n; return n; }
function releaseCores(p, i) {                          // official: a Grandwalker Nexus' cores go to the Void, other cards' cores to the Reserve
  if (isCountLv(CARDS[i.id])) { p.void += i.cores; if (i.cores) nexusVoided(p, i.uid); } else p.reserve.n += i.cores;
  if (i.soul) p.reserve.soul = true;
}
function removeNexus(p, n, why) {
  if (why === 'destroyed' && nexusShielded(p, n)) return;
  if (why === 'destroyed' && rebirthLeave(p, n)) return;
  if (!removeFrom(p.nexus, n)) return;
  if (why === 'destroyed') { n.lostLv = lvIndex(n); const o = !!G.fxBy && G.fxBy !== p.key; if (!n.noFx && G.evQ && (CARDS[n.id].effects || []).some(e => e.trigger === 'DESTROYED')) G.evQ.push({ type: 'DESTROYED', key: p.key, inst: n, byOpp: o, byOppFx: o }); }      // v608 a Nexus's own (When Destroyed)
  delete n.noFx;
  if (why === 'destroyed' && nexusDeathHears(p)) G.evQ.push({ type: 'NEXUS_DIED', key: p.key, inst: n, byOppFx: !!G.fxBy && G.fxBy !== p.key });
  releaseCores(p, n);
  n.cores = 0; n.soul = false; shedBrave(p, n, p.trash);
  if (n.token) tokenHome(p, n); else p.trash.push(n); log(`${poss(p)} ${CARDS[n.id].name} is ${why}.`);
}
async function fxPickTarget(c, cands, text) {      // v574: fxPickRaw (02w) is the plain pick; tenmaRedirect (02w) is SD57-X02
  const t = await fxPickRaw(c, cands, text);
  return t && c.src && c.ctx && !c.ctx.tenmaDone ? tenmaRedirect(c, t) : t;
}
const SOUL_SRC = ['self', 'hand', 'trash', 'handOrTrash', 'reveal', 'trashOrUnder'];
const hasMatch = m => !!m && (m.anyOf || m.name || m.underName || m.notName || m.bpBoosted || m.family || m.costGe != null || m.costLe != null || m.costIn || m.type || m.typeAny || m.color || m.notColor || m.familyAll || m.keyword || m.keywordAny || m.notKeyword || m.noText || m.hasTrigger || m.team || m.coresGe != null || m.coresLe != null || m.originalNexus || m.symbolsGe != null || m.symbolsLe != null || m.bpGe != null || m.hasBrave || m.noBrave || m.hasBurst || m.noBurst || m.cantAB || m.colors || m.grandwalker);      // v300 symbolsGe counts as a match key
