/* ---------------------------------------------------------------------
   BATTLE  (declare -> flash -> block -> flash -> resolution)
   --------------------------------------------------------------------- */
/* Flash Timing: the defending player gets priority first; every cast gives the other player a chance to respond; it ends when both pass in a row. */
const successor = (p, inst) => p.spirits.includes(inst) ? inst : (p.spirits.find(x => x.under.includes(inst)) || (inst.keptBrave && inst.keptBrave.n === G.battleNo && p.spirits.includes(inst.keptBrave.b) ? inst.keptBrave.b : null));   // an Advent keeps the battle going with the card on top; a Brave left on the Field continues it (manual p. 36)
const FLASH_PLAY_CAP = 60;
async function flashTiming(attKey, att, blk) {
  const order = [other(attKey), attKey];
  let passes = 0, turn = 0, plays = 0;      // rules: the window ends only after two passes in a row; FLASH_PLAY_CAP is a loop guard, not a rule (was 8 until 2026-11-09)
  let gone = false;      // cpuRev 9: a fighting Spirit left the Field: the Flash Timing still goes on until both players pass (official manual 17.1, battle steps 1 and 2); the CPU passes
  while (passes < 2 && plays < FLASH_PLAY_CAP && !turnCut() && !(attackStepOver() && G.battleCut === G.battleNo)) {
    const p = G.p[order[turn % 2]]; if (!gone && G.cpuRev >= 9) gone = !G.p[attKey].spirits.includes(att);
    const tx = flashTaxOpen(p);
    const ch = G.noFlash === p.key || tx.out ? null : p.cpu ? gone ? null : cpuFlashChoice(p, attKey, att, blk) : await humanFlashChoice(p, attKey, att, blk); flashTaxClose(); if (ch) await flashTaxPay(p, ch, tx);
    if (ch && ch.cadv) { passes = 0; plays++; if (p.cpu) await doContractAdvent(p, ch.cadv, ch.target, 'flash'); else await humanContractAdvent(ch.cadv, 'flash'); } else if (ch && ch.manifest) { passes = 0; plays++; if (p.cpu) await doManifest(p, ch.manifest, ch.target, 'flash'); else await humanManifest(ch.manifest, 'flash'); } else if (ch && ch.hs) { passes = 0; plays++; await highSpeedSummon(p, ch.hs); } else if (ch && ch.accel) { passes = 0; plays++; await useAccel(p, ch.accel.inst, ch.accel.idx, ch.accel.plan, 'FLASH'); } else if (ch && ch.act) { passes = 0; plays++; await activateFx(p, ch.act.f, ch.act.idx); } else if (ch) { passes = 0; plays++; await castMagic(p, ch); io.view({ type: 'board' }); await wait(650); await flushBursts(); } else passes++;
    turn++;
    att = successor(G.p[attKey], att) || att; if (blk) blk = successor(G.p[other(attKey)], blk) || blk; G.attacker = att; if (blk) G.blocker = blk;
    if (!G.p[attKey].spirits.includes(att) || (blk && !G.p[other(attKey)].spirits.includes(blk))) { if (G.cpuRev < 9) break; gone = true; }
  }
  return [att, blk];
}

function battleEndAttack() {                          // v0.43 "when this battle ends, end the Attack Step"
  const by = G.endAttackAfter; G.endAttackAfter = null;
  if (by == null || G.over) return;
  if (endAttackLocked(G.p[by], G.endAttackSrc)) { log('The Attack Step can\'t be ended via effects: the effect does nothing.'); return; }
  G.attackEnded = G.turnNo; log('The battle ends, and with it the Attack Step.');
}
const attackStepOver = () => !!G && G.attackEnded === G.turnNo;
async function doBattle(attKey, att) { try { G.eob = []; G.battleMagic = []; G.battleResolved = false; await doBattleInner(attKey, att); if (G && !G.over && G.eob && G.eob.length) await endOfBattle(); const a2 = G && G.attacker; if (a2 && !G.over && G.p[attKey].spirits.includes(a2)) await fireFx(G.p[attKey], 'ALLY_BATTLE_END', null, { subject: a2, attacker: a2 }); if (G && !G.over && G.battleMagic) await fireFxBoth([G.p[attKey], G.p[other(attKey)]].map(q => ({ owner: q, trigger: 'BATTLE_OVER', src: null, ctx: {} }))); } finally { if (G) { for (const q of [G.p.player, G.p.opponent]) for (const s of q.spirits) if (s.unaffB) { s.unaffB = false; s.unaffTurn = null; } G.eob = null; G.battleMagic = null; G.battleResolved = false; revertNexusSpirits(true); battleEndAttack(); G.attacker = null; G.blocker = null; G.noBurst = null; G.noBurstType = null; G.noFlash = null; for (const k of ['player', 'opponent']) for (const f of fieldList(G.p[k])) { f.symBattle = 0; f.symLockBattle = null; f.symLockN = 0; } } }
  if (G && !G.over && G.braveLater && G.braveLater.length) for (const e of G.braveLater.splice(0)) await braveStayOffer(G.p[e.key], e.inst, e.zone);      // BRAVE-LEAVE: a Brave that stayed and kept fighting is asked after the battle
}
async function doBattleInner(attKey, att) {
  const A = G.p[attKey], D = G.p[other(attKey)];
  if (!(await payAbTax(A, att, 'attack'))) { io.view({ type: 'board' }); return; }   // v0.47 Plutonic Wall
  if (!(await payAtkTax(A, D, att))) { io.view({ type: 'board' }); return; }          // v223 ATK_TAX
  A.attacksThisTurn = (A.attacksThisTurn || 0) + 1; const lowLim = activeLowAtk(); if (lowLim && ccost(CARDS[att.id], att) <= lowLim) G.lowAtkTurn = G.turnNo;      // v214      // v0.185 'first / second or subsequent attack of the turn' (reset in beginTurn)
  if (attackAgain(att)) { att.againB = 0; log(`${CARDS[att.id].name} attacks once more.`); } else if (att.exhausted && !att.heavy) { att.heavy = true; log(`${CARDS[att.id].name}: Pursuit, heavily exhausted to attack.`); }      // v408 PURSUIT
  att.exhausted = true; exhByBattle([att]); G.battleNo = (G.battleNo || 0) + 1; G.blocker = null;      // v0.68: battle counter for (Once Per Battle) / "during this battle" (02l)
  log(`${who(A)} ${A.cpu ? 'attacks' : 'attack'} with ${CARDS[att.id].name} (${bpOf(att)} BP).`);
  G.attacker = att; turnGrantsOn(A, att);
  io.view({ type: 'board' }); await wait(450);
  await fireFxMulti([{ owner: A, trigger: 'ATTACKS', src: att, ctx: { attacker: att } }, { owner: A, trigger: 'ALLY_ATTACKS', src: att, ctx: { attacker: att } }, { owner: D, trigger: 'OPP_ATTACKS', src: att, ctx: { attacker: att } }].concat(exhaustedEvs(null, null, [att], att.heavy)));   // one simultaneous pool
  if (G.over) { G.attacker = null; return; }
  if (A.spirits.includes(att)) { await maybeBurst(D, 'OPP_ATTACK', { attacker: att }); await flushBursts(); if (G.over) { G.attacker = null; return; }
    if (A.spirits.includes(att)) { await maybeBurst(A, 'ALLY_ATTACK', { subject: att, attacker: att }); await flushBursts(); if (G.over) { G.attacker = null; return; } } }   // v427 burst.also ALLY_ATTACK (BS75-051)   // v0.71 Burst "After an opposing Spirit attacks": after the attack's (When Attacks) effects
  /* a targeted attack is settled once every effect of the declaration has resolved; then the Flash Timing before the block is skipped and the target counts as declaring the block, exhausted or not (official Q&A BS31-048, BS37-047, BS49-X08) */
  const aimed = () => { const t = att.atkT && att.atkT.b === G.battleNo && D.spirits.includes(att.atkT.s) ? att.atkT.s : null; return t && att.noBlockTurn !== G.turnNo && !blockedByMark(att, t) && !noBlockLv(A, att, t) && !blockedInferior(D, att, t) && !unblockableLow(A, att, t) ? t : null; };
  if (twinOf(att) && twinOf(att).s && !(att.atkT && D.spirits.includes(att.atkT.s))) { const n = twinOf(att).s.find(x => D.spirits.includes(x)); if (n) att.atkT = { s: n, b: G.battleNo }; }
  const round = async () => {      // one battle; Stampede and Emperor Road go on with another one before the battle ends (02zl nextRound)
  if (!aimed()) att = (await flashTiming(attKey, att, null))[0];
  if (G.over) return;
  if (G.battleCut === G.battleNo) { log('The battle ends immediately.'); io.view({ type: 'board' }); return; }
  if (!A.spirits.includes(att)) { log('The attack ends: the attacking Spirit left the field.'); io.view({ type: 'board' }); return; }
  const blockers = noBlockActive(D) || att.noBlockTurn === G.turnNo ? [] : D.spirits.filter(s => canBlockState(D, s) && abTaxOK(D, s) && !blockedByMark(att, s) && !noBlockLv(A, att, s) && blockTaxOK(D, att, s) && !blockedInferior(D, att, s) && !unblockableLow(A, att, s));      // v213
  const atkT = aimed(), tw = twinOf(att) && twinOf(att).s && !atkT ? null : twinOf(att);      // v385 ATTACK_SPIRIT: this attack targets that Spirit instead of the Life: no block, BP comparison with it
  let blk = null;
  /* v0.58 priority "cannot" > "must" > "do" = "can" (JP 17.0 item 9): Spirits that can't block were removed above; a Spirit unaffected by the
     attacker's effects is not bound by its "must block" (FAQ Q4: unaffected > the effect) */
  const ultra = att.ultraB === G.battleNo, bound = ultra ? blockers : blockers.filter(b => !fxImmune0(D, b, { p: A, src: att }) && (!isUlt(b) || flagActive(A, 'MUST_BLOCK', att, (e, h) => !!h && clashBindsUlt(h.id))));      // v414 Ultra Clash ignores "unaffected"
  const twinB = !!tw && !tw.s && bound.length > 0, must = bound.length > 0 && (ultra || twinB || flagActive(A, 'MUST_BLOCK', att));
  const marked = bound.filter(b => b.mustB === G.battleNo);      // v0.185 MUST_BLOCK_OPP: only the marked Spirits are bound (and are the only choice)
  if (must) log(`${CARDS[att.id].name}: opposing Spirits must block if possible.`);
  const bn = att.blockN && att.blockN.b === G.battleNo ? att.blockN : null, needB = twinB ? Math.min(2, bound.length) : bn ? bn.n : 1, enough = L => L.length >= needB && (!bn || !bn.lv || L.reduce((n, x) => n + lvNo(x), 0) >= bn.lv); let team = [];      // v477 BLOCK_MIN: block with N Spirits or not at all (BS46-X03)
  if (enough(blockers) && !atkT) { blk = await askBlock(att, D, twinB ? bound : marked.length ? marked : blockers, must || marked.length > 0, twinB ? bound : marked.length ? marked : bound);
    if (blk && !enough([blk])) { team = [blk]; while (!enough(team)) { const rest = (twinB ? bound : blockers).filter(x => !team.includes(x)), nx = await askBlock(att, D, rest, true, rest); if (!nx) break; team.push(nx); } if (!enough(team)) { team = []; blk = null; } else if (!twinB) blk = await pickFightingBlocker(A, att, team); } }   // v0.105.0 (M6 step 1): CPU seats answer the port too; cpuAnswer routes this pick to the same cpuChooseBlock
  if (atkT) { blk = atkT; if (tw && tw.s) team = tw.s.filter(x => D.spirits.includes(x)); }
  let pair = tw && blk ? (team.length ? team.slice() : [blk]) : null;      // Consecutive Blade: both battle at once
  if (blk && !atkT && !(await payAbTax(D, blk, 'block'))) blk = null;
  if (blk && !atkT && !(await payBlockTax(D, att, blk))) blk = null;
  if (blk) {
    G.blocker = blk; G.blockedNo = G.battleNo; G.foe = { s: blk, no: G.battleNo }; const tired = exhaustedEvs(null, null, [blk].concat(team).filter((x, i, L) => !x.exhausted && L.indexOf(x) === i));      // v661 the block declaration exhausts them
    exhByBattle([blk, ...team].filter(x => !x.exhausted)); if (atkT) log(`${CARDS[att.id].name} attacks ${(pair || [blk]).map(x => `${CARDS[x.id].name} (${bpOf(x)} BP)`).join(' and ')} directly.`);      // official Q&A BS59-011 / Q31705: the targeted Spirit is treated as declaring a block, so a refreshed one is exhausted (it cannot block again this turn)
    blk.exhausted = true; for (const x of team) x.exhausted = true; if (!atkT) D.blocksThisTurn = (D.blocksThisTurn || 0) + 1;
    if (!atkT) log(`${who(D)} ${D.cpu ? 'blocks' : 'block'} with ${(pair || [blk]).map(x => `${CARDS[x.id].name} (${bpOf(x)} BP)`).join(' and ')}.`);
    io.view({ type: 'board' }); await wait(450);
    await fireFxMulti([{ owner: A, trigger: 'ALLY_BLOCKED', src: att, ctx: { attacker: att, blocker: blk } }, { owner: D, trigger: 'BLOCKS', src: blk, ctx: { attacker: att, blocker: blk } }, { owner: D, trigger: 'ALLY_BLOCKS', src: blk, ctx: { attacker: att, blocker: blk, subject: blk } }].concat(team.filter(x => x !== blk).map(x => ({ owner: D, trigger: 'BLOCKS', src: x, ctx: { attacker: att, blocker: x } })), tired));   // manual p. 30: one pool after the block
    if (G.over) return;
    [att, blk] = await flashTiming(attKey, att, blk);
    while (pair && !G.over && A.spirits.includes(att)) {      // the other one is still battling: the Flash Timing goes on with it
      const fell = pair.filter(b => b.lostB === G.battleNo && !D.spirits.includes(successor(D, b) || b)), left = pair.map(b => successor(D, b) || b).filter(b => D.spirits.includes(b)); pair = left;
      if (tw.s) await twinLife(A, D, att, tw, fell.length, lvNo(att)); if (G.over || D.spirits.includes(blk) || !left.length) break; blk = G.blocker = left[0]; [att, blk] = await flashTiming(attKey, att, blk); }
    if (G.over) return;
    if (G.battleCut === G.battleNo) { log('The battle ends immediately.'); io.view({ type: 'board' }); return; }
    if (!A.spirits.includes(att) || !D.spirits.includes(blk)) { log('The battle ends: a fighting Spirit left the field.'); io.view({ type: 'board' }); return; }
    const lvc = lvCompare(), ab = lvc ? lvNo(att) : bpOf(att), foes = pair && pair.length ? pair : [blk], pow = new Map(foes.map(b => [b, lvc ? lvNo(b) : bpOf(b)])), lvA = lvNo(att); G.battleResolved = true;      // v0.78 Curse: armed only when the battle reaches the BP comparison
    const safe = (s, foe) => gpBattleSafe(s, foe) || s.noBpDestroy === G.battleNo || s.noBpTurn === G.turnNo || bpCompareLocked(s);      // v0.196 NO_BP_DESTROY: "can't be destroyed by BP comparison" (this battle)
    const better = foes.filter(b => ab <= pow.get(b)); await strikeShow(A, att, foes, { down: foes.filter(b => ab >= pow.get(b) && !safe(b, att)).map(b => b.uid), fall: better.length > 0 && !safe(att, better[0]), direct: !!atkT }); newWave(); for (const b of foes) if (ab >= pow.get(b) && !safe(b, att)) removeSpirit(D, b, 'destroyed', 'battle');            // v0.73 'battle' = by the opponent, not by an opposing effect
    if (better.length && !safe(att, better[0])) removeSpirit(A, att, 'destroyed', 'battle');
    for (const blk of foes) { const bb = pow.get(blk);
    if (G.evQ) { if (ab >= bb && !D.spirits.includes(blk)) G.evQ.push({ type: 'DESTROYS', key: A.key, inst: att, vic: blk }); if (ab <= bb && !A.spirits.includes(att)) G.evQ.push({ type: 'DESTROYS', key: D.key, inst: blk, vic: att }); }      // ALLY_DESTROYS: the attacker or the blocker, only when the other one really left
    if (ab > bb && blk.winBounce && blk.winBounce.battleNo === G.battleNo) await runActions({ p: D, opp: A, src: blk, ctx: {} }, { actions: [{ do: 'BOUNCE_OPP', bpLe: blk.winBounce.bpLe, kind: 'spirit', to: 'hand' }] });      // v225
    if (ab !== bb && G.evQ && !(ab > bb ? safe(blk, att) : safe(att, blk))) G.evQ.push(ab > bb ? { type: 'BATTLE_WIN', key: A.key, inst: att, att: true, vic: blk.id } : { type: 'BATTLE_WIN', key: D.key, inst: blk, att: false, vic: att.id }); }   // v0.55 (When Battles): only the opposing Spirit destroyed (CR 8-1-6-2)
    if (tw) await twinLife(A, D, att, tw, foes.filter(b => ab >= pow.get(b) && !D.spirits.includes(b)).length, lvA); if (G.over) return;
    G.wave = 0; checkDepletion(A); checkDepletion(D);
    io.view({ type: 'board' });
    await flushBursts();
    return;
  }
  await fireFx(A, 'ALLY_UNBLOCKED', null, { attacker: att, subject: att }); if (G.over) return;
  if (G.battleCut === G.battleNo) { log('The battle ends immediately.'); io.view({ type: 'board' }); return; }
  if (!A.spirits.includes(att)) { log('The battle ends: the attacker left the field.'); io.view({ type: 'board' }); return; }
  const shield = (D.symShield && D.symShield.turn === G.turnNo && (D.symShield.b == null || D.symShield.b === G.battleNo) && (D.symShield.printed ? !fxNoText(CARDS[att.id]) : attackSymbols(att) >= D.symShield.ge)) || (att.lifeShield && att.lifeShield.turn === G.turnNo && att.lifeShield.key === D.key && (att.lifeShield.b == null || att.lifeShield.b === G.battleNo)) || attackLifeLocked(att) || attackLifeOff(att) || lifeSafeCores(D, att) || (D.costShield && D.costShield.turn === G.turnNo && ccost(CARDS[att.id], att) >= D.costShield.ge) || (D.coreShield && D.coreShield.turn === G.turnNo && (D.coreShield.b == null || D.coreShield.b === G.battleNo) && (D.coreShield.brave ? !!att.brave : totalCores(att) === D.coreShield.cores));      // v0.199 LIFE_CORE_SHIELD      // v0.186 NO_ATTACK_LIFE      // v0.89 S1 LIFE_SHIELD: "your Life can't be reduced by its attack"
  const bedSave = !shield && await lifeBedSave(D, A, att);      // v525 STATIC LIFE_BED_SAVE
  const lifePlus = (() => { if (!A) return 0; let n = 0; const oppp = D;      // v222 STATIC LIFE_HIT_PLUS
    for (const f of fieldList(A)) { const L = lvNo(f); for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'LIFE_HIT_PLUS'
      && (!e.lv || e.lv.includes(L)) && (!e.to || e.to !== 'self' || f === att) && (!e.oc || ocActive(f)) && (!e.match || fxMatch(CARDS[att.id], e.match, att))
      && fxIf(A, oppp, e.if || {}, { selfInst: f })) n += e.n; }
    return n; })();
  const hit = shield || bedSave ? 0 : Math.min(attackSymbols(att) + lifePlus, lifeLim(D), Math.min(att.lifeCapTurn && att.lifeCapTurn.turn === G.turnNo ? att.lifeCapTurn.cap : 99, D.lifeCapAll === G.turnNo ? 1 : 99, lifeEachLeft(D, att))), dmg = await barrierGuard(D, hit); lifeDealt(att, dmg); lifeCostUse(D, att, dmg);      // v196 LIFE_CAP_ONE: "your Life can only be reduced by one by that"
  if (shield) log(`${CARDS[att.id].name}'s attack can't reduce ${poss(D)} Life.`);
  await strikeShow(A, att, [], { life: dmg, last: dmg > 0 && D.life - dmg <= 0, guard: dmg === 0 });
  await lifeTakeAsk(D, dmg, flagActive(A, 'LIFE_CORE_TO_TRASH', att) ? 'trash' : 'reserve');                    // v191 LIFE_CORE_TO_TRASH: "sent to the Trash instead of the Reserve"
  log(`${CARDS[att.id].name} is not blocked: ${who(D)} ${D.cpu ? 'loses' : 'lose'} ${dmg} Life.`);
  io.view({ type: 'board' });
  if (D.life <= 0) { win(attKey, `${poss(D)} Life reached 0`); return; }
  if (dmg > 0) att.lifeB = G.battleNo;
  if (dmg > 0 && att.lifeHitNexus && att.lifeHitNexus.turn === G.turnNo) await runActions({ p: A, opp: D, src: att, ctx: {} }, { actions: [{ do: 'DESTROY', nexus: true, costLe: att.lifeHitNexus.costLe }] });      // v167 LIFE_HIT_NEXUS
  if (dmg > 0) { await fireFxMulti([{ owner: A, trigger: 'ALLY_LIFE_HIT', src: null, ctx: { attacker: att } }, { owner: A, trigger: 'MIRAGE_OPP_LIFE', src: null, ctx: {} }, { owner: D, trigger: 'OWN_LIFE_HIT', src: null, ctx: { attacker: att, byOpp: true, lifeN: dmg } }, { owner: D, trigger: 'MIRAGE_OWN_LIFE', src: null, ctx: {} }]); if (!G.over) await lifeBack(D, dmg); if (G.over) return; }
  if (dmg > 0 && D.lifeHitDestroy === G.turnNo && !CARDS[att.id].tribute && A.spirits.includes(att) && !fxImmune(A, att)) { log(`${CARDS[att.id].name} is destroyed by ${poss(D)} trap.`); removeSpirit(A, att, 'destroyed', true); checkDepletion(A); if (G.over) return; }      // v329 LIFE_HIT_DESTROY_TURN
  await maybeBurst(D, 'LIFE_DECREASE', { attacker: att });
  await flushBursts();
  io.view({ type: 'board' });
  };
  do await round(); while (await nextRound(A, D, att));
}
/* Burst: a face-down card in the Burst Area flips when its condition happens. All effects are engine actions (card.burst = {when, actions}). */
/* v670 Life reduced by an effect (not by the attack itself): the "when your / the opposing Life is reduced" effects answer too, before the Burst. lifeFx 'any' = "when the opposing Life is reduced",
   'by' = "when your X Spirit reduces it" (the Spirit whose effect did it), byAttack = printed "by the attack". own = the player paid the Life as a cost. */
async function lifeFxHit(D, own) {
  const A = G.p[other(D.key)], src = !own && FX_CUR && FX_CUR.src, sp = src && ['Spirit', 'Ultimate'].includes(CARDS[src.id].type) ? src : null, ev = (owner, trigger, ctx) => ({ owner, trigger, src: null, ctx });
  await fireFxMulti([ev(A, 'ALLY_LIFE_HIT', { attacker: G.attacker, lifeFx: 'any' }), ...(sp ? [ev(A, 'ALLY_LIFE_HIT', { attacker: sp, lifeFx: 'by' })] : []), ev(A, 'MIRAGE_OPP_LIFE', {}),
    ev(D, 'OWN_LIFE_HIT', { attacker: sp, byOpp: !own, lifeFx: 'any', lifeN: D.lifeLostN || 0 }), ev(D, 'MIRAGE_OWN_LIFE', {})]); if (!own && !G.over) await lifeBack(D, D.lifeLostN || 0);
}
async function maybeBurst(owner, trigger, ctx) {      // v435 LIFE_ANY: a Life reduction also lets the other player's "your Life or the opposing Life" Burst answer
  if (trigger === 'LIFE_DECREASE' && !(ctx && ctx.attacker) && G && !G.over) { await lifeFxHit(owner, !!(ctx && ctx.selfCost)); if (G.over) return; }
  const r = await maybeBurst1(owner, trigger, ctx); await ultHandBurst(owner, trigger, ctx);
  if (trigger === 'LIFE_DECREASE' && !(ctx && ctx.selfCost) && G && !G.over) await maybeBurst1(G.p[other(owner.key)], 'OPP_LIFE_DECREASE', {});
  if (!r && trigger === 'LIFE_DECREASE' && !(ctx && ctx.selfCost) && G && !G.over) await lifeFlashDiscard(owner);
  return r;
}
/* v564 card field lifeFlash (BSC48-054): "when your Life is reduced by the opponent, by discarding this set card, immediately activate its Flash effect without paying the cost".
   Runs after the Burst check of a Life reduction (only when the set card was not activated as a Burst); the set card leaves the Burst Area like a used Burst. */
async function lifeFlashDiscard(owner) {
  const b = owner.burst; if (!b || b.mirage || !CARDS[b.id].lifeFlash) return false;
  if (!magicUsable(owner, b, 'flash', true)) return false;
  const card = CARDS[b.id];
  const use = owner.cpu ? true : await ask({ title: '💥 ' + esc(card.name), peek: true, wide: true, html: `Discard ${esc(card.name)} to activate its (Flash) effect without paying the cost: ${esc(magicText(card))}`, cards: cardIds([b]),
    buttons: [{ label: 'Discard and activate', cls: 'primary', value: true }, { label: 'Keep it set', cls: 'cancel', value: false }] }, owner.key);
  if (!use || owner.burst !== b) return false;
  owner.burst = null; owner.limbo = b;
  log(`${who(owner)} ${owner.cpu ? 'discards' : 'discard'} the set card ${card.name}: its Flash effect activates without paying the cost.`);
  io.view({ type: 'board' });
  try { await castMagic(owner, { inst: b, target: null, plan: null, ctx: 'flash', free: true }); }
  finally { owner.limbo = null; if (!fieldList(owner).includes(b) && !owner.trash.includes(b) && !owner.hand.includes(b) && owner.burst !== b) owner.trash.push(b); }
  io.view({ type: 'board' });
  return true;
}
/* v575 per-type lock (BS71-CX03); v661 per-colour lock (NO_BURST_BATTLE color, BS19-060) */
const burstKindLocked = (p, b) => { const k = G.noBurstType, c = CARDS[b.id]; return !!k && k.key === p.key && (k.color ? (c.colors || [c.color || c.symbol]).includes(k.color) : k.types ? k.types.includes(c.type) : c.type === k.type) || nexusCostLock(p, c); };
async function maybeBurst1(owner, trigger, ctx) {
  if (trigger === 'LIFE_DECREASE' && !(ctx && ctx.selfCost) && G && !G.over) await lifeHandFx(owner);      // v411 magic.lifeHand
  const uh = !!(ctx && ctx.fromHand), b = (ctx && (ctx.fromSoul || ctx.fromHand || ctx.fromPool)) || owner.burst; if (!b || b.mirage || b.burstHold || !G || G.over) return false;      // burstHold: FAQ Burst Q4 (runActions)
  if (!uh && (G.noBurst === owner.key || G.noBurst === 'both')) return false;           // v0.38 "the opponent can't activate Burst effects" (this battle)
  if (!uh && (burstLocked(owner) || owner.noBurstTurn === G.turnNo)) return false;      // v340 static NO_OPP_BURST
  if (!uh && burstKindLocked(owner, b)) return false;
  const def = CARDS[b.id].burst, opp = G.p[other(owner.key)];
  if (def && def.when === 'LIFE_ANY' && (trigger === 'LIFE_DECREASE' || trigger === 'OPP_LIFE_DECREASE')) trigger = 'LIFE_ANY'; else if (trigger === 'OPP_LIFE_DECREASE') return false;
  const when = def && ((def.when === 'OPP_SUMMON_ADV_FX' && (trigger === 'OPP_SUMMON_FX' || trigger === 'OPP_ADVENT_FX')) || (def.when === 'ALLY_LOST' && (trigger === 'ALLY_DESTROYED' || trigger === 'ALLY_LOST'))) ? def.when : trigger;   // v0.71 "(When Summoned/Advents)" Burst condition
  const also = !!def && !!def.also && def.also.when === trigger && (!ctx || !(ctx.subject || ctx.lost) || fxMatch(CARDS[(ctx.subject || ctx.lost).id], def.also.match)) && (!def.also.if || fxIf(owner, opp, def.also.if));   // v0.47 Dana Draw
  if (!def || (def.when !== when && !also && !(ctx && ctx.force))) return false;
  const c = { p: owner, opp, src: b, ctx: Object.assign(owner.catalyzing ? { catalyze: true } : {}, ctx), burst: true, summoned: false };
  if (!fxIf(owner, opp, def.if)) return false;
  const cause = !also && ctx && (ctx.lost || ctx.summoned || (when === 'OPP_ATTACK' && ctx.attacker));      // the card the Burst condition names
  if (cause && (def.types ? !def.types.includes(CARDS[cause.id].type.replace('Token ', '')) : CARDS[cause.id].type === 'Nexus')) return false;
  if (def.noUlt && ctx && ctx.attacker && CARDS[ctx.attacker.id].type === 'Ultimate') return false;   // v0.71 "After an opposing Spirit attacks" (not "Spirit/Ultimate")
  /* with nothing to destroy, refresh or draw the Burst can still be activated for its "then, by paying the cost" Flash / Main effect (official Q&A BS14-092, BS14-096, BS15-074 and 9 more) */
  const next = def.thenFlash ? 'flash' : def.thenMain ? 'main' : null;
  if (!def.actions.some(a => { c.spiritOnly = actionSpiritOnly(def, a); return actCan(c, a); }) && !(next && magicUsable(owner, b, next) && (!owner.cpu || cpuBurstFlash(owner, b, next)))) return false;
  if (!burstTaxOK(owner)) return false;
  const mute = G.burstMute === owner.key;      // SUMMON_FX_MUTE: it can be activated, but its effect does nothing
  const pool = !!ctx && ctx.fromPool === b, use = pool || (owner.cpu ? !mute : (await ask({
    title: '💥 Burst', peek: true, wide: true, html: `${mute ? '<b>Its effect does nothing now (an opposing effect stops it); the card goes to the Trash.</b><br>' : ''}${esc(CARDS[b.id].name)} can be activated (${esc(BURST_WHEN[def.when])}): ${esc(fxDescribe(def))}.`, cards: cardIds([b]),
    buttons: [{ label: 'Activate Burst', cls: 'primary', value: true }, { label: 'Keep it set', cls: 'cancel', value: false }]
  }, owner.key)));
  if (!use || (owner.burst !== b && !pool && !(ctx && ctx.fromSoul === b && owner.soulState.includes(b)) && !(uh && owner.hand.includes(b)))) return false;
  if (!(await payBurstTax(owner))) return false;
  io.view({ type: 'burst', side: owner.key, id: b.id });   // v0.126.0 U14d3: display only, before the card leaves the Burst Area
  if (ctx && ctx.fromSoul === b) { removeFrom(owner.soulState, b); b.inSoulState = false; } else if (uh) removeFrom(owner.hand, b); else if (!pool) owner.burst = null; owner.limbo = b;                // the card is flipped and leaves the Burst Area while its effect resolves
  log(`${who(owner)} ${owner.cpu ? 'activates' : 'activate'} Burst: ${CARDS[b.id].name}!`);
  io.view({ type: 'board' });
  G.resolving = (G.resolving || 0) + 1;
  let last = c.ctx.did !== false; const outerFx = FX_CUR, wave = G.wave; FX_CUR = c;      // actions that walk the field read the resolving block's Spirit-only flag from here
  const oppBefore = opp.spirits.filter(x => CARDS[x.id].type !== 'Nexus');      // v440 OPP_LEFT_BY_BURST
  if (mute) log(`The Burst effect of ${CARDS[b.id].name} does nothing.`);
  try {
    for (const a of mute ? [] : def.actions) {
      if (G.over) break;
      c.ctx.prev = last; last = false;      // v435 {prev:true} between Burst actions
      c.spiritOnly = actionSpiritOnly(def, a);
      if (a.if && !fxIf(owner, opp, a.if, c.ctx)) continue;
      last = await runAct(c, a);
      io.view({ type: 'board' });
    }
    const leftN = oppBefore.filter(x => !opp.spirits.includes(x)).length; if (leftN && !G.over) await fireFx(owner, 'OPP_LEFT_BY_BURST', null, { n: leftN });
    if (def.thenFlash && !mute && !G.over && !b.toField) await burstFlash(owner, b);
    if (def.thenMain && !mute && !G.over) await burstFlash(owner, b, 'main');
  } finally {
    G.resolving--; FX_CUR = outerFx; G.wave = wave;
    owner.limbo = null; if (b.toField) magicRest(owner, b);      // v704 "you can put this card onto your Field" as a Burst effect
    if (!(owner.fieldMag || []).includes(b) && !fieldList(owner).includes(b) && !owner.trash.includes(b) && !owner.hand.includes(b) && owner.burst !== b) owner.trash.push(b);   // a used Magic / Spirit that was not summoned goes to the Trash
  }
  checkDepletion(owner); checkDepletion(opp);
  io.view({ type: 'board' });
  if (!G.over) await fireFx(owner, 'BURST_USED', null, { subject: b });
  await flushDerived();
  return true;
}
/* v0.44 K_FLASH_BURST_FOLLOWUP: "Then by paying the cost, activate this card's (Flash) effect" (Crimson Meteor Defense, Magma Call).
   After the Burst actions the owner may pay the card's cost (reductions apply) to run its Flash effect; the card is not in the Hand, so it is cast straight from the Burst. */
async function burstFlash(p, inst, ctx) {            // v0.47: ctx 'main' = "activate the Main effect of this card" (Dana Draw)
  ctx = ctx || 'flash'; const card = CARDS[inst.id], lbl = ctx === 'main' ? '(Main)' : '(Flash)';
  if (!magicUsable(p, inst, ctx)) return false;
  let ch;
  if (p.cpu) { if (!cpuBurstFlash(p, inst, ctx)) { log(`${who(p)} ${p.cpu ? 'does' : 'do'} not pay for the ${lbl} effect of ${card.name}.`); return false; } ch = { inst, target: null, plan: null, ctx }; }
  else {
    const go = await ask({ title: `💥 Burst: ${lbl} effect`, peek: true, wide: true, html: `Pay ${effCost(p, card)} to activate the ${lbl} effect of ${esc(card.name)}: ${esc(magicText(card))}`, cards: cardIds([inst]),
      buttons: [{ label: `Pay ${effCost(p, card)}`, cls: 'primary', value: true }, { label: 'Do not pay', cls: 'cancel', value: false }] }, p.key);
    if (!go) return false;
    ch = await prepareHumanMagic(p, inst, ctx); if (!ch) return false;
  }
  log(`${who(p)} ${p.cpu ? 'pays' : 'pay'} the cost to activate the ${lbl} effect of ${card.name}.`);
  await castMagic(p, ch); io.view({ type: 'board' });
  return true;
}
/** the effects a queued "destroyed / left / lost" event sets off, or null when the event needs its own step */
function sameMoment(ev) {
  const me = G.p[ev.key], foe = G.p[other(ev.key)], i = ev.inst, f = (owner, trigger, src, ctx) => ({ owner, trigger, src, ctx }), fx = !!(i && i.leftByFx);
  switch (ev.type) {
    case 'DESTROYED': return [f(me, 'DESTROYED', i, { subject: i, byOpp: !!ev.byOpp, byOppFx: !!ev.byOppFx, depl: !!ev.depl })];
    case 'LEAVES': return [f(me, 'LEAVES', i, { subject: i, byOpp: true, byOppFx: !!ev.byOppFx })];
    case 'ALLY_LEAVES': return [f(me, 'ALLY_LEAVES', i, { wv: ev.wv, subject: i, byOpp: true, byOppFx: ev.byOppFx, combined: ev.combined })];
    case 'DIED': return [f(me, 'ALLY_DIED', null, { wv: ev.wv, subject: i, byBattle: !!ev.byBattle, byOpp: !!ev.byOpp, byOppFx: fx })].concat([G.p.player, G.p.opponent].map(q => f(q, 'SPIRIT_DIED', null, { wv: ev.wv, subject: i, byBattle: !!ev.byBattle })));
    case 'LOST': return [f(me, 'ALLY_LOST', null, { wv: ev.wv, subject: i, depl: !!ev.depl, byOpp: !!ev.byOpp, byOppFx: fx })];
    case 'OPP_DIED': return [f(foe, 'OPP_DIED', i, { wv: ev.wv, subject: i, bp: ev.bp })];
    case 'FXKILL': return [f(me, 'OPP_DESTROYED_FX', null, { wv: ev.wv, own: !!ev.own, bp: ev.bp, fxSrc: ev.src, depl: !!ev.depl, victim: i })];
    case 'NEXUS_DIED': return [f(me, 'ALLY_NEXUS_DESTROYED', i, { wv: ev.wv, subject: i, left: !!ev.left, byBattle: !!ev.byBattle, byOppFx: !!ev.byOppFx })];
    case 'BATTLE_WIN': { const c = () => ({ subject: i, attacking: !!ev.att, victimId: ev.vic }); return [f(me, 'BATTLE_WIN', i, c()), f(me, 'ALLY_BATTLE_WIN', null, c())]; }
    case 'DESTROYS': return [f(me, 'ALLY_DESTROYS', null, { attacker: i, subject: i, victim: ev.vic })];
    default: return null;
  }
}
async function flushBursts() {                         // queued Bursts and events: "your Spirit was destroyed", "the opposing Hand increased", "an ally was lost"
  // v0.55.2 JP 17.0 revision notice item 6: a declared Burst resolves after every non-Burst triggered effect of the event,
  // so all queued events (When Destroyed, ally lost, opposing Hand increased, ...) run first; then the declared Bursts,
  // the non-turn player's first, each player's in declaration order. The Burst condition is checked when it resolves (house reading).
  let guard = 0;
  while (G && !G.over && (bp0Scan(), G.burstQ.length || G.evQ.length) && guard++ < 60) {
    if (!G.evQ.length) {
      const k = G.burstQ.findIndex(q => q.key !== G.active), q = G.burstQ.splice(k < 0 ? 0 : k, 1)[0];
      await maybeBurst(G.p[q.key], q.when || 'ALLY_DESTROYED', { lost: q.inst, handN: q.handN, selfCost: q.selfCost }); continue;
    }
    if (G.cpuRev >= 9 && G.evQ.length > 1 && sameMoment(G.evQ[0])) {      // one moment = one pool: the turn player orders everything that waits (official manual: simultaneous effects)
      const L = []; while (G.evQ.length && sameMoment(G.evQ[0])) L.push(G.evQ.shift());
      await fireFxMulti(L.flatMap(sameMoment)); for (const e of L) { if (e.type === 'LOST') await muddyDraw(e); if (e.type === 'BATTLE_WIN') await winRiderRun(e); }
      releaseStandby(false); continue;
    }
    const ev = G.evQ.shift();
    if (ev.type === 'FX') await fireFx(G.p[ev.key], ev.trig, ev.src, ev.ctx);      // 02zh
    else if (ev.type === 'NOW') await nowBurst(G.p[ev.key], ev.src);      // 02zq
    else if (ev.type === 'DRAWS') {
      if (!ev.mute) await fireFx(G.p[other(ev.key)], 'OPP_DRAWS', null, { drawN: ev.n, noColor: ev.noColor, noNexus: ev.noNexus });
    } else if (ev.type === 'HAND_UP') {
      const q = G.p[other(ev.key)];
      if (handUpLocked(ev.key)) continue;      // v456 NO_OPP_HANDUP (Yellodianna)
      if (ev.byOppFx && !ev.noBurst && !(ev.noColor && q.burst && CARDS[q.burst.id].color === ev.noColor)) G.burstQ.push({ key: q.key, when: 'OPP_HAND_UP', handN: ev.k });
      if (!ev.mute) await fireFx(q, 'OPP_HAND_UP', null, { noColor: ev.noColor, handN: ev.k, handSrc: ev.src, byOppFx: ev.byOppFx, noNexus: ev.noNexus });
    } else if (ev.type === 'REMOVED') {
      { const q = G.p[other(ev.key)]; if (q.burst && CARDS[q.burst.id].burst && CARDS[q.burst.id].burst.also && CARDS[q.burst.id].burst.also.when === 'OPP_REMOVED') G.burstQ.push({ key: q.key, when: 'OPP_REMOVED' }); }      // v497 "When cards are put onto the opposing Removed Zone, you can immediately activate this set card"
      await fireFx(G.p[other(ev.key)], 'OPP_REMOVED', null, { wv: ev.wv });
    } else if (ev.type === 'OPP_REFRESHED') {
      await fireFx(G.p[other(ev.key)], 'OPP_REFRESHED', null, { subject: ev.inst });      // 02zb
    } else if (ev.type === 'OPP_BP0') {
      await fireFx(G.p[other(ev.key)], 'OPP_BP0', null, { subject: ev.inst });      // 02zb
    } else if (ev.type === 'FXKILL') {
      await fireFx(G.p[ev.key], 'OPP_DESTROYED_FX', null, { wv: ev.wv, own: !!ev.own, bp: ev.bp, fxSrc: ev.src, depl: !!ev.depl, victim: ev.inst });
    } else if (ev.type === 'DIED') {
      await fireFx(G.p[ev.key], 'ALLY_DIED', null, { wv: ev.wv, subject: ev.inst, byBattle: !!ev.byBattle, byOpp: !!ev.byOpp, byOppFx: !!ev.inst.leftByFx });
      await fireFxBoth([G.p.player, G.p.opponent].map(q => ({ owner: q, trigger: 'SPIRIT_DIED', src: null, ctx: { wv: ev.wv, subject: ev.inst, byBattle: !!ev.byBattle } })));      // v240 "when any Spirit is destroyed"      // v191 byBattle: "destroyed via BP comparison"
    } else if (ev.type === 'LOST') {
      await fireFx(G.p[ev.key], 'ALLY_LOST', null, { wv: ev.wv, subject: ev.inst, depl: !!ev.depl, byOpp: !!ev.byOpp, byOppFx: !!ev.inst.leftByFx }); await muddyDraw(ev);      // v212
    } else if (ev.type === 'OPP_MILLED') {
      await fireFx(G.p[ev.key], 'OPP_MILLED', ev.src, { by: ev.src, milled: ev.cards, crush: !!ev.crush });      // 02zc
    } else if (ev.type === 'BANISH_SUMMON') {
      await banishSummonOffer(G.p[ev.key], ev.src);      // 02zc
    } else if (ev.type === 'NEXUS_SOUL') {
      await fireFx(G.p[ev.key], 'NEXUS_SOUL', ev.inst, { subject: ev.inst, byOppFx: !!ev.byOppFx });      // v521 "When your Grandwalker Nexuses enter Soul State due to opposing effects"
    } else if (ev.type === 'NEXUS_DIED') {
      await fireFx(G.p[ev.key], 'ALLY_NEXUS_DESTROYED', ev.inst, { wv: ev.wv, subject: ev.inst, left: !!ev.left, byBattle: !!ev.byBattle, byOppFx: !!ev.byOppFx });      // v189 "When your Nexuses ... are destroyed"
    } else if (ev.type === 'OPP_DIED') {
      await fireFx(G.p[other(ev.key)], 'OPP_DIED', ev.inst, { wv: ev.wv, subject: ev.inst, bp: ev.bp });      // v192 "When opposing Spirits are destroyed"
    } else if (ev.type === 'DESTROYED') await fireFx(G.p[ev.key], 'DESTROYED', ev.inst, { subject: ev.inst, byOpp: !!ev.byOpp, byOppFx: !!ev.byOppFx, depl: !!ev.depl });
    else if (ev.type === 'REMAIN_THEN') await remainThen(ev);
    else if (ev.type === 'IMMORTAL') await immortalOffer(G.p[ev.key], ev.inst);
    else if (ev.type === 'NEXUS_DOWN') await fireFx(G.p[ev.key], 'NEXUS_DOWN', ev.inst, {});
    else if (ev.type === 'OWN_RETURNED') await fireFx(G.p[ev.key], 'OWN_RETURNED', ev.inst, { subject: ev.subj });      // v453 "When your Spirit is returned to the Hand"
    else if (ev.type === 'MIRAGE_SUMMON') await mirageSummonOffer(G.p[ev.key]);
    else if (ev.type === 'SOUL_BURST') await soulBurstCheck(G.p[ev.key]);
    else if (ev.type === 'SOUL_DEPLOY') await soulDeployOffer(G.p[ev.key], ev.inst);
    else if (ev.type === 'REMAIN_DISCARD') { const p = G.p[ev.key]; p.remainDue = Math.max(0, p.remainDue - 1); await runAct({ p, opp: G.p[other(p.key)], src: ev.inst, ctx: {} }, ev.act || { do: 'DISCARD_HAND', n: 1 }); }
    else if (ev.type === 'LEAVE_SUMMON') await leaveSummonOffer(G.p[ev.key], ev.inst);
    else if (ev.type === 'BRAVE_STAY') await braveStayOffer(G.p[ev.key], ev.inst, ev.zone);
    else if (ev.type === 'SOUL_STAY') await soulStayOffer(G.p[ev.key], ev.inst, ev.zone);
    else if (ev.type === 'BED_SENT') await fireFx(G.p[ev.key], 'BED_SENT', ev.inst, { subject: ev.inst });
    else if (ev.type === 'ALLY_LEAVES') await fireFx(G.p[ev.key], 'ALLY_LEAVES', ev.inst, { wv: ev.wv, subject: ev.inst, byOpp: true, byOppFx: ev.byOppFx, combined: ev.combined });
    else if (ev.type === 'REBORN') await rebirthAfter(G.p[ev.key], ev.inst);
    else if (ev.type === 'LEAVES') await fireFx(G.p[ev.key], 'LEAVES', ev.inst, { subject: ev.inst, byOpp: true, byOppFx: !!ev.byOppFx });
    else if (ev.type === 'BATTLE_WIN') await fireFxMulti([{ owner: G.p[ev.key], trigger: 'BATTLE_WIN', src: ev.inst, ctx: { subject: ev.inst, attacking: !!ev.att, victimId: ev.vic } }, { owner: G.p[ev.key], trigger: 'ALLY_BATTLE_WIN', src: null, ctx: { subject: ev.inst, attacking: !!ev.att, victimId: ev.vic } }]), await winRiderRun(ev);   // v0.78 also "... with your X Spirit" on other cards
    else if (ev.type === 'DESTROYS') await fireFx(G.p[ev.key], 'ALLY_DESTROYS', null, { attacker: ev.inst, subject: ev.inst, victim: ev.vic });
    releaseStandby(false);                               // v0.57.0: a card whose leave triggers have all resolved leaves Standby
  }
  if (G && G.over) { G.burstQ.length = 0; releaseStandby(true); G.evQ.length = 0; }
}


