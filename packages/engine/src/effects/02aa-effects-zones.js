/* v589 split from 02a-effects-base.js (60 KB part limit): Soul State and bounce helpers (function declarations, hoisted in the joined script). */
/* ---- Soul State / Void helpers (v0.13) ---- */
function toSoulState(p, inst) {                       // any zone (Hand, Trash, Deck, revealed, field) -> Soul State
  if (p.spirits.includes(inst) || p.nexus.includes(inst)) {
    removeFrom(p.spirits, inst); removeFrom(p.nexus, inst);
    releaseCores(p, inst);
    for (const u of inst.under) { u.under = []; p.trash.push(u); }
    inst.under = []; shedBrave(p, inst, p.trash);
    if (inst.token) { tokenHome(p, inst); log(`${poss(p)} ${CARDS[inst.id].name} Token returns to the Token supply.`); return false; }
  } else if (![p.hand, p.trash, p.standby, p.deck, p.revealed, p.soulState].some(z => removeFrom(z, inst))) return false;
  inst.cores = 0; inst.soul = false; inst.exhausted = false; inst.heavy = false; inst.noAB = false; inst.bpMod = 0; inst.mirage = false; inst.inSoulState = true;
  p.soulState.push(inst); soulEnterHook(p, inst);
  log(`${poss(p)} ${CARDS[inst.id].name} enters Soul State.`);
  return true;
}
async function chooseCard(c, L, title, text, optional) {
  if (!L.length) return null;
  if (c.p.cpu) return L.slice().sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost)[0];
  const ids = Array.from(new Set(L.map(x => x.id)));
  /** @type {AskButton[]} */
  const buttons = ids.map(i => ({ label: CARDS[i].name, value: i }));
  if (optional) buttons.push({ label: 'Skip', cls: 'cancel', value: null });
  const id = await ask({ title, peek: true, wide: true, html: text, cards: cardIds(ids), buttons }, c.p.key);
  if (id == null) return optional ? null : L[0];
  return L.find(x => x.id === id) || L[0];
}
function bounceCard(owner, t, to) {                   // return a field card to the Hand or the bottom of the Deck (cores go to the Reserve)
  const wasSpirit = owner.spirits.includes(t); if (wasSpirit) t.lostLv = lvIndex(t);
  if (wasSpirit && G && G.fxBy && G.fxBy !== owner.key && (flagActive(owner, 'REMAIN_RETURN', t) || leaveHook(owner, t, 'returned', false))) { t.exhausted = true; log(`${CARDS[t.id].name} remains on the Field, exhausted.`); return; }      // v404
  if (!removeFrom(owner.spirits, t)) removeFrom(owner.nexus, t);
  fxLeft(owner, 'returned');
  if (!wasSpirit && CARDS[t.id].type === 'Nexus') nexusLeft(owner, t);
  if (wasSpirit && G && G.fxBy && G.fxBy !== owner.key) { t.noFx = bounceLocked(owner); leaveEvent(owner, t, true, true); delete t.noFx; }   // v0.73 LEAVES: returned by an opposing effect
  releaseCores(owner, t);
  t.cores = 0; t.soul = false; t.exhausted = false; t.heavy = false; t.noAB = false; t.bpMod = 0; t.viaFC = false; t.viaHS = false; t.legacyN = 0; t.viaFx = false;
  for (const u of t.under) { u.under = []; owner.trash.push(u); }
  t.under = [];
  if (t.token) { shedBrave(owner, t, to === 'deckBottom' || to === 'deckTop' ? owner.deck : owner.hand); tokenHome(owner, t); log(`${poss(owner)} ${CARDS[t.id].name} Token returns to the Token supply.`); return; }
  if (to === 'deckBottom') owner.deck.push(t); else if (to === 'deckTop') owner.deck.unshift(t); else if (to !== 'mirage') owner.hand.push(t);      // v393 deckTop
  shedBrave(owner, t, to === 'deckBottom' || to === 'deckTop' ? owner.deck : owner.hand);
  if (to === 'mirage') return;      // SELF_TO_MIRAGE: the caller sets it
  if (wasSpirit && to !== 'deckBottom' && to !== 'deckTop') ownReturned(owner, t);
  log(`${poss(owner)} ${CARDS[t.id].name} returns to the ${to === 'deckBottom' ? 'bottom of the Deck' : to === 'deckTop' ? 'top of the Deck' : 'Hand'}.`);
}
/* The Spirit leaves the Field: its Brave goes to the same place, or stays as a Spirit when cores for its Lv1 are moved onto it (manual p. 36, "When a Brave Spirit Leaves the Field").
   House reading (no prompt; every caller is synchronous): the Brave stays whenever the Reserve alone pays its Lv1 cores, for both players;
   it stays refreshed, and in a battle it continues the attack/block (successor(), About Braves Q3, manual p. 69).
   PF8 S5 (BRAVE-LEAVE, rules revision G.cpuRev 3): a human player is asked afterwards at the next event flush (BRAVE_STAY, braveStayOffer) whether to
   keep it or let it go to the zone the Spirit went to; the CPU keeps it. shortcut: the choice comes after the leave, not inside it (every leave path is
   synchronous), so an effect that resolves in between sees the Brave on the Field; move it into the leave path if a card ever depends on that. */
/* "During Brave (When Destroyed / leaves the Field)": the Brave is taken off before the event is answered, so its effects are remembered on the Spirit (BS21-057, BSC49-058) */
const deadFx = s => { const k = s.brave && CARDS[s.brave.id], L = k ? (k.effects || []).filter(e => e.braved && (e.trigger === 'DESTROYED' || e.trigger === 'LEAVES') && (!e.braveSide || e.braveSide === s.braveSide)) : [];
  s.deadBrave = L.length ? L : null; return L; };
function shedBrave(p, s, zone) {
  const b = s.brave; if (!b) return; s.brave = null;
  if (isImagine(b) && braveHosts(p, b).length) { log(`${CARDS[b.id].name} stays combined with the other side.`); return; }      // Imagine Brave Q14: it can't follow this side or take Spirit form
  const k = CARDS[b.id], need = k.levels && k.levels.length ? minCores(k, p) : -1;
  if (need >= 0 && CARDS[s.id].type === 'Spirit' && p.reserve.n >= need && G && !G.over) {
    p.reserve.n -= need; b.cores = need; b.soul = false; b.exhausted = false; p.spirits.push(b);
    if (!((G.attacker === s && (k.families || []).includes('Imagine')) || (G.blocker === s && isImagine(b)))) { s.keptBrave = { b, n: G.battleNo }; if (G.attacker === s) G.attacker = b; if (G.blocker === s) G.blocker = b; }      // About Braves Q3: an Imagine Brave does not continue the attack
    log(`${k.name} stays on the Field as a Spirit (${need} core${need === 1 ? '' : 's'} from the Reserve).`);
    const zn = ['trash', 'hand', 'deck', 'removed', 'soulState'].find(n => p[n] === zone);
    if (!p.cpu && G.cpuRev >= 3 && G.evQ && zn) G.evQ.push({ type: 'BRAVE_STAY', key: p.key, inst: b, zone: zn });
    return;
  }
  zone.push(b); log(`${CARDS[b.id].name} leaves the Field with it.`);
}
/* BRAVE-LEAVE: the human keeps the Brave that stayed, or lets it go to the Spirit's zone (its cores back to the Reserve). Not while it fights. */
async function braveStayOffer(p, b, zn) {
  if (!G || G.over || !p.spirits.includes(b)) return;
  if (G.attacker === b || G.blocker === b) { (G.braveLater = G.braveLater || []).push({ key: p.key, inst: b, zone: zn }); return; }      // asked when the battle ends (doBattle)
  const k = CARDS[b.id], where = zn === 'soulState' ? 'Soul State' : zn === 'deck' ? 'Deck' : zn[0].toUpperCase() + zn.slice(1);
  const keep = await ask({ title: `⚔ ${k.name}`, peek: true, html: `${esc(k.name)} stayed on the Field as a Spirit with ${b.cores} core${b.cores === 1 ? '' : 's'} from your Reserve. Keep it, or let it go to the ${where} (its cores return to the Reserve)?`, cards: cardIds([b]),
    buttons: [{ label: 'Keep it', cls: 'primary', value: true }, { label: 'Let it go', cls: 'cancel', value: false }] }, p.key);
  if (keep || !p.spirits.includes(b)) return;
  removeFrom(p.spirits, b); p.reserve.n += b.cores; b.cores = 0; b.exhausted = false; p[zn].push(b);
  log(`${k.name} leaves the Field (${where}).`); io.view({ type: 'board' });
}
/* PF5 match underName (02a fxMatch): the card has a card with one of these names under it (pre-advent / Advent Source) */
const underHas = (inst, names) => !!inst && (inst.under || []).some(u => [].concat(names).some(n => CARDS[u.id].name.toLowerCase().includes(n.toLowerCase())));
function releaseCores(p, i) {                          // official: a Grandwalker Nexus' cores go to the Void, other cards' cores to the Reserve
  if (isCountLv(CARDS[i.id])) { p.void += i.cores; if (i.cores) nexusVoided(p, i.uid); } else p.reserve.n += i.cores;
  if (i.soul) p.reserve.soul = true;
}
const nexusLeft = (p, n) => { nexusLeaves(p, n); if (nexusDeathHears(p)) evPush({ type: 'NEXUS_DIED', key: p.key, inst: n, left: true, byOppFx: !!G.fxBy && G.fxBy !== p.key }); };      // v671 heard by ALLY_NEXUS_DESTROYED entries with anyLeave
function removeNexus(p, n, why) {
  if (why === 'destroyed' && nexusShielded(p, n)) return;
  if (why === 'destroyed' && rebirthLeave(p, n)) return;
  if (!removeFrom(p.nexus, n)) return;
  if (why === 'destroyed') nexusLeaves(p, n); n.killedBy = G && G.fxSrc ? G.fxSrc.id : null;      // OPP_DESTROY_NO_FX bySrc
  if (why === 'destroyed') { n.lostLv = lvIndex(n); const o = !!G.fxBy && G.fxBy !== p.key; if (!n.noFx && G.evQ && (CARDS[n.id].effects || []).some(e => e.trigger === 'DESTROYED')) G.evQ.push({ type: 'DESTROYED', key: p.key, inst: n, byOpp: o, byOppFx: o }); }      // v608 a Nexus's own (When Destroyed)
  delete n.noFx; if (why !== 'destroyed') nexusLeft(p, n);
  if (why === 'destroyed' && nexusDeathHears(p)) evPush({ type: 'NEXUS_DIED', key: p.key, inst: n, byOppFx: !!G.fxBy && G.fxBy !== p.key });
  if (why === 'destroyed' && G.fxBy && G.fxBy !== p.key && !n.token && p.burst && ((CARDS[p.burst.id].burst || {}).types || []).includes('Nexus')) G.burstQ.push({ key: p.key, inst: n });
  releaseCores(p, n);
  n.cores = 0; n.soul = false; shedBrave(p, n, p.trash);
  if (n.token) tokenHome(p, n); else p.trash.push(n); log(`${poss(p)} ${CARDS[n.id].name} is ${why}.`);
}
/* Official Q&A (BS05-037, BS06-076, BS09-002, BS09-050, BS17-013, BSC16-013, ...): several cards destroyed, deployed, summoned or removed at the
   same time are ONE event, so a "when ... is destroyed" effect activates once. One action of an effect (and the BP comparison) is one wave: its
   events carry ctx.wv and each listening effect runs once per wave. e.each: "for each of them" (BS01-109, BSC42-078) still hears every card.
   shortcut: a mandatory effect takes the first card of the wave, upgrade to a choice when it matters which one. */
const WAVE_TRG = new Set(['ALLY_DIED', 'ALLY_LOST', 'OPP_DIED', 'SPIRIT_DIED', 'OPP_DESTROYED_FX', 'ALLY_NEXUS_DESTROYED', 'ALLY_LEAVES', 'ALLY_SUMMONED', 'OPP_SUMMONED', 'ALLY_SUMMON_FX', 'OPP_REMOVED']);
function newWave() { G.waveN = (G.waveN || 0) + 1; G.wave = G.waveN; }
function evPush(ev) { if (G.wave) ev.wv = G.wave; G.evQ.push(ev); }
/* "During this turn, +N BP for each X" follows the number of X all turn long (Q&A BS07-082, BS08-075): action field live:true.
   t null = every matching Spirit of the player, also one that arrives later. */
function liveBpAdd(c, a, t) {
  (G.liveBp = (G.liveBp || []).filter(x => x.t === G.turnNo)).push({ t: G.turnNo, by: c.p.key, uid: t && t.uid, match: a.match, src: c.src, so: c.spiritOnly, n: a.n, per: a.per });
  log(`Effect · ${CARDS[c.src.id].name}: ${t ? CARDS[t.id].name : 'the matching Spirits'} +${a.n * perCount(c.p, a.per, c.opp)} BP this turn.`);
}
function liveBp(i) {
  let n = 0; if (G && G.liveBp) for (const x of G.liveBp) if (x.t === G.turnNo && (x.uid ? x.uid === i.uid : G.p[x.by].spirits.includes(i) && (!x.match || fxMatch(CARDS[i.id], x.match, i)) && !notForUlt(x.src, i, x.so))) n += x.n * perCount(G.p[x.by], x.per, G.p[other(x.by)]);
  return n;
}
/* Symbols fixed as zero or lost by an effect: read by attackSymbols (Life) and fieldSymbols (cost reduction, symbol counts). symZeroBusy: the lock check may count symbols itself. */
let symZeroBusy = false;
function symZeroOn(i) {
  if (!G || symZeroBusy) return false;
  if (i.symZeroTurn === G.turnNo) return true;
  const o = G.p.player.spirits.includes(i) ? G.p.player : G.p.opponent.spirits.includes(i) ? G.p.opponent : null; if (!o) return false;
  symZeroBusy = true; try { return symZeroAllOn(o, i) || symZeroLocked(o, i); } finally { symZeroBusy = false; }
}
function symStrip(i, L) {
  if (!G || !L.length) return L; if (symZeroOn(i)) return [];
  if (symSetOn(i)) L = Array.from({ length: i.symSet.n }, (_, k) => i.symSet.color ? [i.symSet.color] : L[k % L.length]);      // SYMBOLS_SET: exactly n symbols
  const z = i.symZeroColor && i.symZeroColor.turn === G.turnNo ? L.findIndex(a => a.includes(i.symZeroColor.color)) : -1; if (z >= 0) L = L.filter((_, k) => k !== z);
  return i.symLoseTurn === G.turnNo ? L.slice(0, -1) : L;
}
