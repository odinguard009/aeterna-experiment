/* ---------------------------------------------------------------------
   CpuPolicy (2026-12-21, CPU plan P1): the decisions that differ between the legacy profile and the smart CPU, behind one
   interface. Each policy has the same keys; cpuPolicy(p) picks the policy of a CPU seat (cpuSmart decides). The two policies
   reproduce exactly the code that used to sit at each `cpuSmart(p) ? smart... : legacy...` branch, so the replays are the
   same (tools/cpu_policy_check.mjs). Keys:
     flashKeep(p)           Reserve kept for a Flash in Level-up (0 = none)
     levelFlip(p, f, gain)  extra Level-up ratio for a Spirit that can flip a fight
     burstBeforeSummons     true = the Burst card is set before the summon loop (legacy), false = after (smart)
     guardNeed(p, W)        how many ready Spirits stay home to block
     attackScore(p, a, W)   Attack Step score of attacking with a (0 or less = keep home)
     blockScore(d, att, b, W)  block score of blocker b against att (the defender d)
     burstPick(p, bs)       the Burst card to set from the Burst candidates bs
     wantsRedraw(hand)      setup redraw of a hand
   --------------------------------------------------------------------- */
const CPU_POLICY_LEGACY = {
  name: 'legacy',
  flashKeep: () => 0,
  levelFlip: () => 0,
  burstBeforeSummons: true,
  guardNeed: (p, W) => (G.cpuRev >= 2 ? Math.max(legacyGuardNeed(p, W), lethalGuard(p)) : legacyGuardNeed(p, W)),   // PF8 p: lethal defence at every level
  attackScore: (p, a, W) => legacyAttackScore(p, a, W),
  blockScore: (d, att, b, W) => cpuBlockScore(d, att, b, W),
  burstPick: (p, bs) => bs[0] || null,
  wantsRedraw: (hand) => {
    if (hand.some(h => CARDS[h.id].contract)) return false;
    return hand.every(h => CARDS[h.id].cost > 3);
  },
};
const CPU_POLICY_SMART = {
  name: 'smart',
  flashKeep: p => smartFlashKeep(p),
  levelFlip: (p, f, gain) => smartLevelFlip(p, f, gain),
  burstBeforeSummons: false,
  guardNeed: p => smartGuardNeed(p),
  attackScore: (p, a, W) => smartAttackScore(p, a, W),
  blockScore: (d, att, b, W) => smartBlockScore(d, att, b, W),
  burstPick: (p, bs) => (SMART_OFF.burst ? bs[0] || null : bs.find(h => !(isSpiritForm(CARDS[h.id]) && p.spirits.length < 6 && cpuCanPlay(p, h))) || null),
  wantsRedraw: hand => smartWantsRedraw(hand),
};
/** The policy of a seat: smart when the smart CPU plays it (cpuSmart), legacy otherwise. */
function cpuPolicy(p) { return cpuSmart(p) ? CPU_POLICY_SMART : CPU_POLICY_LEGACY; }
