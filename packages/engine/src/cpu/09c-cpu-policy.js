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
     playChoice(p, opts)    the Main Step summon pick among the legal options (null = none)
   --------------------------------------------------------------------- */
/* the play rule both profiles had before P3: highest positive cpuPlayScore, the first one on a tie */
const cpuPlayPickBest = (p, opts) => {
  let best = null;
  for (const h of opts) { const sc = cpuPlayScore(p, h); if (sc > 0 && (!best || sc > best.sc)) best = { h, sc }; }
  return best ? best.h : null;
};
/* P3 candidate 2 (2026-12-21): the Main Step summon pick by its result. Each legal option (rule score above 0) is summoned in a
   snapshot, the board is valued with cpuEval, and the state is restored, so the option with the best value is picked. No random
   draw is used, so the pairs of a bench still share their draws. The restore refills the live Hand in place: options are matched
   by uid, never by object. */
const cpuPlayPickEval = (p, opts) => {
  const cands = opts.filter(h => cpuPlayScore(p, h) > 0);
  if (!cands.length) return null;
  const snap = matchSnapshot(), host = io.host;
  // the simulation is silent: no board view (its invariants run on the half-done state), no log line, no decision
  io.host = { name: 'sim', view() {}, log() {}, decide() { throw new Error('sim: no decisions'); }, hold() { return null; } };
  let best = null;
  try {
    for (const h of cands) {
      matchRestore(snap);
      const cur = p.hand.find(x => x.uid === h.uid);
      if (!cur) continue;
      try { summon(p, cur, null); } catch (e) { continue; }   // an option the engine refuses is not a choice
      const v = cpuEval(p);
      if (!best || v > best.v) best = { uid: h.uid, v };
    }
  } finally { matchRestore(snap); io.host = host; }
  if (!best) return null;
  return p.hand.find(x => x.uid === best.uid) || null;
};
/* the seat the bench makes a candidate (null = none); a candidate only plays a smart CPU seat */
let CPU_CANDIDATE_SEAT = null;
const CPU_POLICY_LEGACY = {
  name: 'legacy',
  playChoice: cpuPlayPickBest,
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
  playChoice: cpuPlayPickBest,
  flashKeep: p => smartFlashKeep(p),
  levelFlip: (p, f, gain) => smartLevelFlip(p, f, gain),
  burstBeforeSummons: false,
  guardNeed: p => smartGuardNeed(p),
  attackScore: (p, a, W) => smartAttackScore(p, a, W),
  blockScore: (d, att, b, W) => smartBlockScore(d, att, b, W),
  burstPick: (p, bs) => (SMART_OFF.burst ? bs[0] || null : bs.find(h => !(isSpiritForm(CARDS[h.id]) && p.spirits.length < 6 && cpuCanPlay(p, h))) || null),
  wantsRedraw: hand => smartWantsRedraw(hand),
};
const CPU_POLICY_CANDIDATE = { ...CPU_POLICY_SMART, name: 'candidate', playChoice: cpuPlayPickEval };
/** The policy of a seat: legacy when the legacy profile plays it, the candidate for the bench's candidate seat, else smart. */
function cpuPolicy(p) {
  if (!cpuSmart(p)) return CPU_POLICY_LEGACY;
  return CPU_CANDIDATE_SEAT === p.key ? CPU_POLICY_CANDIDATE : CPU_POLICY_SMART;
}
