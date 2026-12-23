/* ---------------------------------------------------------------------
   CPU LOOKAHEAD (2026-12-22, CPU plan P4): the attack decision by its result. Every option (each ready attacker, or stop) is
   played out on the live state: this turn, then the opponent's whole turn, both seats on the smart policy; then the board is
   valued and the state restored (matchSnapshot). Hidden cards are not read: the opponent's Hand and Deck and the own Deck are
   dealt again from a separate random stream before each play-out, the same deal for every option of one sample, so the options
   are compared on equal terms. Nothing of it stays: state, random stream, host and record are restored.
   --------------------------------------------------------------------- */
let CPU_ATTACK_PLAN;                                   // the uid (null = stop) the lookahead chose; cpuAttackChoice consumes it
let CPU_LOOK = { samples: 2, wide: 5, errors: 0, runs: 0, slice: 40, yields: 0, yield: null };   // more than `wide` options: one sample (a count, never a clock: a match must replay)
const lookHost = { name: 'look', view() {}, log() {}, hold() { return null; }, async decide(seat, d) { return d.kind === 'info' ? null : cpuAnswer(seat, d); } };

/* deal the hidden cards again: xorshift on a seed of its own, never the match stream */
function lookDeal(p, seed) {
  let s = (seed >>> 0) || 1;
  const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const o = G.p[other(p.key)], pool = mix(o.hand.concat(o.deck)), n = o.hand.length;
  o.hand.splice(0, n, ...pool.slice(0, n)); o.deck.splice(0, o.deck.length, ...pool.slice(n));
  mix(p.deck);
}
async function lookPlayOut(p, uid) {
  const att = uid == null ? null : p.spirits.find(s => s.uid === uid);
  if (att) {
    await doBattle(p.key, att);
    if (!G.over && !attackStepOver()) await cpuAttack(p);
  }
  if (G.over) return;
  await endAttackFx(p); if (G.over) return;
  if (G.format === 'standard') { setStep(6); await cpuMain(p); if (G.over) return; }
  await endStep(p.key); if (G.over) return;
  const oppKey = other(p.key);
  await beginTurn(oppKey); if (G.over) return;
  await cpuTurn(G.p[oppKey]);
}
/** Returns the uid to attack with, or null to stop attacking. */
async function cpuLookAttack(p) {
  const ready = p.spirits.filter(s => !s.exhausted && !cantAttack(p, s) && abTaxOK(p, s));
  if (!ready.length || cpuLethal(p)) return undefined;
  const key = p.key, opts = ready.map(s => s.uid).concat([null]), sum = opts.map(() => 0), num = opts.map(() => 0);
  const snap = matchSnapshot(), host = io.host, seat = CPU_CANDIDATE_SEAT, audit = CPU_AUDIT, fxNow = FX_NOW;
  const samples = opts.length > CPU_LOOK.wide ? 1 : CPU_LOOK.samples;
  io.host = lookHost; CPU_CANDIDATE_SEAT = null; CPU_AUDIT = null; CPU_LOOKING = true;
  const my = SESSION;
  let since = Date.now(), gone = false;
  /* 2026-12-23: let the page breathe between play-outs (it froze up to 448 ms). Only between options, with the real match restored;
     a match left meanwhile is not touched again. */
  const breathe = async () => {
    if (!(CPU_LOOK.yield ?? (typeof document !== 'undefined' && !SIM)) || Date.now() - since < CPU_LOOK.slice) return;
    matchRestore(snap); io.host = host; CPU_CANDIDATE_SEAT = seat; CPU_AUDIT = audit; FX_NOW = fxNow; CPU_LOOKING = false;
    await new Promise(r => setTimeout(r, 0));
    since = Date.now(); CPU_LOOK.yields++;
    if (SESSION !== my) { gone = true; throw ABORT; }
    io.host = lookHost; CPU_CANDIDATE_SEAT = null; CPU_AUDIT = null; CPU_LOOKING = true;
  };
  try {
    for (let k = 0; k < samples; k++) {
      for (let i = 0; i < opts.length; i++) {
        await breathe();
        matchRestore(snap);
        lookDeal(G.p[key], snap.rng ^ Math.imul(k + 1, 2654435761));
        RNG_STATE = (snap.rng ^ Math.imul(k + 1, 40503)) >>> 0;
        CPU_LOOK.runs++;
        try { await lookPlayOut(G.p[key], opts[i]); } catch (e) { if (e === ABORT) throw e; CPU_LOOK.errors++; continue; }
        sum[i] += G.over ? (G.winner === key ? 1000 : -1000) : cpuEval(G.p[key]);
        num[i]++;
      }
    }
  } finally { if (!gone) { matchRestore(snap); io.host = host; CPU_CANDIDATE_SEAT = seat; CPU_AUDIT = audit; FX_NOW = fxNow; CPU_LOOKING = false; } }
  let best = -1;
  for (let i = 0; i < opts.length; i++) if (num[i] && (best < 0 || sum[i] / num[i] > sum[best] / num[best])) best = i;
  return best < 0 ? undefined : opts[best];
}
