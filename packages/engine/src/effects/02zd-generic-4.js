/* Generic effect parts, fourth file (schema 691): small shapes that several BS60+ cards share. */
/* PER types: Brave = your Braves (combined ones too), Symbol = the symbols on your Field; both take div ("for every two symbols") and max */
PER_TYPES.push('Brave', 'Symbol'); Object.assign(PER_TXT, { Brave: 'Braves', Symbol: 'symbols on the Field' });
{ const base = perCount, braves = o => new Set(fieldList(o).flatMap(f => CARDS[f.id].type === 'Brave' ? [f] : bravesOf(f))).size;
  perCount = (owner, q, opp, ctx) => {
    if (q.type !== 'Brave' && q.type !== 'Symbol') return base(owner, q, opp, ctx);
    const o = q.side === 'opp' && opp ? opp : owner, n = q.type === 'Brave' ? braves(o) : fieldList(o).reduce((s, f) => s + csymbols(CARDS[f.id], f), 0);
    return Math.min(q.max != null ? q.max : Infinity, Math.floor(n / (q.div || 1)));
  }; }
/* the CPU gives up its own card only for a cost it can see the use of, so these run as the cost of a BY */
Object.assign(FX_ACTIONS, {
  /* SELF_TO_BOTTOM: "by returning this Spirit to the deckbottom" */
  SELF_TO_BOTTOM: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'return this Spirit to the bottom of your Deck', can: c => c.p.spirits.includes(c.src),
    run: async c => { if (!c.p.spirits.includes(c.src)) { c.ctx.did = false; return; } bounceCard(c.p, c.src, 'deckBottom'); c.ctx.did = true; checkDepletion(c.p); io.view({ type: 'board' }); } },
  /* RETURN_OWN {match, to: 'hand'|'deckBottom', other, brave}: "by returning one of your <match> Spirits (or Braves) to ..." */
  RETURN_OWN: { chk: a => hasMatch(a.match) && ['hand', 'deckBottom'].includes(a.to) && (a.other == null || a.other === true) && (a.brave == null || a.brave === true) && Object.keys(a).every(k => ['do', 'if', 'match', 'to', 'other', 'brave'].includes(k)),
    txt: a => `return one of your matching Spirits${a.brave ? '/Braves' : ''} to ${a.to === 'hand' ? 'your Hand' : 'the bottom of your Deck'}`,
    cands: (c, a) => c.p.spirits.filter(s => (!a.other || s !== c.src) && (CARDS[s.id].type === 'Spirit' || (a.brave && CARDS[s.id].type === 'Brave')) && fxMatch(CARDS[s.id], a.match, s))
      .concat(a.brave ? [...new Set(fieldList(c.p).flatMap(bravesOf).filter(b => fxMatch(CARDS[b.id], a.match, b)))] : []),
    can: (c, a) => FX_ACTIONS.RETURN_OWN.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.RETURN_OWN.cands(c, a); c.ctx.did = false; if (!L.length) return;
      const t = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Return which card to ${a.to === 'hand' ? 'your Hand' : 'the bottom of your Deck'}?`, true);
      if (!t) return;
      if (c.p.spirits.includes(t)) bounceCard(c.p, t, a.to);
      else { for (const h of braveHosts(c.p, t)) dropBrave(h, t); (a.to === 'hand' ? c.p.hand : c.p.deck).push(t); log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} returns to ${a.to === 'hand' ? 'the Hand' : 'the bottom of the Deck'}.`); }
      if (a.to === 'hand') handUp(c.p, 1); c.ctx.did = true; checkDepletion(c.p); io.view({ type: 'board' });
    } },
  /* SET_BURST_SELF: "or, by paying N cost, set this card" (after its Burst effect) */
  SET_BURST_SELF: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'set this card again', can: c => !!c.burst && !c.p.burst,
    run: async c => { if (!FX_ACTIONS.SET_BURST_SELF.can(c)) { c.ctx.did = false; return; } c.src.burstHold = true; c.heldBurst = c.src; setBurst(c.p, c.src, false); c.ctx.did = true; io.view({ type: 'board' }); await fireBurstSet(c.p); if (c.raDepth == null) { c.src.burstHold = null; c.heldBurst = null; } } },
});
wrapImmunity(['SELF_TO_BOTTOM', 'RETURN_OWN', 'SET_BURST_SELF'].map(k => FX_ACTIONS[k]));
/* STATIC LIFE_CAP_FX: "(Opposing Attack Step) per turn, your Life is only reduced by one by opposing effects" (read by lifeGuardFx, every effect that takes Life passes there) */
STATIC_FLAGS.push('LIFE_CAP_FX');
function lifeFxCap(D, m) {
  if (m <= 0) return 0; const used = D.fxLifeT === G.turnNo ? D.fxLifeN : 0;
  const n = fieldList(D).some(f => flagActive(D, 'LIFE_CAP_FX', f)) ? Math.min(m, Math.max(0, 1 - used)) : m;
  if (n < m) log(`${poss(D)} Life is only reduced by one per turn by opposing effects.`);
  D.fxLifeT = G.turnNo; D.fxLifeN = used + n; return n;
}
/* STATIC NO_ATTACK_LIFE with "match": the attacks of these Spirits/Ultimates take no Life from either player; zone 'mirage' for a set Mirage. unblock: also Spirits that can't be blocked */
STATIC_PARSE.NO_ATTACK_LIFE = (e, o) => { if (e.match == null) return null; if (e.unblock === true) o.unblock = true; o.match = e.match; return hasMatch(e.match) ? null : 'NO_ATTACK_LIFE "match" is empty'; };
const attackLifeOff = att => !!G && ['player', 'opponent'].some(k => { const o = G.p[k]; return fieldList(o).concat(o.mirage || []).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'NO_ATTACK_LIFE' && e.match && (e.zone === 'mirage') === (f === o.mirage)
  && (!e.lv || e.lv.includes(lvNo(f))) && fxIf(o, G.p[other(k)], e.if, { selfInst: f }) && (fxMatch(CARDS[att.id], e.match, att) || (e.unblock && !isUlt(att) && cantBeBlocked(att))))); });
/* BP_MINUS zeroRefresh: "if it has 0 BP, destroy it and refresh this Spirit" */
{ const X = FX_ACTIONS.BP_MINUS, chk = X.chk, run = X.run, txt = X.txt, rest = a => { const q = Object.assign({}, a); delete q.zeroRefresh; return q; };
  X.chk = a => a.zeroRefresh ? a.zeroRefresh === true && a.zeroDestroy === true && !a.battle && chk(rest(a)) : chk(a);
  X.txt = a => txt(rest(a)) + (a.zeroRefresh ? ' and refresh this Spirit' : '');
  X.run = async (c, a) => {
    if (!a.zeroRefresh) return run(c, a);
    const was = new Map(c.opp.spirits.map(t => [t, t.bpMod || 0])); await run(c, rest(a));
    if ([...was].some(([t, n]) => !c.opp.spirits.includes(t) || ((t.bpMod || 0) < n && bpOf(t) === 0))) await FX_ACTIONS.REFRESH.run(c, {});
  }; }
/* a card with two or more Braves: which one the effect takes (the CPU takes the highest cost) */
const openBraves = (o, t, c) => bravesOf(t).filter(b => !fxImmune(o, b, c));      // v717 the combined Braves an opposing effect can reach ("your <match> Braves are unaffected")
async function pickBrave(c, t) { const L = openBraves(c.opp, t, c); return L.length < 2 ? L[0] : c.p.cpu ? L.slice().sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost)[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, 'Choose the Brave.'); }
STATIC_FLAGS.push('BRAVE_LIMIT');
STATIC_PARSE.BRAVE_LIMIT = (e, o) => { if (!Number.isInteger(e.n) || e.n < 2 || e.n > 9) return '"n" is 2-9'; o.n = e.n; if (e.match) o.match = e.match; if (e.with) { if (!hasMatch(e.with)) return '"with" is a match of the Braves'; o.with = e.with; } return null; };
/* (Neo-)Core Charge condition: only Spirits count unless the condition names a Brave, Ultimate or Nexus (official Eternal manual, "Grandwalker Nexuses") */
const coreChargeOK = (card, m) => (m.anyOf || [m]).some(x => (x.type || x.typeAny || card.type === 'Spirit') && fxMatch(card, x));
/* VOID_TO_CARD spread: "put N cores from the Void to your Spirits" (not "to one of your Spirits"): a human places them one by one; the CPU puts all on one */
{ const X = FX_ACTIONS.VOID_TO_CARD, chk = X.chk, run = X.run, rest = a => { const q = Object.assign({}, a); delete q.spread; return q; };
  X.chk = a => (a.spread == null || (a.spread === true && /^any/.test(a.to || ''))) && chk(rest(a));
  X.run = async (c, a) => {
    if (!a.spread || c.p.cpu) return run(c, rest(a));
    const n = a.perOppHandPairs ? Math.floor(c.opp.hand.length / 2) : a.perDistinctSoul ? new Set(c.p.soulState.map(x => x.id)).size : a.n, one = rest(a); delete one.perOppHandPairs; delete one.perDistinctSoul; one.n = 1; let m = 0;
    for (let i = 0; i < n; i++) { c.ctx.put = 0; await run(c, one); if (!c.ctx.put) break; m += c.ctx.put; }
    c.ctx.put = m; c.ctx.did = m > 0;
  }; }
