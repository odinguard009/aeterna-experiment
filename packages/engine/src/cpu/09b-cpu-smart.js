/* ---------------------------------------------------------------------
   SMART CPU (2026-11-09, roadmap A): rational play from public information only.
   The CPU never reads the opponent's Hand cards, Deck order or a face-down Burst: it sees life, Spirits, Reserve and the Hand SIZE.
   A game gets G.smart when it starts (Normal/Hard; Easy keeps the legacy CPU, no random slips and lethal defence since 2026-11-15 (G.cpuRev 2)). A recorded game without the flag replays
   with the legacy CPU. CPU_LEGACY[side] switches one seat back to the legacy rules (benchmark only, recorded in the replay).
   --------------------------------------------------------------------- */
let CPU_LEGACY = {}, SMART_OFF = {};   // SMART_OFF: ablation switches of the benchmark (guard, attack, block, keep, burst, redraw)
const cpuSmart = p => !!(G && G.smart && p && p.cpu && !CPU_LEGACY[p.key]);
function smartRev8(p) { return cpuSmart(p) && G.cpuRev >= 8; }
/* cpuRev 8: no single attack pays past a stronger blocker, but more attackers than blockers may. The defender is assumed to block
   the attackers with the most symbols and to destroy the most valuable ones; the cheapest attacker goes first to draw the block. */
function smartSwarm(p, ready, keep, W) {
  if (SMART_OFF.attack) return null;
  const o = G.p[other(p.key)], blockers = o.spirits.filter(s => !s.exhausted && !s.noAB), n = blockers.length;
  const send = ready.filter(s => symOf(s) > 0).sort((a, b) => symOf(b) - symOf(a) || bpOf(b) - bpOf(a)).slice(0, Math.max(0, ready.length - keep));
  if (!n || send.length <= n) return null;
  const through = send.slice(n).reduce((t, s) => t + symOf(s), 0), top = Math.max(...blockers.map(bpOf));
  const lost = send.filter(s => bpOf(s) < top).map(s => unitValue(s, W)).sort((a, b) => b - a).slice(0, n).reduce((t, v) => t + v, 0);
  if (through < 2 || W.oppLife * lifeLoss(o.life, Math.min(through, o.life)) <= 1.5 * W.risk * W.unit * lost) return null;
  return send.slice().sort((a, b) => unitValue(a, W) - unitValue(b, W))[0];
}
/* (a) defence: the fewest ready blockers so that the symbols left unblocked cannot take my Life (the opponent's best attackers get blocked first) */
function smartGuardNeed(p) {
  if (SMART_OFF.guard) return legacyGuardNeed(p, cpuW(p));
  const o = G.p[other(p.key)], sy = o.spirits.filter(s => !cantAttack(o, s)).map(symOf).filter(x => x > 0).sort((a, b) => b - a);
  // cpuRev 8, Standard only: the opponent can still summon one more attacker from its Hand when that one would be enough
  // (paired bench 2026-12-23: +5.5 points in Standard, -1.2 in Eternal)
  if (smartRev8(p) && G.format === 'standard' && o.hand.length && sy.reduce((t, x) => t + x, 0) + 1 >= p.life) sy.push(1);
  else if (!o.spirits.length) return 0;
  let k = 0;
  while (k < sy.length && sy.slice(k).reduce((t, x) => t + x, 0) >= p.life) k++;
  return Math.min(sy.length, p.life <= 2 ? Math.max(k, 1) : k);
}
/* (b) attack only with a positive expected outcome: through no ready blocker, past weaker blockers, or a trade that kills a body worth more */
function smartAttackScore(p, a, W) {
  if (SMART_OFF.attack) return legacyAttackScore(p, a, W);
  const o = G.p[other(p.key)], oppB = o.spirits.filter(s => !s.exhausted && !s.noAB), sym = symOf(a), abp = bpOf(a);
  const dmg = W.oppLife * lifeLoss(o.life, Math.min(sym, o.life));
  if (!oppB.length) return dmg + 0.1;
  const maxB = oppB.reduce((m, b) => Math.max(m, bpOf(b)), 0);
  if (abp > maxB) {
    const win = Math.max(0.5, Math.min(dmg, Math.min(...oppB.map(b => W.unit * unitValue(b, W))))) + 0.1, thr = cpuFlashThreat(o);
    return thr && abp - maxB <= 3000 && o.life > sym ? win - W.risk * thr * W.unit * unitValue(a, W) * 0.5 : win;
  }
  if (abp === maxB) return o.life <= sym ? dmg : Math.min(...oppB.filter(b => bpOf(b) === maxB).map(b => unitValue(b, W))) - unitValue(a, W) - 0.5;   // an even trade only when their body is worth more
  return -1;                                                                                               // a stronger blocker waits
}
/* (c) block by value: win or trade when it pays; a smaller body only blocks a hit that would end the game */
function smartBlockScore(d, att, b, W) {
  if (SMART_OFF.block) return cpuBlockScore(d, att, b, W);
  if (symOf(att) < d.life && bpOf(b) < bpOf(att)) return -99;
  return cpuBlockScore(d, att, b, W);
}
/* (d) core economy: keep the cores a held Flash Magic costs when leveling up (the Soul Core is never spent by the payment plan) */
function smartFlashKeep(p) {
  if (SMART_OFF.keep) return 0;
  let k = 0;
  for (const h of p.hand) { const c = CARDS[h.id]; if (c.type === 'Magic' && c.magic && c.magic.timing.includes('FLASH') && magicFx(c, 'flash')) { const n = effCost(p, c); if (n <= reserveTotal(p) && (!k || n < k)) k = n; } }
  return k;
}
/* (e) Main Step: the Burst card is set last and is never a Spirit I can still pay for */
function cpuBurstPick(p) {
  const bs = p.hand.filter(h => CARDS[h.id].burst);
  return cpuPolicy(p).burstPick(p, bs);
}
/* (h) mulligan: keep a hand with a Spirit I can play on the first turns and one more cheap card */
function smartWantsRedraw(hand) {
  if (SMART_OFF.redraw) return !(hand.some(h => CARDS[h.id].contract)) && hand.every(h => CARDS[h.id].cost > 3);
  if (hand.some(h => CARDS[h.id].contract)) return false;
  const cheap = hand.filter(h => CARDS[h.id].cost <= 4);
  return !(cheap.length >= 2 && cheap.some(h => CARDS[h.id].type === 'Spirit'));
}
/* (i) level-up by the fights it wins: +1000 BP that lifts this Spirit past the opponent's best Spirit (to attack through it, or to hold the line) is worth far more than the BP per core */
function smartLevelFlip(p, f, gain) {
  if (SMART_OFF.levelup) return 0;
  const o = G.p[other(p.key)], top = o.spirits.reduce((m, x) => Math.max(m, bpOf(x)), 0), now = bpOf(f);
  return top > 0 && now <= top && now + gain > top ? 4000 : 0;
}
