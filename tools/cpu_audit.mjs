#!/usr/bin/env node
// CPU decision audit (Stage A1, 2026-11-09): plays CPU-vs-CPU headless matches and flags decisions that are plainly bad by public
// information only, with seed / turn / a one-line state. Output: JSON on stdout, or --md writes docs/reports/cpu-audit-2026-11.md.
//   node tools/cpu_audit.mjs [--matches N] [--format standard|eternal] [--legacy] [--md]
// Detectors (all checked at the decision, from the board the CPU sees):
//   attack-into-stronger   attacked although every ready blocker is stronger and the hit is not lethal
//   attack-exposes-lethal  after the attack no ready blocker is left and the opponent's symbols can finish the CPU next turn
//   missed-lethal          a lethal attack existed (cpuLethal) and the CPU did not take it
//   chump-block            blocked with a weaker Spirit although the hit was not lethal
//   no-block-lethal        did not block a lethal hit although a blocker was ready
//   idle-summon            Main Step ended with a payable Spirit in Hand and nothing played
//                          known false positive (seed 5012, 2026-11-15): a second copy of a Spirit already summoned that turn,
//                          payable at End Step only because battle freed cores; read the log before treating a flag as a bug
//   idle-attack            ready attacker kept home with no opposing ready blocker, no guard needed
//   lethal-swing-failed    the CPU attacked for lethal (cpuLethal) and the opponent was still alive at the end of that turn (2026-11-13: all 7 in 30 matches were opposing Flash/Burst defence after unblocked hits, not a CPU pick)
//   attacker-lost-for-nothing  the attacker died without taking Life or a Spirit (2026-11-13: both in 30 matches were opposing Flash answers, seeds 5006 / 5010, not a CPU pick)
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playHeadless, loadEngine } from '../packages/engine/headless.mjs';
import { DECKS, KEYS } from './cpu_bench.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('--matches', 24)), FORMAT = arg('--format', 'standard');

export async function audit({ matches = N, format = FORMAT, legacy = false, profiles = ['balanced', 'balanced'] } = {}) {
  const found = [];
  for (let i = 0; i < matches; i++) {
    const a = DECKS[i % DECKS.length], b = DECKS[(i * 3 + 1) % DECKS.length], seed = 5000 + i;
    let turnNote = 0, lethalPend = null;      // lethal-swing-failed: the CPU went for lethal and the opponent was still alive when its turn ended
    const flag = (kind, E, p, note) => { if (found.length < 4000) found.push({ kind, seed, deckA: a, deckB: b, turn: E.G.turnNo, seat: p.key, state: `life ${E.G.p.player.life}/${E.G.p.opponent.life}; ${note}` }); };
    const hook = (E) => {
      const sym = s => E.__ctx.BS.symOf(s);
      E.__eval(`(() => { const A = cpuAttackChoice, B = cpuChooseBlock; cpuAttackChoice = function (p) { const r = A(p); globalThis.__aud('attack', p, r); return r; }; cpuChooseBlock = function (d, att) { const r = B(d, att); globalThis.__aud('block', d, r, att); return r; }; const DB = doBattle; doBattle = async function (k, att) { const o = G.p[other(k)], me = G.p[k], b = { ol: o.life, os: o.spirits.length, ms: me.spirits.length, abp: bpOf(att), name: CARDS[att.id].name, ob: o.spirits.map(s => bpOf(s) + (s.exhausted ? 'ex' : '')).join('/') }; await DB(k, att); globalThis.__aud('battle', me, null, att, b); }; const SB = setBurst; setBurst = function (p, inst, m) { if (p.cpu && !m && isSpiritForm(CARDS[inst.id]) && canPlayCard(p, inst) && cpuCanPlay(p, inst) && p.spirits.length < 6) globalThis.__aud('burstspirit', p, inst); return SB(p, inst, m); }; })()`);
      const ctx = E.__ctx; ctx.__aud = (kind, p, r, att, x) => {
        const G = E.G, o = G.p[p.key === 'player' ? 'opponent' : 'player'];
        if (!p.cpu || G.over) return;
        if (kind === 'attack') {
          const ready = p.spirits.filter(s => !s.exhausted);
          if (r) {
            r.__audLethal = !!E.__ctx.BS.cpuLethal(p);   // a lethal swing may spend an attacker to soak a block
            if (r.__audLethal && !lethalPend) lethalPend = { seat: p.key, turn: E.G.turnNo };
            const oppB = o.spirits.filter(s => !s.exhausted && !s.noAB);
            if (oppB.length && oppB.every(x => E.__ctx.BS.bpOf(x) > E.__ctx.BS.bpOf(r)) && sym(r) < o.life) flag('attack-into-stronger', E, p, `${E.CARDS[r.id].name} ${E.__ctx.BS.bpOf(r)} BP attacks into ${oppB.map(x => E.__ctx.BS.bpOf(x)).join('/')} BP`);
            const stay = ready.filter(s => s !== r).length, threat = o.spirits.reduce((n, s) => n + sym(s), 0);
            if (!stay && o.spirits.length && threat >= p.life && sym(r) < o.life) flag('attack-exposes-lethal', E, p, `last ready Spirit attacks; opp symbols ${threat} vs my life ${p.life}`);
          } else if (ready.length) {
            if (E.__ctx.BS.cpuLethal(p)) flag('missed-lethal', E, p, 'lethal attack available');
            else if (ready.some(s => !E.__ctx.BS.cantAttack(p, s)) && !o.spirits.some(s => !s.exhausted && !s.noAB) && o.spirits.length < 99 && E.__ctx.BS.guardNeed(p, E.__ctx.BS.cpuW(p)) < ready.length) flag('idle-attack', E, p, `${ready.length} ready attacker(s), opponent has no ready blocker`);
          }
        } else if (kind === 'battle') {
          const b = x, gone = !p.spirits.includes(att), oppLost = b.os - o.spirits.length, lifeLost = b.ol - o.life;
          if (gone && !att.__audLethal && oppLost <= 0 && lifeLost <= 0) flag('attacker-lost-for-nothing', E, p, `${b.name} ${b.abp} BP died; opp blockers ${b.ob || 'none'}, opp life ${b.ol}`);
        } else if (kind === 'burstspirit') {
          flag('burst-set-payable-spirit', E, p, `${E.CARDS[r.id].name} (cost ${E.CARDS[r.id].cost}) set as Burst while it was payable (reserve ${E.__ctx.BS.reserveTotal(p)})`);
        } else if (kind === 'block') {
          const bl = p.spirits.filter(s => E.__ctx.BS.canBlockState(p, s)), lethal = sym(att) >= p.life;
          if (r && !lethal && E.__ctx.BS.bpOf(r) < E.__ctx.BS.bpOf(att)) flag('chump-block', E, p, `${E.__ctx.BS.bpOf(r)} BP blocks ${E.__ctx.BS.bpOf(att)} BP, life ${p.life} sym ${sym(att)}`);
          if (!r && lethal && bl.length) flag('no-block-lethal', E, p, `lethal hit ${sym(att)} sym vs life ${p.life}`);
        }
      };
    };
    let lastMainHand = null;
    const onBoard = (E) => {
      const G = E.G; if (!G || G.over || !G.p[G.active].cpu) return;
      if (lethalPend && (G.active !== lethalPend.seat || G.turnNo !== lethalPend.turn)) { flag('lethal-swing-failed', E, G.p[lethalPend.seat], `turn ${lethalPend.turn}: lethal attack started, opponent survived`); lethalPend = null; }
      if (E.STEPS[G.step] === 'END' && G.turnNo >= 2 && turnNote !== G.turnNo * 2 + (G.active === 'player' ? 0 : 1)) {
        turnNote = G.turnNo * 2 + (G.active === 'player' ? 0 : 1);
        const p = G.p[G.active];
        if (p.hand.some(h => E.CARDS[h.id].type === 'Spirit' && E.canPlayCard(p, h) && E.__ctx.BS.cpuCanPlay(p, h)) && !p.spirits.length === false && p.spirits.length < 6 && p.hand.length === lastMainHand) flag('idle-summon', E, p, `payable Spirit kept: ${p.hand.filter(h => E.canPlayCard(p, h)).map(h => E.CARDS[h.id].name).join(', ')}`);
      }
      lastMainHand = G.p[G.active].hand.length;
    };
    const rr = await playHeadless({ seed, deckA: a, deckB: b, format, profiles: { player: profiles[0], opponent: profiles[1] }, timeoutMs: 60000, smart: !legacy, onBoard, keyA: KEYS[a] || null, keyB: KEYS[b] || null, onEngine: hook }); if (rr.errors.length && process.env.AUD_DEBUG) console.error(seed, rr.errors);
  }
  return found;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const f = await audit();
  const by = {}; for (const x of f) (by[x.kind] ||= []).push(x);
  console.log(JSON.stringify({ total: f.length, counts: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.length])), sample: Object.values(by).flatMap(v => v.slice(0, 3)) }, null, 1));
  if (process.argv.includes('--md')) {
    const rows = Object.values(by).flatMap(v => v.slice(0, 4));
    writeFileSync(join(ROOT, 'docs/reports/cpu-audit-2026-11.md'), '# CPU audit (2026-11-09)\n\nGenerated by `node tools/cpu_audit.mjs --md`: CPU-vs-CPU Standard matches (balanced vs balanced, seeds 5000+), public information only.\n\n| # | Kind | Seed | Decks | Turn | Seat | State |\n|---|---|---|---|---|---|---|\n' + rows.map((r, i) => `| ${i + 1} | ${r.kind} | ${r.seed} | ${r.deckA} / ${r.deckB} | ${r.turn} | ${r.seat} | ${r.state} |`).join('\n') + '\n\n## Counts\n' + Object.entries(by).map(([k, v]) => `- ${k}: ${v.length}`).join('\n') + '\n');
  }
}
