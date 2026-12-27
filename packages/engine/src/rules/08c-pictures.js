/* ---------------------------------------------------------------------
   WHAT THE PICTURE NEEDS TO KNOW (v0.285.0, docs/ai/battle-fx-plan.md F1). Nothing here changes a rule, the log or the rng.
   - strike {side, uid, foes, down, fall, life, last, guard, direct}: a battle is decided; sent BEFORE a card leaves or a Life is taken, then the host may hold ('anim') until it was seen.
       foes = uids of the Spirits it battles ([] = the Life), down = those that will be destroyed, fall = the attacker will be destroyed; life = Life to be lost, last = it ends the match,
       guard = nothing can be lost, direct = the attack aims at that Spirit (nobody blocked). The host never works out who won.
   - inst.how: how a card came onto the Field, null = an ordinary summon; inst.howBy: uid of the card whose effect did it
   - guard {side, uid}: this card is unaffected by the effect that is resolving (fxImmuneWhy)
   - trigger {side, id, cost, need, hit, guard}: an Ultimate Trigger sent this card from the other Deck; hit = its cost is below `need`, guard = that hit was guarded
   - exitWay(uid): where a card that left the Field went and why
   --------------------------------------------------------------------- */
const cameFrom = (p, i) => (p.soulState.includes(i) ? 'soulState' : p.trash.includes(i) || p.standby.includes(i) ? 'trash' : p.removed.includes(i) ? (accelList(CARDS[i.id]).length ? 'accel' : 'removed') : i.mirage ? 'mirage' : null);
/** 'destroyed' | 'depleted' | 'trash' (sent there as a cost or by an effect) | 'hand' | 'deck' | 'removed' | 'soulState' | null (still on the Field: under a card, or a Brave that combined) */
function exitWay(uid) {
  const is = x => x.uid === uid, has = L => (L || []).some(is);
  for (const k of ['player', 'opponent']) {
    const p = G.p[k];
    for (const f of fieldList(p)) if (is(f) || has(f.under) || has(f.fd) || [f.brave, ...(f.xb || [])].some(b => b && is(b))) return null;
    if (has(p.hand)) return 'hand'; if (has(p.deck) || has(p.deckUp)) return 'deck'; if (has(p.removed)) return 'removed'; if (has(p.soulState)) return 'soulState'; if (p.burst && is(p.burst)) return 'removed';
    const s = p.trash.concat(p.standby).find(is); if (s) return s.leftWhy && s.leftWhy.t === G.turnNo && /^de/.test(s.leftWhy.w) ? s.leftWhy.w : 'trash';
  }
  return 'destroyed';      // a Token goes back to the supply
}
async function strikeShow(A, att, foes, o) {
  const s = SESSION; io.view(Object.assign({ type: 'strike', side: A.key, uid: att.uid, bp: bpOf(att), foes: foes.map(f => f.uid), down: [], fall: false, life: 0, last: false, guard: false, direct: false }, o));
  const h = io.hold('anim'); if (h) { await h; if (s !== SESSION) throw ABORT; }
}
async function triggerShow(p, id, need, hit, guard) {
  const s = SESSION; io.view({ type: 'trigger', side: p.key, id, cost: CARDS[id].cost, need, hit, guard: !!guard });
  const h = io.hold('anim'); if (h) { await h; if (s !== SESSION) throw ABORT; }
}
