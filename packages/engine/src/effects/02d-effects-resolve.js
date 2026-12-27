/* an effect can resolve when at least one action that does not depend on a previous action ({"prev":true}) is possible */
function fxCan(c, e) { return e.actions.some(a => { const d = FX_ACTIONS[a.do]; if (!d) return fxUnknown('action', a.do); return !(a.if && a.if.prev === true) && actCan(c, a); }); }
/* run the actions of one effect. Each action sets ctx.did = false when it could not do anything; the next action can test {"prev":true/false} */
let FX_NOW = '';
/* Manual FAQ "About Burst" Q4 (p. 70): a Burst set by an effect cannot answer a condition that same effect meets; the set actions mark it
   burstHold (maybeBurst1 skips it) and the mark ends here when the outermost run of that effect has resolved. */
/** the Spirit-only flag of one action of a block: `spiritOnly` is true or the indices it covers */
const actionSpiritOnly = (e, a) => (Array.isArray(e.spiritOnly) ? e.spiritOnly.includes(e.actions.indexOf(a)) : e.spiritOnly);
/* v587 may: "Then, you can <action>"; nothing to do = nothing to ask. True = skipped. Also for the inner actions of ONCE, BY, CHOOSE_ONE and Show Up. */
const maySkip = async (c, a) => !!a.may && !c.p.cpu && (!actCan(c, a) || !(await ask({ title: `✨ ${c.src && CARDS[c.src.id] ? CARDS[c.src.id].name : 'Effect'}`, html: `<span class="fx-tag fxt-opt">Optional</span> You can ${esc(FX_ACTIONS[a.do].txt(a))}.`, buttons: [{ label: 'Yes · Use', cls: 'primary', value: true }, { label: 'No · Skip', cls: 'cancel', value: false }] }, c.p.key)));
async function runActions(c, e, trg) { c.raDepth = (c.raDepth || 0) + 1; const outer = FX_CUR, wave = G.wave; FX_CUR = c; try { return await runActions0(c, e, trg); } finally { FX_CUR = outer; G.wave = wave; if (!--c.raDepth && c.heldBurst) { c.heldBurst.burstHold = null; c.heldBurst = null; } } }
/** one action of an effect or a Burst: the count of a timesPer, the "you can" question, whose effect it is, the core and discard watchers; true = it was done */
async function runAct(c, a) {
  const tp = a.timesPer ? Math.min(10, Math.floor(perCount(c.p, a.timesPer.per, c.opp, c.ctx) / a.timesPer.n)) : 1;      // v592 timesPer: "for every N <per>, <action>" (count read before the first activation)
  if (!tp) return false;
  if (a.may && (await maySkip(c, a))) return false;
  c.ctx.did = true; newWave();
  const by = G.fxBy, bySrc = G.fxSrc, un = G.fxUnprev; if (!by) G.rbFx = null; G.fxBy = c.p.key; G.fxSrc = c.src; G.fxUnprev = a.ignoreImmune === true || c.ctx.noPrevent === true;      // v0.73: whose effect is resolving (LEAVES / byOppFx: "due to opposing effects", depletion and returns included); v640 fxUnprev: can't be prevented
  for (const s of G.p[other(c.p.key)].spirits) s.lvWas = lvIndex(s);      // the level before this effect: a card depleted by it leaves from that level (official Q&A of BS57-048)
  const cw = coreWatchBegin(), hs = c.p.hand.slice();
  a = disperse(c, a); const kg = await kageAll(c, a); if (kg) G.kageOnly = kg;
  try { await actRun(c, a);
    for (let k = 1; k < tp && !G.over; k++) { newWave(); if (!actCan(c, a)) break; await actRun(c, a); }
    if (a.againPer) for (let k = Math.floor(perCount(c.p, a.againPer.per, c.opp) / a.againPer.n); k > 0 && !G.over; k--) { newWave(); if (!actCan(c, a)) break; await actRun(c, a); }      // v586 againPer: "for every N <per>, this effect activates once more" (the count is read once, after the first activation)
  } finally { if (kg) G.kageOnly = null; G.fxBy = by; G.fxSrc = bySrc; G.fxUnprev = un; }
  await coreWatchEnd(cw); await ownDiscardCheck(c, hs);
  return c.ctx.did !== false;
}
/** one action inside a BY / ONCE / CHOOSE_ONE: the "you can" question and timesPer, without the watchers of runAct (the outer action has them) */
async function subAct(c, x) {
  const n = x.timesPer ? Math.min(10, Math.floor(perCount(c.p, x.timesPer.per, c.opp, c.ctx) / x.timesPer.n)) : 1; if (!n || await maySkip(c, x)) return false;
  c.ctx.did = true; await actRun(c, x); for (let k = 1; k < n && !G.over && actCan(c, x); k++) await actRun(c, x);
  return c.ctx.did !== false;
}
async function runActions0(c, e, trg) {
  let last = false;
  if (c.src && CARDS[c.src.id]) FX_NOW = CARDS[c.src.id].name;      // the effect source named by reveal views (not game state)
  if (c.src && c.src.id) { let text = ''; try { text = fxDescribe(e); } catch (x) { /* an unknown action name: the strict / release handling below reports it */ } io.view({ type: 'effect', side: c.p.key, id: c.src.id, uid: c.src.uid, text, trg: trg || '' }); if (text && CARDS[c.src.id]) log(`Effect · ${who(c.p)}: ${CARDS[c.src.id].name}${trg ? ' (' + String(trg).toLowerCase().replace(/_/g, ' ') + ')' : ''} — ${text}`); }   // v0.125.0 U14d2: the Effect Active panel (display only, never changes the match)
  for (const a of e.actions) {
    if (G.over) return;
    c.spiritOnly = actionSpiritOnly(e, a); c.trg = trg; c.act = a.do;      // v578 which trigger this effect answers (VOID_TO_LIFE marks Holy Life)
    c.ctx.prev = last; last = false; if (c.ctx.viaFC == null && c.src) c.ctx.viaFC = !!c.src.viaFC; if (c.ctx.viaHS == null && c.src) c.ctx.viaHS = !!c.src.viaHS; if (c.ctx.viaLegacy == null && c.src) c.ctx.viaLegacy = (c.src.legacyN || 0) > 0; if (c.ctx.viaMagirrate == null && c.src) c.ctx.viaMagirrate = !!c.src.viaMagirrate;
    if (!fieldList(c.p).includes(c.src) && trg !== 'SUMMONED' && a.do === 'REFRESH') continue;
    if (a.if && !fxIf(c.p, c.opp, a.if, c.src ? Object.assign({}, c.ctx, { selfUid: c.src.uid, selfInst: c.src }) : c.ctx)) { if (c.src && CARDS[c.src.id]) log(`Effect · ${CARDS[c.src.id].name} effect skipped: ${ifWhy(c.p, c.opp, a.if)}`); continue; }      // task B: the skipped effect says why (display only)
    if (!FX_ACTIONS[a.do]) { fxUnknown('action', a.do); continue; }             // v0.59.4 strict effects (release: skip it)
    last = await runAct(c, a);
    if (a.cost === true && !last) return;      // v0.43 cost: true: not paid = the rest stops; after a BY the next sentence still runs
  }
}
/* fire a trigger. src = the card the trigger belongs to (SUMMONED/ATTACKS/MANIFEST); ctx.attacker for the ALLY_* triggers.
   Official rules (Eternal Rule Manual, Other Rules "About Activating Effects"):
   - effects that activate at the same time form one pool; the TURN PLAYER decides the order (also for the opponent's effects);
   - an effect activated as a result of a resolving effect is resolved first, right after that effect has finished (derived queue).
   fireFxMulti takes several events that happen at the same time (e.g. Life reduced: attacker and defender effects). */
async function fireFx(owner, trigger, src, ctx) { const r = await fireFxMulti([{ owner, trigger, src, ctx }]); if (typeof rebirthSweep === 'function') rebirthSweep(); return r; }
/* both players' triggers of one moment (Start/End Step, Start of the Attack Step, a Burst set, any Spirit destroyed): one pool the turn player
   orders (rules revision G.cpuRev 6); an older record keeps its old two-step order, flush = the Burst flush that ran between the halves */
async function fireFxBoth(evs, flush) {
  if (G.cpuRev >= 6) { await fireFxMulti(evs); if (typeof rebirthSweep === 'function') rebirthSweep(); return; }
  for (let i = 0; i < evs.length; i++) { if (G.over) return; await fireFx(evs[i].owner, evs[i].trigger, evs[i].src, evs[i].ctx); if (flush && i < evs.length - 1) await flushBursts(); }
}
function collectFx(ev) {
  const owner = ev.owner, trigger = ev.trigger, src = ev.src, ctx = ev.ctx || {};
  if (trigger === 'SUMMONED') ctx.subject = src;
  if (!FX_TRIGGERS.includes(trigger)) { fxUnknown('trigger', trigger); return []; }   // v0.59.4 strict effects
  const opp = G.p[other(owner.key)], out = [];
  const add = (trg, f, e, idx) => { if (trigger === 'ADVENT' && trg === 'ALLY_SUMMONED' && !e.alsoAdvent) return;      // v671 an Advent is not a summon: only "summoned/advents" texts hear it
    if (ctx.noColor && CARDS[f.id].color === ctx.noColor) return; out.push({ owner, opp, f, idx, e, trg, trigger, ctx }); };      // v464 ctx.noColor: the opponent can't activate that colour's effects of this event
  const collect = (trg, f, zoned) => { for (const { e, idx } of fxEntries(f)) if (e.trigger === trg && (!zoned || (owner.hand.includes(f) ? e.zone === 'hand' : owner.trash.includes(f) ? e.zone === 'trash' : owner.soulState.includes(f) ? e.zone === 'soul' : owner.mirage === f && f.mirage ? e.zone === 'mirage' : !e.zone)) && (e.zone !== 'mirage' || (owner.mirage === f && f.mirage))) add(trg, f, e, idx); };      // v468 zone:'mirage' triggered effects ("During Set") count only while the card is the set Mirage
  if (trigger === 'ADVENT') { const card = CARDS[src.id]; if (card.effects) card.effects.forEach((e, idx) => { if ((e.trigger === 'ADVENT' && e.zone !== 'trash') || (e.trigger === 'SUMMONED' && e.alsoAdvent)) add(e.trigger, src, e, idx); }); ctx.subject = src; }
  else if (trigger === 'SUMMONED' && ctx.noSelfFx) { /* v0.180: the summoned card's own (When Summoned) effects do not activate */ }
  else if (trigger === 'ATTACKS' && src && blocksAsAtkOn(owner, src)) { collect('ATTACKS', src); for (let k = blocksAsAtkOn(owner, src); k > 0; k--) collect('BLOCKS', src); }      // v218
  else if (trigger === 'SUMMONED' || trigger === 'REBORN' || trigger === 'REFRESHED' || trigger === 'ATTACKS' || trigger === 'MANIFEST' || trigger === 'DESTROYED' || trigger === 'LEAVES' || trigger === 'BATTLE_WIN' || trigger === 'TRIBUTED' || trigger === 'NEXUS_EXHAUST' || trigger === 'ADVENT_SOURCE') { collect(trigger, src); if (src.deadBrave && (trigger === 'DESTROYED' || trigger === 'LEAVES')) src.deadBrave.forEach((e, j) => { if (e.trigger === trigger) add(trigger, src, e, BR_IDX + j); }); }
  else if (trigger === 'BLOCKS') { for (const { e, idx } of fxEntries(src)) { if (e.trigger === 'BLOCKS' || (e.trigger === 'ATTACKS' && e.alsoBlocks)) add('BLOCKS', src, e, idx); } }
  else if (trigger === 'MIRAGE_OWN_LIFE' || trigger === 'MIRAGE_OPP_LIFE' || trigger === 'MIRAGE_SET') { if (owner.mirage) collect(trigger, owner.mirage); }
  else for (const f of fieldList(owner).concat(justLeft(owner, opp, trigger, ctx))) collect(trigger, f);
  if (!/^MIRAGE_|^SUMMONED$|^ADVENT$/.test(trigger) && owner.mirage && owner.mirage.mirage) for (const { e, idx } of fxEntries(owner.mirage)) if (e.trigger === trigger && e.zone === 'mirage') add(trigger, owner.mirage, e, idx);      // v680 every event, not a fixed list
  if (zoneHas('trash', trigger)) for (const t of owner.trash) collect(trigger, t, true);      // v155 zone:'trash'
  for (const m of owner.fieldMag || []) for (const { e, idx } of fxEntries(m)) if (e.trigger === trigger && e.zone === 'field') add(trigger, m, e, idx);
  if (zoneHas('soul', trigger)) for (const s of owner.soulState) collect(trigger, s, true);
  if (zoneHas('hand', trigger)) for (const h of owner.hand) collect(trigger, h, true);      // zone:'hand' effects (e.g. deploy this from the Hand)
  if (trigger === 'SUMMONED' || trigger === 'ADVENT') for (const f of [...fieldList(owner), ...owner.hand, ...owner.trash, ...(owner.mirage && owner.mirage.mirage ? [owner.mirage] : [])]) collect('ALLY_SUMMONED', f, true);      // v671 the Hand, the Trash and the set Mirage hear a real summon too
  if (trigger === 'SUMMONED' || trigger === 'ADVENT') for (const f of fieldList(opp)) for (const { e, idx } of fxEntries(f)) if (e.trigger === 'OPP_SUMMONED' && (trigger !== 'ADVENT' || e.alsoAdvent)) out.push({ owner: opp, opp: owner, f, idx, e, trg: 'OPP_SUMMONED', trigger, ctx });      // v515 Contract Field: the opponent's summon/deploy
  if (out.some(i => i.e.noStack)) {      // v0.40 (Can't Stack): the same-name effect works once; v661 a copy that can work now goes before one that cannot (its level, its condition)
    const key = i => (i.e.caInst ? CARDS[i.e.caInst.id].name + ':' + i.e.caJ : CARDS[i.f.id].name + ':' + i.idx), pick = {};
    for (const i of out) if (i.e.noStack) { const k = key(i); if (!pick[k] || (!fxValid(pick[k]) && fxValid(i))) pick[k] = i; }
    return out.filter(i => !i.e.noStack || pick[key(i)] === i);
  }
  return out;
}
/* v633 OPP_HAND_FLASH_ONLY (BS67-XV05 "(Your Turn) The opponent can't use cards from Hand outside Flash Timing"): true while p is not the
   turn player and the turn player controls that effect at its LV. Read by Hand-zone triggers (fxValid), LIFE_GUARD from the Hand and an effect's Contract Advent from the Hand. */
function handFlashLocked(p, card) { const a = G && p && G.p[other(p.key)]; return !!a && G.active === a.key && fieldList(a).some(s => fxEntries(s).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'OPP_HAND_FLASH_ONLY' && (!e.lv || e.lv.includes(lvNo(s)))
  && (!e.match || (!!card && card.type === 'Magic' && !!G.attacker && fieldList(a).includes(G.attacker) && fxMatch(CARDS[G.attacker.id], e.match, G.attacker))))); }      // v671 match (BS60-CX03): only Magic cards, only while a matching Spirit attacks
/* v661 exSide: whose Spirits ('any' = "your or the opposing Spirits", one event per effect); cause: whose effect ('own' unless exSide is 'own'; 'any' = also an attack or block) */
function exhaustHeard(owner, e, ctx) {
  const side = e.exSide || 'opp', cause = e.cause || (side === 'own' ? 'any' : 'own');
  if (side === 'any' ? ctx.again : side !== ctx.side) return false;
  return cause === 'any' || ctx.by === undefined || (cause === 'own' ? ctx.by === owner.key : !!ctx.by && ctx.by !== owner.key);
}
function fxValid(it) {
  const { owner, opp, f, idx, e, trg, ctx } = it, subj = ctx.subject || ctx.attacker;
  if (ctx.wv && f.wvUsed && f.wvUsed[idx] === ctx.wv && !e.each && WAVE_TRG.has(trg)) return false;
  const isMir = trg === 'MIRAGE_OWN_LIFE' || trg === 'MIRAGE_OPP_LIFE' || trg === 'MIRAGE_SET' || e.zone === 'mirage';
  const fromHand = e.zone === 'hand', fromTrash = e.zone === 'trash', fromSoul = e.zone === 'soul', dead = trg === 'DESTROYED' || trg === 'LEAVES'; let gone = false;
  if (isMir ? !(owner.mirage === f && f.mirage) : fromSoul ? !owner.soulState.includes(f) : fromTrash ? !owner.trash.includes(f) : fromHand ? !owner.hand.includes(f) : trg === 'LEAVES' ? fieldList(owner).includes(f) : dead ? !(owner.trash.includes(f) || owner.standby.includes(f) || owner.soulState.includes(f)) : !fieldList(owner).includes(f) && !(gone = !e.zone && justLeft(owner, opp, trg, ctx).includes(f))) return false;
  if (fromHand && handFlashLocked(owner, CARDS[f.id])) return false;
  if (!isMir && !fromHand && !fromTrash && !fromSoul && e.lv && !e.lv.includes(dead || gone ? f.lostLv + lvBase(CARDS[f.id]) : lvNo(f))) return false;
  if (e.oc && (dead || gone || !ocActive(f))) return false;
  if (ctx.noNexus && CARDS[f.id].type === 'Nexus' && !fromHand && !fromTrash) return false;      // v613 DRAW oppNoNexus
  if (e.braved && !f.brave && !(dead && f.deadBrave)) return false;
  if ((trg === 'ALLY_ATTACKS' || trg === 'OPP_ATTACKS' || trg === 'ALLY_DESTROYS' || trg === 'ALLY_BLOCKED' || trg === 'ALLY_UNBLOCKED' || trg === 'ALLY_BLOCKS' || trg === 'ALLY_SUMMONED' || trg === 'ALLY_SUMMON_FX' || trg === 'OPP_REFRESHED' || trg === 'OPP_BP0' || trg === 'SPIRIT_DIED' || (trg === 'ALLY_LIFE_HIT' && (ctx.lifeFx !== 'any' || e.match)) || trg === 'ALLY_LOST' || trg === 'ALLY_DIED' || trg === 'SOUL_PLACED' || trg === 'ALLY_BATTLE_WIN' || trg === 'ALLY_BATTLE_END' || trg === 'BP_REACHED' || trg === 'MAGIC_USED' || trg === 'FLASH_RESOLVED' || trg === 'OPP_MAGIC_USED' || trg === 'AMPLIFY' || trg === 'ALLY_LEAVES' || (trg === 'ADVENT' && fromTrash)) && !(subj && fxMatch(CARDS[subj.id], e.match, subj))) return false;
  if ((trg === 'BATTLE_WIN' || trg === 'ALLY_BATTLE_WIN') && isUlt(ctx.victimId && { id: ctx.victimId }) && !/Ultimate[^.\n]*destroyed/i.test(CARDS[f.id].desc || '')) return false;      // "only the opposing Spirit is destroyed"
  if (trg === 'OPP_DESTROYED_FX' && isUlt(ctx.victim) && !/destroy[^.\n]*Ultimate|Ultimate[^.\n]*destroy/i.test(CARDS[f.id].desc || '')) return false;
  if (/^ALLY_/.test(trg) && subj && notForUlt(f, subj, e.spiritOnly)) return false;      // v0.264.2 "when your ... Spirit attacks" is not set off by your Ultimate
  if (trg === 'OWN_DISCARD' && ctx.oppFx && !e.anyCause) return false;
  if ((trg === 'COUNTER_UP' || trg === 'OWN_DISCARD' || trg === 'OPP_MILLED') && e.match && !(ctx.by && fxMatch(CARDS[ctx.by.id], e.match))) return false;      // v485 "via your <X>'s effect"
  if (trg === 'BP_REACHED' && e.match && !(subj && fxMatch(CARDS[subj.id], e.match, subj))) return false;      // v217
  if (trg === 'OPP_DIED' && e.match) {      // v192 the destroyed Spirit's BP when it was destroyed (ctx.bp), not its coreless instance
    const mm = Object.assign({}, e.match); delete mm.bpLe;
    if (!(subj && fxMatch(CARDS[subj.id], mm, subj))) return false;
    if (e.match.bpLe != null && !(ctx.bp != null ? ctx.bp <= e.match.bpLe : (subj && bpOf(subj) <= e.match.bpLe))) return false;
  }
  if (e.subjBraved && !(subj && subj.brave && [subj, ...bravesOf(subj)].some(x => (CARDS[x.id].families || []).includes(e.subjBraved)))) return false;
  if (e.self && subj !== f && (trg === 'BP_REACHED' || trg === 'EXHAUSTED_FX' || trg === 'SOUL_PLACED' || trg === 'ALLY_LIFE_HIT' || trg === 'ALLY_BLOCKED' || trg === 'ALLY_UNBLOCKED' || trg === 'ALLY_BATTLE_END' || trg === 'ALLY_DESTROYS')) return false;
  if (e.other && subj === f) return false;
  if (e.diffName && subj && nameOf(subj) === nameOf(f)) return false;      // v0.197
  if (e.exOnly && !(ctx.exCount > 0)) return false;      // v0.185 RUMBLE_DISCARD "cards with EX Symbols"
  if (e.attackingOnly && (trg === 'BATTLE_WIN' || trg === 'ALLY_BATTLE_WIN') && !ctx.attacking) return false;     // v0.72 (During Attack) battle result: only as the attacker
  if (e.blockingOnly && (trg === 'BATTLE_WIN' || trg === 'ALLY_BATTLE_WIN') && ctx.attacking) return false;     // v0.74 (When Blocks) battle result: only as the blocker
  if (e.viaHoly && !ctx.holyLife) return false;      // v578 "Holy Life"-named effects only
  if (trg === 'OPP_SUMMONED' && !(subj && fxMatch(CARDS[subj.id], e.match, subj) && (!e.costLeCounters || ccost(CARDS[subj.id], subj) <= owner.count) && !(e.notBurstMani && subj.viaKind))) return false;      // v515 costLeCounters: cost <= your counters
  if (trg === 'ALLY_SUMMONED' && subj === f && CARDS[f.id].type === 'Nexus' && (e.actions || []).some(x => x.do === 'CORE_TO_SELF')) return false;      // PF1: a Nexus' Core Charge does not answer its own deploy (the deploy charge is its own effect)
  if (trg === 'ALLY_SUMMONED' && subj && CARDS[subj.id].type === 'Brave' && !(e.match && [e.match, ...(e.match.anyOf || [])].some(x => x.type === 'Brave' || (x.typeAny || []).includes('Brave')))) return false;     // a Brave summon is not a Spirit summon (manual p. 35)
  if (ctx.lifeFx && (trg === 'ALLY_LIFE_HIT' ? e.lifeFx !== ctx.lifeFx : trg === 'OWN_LIFE_HIT' && e.byAttack)) return false;      // v670
  if (trg === 'OWN_LIFE_HIT' && e.match && !(ctx.attacker && fxMatch(CARDS[ctx.attacker.id], e.match))) return false;      // v0.177 "by opposing Spirits / Ultimates"
  if (trg === 'EXHAUSTED_FX' && e.match && !(e.exSide === 'any' ? ctx.all || [] : ctx.subjects || [subj]).some(s => s && fxMatch(CARDS[s.id], e.match, s))) return false;      // v220
  if (trg === 'EXHAUSTED_FX' && !exhaustHeard(owner, e, ctx)) return false;      // v155: side 'own' = the victim's side (ctx.subject = the exhausted Spirit)
  if (trg === 'EXHAUSTED_FX' && e.heavyOnly && !ctx.heavy) return false;
  if (trg === 'ALLY_LEAVES' && !ctx.byOppFx && !(e.if && e.if.byOpp)) return false;      // 'due to an opposing effect' does not hear a battle loss
  if (trg === 'OPP_DESTROYED_FX' || trg === 'EXHAUSTED_FX') {      // v0.196 zeroBp: the destroyed Spirit had 0 BP; bySrc {type, family}: the destroying effect's own card
    if ((e.zeroBp && ctx.bp !== 0) || (ctx.depl && !e.alsoDepleted)) return false;
    const sc = ctx.fxSrc && CARDS[ctx.fxSrc.id];
    if (e.bySrc && e.bySrc.self && ctx.fxSrc !== f) return false;      // v559 bySrc.self: destroyed by this very card's effect
    if (e.bySrc && !e.bySrc.self && !(sc && (!e.bySrc.type || sc.type === e.bySrc.type) && (!e.bySrc.family || (sc.families || []).some(x => e.bySrc.family.includes(x))))) return false;
  }
  if (trg === 'BP_REACHED' && !(e.rise ? ctx.plus : subj && bpOf(subj) >= e.bpGe && !(ctx.bpFrom >= e.bpGe))) return false;
  if (e.once && usedThisTurn(owner, f, idx, e)) return false;
  if (trg === 'DESTROYED' && ctx.byOppFx && destroyedSilent(owner, opp, f)) return false;      // v471 "effects of opposing Spirits destroyed by your effects can't activate"
  if (trg === 'ALLY_NEXUS_DESTROYED' && ctx.left && !e.anyLeave) return false;      // v671 anyLeave: "leaves the Field", not only destroyed
  if (trg === 'DESTROYED' && ctx.depl && !e.alsoDepleted) return false;      // v0.177 a depletion is not a plain (When Destroyed)
  if (!fxIf(owner, opp, e.if, Object.assign({}, ctx, { viaFC: ctx.viaFC == null ? !!f.viaFC : ctx.viaFC, viaHS: !!f.viaHS, subjViaFx: (trg === 'ALLY_SUMMONED' || trg === 'OPP_SUMMONED') && subj ? !!subj.viaFx : false, viaLegacy: (f.legacyN || 0) > 0 || (trg === 'ALLY_SUMMONED' && subj ? (subj.legacyN || 0) > 0 : false), selfUid: f.uid, selfInst: f }))) return false;      // v212 ALLY_SUMMONED reads the summoned card's Legacy
  return fxCan({ p: owner, opp, src: f, ctx }, e);
}
async function fireFxMulti(events) {
  if (!G || G.over) return;
  for (const ev of events) if (G.wave && (ev.trigger === 'SUMMONED' || ev.trigger === 'ADVENT')) { ev.ctx = ev.ctx || {}; if (ev.ctx.wv == null) ev.ctx.wv = G.wave; }
  if (G.resolving > 0) { G.derivedQ = (G.derivedQ || []).concat(events); return; }     // derived: waits until the resolving effect has finished
  await resolvePool([].concat(...events.map(collectFx)));
  await braveSummonedEvs(events);                       // v0.47 Dana Draw: a set Burst that activates when a Brave is summoned
}
/* run fn as "an effect is resolving": triggers caused inside it are queued and resolved right after it */
async function asResolving(fn) {
  G.resolving = (G.resolving || 0) + 1;
  try { await fn(); } finally { G.resolving--; }
  await flushDerived();
}
async function flushDerived() {
  while (G && !G.over && !(G.resolving > 0) && G.derivedQ && G.derivedQ.length) {
    const evs = G.derivedQ.splice(0);
    await resolvePool([].concat(...evs.map(collectFx)));
    await braveSummonedEvs(evs);
  }
}
/* 2026-11-08 owner review (Aegis-style): the human turn player orders the whole pool of simultaneous effects in one sheet (numbered,
   optional ones with Yes / No, mandatory ones marked), and every own effect asks before it resolves: optional = Yes / No, mandatory =
   Resolve (setting confirmEffects; off for automation, so sims, the CPU and replays are unchanged). */
const confirmEffects = () => (SETTINGS.confirmEffects != null ? !!SETTINGS.confirmEffects : !SIM && !(typeof navigator !== 'undefined' && navigator.webdriver));
const fxItem = (x, turnP) => ({ id: x.f.id, uid: x.f.uid, owner: x.owner === turnP ? 'you' : 'cpu', trg: FX_TRIGGER_TEXT[x.trg] || x.trg, desc: fxDescribe(x.e), optional: !!x.e.optional, zone: zoneOfInst(x.owner, x.f) });
function zoneOfInst(p, f) {
  if (!p || !f) return '';
  return p.spirits.includes(f) || (p.nexus || []).includes(f) ? 'Field' : (p.soulState || []).includes(f) ? 'Soul State' : p.trash.includes(f) ? 'Trash' : p.hand.includes(f) ? 'Hand'
    : p.mirage === f ? 'Burst/Mirage' : p.burst === f ? 'Burst' : (p.removed || []).includes(f) ? 'Removed' : '';
}
async function resolvePool(pending) {
  let planned = null, answered = new Map();             // planned: the order the human chose (pool items); answered: Yes/No already given in the sheet
  while (pending.length) {
    if (G.over) return;
    const cands = pending.filter(fxValid);
    if (!cands.length) return;
    const turnP = G.p[G.active];
    let chosen = cands.find(x => x.owner === turnP) || cands[0];                  // CPU turn player: its own effects first, in card order
    if (planned) chosen = planned.find(x => cands.includes(x)) || chosen;
    else if (cands.length > 1 && !turnP.cpu) {
      const items = cands.map(x => fxItem(x, turnP));
      const v = await ask({ title: '⚡ Order Pending Effects', peek: true, order: items, wide: true,
        html: 'Several effects trigger at the same time. As the turn player you choose the order: tap the effects in the order they resolve.',
        buttons: [{ label: 'Resolve In Shown Order', cls: 'primary', value: 'default' }].concat(cands.map((x, i) => ({ label: `${x.owner === turnP ? '' : 'CPU · '}${CARDS[x.f.id].name}: [${FX_TRIGGER_TEXT[x.trg]}] ${fxDescribe(x.e)}`.slice(0, 120), value: i, hidden: true }))) }, turnP.key);
      let ord = cands.slice();
      if (v && typeof v === 'object' && Array.isArray(v.order)) {
        ord = v.order.map(i => cands[i]).filter(Boolean); cands.forEach(x => { if (!ord.includes(x)) ord.push(x); });
        (v.skip || []).forEach(i => { if (cands[i]) answered.set(cands[i], false); });
        (v.yes || []).forEach(i => { if (cands[i]) answered.set(cands[i], true); });
      } else if (Number.isInteger(v) && cands[v]) ord = [cands[v]].concat(cands.filter(x => x !== cands[v]));      // the one-at-a-time answer of the old prompt
      planned = ord; chosen = ord[0];
    }
    pending = pending.filter(x => x !== chosen && (x.e.oc || cands.includes(x)));      // an OC effect whose Count is reached by an effect resolved before it still activates (official Q&A BS60-054, CB34-037)
    const { owner, opp, f, idx, e, trg, trigger, ctx } = chosen, card = CARDS[f.id], c = { p: owner, opp, src: f, ctx };
    if (!owner.cpu && answered.has(chosen)) { if (!answered.get(chosen)) continue; }
    else if (e.optional && !owner.cpu) {
      const yes = await ask({ title: `✨ ${card.name}`, peek: true, cards: [f.id], confirmFx: { optional: true, trg: FX_TRIGGER_TEXT[trg], zone: zoneOfInst(owner, f) },
        html: `<span class="fx-tag fxt-opt">Optional</span> [${FX_TRIGGER_TEXT[trg]}] You can ${esc(fxDescribe(e))}.`,
        buttons: [{ label: 'Yes · Use Effect', cls: 'primary', value: true }, { label: 'No · Skip', cls: 'cancel', value: false }] }, owner.key);
      if (!yes) continue;
    } else if (!owner.cpu && confirmEffects()) {
      await ask({ title: `✨ ${card.name}`, peek: true, cards: [f.id], confirmFx: { optional: false, trg: FX_TRIGGER_TEXT[trg], zone: zoneOfInst(owner, f) },
        html: `<span class="fx-tag fxt-mand">Mandatory</span> [${FX_TRIGGER_TEXT[trg]}] ${esc(fxDescribe(e))}.`,
        buttons: [{ label: 'Resolve', cls: 'primary', value: true }] }, owner.key);
    }
    if (e.once) markUsed(owner, f, idx, e);
    if (ctx.wv && WAVE_TRG.has(trg)) f.wvUsed = Object.assign(f.wvUsed || {}, { [idx]: ctx.wv });
    log(`${card.name}: [${trigger === 'ADVENT' && trg === 'SUMMONED' ? 'When Advents' : FX_TRIGGER_TEXT[trg]}] ${fxDescribe(e)}.`);
    const nb0 = G.noBurst; if (e.noBurst === true) G.noBurst = 'both'; else if (e.noBurst && fxIf(owner, opp, e.noBurst, c.ctx)) G.noBurst = opp.key;
    G.resolving = (G.resolving || 0) + 1;
    try { await runActions(c, e, trigger === 'ADVENT' ? 'SUMMONED' : trg); } finally { G.resolving--; }
    if (trg === 'SUMMONED') summonFxDone(owner, f);
    io.view({ type: 'board' }); await wait(350);
    if (trg === 'SUMMONED' && (trigger === 'SUMMONED' || trigger === 'ADVENT') && !G.over) await maybeBurst(opp, trigger === 'ADVENT' ? 'OPP_ADVENT_FX' : 'OPP_SUMMON_FX', { summoned: f });   // v0.71: an Advent's (When Summoned) effect only answers the "/Advents" condition
    await flushBursts(); if (e.noBurst) G.noBurst = nb0;
    await flushDerived();                                   // effects caused by this one resolve before the ones still pending
  }
}
/* ---- Contract Advent / Manifest (v0.14): Flash from the Hand, the Soul Core goes to the Trash ---- */
function soulCoreHolder(p, exceptUid) {                 // where the Soul Core can be taken from without depleting a Spirit
  if (p.reserve.soul) return 'reserve';
  const f = fieldList(p).find(x => x.soul && x.uid !== exceptUid && (!isSpiritForm(CARDS[x.id]) || spare(x) >= 1));
  return f || null;
}
function soulToTrash(p, holder) {
  if (holder === 'reserve') p.reserve.soul = false; else if (holder) holder.soul = false; else return false;
  p.trashCores.soul = true; log(`${poss(p)} Soul Core is sent to the Trash.`); return true;
}
/* v0.48 Seal (Eternal manual p.49): a Seal effect moves your Soul Core to your Life; you are Sealed while it is there ([During Seal]
   effects work). The Soul Core in Life counts as one of the Life cores (p.life includes it, p.lifeSoul marks it). When Life is reduced
   the player chooses which core leaves (p.49); engine choice for both players: normal cores first, so the Soul Core leaves only with the last Life core. */
const isSealed = p => !!(p && p.lifeSoul);
function soulToLife(p, holder) {
  if (!holder || p.lifeSoul) return false;
  if (holder === 'reserve') { if (!p.reserve.soul) return false; p.reserve.soul = false; }
  else if (holder === 'trash') { if (!p.trashCores.soul) return false; p.trashCores.soul = false; }
  else if (holder.soul) holder.soul = false; else return false;
  p.life++; p.lifeSoul = true; log(`${poss(p)} Soul Core is sent to the Life: Sealed.`); return true;
}
function lifeTake(p, m, dest, soulFirst) {               // m Life cores leave to 'reserve' | 'trash' | a card on the Field; returns how many left
  m = Math.min(m, p.life, lifeLim(p)); if (m <= 0) return 0; lifeLimUse(p, m);
  const soul = p.lifeSoul && (soulFirst || m >= p.life), n = m - (soul ? 1 : 0);
  coreEvN(p, 'life', dest === 'reserve' || dest === 'trash' ? dest : dest.uid, n, soul);          // v0.149.0: Life cores fly to where they go
  p.life -= m; if (soul) p.lifeSoul = false; p.lifeRedTurn = G.turnNo; p.lifeLostN = m;      // v0.88 S1: condition lifeReduced
  if (dest === 'reserve') { p.reserve.n += n; if (soul) p.reserve.soul = true; }
  else if (dest === 'trash') { p.trashCores.n += n; if (soul) p.trashCores.soul = true; }
  else { dest.cores += n; if (soul) dest.soul = true; }
  if (soul) log(`${poss(p)} Soul Core leaves the Life: the Seal ends.`);
  return m;
}
/* PF5.5 SEAL-48: a Sealed human chooses which Life core leaves (p.49, Soul Core FAQ Q3); the CPU keeps normal cores first.
   shortcut: the sync Life loss of leaveHook (02s REMAIN_LIFE, called from the sync leave path) keeps normal cores first; upgrade with the async leave paths (BRAVE-LEAVE); oppLifeToVoid (02n) needs no choice (the Soul Core never goes to the Void, Soul Core FAQ p. 65) and keep the default, upgrade when they turn async. */
async function lifeTakeAsk(p, m, dest) {
  const by = G.fxBy && G.fxBy !== p.key ? G.fxSrc : null; if (by) { m = Math.min(m, lifeEachLeft(p, by, true)); lifeDealt(by, m, true); }      // "only by one per opposing Spirit per turn" (LIFE_CAP_EACH)
  let soulFirst = false;
  if (p && !p.cpu && p.lifeSoul && Math.min(m, p.life) > 0 && Math.min(m, p.life) < p.life)
    soulFirst = await ask({ title: '🔒 Sealed: Life core', html: `Your Life is reduced by ${Math.min(m, p.life)}. Which core leaves first? The Seal ends when the Soul Core leaves.`,
      buttons: [{ label: 'A normal core (stay Sealed)', cls: 'primary', value: 'normal' }, { label: 'The Soul Core', value: 'soul' }] }, p.key) === 'soul';
  return lifeTake(p, m, dest, soulFirst);
}
/* official (Eternal manual, Cores and the Soul Core): the Soul Core can only be in the Reserve, on a card on the Field or in the Trash, never in the Void.
   soulSource = where "send your Soul Core to ..." takes it from (never from a Spirit it would deplete). */
function soulSource(p) {
  if (p.trashCores.soul) return 'trash';
  if (p.reserve.soul) return 'reserve';
  return fieldList(p).find(x => x.soul && (!isSpiritForm(CARDS[x.id]) || spare(x) >= 1)) || null;
}
async function soulToNexus(p, t) {
  const src = soulSource(p); if (!src || !p.nexus.includes(t) || t.soul || src === t) return false;
  if (src === 'trash') p.trashCores.soul = false; else if (src === 'reserve') p.reserve.soul = false; else src.soul = false;
  t.soul = true; log(`${poss(p)} Soul Core is sent to ${CARDS[t.id].name}.`); io.view({ type: 'board' }); await wait(300);
  if (!G.over) await fireFx(p, 'SOUL_PLACED', t, { subject: t });
  if (!G.over && p.burst && !p.burst.mirage && CARDS[p.burst.id].burst && CARDS[p.burst.id].burst.also && CARDS[p.burst.id].burst.also.when === 'SOUL_PLACED') { await maybeBurst(p, 'SOUL_PLACED', { subject: t }); await flushBursts(); }      // v469 Archelon BS74-010: "when the Soul Core is sent to your Nexus, you can activate this set Burst"
  return true;
}
/* v430 contractAdvent.freeGe: "(Once per Turn: Same Name) with N or more counters, treat the Soul Core as sent to the Trash" = no Soul Core needed */
const cadvFree = (p, inst) => { const sp = CARDS[inst.id].contractAdvent; return (sp.freeGe ? p.count >= sp.freeGe : !!sp.freeOpp && G.step === 5 && G.active !== p.key) && !(p.onceUsed && p.onceUsed['cadvfree:' + nameOf(inst)] === G.turnNo); };
const advTiming = (p, spec, where) => where === 'fx' || where === 'fxpay' ? !handFlashLocked(p) : spec.turn === 'MAIN' ? where !== 'flash' && G.active === p.key && isMainStep() : spec.turn === 'EITHER' || spec.turn === 'OPP' ? where === 'flash' && G.step === 5 && (spec.turn !== 'OPP' || G.active !== p.key) : G.active === p.key;      // v602 'fx': an effect's Contract Advent (ADVENT_HAND) ignores the card's own timing; EITHER = printed (Either Attack Step): not in the Main Step
const soulAdventOK = (p, inst) => p.soulState.includes(inst) && p.csAdventTurn === G.turnNo && (CARDS[inst.id].families || []).includes('Awakened Dragon');   // Contract Field: this turn only
const cadvSources = p => p.hand.concat(p.csAdventTurn === G.turnNo ? p.soulState : []).filter(h => CARDS[h.id].contractAdvent);
/* rules audit 2026-11-12, manual 17.0 FAQ "About Advent", question 2: no Advent onto a Brave or a Nexus that is treated as a Spirit (only a card spec with nexus:true targets p.nexus). */
function contractAdventTargets(p, inst, where) {
  const spec = CARDS[inst.id].contractAdvent; if (!spec || !(p.hand.includes(inst) || soulAdventOK(p, inst)) || !advTiming(p, spec, where)) return [];
  if (p.count < (spec.counterGe || 0)) return [];
  if (!summonOK(p, CARDS[inst.id])) return [];
  if (spec.soulTo && !p.reserve.soul && !p.trashCores.soul) return [];      // v425 UTadvent: the Soul Core comes from the Reserve/Trash and goes to the target
  return p.spirits.concat(spec.nexus && !p.cpu ? p.nexus : []).filter(sp => !isUlt(sp) && (CARDS[sp.id].type === 'Spirit' || !p.spirits.includes(sp)) && (spec.family === '*' || [].concat(spec.family).some(f => cfam(CARDS[sp.id], sp).includes(f))) && (!spec.name || fxMatch(CARDS[sp.id], { name: spec.name, notName: spec.notName }, sp)) && (!spec.color || fxMatch(CARDS[sp.id], { color: spec.color }, sp)) && ccost(CARDS[sp.id], sp) >= (spec.costGe || 0) && (!spec.costIn || spec.costIn.includes(ccost(CARDS[sp.id], sp, true))) && !sp.under.includes(inst) && (spec.soulTo ? !sp.soul || sp.cores >= minCores(CARDS[inst.id]) : sp.soul ? sp.cores >= minCores(CARDS[inst.id]) : (where === 'fx' || cadvFree(p, inst) || soulCoreHolder(p, null) !== null || !!advNexus(p, spec))));
}
/* v568 contractAdvent.costIn (original cost list) / orNexus (family): Advent2 - "either send the Soul Core to the Trash, or put a core from your <family> Grandwalker Nexus to a Spirit" (the Soul Core is used when it can be taken, else the Nexus core goes onto the adventing card) */
const advNexus = (p, spec) => spec.orNexus ? p.nexus.find(n => n.cores > 0 && isGW(n) && (CARDS[n.id].families || []).includes(spec.orNexus)) || null : null;
/* v632 caSrc ("Contract Pre-Advent/Spirit", manual 17.0 sections "Contract Advent" and "Soul State"): an effect with caSrc:true also works as an effect of the Spirit that
   Contract Advented onto this card (f.caSrc = that card, still underneath), at any LV of that Spirit; never under a normal Advent.
   The clone keeps the partner instance (caInst) so "once per turn" and (Can't Stack) count the partner card, not the adventing Spirit (FAQ Q3). */
function caEntries(u) {
  if (!u._caE) u._caE = (CARDS[u.id].effects || []).map((e, j) => { if (!e.caSrc) return null; const x = Object.assign({}, e, { caInst: u, caJ: j }); delete x.lv; return x; });
  return u._caE;
}
async function doContractAdvent(p, adv, src, where) {
  if (!contractAdventTargets(p, adv, where || 'main').includes(src)) return false;
  const fxFree = where === 'fx';      // v602 ADVENT_HAND: "treating your Soul Core as being sent to the Trash"
  const nxc = !fxFree && !src.soul && !CARDS[adv.id].contractAdvent.soulTo && !cadvFree(p, adv) && soulCoreHolder(p, null) === null ? advNexus(p, CARDS[adv.id].contractAdvent) : null;
  const free = fxFree || (!nxc && !CARDS[adv.id].contractAdvent.soulTo && cadvFree(p, adv)), sh = src.soul ? src : soulCoreHolder(p, null), toTarget = !!CARDS[adv.id].contractAdvent.soulTo;
  if (nxc) { /* the Nexus core is paid below */ } else if (free) { if (!fxFree) { p.onceUsed = p.onceUsed || {}; p.onceUsed['cadvfree:' + nameOf(adv)] = G.turnNo; } }      // the Soul Core stays where it is
  else if (toTarget) { if (!src.soul) { if (p.reserve.soul) p.reserve.soul = false; else p.trashCores.soul = false; } }      // v425 the Soul Core ends up on the adventing card
  else if (CARDS[adv.id].contractAdvent.seal) soulToLife(p, sh); else soulToTrash(p, sh);   // v0.48 Seal Contract Advent: the Soul Core goes to the Life
  await fireFx(p, 'ADVENT_SOURCE', src, { subject: adv }); if (G.over || !fieldList(p).includes(src)) return true;      // "when a card is stacked on this Spirit via Advent": while the source is still on the Field (BS42-039)
  const fromSoul = p.soulState.includes(adv);
  removeFrom(p.hand, adv); removeFrom(p.soulState, adv); adv.inSoulState = false;
  const nx = p.nexus.indexOf(src), idx = nx >= 0 ? -1 : p.spirits.indexOf(src);
  adv.cores = src.cores + (nxc ? (nxc.cores--, 1) : 0); adv.soul = toTarget || (free && src.soul); adv.exhausted = src.exhausted; adv.summonedTurn = src.summonedTurn; adv.bpMod = src.bpMod; adv.fxUsed = {};
  adv.under = src.under.concat([src]); adv.caSrc = /contract advent/i.test(CARDS[adv.id].desc || '') ? src : null;      // v632 only a 《Contract Advent》 inherits [Contract Advent Source] effects, a plain 《Advent》 does not (manual PDF p. 55)
  src.under = []; src.cores = 0; src.soul = false; src.exhausted = false; src.heavy = false; src.noAB = false; src.bpMod = 0;
  if (nx >= 0) { p.nexus.splice(nx, 1); p.spirits.push(adv); } else p.spirits[idx] = adv;
  if (src.brave) { moveBraves(src, adv); braveRecheck(p, adv); }
  log(`${who(p)} ${p.cpu ? 'performs' : 'perform'} ${CARDS[adv.id].contractAdvent.seal ? 'Seal ' : ''}Contract Advent${fromSoul ? ' from Soul State' : ''}: ${CARDS[adv.id].name} on ${CARDS[src.id].name}.`);
  if (fromSoul && p.reserve.n > 0) {                       // Contract Field: put any number of Reserve cores onto the adventing card
    let k = Math.min(p.reserve.n, 2);
    if (!p.cpu) {
      const mx = Math.min(p.reserve.n, 6), opts = [0, 1, 2, 3, mx].filter((v, i, a) => v <= mx && a.indexOf(v) === i);
      const v = await ask({ title: `✨ ${CARDS[adv.id].name}`, peek: true, html: 'Contract Field: put how many cores from your Reserve onto the adventing card?', buttons: opts.map(n => ({ label: n === mx && mx > 3 ? `All (${n})` : String(n), cls: n ? 'primary' : 'cancel', value: n })) }, p.key);
      k = Number.isInteger(v) ? Math.min(v, p.reserve.n) : 0;
    }
    if (k > 0) { p.reserve.n -= k; adv.cores += k; log(`${CARDS[adv.id].name}: ${k} core${k === 1 ? '' : 's'} from the Reserve.`); }
  }
  if (fromSoul && !p.cpu) await adventFieldCores(p, adv);      // v435 "from your Field/Reserve": also cores of your other Field cards (never a Soul Core, never below a Spirit's Lv1)
  checkDepletion(p);
  io.view({ type: 'board' }); await wait(450);
  if (!G.over && adv.caSrc) await cadvBurst(p, adv);
  if (!G.over && p.spirits.includes(adv)) await fireFx(p, 'ADVENT', adv, { adv: true });
  return true;
}
async function adventFieldCores(p, adv) {
  const spare = x => Math.min(x.cores, totalCores(x) - (CARDS[x.id].type === 'Nexus' ? 0 : minCores(CARDS[x.id])));      // normal cores only (the Soul Core is not in .cores), never below Lv1
  const pool = fieldList(p).filter(x => x !== adv && spare(x) > 0), tot = pool.reduce((a, x) => a + spare(x), 0); if (!tot) return;
  const mx = Math.min(tot, 6), opts = [0, 1, 2, mx].filter((v, i, a) => v <= mx && a.indexOf(v) === i);
  const v = await ask({ title: `✨ ${CARDS[adv.id].name}`, peek: true, html: 'Contract Field: put how many cores from your other Field cards onto the adventing card?', buttons: opts.map(n => ({ label: n === mx && mx > 2 ? `All (${n})` : String(n), cls: n ? 'primary' : 'cancel', value: n })) }, p.key);
  let k = Number.isInteger(v) ? Math.min(v, tot) : 0, moved = 0;
  for (const x of pool.sort((a, b) => spare(b) - spare(a))) while (moved < k && spare(x) > 0) { coreEv(p, 'core', x.uid, adv.uid, moved); x.cores--; adv.cores++; moved++; }
  if (moved) log(`${CARDS[adv.id].name}: ${moved} core${moved === 1 ? '' : 's'} from the Field.`);
}
/* manifest.turn: 'YOURS' = (Your Turn), Main Step and your Flash Timings; 'EITHER_ATTACK' = (Either Attack Step), Flash Timings of either player's Attack Step; 'YOUR_ATTACK' = (Your Attack Step), Flash Timings of your own Attack Step (v0.38) */
function manifestTargets(p, inst, where) {
  const spec = CARDS[inst.id].manifest; if (!spec || !G || !p.hand.includes(inst) || p.count < (spec.counterGe || 0)) return [];
  if (spec.turn === 'YOUR_ATTACK' ? !(where === 'flash' && G.step === 5 && G.active === p.key) : spec.turn === 'EITHER_ATTACK' ? !(where === 'flash' && G.step === 5) : G.active !== p.key) return [];
  if (!canPlaceFree(p, inst) || (soulCoreHolder(p, null) === null && !maniAlt(p, inst) && !maniFree(p, inst))) return [];
  if (spec.ultra && p.onceUsed && p.onceUsed['ultra:' + nameOf(inst)] === G.turnNo) return [];      // (Once per Turn: Same Name)
  return p.nexus.filter(n => (spec.nexusFamily ? spec.nexusFamily.every(f => cfam(CARDS[n.id], n).includes(f)) : CARDS[n.id].name.toLowerCase().includes(spec.name.toLowerCase())) && (spec.ultra || n.cores >= 1));
}
/* v537 manifest.altReturn (BS73-X05): "(Once per Turn: Same Name) by returning a <family> card from your Trash to the Hand, Mani this card, treating the Soul Core as being sent to the Trash" - the Soul Core stays where it is. Used whenever it is available (it only gains a card). */
const maniAlt = (p, inst) => { const f = CARDS[inst.id].manifest && CARDS[inst.id].manifest.altReturn; return f ? !(p.onceUsed && p.onceUsed['maniAlt:' + nameOf(inst)] === G.turnNo) && p.trash.some(t => (CARDS[t.id].families || []).includes(f)) : false; };
const maniFree = (p, inst) => { const g = (CARDS[inst.id].manifest || {}).freeGe; return !!g && p.count >= g && !(p.onceUsed && p.onceUsed['maniFree:' + nameOf(inst)] === G.turnNo); };      // freeGe, as contractAdvent.freeGe
async function doManifest(p, inst, target, where) {
  if (!manifestTargets(p, inst, where || 'main').includes(target)) return false;
  if (CARDS[inst.id].manifest.ultra) {        // v0.46 Ultra Manifest (BS76-CP01 text): Soul Core onto this card, +1 core to the target, summon treating all costs as paid
    const h = soulCoreHolder(p, null); if (h === 'reserve') p.reserve.soul = false; else h.soul = false;
    p.onceUsed = p.onceUsed || {}; p.onceUsed['ultra:' + nameOf(inst)] = G.turnNo;
    takeFromVoid(p, 1); target.cores++; log(`${who(p)} ${p.cpu ? 'performs' : 'perform'} Ultra Manifest: the Soul Core goes onto ${CARDS[inst.id].name}, +1 core to ${CARDS[target.id].name}.`);
    checkDepletion(p);
    await summonFree(p, inst, { manifest: true, soul: true });
    return true;
  }
  if (maniAlt(p, inst)) {
    const f = CARDS[inst.id].manifest.altReturn, L = p.trash.filter(t => (CARDS[t.id].families || []).includes(f)); let t = L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0];
    if (!p.cpu && L.length > 1) { const ids = Array.from(new Set(L.map(x => x.id))); const id = await ask({ title: `✨ ${CARDS[inst.id].name}`, peek: true, wide: true, html: `Choose a "${f}" card from your Trash to return to the Hand.`, cards: cardIds(ids), buttons: ids.map(i => ({ label: CARDS[i].name, value: i })) }, p.key); t = L.find(x => x.id === id) || t; }
    removeFrom(p.trash, t); p.hand.push(t); handUp(p, 1); p.onceUsed = p.onceUsed || {}; p.onceUsed['maniAlt:' + nameOf(inst)] = G.turnNo; log(`${who(p)} return${p.cpu ? 's' : ''} ${CARDS[t.id].name} from the Trash to the Hand (the Soul Core is treated as sent to the Trash).`); }
  else if (maniFree(p, inst)) (p.onceUsed = p.onceUsed || {})['maniFree:' + nameOf(inst)] = G.turnNo;      // the Soul Core stays where it is
  else if (CARDS[inst.id].manifest.seal) soulToLife(p, soulCoreHolder(p, null));        // v0.48 Seal Manifest: Soul Core from the Field/Reserve to the Life
  else soulToTrash(p, soulCoreHolder(p, null));
  target.cores--; p.trashCores.n++; log(`${CARDS[target.id].name}: one core is paid to the Trash for the Manifest.`);
  checkDepletion(p);
  await summonFree(p, inst, { manifest: true });
  return true;
}
async function humanContractAdvent(inst, where) {
  const p = G.p.player, T = contractAdventTargets(p, inst, where); if (!T.length) { await info('Contract Advent not possible', 'You need a matching Spirit, enough counters and a Soul Core that can be sent to the Trash.', p.key); return false; }
  const v = await ask({ title: `✨ ${CARDS[inst.id].name}`, peek: true, html: 'Contract Advent: your Soul Core goes to the Trash and this card stacks on the target. Choose the target.',
    buttons: T.map(t => ({ label: `${CARDS[t.id].name} (${bpOf(t)} BP)`, cls: 'purple', value: t.uid })).concat([{ label: 'Cancel', cls: 'cancel', value: null }]) });
  const t = T.find(x => x.uid === v); if (!t) return false;
  return doContractAdvent(p, inst, t, where);
}
async function humanManifest(inst, where) {
  const p = G.p.player, T = manifestTargets(p, inst, where || 'main'); if (!T.length) { await info('Manifest not possible', 'You need the named Nexus with a core on it, enough counters and a Soul Core that can be sent to the Trash.'); return false; }
  const v = await ask({ title: `✨ ${CARDS[inst.id].name}`, peek: true, html: 'Manifest: your Soul Core goes to the Trash, one core is paid from the target Nexus, and this card is summoned.',
    buttons: T.map(t => ({ label: `${CARDS[t.id].name} (${t.cores} cores)`, cls: 'purple', value: t.uid })).concat([{ label: 'Cancel', cls: 'cancel', value: null }]) });
  const t = T.find(x => x.uid === v); if (!t) return false;
  return doManifest(p, inst, t, where || 'main');
}
async function cpuAdvents(p) {
  for (let g = 0; g < 4 && !G.over; g++) {
    let did = false;
    for (const h of p.hand.concat(cadvSources(p).filter(x => p.soulState.includes(x)))) {
      const card = CARDS[h.id];
      let Mt = null, Ct = null;
      if (card.manifest) Mt = manifestTargets(p, h);
      else if (card.contractAdvent) Ct = contractAdventTargets(p, h, 'main').filter(t => CARDS[h.id].levels[0].bp > CARDS[t.id].levels[0].bp);
      if (Mt && Mt.length) {
        const v = await portCpu(p.key, 'advent', [h.uid]);                // v0.105.0 (M6 step 3): the host's cpuAnswer re-derives {uid, targetUid}
        const tg = v && v.uid === h.uid && v.targetUid != null ? Mt.find(t => t.uid === v.targetUid) : null;
        if (tg) { await doManifest(p, h, tg); did = true; }
        break;
      }
      if (Ct && Ct.length) {
        const v = await portCpu(p.key, 'advent', [h.uid]);
        const tg = v && v.uid === h.uid && v.targetUid != null ? Ct.find(t => t.uid === v.targetUid) : null;
        if (tg) { await doContractAdvent(p, h, tg, 'main'); did = true; }
        break;
      }
    }
    if (!did) break;
  }
}
/* ACTIVATE effects: a button on the field card (Main Step; Flash windows for Spirits are not wired yet) */
const onceKey = (f, idx) => /^kw-/.test(idx) ? idx : `${nameOf(f)}#${idx}`;      // v671 a "kw-" key is one limit for the keyword, whatever the card ("you can only use [Song Run] once per turn")
      // v0.135: "the same card name once per turn" is the printed name, so two printings of one card share the limit
/* e.onceKey (v0.33): effects of one card that share a name share one "once per turn" (e.g. "(When Summoned/Attacks) (Once per Turn)") */
function usedThisTurn(p, f, idx, e) { if (e.caInst) { f = e.caInst; idx = e.caJ; } const k = (e.onceKey || idx) + (e.oncePer === 'step' ? '@' + G.step : ''); if (e.onceGame) return !!p.onceGame && !!p.onceGame[onceKey(f, k)]; return e.sameName ? !!p.onceUsed && p.onceUsed[onceKey(f, k)] === G.turnNo : !!f.fxUsed && f.fxUsed[k] === G.turnNo; }
function markUsed(p, f, idx, e) { if (e.caInst) { f = e.caInst; idx = e.caJ; } const k = (e.onceKey || idx) + (e.oncePer === 'step' ? '@' + G.step : ''); if (e.onceGame) { (p.onceGame = p.onceGame || {})[onceKey(f, k)] = true; return; } if (e.sameName) { p.onceUsed = p.onceUsed || {}; p.onceUsed[onceKey(f, k)] = G.turnNo; } else { f.fxUsed = f.fxUsed || {}; f.fxUsed[k] = G.turnNo; } }
/* v0.33 "When this card is revealed from the deck": resolved at once, while the revealing effect resolves, because the card would
   otherwise leave with the rest (the Eternal manual VER.17.0 gives no timing; chosen ruling, see docs/manual-notes.md). Optional for the human, the CPU always uses it. */
async function revealedFx(p) {
  if (!G || G.over) return;
  /* 2026-11-08 (b): the revealed cards are shown first (web: a row in the middle of the battle area with a banner and a toast;
     the host decides how long through io.hold, web: revealHold in 13w-reveal.js), then their REVEALED effects and the action's own handling follow */
  if (p.revealed && p.revealed.length) { io.view({ type: 'reveal', side: p.key, ids: p.revealed.map(x => x.id), src: FX_NOW }); const h = io.hold('reveal'); if (h) await h; }
  const seen = new Set();      // (Can't Stack): one copy of the revealed cards
  for (const x of p.revealed.slice()) {
    const card = CARDS[x.id]; if (!card.effects) continue;
    for (let idx = 0; idx < card.effects.length; idx++) {
      const e = card.effects[idx];
      if (e.trigger !== 'REVEALED' || G.over || !p.revealed.includes(x) || (e.noStack && seen.has(plainName(card)))) continue;
      const c = { p, opp: G.p[other(p.key)], src: x, ctx: {} };
      if (!fxIf(p, c.opp, e.if, c.ctx) || !fxCan(c, e)) continue;
      if (e.optional && !p.cpu) {
        const yes = await ask({ title: `✨ ${card.name}`, peek: true, html: `[${FX_TRIGGER_TEXT.REVEALED}] You can ${esc(fxDescribe(e))}.`,
          buttons: [{ label: 'Use effect', cls: 'primary', value: true }, { label: 'Skip', cls: 'cancel', value: false }] }, p.key);
        if (!yes) continue;
      }
      log(`${card.name}: [${FX_TRIGGER_TEXT.REVEALED}] ${fxDescribe(e)}.`);
      seen.add(plainName(card)); await runActions(c, e, 'REVEALED');
      io.view({ type: 'board' }); await wait(300);
    }
  }
}
/* v0.216 HAND_DISCARDED: card d was just discarded from o's Hand by an opposing effect (OPP_DISCARD*); it is already in o.trash. */
FX_TRIGGER_TEXT.HAND_DISCARDED = 'When this card in Hand is discarded by an opposing effect';
async function handDiscardedFx(o, d) {
  if (!G || G.over) return;
  const card = CARDS[d.id], fx = card.effects || [];
  for (let idx = 0; idx < fx.length; idx++) {
    const e = fx[idx];
    if (e.trigger !== 'HAND_DISCARDED' || G.over) continue;
    const c = { p: o, opp: G.p[other(o.key)], src: d, ctx: {} };
    if (!fxIf(o, c.opp, e.if, c.ctx) || !fxCan(c, e)) continue;
    if (e.optional && !o.cpu) {
      const yes = await ask({ title: `✨ ${card.name}`, peek: true, html: `[${FX_TRIGGER_TEXT.HAND_DISCARDED}] You can ${esc(fxDescribe(e))}.`,
        buttons: [{ label: 'Use effect', cls: 'primary', value: true }, { label: 'Skip', cls: 'cancel', value: false }] }, o.key || 'player');
      if (!yes) continue;
    }
    log(`${card.name}: [${FX_TRIGGER_TEXT.HAND_DISCARDED}] ${fxDescribe(e)}.`);
    await runActions(c, e, 'HAND_DISCARDED');
    io.view({ type: 'board' }); await wait(300);
  }
  await fireFx(o, 'OWN_DISCARD', null, { discarded: [d], oppFx: true });      // v673 heard by "when your <X> in Hand is discarded" (anyCause)
}
/* v0.35 Saga Brave on a Grandwalker Nexus (manual p. 38): the Nexus gains the Brave's [While Combined with a Nexus] effects (nexusBrave:true), indexed from 100 */
const NB_IDX = 100;
function actList(f) {
  const out = fxEntries(f).map(({ e, idx }) => ({ e, idx }));
  if (f.brave && CARDS[f.id].type === 'Nexus') bravesOf(f).forEach((b, m) => (CARDS[b.id].effects || []).forEach((e, j) => { if (e.nexusBrave) out.push({ e, idx: NB_IDX + 20 * m + j }); }));
  return out;
}
function effAt(f, idx) { const x = actList(f).find(y => y.idx === idx); return x ? x.e : null; }
function activatable(p, f, timing) {
  const card = CARDS[f.id], out = [];
  const inTrash = !!G && p.trash.includes(f);      // v432 zone:'trash' ACTIVATE (BS75-028): works from the Trash only
  const inMir = !!G && p.mirage === f && !!f.mirage;      // v449 zone:'mirage' ACTIVATE: works only while this card is your set Mirage
  const inFM = !!G && (p.fieldMag || []).includes(f);      // v530 Field Flash: a Magic put onto your Field (zone:'field' ACTIVATE)
  const inHand = !!G && p.hand.includes(f);      // zone:'hand' ACTIVATE: "you can summon this card from the Hand"
  if (!G || (!inTrash && !inMir && !inFM && !inHand && !fieldList(p).includes(f))) return out;
  const opp = G.p[other(p.key)], L = inTrash || inMir || inFM || inHand ? 0 : lvNo(f);
  if (!inTrash && card.type === 'Nexus' && nexusLocked(opp, f)) return out;      // NEXUS_LOCK
  actList(f).forEach(({ e, idx }) => {
    if (e.trigger !== 'ACTIVATE' || (e.zone === 'trash') !== inTrash || (e.zone === 'hand') !== inHand || (e.zone === 'mirage') !== inMir || (e.zone === 'field') !== inFM) return;
    if (timing && !e.timing.includes(timing)) return;
    if (e.lv && !e.nexusBrave && !e.lv.includes(L)) return;
    if (e.oc && !ocActive(f)) return;
    if (e.once && (e.oncePer === 'battle' ? usedThisBattle(f, idx) : usedThisTurn(p, f, idx, e))) return;
    if (e.invoke && (!invokeWhenOK(p, f, e.when) || !invokeCostOK(p, f, e.cost))) return;      // v0.68 Invoke: timing head + the cost paid in full (02l)
    const ctx = {};
    if (!fxIf(p, opp, e.if, { selfInst: f, srcInst: f })) return;
    if (e.cost && ((e.cost.nexusToVoid && f.cores < e.cost.nexusToVoid) || (e.cost.exhaustSelf && f.exhausted))) return;
    if (!fxCan({ p, opp, src: f, ctx }, e)) return;
    out.push({ idx, e });
  });
  return out;
}
/* v175 BP_REACHED: your Activate/Invoke or (v659) Magic changed BP; mode 'base' records the BP before, 'fire' fires for each Spirit whose BP rose.
   `flash`: a Flash effect; `plus` = it gave BP+ itself (a higher level or a static BP is not a "BP+" effect) */
async function bpReachedCheck(p, mode, flash) {
  if (!FX_ACTIVE_BP(p)) return;
  for (const s of p.spirits) {
    const plusNow = turnAllStamp(s) + (s.bpMod || 0) + bpBattle(s);
    if (mode === 'base') { s.bpSeen = bpOf(s); s.plusSeen = plusNow; continue; }
    const was = s.bpSeen == null ? Infinity : s.bpSeen, now = bpOf(s);
    const plus = !!flash && s.plusSeen != null && plusNow > s.plusSeen;
    s.bpSeen = now; s.plusSeen = plusNow;
    if (now > was || plus) await fireFx(p, 'BP_REACHED', s, { subject: s, bpFrom: was, plus });
  }
}
const FX_ACTIVE_BP = p => fieldList(p).some(f => fxEntries(f).some(x => x.e.trigger === 'BP_REACHED'));
async function activateFx(p, f, idx) {
  const card = CARDS[f.id], e = effAt(f, idx);
  if (!e || !activatable(p, f).some(x => x.idx === idx)) return false;
  const opp = G.p[other(p.key)];
  await bpReachedCheck(p, 'base');
  if (e.cost && e.cost.nexusToVoid) { f.cores -= e.cost.nexusToVoid; p.void += e.cost.nexusToVoid; nexusVoided(p, f.uid); log(`${card.name}: ${e.cost.nexusToVoid} cores are sent to the Void.`); }
  if (e.cost && e.cost.exhaustSelf) { f.exhausted = true; exhaustedLater(p, f, [f]); log(`${card.name} is exhausted.`); }
  if (e.cost && e.cost.discardSelf && (p.fieldMag || []).includes(f)) { removeFrom(p.fieldMag, f); p.trash.push(f); log(`${card.name} is discarded from the Field.`); }
  if (e.invoke && !(await payInvokeCost(p, f, e.cost))) return false;      // v0.68: part A must resolve in full (Std FAQ on Effects Q11)
  if (e.oncePer === 'battle') markUsedBattle(f, idx); else markUsed(p, f, idx, e);      // marked after a paid cost (A7 review)
  log(`${card.name}: [${e.invoke ? 'Invoke' : 'Activate'}] ${fxDescribe(e)}.`);
  await asResolving(() => runActions({ p, opp, src: f, ctx: {} }, e, 'ACTIVATE'));
  checkDepletion(p); checkDepletion(opp);
  if (e.invoke && !G.over && (e.timing || []).includes('FLASH')) await fireFx(p, 'FLASH_RESOLVED', null, { subject: f });      // v582 "after your Flash effect resolves" (Release)
  if (!G.over) await bpReachedCheck(p, 'fire', (e.timing || []).includes('FLASH'));
  if (e.invoke && !G.over && cardHasKeyword(card, 'Amplify') && e.actions.some(x => x.do === 'BP_TARGET' && x.per)) await fireFx(p, 'AMPLIFY', f, { subject: f });   // v0.197 "When your Spirit activates Amplify" (the per-count Invoke BP boost)
  if (e.cost && e.cost.exhaustSelf && !G.over) await fireFx(p, 'NEXUS_EXHAUST', f);   // v0.197 "When this Nexus exhausts" (Invoke / Activate cost only)
  if (e.silverWheel && !G.over) await fireFx(p, 'SILVER_WHEEL', f);   // v0.50: "when you activate Silver Wheel"
  io.view({ type: 'board' }); await wait(350); await flushBursts();
  return true;
}
const zoneActs = p => p.trash.concat(p.hand).filter(x => (CARDS[x.id].effects || []).some(e => e.trigger === 'ACTIVATE' && (e.zone === 'trash' || e.zone === 'hand')));      // cards outside the Field with an effect to activate
async function cpuActivate(p) {
  for (let g = 0; g < 8 && !G.over; g++) {
    let did = false;
    for (const f of fieldList(p).concat(zoneActs(p))) {
      const a = activatable(p, f, 'MAIN').find(x => !x.e.cpuSkip && !x.e.silverWheel && (!x.e.invoke || cpuInvokeOK(p, f, x.e, 'MAIN')));   // v0.50: Silver Wheel waits for the opposing Attack Step (cpuSilverWheel)
      if (!a) continue;
      const v = await portCpu(p.key, 'activate', [f.uid]);                // v0.105.0 (M6 step 3): the host's cpuAnswer re-derives {uid, idx}
      if (v && v.idx === a.idx) { await activateFx(p, f, v.idx); did = true; }
      break;
    }
    if (!did) break;
  }
}

/* Revive [Main] (Once per Turn: Same Name): deploy this card from Soul State */
const reviveKey = inst => `revive:${CARDS[inst.id].name}`;
function reviveTargets(p) {
  if (!G || G.over || G.active !== p.key || !(G.step === 4 || (G.format === 'standard' && G.step === 6))) return [];
  return p.soulState.filter(x => CARDS[x.id].revive && canPlacePaid(p, x) && !(p.onceUsed && p.onceUsed[reviveKey(x)] === G.turnNo));
}
async function doRevive(p, inst) {
  if (!reviveTargets(p).includes(inst)) return false;
  p.onceUsed = p.onceUsed || {}; p.onceUsed[reviveKey(inst)] = G.turnNo;
  log(`${CARDS[inst.id].name}: [Revive] ${who(p)} ${p.cpu ? 'deploys' : 'deploy'} it from Soul State (paying its cost).`);
  const ok = await summonPaid(p, inst);
  if (!ok) { delete p.onceUsed[reviveKey(inst)]; return false; }
  io.view({ type: 'board' }); await wait(300); await flushBursts();
  return true;
}
async function cpuRevive(p) {
  for (let g = 0; g < 3 && !G.over; g++) {
    const T = reviveTargets(p);
    if (!T.length) break;
    const v = await portCpu(p.key, 'revive', [T[0].uid]);                // v0.105.0 (M6 step 3): the host's cpuAnswer re-derives the uid
    const t = T.find(x => x.uid === v);
    if (!t) break;
    await doRevive(p, t);
  }
}

