/* v0.88.0 S1 Standard Magic (roadmap item L, owner 2026-10-21 "agar game playable"): the shared shapes of the Standard (block A)
   Magic cards that had no runnable paragraph.
   Conditions (fxIf, 02a):
     lifeReduced: true|false      "If your Life was reduced (during) this turn" (any Life core left the owner's Life this turn;
                                  lifeTake records the turn in p.lifeRedTurn)
     allHave: {family, team, costIn: [n..], spiritsOnly | nexusOnly}
                                  "If all your Spirits/Nexuses have the X family / have <Team>" and "If all your Spirits are Cost
                                  2/4/6/8 with the X family": every card on the owner's Field (Spirits only with spiritsOnly)
                                  matches; with no such card the condition is not met (house reading, rules audit).
   Match field (fxMatch, 02a): familyAll ['RYUKI', 'Kamen'] = '"RYUKI" & "Kamen" family' (every listed family).
   Actions:
     DESTROY_OWN {match}          "Target one of your <X> Spirits. Destroy it." (own effect; ctx.did = false when nothing was
                                  destroyed, so "If you've done so, ..." follows with {"if": {"prev": true}})
     EXHAUST_OPP + coresLe        "Target an opposing Spirit with one core or less on it. Exhaust it."
     CANT_ATTACK_BLOCK + turn, costLe
                                  "Target an opposing Cost N or less Spirit. During this turn, it can't attack/block." (turn: the
                                  flag ends in the End Step, 07-turn.js; without turn it lasts the game as before)
   v0.89.0 S1 part 2:
     condition ctrlFamily {any: [..], is}   "If you control any X/Y family Spirit" (is: false = none of them)
     BP_TARGET perExhausted                 "For each exhausted Spirit you control, give it +N BP" (N times that count)
     BP_TARGET sets ctx.picked; DESTROY_PICKED destroys that Spirit ("When this battle ends, destroy it", inside END_BATTLE;
                                            a Magic card's delayed effect resolves from the Trash, 02o)
     BP_MINUS other                         "Target two opposing Spirits ...": a second BP_MINUS picks another Spirit
     EXHAUST_OPP oppChooses + refreshedOnly "The opponent targets a refreshed Spirit they control. Exhaust it."
     SOUL_HOLDER_CORE                       "Target an opposing Spirit with [Soul Core] on it. Send a core from it to the
                                            Reserve. (The opponent chooses which core.)": the opponent keeps the Soul Core
                                            while another core is on it
     BOUNCE_OPP bpLeOwnLv1: match           "with a BP equal or inferior to the original LV1 BP of one of your X Spirits"
     LIFE_SHIELD {n}                        "Target (n) opposing Spirit(s). During this turn, your Life can't be reduced by
                                            its attack." (08-battle: the unblocked attack takes no Life)
     BLOCK_EXHAUSTED_OPP                    "Target an opposing Spirit. During this battle, it can block even while exhausted."
   v0.90.0 S1 part 3:
     match keyword: 'Clash'                 "a Spirit with Clash" (the card prints the keyword head "Clash (...)")
     match noText                           "with no printed effects" (the card has no effect text)
     SUMMON_HAND match by colour / noText   "Target a Purple Spirit card with no printed effects in your Trash. Summon it";
                                            the summoned card becomes ctx.picked (for "When this battle ends, destroy the summoned")
     OWN_CORE_TO_LIFE {match}               "Target one of your X Spirits. Send a core, besides [Soul Core], from it to your Life."
   A team is printed as the card's head line "[Team: X]" / "[Teams: X/Y]"; cardTeams reads it from the card text. */
function cardTeams(k) {
  const tx = (k && (k.desc || k.text)) || '', m = /\[Teams?:\s*([^\]]+)\]/.exec(tx), L = m ? m[1].split('/').map(x => x.trim()).filter(Boolean) : [];
  if (/This card has every team/.test(tx)) L.includes = () => true;      // v0.205 "This card has every team" (Diva On Stage): matches any team query
  return L;
}
function allHaveShapeOK(q) { return !!q && typeof q === 'object' && (q.family != null || q.familyAny != null || q.team != null || q.costIn != null || q.color != null)
  && (q.family == null || typeof q.family === 'string') && (q.familyAny == null || (Array.isArray(q.familyAny) && q.familyAny.length > 0 && q.familyAny.every(x => typeof x === 'string' && x))) && (q.team == null || typeof q.team === 'string')
  && (q.costIn == null || (Array.isArray(q.costIn) && q.costIn.length > 0 && q.costIn.every(n => Number.isInteger(n) && n >= 0 && n <= 30)))
  && (q.color == null || ['red','purple','green','white','yellow','blue'].includes(q.color)) && (q.spiritsOnly == null || q.spiritsOnly === true) && (q.nexusOnly == null || (q.nexusOnly === true && !q.spiritsOnly)); }
function allHaveOK(owner, q) {
  if (!allHaveShapeOK(q)) return fxUnknown('condition', 'allHave');
  const L = q.spiritsOnly ? owner.spirits : q.nexusOnly ? owner.nexus : fieldList(owner);
  return L.length > 0 && L.every(f => { const k = CARDS[f.id];
    return (!q.family || (k.families || []).includes(q.family)) && (!q.familyAny || q.familyAny.some(x => (k.families || []).includes(x))) && (!q.team || cardTeams(k).includes(q.team)) && (!q.costIn || q.costIn.includes(ccost(k, f))) && (!q.color || ccolors(k, f).every(x => x === q.color)); });
}
(() => {
  const E = FX_ACTIONS.EXHAUST_OPP, eChk = E.chk, eCands = E.cands, eTxt = E.txt;
  E.chk = a => eChk(a) && (a.coresLe == null || (Number.isInteger(a.coresLe) && a.coresLe >= 0 && a.coresLe <= 10));
  E.cands = (c, a) => eCands(c, a).filter(t => a.coresLe == null || totalCores(t) <= a.coresLe);
  E.txt = a => eTxt(a) + (a.coresLe != null ? ` with ${a.coresLe} core${a.coresLe === 1 ? '' : 's'} or less on it` : '');
  const N = FX_ACTIONS.CANT_ATTACK_BLOCK, nChk = N.chk, nCands = N.cands, nRun = N.run, nTxt = N.txt;
  const okN = a => (a.turn == null || a.turn === true) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30));
  N.chk = a => nChk(a) && okN(a);
  N.cands = (c, a) => nCands(c, a).filter(t => !a || a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe);
  N.can = (c, a) => N.cands(c, a).length > 0;
  N.txt = a => a.turn ? `during this turn, ${a.n === 1 ? 'an opposing Spirit/Ultimate' : a.n + ' opposing Spirits/Ultimates'}${a.costLe != null ? ' with cost ' + a.costLe + ' or less' : ''} can't attack/block` : nTxt(a);
  N.run = async (c, a) => {
    if (!a.turn && a.costLe == null) return nRun(c, a);
    const L = N.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
    const T = await pickOppSpirits(c, L, a.n, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit that can't attack/block${a.turn ? ' this turn' : ''} (glowing).`);
    if (!T.length) { c.ctx.did = false; return; }
    for (const t of T) { t.noAB = true; if (a.turn) t.noABTurn = G.turnNo; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} can't attack/block during this ${a.turn ? 'turn' : 'game'}.`); }
    io.view({ type: 'board' });
  };
})();
(() => {
  const B = FX_ACTIONS.BP_TARGET, bChk = B.chk, bRun = B.run, bTxt = B.txt;
  const exN = c => c.p.spirits.filter(x => x.exhausted).length;
  B.chk = a => bChk(a) && (a.perExhausted == null || a.perExhausted === true);
  B.txt = a => bTxt(a) + (a.perExhausted ? ' for each exhausted Spirit you control' : '');
  B.run = async (c, a) => {
    if (!a.perExhausted) return bRun(c, a);
    const k = exN(c); if (!k) { c.ctx.did = false; return; }
    return bRun(c, Object.assign({}, a, { n: a.n * k, perExhausted: undefined }));
  };
  const M = FX_ACTIONS.BP_MINUS, mChk = M.chk, mCands = M.cands, mRun = M.run, mTxt = M.txt;
  M.chk = a => mChk(a) && (a.other == null || a.other === true);
  M.cands = (c, a) => mCands(c, a).filter(t => !c.ctx || !c.ctx.bpmEx || !c.ctx.bpmEx.includes(t));
  M.can = (c, a) => { const o = c.ctx && c.ctx.bpmEx; if (a && a.other) c.ctx.bpmEx = c.ctx.bpmHit || []; const r = M.cands(c, a).length > 0; if (c.ctx) c.ctx.bpmEx = o; return r; };
  M.txt = a => mTxt(a) + (a.other ? ' (another Spirit)' : '');
  M.run = async (c, a) => {
    const before = new Map(c.opp.spirits.map(t => [t, t.bpMod || 0]));
    c.ctx.bpmEx = a.other ? (c.ctx.bpmHit || []) : null;
    try { await mRun(c, a); } finally { c.ctx.bpmEx = null; }
    const hit = [...before.keys()].filter(t => (t.bpMod || 0) < before.get(t));
    c.ctx.bpmHit = (c.ctx.bpmHit || []).concat(hit);
  };
  const E = FX_ACTIONS.EXHAUST_OPP, eChk = E.chk, eCands = E.cands, eRun = E.run, eTxt = E.txt;
  E.chk = a => eChk(a) && (a.oppChooses == null || a.oppChooses === true) && (a.heavy == null || (a.heavy === true && a.oppChooses === true));
  E.txt = a => a.oppChooses ? `the opponent chooses ${a.n === 1 ? 'one' : a.n} of their refreshed Spirits; exhaust ${a.n === 1 ? 'it' : 'them'}` : eTxt(a);
  E.run = async (c, a) => {
    if (!a.oppChooses) return eRun(c, a);
    if (!E.cands(c, a).length) { c.ctx.did = false; return; }
    const hit = [];
    // the opponent targets: the CPU gives up its weakest refreshed Spirits, a human opponent taps them (v0.183: n of them, Windstorm)
    for (let j = 0; j < a.n; j++) {
      const L = E.cands(c, a); if (!L.length) break;
      const t = c.opp.cpu ? L.slice().sort((x, y) => (bpOf(x) - bpOf(y)) || (x.cores - y.cores))[0]
        : await fxPickTarget(Object.assign({}, c, { p: c.opp }), L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Choose one of your refreshed Spirits to exhaust (glowing).`);
      if (!t) break;
      hit.push(t); t.exhausted = true; if (a.heavy) setHeavy(t); log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} is ${a.heavy ? 'heavy ' : ''}exhausted (the opponent chose it).`);
    }
    await exhaustedFx(c.p, c.src, hit, !!a.heavy);
  };
  const H = FX_ACTIONS.HEAVY_EXHAUST_OPP, hChk = H.chk, hCands = H.cands, hRun = H.run, hTxt = H.txt;
  H.chk = a => hChk(a) && (a.oppChooses == null || a.oppChooses === true);
  H.txt = a => a.oppChooses ? `the opponent chooses ${a.n === 1 ? 'one' : a.n} of their exhausted Spirits; heavy exhaust ${a.n === 1 ? 'it' : 'them'}` : hTxt(a);
  H.run = async (c, a) => {
    if (!a.oppChooses) return hRun(c, a);      // v198 "the opponent targets one of their exhausted Spirits that aren't heavily exhausted. Heavy exhaust it."
    const hit = [];
    for (let j = 0; j < a.n; j++) {
      const L = H.cands(c, a); if (!L.length) break;
      const t = c.opp.cpu ? L.slice().sort((x, y) => (bpOf(x) - bpOf(y)) || (x.cores - y.cores))[0]
        : await fxPickTarget(Object.assign({}, c, { p: c.opp }), L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Choose one of your exhausted Spirits to heavy exhaust (glowing).`);
      if (!t) break;
      hit.push(t); setHeavy(t); log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} is heavy exhausted (the opponent chose it).`);
    }
    if (!hit.length) { c.ctx.did = false; return; }
    await exhaustedFx(c.p, c.src, hit, true);
  };
  const R = FX_ACTIONS.BOUNCE_OPP, rChk = R.chk, rCands = R.cands, rTxt = R.txt;
  const lv1Lim = (c, m) => { const L = c.p.spirits.filter(f => fxMatch(CARDS[f.id], m)).map(f => ((CARDS[f.id].levels || [])[0] || {}).bp || 0); return L.length ? Math.max(...L) : -1; };
  R.chk = a => a.bpLeOwnLv1 == null ? rChk(a) : hasMatch(a.bpLeOwnLv1) && rChk(Object.assign({}, a, { bpLeOwnLv1: undefined }));
  R.cands = (c, a) => { const L = rCands(c, a); if (!a || a.bpLeOwnLv1 == null) return L; const lim = lv1Lim(c, a.bpLeOwnLv1); return L.filter(t => bpOf(t) <= lim); };
  R.can = (c, a) => R.cands(c, a).length > 0;
  R.txt = a => rTxt(a) + (a.bpLeOwnLv1 ? " with BP equal or inferior to the original LV1 BP of one of your matching Spirits" : '');
})();
/* v0.195 Lane K: "Then, during this turn/battle, when only the opposing Spirit is destroyed by comparing BP with it, draw N / (your Attack Step) send a core from the opposing Life to the Reserve."
   Stamps the Spirit BP_TARGET just picked; the BATTLE_WIN event handler (08-battle) runs it via winRiderRun. */
FX_ACTIONS.WIN_RIDER = {
  chk: a => (a.draw == null || (Number.isInteger(a.draw) && a.draw >= 1 && a.draw <= 3)) && (a.lifeCore == null || a.lifeCore === true) && (a.draw != null) !== (a.lifeCore === true) && (a.battle == null || a.battle === true) && (a.match == null || invokeMatchOK(a.match)),
  txt: a => `when only the opposing Spirit is destroyed by comparing BP with it this ${a.battle ? 'battle' : 'turn'}, ${a.draw ? 'draw ' + a.draw : "(your Attack Step) send a core from the opposing Life to the Reserve"}`,
  can: (c, a) => !a.match || ownTargetCands(c, a).length > 0,
  run: async (c, a) => {
    let t = c.ctx.picked;      // a.match: no BP_TARGET before it, so pick one of your matching Spirits here
    if (!t && a.match) { const L = ownTargetCands(c, a); t = !L.length ? null : c.p.cpu ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits (glowing).`); }
    if (!t) { c.ctx.did = false; return; }
    t.winRider = { turn: G.turnNo, battleNo: a.battle ? G.battleNo : null, draw: a.draw || 0, lifeCore: !!a.lifeCore };
  }
};
async function winRiderRun(ev) {      // PF5.5: async so a Sealed human picks the Life core (lifeTakeAsk)
  const r = ev.inst && ev.inst.winRider; if (!r || r.turn !== G.turnNo) return;
  if (r.battleNo != null && r.battleNo !== G.battleNo) return;
  const p = G.p[ev.key], name = CARDS[ev.inst.id].name;
  if (r.draw) { const k = draw(p, r.draw); log(`${name}: ${who(p)} ${p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'} (BP win).`); handUp(p, k); }
  else if (r.lifeCore && ev.att) {
    const o = G.p[other(ev.key)]; if (o.life > 0) { await lifeTakeAsk(o, 1, 'reserve'); log(`${name}: a core from ${poss(o)} Life moves to the Reserve (BP win).`); if (o.life <= 0) win(ev.key, `${poss(o)} Life reached 0`); }
  }
}
Object.assign(FX_ACTIONS, {
  /* v209 "Target one of your [matching] Spirits. During this turn, give it: <keyword/flag>." (e.g. Clash = STATIC MUST_BLOCK):
     a one-turn flag mark on the chosen Spirit, read by flagActive. */
  GRANT_FLAG: { chk: a => typeof a.flag === 'string' && STATIC_FLAGS.includes(a.flag) && (a.match == null || hasMatch(a.match)) && (a.all == null || a.all === true),      // v300 all: every matching Spirit you control now (no target)
    txt: a => `during this turn, give one of your ${a.match ? 'matching ' : ''}Spirits "${a.flag}"`,
    cands: (c, a) => c.p.spirits.filter(s => !a.match || fxMatch(CARDS[s.id], a.match, s)),
    can: (c, a) => FX_ACTIONS.GRANT_FLAG.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.GRANT_FLAG.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      if (a.all) { turnAll(c, c.p.key, { sets: { grantFlag: a.flag, grantFlagTurn: 'turn' } }, { match: a.match }); for (const s of L) { s.grantFlag = a.flag; s.grantFlagTurn = G.turnNo; } log(`${CARDS[c.src.id].name}: ${L.length} of ${poss(c.p)} Spirits gain "${a.flag}" for this turn.`); return; }
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to give "${a.flag}" for this turn (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      t.grantFlag = a.flag; t.grantFlagTurn = G.turnNo;
      log(`${CARDS[c.src.id].name}: ${poss(c.p)} ${CARDS[t.id].name} gains "${a.flag}" for this turn.`);
    } } });
Object.assign(FX_ACTIONS, {
  /* v215 "At the end of battle, target one of your X Spirits. Send any number of cores from this Spirit to it." (CPU keeps one.) */
  CORE_GIVE_ANY: { chk: a => (a.match == null || hasMatch(a.match)) && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 3)),
    txt: a => `send any number of cores from this card to one of your ${a.match ? 'matching ' : ''}Spirits`,
    cands: (c, a) => c.p.spirits.filter(s => s !== c.src && (!a.match || fxMatch(CARDS[s.id], a.match, s))),
    can: (c, a) => c.src.cores > (a.n || 1) && FX_ACTIONS.CORE_GIVE_ANY.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.CORE_GIVE_ANY.cands(c, a); if (!L.length || c.src.cores <= (a.n || 1)) { c.ctx.did = false; return; }
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit that receives the cores (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      const give = a.n ? a.n : Math.max(1, c.src.cores - 1);      // keep one core (n: exactly n cores) so this card stays on the Field
      c.src.cores -= give; t.cores += give; c.ctx.did = true;
      log(`${CARDS[c.src.id].name}: ${give} core${give === 1 ? '' : 's'} go to ${CARDS[t.id].name}.`);
    } },
  /* v260 "Send up to N cores from your Reserve to a Spirit you control" (the Soul Core stays in the Reserve; the CPU gives all N) */
  RESERVE_TO_SPIRIT: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && Object.keys(a).every(k => ['do', 'if', 'n'].includes(k)),
    txt: a => `send up to ${a.n} core${a.n === 1 ? '' : 's'} from your Reserve to one of your Spirits`,
    cands: c => c.p.spirits.filter(x => spiritReach(c.p, x, c)),
    can: c => c.p.reserve.n > 0 && c.p.spirits.some(x => spiritReach(c.p, x, c)),
    run: async (c, a) => {
      const L = c.p.spirits.filter(x => spiritReach(c.p, x, c)); if (!L.length || c.p.reserve.n <= 0) { c.ctx.did = false; return; }
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit that receives up to ${a.n} core${a.n === 1 ? '' : 's'} from your Reserve (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      const give = Math.min(a.n, c.p.reserve.n); c.p.reserve.n -= give; t.cores += give; c.ctx.did = true;
      log(`${CARDS[c.src.id].name}: ${give} core${give === 1 ? '' : 's'} go from the Reserve to ${CARDS[t.id].name}.`);
      io.view({ type: 'board' });
    } },
  /* v263 "Send a core from any opposing Nexus/the opposing Reserve to their Trash" (the CPU takes from the Nexus holding the most cores, else the Reserve) */
  OPP_CORE_TO_TRASH_NR: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)),
    txt: () => 'send a core from an opposing Nexus or the opposing Reserve to their Trash',
    cands: c => c.opp.nexus.filter(x => x.cores > 0 && !fxImmune(c.opp, x, c)),
    can: c => c.opp.reserve.n > 0 || c.opp.nexus.some(x => x.cores > 0 && !fxImmune(c.opp, x, c)),
    run: async (c, a) => {
      const N = FX_ACTIONS.OPP_CORE_TO_TRASH_NR.cands(c), nm = CARDS[c.src.id].name; let t = null, res = c.opp.reserve.n > 0;
      if (c.p.cpu) { if (N.length) { t = N.slice().sort((x, y) => y.cores - x.cores)[0]; res = false; } }
      else if (N.length && res) { const v = await ask({ title: `✨ ${nm}`, html: 'Take a core from an opposing Nexus or from the opposing Reserve?', buttons: [{ label: 'Opposing Reserve', value: 'R' }, ...N.map((x, i) => ({ label: CARDS[x.id].name, value: String(i) }))] }, c.p.key); if (v !== 'R') { t = N[Number(v)] || N[0]; res = false; } }
      else if (N.length) { t = await fxPickTarget(c, N, `✨ <b>${esc(nm)}</b><br>Tap an opposing Nexus to take a core from.`); res = false; }
      if (t) { const m = Math.min(1, t.cores, coreTakeCap(c.opp, t, 1)); if (!m) { c.ctx.did = false; return; } coreEvN(c.opp, t.uid, 'trash', m, false); t.cores -= m; c.opp.trashCores.n += m; log(`${nm}: ${m} core from ${poss(c.opp)} ${CARDS[t.id].name} goes to the Trash.`); }
      else if (res) { c.opp.reserve.n -= 1; c.opp.trashCores.n += 1; log(`${nm}: 1 core from ${poss(c.opp)} Reserve goes to the Trash.`); }
      else { c.ctx.did = false; return; }
      c.ctx.did = true; io.view({ type: 'board' });
    } },
  /* v263 "Both players send a total of N cores from Spirits they control to the owner's Trash" (each player picks their own Spirits; the CPU gives up cores from its lowest-BP Spirit first) */
  BOTH_CORES_TO_TRASH: { chk: a => Number.isInteger(a.total) && a.total >= 1 && a.total <= 8 && Object.keys(a).every(k => ['do', 'if', 'total'].includes(k)),
    txt: a => `both players send a total of ${a.total} cores from their Spirits to their Trash`,
    can: () => true,
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name; let moved = 0;
      for (const q of [c.p, c.opp]) {
        for (let j = 0; j < a.total; j++) {
          const L = q.spirits.filter(x => x.cores > 0 && !ultOutOfReach(q, x, c) && !(q === c.p && notForUlt(c.src, x, c.spiritOnly))); if (!L.length) break;
          const t = q.cpu ? L.slice().sort((x, y) => bpOf(x) - bpOf(y))[0] : await fxPickTarget({ p: q, opp: q === c.p ? c.opp : c.p, src: c.src, ctx: c.ctx }, L, `✨ <b>${esc(nm)}</b><br>Tap a Spirit of yours to send a core to the Trash (${j + 1}/${a.total}).`);
          if (!t) break;
          const m = Math.min(1, t.cores, coreTakeCap(q, t, 1)); if (!m) continue;
          coreEvN(q, t.uid, 'trash', m, false); t.cores -= m; q.trashCores.n += m; moved += m;
          log(`${nm}: 1 core from ${poss(q)} ${CARDS[t.id].name} goes to the Trash.`);
        }
      }
      c.ctx.did = moved > 0; checkDepletion(c.p); checkDepletion(c.opp); io.view({ type: 'board' });
    } },
  /* v263 "Put cores from the Void to a Nexus you control until it reaches [LV2]" (as many as the Void holds, up to the missing cores) */
  VOID_TO_NEXUS_LV: { chk: a => (a.lv === 2 || a.lv === 3) && Object.keys(a).every(k => ['do', 'if', 'lv'].includes(k)),
    txt: a => `put cores from the Void to a Nexus you control until it reaches LV${a.lv}`,
    cands: (c, a) => c.p.nexus.filter(x => { const L = CARDS[x.id].levels; return L && L[a.lv - 1] && x.cores < L[a.lv - 1].cores; }),
    can: (c, a) => FX_ACTIONS.VOID_TO_NEXUS_LV.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.VOID_TO_NEXUS_LV.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const t = c.p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Nexus that receives cores from the Void until it reaches LV${a.lv}.`);
      if (!t) { c.ctx.did = false; return; }
      const give = Math.max(0, CARDS[t.id].levels[a.lv - 1].cores - t.cores); takeFromVoid(c.p, give); t.cores += give; c.ctx.did = give > 0;
      log(`${CARDS[c.src.id].name}: ${give} core${give === 1 ? '' : 's'} go from the Void to ${CARDS[t.id].name}.`); io.view({ type: 'board' });
    } },
  /* v215 "the opponent returns N cards from their Hand to the deckbottom" (the CPU puts its cheapest card down) */
  OPP_HAND_TO_BOTTOM: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 4 && (a.top == null || a.top === true) && Object.keys(a).every(k => ['do', 'if', 'n', 'top'].includes(k)),      // v266 top: "to the decktop"
    txt: a => `the opponent returns ${a.n} card${a.n === 1 ? '' : 's'} from their Hand to the deck${a.top ? 'top' : 'bottom'}`,
    can: c => c.opp.hand.length > 0,
    run: async (c, a) => {
      let n = 0;
      for (let j = 0; j < a.n; j++) {
        const h = c.opp.hand; if (!h.length) break;
        const k = h.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0];
        removeFrom(h, k); if (a.top) c.opp.deck.unshift(k); else c.opp.deck.push(k); n++;
      }
      if (n) log(`${poss(c.opp)} returns ${n} card${n === 1 ? '' : 's'} from the Hand to the deckbottom.`);
      else c.ctx.did = false;
    } } });
Object.assign(FX_ACTIONS, {
  /* v216 "Target any number of Nexuses you control. Exhaust them. For each Nexus exhausted via this effect, target an opposing
     Cost N or less Spirit. Destroy them." (the CPU exhausts every refreshed Nexus and picks the cheapest Spirit each time.) */
  EXHAUST_NEXUS_DESTROY: { chk: a => Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30 && Object.keys(a).every(k => ['do', 'if', 'costLe'].includes(k)),
    txt: a => `exhaust any number of your Nexuses, then destroy one opposing Cost ${a.costLe} or less Spirit for each`,
    cands: c => c.p.nexus.filter(n => !n.exhausted),
    can: c => FX_ACTIONS.EXHAUST_NEXUS_DESTROY.cands(c).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.EXHAUST_NEXUS_DESTROY.cands(c);
      if (!L.length) { c.ctx.did = false; return; }
      for (const n of L) { n.exhausted = true; log(`${poss(c.p)} ${CARDS[n.id].name} is exhausted.`); }
      let gone = 0;
      for (let j = 0; j < L.length; j++) {
        const cands = c.opp.spirits.filter(s => ccost(CARDS[s.id], s) <= a.costLe);
        if (!cands.length) break;
        const t = await fxPickTarget(c, cands, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap an opposing Cost ${a.costLe} or less Spirit to destroy (glowing).`);
        if (!t) break;
        log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} is destroyed.`);
        removeSpirit(c.opp, t, 'destroyed', true); gone++;
      }
      checkDepletion(c.opp); c.ctx.did = gone > 0;
      io.view({ type: 'board' });
    } } });
Object.assign(FX_ACTIONS, {
  /* v218 "During this turn, give all your X Spirits: (When Attacks) Activate one of this Spirit's When Blocks effects." */
  GRANT_BLOCKS_AS_ATTACKS: { chk: a => hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'match'].includes(k)),
    txt: a => 'during this turn, all your matching Spirits activate their When Blocks effects at When Attacks',
    cands: (c, a) => c.p.spirits.filter(s => fxMatch(CARDS[s.id], a.match, s)),
    can: (c, a) => FX_ACTIONS.GRANT_BLOCKS_AS_ATTACKS.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.GRANT_BLOCKS_AS_ATTACKS.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      for (const t of L) { t.blocksAsAtkN = t.blocksAsAtkTurn === G.turnNo ? (t.blocksAsAtkN || 1) + 1 : 1; t.blocksAsAtkTurn = G.turnNo; }
      log(`${CARDS[c.src.id].name}: ${L.length} Spirit${L.length === 1 ? '' : 's'} activate their When Blocks effects at When Attacks this turn.`);
    } } });
Object.assign(FX_ACTIONS, {
  /* v223 "you can destroy one of your Nexuses" (the CPU picks the Nexus with the fewest cores) */
  DESTROY_OWN_NEXUS: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)),
    txt: () => 'destroy one of your Nexuses',
    can: c => c.p.nexus.length > 0,
    run: async c => {
      const L = c.p.nexus.filter(n => !n.noFx); if (!L.length) { c.ctx.did = false; return; }
      const t = c.p.cpu ? L.slice().sort((x, y) => x.cores - y.cores)[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Nexus to destroy (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} is destroyed.`);
      removeNexus(c.p, t, 'destroyed'); c.ctx.did = true; io.view({ type: 'board' });
    } } });
Object.assign(FX_ACTIONS, {
  /* v225 "during this battle, when only the opposing Spirit is destroyed by comparing BP with it, target an opposing N BP or less Spirit;
     return it to the Hand" (house reading: the mark goes on every own Spirit of the printed cost, so the cost check is exact per card). */
  GRANT_WIN_BOUNCE: { chk: a => Number.isInteger(a.costIs) && a.costIs >= 0 && a.costIs <= 30 && Number.isInteger(a.bpLe) && a.bpLe >= 0 && a.bpLe <= 100000,
    txt: a => `during this battle the Cost ${a.costIs} Spirits bounce an opposing ${a.bpLe} BP or less Spirit after winning the comparison`,
    can: c => c.p.spirits.length > 0,
    run: async (c, a) => {
      const L = c.p.spirits.filter(s => ccost(CARDS[s.id], s) === a.costIs); if (!L.length) { c.ctx.did = false; return; }
      for (const t of L) t.winBounce = { battleNo: G.battleNo || 0, bpLe: a.bpLe };
      c.ctx.did = true;
      log(`${CARDS[c.src.id].name}: the Cost ${a.costIs} Spirits win the comparison bounce? armed for this battle.`);
    } } });
Object.assign(FX_ACTIONS, {
  /* v227 "Exhaust every N BP or less Spirit." */
  EXHAUST_ALL_OPP: { chk: a => (a.bpLe == null || (Number.isInteger(a.bpLe) && a.bpLe >= 0 && a.bpLe <= 100000))
      && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30))
      && (a.bpLe != null || a.costLe != null) && (a.both == null || a.both === true) && Object.keys(a).every(k => ['do', 'if', 'bpLe', 'costLe', 'both'].includes(k)),
    txt: a => `exhaust every ${a.both ? '' : 'opposing '}${a.costLe != null ? 'Cost ' + a.costLe + ' or less ' : ''}${a.bpLe != null ? a.bpLe + ' BP or less ' : ''}Spirit`,
    can: (c, a) => FX_ACTIONS.EXHAUST_ALL_OPP.cands(c, a).length > 0,
    cands: (c, a) => (a.both ? c.p.spirits.concat(c.opp.spirits) : c.opp.spirits).filter(s => !s.exhausted && spiritReach(c.p.spirits.includes(s) ? c.p : c.opp, s, c)
      && (a.bpLe == null || bpOf(s) <= a.bpLe) && (a.costLe == null || ccost(CARDS[s.id], s) <= a.costLe)),
    run: async (c, a) => {
      const L = FX_ACTIONS.EXHAUST_ALL_OPP.cands(c, a);
      if (!L.length) { c.ctx.did = false; return; }
      for (const t of L) { t.exhausted = true; log(`${CARDS[t.id].name} is exhausted.`); }
      await exhaustedFx(c.p, c.src, L);
      io.view({ type: 'board' });
    } },
  /* v227 "Draw until you have N cards in Hand." */
  DRAW_TO: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && Object.keys(a).every(k => ['do', 'if', 'n'].includes(k)),
    txt: a => `draw until you have ${a.n} cards in Hand`,
    can: (c, a) => c.p.deck.length > 0 && c.p.hand.length < a.n,
    run: async (c, a) => {
      let k = 0;
      while (c.p.hand.length < a.n && c.p.deck.length) { c.p.hand.push(c.p.deck.shift()); k++; }
      c.ctx.did = k > 0; if (k) handUp(c.p, k);
      log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); io.view({ type: 'board' });
    } } });
Object.assign(FX_ACTIONS, {
  DESTROY_OWN: {
    chk: a => hasMatch(a.match) && (a.voidByCost == null || a.voidByCost === true) && (a.other == null || a.other === true) && (a.drawLv == null || a.drawLv === true),      // v268 drawLv: "draw a number of cards equal to the level of the destroyed Spirit"
    txt: a => (a.other ? 'destroy another Spirit you control' : 'destroy one of your matching Spirits') + (a.voidByCost ? ', then put cores from the Void to your Reserve equal to its cost' : ''),
    cands: (c, a) => c.p.spirits.filter(s => (!a.other || s !== c.src) && fxMatch(CARDS[s.id], a.match)),
    can: (c, a) => FX_ACTIONS.DESTROY_OWN.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.DESTROY_OWN.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      // the CPU gives up its weakest matching Spirit; the human taps one
      const t = c.p.cpu ? L.slice().sort((x, y) => (bpOf(x) - bpOf(y)) || (x.cores - y.cores))[0]
        : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to destroy (glowing).`);
      if (!t || !c.p.spirits.includes(t)) { c.ctx.did = false; return; }
      log(`${CARDS[c.src.id].name}: ${poss(c.p)} ${CARDS[t.id].name} is destroyed.`);
      const lv = lvNo(t), cost = ccost(CARDS[t.id], t); removeSpirit(c.p, t, 'destroyed', false); checkDepletion(c.p);
      if (a.drawLv) draw(c.p, lv);
      if (a.voidByCost) { const m = takeFromVoid(c.p, cost); c.p.reserve.n += m; log(`${CARDS[c.src.id].name}: ${m} core${m === 1 ? '' : 's'} move from the Void to the Reserve.`); }      // v0.183 (schema 46)
    } } });
/* v0.197 ACTIVATE_SUMMONED {match}: "Target one of your <X> Spirits. Activate one of its (When Summoned) effects." The first effect it can resolve at its level is used (house reading of "one of"). */
FX_ACTIONS.ACTIVATE_SUMMONED = {
  chk: a => hasMatch(a.match),
  txt: () => 'activate one of the When Summoned effects of one of your matching Spirits',
  eff: (c, t) => fxEntries(t).map(x => x.e).find(e => e.trigger === 'SUMMONED' && !(e.lv && !e.lv.includes(lvNo(t))) && !e.alsoAdvent && fxCan({ p: c.p, opp: c.opp, src: t, ctx: {} }, e)),
  cands: (c, a) => c.p.spirits.filter(s => !s.noFx && fxMatch(CARDS[s.id], a.match) && FX_ACTIONS.ACTIVATE_SUMMONED.eff(c, s)),
  can: (c, a) => FX_ACTIONS.ACTIVATE_SUMMONED.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.ACTIVATE_SUMMONED.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
    const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to activate its When Summoned effect (glowing).`);
    const e = t && FX_ACTIONS.ACTIVATE_SUMMONED.eff(c, t); if (!e || (e.optional && !(await yesNo(c, t, e)))) { c.ctx.did = false; return; }
    log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name}'s When Summoned effect activates.`);
    await runActions({ p: c.p, opp: c.opp, src: t, ctx: {} }, e, 'SUMMONED'); summonFxDone(c.p, t);
  } };
Object.assign(FX_ACTIONS, {
  DESTROY_PICKED: { chk: () => true, txt: () => 'destroy that Spirit',
    can: c => !!(c.ctx && c.ctx.picked),
    run: async c => {
      const t = c.ctx && c.ctx.picked, q = t && ownerOf(t); if (!q) { c.ctx.did = false; return; }
      log(`${CARDS[c.src.id].name}: ${poss(q)} ${CARDS[t.id].name} is destroyed.`);
      removeSpirit(q, t, 'destroyed', q !== c.p); checkDepletion(q);
    } } });
Object.assign(FX_ACTIONS, {
  SOUL_HOLDER_CORE: { chk: () => true, txt: () => 'send a core from an opposing Spirit with the Soul Core on it to the Reserve (the opponent chooses the core)',
    cands: c => c.opp.spirits.filter(t => t.soul && !fxImmune(c.opp, t)),
    can: c => FX_ACTIONS.SOUL_HOLDER_CORE.cands(c).length > 0,
    run: async c => {
      const L = FX_ACTIONS.SOUL_HOLDER_CORE.cands(c); if (!L.length) { c.ctx.did = false; return; }
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit with the Soul Core (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      if (!coreTakeCap(c.opp, t, 1)) { c.ctx.did = false; return; }      // v190 CORE_SAFE
      if (t.cores > 0) { coreEv(c.opp, 'core', t.uid, 'reserve'); t.cores -= 1; c.opp.reserve.n += 1; log(`${CARDS[c.src.id].name}: a core from ${poss(c.opp)} ${CARDS[t.id].name} goes to the Reserve.`); }
      else { t.soul = false; c.opp.reserve.soul = true; log(`${CARDS[c.src.id].name}: the Soul Core on ${poss(c.opp)} ${CARDS[t.id].name} goes to the Reserve.`); }
      checkDepletion(c.opp); io.view({ type: 'board' });
    } } });
Object.assign(FX_ACTIONS, {
  LIFE_SHIELD: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 3,
    txt: a => `during this turn, your Life can't be reduced by the attack of ${a.n === 1 ? 'an opposing Spirit' : a.n + ' opposing Spirits'}`,
    cands: c => c.opp.spirits.filter(t => !fxImmune(c.opp, t)),
    can: c => FX_ACTIONS.LIFE_SHIELD.cands(c).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.LIFE_SHIELD.cands(c); if (!L.length) { c.ctx.did = false; return; }
      const T = await pickOppSpirits(c, L, a.n, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit whose attack can't reduce your Life this turn (glowing).`);
      if (!T.length) { c.ctx.did = false; return; }
      for (const t of T) { t.lifeShield = { turn: G.turnNo, key: c.p.key }; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name}'s attack can't reduce ${poss(c.p)} Life this turn.`); }
    } } });
/* v0.199 LIFE_CORE_SHIELD {cores, battle?}: "during this turn/battle, your Life can't be reduced by the attacks of opposing Spirits with <cores> cores on them" (Rainy Poison, Venomous Bottomless Swamp) */
Object.assign(FX_ACTIONS, {
  LIFE_CORE_SHIELD: { chk: a => ((Number.isInteger(a.cores) && a.cores >= 1 && a.cores <= 9 && a.brave == null && a.coresGe == null) || (a.brave === true && a.cores == null && a.coresGe == null) || (Number.isInteger(a.coresGe) && a.coresGe >= 1 && a.coresGe <= 9 && a.cores == null && a.brave == null)) && (a.battle == null || a.battle === true),      // v309 brave: "the attacks of opposing Brave Spirits"
    txt: a => a.brave ? `during this ${a.battle ? 'battle' : 'turn'}, your Life can't be reduced by the attacks of opposing Brave Spirits` : a.coresGe ? `during this ${a.battle ? 'battle' : 'turn'}, your Life can't be reduced by the attacks of opposing Spirits with ${a.coresGe} or more cores on them` : `during this ${a.battle ? 'battle' : 'turn'}, your Life can't be reduced by the attacks of opposing Spirits with ${a.cores} core${a.cores === 1 ? '' : 's'} on them`,
    can: () => true,
    run: async (c, a) => { c.p.coreShield = { turn: G.turnNo, cores: a.cores, ge: a.coresGe || null, brave: !!a.brave, b: a.battle ? (G.battleNo || 0) : null }; log(`${CARDS[c.src.id].name}: ${poss(c.p)} Life can't be reduced by the attacks of opposing Spirits with ${a.cores} core${a.cores === 1 ? '' : 's'} this ${a.battle ? 'battle' : 'turn'}.`); } } });
Object.assign(FX_ACTIONS, {
  BLOCK_EXHAUSTED_OPP: { chk: () => true, txt: () => 'during this battle, an opposing Spirit can block even while exhausted',
    cands: c => c.opp.spirits.filter(t => !fxImmune(c.opp, t)),
    can: c => !!G.attacker && FX_ACTIONS.BLOCK_EXHAUSTED_OPP.cands(c).length > 0,
    run: async c => {
      const L = FX_ACTIONS.BLOCK_EXHAUSTED_OPP.cands(c); if (!L.length || !G.attacker) { c.ctx.did = false; return; }
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit that can block while exhausted this battle (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      t.blockExB = G.battleNo; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} can block even while exhausted during this battle.`);
    } } });
/* v0.185 (schema 64) "Target an opposing [N BP or less | exhausted] Spirit [in refreshed state]. During this battle, it must block if possible even while exhausted": marks blockExB + mustB (08-battle binds it) */
/* v414 ULTRA_CLASH (When Attacks): "Opposing Spirits/Ultimates must block if possible. Can't be prevented by opposing effects": this battle every opposing Spirit that can block is bound, even an unaffected one (08-battle ultraB) */
FX_ACTIONS.ULTRA_CLASH = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'Ultra Clash: opposing Spirits must block if possible, unpreventable', can: () => !!G.attacker,
  run: async c => { c.src.ultraB = G.battleNo; log(`${CARDS[c.src.id].name}: Ultra Clash, opposing Spirits must block if possible.`); } };
FX_ACTIONS.MUST_BLOCK_OPP = { chk: a => (a.bpLe == null || (Number.isInteger(a.bpLe) && a.bpLe >= 1000)) && (a.state == null || a.state === 'refreshed' || a.state === 'exhausted') && Object.keys(a).every(k => ['do', 'bpLe', 'state', 'if'].includes(k)),
  txt: () => 'during this battle, an opposing Spirit must block if possible even while exhausted',
  cands: (c, a) => c.opp.spirits.filter(t => (!a.bpLe || bpOf(t) <= a.bpLe) && (!a.state || t.exhausted === (a.state === 'exhausted')) && !fxImmune(c.opp, t)),
  can: (c, a) => !!G.attacker && FX_ACTIONS.MUST_BLOCK_OPP.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = G.attacker ? FX_ACTIONS.MUST_BLOCK_OPP.cands(c, a) : [], t = L.length && await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit that must block this battle (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t.blockExB = t.mustB = G.battleNo; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} must block if possible, even while exhausted, during this battle.`);
  } };
/* v385 (schema 385) "(When Attacks) You can target an opposing [exhausted | refreshed | N BP or less] Spirit[/Ultimate] and attack it": the attack goes against that Spirit instead of the Life; it can't be blocked, the BP comparison is with the target (08-battle atkT) */
// v0.172.0: marks on a targeted opposing Spirit: noRefreshT (skips the next opposing Refresh Step), noBlockB (can't block this battle)
const fxOppMark = (k, key, f, val, ask, txt) => ({ chk: () => true, txt: () => txt, cands: c => c.opp.spirits.filter(t => f(t) && !fxImmune(c.opp, t)),
  can: c => FX_ACTIONS[k].cands(c).length > 0,
  run: async c => {
    const L = FX_ACTIONS[k].cands(c), t = L.length && await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the ${ask} (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t[key] = val(c); log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} ${txt}.`);
  } });
FX_ACTIONS.NO_REFRESH_OPP = { ...fxOppMark('NO_REFRESH_OPP', 'noRefreshT', t => t.exhausted, c => G.turnNo + (G.active === c.opp.key ? 2 : 1), 'exhausted opposing Spirit', "can't refresh next Refresh Step") };
FX_ACTIONS.NO_BP_DESTROY = { chk: () => true, txt: () => "can't be destroyed by BP comparison during this battle", can: () => !!G.attacker,      // v0.196 (When Blocks/Attacks): the mark holds for this battle number
  run: async c => { c.src.noBpDestroy = G.battleNo; log(`${CARDS[c.src.id].name} can't be destroyed by BP comparison during this battle.`); } };
/* v162 "target an opposing <costLe> Spirit. It must attack at the start of the step if possible": mark mustAtk = turn number; startAttackFx (09-cpu) makes it attack once the Start steps are over */
FX_ACTIONS.MUST_ATTACK_OPP = { chk: a => a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30), txt: a => `an opposing ${a.costLe != null ? 'Cost ' + a.costLe + ' or less ' : ''}Spirit must attack at the start of the step if possible`,
  cands: (c, a) => c.opp.spirits.filter(t => !t.exhausted && !fxImmune(c.opp, t) && (a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe)),
  can: (c, a) => FX_ACTIONS.MUST_ATTACK_OPP.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.MUST_ATTACK_OPP.cands(c, a), t = L.length && await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t.mustAtk = G.turnNo; log(`${CARDS[t.id].name} must attack at the start of the step if possible.`);
  } };
FX_ACTIONS.CANT_BLOCK_OPP = { ...fxOppMark('CANT_BLOCK_OPP', 'noBlockB', () => G.attacker, () => G.battleNo, 'opposing Spirit', "can't block this battle") };
(() => {      // v159 n (1-3 targets) and costLe: "target three opposing Cost 6 or less Spirits. During this battle, they can't block"
  const B = FX_ACTIONS.CANT_BLOCK_OPP, bRun = B.run;
  B.chk = a => (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 3)) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30)) && (a.lv == null || a.lv === 1);      // v165 lv:1 "an opposing LV1 Spirit"
  B.cands = (c, a) => c.opp.spirits.filter(t => G.attacker && !fxImmune(c.opp, t) && (!a || a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe) && (!a || a.lv == null || lvNo(t) === a.lv));
  B.can = (c, a) => B.cands(c, a).length > 0;
  B.txt = a => `during this battle, ${a.n > 1 ? a.n + ' opposing Spirits' : 'an opposing Spirit'}${a.costLe != null ? ' with cost ' + a.costLe + ' or less' : ''} can't block`;
  B.run = async (c, a) => {
    if (!(a.n > 1)) return bRun(c, a);
    const L = B.cands(c, a), T = L.length ? await pickOppSpirits(c, L, a.n, `✨ <b>${esc(_pn(c))}</b><br>Tap the opposing Spirits that can't block this battle (glowing).`) : [];
    if (!T.length) { c.ctx.did = false; return; }
    for (const t of T) { t.noBlockB = G.battleNo; log(`${_pn(c)}: ${CARDS[t.id].name} can't block this battle.`); }
  };
})();
// v0.175.0: "This Spirit can't be blocked by <colour> / LV<n> / High Speed / Curse Spirits" (this battle): the attacker carries noBlockBy for the battle; the block list (08-battle) skips matching Spirits
FX_ACTIONS.CANT_BE_BLOCKED_BY = { chk: a => (a.whileIf == null || !parseCond(a.whileIf).error) && (a.toSubject == null || a.toSubject === true) && (a.duringLv == null || Array.isArray(a.duringLv)) && (a.color == null || (Array.isArray(a.color) && a.color.length > 0)) && (a.levels == null || (Array.isArray(a.levels) && a.levels.length > 0 && a.levels.every(Number.isInteger))) && (a.keyword == null || typeof a.keyword === 'string') && (a.highSpeed == null || a.highSpeed === true) && (a.costLe == null || Number.isInteger(a.costLe)) && (a.costGe == null || Number.isInteger(a.costGe)) && (a.bpLe == null || Number.isInteger(a.bpLe)) && (a.coresLe == null || Number.isInteger(a.coresLe)) && (a.noSoul == null || a.noSoul === true) && (a.bpGe == null || Number.isInteger(a.bpGe)) && (a.bpGe != null || a.noSoul === true || a.color != null || a.levels != null || a.keyword != null || a.highSpeed === true || a.costLe != null || a.costGe != null || a.bpLe != null || a.coresLe != null || a.all === true),
  txt: () => "can't be blocked by Spirits with the printed trait during this battle", can: () => true,
  run: async (c, a) => { const t = a.toSubject ? c.ctx.attacker : c.src; if (!t) return; t.noBlockBy = { battleNo: G.battleNo, color: a.color, levels: a.levels, keyword: a.keyword, highSpeed: a.highSpeed === true, costLe: a.costLe, costGe: a.costGe, bpLe: a.bpLe, bpGe: a.bpGe, coresLe: a.coresLe, noSoul: a.noSoul === true, all: a.all === true, lv: a.duringLv, live: a.whileIf, src: c.src, noUlt: blockedByNoUlt(c.src.id) }; log(`${CARDS[t.id].name} can't be blocked by some Spirits during this battle.`); } };      // v0.199 toSubject: an ALLY_ATTACKS effect gives it to the attacking ally
// v178 "When the opponent would block, unless they <send a core from their Reserve to the Trash | exhaust a Spirit other than the blocker>, they can't block": the attacker carries blockTax for the battle
FX_ACTIONS.BLOCK_TAX = { chk: a => (a.kind === 'reserve' || a.kind === 'exhaust') && Object.keys(a).every(k => ['do', 'kind', 'toSubject'].includes(k)) && (a.toSubject == null || a.toSubject === true),
  txt: a => `when the opponent would block, unless they ${a.kind === 'reserve' ? 'send a core from their Reserve to the Trash' : 'exhaust another Spirit they control'}, they can't block`, can: () => true,
  run: async (c, a) => { const t = a.toSubject ? c.ctx.attacker : c.src; if (!t) return; t.blockTax = { battleNo: G.battleNo, kind: a.kind }; } };
const blockTaxOK = (D, att, s) => { const q = att.blockTax; if ((blockTaxStatic(att, 'spiritCore') && !taxCoreCands(D, s).length) || (blockTaxStatic(att, 'magic') && !taxMagicCands(D).length)) return false; return !q || q.battleNo !== G.battleNo || (q.kind === 'reserve' ? D.reserve.n >= 1 : D.spirits.some(x => x !== s && !x.exhausted)); };
/* v223 STATIC ATK_TAX on the defender's field: the attacker's owner sends N Reserve cores to the Trash or the attack is cancelled. */
async function payAtkTax(A, D, att) {
  const seen = new Set();                              // every tax is its own effect and is paid on its own; (Can't Stack) copies count once
  if (D) for (const f of fieldList(D)) { const L = lvNo(f); for (const { e } of actList(f)) {
    if (e.trigger !== 'STATIC' || e.flag !== 'ATK_TAX' || (e.lv && !e.lv.includes(L)) || !(e.costLe != null ? ccost(CARDS[att.id], att) <= e.costLe : e.lvLimit === lvNo(att)) || (e.oc && !ocActive(f)) || !fxIf(D, A, e.if || {}, { selfInst: f })) continue;
    if (e.noStack) { if (seen.has(e)) continue; seen.add(e); }
    const need = e.pay || 1, cost = e.lvLimit != null;      // lvLimit: "pay N costs" (Field cores too); costLe: "send N cores from the Reserve to the Trash"
    if (cost ? coresForFx(A, att) < need || !(await payInvokeCost(A, att, { pay: need })) : A.reserve.n < need) { log(`${CARDS[att.id].name} can't attack: ${poss(A)} ${cost ? 'cores' : 'Reserve'} cannot pay ${need} cost${need === 1 ? '' : 's'}.`); return false; }
    if (!cost) { A.reserve.n -= need; A.trashCores.n += need; }
    log(`${who(A)} ${A.cpu ? 'pays' : 'pay'} ${need} core${need === 1 ? '' : 's'} to attack.`); io.view({ type: 'board' });
  } }
  return true;
}
async function payBlockTax(D, att, s) {                // true = the Spirit may block (tax paid or none)
  if ((blockTaxStatic(att, 'spiritCore') && !(await payTaxCore(D, att, s))) || (blockTaxStatic(att, 'magic') && !(await payTaxMagic(D, att)))) return false;      // 02zb
  let q = att.blockTax; if (!q || q.battleNo !== G.battleNo) q = null;
  if (!q) {      // v219 STATIC BLOCK_TAX on the attacker's owner ("they can't block unless they pay N costs")
    const A = ownerOf(att), opp = A && G.p[other(A.key)];
    if (A) for (const f of fieldList(A)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'BLOCK_TAX' && !e.kind && (!e.lv || e.lv.includes(lvNo(f))) && (!e.oc || ocActive(f)) && fxIf(A, opp, e.if || {}, { selfInst: f }) && fxMatch(CARDS[att.id], e.match, att)) { q = { kind: 'reserve', pay: e.pay }; break; }
  }
  if (!q) return true;
  const verb = q.kind === 'reserve' ? 'send a core from your Reserve to the Trash' : 'exhaust another Spirit';
  const go = D.cpu ? true : await ask({ title: '🛡 Block cost', html: `${esc(CARDS[s.id].name)} can only block if you ${verb}. Pay?`, buttons: [{ label: 'Pay and block', cls: 'primary', value: true }, { label: 'Cancel', cls: 'cancel', value: false }] }, D.key);
  if (!go) return false;
  if (q.kind === 'reserve') { const n = Math.min(q.pay || 1, D.reserve.n); D.reserve.n -= n; D.trashCores.n += n; return n > 0; }
  else D.spirits.filter(x => x !== s && !x.exhausted).sort((x, y) => bpOf(x) - bpOf(y))[0].exhausted = true;      // shortcut: the weakest other Spirit is exhausted automatically, offer a pick if a card needs it
  log(`${who(D)} ${D.cpu ? 'pays' : 'pay'} to block: ${verb}.`); io.view({ type: 'board' }); return true;
}
const blockedInferior = (D, att, s) => flagActive(D, 'NO_BLOCK_INFERIOR', s, (e, h) => !(h && isUlt(att) && clauseNoUlt(h.id, /can.t block [^.\n]*Spirits/i))) && bpOf(att) < bpOf(s);
/* v213 STATIC UNBLOCKABLE_LOW {bpLe} ("all your Spirits can't be blocked by opposing N BP or less Spirits"): the blocker filter
   asks the attacker's side for the flag, honouring lv/if and the to self|own scope. */
const unblockableLow = (A, att, s) => { if (!A || !att) return false; const L = lvNo(att), opp = G.p[other(A.key)];
  return fieldList(A).some(f => (f === att || A.spirits.includes(f) || A.nexus.includes(f)) && fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'UNBLOCKABLE_LOW'
    && (e.to !== 'self' || f === att) && !(e.lv && !e.lv.includes(f === att ? L : lvNo(f))) && (!e.oc || ocActive(f)) && fxIf(A, opp, e.if, { selfInst: f })
    && !(isUlt(s) && blockedByNoUlt(f.id)) && (e.noSoul ? !s.soul : e.notHighest ? bpOf(s) < Math.max(...G.p[other(A.key)].spirits.map(bpOf)) : e.noAdvent ? !s.under.length : e.blockerType ? CARDS[s.id].type === e.blockerType : e.coresLe != null ? totalCores(s) <= e.coresLe : bpOf(s) <= e.bpLe) && (!e.match || fxMatch(CARDS[att.id], e.match, att)))); };      // v213      // v0.195 "can't block Spirits with BP inferior to this Spirit's"
const shamanNoBlock = (att, s) => {      // v201 NO_BLOCK_SHAMAN: Spirits summoned via Shamanism this turn can't be blocked by opposing Cost N or less Spirits
  if (!G || att.viaShamanTurn !== G.turnNo || isUlt(s)) return false;
  const ow = ownerOf(att); if (!ow) return false;
  for (const src of fieldList(ow)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'NO_BLOCK_SHAMAN' && !(e.lv && !e.lv.includes(L)) && ccost(CARDS[s.id], s) <= (e.costLe || 0) && fxIf(ow, G.p[other(ow.key)], e.if, { selfInst: src })) return true; }
  return false;
};
const blockedByMark = (att, s) => { const u = isUlt(s), q2 = att.noBlockTurnCost; if (q2 && q2.turn === G.turnNo && !(u && q2.noUlt) && ccost(CARDS[s.id], s) >= q2.costGe) return true; const q = att.noBlockTurnBp; if (q && q.turn === G.turnNo && !(u && q.noUlt) && bpOf(s) <= q.bpLe) return true; if (att.noBlockInferiorBattle != null && att.noBlockInferiorBattle === G.battleNo && !u && bpOf(s) <= bpOf(att)) return true; const m = att.noBlockBy; if (shamanNoBlock(att, s)) return true; if (!m || m.battleNo !== G.battleNo || (u && m.noUlt) || (m.lv && !m.lv.includes(lvNo(att))) || (m.live && !fxIf(ownerOf(att), G.p[other(ownerOf(att).key)], m.live, { selfInst: m.src }))) return false; const k = CARDS[s.id];      // duringLv: '(During Attack)' reads the level when the block is declared (Text Changes Q9)
  return m.all || (m.color == null || fxMatch(k, { color: m.color }, s)) && (m.levels == null || m.levels.includes(lvNo(s))) && (m.keyword == null || cardHasKeyword(k, m.keyword)) && (!m.highSpeed || k.highSpeed === true) && (m.costLe == null || ccost(k, s) <= m.costLe) && (m.costGe == null || ccost(k, s) >= m.costGe) && (m.bpLe == null || bpOf(s) <= m.bpLe) && (m.bpGe == null || bpOf(s) >= m.bpGe) && (m.coresLe == null || totalCores(s) <= m.coresLe) && (!m.noSoul || !s.soul); };      // v0.196 "without (Soul Core) on it"      // v0.185 "N BP or less" / "N cores or less on it"      // v0.179 "Cost N or less/more"
/* v189 "during this battle, all your Spirits can't be blocked by opposing Spirits with BP equal or inferior to theirs": every own Spirit carries the mark for this battle */
FX_ACTIONS.NO_BLOCK_INFERIOR_BATTLE = {
  chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)),
  txt: () => "all your Spirits can't be blocked by opposing Spirits with BP equal or inferior to theirs this battle",
  can: () => true,
  run: async c => { for (const s of c.p.spirits) s.noBlockInferiorBattle = G.battleNo; log(`${_pn(c)}: your Spirits can't be blocked by Spirits with BP equal or inferior to theirs this battle.`); } };
(() => {
  const S = FX_ACTIONS.SUMMON_HAND, sChk = S.chk, sRun = S.run;
  S.chk = a => sChk(a) || (!!a.match && (a.match.color != null || a.match.noText === true) && sChk(Object.assign({}, a, { match: Object.assign({}, a.match, { name: ['-'] }) })));
  S.run = async (c, a) => {
    const before = new Set(fieldList(c.p)); await sRun(c, a);
    const t = fieldList(c.p).find(x => !before.has(x)); if (t) c.ctx.picked = t; else c.ctx.did = false;
  };
})();
Object.assign(FX_ACTIONS, {
  OWN_CORE_TO_LIFE: { chk: a => hasMatch(a.match), txt: () => 'send a core (not the Soul Core) from one of your matching Spirits to your Life',
    cands: (c, a) => c.p.spirits.filter(s => s.cores > 0 && fxMatch(CARDS[s.id], a.match)),
    can: (c, a) => FX_ACTIONS.OWN_CORE_TO_LIFE.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.OWN_CORE_TO_LIFE.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      // the CPU takes the core from the Spirit that keeps its level best (most spare cores)
      const t = c.p.cpu ? L.slice().sort((x, y) => (spare(y) - spare(x)) || (y.cores - x.cores))[0]
        : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to send a core to your Life (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      t.cores -= 1; c.p.life += 1; log(`${CARDS[c.src.id].name}: a core from ${CARDS[t.id].name} goes to ${poss(c.p)} Life.`);
      checkDepletion(c.p); io.view({ type: 'board' });
      await fireFx(c.p, 'LIFE_UP', null, {});      // v191 "When your Life increases"
    } } });

/* v0.205 MAGIC_SHIELD {match}: "Target one of your <X> Spirits. During this battle, it can't be targeted by opposing Magic effects." Mark noMagicB = the battle number, read by fxImmune (house reading: opposing Magic effects do not affect it, like Armor for Magic only). */
FX_ACTIONS.MAGIC_SHIELD = {
  chk: a => a.match == null || hasMatch(a.match),
  txt: () => "during this battle, one of your matching Spirits can't be targeted by opposing Magic effects",
  cands: (c, a) => c.p.spirits.filter(s => !a.match || fxMatch(CARDS[s.id], a.match, s)),
  can: (c, a) => !!G && !!G.attacker && FX_ACTIONS.MAGIC_SHIELD.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.MAGIC_SHIELD.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
    const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to protect from opposing Magic this battle (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t.noMagicB = G.battleNo; log(`${CARDS[c.src.id].name}: ${poss(c.p)} ${CARDS[t.id].name} can't be targeted by opposing Magic this battle.`);
  } };
/* v0.205 SYMBOL_LOSE_OPP: "Target an opposing Spirit. During this step/turn, it loses one of its symbols." Mark symLoseTurn = the turn number, read by attackSymbols (one fewer symbol; the symbol chosen does not matter for the count). */
FX_ACTIONS.SYMBOL_LOSE_OPP = {
  chk: () => true,
  txt: () => 'during this step, an opposing Spirit loses one of its symbols',
  cands: c => c.opp.spirits.filter(t => !fxImmune(c.opp, t, c)),
  can: c => FX_ACTIONS.SYMBOL_LOSE_OPP.cands(c).length > 0,
  run: async c => {
    const L = FX_ACTIONS.SYMBOL_LOSE_OPP.cands(c); if (!L.length) { c.ctx.did = false; return; }
    const t = c.p.cpu ? L.slice().sort((x, y) => attackSymbols(y) - attackSymbols(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap an opposing Spirit to lose a symbol (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t.symLoseTurn = G.turnNo; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} loses one of its symbols.`);
  } };

/* v0.205 GRANT_FX {to: 'pick'|'all', match?, until: 'turn'|'battle', fx: <one effect>}: "During this turn/battle, give [target / all your <X> Spirits]: \"(During Attack) When blocked, ...\"". The effect is stored on the instance (grantFx) and read by fxEntries while the turn/battle number matches. */
FX_ACTIONS.GRANT_FX = {
  chk: a => (a.to === 'pick' || a.to === 'all') && (a.until === 'turn' || a.until === 'battle') && (a.match == null || hasMatch(a.match)) && !!a.fx && typeof a.fx === 'object' && !parseEffects([a.fx]).error && a.fx.trigger !== 'STATIC',
  txt: a => `${a.until === 'turn' ? 'this turn' : 'this battle'}, ${a.to === 'all' ? 'all your matching Spirits gain' : 'one of your matching Spirits gains'} an effect`,
  cands: (c, a) => c.p.spirits.filter(s => !a.match || fxMatch(CARDS[s.id], a.match, s)),
  can: (c, a) => FX_ACTIONS.GRANT_FX.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.GRANT_FX.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
    const e = parseEffects([a.fx]).effects[0];
    const T = a.to === 'all' ? L : [c.p.cpu || L.length === 1 ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to give the effect (glowing).`)];
    if (!T[0]) { c.ctx.did = false; return; }
    for (const t of T) { (t.grantFx = (t.grantFx || []).filter(g => g.until === 'battle' ? g.battleNo === G.battleNo : g.turnNo === G.turnNo)).push({ e, until: a.until, turnNo: G.turnNo, battleNo: G.battleNo }); log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} gains an effect ${a.until === 'turn' ? 'this turn' : 'this battle'}.`); }
  } };

/* v0.205 EX_SYMBOL_TRASH {match}: "Target a <X> Spirit card in your Trash. During this step, one of its symbols is treated as an EX symbol." Marks exMark = {turn, step}, read by hasExSym (Legacy banish, "no EX Symbols in your Trash"). */
FX_ACTIONS.EX_SYMBOL_TRASH = {
  chk: a => hasMatch(a.match),
  txt: () => 'during this step, a card in your Trash is treated as an EX-symbol card',
  cands: (c, a) => c.p.trash.filter(t => CARDS[t.id] && !hasExSym(t) && fxMatch(CARDS[t.id], a.match)),
  can: (c, a) => FX_ACTIONS.EX_SYMBOL_TRASH.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.EX_SYMBOL_TRASH.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
    const t = L.length === 1 || c.p.cpu ? L[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, 'Choose a card in your Trash to be treated as an EX-symbol card this step.', true);
    if (!t) { c.ctx.did = false; return; }
    t.exMark = { turn: G.turnNo, step: G.step }; log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} in the Trash is treated as having an EX symbol this step.`);
  } };
