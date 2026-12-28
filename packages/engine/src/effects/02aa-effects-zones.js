/* v589 split from 02a-effects-base.js (60 KB part limit): Soul State and bounce helpers (function declarations, hoisted in the joined script). */
/* ---- Soul State / Void helpers (v0.13) ---- */
function toSoulState(p, inst) {                       // any zone (Hand, Trash, Deck, revealed, field) -> Soul State
  if (p.spirits.includes(inst) || p.nexus.includes(inst)) {
    removeFrom(p.spirits, inst); removeFrom(p.nexus, inst);
    releaseCores(p, inst);
    const fd = inst.fd; inst.fd = null; underLeave(p, inst, p.trash, false); inst.fd = fd; shedBrave(p, inst, p.trash);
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
  return whichCopy(c.p, L.filter(x => x.id === id), title) || L[0];
}
/* copies of one card on the Field that differ (cores, exhausted, Braves, ...): the player says which one */
const copyText = x => `Lv${lvNo(x)}${isSpiritForm(CARDS[x.id]) ? ' · ' + bpOf(x) + ' BP' : ''} · ${totalCores(x)} core${totalCores(x) === 1 ? '' : 's'}${x.soul ? ' with the Soul Core' : ''}${x.exhausted ? ' · exhausted' : ''}${x.brave ? ' · braved with ' + bravesOf(x).map(b => CARDS[b.id].name).join(', ') : ''}${x === G.attacker ? ' · attacking' : ''}`;
async function whichCopy(p, L, title) {
  const F = L.filter(x => fieldList(G.p.player).includes(x) || fieldList(G.p.opponent).includes(x)), T = [...new Set(F.map(copyText))];
  if (F.length < 2 || T.length < 2) return L[0];
  const v = await ask({ title, peek: true, html: `Which ${esc(CARDS[L[0].id].name)}?`, buttons: T.map((t, i) => ({ label: t, cls: 'primary', value: i })) }, p.key);
  return F.find(x => copyText(x) === T[v]) || L[0];
}
/* Leaving the Field (official Eternal manual, "Advent" and "Contract Cards"): the pre-advent cards go to the same place as the card above them; a Contract card that leaves
   because of the opponent (destroyed, depleted, returned, banished; Spirit, Ultimate or Nexus; also one under an Advent) may enter Soul State instead.
   shortcut: it enters Soul State at once and a human is asked at the next event flush (SOUL_STAY), as for a Brave that stays */
function soulInstead(p, i, zone, foe) {
  if (i.token || !CARDS[i.id].contract || !(foe || (G && G.leaveWhy === 'depleted' && G.fxBy === p.key && flagActive(p, 'SOUL_OWN_DEPLETED', i)))) return false;
  i.cores = 0; i.soul = false; i.exhausted = false; i.heavy = false; i.noAB = false; i.bpMod = 0; i.inSoulState = true; p.soulState.push(i); soulEnterHook(p, i);
  log(`${poss(p)} ${CARDS[i.id].name} enters Soul State.`);
  const zn = ['trash', 'hand', 'deck'].find(n => p[n] === zone); if (!p.cpu && G.evQ && zn) G.evQ.push({ type: 'SOUL_STAY', key: p.key, inst: i, zone: zn });
  return true;
}
function underLeave(p, i, zone, foe, top) { if (!(foe && !i.token && CARDS[i.id].contract)) fdDrop(p, i); for (const u of i.under || []) { if (p.spirits.some(s => s !== i && s.under.includes(u))) continue; u.under = []; if (soulInstead(p, u, zone, foe)) continue; fdDrop(p, u); if (top) zone.unshift(u); else zone.push(u); } i.under = []; }
async function soulStayOffer(p, i, zn) {
  if (!G || G.over || !p.soulState.includes(i)) return;
  const k = CARDS[i.id], where = zn[0].toUpperCase() + zn.slice(1);
  if (await ask({ title: `📜 ${k.name}`, peek: true, html: `${esc(k.name)} left the Field because of the opponent. Keep it in Soul State, or let it go to the ${where}?`, cards: cardIds([i]),
    buttons: [{ label: 'Soul State', cls: 'primary', value: true }, { label: `To the ${where}`, cls: 'cancel', value: false }] }, p.key) !== false) return;
  if (!removeFrom(p.soulState, i)) return;
  i.inSoulState = false; fdDrop(p, i); p[zn].push(i); log(`${k.name} goes to the ${where}.`); io.view({ type: 'board' });
}
let bounceCard = function (owner, t, to) {                   // return a field card to the Hand or the bottom of the Deck (cores go to the Reserve)
  const wasSpirit = owner.spirits.includes(t); if (wasSpirit) t.lostLv = lvIndex(t);
  if (wasSpirit && G && G.fxBy && G.fxBy !== owner.key && (flagActive(owner, 'REMAIN_RETURN', t) || leaveHook(owner, t, 'returned', false))) { t.exhausted = true; log(`${CARDS[t.id].name} remains on the Field, exhausted.`); return; }      // v404
  t.lostEx = t.exhausted; if (!removeFrom(owner.spirits, t)) removeFrom(owner.nexus, t);
  fxLeft(owner, 'returned');
  if (!wasSpirit && CARDS[t.id].type === 'Nexus') nexusLeft(owner, t);
  if (wasSpirit && G && G.fxBy && G.fxBy !== owner.key) { t.noFx = bounceLocked(owner) || fxOffNow(t); leaveEvent(owner, t, true, true); delete t.noFx; }   // v0.73 LEAVES: returned by an opposing effect
  releaseCores(owner, t);
  t.cores = 0; t.soul = false; t.exhausted = false; t.heavy = false; t.noAB = false; t.bpMod = 0; t.viaFC = false; t.viaHS = false; t.legacyN = 0; t.viaFx = false;
  const foe = !!G && !!G.fxBy && G.fxBy !== owner.key, dest = to === 'deckBottom' || to === 'deckTop' ? owner.deck : owner.hand;
  if (to !== 'mirage') underLeave(owner, t, dest, foe, to === 'deckTop');
  if (to !== 'mirage' && soulInstead(owner, t, dest, foe)) { shedBrave(owner, t, dest); return; }
  if (t.token) { shedBrave(owner, t, to === 'deckBottom' || to === 'deckTop' ? owner.deck : owner.hand); tokenHome(owner, t); log(`${poss(owner)} ${CARDS[t.id].name} Token returns to the Token supply.`); return; }
  if (to === 'deckBottom') owner.deck.push(t); else if (to === 'deckTop') owner.deck.unshift(t); else if (to !== 'mirage') owner.hand.push(t);      // v393 deckTop
  shedBrave(owner, t, to === 'deckBottom' || to === 'deckTop' ? owner.deck : owner.hand);
  if (to === 'mirage') return;      // SELF_TO_MIRAGE: the caller sets it
  if (wasSpirit && to !== 'deckBottom' && to !== 'deckTop') ownReturned(owner, t);
  log(`${poss(owner)} ${CARDS[t.id].name} returns to the ${to === 'deckBottom' ? 'bottom of the Deck' : to === 'deckTop' ? 'top of the Deck' : 'Hand'}.`);
}
/* The combined card leaves the Field (official manual, "When a Brave Spirit Leaves the Field"): its Brave goes to the same place, or stays as a Spirit when cores for its Lv1 are put on it; in a battle
   it continues the attack/block (successor(), About Braves Q3). The Brave stays at once and a human is asked at the next event flush (BRAVE_STAY); the CPU keeps it when its Reserve pays.
   shortcut: the choice comes after the leave, not inside it (every leave path is synchronous); move it into the leave path if a card ever depends on that. */
/* "During Brave (When Destroyed / leaves the Field)": the Brave is taken off before the event is answered, so its effects are remembered on the Spirit (BS21-057, BSC49-058) */
const deadFx = s => { const L = bravesOf(s).flatMap(b => (CARDS[b.id].effects || []).filter(e => e.braved && (e.trigger === 'DESTROYED' || e.trigger === 'LEAVES') && (!e.braveSide || e.braveSide === s.braveSide)));
  s.deadBrave = L.length ? L : null; return L; };
function shedBrave(p, s, zone) { for (const b of bravesOf(s)) shedOne(p, s, b, zone); s.brave = null; s.xb = undefined; s.leftOpp = false; }
/* the cores come from the Reserve, else from cards on the Field that can spare them (human only; put back when the Brave is let go) */
function stayCores(p, b, need) {
  b.from = []; let n = Math.min(need, p.reserve.n); p.reserve.n -= n;
  while (n < need) { const f = fieldList(p).filter(x => x !== b && freeCores(x) > 0 && spare(x) > 0).sort((x, y) => spare(y) - spare(x))[0]; f.cores--; b.from.push(f); n++; }
  b.cores = need; b.soul = false;
}
function shedOne(p, s, b, zone) {
  dropBrave(s, b);
  if (isImagine(b) && braveHosts(p, b).length) { log(`${CARDS[b.id].name} stays combined with the other side.`); return; }      // Imagine Brave Q14: it can't follow this side or take Spirit form
  const k = CARDS[b.id], need = !braveStuck && k.levels && k.levels.length ? minCores(k, p) : -1, have = p.reserve.n + (p.cpu ? 0 : fieldList(p).reduce((n, f) => n + Math.max(0, Math.min(freeCores(f), spare(f))), 0));
  if (need >= 0 && have >= need && G && !G.over) {
    stayCores(p, b, need); b.shedBy = s.leftOpp ? { fx: s.leftByFx } : null; b.exhausted = !!s.lostEx; b.how = 'apart'; p.spirits.push(b);      // it keeps the state of the combined card
    if (!((G.attacker === s && (k.families || []).includes('Imagine')) || (G.blocker === s && isImagine(b)))) { s.keptBrave = { b, n: G.battleNo }; if (G.attacker === s) G.attacker = b; if (G.blocker === s) G.blocker = b; }      // About Braves Q3: an Imagine Brave does not continue the attack
    log(`${k.name} stays on the Field as a Spirit (${need} core${need === 1 ? '' : 's'}).`);
    const zn = ['trash', 'hand', 'deck', 'removed', 'soulState'].find(n => p[n] === zone);
    if (!p.cpu && G.cpuRev >= 3 && G.evQ && zn) G.evQ.push({ type: 'BRAVE_STAY', key: p.key, inst: b, zone: zn });
    return;
  }
  zone.push(b); allyLeaves(p, b, s.leftOpp, s.leftByFx, true); log(`${CARDS[b.id].name} leaves the Field with it.`);
}
/* BRAVE-LEAVE: the human keeps the Brave that stayed, or lets it go to the Spirit's zone (its cores go back where they came from). Not while it fights. */
async function braveStayOffer(p, b, zn) {
  if (!G || G.over || !p.spirits.includes(b)) return;
  if (G.attacker === b || G.blocker === b) { (G.braveLater = G.braveLater || []).push({ key: p.key, inst: b, zone: zn }); return; }      // asked when the battle ends (doBattle)
  const k = CARDS[b.id], where = zn === 'soulState' ? 'Soul State' : zn === 'deck' ? 'Deck' : zn[0].toUpperCase() + zn.slice(1), F = (b.from || []).map(f => CARDS[f.id].name);
  const keep = await ask({ title: `⚔ ${k.name}`, peek: true, html: `${esc(k.name)} stayed on the Field as a Spirit with ${b.cores} core${b.cores === 1 ? '' : 's'}${F.length ? ` (from ${esc([...new Set(F)].join(', '))})` : ''}. Keep it, or let it go to the ${where} (its cores go back)?`, cards: cardIds([b]),
    buttons: [{ label: 'Keep it', cls: 'primary', value: true }, { label: 'Let it go', cls: 'cancel', value: false }] }, p.key);
  const back = b.from || []; b.from = undefined;
  if (keep || !p.spirits.includes(b)) return;
  removeFrom(p.spirits, b); for (const f of back) if (b.cores > 0 && fieldList(p).includes(f)) { f.cores++; b.cores--; }
  p.reserve.n += b.cores; b.cores = 0; b.exhausted = false; p[zn].push(b); if (b.shedBy) allyLeaves(p, b, true, b.shedBy.fx, true);
  log(`${k.name} leaves the Field (${where}).`); io.view({ type: 'board' });
}
/* PF5 match underName (02a fxMatch): the card has a card with one of these names under it (pre-advent / Advent Source) */
const underHas = (inst, names) => !!inst && (inst.under || []).some(u => [].concat(names).some(n => CARDS[u.id].name.toLowerCase().includes(n.toLowerCase())));
/* The Soul Core counts like any other core when an effect sends cores to the Reserve or the Trash, and the owner of the card names which cores go (official FAQ "Soul Core" Q3; never to the Void, Q2).
   a.noSoul: "a core, besides (Soul Core)" (Standard cards). fxCores = the cores the effect can reach; takeFx sends up to n of them and gives the number back. */
const fxCores = (t, a, dest) => (a && (a.noSoul || a.toVoid)) || dest === 'void' ? t.cores : totalCores(t);
async function takeFx(q, t, n, dest, a) {
  const m = Math.min(n, fxCores(t, a, dest), coreTakeCap(q, t, Infinity)); if (!(m > 0)) return 0;
  let soul = m > t.cores;
  if (!soul && !q.cpu && t.soul && fxCores(t, a, dest) > m) soul = await ask({ title: `💎 ${esc(CARDS[t.id].name)}`, peek: true, html: `${m} core${m === 1 ? '' : 's'} of this card go${m === 1 ? 'es' : ''} to the ${dest === 'trash' ? 'Trash' : 'Reserve'}. You choose which.`, cards: cardIds([t]),
    buttons: [{ label: 'Keep the Soul Core on it', cls: 'primary', value: 'n' }, { label: `Send the Soul Core${m > 1 ? ' and ' + (m - 1) + ' more' : ''}`, cls: 'blue', value: 's' }] }, q.key) === 's';
  const k = m - (soul ? 1 : 0), to = dest === 'trash' ? q.trashCores : q.reserve; coreEvN(q, t.uid, dest, k, soul); t.cores -= k;
  if (dest === 'void') q.void += k; else { to.n += k; if (soul) { t.soul = false; to.soul = true; } }
  return m;
}
const reserveToTrash = (q, n) => { const m = Math.min(n, q.reserve.n), soul = n > m && !!q.reserve.soul; coreEvN(q, 'reserve', 'trash', m, soul); q.reserve.n -= m; q.trashCores.n += m; if (soul) { q.reserve.soul = false; q.trashCores.soul = true; } return m + (soul ? 1 : 0); };      // the Soul Core goes last
function releaseCores(p, i) {                          // official: a Grandwalker Nexus' cores go to the Void, other cards' cores to the Reserve
  if (isGW(i)) { p.void += i.cores; if (i.cores) nexusVoided(p, i.uid); } else p.reserve.n += i.cores;
  if (i.soul) p.reserve.soul = true;
}
const nexusLeft = (p, n) => { nexusLeaves(p, n); if (nexusDeathHears(p)) evPush({ type: 'NEXUS_DIED', key: p.key, inst: n, left: true, byOppFx: !!G.fxBy && G.fxBy !== p.key }); };      // v671 heard by ALLY_NEXUS_DESTROYED entries with anyLeave
function removeNexus(p, n, why) {
  if (why === 'destroyed' && nexusShielded(p, n)) return;
  if (why === 'destroyed' && rebirthLeave(p, n)) return;
  if (!removeFrom(p.nexus, n)) return; n.lostEx = n.exhausted; n.leftWhy = { w: why, t: G ? G.turnNo : 0 };
  if (why === 'destroyed') nexusLeaves(p, n); killMark(p, n);
  if (why === 'destroyed') { n.lostLv = lvIndex(n); const o = !!G.fxBy && G.fxBy !== p.key; if (!n.noFx && G.evQ && (CARDS[n.id].effects || []).some(e => e.trigger === 'DESTROYED')) G.evQ.push({ type: 'DESTROYED', key: p.key, inst: n, byOpp: o, byOppFx: o }); }      // v608 a Nexus's own (When Destroyed)
  delete n.noFx; if (why !== 'destroyed') nexusLeft(p, n);
  if (why === 'destroyed' && nexusDeathHears(p)) evPush({ type: 'NEXUS_DIED', key: p.key, inst: n, byOppFx: !!G.fxBy && G.fxBy !== p.key });
  if (why === 'destroyed' && G.fxBy && G.fxBy !== p.key && !n.token && p.burst && ((CARDS[p.burst.id].burst || {}).types || []).includes('Nexus')) G.burstQ.push({ key: p.key, inst: n });
  releaseCores(p, n);
  const foe = !!G && !!G.fxBy && G.fxBy !== p.key; n.cores = 0; n.soul = false; underLeave(p, n, p.trash, foe); n.leftOpp = n.leftByFx = foe; shedBrave(p, n, p.trash);
  if (soulInstead(p, n, p.trash, foe)) return;
  if (n.token) tokenHome(p, n); else p.trash.push(n); log(`${poss(p)} ${CARDS[n.id].name} is ${why}.`);
}
/* Official Q&A (BS05-037, BS06-076, BS09-002, BS09-050, BS17-013, BSC16-013, ...): several cards destroyed, deployed, summoned or removed at the
   same time are ONE event, so a "when ... is destroyed" effect activates once. One action of an effect (and the BP comparison) is one wave: its
   events carry ctx.wv and each listening effect runs once per wave. e.each: "for each of them" (BS01-109, BSC42-078) still hears every card.
   shortcut: a mandatory effect takes the first card of the wave, upgrade to a choice when it matters which one. */
const WAVE_TRG = new Set(['ALLY_DIED', 'ALLY_LOST', 'OPP_DIED', 'SPIRIT_DIED', 'OPP_DESTROYED_FX', 'ALLY_NEXUS_DESTROYED', 'ALLY_LEAVES', 'ALLY_SUMMONED', 'OPP_SUMMONED', 'ALLY_SUMMON_FX', 'OPP_REMOVED']);
function newWave() { G.waveN = (G.waveN || 0) + 1; G.wave = G.waveN; }
let evPush = function (ev) { if (G.wave) ev.wv = G.wave; G.evQ.push(ev); };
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
  if (i.symZeroTurn === G.turnNo || (i.symZeroB && i.symZeroB === G.battleNo && G.attacker)) return true;
  const o = G.p.player.spirits.includes(i) ? G.p.player : G.p.opponent.spirits.includes(i) ? G.p.opponent : null; if (!o) return false;
  symZeroBusy = true; try { return symZeroSelf(o, i) || symZeroAllOn(o, i) || symZeroLocked(o, i); } finally { symZeroBusy = false; }
}
function symStrip(i, L) {
  if (!G || !L.length) return L; if (symZeroOn(i)) return [];
  if (symSetOn(i)) L = Array.from({ length: i.symSet.n }, (_, k) => i.symSet.color ? [i.symSet.color] : L[k % L.length]);      // SYMBOLS_SET: exactly n symbols
  const z = i.symZeroColor && i.symZeroColor.turn === G.turnNo ? L.findIndex(a => a.includes(i.symZeroColor.color)) : -1; if (z >= 0) L = L.filter((_, k) => k !== z);
  return i.symLoseTurn === G.turnNo ? L.slice(0, -1) : L;
}
