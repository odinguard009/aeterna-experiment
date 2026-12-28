const deckSummonOffer = async (p, pool, from) => {      // v544 deckSummon cards (BSC48-014): summon (free) before the discard resolves; `from` = the discarded list to remove it from
  for (const x of pool.filter(h => CARDS[h.id].deckSummon && canPlaceFree(p, h))) {
    if (!canPlaceFree(p, x)) continue;
    const go = p.cpu || await ask({ title: `✨ ${esc(CARDS[x.id].name)}`, peek: true, html: 'Summon this card without paying the cost?', buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key);
    if (!go) continue;
    if (from) { removeFrom(from, x); p.deckSum = x; } else { removeFrom(p.hand, x); removeFrom(p.trash, x); }
    await summonFree(p, x);
  } };
/* ---------------------------------------------------------------------
   v0.39 PURPLE (Contractor Hades / Sorcerer): Deck-to-Trash (mill), discarding from the Hand, sending opposing cores to the Reserve, once-per-turn Count.
   Rules: manual "Depletion" - a Spirit left with fewer cores than its Lv1 requirement is depleted (not destroyed; checkDepletion);
   sending a core to the Reserve is not a destruction. "By discarding X, do Y" goes through the BY action (FAQ: X must be performable).
   --------------------------------------------------------------------- */
const _pn = c => CARDS[c.src.id].name;
Object.assign(FX_ACTIONS, {
  /* send n cards from the top of your Deck to the Trash. family + counter/draw: when a card of that family is among them, counter +counter and draw (Hound-Beros) */
  MILL_OPP: { chk: a => ((Number.isInteger(a.n) && a.n >= 1 && a.n <= 20) || (a.n == null && (a.perOppHand === true || a.perLostCores === true))) && (a.perOppHand == null || a.perOppHand === true) && (a.perLostCores == null || (a.perLostCores === true && a.perOppHand == null && a.n == null)) && (a.perCounterMax == null || (Number.isInteger(a.perCounterMax) && a.perCounterMax >= 1 && a.perCounterMax <= 10 && Number.isInteger(a.n))) && Object.keys(a).every(k => ['do', 'n', 'perOppHand', 'perLostCores', 'perCounterMax', 'if'].includes(k)),      // v589 perCounterMax: "for each counter you have, +1 card (Max. +N)"   // v304 perLostCores: one card per core that was on this Spirit when it was destroyed      // v259 perOppHand: one card per card in the opposing Hand      // v237 "discard N cards from the opposing decktop"
    txt: a => a.perLostCores ? 'send cards from the top of the opposing Deck to the Trash, one for each core that was on this Spirit' : a.perOppHand ? 'send cards from the top of the opposing Deck to the Trash, one for each card in the opposing Hand' : `send the top ${a.n} card${a.n === 1 ? '' : 's'} of the opposing Deck to the Trash${a.perCounterMax ? ', +1 for each counter you have (max. +' + a.perCounterMax + ')' : ''}`,
    can: c => c.opp.deck.length > 0 && !deckDiscardLocked(),
    run: async (c, a) => {
      if (await deckGuard(c.opp)) { c.ctx.did = false; log(`${_pn(c)}: cards can't be discarded from a Deck.`); return; }
      if (c.opp.deck.length) await deckSummonOffer(c.opp, c.opp.hand.concat(c.opp.trash));      // v544 "can be summoned when your Deck would be discarded" (Hand/Trash)
      const top = c.opp.deck.splice(0, Math.min(a.perLostCores ? (c.src.lostCores || 0) : a.perOppHand ? c.opp.hand.length : a.n + (a.perCounterMax ? Math.min(c.p.count || 0, a.perCounterMax) : 0) + millOppPlus(c.p, c.src), c.opp.deck.length)); if (!top.length) { c.ctx.did = false; return; }
      await deckSummonOffer(c.opp, top.slice(), top);      // v544 "would be discarded by an opposing Deck-discarding effect, before sending it to the Trash, you can summon it"
      for (const x of top) c.opp.trash.push(x);
      c.ctx.crushed = top; turnNote(c.p, 'milled', c.src, top);
      log(`${_pn(c)}: ${top.length} card${top.length === 1 ? '' : 's'} from the opposing Deck go to the Trash.`);
      io.view({ type: 'board' });
    } },
  OPP_CORES_TO_TRASH: { chk: a => (a.untilOne === true ? (a.total == null && a.costLe == null && a.perSubjCost == null) : (a.untilOne == null && (a.perSubjCost === true ? a.total == null : Number.isInteger(a.total) && a.total >= 1 && a.total <= 10) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30))) && (a.ignoreImmune == null || (a.ignoreImmune === true && a.untilOne == null)) && (a.match == null || hasMatch(a.match)) && [a.nexus, a.one].every(v => v == null || (v === true && a.untilOne == null))),      // v669 match; nexus: "from the opposing Field"; one: every core from one target; v572 ignoreImmune "can't be prevented by opposing effects" (no soul immunity, no core-safe cap); v271 untilOne: "send all but one of the Cores on one of the opposing Spirits to the Trash"
    txt: a => a.untilOne ? 'send all but one core from an opposing Spirit to the Trash' : a.perSubjCost ? "send cores equal to that Spirit's cost from any opposing Spirits/Ultimates to the Trash" : `send ${a.total} core${a.total === 1 ? '' : 's'} from ${a.one ? 'an opposing Spirit' : 'any opposing Spirits/Ultimates' + (a.nexus ? '/Nexuses' : '')} to the Trash`,      // v630 perSubjCost: as many cores as the subject's cost
    cands: (c, a) => c.opp.spirits.concat(a && a.nexus ? c.opp.nexus.filter(x => !isGW(x)) : []).filter(t => fxCores(t, a) > (a && a.untilOne ? 1 : 0) && (a && a.ignoreImmune || !fxImmune(c.opp, t)) && (!a || !a.match || fxMatch(CARDS[t.id], a.match, t)) && (a == null || a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe)),
    can: (c, a) => FX_ACTIONS.OPP_CORES_TO_TRASH.cands(c, a).length > 0,
    run: async (c, a) => {
      let moved = 0;
      if (a.untilOne) {
        const L = FX_ACTIONS.OPP_CORES_TO_TRASH.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
        const t = c.p.cpu ? L.slice().sort((x, y) => y.cores - x.cores)[0] : await fxPickTarget(c, L, `✨ <b>${esc(_pn(c))}</b><br>Tap an opposing Spirit to leave with one core.`);
        if (!t) { c.ctx.did = false; return; }
        const m = await takeFx(c.opp, t, fxCores(t, a) - 1, 'trash', a); if (!m) { c.ctx.did = false; return; }
        log(`${_pn(c)}: ${m} core${m === 1 ? '' : 's'} from ${poss(c.opp)} ${CARDS[t.id].name} go to the Trash.`);
        io.view({ type: 'board' }); return;
      }
      const total = a.perSubjCost ? (c.ctx.subject ? CARDS[c.ctx.subject.id].cost : 0) : a.total;
      let one = null;
      for (let j = 0; j < total; j++) {
        const L = one ? [one].filter(x => fxCores(x, a) > 0) : FX_ACTIONS.OPP_CORES_TO_TRASH.cands(c, a); if (!L.length) break;
        const t = one || (c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_pn(c))}</b><br>Tap an opposing Spirit to take a core from (${j + 1}/${total}).`));
        if (!t) break; if (a.one) one = t;
        const m = await takeFx(c.opp, t, 1, a.toVoid ? 'void' : 'trash', a); if (!m) { if (one) break; continue; } moved += m;
        log(`${_pn(c)}: ${m} core from ${poss(c.opp)} ${CARDS[t.id].name} goes to the ${a.toVoid ? 'Void' : 'Trash'}.`);
      }
      if (!moved) { c.ctx.did = false; return; }
      checkDepletion(c.opp);
      io.view({ type: 'board' });
    } },
  MILL: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && (a.family == null || typeof a.family === 'string') && (a.counter == null || (Number.isInteger(a.counter) && a.counter >= 1 && a.counter <= 3)) && (a.draw == null || (Number.isInteger(a.draw) && a.draw >= 1 && a.draw <= 3)) && (a.cores == null || (Number.isInteger(a.cores) && a.cores >= 1 && a.cores <= 5)) && (a.toRemoved == null || a.toRemoved === true) && (a.after == null || a.after === true) && [undefined, true].includes(a.put) && [undefined, true].includes(a.upTo),      // v605 toRemoved: Astromulet ("put N cards from your decktop to the Removed Zone")
    txt: a => `${a.toRemoved ? 'put ' + a.n + ' card' + (a.n === 1 ? '' : 's') + ' from your decktop to the Removed Zone' : 'send ' + a.n + ' cards from your Deck to the Trash'}${a.family ? ', and if a "' + a.family + '" family card is among them' + (a.counter ? ' counter +' + a.counter : '') + (a.draw ? ' and draw ' + a.draw : '') + (a.cores ? ' send ' + a.cores + ' cores from an opposing Spirit/Ultimate to the Reserve' : '') : ''}`,
    can: (c, a) => (c.p.deck.length > 0 || !!(a && a.after)) && (!!(a && (a.toRemoved || a.put)) || !deckDiscardLocked()),      // after: "you can discard ... After this effect resolves": it can be chosen with an empty Deck (official Q&A of BS62-022)
    run: async (c, a) => {
      if (a.upTo) a = Object.assign({}, a, { n: await millN(c, a.n) });      // the number is declared first (official Q&A of BS68-021)
      if (a.toRemoved) { const top = c.p.deck.splice(0, Math.min(a.n, c.p.deck.length)); if (!top.length) { c.ctx.did = false; return; }
        for (const x of top) toRemoved(c.p, x); c.ctx.milled = top; log(`${_pn(c)}: ${top.map(x => CARDS[x.id].name).join(', ')} go${top.length === 1 ? 'es' : ''} from the decktop to the Removed Zone.`); return; }
      if (!a.put && deckDiscardLocked()) { c.ctx.did = false; log(`${_pn(c)}: cards can't be discarded from a Deck.`); return; }      // put: "send to the Trash" is no discard (official Q&A of BS68-014)
      const top = c.p.deck.splice(0, Math.min(a.n, c.p.deck.length)); if (!top.length) { c.ctx.did = !!a.after; return; }
      for (const x of top) c.p.trash.push(x);
      log(`${_pn(c)}: ${top.length} card${top.length === 1 ? '' : 's'} from the Deck go to the Trash.`);
      c.ctx.milled = top;
      await sentToTrashFx(c, top, 'deck');               // v0.47 Hades Disaster (an Infernal Lord effect)
      if (a.family && top.some(x => (CARDS[x.id].families || []).includes(a.family))) {
        if (a.counter) await FX_ACTIONS.COUNTER.run(c, { n: a.counter });
        if (a.cores) await FX_ACTIONS.OPP_CORES_TO_RESERVE.run(c, { targets: 1, each: a.cores });      // v449 Jellime
        if (a.draw) { const k = draw(c.p, a.draw); log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
      }
    } },
  /* discard n cards from the Hand (you choose; the CPU throws away the cheapest). match limits the cards that may be discarded (Purple, a name or family).
     Used as the cost of BY ("by discarding a card from your Hand, ..."). ctx.discardedCost = cost of the last discarded card. */
  /* v637 STATIC DISCARD_RELIEF {to:'own', match} (BS60-CX06, Can't Stack): "reduce the number of cards to be discarded from your Hand by your <match> Spirit effect by -1" */
  DISCARD_HAND: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && (a.match == null || hasMatch(a.match)),
    txt: a => `discard ${a.n === 1 ? 'a' : a.n} ${a.match && a.match.color ? [].concat(a.match.color).map(x => x[0].toUpperCase() + x.slice(1)).join('/') + ' ' : ''}${a.match && a.match.family ? '"' + a.match.family.join('/') + '" family ' : ''}card${a.n === 1 ? '' : 's'} from your Hand`,
    cands: (c, a) => c.p.hand.filter(h => h !== c.src && (!a.match || fxMatch(CARDS[h.id], a.match))),   // never the card that pays with it (a Magic still in the Hand while its use is checked)
    can: (c, a) => FX_ACTIONS.DISCARD_HAND.cands(c, a).length >= dhN(c, a),
    run: async (c, a) => {
      if (!FX_ACTIONS.DISCARD_HAND.can(c, a)) { c.ctx.did = false; return; }
      const out = [], n = dhN(c, a); if (n < a.n) log(`${_pn(c)}: one card fewer is discarded.`);
      for (let j = 0; j < n; j++) {
        const L = FX_ACTIONS.DISCARD_HAND.cands(c, a); if (!L.length) break;
        const d = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, 'Choose a card from your Hand to discard.', false);
        removeFrom(c.p.hand, d); c.p.trash.push(d); out.push(d); c.ctx.discardedCost = CARDS[d.id].cost;
        log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'discards' : 'discard'} ${CARDS[d.id].name}.`);
      }
      c.ctx.discarded = out;      // v637 for a following "if {discardedMatch}" ("when this effect discards any <X> card")
      await sentToTrashFx(c, out, 'hand');               // v0.47 Hades Disaster discarded by Contractor Hades
      io.view({ type: 'board' });
    } },
  /* v262 DISCARD_ANY_DRAW {match}: "Discard any number of <X> cards from your Hand. For each card you discarded, draw a card." (the player may stop at any time; the CPU discards every matching card) */
  DISCARD_ANY_DRAW: { chk: a => hasMatch(a.match) && Object.keys(a).every(k => ['do', 'match', 'if'].includes(k)),
    txt: () => 'discard any number of matching cards from your Hand, draw a card for each',
    cands: (c, a) => c.p.hand.filter(h => h !== c.src && fxMatch(CARDS[h.id], a.match)),
    can: () => true,
    run: async (c, a) => {
      const out = [];
      for (;;) {
        const L = FX_ACTIONS.DISCARD_ANY_DRAW.cands(c, a); if (!L.length) break;
        const d = c.p.cpu ? L[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, `Choose a card to discard (${out.length} so far; each draws a card). Skip to finish.`, true);
        if (!d) break;
        removeFrom(c.p.hand, d); c.p.trash.push(d); out.push(d);
        log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'discards' : 'discard'} ${CARDS[d.id].name}.`);
      }
      c.ctx.did = out.length > 0;
      if (out.length) { await sentToTrashFx(c, out, 'hand'); const k = draw(c.p, out.length); log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
      io.view({ type: 'board' });
    } },
  /* v0.197 (schema 129) HAND_TO_BOTTOM {n:1..2}: "You can return N card(s) from your Hand to the deckbottom" (an optional cost-like step: did = N cards were returned; the CPU returns its cheapest cards while it keeps at least one). */
  HAND_TO_BOTTOM: { chk: a => Object.keys(a).every(k => ['do', 'if', 'n', 'forced'].includes(k)) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 2 && (a.forced == null || a.forced === true),
    txt: a => `${a.forced ? '' : 'you can '}return ${a.n === 1 ? 'a card' : a.n + ' cards'} from your Hand to the deckbottom`,
    can: (c, a) => c.p.hand.length >= a.n,
    run: async (c, a) => {
      if (c.p.hand.length < a.n || (c.p.cpu && !a.forced && c.p.hand.length <= a.n)) { c.ctx.did = false; return; }
      const out = [];
      for (let j = 0; j < a.n; j++) {
        const L = c.p.hand.filter(h => !out.includes(h)); if (!L.length) break;
        const d = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, `Return ${a.n === 1 ? 'a card' : 'two cards'} from your Hand to the deckbottom? (${j + 1}/${a.n})`, !a.forced);
        if (!d) { for (const t of out) { removeFrom(c.p.deck, t); c.p.hand.push(t); } c.ctx.did = false; return; }   // declined: put back what was already moved
        removeFrom(c.p.hand, d); c.p.deck.push(d); out.push(d);
      }
      log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'returns' : 'return'} ${out.length} card${out.length === 1 ? '' : 's'} from the Hand to the deckbottom.`);
      io.view({ type: 'board' });
    } },
  /* send cores from opposing Spirits/Ultimates to the opposing Reserve (not a destruction; a Spirit left below its Lv1 cores is depleted).
     {targets:T, each:K}: up to T different Spirits lose up to K cores each; {total:N}: N cores one by one from any Spirits. drawPerDepleted: draw 1 for each Spirit depleted by this (Vaplus). */
  OPP_CORES_TO_RESERVE: { chk: a => (a.drawDepl == null || (Number.isInteger(a.drawDepl) && a.drawDepl >= 1 && a.drawDepl <= 5 && a.total != null)) && (a.exact == null || (a.exact === true && a.total != null)) && (a.nexus == null || (a.nexus === true && a.total != null)) && (a.eachPerNexus == null || (a.eachPerNexus === true && a.targets === 1 && a.each === 1)) && ((Number.isInteger(a.targets) && a.targets >= 1 && a.targets <= 4 && Number.isInteger(a.each) && a.each >= 0 && a.each <= 5) || (Number.isInteger(a.total) && a.total >= 1 && a.total <= 7) || a.perSource != null || a.allTargets === true) && (a.one == null || (a.one === true && a.perSource != null)) && (a.drawPerDepleted == null || typeof a.drawPerDepleted === 'boolean') && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30)) && (a.perSource == null || ['own', 'oppHand', 'oppColors', 'nexus', 'srcLv', 'ownSymColors'].includes(a.perSource)) && (a.both == null || (a.both === true && a.allTargets === true && a.untilOne === true)) && (a.allTargets == null || (a.allTargets === true && Number.isInteger(a.each) && a.each >= 1 && a.each <= 5)) && (a.perMatch == null || (a.perSource === 'own' && typeof a.perMatch === 'object')),      // v196 costLe: "target an opposing Cost N or less Spirit"
    txt: a => a.total ? `send ${a.total} cores from any opposing Spirits/Ultimates${a.nexus ? '/Nexuses' : ''} to the Reserve` : `send ${a.each} core${a.each === 1 ? '' : 's'} ${a.targets > 1 ? 'each from ' + a.targets + ' opposing Spirits/Ultimates' : 'from an opposing Spirit/Ultimate'} to the Reserve${a.drawPerDepleted ? ', and draw a card for each depleted target' : ''}`,
    cands: (c, a) => c.opp.spirits.concat(a && a.nexus ? c.opp.nexus.filter(x => !isGW(x)) : []).filter(t => fxCores(t, a) > 0 && !fxImmune(c.opp, t) && (a == null || a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe)),
    can: (c, a) => { const L = FX_ACTIONS.OPP_CORES_TO_RESERVE.cands(c, a); return L.length > 0 && (!a.exact || L.reduce((n, t) => n + fxCores(t, a), 0) >= a.total); },      // exact: official Q&A of BS02-091, BS08-072, BS12-015: with fewer cores than printed the effect does nothing
    run: async (c, a) => {
      const hit = new Set(); let moved = 0;
      const take = async (t, k) => { hit.add(t); const m = await takeFx(c.opp, t, k, 'reserve', a); if (!m) return; moved += m; log(`${_pn(c)}: ${m} core${m === 1 ? '' : 's'} from ${poss(c.opp)} ${CARDS[t.id].name} go to the Reserve.`); };      // v190 CORE_SAFE
      if (a.allTargets) {
        const L = FX_ACTIONS.OPP_CORES_TO_RESERVE.cands(c, a);
        if (a.both) { const own = c.p.spirits.filter(t => t.cores > 0 && totalCores(t) > 1); for (const t of own) { const m = Math.min(totalCores(t) - 1, t.cores); coreEvN(c.p, t.uid, 'reserve', m, false); t.cores -= m; c.p.reserve.n += m; } if (own.length) log(`${_pn(c)}: ${own.length} of ${poss(c.p)} Spirits keep one core.`); }      // v672 "every Spirit of both players"
        if (!L.length) { c.ctx.did = false; return; }
        for (const t of L) await take(t, a.untilOne ? totalCores(t) - 1 : (a.each || 1));      // v672 a Soul Core on it is the one that stays; v298 untilOne with allTargets: all but one core from every target
      } else if (a.total || a.perSource) {
        const total = a.perSource === 'oppHand' ? c.opp.hand.length : a.perSource === 'oppColors' ? new Set(c.opp.spirits.concat(c.opp.nexus).map(x => { const k = CARDS[x.id]; return ccolors(k, x).filter(Boolean); }).flat()).size : a.perSource === 'nexus' ? c.p.nexus.length : a.perSource === 'ownSymColors' ? COLORS.filter(k => (symbolsOn(c.p)[k] || 0) >= 1).length : a.perSource === 'srcLv' ? Math.max(1, lvNo(c.src)) : a.perSource === 'own' ? perCount(c.p, a.perMatch) + (c.ctx.subject && !c.p.spirits.includes(c.ctx.subject) && fxMatch(CARDS[c.ctx.subject.id], a.perMatch, c.ctx.subject) ? 1 : 0) : a.total;
        let one = null;      // v671 one: "from one opposing Spirit": the first pick gives every core
        for (let j = 0; j < total; j++) {
          const L = FX_ACTIONS.OPP_CORES_TO_RESERVE.cands(c, a).filter(x => !one || x === one); if (!L.length) break;
          const t = one ? one : c.p.cpu ? L.slice().sort((x, y) => ((totalCores(x) - 1 < CARDS[x.id].levels[0].cores) ? 0 : 1) - ((totalCores(y) - 1 < CARDS[y.id].levels[0].cores) ? 0 : 1) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_pn(c))}</b><br>Tap an opposing Spirit to take a core from (${j + 1}/${a.total}).`);
          if (!t) break; await take(t, 1); if (a.one) one = t;
        }
      } else {
        const L = FX_ACTIONS.OPP_CORES_TO_RESERVE.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
        const T = await pickOppSpirits(c, L, a.targets, `✨ <b>${esc(_pn(c))}</b><br>Tap the opposing Spirit to send ${a.each} core${a.each === 1 ? '' : 's'} from (glowing).`);
        for (const t of T) await take(t, a.eachPerNexus ? 1 + c.p.nexus.length : a.each);      // v344 eachPerNexus: "one opposing Spirit; for each Nexus you control, +1 core"
      }
      if (!moved) { c.ctx.did = false; return; }
      checkDepletion(c.opp);
      const gone = [...hit].filter(t => !c.opp.spirits.includes(t)).length;
      if (gone) log(`${_pn(c)}: ${gone} opposing Spirit${gone === 1 ? ' is' : 's are'} depleted.`);
      if (a.drawDepl && gone) { const k = draw(c.p, a.drawDepl); log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
      if (a.drawPerDepleted && gone) { const k = draw(c.p, gone); log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
      io.view({ type: 'board' });
    } },
  /* "Then, once per turn, your counter +n" (Contractor Hades' Contract Skill): the Count part has its own once-per-turn limit, the rest of the effect does not */
  COUNTER_ONCE: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7, txt: a => `(once per turn) counter +${a.n}`,
    run: async (c, a) => {
      const k = 'cnt:' + _pn(c); c.p.onceUsed = c.p.onceUsed || {};
      if (c.p.onceUsed[k] === G.turnNo) { c.ctx.did = false; return; }
      c.p.onceUsed[k] = G.turnNo; await FX_ACTIONS.COUNTER.run(c, { n: a.n });
    } }
});

/* v169 "discard your entire Hand" (did = at least one card was discarded; the card that pays with it stays). */
FX_ACTIONS.DISCARD_ALL_HAND = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'discard your entire Hand',
  can: c => c.p.hand.some(h => h !== c.src),
  run: async c => {
    const out = c.p.hand.filter(h => h !== c.src); if (!out.length) { c.ctx.did = false; return; }
    for (const d of out) { removeFrom(c.p.hand, d); c.p.trash.push(d); log(`${_pn(c)}: ${who(c.p)} ${c.p.cpu ? 'discards' : 'discard'} ${CARDS[d.id].name}.`); }
    await sentToTrashFx(c, out, 'hand'); io.view({ type: 'board' });
  } };
const dhN = (c, a) => Math.max(0, a.n - (c.src && c.p.spirits.includes(c.src) && flagActive(c.p, 'DISCARD_RELIEF', c.src) ? 1 : 0));
