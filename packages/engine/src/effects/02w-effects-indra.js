/* v422 Grandwalker Indra family helpers.
   SYM_FIXED_ON_SUMMON {match, color, n} (STATIC, own Spirit): while that Spirit is on the Field and a card matching `match` is summoned/deployed/used,
   the Spirit's own symbols count as exactly n symbols of `color` (BS75-046 Shimavajdra LV2/3). Edits the symbol list effCost passes to reductionOf. */
function symFixedOnSummon(p, card, syms) {
  for (const src of p.spirits) for (const e of CARDS[src.id].effects || []) {
    if (e.trigger !== 'STATIC' || e.flag !== 'SYM_FIXED_ON_SUMMON' || (e.lv && !e.lv.includes(lvNo(src))) || !fxMatch(card, e.match) || !fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: src })) continue;
    for (const a of symbolAttrs(CARDS[src.id])) { const i = syms.findIndex(x => x.join() === a.join()); if (i >= 0) syms.splice(i, 1); }
    for (let k = 0; k < e.n; k++) syms.push([e.color]);
  }
}

let fxLockBusy = false;
function fxLocked(f) {      // v422 OPP_CAB_FX_LOCK (Nazuma): effects of opposing Cost <= counters Spirits under can't attack/block can't activate; v422 p.fxLockTurn (Shimavajdra): all opposing Spirit effects this turn
  const own = G.p.player.spirits.includes(f) ? G.p.player : G.p.opponent.spirits.includes(f) ? G.p.opponent : null; if (!own) return false;
  const foe = G.p[other(own.key)];
  if (foe.fxLockTurn === G.turnNo || fxOffNow(f)) return true;
  if (!f.noAB) return false;
  fxLockBusy = true;
  try { return fieldList(foe).some(src => (CARDS[src.id].effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'OPP_CAB_FX_LOCK' && (!e.lv || e.lv.includes(lvNo(src))) && ccost(CARDS[f.id], f) <= foe.count && fxIf(foe, own, e.if, { selfInst: src }))); }
  finally { fxLockBusy = false; }
}

/* v425 BS75-AX02 Grand-Sagitto-Nova: "for each opposing Spirit/Ultimate under can't attack/block effects, send an opposing Life to the Reserve" */
FX_ACTIONS.LIFE_TO_RESERVE_PER_CAB = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => "for each opposing Spirit/Ultimate under can't attack/block effects, send an opposing Life to the opposing Reserve",
  can: c => c.opp.life > 0 && c.opp.spirits.some(t => t.noAB),
  run: async c => {
    let m = Math.min(c.opp.spirits.filter(t => t.noAB).length, c.opp.life); if (!m) { c.ctx.did = false; return; }
    m = await lifeGuardFx(c.opp, m, c.opp.spirits.filter(t => t.noAB).length); if (!m) { c.ctx.did = false; return; }
    await lifeTakeAsk(c.opp, m, 'reserve'); log(`${CARDS[c.src.id].name}: ${m} opposing Life moves to the opposing Reserve.`); io.view({ type: 'board' });
    if (c.opp.life <= 0) { win(c.p.key, `${poss(c.opp)} Life reached 0`); return; }
    await maybeBurst(c.opp, 'LIFE_DECREASE', {});
  } };

/* v426 BS75-049 Airavajdra: "When your <family> Spirits would leave the Field due to opposing effects, you can summon this card from the Hand" (queued by leaveHook, answered after the effect) */
/* leaveSummon {family, from?: 'trash' (default: Hand), costN?: a fixed cost (default: the card's cost)} */
const leaveSummonFits = (p, h, s) => { const L = CARDS[h.id].leaveSummon; return !!L && h !== s && (L.from === 'trash' ? p.trash : p.hand).includes(h) && (CARDS[s.id].families || []).includes(L.family); };
async function leaveSummonOffer(p, s) {
  if (!G || G.over) return;
  for (const h of p.hand.concat(p.trash)) {
    const k = CARDS[h.id], L = k.leaveSummon; if (!leaveSummonFits(p, h, s) || !summonOK(p, k) || !canPlacePaid(p, h) || (L.costN != null && reserveTotal(p) < L.costN + minCores(k, p))) continue;
    const zone = L.from === 'trash' ? 'Trash' : 'Hand', price = L.costN != null ? `paying ${L.costN} cost` : 'paying its cost, Trash symbols can reduce it';
    if (!p.cpu && !await ask({ title: `✨ ${k.name}`, peek: true, html: `${esc(CARDS[s.id].name)} would leave the Field due to an opposing effect. Summon ${esc(k.name)} from your ${zone} (${price})?`, cards: cardIds([h]), buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key)) continue;
    log(`${k.name}: summoned from the ${zone} as ${CARDS[s.id].name} would leave the Field.`);
    await summonPaid(p, h, L.costN != null ? { costN: L.costN } : undefined); return;
  }
}

/* v426 BS75-042 Bilijvern: card field mirageNexus {name}. During Set the named Nexuses can't be destroyed by opposing effects; when cores on such a Nexus are sent to the Void the set Mirage may be summoned (nexusVoided is called wherever Nexus cores go to the Void) */
const mirageNexusOf = (p, n) => { const m = p.mirage && CARDS[p.mirage.id].mirageNexus; return m && n && CARDS[n.id].name.endsWith(m.name) ? p.mirage : null; };
/* v433 BS74-047 Sat: mirageNexus {name, onlyOne, soul}: onlyOne = the shield holds only while exactly one such Nexus is controlled; soul = the Mirage may be set from Soul State and is summoned when a card of that name enters Soul State (soulEnterHook, called by toSoulState), not when cores go to the Void */
const mirageShield = (p, n) => { const m = mirageNexusOf(p, n); return !!m && (!CARDS[m.id].mirageNexus.onlyOne || p.nexus.filter(x => CARDS[x.id].name.endsWith(CARDS[m.id].mirageNexus.name)).length === 1); };
function mirageCoreSafe(p, t) { return !!(G && G.fxBy && G.fxBy !== p.key && p.mirage && t && p.nexus.includes(t) && CARDS[p.mirage.id].mirageNexus && CARDS[p.mirage.id].mirageNexus.onlyOne && mirageShield(p, t)); }
/* v433 BS74-072 Mitra's Revelation Temple: card field soulDeploy ("When this card enters Soul State, you can deploy it": event SOUL_DEPLOY -> soulDeployOffer, cost paid); STATIC flag OPP_RETURN_FX_LOCK {match} (Lv2: the (would leave) effects of opposing Spirits returned to the Hand/Deck by an effect of a matching card of yours can't activate; bounceCard sets noFx around leaveEvent) */
function bounceLocked(owner) {
  const foe = G && G.p[other(owner.key)], src = G && G.fxSrc; if (!foe || !src || G.fxBy !== foe.key) return false;
  return fieldList(foe).some(f => (CARDS[f.id].effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'OPP_RETURN_FX_LOCK' && (!e.lv || e.lv.includes(lvNo(f))) && fxMatch(CARDS[src.id], e.match, src)));
}
async function soulDeployOffer(p, inst) {
  if (!G || G.over || !p.soulState.includes(inst) || !canPlaceBy(p, inst, true)) return;
  if (!p.cpu && !await ask({ title: `✨ ${CARDS[inst.id].name}`, peek: true, html: `${esc(CARDS[inst.id].name)} entered Soul State. Deploy it (paying its cost)?`, cards: cardIds([inst]), buttons: [{ label: 'Deploy', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key)) return;
  if (await summonPaid(p, inst)) log(`${CARDS[inst.id].name}: deployed from Soul State.`);
}
function soulEnterHook(p, inst) {
  if (G && G.evQ && CARDS[inst.id].type === 'Nexus') G.evQ.push({ type: 'NEXUS_SOUL', key: p.key, inst, byOppFx: !!G.fxBy && G.fxBy !== p.key });
  if (G && G.evQ && CARDS[inst.id].soulDeploy) G.evQ.push({ type: 'SOUL_DEPLOY', key: p.key, inst });
  if (G && G.evQ && (p.soulState.some(x => CARDS[x.id].soulBurst && p.soulState.length >= ((CARDS[x.id].burst || {}).soulAt || 5)) || (p.burst && CARDS[p.burst.id].soulBurst && p.soulState.length >= ((CARDS[p.burst.id].burst || {}).soulAt || 5))) && !G.evQ.some(e => e.type === 'SOUL_BURST' && e.key === p.key)) G.evQ.push({ type: 'SOUL_BURST', key: p.key });
  const mn = G && G.evQ && p.mirage && CARDS[p.mirage.id].mirageNexus;
  if (mn && mn.soul && CARDS[inst.id].name.endsWith(mn.name) && !G.evQ.some(e => e.type === 'MIRAGE_SUMMON' && e.key === p.key)) G.evQ.push({ type: 'MIRAGE_SUMMON', key: p.key, inst });
}
/* v576 BS74-064 The Dana Sniper: Mirage STATIC DESTROY_UNPREVENTABLE {costLe}: "your Destruction Effects can't be prevented by opposing Cost N or less Spirit/Ultimate effects". Read by removeSpirit: the can't-be-destroyed static (NO_DESTROY_OPP) held by such a Spirit/Ultimate doesn't stop the Spirit the effect destroys. The same holds for UNAFFECTED held by such a card (official Q&A of BS74-064: 'unaffected' effects can't prevent it either; read by unaffectedBy in 02a). */
function destroyUnpreventable(byKey, holder) {
  if (G && G.fxUnprev) return true;      // v640 an ignoreImmune action also beats can't-be-destroyed statics; remain-on-Field effects still work (official Q&A of BS60-X09, BS74-064)
  if (PIERCE && PIERCE.key === byKey && typeof PIERCE.by === 'object' && weakHolder(PIERCE.by, holder)) return true;
  const m = G && G.p[byKey] && G.p[byKey].mirage; if (!m || !holder || !CARDS[holder.id] || !['Spirit', 'Ultimate'].includes(CARDS[holder.id].type)) return false;
  return fxEntries(m).some(({ e }) => e.trigger === 'STATIC' && e.zone === 'mirage' && e.flag === 'DESTROY_UNPREVENTABLE' && CARDS[holder.id].cost <= e.costLe);
}
const unprevPred = (e, h) => !destroyUnpreventable(G.fxBy, h);
function nexusShielded(p, n) {
  if (nexusSwapSave(p, n)) return true;
  if (G && G.fxUnprev && G.fxBy !== p.key) return false;
  if (nexusGuarded(p, n)) return true;
  if (!G || !G.fxBy || G.fxBy === p.key || !p.nexus.includes(n) || !mirageShield(p, n)) return false;
  log(`${CARDS[n.id].name} can't be destroyed by opposing effects (${CARDS[p.mirage.id].name} is set).`); return true;
}
function nexusVoided(p, uid) {
  nexusCoresDown(p, uid);
  if (!G || !G.evQ || G.over || !p.mirage) return;
  const n = p.nexus.find(x => x.uid === uid); if (!n || !mirageNexusOf(p, n) || CARDS[p.mirage.id].mirageNexus.soul || CARDS[p.mirage.id].mirageNexus.shieldOnly || G.evQ.some(e => e.type === 'MIRAGE_SUMMON' && e.key === p.key)) return;
  G.evQ.push({ type: 'MIRAGE_SUMMON', key: p.key, inst: n });
}
async function mirageSummonOffer(p) {
  const m = p.mirage; if (!G || G.over || !m || !CARDS[m.id].mirageNexus) return;
  if (!p.cpu && !await ask({ title: `✨ ${CARDS[m.id].name}`, peek: true, html: `${CARDS[m.id].mirageNexus.soul ? `Your ${esc(CARDS[m.id].mirageNexus.name)} entered Soul State.` : `Cores on your ${esc(CARDS[m.id].mirageNexus.name)} were sent to the Void.`} Summon the set Mirage ${esc(CARDS[m.id].name)} (paying its cost)?`, cards: cardIds([m]), buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key)) return;
  p.mirage = null; m.mirage = false; p.hand.push(m);
  if (await summonPaid(p, m)) { log(`${CARDS[m.id].name}: the set Mirage is summoned.`); return; }
  removeFrom(p.hand, m); m.mirage = true; p.mirage = m;      // could not be paid: it stays set
}

/* v554 DESTROY_OWN_ALL {besides, nexus}: "Besides this Spirit, destroy all your Spirits and Nexuses" (P16-16). */
Object.assign(FX_ACTIONS, {
  DESTROY_OWN_ALL: { chk: a => a.besides === true && a.nexus === true && Object.keys(a).every(k => ['do', 'if', 'besides', 'nexus'].includes(k)),
    txt: () => 'besides this Spirit, destroy all your Spirits and Nexuses', can: () => true,
    run: async (c, a) => {
      for (const s of c.p.spirits.filter(x => x !== c.src && spiritReach(c.p, x, c))) removeSpirit(c.p, s, 'destroyed', false);
      for (const n of c.p.nexus.slice()) removeNexus(c.p, n, 'destroyed');
      checkDepletion(c.p); log(`${CARDS[c.src.id].name}: ${poss(c.p)} other Spirits and Nexuses are destroyed.`); io.view({ type: 'board' });
    } } });

/* v555 EXTRA_SYMBOL {replace:true}: "change this Spirit's symbols to N <colour> symbols" while `if` holds (PB17-X02): the printed symbols are dropped, the N extras stay (extraSymbolsOf). */
function symReplaced(p, i) {
  if (!G || !fieldList(p).includes(i)) return false;
  const L = lvNo(i), opp = G.p[other(p.key)];
  return fxEntries(i).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'EXTRA_SYMBOL' && e.replace === true && !(e.lv && !e.lv.includes(L)) && fxIf(p, opp, e.if, { selfInst: i }));
}

/* v556 BOUNCE_PER_SYMCOLOR: "for each colour of your symbols, return 1 opposing Spirit/Ultimate to the Hand" (SD32-X01); trashCoresIf:'soulPaid' = with (Soul Core) used for the summon cost the returned Spirits' cores go to the Trash instead. */
Object.assign(FX_ACTIONS, {
  BOUNCE_PER_SYMCOLOR: { chk: a => (a.trashCoresIf == null || a.trashCoresIf === 'soulPaid') && Object.keys(a).every(k => ['do', 'if', 'trashCoresIf'].includes(k)),
    txt: () => 'for each colour of your symbols, return 1 opposing Spirit to the Hand', can: () => true,
    run: async (c, a) => {
      const n = COLORS.filter(k => (symbolsOn(c.p)[k] || 0) >= 1).length, got = [], trash = a.trashCoresIf === 'soulPaid' && !!c.src.soulPaid;
      for (let j = 0; j < n; j++) {
        const rest = c.opp.spirits.filter(t => !got.includes(t) && !fxImmune(c.opp, t)); if (!rest.length) break;
        const t = await fxPickTarget(c, rest, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit to return (${j + 1}/${n}).`); if (!t) break;
        got.push(t);
      }
      for (const t of got) {
        if (trash) { c.opp.trashCores.n += t.cores; t.cores = 0; if (t.soul) { t.soul = false; c.opp.trashCores.soul = true; } }
        bounceCard(c.opp, t, 'hand');
      }
      if (!got.length) c.ctx.did = false; checkDepletion(c.opp); io.view({ type: 'board' });
    } } });

/* v557 OPP_SPIRITS_CORES_TRASH {spirits, cores, lifeIf}: "put N cores each from M opposing Spirits to the opposing Trash"; with `lifeIf` (a condition) true, for each Spirit removed (depleted) by it send 1 opposing Life core to the opposing Reserve (SJ15-20). */
Object.assign(FX_ACTIONS, {
  OPP_SPIRITS_CORES_TRASH: { chk: a => Number.isInteger(a.spirits) && a.spirits >= 1 && a.spirits <= 3 && Number.isInteger(a.cores) && a.cores >= 1 && a.cores <= 3 && Object.keys(a).every(k => ['do', 'if', 'spirits', 'cores', 'lifeIf'].includes(k)),
    txt: a => `put ${a.cores} cores each from ${a.spirits} opposing Spirits to the opposing Trash`,
    can: c => c.opp.spirits.some(t => totalCores(t) > 0 && !fxImmune(c.opp, t)),
    run: async (c, a) => {
      const hit = [];
      for (let j = 0; j < a.spirits; j++) {
        const L = c.opp.spirits.filter(t => totalCores(t) > 0 && !hit.includes(t) && !fxImmune(c.opp, t)); if (!L.length) break;
        const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_pn(c))}</b><br>Tap an opposing Spirit (${j + 1}/${a.spirits}).`);
        if (!t) break;
        hit.push(t); const m = await takeFx(c.opp, t, a.cores, 'trash'); if (!m) continue;
        log(`${_pn(c)}: ${m} core${m === 1 ? '' : 's'} from ${poss(c.opp)} ${CARDS[t.id].name} go to the Trash.`);
      }
      if (!hit.length) { c.ctx.did = false; return; }
      checkDepletion(c.opp);
      const gone = hit.filter(t => !c.opp.spirits.includes(t)).length;
      if (gone && a.lifeIf && fxIf(c.p, c.opp, a.lifeIf, { selfInst: c.src })) {
        const m = await lifeGuardFx(c.opp, Math.min(gone, c.opp.life), gone);
        if (m) { await lifeTakeAsk(c.opp, m, 'reserve'); log(`${_pn(c)}: ${m} opposing Life moves to the opposing Reserve.`); }
        if (c.opp.life <= 0) { win(c.p.key, `${poss(c.opp)} Life reached 0`); return; }
        if (m) await maybeBurst(c.opp, 'LIFE_DECREASE', {});
      }
      io.view({ type: 'board' });
    } } });

/* v558 REFRESH_PER_SYMCOLOR: "for each colour of your symbols, refresh a Spirit you control" (SD32-007 Burst). */
Object.assign(FX_ACTIONS, {
  REFRESH_PER_SYMCOLOR: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)),
    txt: () => 'for each colour of your symbols, refresh a Spirit you control', can: c => c.p.spirits.some(s => s.exhausted),
    run: async (c, a) => {
      const n = COLORS.filter(k => (symbolsOn(c.p)[k] || 0) >= 1).length; let done = 0;
      for (let j = 0; j < n; j++) {
        const L = c.p.spirits.filter(s => s.exhausted); if (!L.length) break;
        const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap your exhausted Spirit to refresh (${j + 1}/${n}).`);
        if (!t) break;
        t.exhausted = false; done++; log(`${CARDS[t.id].name} is refreshed.`);
      }
      if (!done) c.ctx.did = false; io.view({ type: 'board' });
    } } });

/* v560 DISCARD_DOWN_TO {n}: "discard cards from your Hand until your Hand is n or less" (BS72-074; you choose, the CPU throws away the cheapest). */
Object.assign(FX_ACTIONS, {
  DISCARD_DOWN_TO: { chk: a => Number.isInteger(a.n) && a.n >= 0 && a.n <= 5 && Object.keys(a).every(k => ['do', 'n', 'if'].includes(k)),
    txt: a => `discard cards from your Hand until it is ${a.n} or less`, can: () => true,
    run: async (c, a) => {
      const out = [];
      while (c.p.hand.length > a.n) {
        const L = c.p.hand.slice();
        const d = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, `Choose a card to discard (Hand must be ${a.n} or less).`, false);
        removeFrom(c.p.hand, d); c.p.trash.push(d); out.push(d);
        log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'discards' : 'discard'} ${CARDS[d.id].name}.`);
      }
      if (!out.length) { c.ctx.did = false; return; }
      await sentToTrashFx(c, out, 'hand'); io.view({ type: 'board' });
    } } });

/* v561 OPP_HAND_DISCARD_LOOK {n}: "look at the entire opposing Hand, and discard n cards from among them" (you choose; BS71-NX03). Cards the opposing Hand is unaffected for stay out. */
Object.assign(FX_ACTIONS, {
  OPP_HAND_DISCARD_LOOK: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && Object.keys(a).every(k => ['do', 'n', 'if'].includes(k)),
    txt: a => `look at the entire opposing Hand and discard ${a.n} card${a.n === 1 ? '' : 's'} from among them`, can: c => c.opp.hand.length > 0,
    run: async (c, a) => {
      const o = c.opp; let k = 0;
      for (let j = 0; j < a.n; j++) {
        const L = o.hand.filter(x => !handSafe(x, o, c) && (!a.match || fxMatch(CARDS[x.id], a.match, x))); if (!L.length) break;
        const d = c.p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, `Look at the opposing Hand and choose a card to discard (${j + 1}/${a.n}).`, false);
        removeFrom(o.hand, d); o.trash.push(d); k++;
        log(`${_pn(c)}: ${poss(o)} ${CARDS[d.id].name} is discarded from the Hand.`);
        await handDiscardedFx(o, d);
      }
      if (!k) c.ctx.did = false; io.view({ type: 'board' });
    } } });

/* v562 SUMMON_DISCARDED {match}: "when a <X> card in your Hand would be discarded by your effect, you can summon it instead" (P25-01). Fired from OWN_DISCARD (the discard already happened):
   the first matching card of ctx.discarded still in the Trash is summoned (Braves as a Spirit, Lv1) without paying the cost. A human may decline. */
Object.assign(FX_ACTIONS, {
  SUMMON_DISCARDED: { chk: a => !!a.match && typeof a.match === 'object' && Object.keys(a).every(k => ['do', 'match', 'if', 'any'].includes(k)) && (a.any == null || a.any === true),      // any: "summon any number of ..."
    txt: () => 'summon a matching card that your effect discarded from the Hand instead of leaving it in the Trash', can: c => (c.ctx.discarded || []).length > 0,
    run: async (c, a) => {
      c.ctx.did = false;
      const L = (c.ctx.discarded || []).filter(x => c.p.trash.includes(x) && !(c.ctx.sumDone || []).includes(x) && fxMatch(CARDS[x.id], a.match) && (CARDS[x.id].type === 'Brave' ? canPlaceBraveFree(c.p, x) : canPlaceFree(c.p, x)));
      if (!L.length) return;
      const t = c.p.cpu || L.length === 1 ? L[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, 'Choose the discarded card to summon instead.', false);
      if (!t) return;
      if (!c.p.cpu && !(await ask({ title: `✨ ${_pn(c)}`, peek: true, html: `Summon ${esc(CARDS[t.id].name)} instead of leaving it in the Trash?`, buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, c.p.key))) return;
      c.ctx.sumDone = (c.ctx.sumDone || []).concat(t);      // each card once, also when it is depleted at once
      if (await summonFree(c.p, t)) { if (a.any && !G.over) await FX_ACTIONS.SUMMON_DISCARDED.run(c, a); c.ctx.did = true; }
    } } });

/* v563 BURST_SPIRIT_PUNISH {}: "look at the contents of an opposing Burst, and if it's a Spirit card, discard it, and send an opposing Life to the Reserve" (BS71-059). A Burst that is safe from this effect is neither looked at nor discarded. */
Object.assign(FX_ACTIONS, {
  BURST_SPIRIT_PUNISH: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => "look at the opposing Burst; if it's a Spirit card, discard it and send an opposing Life to the Reserve",
    can: c => !!c.opp.burst,
    run: async c => {
      c.ctx.did = false; const b = c.opp.burst; if (!b || burstSetSafe(c.opp)) return;
      log(`${_pn(c)}: the opposing Burst is looked at (${CARDS[b.id].name}).`);
      if (CARDS[b.id].type !== 'Spirit') return;
      if (!burstSetSafe(c.opp, true)) {      // a set card that can't be discarded stays; the Life part still happens
        if (await burstOnDiscard(c.opp, b)) return;
        c.opp.burst = null; b.mirage = false; c.opp.trash.push(b); log(`${_pn(c)}: the opposing Burst is discarded.`); c.ctx.did = true;
      }
      await FX_ACTIONS.LIFE_TO_RESERVE.run(c, { do: 'LIFE_TO_RESERVE', n: 1 });
    } } });

/* v572 (Lane K) REBIRTH_FLIP {ask, lifeTrashSym, countLe}: Rebirth, "you can flip this card" (the flip itself is rebirthFlip in 03b-rebirth.js).
   ask: you can (the human is asked, the CPU always flips). lifeTrashSym N: when you have N or more symbol colours, also send an opposing Life to the Trash ("instead, you can flip it, sending an opposing Life to the Trash":
   the flip happens either way, the Life only with the colours). countLe N: only while you have N or fewer counters ("Six Heaven Rebirth: 5 or less Counters"). After the flip the owner gets Count +1 (one core from the Void becomes a counter, fires COUNTER_UP) and the back face's (When Reborn) effects fire. Not enforced: "only one Rebirth can be used at a time". */
/* v671 "only one Rebirth can be used at a time": one flip per player for one event (all "when ... attacks" conditions of one attack are one event). `ask` marks the Rebirth condition; "flip this Spirit" as an effect (BS73-026 Flash) is not limited. */
const RB_ATK = new Set(['ATTACKS', 'ALLY_ATTACKS']);
const rbKey = p => `${G.turnNo}:${G.battleNo}:${p.key}`;
const rebirthUsed = c => (c.ctx && c.ctx.rbDone === c.p.key) || (RB_ATK.has(c.trg) && G.battleNo > 0 && G.rbAtk === rbKey(c.p));
FX_ACTIONS.REBIRTH_FLIP = { chk: a => (a.ask == null || a.ask === true) && (a.lifeTrashSym == null || (Number.isInteger(a.lifeTrashSym) && a.lifeTrashSym >= 2 && a.lifeTrashSym <= 6)) && (a.countLe == null || (Number.isInteger(a.countLe) && a.countLe >= 0 && a.countLe <= 30)) && (a.coresGe == null || (Number.isInteger(a.coresGe) && a.coresGe >= 1 && a.coresGe <= 9)) && (a.trimLv1 == null || a.trimLv1 === true) && (a.toVoid == null || a.toVoid === true) && Object.keys(a).every(k => ['do', 'if', 'cost', 'ask', 'lifeTrashSym', 'countLe', 'coresGe', 'trimLv1', 'toVoid'].includes(k)),
  txt: a => `${a.ask ? 'you can ' : ''}flip this card (Rebirth${a.coresGe != null ? ' with ' + a.coresGe + '+ cores' : ''}${a.countLe != null ? ': ' + a.countLe + ' or fewer counters' : ''})${a.lifeTrashSym ? `; with ${a.lifeTrashSym} or more symbol colours, also send an opposing Life to the Trash` : ''}`,
  can: (c, a) => !!c.src && !!rebirthTarget(c.src) && !(a && a.ask && rebirthUsed(c)) && (a == null || a.countLe == null || c.p.count <= a.countLe) && (a == null || a.coresGe == null || c.src.cores >= a.coresGe) && (c.p.spirits.includes(c.src) || c.p.nexus.includes(c.src)),
  run: async (c, a) => {
    if (!FX_ACTIONS.REBIRTH_FLIP.can(c, a)) { c.ctx.did = false; return; }
    if (a.ask && !c.p.cpu) {
      const yes = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `Flip this card (Rebirth) to ${esc(CARDS[CARDS[c.src.id].rebirthTo].name)}?`, buttons: [{ label: 'Flip', cls: 'primary', value: 1 }, { label: 'Skip', cls: 'cancel', value: 0 }] }, c.p.key);
      if (!yes) { c.ctx.did = false; return; }
    }
    const src = c.src; if (!rebirthFlip(c.p, src)) { c.ctx.did = false; return; }
    if (a.toVoid && src.cores) { c.p.void += src.cores; src.cores = 0; }
    if (a.trimLv1) { const k = CARDS[src.id].levels[0].cores, x = src.cores - k; if (x > 0) { src.cores = k; c.p.void += x; log(`${CARDS[src.id].name}: ${x} cores on it are sent to the Void (Rebirth).`); } }      // v582 "send the cores on it to the Void so the number equals the Reborn Spirit's LV1 cost"
    if (a.lifeTrashSym && fxIf(c.p, c.opp, { symColorsGe: a.lifeTrashSym }, { selfInst: src }) && FX_ACTIONS.OPP_LIFE_TO_TRASH) await FX_ACTIONS.OPP_LIFE_TO_TRASH.run({ p: c.p, opp: c.opp, src, ctx: { did: true } }, { do: 'OPP_LIFE_TO_TRASH', n: 1 });
    if (a.ask) { if (c.ctx) c.ctx.rbDone = c.p.key; if (RB_ATK.has(c.trg)) G.rbAtk = rbKey(c.p); }
    await rebirthJoin(c.p, src); c.ctx.did = true; await rebirthAfter(c.p, src);
  } };
STATIC_FLAGS.push('REBIRTH_ON_LEAVE');      // v573 "when it would leave the Field due to an opposing effect, you can flip (and deploy) it": Nexus -> Spirit and Return to Prime (rebirthLeave, 03b)
/** after a flip: Count +1 (one core from the Void becomes a counter) and the back face's (When Reborn) effects */
async function rebirthAfter(p, src) {
  { takeFromVoid(p, 1); p.count += 1; log(`${CARDS[src.id].name}: counter +1 (Count +1).`); await counterBurst(p); await fireFx(p, 'COUNTER_UP', null, { by: src }); }
  if (!G.over) await fireFx(p, 'REBORN', src, {}); if (!G.over && fieldList(p).includes(src)) await fireFx(p, 'ALLY_REBORN', null, { subject: src });
}
/* v573 DESTROY_OPP_GW_NEXUS {n, notFamily}: "destroy N opposing non-<family> Grandwalker Nexuses" (Six Heaven Rush 5, SD57-006B). Not a target: the strongest (most cores) go first when there are more than N. */
FX_ACTIONS.DESTROY_OPP_GW_NEXUS = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && (a.notFamily == null || (typeof a.notFamily === 'string' && !!a.notFamily)) && Object.keys(a).every(k => ['do', 'if', 'n', 'notFamily'].includes(k)),
  txt: a => `destroy ${a.n} opposing ${a.notFamily ? 'non-"' + a.notFamily + '" family ' : ''}Grandwalker Nexuses`,
  cands: (c, a) => c.opp.nexus.filter(n => isGW(n) && !(a.notFamily && (CARDS[n.id].families || []).includes(a.notFamily)) && !fxImmune(c.opp, n)).sort((x, y) => y.cores - x.cores),
  can: (c, a) => FX_ACTIONS.DESTROY_OPP_GW_NEXUS.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.DESTROY_OPP_GW_NEXUS.cands(c, a).slice(0, a.n); c.ctx.did = false;
    for (const n of L) { log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[n.id].name} is destroyed.`); removeNexus(c.opp, n, 'destroyed'); c.ctx.did = true; }
    io.view({ type: 'board' });
  } };

/* v574 SD57-X02 Tenma-Kagemusha (card field targetSummon {family}): when an opposing effect picks one of the owner's <family> Spirits as its target (fxPickTarget, in 02a, is the one pick point and calls this), the owner may summon this card from the Hand (cost paid), then EITHER the target becomes this Spirit only, OR the effect's "opposing" becomes "your": its remaining actions hit the effect user's own side (c.opp = c.p) and the owner chooses the target. Once per effect. Shortcut: the new target is not re-checked against the action's own filters. */
async function fxPickRaw(c, cands, text) {
  if (!cands.length) return null;
  if (c.p.cpu) return cands.slice().sort((a, b) => (bpOf(b) - bpOf(a)) || (b.cores - a.cores))[0];
  if (cands.length === 1) return cands[0];
  const uid = await pickFromField({ text, uids: cands.map(t => t.uid) }, c.p.key);
  return cands.find(t => t.uid === uid) || cands[0];
}
let tenmaRedirect = async function (c, t) {
  const owner = G.p[other(c.p.key)];
  if (G.over || c.opp !== owner || !owner.spirits.includes(t)) return t;
  const fams = CARDS[t.id].families || [];
  for (const h of owner.hand.slice()) {
    const k = CARDS[h.id]; if (!k.targetSummon || (k.targetSummon.any ? false : k.targetSummon.soul ? !t.soul : !fams.includes(k.targetSummon.family)) || !summonOK(owner, k) || !canPlacePaid(owner, h)) continue;
    if (!owner.cpu && !await ask({ title: `✨ ${k.name}`, peek: true, html: `${esc(CARDS[t.id].name)} is targeted by an opposing effect. Summon ${esc(k.name)} from your Hand (paying its cost)?`, cards: cardIds([h]), buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, owner.key)) continue;
    c.ctx.tenmaDone = true;
    log(`${k.name}: summoned from the Hand as ${CARDS[t.id].name} is targeted.`);
    await summonPaid(owner, h);
    if (!owner.spirits.includes(h)) return t;
    const mode = owner.cpu || k.targetSummon.soul || k.targetSummon.any ? 'target' : await ask({ title: `✨ ${k.name}`, html: 'Choose how the effect changes.', buttons: [{ label: 'Target this Spirit only', cls: 'primary', value: 'target' }, { label: 'Opposing becomes yours (you choose)', value: 'you' }] }, owner.key);
    if (mode !== 'you' || !c.p.spirits.length) { log(`${k.name}: the effect now targets ${k.name} only.`); return h; }
    c.opp = c.p; const own = c.p.spirits.slice();
    log(`${k.name}: the effect now affects ${poss(c.p)} own Spirits, ${poss(owner)} chooses.`);
    if (owner.cpu) return own.sort((a, b) => bpOf(b) - bpOf(a))[0];
    const uid = await pickFromField({ text: `✨ <b>${esc(k.name)}</b><br>Choose the target among the effect user's Spirits.`, uids: own.map(x => x.uid) }, owner.key);
    return own.find(x => x.uid === uid) || own[0];
  }
  return t;
}

/* v575 BS71-CX03 Contract Field.
   VOID_TO_BRAVE_SPIRIT {family}: "put a core from the Void to any <family> family Brave Spirit you control" (a Spirit that carries a Brave, the Spirit or the Brave being of the family).
   NO_BURST_TYPE_BATTLE: "target a card type; during this battle the opponent can't activate Burst effects of that card type" (G.noBurstType, cleared with the battle, read in maybeBurst1 and the manual Burst check). */
const BURST_TYPES = ['Spirit', 'Magic', 'Nexus', 'Brave', 'Ultimate'];
FX_ACTIONS.VOID_TO_BRAVE_SPIRIT = { chk: a => typeof a.family === 'string' && !!a.family && Object.keys(a).every(k => ['do', 'if', 'family'].includes(k)),
  txt: a => `put a core from the Void to a "${a.family}" family Brave Spirit you control`,
  cands: (c, a) => c.p.spirits.filter(s => s.brave && ((CARDS[s.id].families || []).includes(a.family) || (CARDS[s.brave.id].families || []).includes(a.family))),
  can: (c, a) => FX_ACTIONS.VOID_TO_BRAVE_SPIRIT.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.VOID_TO_BRAVE_SPIRIT.cands(c, a); c.ctx.did = false; if (!L.length) return;
    const t = L.length === 1 || c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the "${esc(a.family)}" Brave Spirit that gets a core from the Void.`);
    if (!t) return;
    const k = takeFromVoid(c.p, 1); t.cores += k; c.ctx.did = k > 0; log(`${CARDS[c.src.id].name}: ${k} core from the Void to ${CARDS[t.id].name}.`); io.view({ type: 'board' });
  } };
FX_ACTIONS.NO_BURST_TYPE_BATTLE = { chk: a => Object.keys(a).every(k => ['do', 'if', 'type'].includes(k)) && (a.type == null || BURST_TYPES.includes(a.type)),      // v637 type: the card type is printed ("Burst effects of Spirit cards")
  txt: a => a.type ? `during this battle, the opponent can't activate Burst effects of ${a.type} cards` : "choose a card type; during this battle, the opponent can't activate Burst effects of that card type",
  can: () => !!G && !!G.attacker,
  run: async (c, a) => {
    let ty = a.type;
    if (ty) { /* printed */ } else if (c.p.cpu) { const n = {}; for (const b of c.opp.hand.concat(c.opp.burst ? [c.opp.burst] : [])) { const t = CARDS[b.id].type; n[t] = (n[t] || 0) + 1; } ty = c.opp.burst ? CARDS[c.opp.burst.id].type : (BURST_TYPES.slice().sort((x, y) => (n[y] || 0) - (n[x] || 0))[0]); }
    else ty = await ask({ title: `✨ ${CARDS[c.src.id].name}`, html: "Choose a card type: the opponent can't activate Burst effects of that type this battle.", buttons: BURST_TYPES.map(t => ({ label: t, cls: 'primary', value: t })) }, c.p.key);
    if (!ty) return; G.noBurstType = { key: c.opp.key, type: ty }; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${ty} Burst effects cannot be activated during this battle.`);
  } };

/* v577 STATIC TRASH_LOCK (BS71-072 Nuadha's Bulwark Temple): while a Nexus with the flag is on a Field at an active level, a card in EITHER Trash whose
   families miss every exceptFamily entry is unaffected by other effects (trashSafe, 02k) and its effects can't be used (fxEntries, 02a).
   bySrc = the source of the acting effect: the locking Nexus itself is exempt ("other than this one"). Reads CARDS directly so it never recurses into fxEntries. */
function trashLocked(f, bySrc) {
  if (!G || !f || !f.id || !CARDS[f.id]) return false;
  const fam = CARDS[f.id].families || [];
  if (!G.p.player.trash.includes(f) && !G.p.opponent.trash.includes(f)) return false;
  for (const side of [G.p.player, G.p.opponent]) for (const src of fieldList(side)) {
    if (src === bySrc || !CARDS[src.id]) continue;
    for (const e of (CARDS[src.id].effects || [])) {
      if (e.trigger !== 'STATIC' || e.flag !== 'TRASH_LOCK' || (e.lv && !e.lv.includes(lvNo(src)))) continue;
      if (!e.exceptFamily.some(x => fam.includes(x))) return true;
    }
  }
  return false;
}
