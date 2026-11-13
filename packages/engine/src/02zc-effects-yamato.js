/* Lane K, Contractor / Amahara family (BS73-CX03 Yamato Takeru): trigger and actions added in v585, see docs/ai/effect-format.md. */
/* v585 trigger DECK_RETURNED (listed in 02a): "when your cards or the opposing cards are returned to the deck via your effects". Fired by the action runner (02d, deckReturnCheck) for the owner of the effect when either Deck grew during one action. */
async function deckReturnCheck(c, dk) {
  if (!G || G.over || !c.src || !c.src.id) return;
  const n = Math.max(0, G.p.player.deck.length - dk[0]) + Math.max(0, G.p.opponent.deck.length - dk[1]);      // v589 ctx.returned: how many cards went back (BS74-073 "for each card returned")
  if (n > 0) await fireFx(c.p, 'DECK_RETURNED', null, { by: c.src, returned: n });
}
Object.assign(FX_ACTIONS, {
  /* v585 RETURN_OPP_TRASH_BOTTOM {costLe | costIn | n}: "return every Cost N or less / Cost A/B/C card in the opposing Trash to the deckbottom"; v587 {n}: "return N card(s) from the opposing Trash" (you choose) */
  RETURN_OPP_TRASH_BOTTOM: { chk: a => Object.keys(a).every(k => ['do', 'if', 'costLe', 'costIn', 'n'].includes(k)) && ((Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 20 && a.costIn == null && a.n == null) || (Array.isArray(a.costIn) && a.costIn.length > 0 && a.costIn.every(x => Number.isInteger(x) && x >= 0 && x <= 20) && a.costLe == null && a.n == null) || (a.costLe == null && a.costIn == null && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5)),
    txt: a => a.n ? `return ${a.n === 1 ? 'a card' : a.n + ' cards'} from the opposing Trash to the deckbottom` : `return every Cost ${a.costIn ? a.costIn.join('/') : a.costLe + ' or less'} card in the opposing Trash to the deckbottom`,
    cands: (c, a) => c.opp.trash.filter(h => CARDS[h.id] && (a.costIn ? a.costIn.includes(CARDS[h.id].cost) : a.costLe != null ? CARDS[h.id].cost <= a.costLe : true)),
    can: (c, a) => !a.n || c.opp.trash.length >= a.n,
    run: async (c, a) => {
      let L = FX_ACTIONS.RETURN_OPP_TRASH_BOTTOM.cands(c, a);
      if (a.n) { const out = []; for (let j = 0; j < a.n && L.length; j++) { const h = c.p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, L.filter(x => !out.includes(x)), `✨ ${CARDS[c.src.id].name}`, `Return a card from the opposing Trash to the deckbottom? (${j + 1}/${a.n})`, false); if (!h) break; out.push(h); L = L.filter(x => x !== h); } L = out; }
      if (!L.length) { c.ctx.did = false; return; }
      for (const h of L) { removeFrom(c.opp.trash, h); c.opp.deck.push(h); }
      log(`${CARDS[c.src.id].name}: ${L.length} card(s) from ${poss(c.opp)} Trash return to the deckbottom.`); io.view({ type: 'board' });
    } },
  /* v586 HAND_TO_BOTTOM_LESS {n, lessIf}: "return N cards from your Hand to the deckbottom; (Once per Turn: Same Name) if the opposing Hand + Removed Zone have <lessIf> cards or more, this returns -1 card" (BS73-055). Forced (the cards were just drawn). */
  HAND_TO_BOTTOM_LESS: { chk: a => Number.isInteger(a.n) && a.n === 2 && Number.isInteger(a.lessIf) && a.lessIf >= 1 && a.lessIf <= 20, txt: a => `return ${a.n} cards from your Hand to the deckbottom (one fewer, once per turn, if the opposing Hand + Removed Zone have ${a.lessIf} or more cards)`,
    can: (c, a) => c.p.hand.length >= a.n - 1,
    run: async (c, a) => {
      const k = CARDS[c.src.id].name + '#less', fewer = c.opp.hand.length + c.opp.removed.length >= a.lessIf && !(c.p.onceUsed && c.p.onceUsed[k] === G.turnNo);
      if (fewer) { c.p.onceUsed = c.p.onceUsed || {}; c.p.onceUsed[k] = G.turnNo; }
      const n = a.n - (fewer ? 1 : 0); if (c.p.hand.length < n) { c.ctx.did = false; return; }
      await FX_ACTIONS.HAND_TO_BOTTOM.run(c, { do: 'HAND_TO_BOTTOM', n, forced: true });
    } },
  /* v585 RETURN_OR_DESTROY_COUNTERS: "return to the deckbottom an opposing Spirit with a cost equal or inferior to your number of counters, or destroy it" (the cost limit is read when the action runs) */
  RETURN_OR_DESTROY_COUNTERS: { chk: a => a.n == null, txt: () => 'return to the deckbottom an opposing Spirit with a cost equal or inferior to your number of counters, or destroy it',
    cands: c => c.opp.spirits.filter(t => CARDS[t.id].cost <= c.p.count && !fxImmune(c.opp, t)),
    can: c => FX_ACTIONS.RETURN_OR_DESTROY_COUNTERS.cands(c).length > 0,
    run: async (c) => {
      const L = FX_ACTIONS.RETURN_OR_DESTROY_COUNTERS.cands(c); if (!L.length) { c.ctx.did = false; return; }
      const T = await pickOppSpirits(c, L, 1, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit (cost ${c.p.count} or less) to return to the deckbottom or destroy (glowing).`); if (!T.length) { c.ctx.did = false; return; }
      const t = T[0];
      let ret = true;
      if (!c.p.cpu) ret = (await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, cards: [t.id], html: `Return ${esc(CARDS[t.id].name)} to the deckbottom, or destroy it?`, buttons: [{ label: 'Return to deckbottom', value: 'ret' }, { label: 'Destroy', value: 'des' }] })) !== 'des';
      if (ret) { bounceCard(c.opp, t, 'deckBottom'); log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} returns to the deckbottom.`); }
      else removeSpirit(c.opp, t, 'destroyed', true);
      io.view({ type: 'board' });
    } },
  /* v588 HAND_REVEAL_KEEP {keep, family}: "reveal three cards from your Hand; if all have <family>, return <keep> of them to the Hand; return the rest to the deckbottom" (BS73-082, BS74-060).
     shortcut: the reveal is implied - with three matching cards the player reveals those, else three cards go to the deckbottom; upgrade if a card needs a real reveal choice. */
  HAND_REVEAL_KEEP: { chk: a => [1, 2].includes(a.keep) && Array.isArray(a.family) && a.family.length > 0 && a.family.every(f => typeof f === 'string' && f.length > 0) && Object.keys(a).every(k => ['do', 'if', 'keep', 'family'].includes(k)),
    txt: a => `reveal three cards from your Hand; if all have ${a.family.join('/')} family, return ${a.keep} of them to the Hand; the rest go to the deckbottom`,
    can: c => c.p.hand.length > 0,
    run: async (c, a) => {
      const ok = c.p.hand.filter(h => (CARDS[h.id].families || []).some(f => a.family.includes(f))), pool = ok.length >= 3 ? ok : c.p.hand.slice(), n = Math.min(ok.length >= 3 ? 3 - a.keep : 3, pool.length);
      for (let j = 0; j < n; j++) {
        const L = pool.filter(h => c.p.hand.includes(h));
        const d = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Return a card from your Hand to the deckbottom (${j + 1}/${n})`, false);
        if (!d) break; removeFrom(c.p.hand, d); c.p.deck.push(d);
      }
      log(`${CARDS[c.src.id].name}: ${n} card${n === 1 ? '' : 's'} from the Hand go to the deckbottom.`); io.view({ type: 'board' });
    } },
});

/* v590 STATIC flag BURST_TRASH_TOLL {n}: "unless the opponent returns N cards from their Trash to the deckbottom, they can't activate Burst effects" (BS74-X09).
   Asked once the Burst owner has chosen to activate; returns false (Burst stays set) when the toll is not paid. The CPU pays when it can. */
async function burstTrashToll(owner) {
  const opp = G.p[other(owner.key)];
  for (const src of fieldList(opp)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'BURST_TRASH_TOLL' || (e.lv && !e.lv.includes(L)) || !fxIf(opp, owner, e.if, { selfInst: src })) continue;
      if (owner.trash.length < e.n) return false;
      if (!owner.cpu && !(await ask({ title: `✨ ${CARDS[src.id].name}`, peek: true, cards: [src.id], html: `Return ${e.n} cards from your Trash to the deckbottom to activate the Burst?`, buttons: [{ label: 'Return and activate', cls: 'primary', value: true }, { label: 'Keep it set', cls: 'cancel', value: false }] }))) return false;
      const pick = owner.trash.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost).slice(0, e.n);      // shortcut: the lowest-cost cards are returned for both players, upgrade to a chooser if players ask
      for (const h of pick) { removeFrom(owner.trash, h); owner.deck.push(h); }
      log(`${who(owner)} ${owner.cpu ? 'returns' : 'return'} ${e.n} Trash cards to the deckbottom (${CARDS[src.id].name}).`);
    } }
  return true;
}
/* v592 STATIC flag BLOCK_UNBLOCKABLE (to self, usually braved + if): "this Spirit can block opposing \"can't be blocked\" Spirits" (BSC50-027). Read by the blocker list (08-battle). */
const blocksUnblockable = (D, s) => { const L = lvNo(s); return fxEntries(s).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'BLOCK_UNBLOCKABLE' && (!e.lv || e.lv.includes(L)) && fxIf(D, G.p[other(D.key)], e.if, { selfInst: s })); };
/* moved from 02p (size limit); v591: the mark is the next opposing Refresh Step, turn +2 when used in the opposing turn (BSC49-065) */
FX_ACTIONS.NO_REFRESH_OPP = { ...fxOppMark('NO_REFRESH_OPP', 'noRefreshT', t => t.exhausted, c => G.turnNo + (G.active === c.p.key ? 1 : 2), 'exhausted opposing Spirit', "can't refresh next Refresh Step") };
/* v593 OPP_REMOVED_RESET {keep}: "return every card from the opposing Removed Zone to the Hand. Then, leaving <keep> cards in the opposing Hand, reveal and return all others to the deckbottom" (BS73-TX03B).
   The opponent keeps the cards (CPU: the highest costs; a human opponent picks). */
FX_ACTIONS.OPP_REMOVED_RESET = { chk: a => Number.isInteger(a.keep) && a.keep >= 0 && a.keep <= 7 && Object.keys(a).every(k => ['do', 'if', 'keep'].includes(k)),
  txt: a => `return every card from the opposing Removed Zone to the Hand; then, leaving ${a.keep} cards in the opposing Hand, return all others to the deckbottom`,
  run: async (c, a) => {
    const o = c.opp; o.hand.push(...o.removed.splice(0));
    const n = o.hand.length - a.keep; if (n <= 0) { log(`${CARDS[c.src.id].name}: ${poss(o)} Removed Zone returns to the Hand.`); io.view({ type: 'board' }); return; }
    let keep;
    if (o.cpu) keep = o.hand.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost).slice(0, a.keep);
    else { keep = []; for (let j = 0; j < a.keep; j++) { const h = await chooseCard({ p: o, opp: c.p, src: c.src, ctx: {} }, o.hand.filter(x => !keep.includes(x)), `✨ ${CARDS[c.src.id].name}`, `Choose a card to keep in your Hand (${j + 1}/${a.keep}).`); if (!h) break; keep.push(h); } }
    const out = o.hand.filter(x => !keep.includes(x)); for (const h of out) { removeFrom(o.hand, h); o.deck.push(h); }
    log(`${CARDS[c.src.id].name}: ${poss(o)} Removed Zone returns to the Hand, then ${out.length} card(s) are revealed and returned to the deckbottom.`); io.view({ type: 'board' });
  } };
/* v594 DESTROYED_TO_BOTTOM: "you can return all targets destroyed by this effect to the deckbottom" (ctx.destroyed of an earlier action, still in the opposing Trash; BS74-085). The human is asked; the CPU always does it. */
FX_ACTIONS.DESTROYED_TO_BOTTOM = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'you can return all the Spirits destroyed by this effect to the deckbottom',
  cands: c => (c.ctx.destroyed || []).filter(t => c.opp.trash.includes(t)),
  can: c => FX_ACTIONS.DESTROYED_TO_BOTTOM.cands(c).length > 0,
  run: async c => {
    const L = FX_ACTIONS.DESTROYED_TO_BOTTOM.cands(c);
    if (!c.p.cpu && !(await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: 'Return the destroyed cards to the deckbottom?', cards: cardIds(L), buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }))) { c.ctx.did = false; return; }
    for (const t of L) { removeFrom(c.opp.trash, t); c.opp.deck.push(t); }
    log(`${CARDS[c.src.id].name}: ${L.length} destroyed card(s) return to ${poss(c.opp)} deckbottom.`); io.view({ type: 'board' });
  } };
/* v600 CANT_BLOCK_OPP.turn: "During this turn, an opposing Spirit/Ultimate can't block" (noBlockT, read by canBlockState; no battle needed). BS70-086 */
(() => {
  const B = FX_ACTIONS.CANT_BLOCK_OPP, chk = B.chk, cands = B.cands, txt = B.txt, run = B.run;
  const L = c => c.opp.spirits.filter(t => !fxImmune(c.opp, t));
  B.chk = a => a.turn == null ? chk(a) : a.turn === true && Object.keys(a).every(k => ['do', 'if', 'turn'].includes(k));
  B.cands = (c, a) => a && a.turn ? L(c) : cands(c, a);
  B.txt = a => a.turn ? "during this turn, an opposing Spirit can't block" : txt(a);
  B.run = async (c, a) => {
    if (!a.turn) return run(c, a);
    const T = L(c), t = T.length && await fxPickTarget(c, T, `✨ <b>${esc(_pn(c))}</b><br>Tap the opposing Spirit that can't block this turn (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t.noBlockT = G.turnNo; log(`${_pn(c)}: ${CARDS[t.id].name} can't block during this turn.`);
  };
})();
/* v601 REVEAL_ACTIVATE_BURST {match}: "reveal a card from your decktop; if that's a <match> Burst card, you can immediately activate it; discard the rest" (BS71-049).
   The card sits in the Burst Area while maybeBurst1 resolves it (force: its timing is ignored); a set Burst there before comes back after. */
FX_ACTIONS.REVEAL_ACTIVATE_BURST = { chk: a => hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'match'].includes(k)),
  txt: () => 'reveal a card from your decktop; if it is a matching Burst card, you can immediately activate it; discard the rest',
  can: c => c.p.deck.length > 0,
  run: async (c, a) => {
    const p = c.p, t = p.deck.shift(); if (!t) { c.ctx.did = false; return; }
    log(`${_pn(c)}: reveals ${CARDS[t.id].name}.`);
    let ok = false;
    if (CARDS[t.id].burst && fxMatch(CARDS[t.id], a.match)) { const prev = p.burst; p.burst = t; ok = await maybeBurst1(p, 'FORCE', { force: true });
      if (p.burst === t) p.burst = null; if (!p.burst) p.burst = prev; else if (prev) p.trash.push(prev); }
    if (!ok && !p.trash.includes(t) && !fieldList(p).includes(t) && !p.hand.includes(t)) p.trash.push(t);
    c.ctx.did = ok; io.view({ type: 'board' });
  } };
/* v603 BURST_TO_HAND {match?}: "reveal one of your Bursts; if that's a <match> card, ...; return that Burst to the Hand" (BS71-046): ctx.did = the revealed Burst matched (for a following {if:{prev:true}}). */
FX_ACTIONS.BURST_TO_HAND = { chk: a => (a.match == null || hasMatch(a.match)) && Object.keys(a).every(k => ['do', 'if', 'match'].includes(k)),
  txt: a => 'reveal your set Burst' + (a.match ? ' (checks whether it matches)' : '') + ' and return it to the Hand',
  can: c => !!c.p.burst && !c.p.burst.mirage,
  run: async (c, a) => {
    const b = c.p.burst; if (!b || b.mirage) { c.ctx.did = false; return; }
    c.p.burst = null; c.p.hand.push(b); c.ctx.did = !a.match || fxMatch(CARDS[b.id], a.match);
    log(`${_pn(c)}: reveals the set Burst ${CARDS[b.id].name} and returns it to the Hand.`); io.view({ type: 'board' });
  } };
