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
