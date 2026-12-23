/* ---------------------------------------------------------------------
   CPU EVALUATION POLICY (v0.32, Aegis study point 7)
   Every decision scores its legal options in one unit and takes the best;
   passing scores 0, so the CPU never acts just because it can pay.
   Personalities are weight sets only (never code branches).
   --------------------------------------------------------------------- */
const CPU_PROFILES = {
  balanced:   { life: 10, oppLife: 10, unit: 1, bp: 1, symbol: 3, cost: 0.6, spirit: 2, nexus: 4, coreUse: 0.4, risk: 1, guard: 1 },
  aggressive: { life: 7, oppLife: 14, unit: 1, bp: 1, symbol: 4, cost: 0.6, spirit: 2, nexus: 3, coreUse: 0.3, risk: 0.6, guard: 0 },
  defensive:  { life: 14, oppLife: 8, unit: 1.2, bp: 1, symbol: 3, cost: 0.6, spirit: 2.5, nexus: 4, coreUse: 0.5, risk: 1.5, guard: 2 },
};
const CPU_PROFILE_NAMES = Object.keys(CPU_PROFILES);
let CPU_SIM_PROFILES = {};          // test hook: per-side profile for CPU-vs-CPU matches
function cpuProfileName(p) {
  const n = (p && p.cpuProfile) || CPU_SIM_PROFILES[p && p.key] || SETTINGS.cpuProfile;
  return CPU_PROFILES[n] ? n : 'balanced';
}
function cpuW(p) { return CPU_PROFILES[cpuProfileName(p)]; }
/* Life is worth more the less of it is left: losing the last core is the whole game */
function lifeValue(l) { return l <= 0 ? -100 : l + 6 * (1 - Math.pow(0.6, l)); }
function lifeLoss(l, dmg) { return lifeValue(l) - lifeValue(l - dmg); }
const symOf = s => (CARDS[s.id] ? attackSymbols(s) : 0);
/* value of one Spirit on the field (BP in thousands, symbols, printed cost as a proxy for its effects) */
function unitValue(s, W) {
  const c = CARDS[s.id];
  return W.spirit + W.bp * bpOf(s) / 1000 + W.symbol * symOf(s) + W.cost * (c.cost || 0);
}
/* the whole board from p's side in one unit; used by tests and to explain decisions */
function cpuEval(p, W = cpuW(p)) {
  const o = G.p[other(p.key)], side = (x, k) => x.spirits.reduce((s, f) => s + unitValue(f, W), 0) + W.nexus * x.nexus.length + 0.5 * x.hand.length + 0.3 * reserveTotal(x) * k;
  return Math.round((W.life * lifeValue(p.life) - W.oppLife * lifeValue(o.life) + W.unit * (side(p, 1) - side(o, 1))) * 100) / 100;
}
/* Main Step: score one card in Hand that cpuCanPlay already accepted (0 or less = do not play) */
function cpuPlayScore(p, h, W = cpuW(p)) {
  const c = CARDS[h.id], ec = effCost(p, c);
  if (c.type === 'Nexus') {
    if (p.nexus.some(n => n.id === h.id)) return 0;
    if (ec <= 2) return 5 * W.nexus - W.coreUse * ec;                                       // a cheap new Nexus first (old CPU order)
    // cpuRev 8: a dearer Nexus is played after the Spirits, while the Flash cores stay (before: never)
    return smartRev8(p) && reserveTotal(p) - ec >= smartFlashKeep(p) ? Math.max(0.5, W.nexus - W.coreUse * ec) : 0;
  }
  if (c.type !== 'Spirit' && c.type !== 'Ultimate') return 0;
  const bp0 = (c.levels[0] && c.levels[0].bp) || 0;
  return W.spirit + W.bp * bp0 / 1000 + W.symbol * (c.symbols || 0) + W.cost * (c.cost || 0) + (c.cost || 0) * 0.05 - W.coreUse * ec;
}
/* v0.59.6 MATCH FUZZER hook (Q1 quality bundle, Aegis idea): while FUZZ[side] is on, that CPU picks a uniformly random legal option
   (or passes) at its play, attack and block decisions, drawing from the seeded game rng, so a fuzzed match replays from its seed +
   the same FUZZ setting (tools/fuzz.mjs, tests/fuzz-cases). Off in normal play. */
let FUZZ = {};
/* owner 2026-11-15 (PF8 p): Easy no longer slips at random (it skipped lethal attacks and read as losing on purpose); Easy = the legacy CPU without the smart layer.
   G.cpuRev (rules revision, kept in records): 1 = before 2026-11-15 (Easy slips, legacy guard without lethal defence), 2 = v0.237.0, 3 = the human Brave stay prompt (BRAVE_STAY), 4 = Imagine Brave rules (isImagine, 06b-brave.js), 5 = Imagine side choice (askBraveSide), 6 = both players' triggers of one moment in one pool (fireFxBoth), 7 = the Hard level looks ahead before it attacks (09d).
   8 = the smart CPU attacks as a group, keeps a reserve blocker, plays dear Nexuses, levels them and exhausts its weakest Spirit (2026-12-23).
   A record without cpuRev replays as 1, so old records replay as they were played. */
const cpuSlips = p => !!(G && G.cpuRev < 2 && G.lvl === 'easy' && p.cpu && p.key === 'opponent' && rng() < 0.3);
/* DECISION AUDIT (2026-11-29, Aegis function E4): a debug switch that records why the CPU chose what it chose. cpuAuditOn(true) starts a log;
   every play / attack / block choice then pushes {k, seat, turn, pick, slip, cands: [{n, sc}]} (candidates best first, at most 5). Read-only: it
   draws no random number and changes no answer, so a match plays out the same with or without it. */
let CPU_AUDIT = null;
function cpuAuditOn(on) { CPU_AUDIT = on ? [] : null; return CPU_AUDIT; }
function cpuAuditLog() { return CPU_AUDIT; }
function auditPush(k, p, pick, slip, scored) {
  if (!CPU_AUDIT) return;
  const nm = x => (x && (x.name || (CARDS[x.id] || {}).name)) || String((x && x.id) || '?');
  CPU_AUDIT.push({ k, seat: p.key, turn: (typeof G !== 'undefined' && G) ? G.turnNo : 0, pick: pick ? nm(pick) : null, slip, cands: scored.slice().sort((a, b) => b.sc - a.sc).slice(0, 5).map(e => ({ n: nm(e.x), sc: Math.round(e.sc * 1000) / 1000 })) });
}
function fuzzPick(p, opts) { if (!p || !opts.length || (!FUZZ[p.key] && !cpuSlips(p))) return undefined; const i = Math.floor(rng() * (opts.length + 1)); return i < opts.length ? opts[i] : null; }
function cpuPlayChoice(p, opts) {
  const fz = fuzzPick(p, opts); if (fz !== undefined) { if (CPU_AUDIT) auditPush('play', p, fz, true, opts.map(h => ({ x: h, sc: cpuPlayScore(p, h) }))); return fz; }
  const pick = cpuPolicy(p).playChoice(p, opts);      // CpuPolicy (09c): the pick; the legacy and smart policies keep the old rule
  if (CPU_AUDIT) auditPush('play', p, pick, false, opts.map(h => ({ x: h, sc: cpuPlayScore(p, h) })));
  return pick;
}
/* lethal check: even if every ready blocker stops one of the attackers with the most symbols, the rest finish the opponent */
/* v0.42 "Unless the opponent discards a Magic card" (OPP_DISCARD_MAGIC_OR): the CPU pays with its cheapest Magic card when it holds two or more
   (spare card) or when its Life is 2 or less (every effect hurts more); otherwise it keeps the Magic cards. Returns the card to discard or null. */
function cpuKeepMagicOrPay(p, c, M) {
  if (!M.length) return null;
  if (M.length < 2 && p.life > 2) return null;
  return M.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0];
}
function cpuLethal(p) {
  const o = G.p[other(p.key)];
  const att = p.spirits.filter(s => !s.exhausted && !cantAttack(p, s) && symOf(s) > 0).sort((a, b) => symOf(b) - symOf(a));
  const blocks = o.spirits.filter(s => canBlockState(o, s)).length;
  const through = att.slice(blocks).reduce((n, s) => n + symOf(s), 0);
  return att.length > 0 && through >= o.life;
}
/* how many of my Spirits should stay ready to block: enough when the opponent's next attack could take most of my Life */
function guardNeed(p, W) { return cpuPolicy(p).guardNeed(p, W); }   // CpuPolicy (09c): smart or legacy
/* the fewest ready blockers that keep the opponent's ready attackers (largest symbols first) below my Life */
function lethalGuard(p) {
  const o = G.p[other(p.key)], sy = o.spirits.filter(s => !cantAttack(o, s)).map(symOf).filter(n => n > 0).sort((a, b) => b - a);
  let k = 0;
  while (k < sy.length && sy.slice(k).reduce((n, x) => n + x, 0) >= p.life) k++;
  return k;
}
function legacyGuardNeed(p, W) {
  const o = G.p[other(p.key)], threat = o.spirits.reduce((n, s) => n + symOf(s), 0);
  if (!o.spirits.length) return 0;
  if (threat >= p.life) return Math.min(o.spirits.length, Math.ceil(W.guard));
  return p.life <= 2 ? 1 : 0;
}
/* v0.205.2: a held Flash can flip a fair fight. Public information only (the CPU never reads the human's Hand): a Hand with cards and
   enough Reserve to pay a typical Flash. 1 = possible threat. */
function cpuFlashThreat(o) {
  return o.hand.length > 0 && reserveTotal(o) >= 3 ? 1 : 0;
}
/* Attack Step: score attacking with a; 0 or less = keep it home */
function cpuAttackScore(p, a, W = cpuW(p)) {
  return cpuPolicy(p).attackScore(p, a, W);
}
function legacyAttackScore(p, a, W) {
  const o = G.p[other(p.key)], oppB = o.spirits.filter(s => !s.exhausted && !s.noAB), sym = symOf(a), abp = bpOf(a);
  const dmg = W.oppLife * lifeLoss(o.life, Math.min(sym, o.life));
  if (!oppB.length) return dmg + 0.1;
  const maxB = oppB.reduce((m, b) => Math.max(m, bpOf(b)), 0);
  if (abp > maxB) {
    const win = Math.max(0.5, Math.min(dmg, Math.min(...oppB.map(b => W.unit * unitValue(b, W))))) + 0.1;           // they take the hit or lose a blocker
    const thr = cpuFlashThreat(o);
    return thr && abp - maxB <= 3000 && o.life > sym ? win - W.risk * thr * W.unit * unitValue(a, W) * 0.5 : win;    // a thin lead can be flipped by a held Flash
  }
  if (abp === maxB && o.life <= sym) return dmg;                                                                         // a trade at worst, game if unblocked
  return dmg * 0.25 - W.risk * W.unit * unitValue(a, W) - (abp === maxB ? 0 : 1);                                         // a stronger blocker waits
}
function cpuAttackChoice(p) {
  const ready = p.spirits.filter(s => !s.exhausted && !cantAttack(p, s) && abTaxOK(p, s)).sort((a, b) => bpOf(b) - bpOf(a));
  if (!ready.length) return null;
  const fz = fuzzPick(p, ready); if (fz !== undefined) { if (CPU_AUDIT) auditPush('attack', p, fz, true, ready.map(a => ({ x: a, sc: cpuAttackScore(p, a) }))); return fz; }
  const plan = CPU_ATTACK_PLAN; CPU_ATTACK_PLAN = undefined;      // CPU plan P4: the lookahead's choice
  if (plan !== undefined) return ready.find(s => s.uid === plan) || null;
  if (cpuLethal(p)) return ready.slice().sort((a, b) => symOf(b) - symOf(a) || bpOf(b) - bpOf(a))[0];
  const W = cpuW(p), keep = guardNeed(p, W);
  if (ready.length <= keep) return null;
  let best = null; const aud = CPU_AUDIT ? [] : null;
  for (const a of ready) { const sc = cpuAttackScore(p, a, W); if (aud) aud.push({ x: a, sc }); if (sc > 0 && (!best || sc > best.sc)) best = { a, sc }; }
  if (!best && smartRev8(p)) { const s = smartSwarm(p, ready, keep, W); if (s) best = { a: s, sc: 0 }; }
  if (aud) auditPush('attack', p, best && best.a, false, aud);
  return best ? best.a : null;
}
/* Block: compare taking the hit with each blocker; returns the best blocker or null (take the hit) */
function cpuBlockScore(d, att, b, W = cpuW(d)) {
  const abp = bpOf(att), bb = bpOf(b), mine = W.unit * unitValue(b, W), theirs = W.unit * unitValue(att, W), saved = W.life * lifeLoss(d.life, Math.min(symOf(att), d.life));
  if (bb > abp) return saved + theirs;
  if (bb === abp) return saved + theirs - mine;
  return saved - mine * (1 + W.risk) - 4 * W.unit;          // a chump block also costs the body's next attack
}
function cpuChooseBlock(d, att) {
  const blockers = d.spirits.filter(s => canBlockState(d, s));
  if (!blockers.length) return null;
  const fz = fuzzPick(d, blockers); if (fz !== undefined) { if (CPU_AUDIT) auditPush('block', d, fz, true, blockers.map(b => ({ x: b, sc: cpuBlockScore(d, att, b) }))); return fz; }
  const W = cpuW(d), lethalHit = symOf(att) >= d.life;
  let best = null; const aud = CPU_AUDIT ? [] : null;
  for (const b of blockers) {
    let sc = cpuPolicy(d).blockScore(d, att, b, W);
    if (lethalHit) sc += 1000;                            // must block; the scores still prefer a winner, else the cheapest body
    else sc -= 0.01 * bpOf(b) / 1000;                     // equal value: block with the weaker one
    if (aud) aud.push({ x: b, sc });
    if (!best || sc > best.sc) best = { b, sc };
  }
  if (aud) auditPush('block', d, best && best.sc > 0 ? best.b : null, false, aud);
  return best && best.sc > 0 ? best.b : null;
}
function setCpuProfile(name, side) {
  if (!CPU_PROFILES[name]) return false;
  if (side) CPU_SIM_PROFILES[side] = name; else { SETTINGS.cpuProfile = name; saveSettings(); }
  return true;
}
