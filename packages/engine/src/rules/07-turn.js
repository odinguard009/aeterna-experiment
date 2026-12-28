/* ---------------------------------------------------------------------
   TURN FLOW
   --------------------------------------------------------------------- */
const isMainStep = () => !!G && (G.step === 4 || (G.format === 'standard' && G.step === 6));   // moved from 11-human.js (v0.82.0)
function revertNexusSpirits(battle) { for (const k of ['player', 'opponent']) { const q = G.p[k]; for (const i of q.spirits.filter(x => x.asSpirit && (!battle || x.asBattle) && !(x.gpBp && x.gp === G.turnNo))) { delete i.asSpirit; delete i.asBattle; delete i.gpBp; delete i.gp; delete i.gpNoRefresh; q.spirits.splice(q.spirits.indexOf(i), 1); q.nexus.push(i); } } }      // v154
function setStep(i) { revertNexusSpirits(); G.step = i; checkDepletion(G.p.player); checkDepletion(G.p.opponent); io.view({ type: 'board' }); }
async function beginTurn(key) {
  const p = G.p[key];
  G.active = key; G.turnNo++; p.burstSetThisTurn = false; p.nexusLockLe = null; p.nexusLockLv1 = false; p.symShield = null; p.mirageSetThisTurn = false; p.attacksThisTurn = 0; G.p.player.blocksThisTurn = G.p.opponent.blocksThisTurn = 0; G.burstQ.length = 0; releaseStandby(true); G.evQ.length = 0;
  log(`— Turn ${G.turnNo}: ${p.name} —`);
  if (p.skipNext) { p.skipNow = p.skipNext; p.skipNext = null; } else if (p.skipNow) p.skipNow = null;      // 02zj Shackles
  setStep(0); await wait(300);
  if (deckLeft(p) === 0) { win(other(key), `${poss(p)} deck is empty at the start step`); return; }
  await eachStepFx(p); if (G.over) return; const noCore = stepOff(p, 1); if (!noCore) setStep(1); if (G.turnNo > 1 && !noCore) await eachStepFx(p);
  if (!G.over) { await fireFxBoth([{ owner: p, trigger: 'START_STEP', src: null, ctx: {} }, { owner: G.p[other(p.key)], trigger: 'OPP_START_STEP', src: null, ctx: {} }], true); await flushBursts(); }      // v238 "(Your Start Step)"
  if (G.turnNo === 1) log('First turn: the Core Step is skipped.');
  else if (!noCore) {
    io.view({ type: 'core', side: key, kind: 'core', from: 'void', to: 'reserve' });   // v0.138.0: display cue, the old board still shows the core in the Void
    const cn = 1 + drawPlusOf(p, 'CORE_PLUS'); takeFromVoid(p, cn); p.reserve.n += cn; log(`${who(p)} ${p.cpu ? 'adds' : 'add'} ${cn} core${cn > 1 ? 's' : ''} from the Void to the Reserve.`);   // Comprehensive Rules 7-3-2
    io.view({ type: 'board' });
  }
  await wait(450);
  if (!stepOff(p, 2)) { await eachStepFx(p, 2); if (G.over) return; await drawStep(p, key); }
  await wait(450);
  if (G.over || oddTurn(p)) return;      // oddBody goes on (02zj)
  await eachStepFx(p, 3); if (G.over) return; refreshStep(p, key);
  await wait(450);
  await startMain(p);
}
async function startMain(p) {
  setStep(4); await eachStepFx(p);
  if (!G.over) { await fireFx(p, 'START_MAIN', null, {}); await flushBursts(); checkDepletion(G.p.player); checkDepletion(G.p.opponent); io.view({ type: 'board' }); }      // v0.197 "(Start of Your Main Step)" effects
}
function refreshStep(p, key) {
  setStep(3);
  const back = Math.min(p.trashCores.n + (p.trashCores.soul ? 1 : 0), 5);
  for (let i = 0; i < back; i++) io.view({ type: 'core', side: key, kind: i === back - 1 && p.trashCores.soul ? 'soul' : 'core', from: 'trash', to: 'reserve', nth: i });
  for (const f of fieldList(p)) if (!(f.noRefreshT && f.noRefreshT === G.turnNo)) refreshOne(f); else log(`${CARDS[f.id].name} can't refresh this Refresh Step.`);
  p.reserve.n += p.trashCores.n; p.trashCores.n = 0;
  if (p.trashCores.soul) { p.reserve.soul = true; p.trashCores.soul = false; }
  log('Refresh Step: cards refreshed, Trash cores returned to the Reserve.');
  io.view({ type: 'board' });
}
async function drawStep(p, key) {
  setStep(2); io.view({ type: 'draw', side: key }); const dn = 1 + drawPlusOf(p); draw(p, dn); log(`${who(p)} ${p.cpu ? 'draws' : 'draw'} ${dn === 1 ? 'a card' : dn + ' cards'}.`); io.view({ type: 'board' }); if (!G.over) { await fireFx(p, 'DRAW_STEP', null, {}); await flushBursts(); }      // v0.199 "(Your Draw Step)" effects
}
async function endAttackFx(p) {      // v621 "(End of Your Attack Step)" effects, then an extra Draw Step (EXTRA_DRAW_STEP) once
  if (G.over) return;
  if (fieldList(p).some(f => (CARDS[f.id].effects || []).some(e => e.trigger === 'END_ATTACK'))) { await fireFx(p, 'END_ATTACK', null, {}); await flushBursts(); }
  if (!G.over && p.extraDraw === G.turnNo) { p.extraDraw = null; log(`${who(p)}: an extra Draw Step.`); await drawStep(p, p.key); }
  if (!G.over && p.extraRefresh === G.turnNo) { p.extraRefresh = null; log(`${who(p)}: an extra Refresh Step.`); refreshStep(p, p.key); }      // v624 EXTRA_REFRESH_STEP
}
const endMainHas = p => fieldList(p).some(f => (CARDS[f.id].effects || []).some(e => e.trigger === 'END_MAIN'));      // lets the human NEXT stay synchronous when nothing fires
async function endMainFx(p) { if (G.over || !endMainHas(p)) return; await fireFx(p, 'END_MAIN', null, {}); await flushBursts(); checkDepletion(G.p.player); checkDepletion(G.p.opponent); io.view({ type: 'board' }); }      // v513 "(End of Your Main Step)" effects: the first Main Step only, before the Attack Step
async function endStep(key) {
  const cut = !G.over && turnCut(); setStep(G.steps.length - 1); if (!cut) await eachStepFx(G.p[key]);      // a turn ended by an effect has no End Step effects (Q&A BS44-X06)
  if (!G.over && !cut) { await fireFxBoth([{ owner: G.p[key], trigger: 'END_STEP', src: null, ctx: {} }, { owner: G.p[other(key)], trigger: 'OPP_END_STEP', src: null, ctx: {} }], true); await flushBursts(); checkDepletion(G.p.player); checkDepletion(G.p.opponent); }      // v0.169 + v579 "(Opposing End Step)" fires right after "(Your End Step)" effects, before the "during this turn" effects end
  if (G.over) return;
  G.turnAll = [];      // "all Spirits this turn" records end with the turn (02e turnAll)
  for (const k of ['player', 'opponent']) for (const f of fieldList(G.p[k])) { f.bpMod = 0; f.lv2Turn = false; f.lvHighTurn = false; f.lv1Turn = false; f.lvPlusTurn = false; if (f.noABTurn != null) { f.noAB = false; f.noABTurn = null; } }   // v0.88 S1: "during this turn, can't attack/block" ends
  log(`${who(G.p[key])} ${G.p[key].cpu ? 'ends' : 'end'} the turn.`);
  await wait(300);
}
function win(key, why) {
  if (G.over) return;
  const lo = G.p[other(key)]; if (lo && lo.noLoseThru >= G.turnNo && /Life|deck/i.test(why)) { log(`${poss(lo)} would lose (${why}) but does not (BS73-TX04B).`); return; }      // v582 NO_LOSE_NEXT_TURN
  G.over = true; G.winner = key; G.busy = true;
  log(`${who(G.p[key])} ${G.p[key].cpu || key === 'opponent' ? 'wins' : 'win'}: ${why}.`);
  if (G.rec) G.rec.final = matchSummary();
  if (G.prec) G.prec.final = matchSummary();
  io.view({ type: 'board' });
  if (G.turnResolver) { const r = G.turnResolver; G.turnResolver = null; r(); }
  io.view({ type: 'matchEnd', winner: key });   // web host: history entry + game-over dialog (not in ?sim=1)
}
async function matchLoop() {
  const my = SESSION;
  try {
    while (!G.over && SESSION === my) {
      const key = G.next, p = G.p[key];
      await beginTurn(key);
      if (G.over) break;
      if (oddTurn(p)) await oddBody(p);
      else if (p.cpu) { G.busy = true; io.view({ type: 'board' }); await cpuTurn(p); }
      else { await seatTurn(key); G.busy = true; }       // v0.84.0: the seat's board actions are intents through io.decide (05c-intent.js)
      if (G.over || SESSION !== my) break;
      await endStep(key); if (p.extraAtk === G.turnNo) await extraAttack(p); if (G.over || SESSION !== my) break;
      G.next = nextSeat(key);
    }
  } catch (e) { if (e !== ABORT) throw e; }
}
/* rules invariants (cores, Soul Core, cards) checked by tests and sims; moved from 13-render.js in v0.82.0 */
function checkInvariants() {
  for (const k of ['player', 'opponent']) {
    const p = G.p[k], fc = fieldList(p).reduce((s, i) => s + i.cores, 0);
    const normal = p.life - (p.lifeSoul ? 1 : 0) + p.reserve.n + p.trashCores.n + p.count + p.void + fc;
    if (normal !== p.made) throw new Error(`Core mismatch for ${p.name}: ${normal}`);
    const soul = (p.reserve.soul ? 1 : 0) + (p.lifeSoul ? 1 : 0) + (p.trashCores.soul ? 1 : 0) + fieldList(p).filter(i => i.soul).length;
    if (soul !== (p.soulGone || p.soulCount ? 0 : 1)) throw new Error(`Soul Core count for ${p.name}: ${soul}`);
    const cards = deckLeft(p) + p.hand.length + p.spirits.filter(i => !i.token).length + p.nexus.filter(i => !i.token).length + p.soulState.length + p.standby.length + p.trash.length + p.removed.length + p.banished.length + (p.barrier || []).length + (p.burst ? 1 : 0) + (p.mirage ? 1 : 0) + (p.fieldMag ? p.fieldMag.length : 0) + (p.limbo ? 1 : 0) + p.revealed.length + fdCount(p) + new Set(fieldList(p).flatMap(i => i.under)).size + new Set(fieldList(p).flatMap(bravesOf)).size;      // an Imagine Brave combined on both sides is one card held by two hosts (06b-brave.js)
    if (cards !== p.deckSize) throw new Error(`Card mismatch for ${p.name}: ${cards} vs ${p.deckSize}`);
    for (const s of p.spirits) if (totalCores(s) < CARDS[s.id].levels[0].cores) throw new Error(`Undepleted spirit ${CARDS[s.id].name}`);
    if (p.void < 0 || p.count < 0 || p.reserve.n < 0) throw new Error(`Negative core zone for ${p.name}`);
    for (const x of p.soulState) if (!x.inSoulState) throw new Error(`Soul State flag for ${CARDS[x.id].name}`);
    /* referee (task E): every card instance sits in exactly one zone, and a Field Spirit's level follows from its cores */
    for (const x of [...p.hand, ...p.deck, ...p.trash]) if (x.cores > 0) throw new Error(`Cores left on a ${p.hand.includes(x) ? 'Hand' : p.deck.includes(x) ? 'Deck' : 'Trash'} card for ${p.name}: ${CARDS[x.id].name}`);      // cores must go to the Reserve when a card leaves the Field
    const seen = new Set();
    for (const x of [...p.deck, ...p.hand, ...p.spirits, ...p.nexus, ...p.soulState, ...p.standby, ...p.trash, ...p.removed, ...(p.barrier || []), ...(p.deckUp || []), ...p.banished, ...p.revealed, ...new Set(fieldList(p).flatMap(i => i.under)), ...[...new Set(fdHosts(p))].flatMap(i => i.fd || [])]) {
      if (!x || x.token) continue;
      if (seen.has(x.uid)) throw new Error(`Card in two zones for ${p.name}: ${CARDS[x.id].name}`);
      seen.add(x.uid);
    }
    for (const s of p.spirits) if (lvIndex(s) < 0) throw new Error(`Spirit without level for ${CARDS[s.id].name}`);
    for (const x of [...p.spirits, ...p.nexus]) if (CARDS[x.id].type === 'Magic') throw new Error(`Magic card on the Field for ${p.name}: ${CARDS[x.id].name}`);      // PF6: a Magic is used, never summoned or deployed
  }
}
