/* ---- FX_ACTIONS, part 3 of 5 (v0.106.0 split of the old 516-line 02b-effects-actions.js) ----
   The Deck and the Hand: reveal and pick, summon from the Hand, Loot and the Void core moves.
   Object.assign keeps the original entry order. Only the entries that 02m and 02p capture at
   load time must load before those parts, which is why the targeting actions stay in 02b;
   every other entry here is read from inside a function.
   ------------------------------------------------------------------------------------ */
Object.assign(FX_ACTIONS, {
  /* v226 "reveal a card from your decktop. If that's a <match> card, add it to the Hand; if it's a Cost a/b/c card, destroy this Nexus.
     Return any remaining card to the deckbottom." (the revealed card is shown, then it goes to one of the three places) */
  REVEAL_BRANCH: { chk: a => hasMatch(a.add) && Array.isArray(a.destroySelfIfCostIn) && a.destroySelfIfCostIn.length >= 1 && a.destroySelfIfCostIn.length <= 8 && a.destroySelfIfCostIn.every(x => Number.isInteger(x) && x >= 0 && x <= 30) && Object.keys(a).every(k => ['do', 'if', 'add', 'destroySelfIfCostIn'].includes(k)),
    txt: a => 'reveal a card from your decktop, add it when it matches, destroy this Nexus when it costs ' + a.destroySelfIfCostIn.join('/') + ', else deckbottom',
    can: c => c.p.deck.length > 0,
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, top = c.p.deck.splice(0, 1); c.p.revealed = top;
      log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'reveals' : 'reveal'} ${top.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' });
      await revealedFx(c.p);
      const t = top[0];
      if (!t) { c.ctx.did = false; return; }
      c.p.revealed.length = 0;
      if (fxMatch(CARDS[t.id], a.add)) { c.p.hand.push(t); handUp(c.p, 1); log(`${nm}: ${CARDS[t.id].name} is added to the Hand.`); c.ctx.did = true; return; }
      if (a.destroySelfIfCostIn.includes(CARDS[t.id].cost)) { c.p.deck.push(t); log(`${nm}: ${CARDS[t.id].name} returns to the deckbottom.`); if (ownerOf(c.src) && ownerOf(c.src).nexus.includes(c.src)) { log(`${nm} is destroyed by its own effect.`); removeNexus(ownerOf(c.src), c.src, 'destroyed'); } c.ctx.did = true; return; }
      c.p.deck.push(t); log(`${nm}: ${CARDS[t.id].name} returns to the deckbottom.`); c.ctx.did = false;
    } },
  REVEAL_PICK: { chk: a => (a.each == null || (Array.isArray(a.each) && a.each.length >= 2 && a.each.length <= 6 && a.each.every(hasMatch) && a.all == null && a.max == null && a.also == null && a.orAll == null)) && (a.back == null || hasMatch(a.back)) && (a.orAll == null || (hasMatch(a.orAll) && a.all == null && a.max == null && a.peek == null && a.pay == null && a.also == null)) && (a.pay == null || (Number.isInteger(a.pay) && a.pay >= 1 && a.pay <= 5 && a.all == null && a.max == null && a.peek == null)) && (a.addMay == null || a.addMay === true) && (a.alsoMay == null || (a.alsoMay === true && hasMatch(a.also))) && (a.orMatch == null || (hasMatch(a.orMatch) && a.also == null && a.all == null && a.max == null && a.peek == null)) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && hasMatch(a.match) && ['trash', 'bottom', 'top', 'either', 'banish'].includes(a.rest) && (a.diffName == null || a.diffName === true) && (a.all == null || a.all === true) && (a.eachName == null || (a.eachName === true && a.all === true)) && (a.eachType == null || (a.eachType === true && a.all === true && Array.isArray(a.match.typeAny))) && (a.discard == null || (a.discard === true && a.rest === 'bottom' && a.all == null && a.max == null)) && (a.max == null || (Number.isInteger(a.max) && a.max >= 2 && a.max <= 4)) && (a.nLegacy == null || (a.nLegacy === true && a.n === 1 && a.discard === true)) && (a.seen == null || (a.seen === true && a.n === 1)) && (a.peek == null || (a.peek === true && a.discard == null && a.all == null && a.max == null)) && (a.soulBonus == null || (a.soulBonus === true && a.n === 3 && a.diffName === true && a.discard == null && a.all == null && a.max == null)) && (a.also == null || (hasMatch(a.also) && a.discard == null && a.all == null && a.max == null && a.peek == null)),   // v0.196 peek: "reveal a card, if it matches ... return it" (no add to Hand; did = it matches); v0.196 max: "add up to N matching cards"; v0.181 all: "add every matching card among them"; v0.69 diffName: "a card name different from this Spirit's"; v198 soulBonus: "if the Soul Core was used to pay for the summon cost, add two cards instead"
    txt: a => `reveal ${a.n} cards from the top of your Deck, add a matching card to your Hand, ${a.rest === 'trash' ? 'discard' : a.rest === 'top' ? 'return to the top of the Deck' : a.rest === 'either' ? 'return to the top or the bottom of the Deck' : 'return to the bottom of the Deck'} the rest`,      // v0.75 rest top / either
    can: (c, a) => c.p.deck.length > 0 && (!a || !a.nLegacy || (c.src.legacyN || 0) > 0),
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, top = c.p.deck.splice(0, Math.min(a.nLegacy ? c.src.legacyN || 0 : a.n, c.p.deck.length)); c.p.revealed = top;      // v0.196 nLegacy: one card per EX Symbol banished via this Legacy
      log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'reveals' : 'reveal'} ${top.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' });
      await revealedFx(c.p);
      let t = null; if (a.seen) c.ctx.picked = c.p.revealed[0] || null;      // seen: "if it is ..." conditions of the next actions read the revealed card, added or not
      if (a.peek) { c.ctx.picked = c.p.revealed[0] || null; t = c.p.revealed.find(x => fxMatch(CARDS[x.id], a.match)) || null; }
      else if (a.each) { for (const m of a.each) { const u = await chooseCard(c, c.p.revealed.filter(x => fxMatch(CARDS[x.id], m)), `✨ ${nm}`, 'Choose a revealed card to add to your Hand (one of each).', !!a.addMay); if (!u) continue; removeFrom(c.p.revealed, u); c.p.hand.push(u); handUp(c.p, 1); log(`${nm}: ${CARDS[u.id].name} is added to the Hand.`); t = u; } }      // v710 "add A, B and C, one of each"
      else if (a.eachType) { for (const ty of a.match.typeAny) { const u = await chooseCard(c, c.p.revealed.filter(x => CARDS[x.id].type === ty && fxMatch(CARDS[x.id], a.match)), `✨ ${nm}`, `Choose a revealed ${ty} card to add to your Hand.`, !!a.addMay); if (!u) continue; removeFrom(c.p.revealed, u); c.p.hand.push(u); handUp(c.p, 1); log(`${nm}: ${CARDS[u.id].name} is added to the Hand.`); t = u; } }      // v689 "one Spirit, one Brave and one Nexus card"
      else if (a.all) { const L = !await mayAll(c, a, nm) ? [] : c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.match) && (!a.diffName || nameOf(x) !== nameOf(c.src))).filter((x, i, M) => !a.eachName || M.findIndex(y => nameOf(y) === nameOf(x)) === i);      // v672 eachName: "one each of the differently named ..."
        for (const x of L) { removeFrom(c.p.revealed, x); c.p.hand.push(x); log(`${nm}: ${CARDS[x.id].name} is added to the Hand.`); } if (L.length) { handUp(c.p, L.length); t = L[0]; } }
      else if (a.orAll && await wantsAll(c, a, nm)) { const L = c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.orAll)); for (const x of L) { removeFrom(c.p.revealed, x); c.p.hand.push(x); log(`${nm}: ${CARDS[x.id].name} is added to the Hand.`); } handUp(c.p, L.length); t = L[0]; }
      else if (a.max) { for (let j = 0; j < a.max; j++) { const u = await chooseCard(c, c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.match) && (!a.diffName || nameOf(x) !== nameOf(c.src))), `✨ ${nm}`, `Choose a revealed card to add to your Hand (${j + 1}/${a.max}).`, !!a.addMay); if (!u) break; removeFrom(c.p.revealed, u); c.p.hand.push(u); handUp(c.p, 1); log(`${nm}: ${CARDS[u.id].name} is added to the Hand.`); t = u; } }
      else t = await chooseCard(c, c.p.revealed.filter(x => (fxMatch(CARDS[x.id], a.match) || (a.orMatch && fxMatch(CARDS[x.id], a.orMatch))) && (!a.diffName || nameOf(x) !== nameOf(c.src))), `✨ ${nm}`, a.pay ? `Pay ${a.pay} cost to add one of these revealed cards to your Hand?` : a.discard ? 'Choose a revealed card to discard.' : 'Choose a revealed card to add to your Hand.', !!(a.addMay || a.pay));      // v0.288 a card is added when one matches; only "can add" / "up to N" (addMay) or a price may be declined (official Q&A: the add is no option)
      if (t && a.pay && !(await payInvokeCost(c.p, c.src, { pay: a.pay }))) t = null;      // v704 "by paying N costs, add" (paid after the reveal, official Q&A of CB29-019)
      if (t && a.discard) { c.ctx.picked = t; removeFrom(c.p.revealed, t); c.p.trash.push(t); log(`${nm}: ${CARDS[t.id].name} is discarded.`); }      // v100 "discard a <match> card among them"
      else if (t && !a.all && !a.max && !a.each && !a.peek && !(a.orAll && !c.p.revealed.includes(t))) { removeFrom(c.p.revealed, t); c.p.hand.push(t); c.ctx.picked = t; handUp(c.p, 1);      // v363 the added card is ctx.picked (pickedFamily "if a X is added")
    log(`${nm}: ${CARDS[t.id].name} is added to the Hand.`); }
      if (a.soulBonus && c.ctx && c.ctx.selfInst && c.ctx.selfInst.soulPaid) {      // v198 "If (Soul Core) was used to pay for the summon cost, add two cards instead"
        const u = await chooseCard(c, c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.match) && (!a.diffName || nameOf(x) !== nameOf(c.src))), `✨ ${nm}`, 'Choose a second revealed card to add to your Hand.', !!a.addMay);
        if (u) { removeFrom(c.p.revealed, u); c.p.hand.push(u); handUp(c.p, 1); t = t || u; log(`${nm}: ${CARDS[u.id].name} is added to the Hand (Soul Core bonus).`); }
      }
      if (a.also) { const u = await chooseCard(c, c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.also) && (!a.diffName || nameOf(x) !== nameOf(c.src))), `✨ ${nm}`, a.alsoMay ? 'You can add one more matching revealed card to your Hand.' : 'Choose one more matching revealed card to add to your Hand.', !!a.alsoMay); if (u) { removeFrom(c.p.revealed, u); c.p.hand.push(u); handUp(c.p, 1); log(`${nm}: ${CARDS[u.id].name} is added to the Hand.`); } }      // v145 "add a X card, and a Y card"
      if (a.toTrash) await revealTrash(c, a, nm);
      if (a.back) for (const x of c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.back))) { removeFrom(c.p.revealed, x); c.p.deck.push(x); }      // v710 back: these ones return to the deckbottom, whatever happens to the rest
      const rest = c.p.revealed.splice(0);
      if (a.rest === 'banish') { for (const x of rest) toBanished(c.p, x); if (rest.length) log(`${nm}: ${rest.length} card${rest.length === 1 ? '' : 's'} banished.`); }
      else if (a.rest === 'trash') { for (const x of rest) c.p.trash.push(x); if (rest.length) log(`${nm}: ${rest.length} card${rest.length === 1 ? '' : 's'} discarded.`); }
      else {
        let top = a.rest === 'top';      // v0.75: "either the decktop or the deckbottom": the owner chooses (CPU: bottom)
        if (a.rest === 'either' && rest.length && !c.p.cpu) top = (await ask({ title: `✨ ${nm}`, peek: true, wide: true, html: 'Return the remaining revealed card(s) to the top or the bottom of your Deck?', cards: cardIds(rest), buttons: [{ label: 'Decktop', cls: 'primary', value: true }, { label: 'Deckbottom', cls: 'blue', value: false }] }, c.p.key)) === true;
        if (top) c.p.deck.unshift(...rest); else for (const x of rest) c.p.deck.push(x);
      }
      c.ctx.did = !!t;
    } },
  /* v0.37 LOOT: draw n, then discard m cards from the Hand (you choose). drawPlus {n, if}: extra cards when the condition holds; discardLessPerName: -1 discard per matching card you control;
     famCostDestroy: when the discarded card has that family, the next action {"costLeDiscarded":true} may destroy a Spirit with cost <= the discarded card (prev is false otherwise) */
  REVEAL_DEPLOY: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && hasMatch(a.match) && (a.pay == null || typeof a.pay === 'boolean') && (a.payN == null || (a.pay === true && Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 5)) && (a.rest == null || ['trash', 'top', 'bottom', 'either', 'hand'].includes(a.rest)) && (a.diffName == null || a.diffName === true) && (a.add == null || (hasMatch(a.add.match) && Number.isInteger(a.add.lv))) && (a.allowBrave == null || (a.allowBrave === true && !a.pay)) && (a.maxSummon == null || (Number.isInteger(a.maxSummon) && a.maxSummon >= 1 && a.maxSummon <= 3)),      // v219 maxSummon: summon up to N
    txt: a => `reveal ${a.n} cards from the top of your Deck, summon/deploy a matching card among them${a.payN != null ? ` (paying ${a.payN} cost)` : a.pay ? ' (paying its cost)' : ''}${a.add ? ', from Lv' + a.add.lv + ' add a matching card to your Hand' : ''}, ${a.rest === 'trash' ? 'discard' : a.rest === 'top' ? 'return to the top of the Deck' : a.rest === 'either' ? 'return to the top or the bottom of the Deck' : 'return to the bottom of the Deck'} the rest`,
    can: c => c.p.deck.length > 0,
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, top = c.p.deck.splice(0, Math.min(a.n, c.p.deck.length)); c.p.revealed = top;
      log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'reveals' : 'reveal'} ${top.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' });
      await revealedFx(c.p); await revealSeen(c, a, top); if (G.over) return;
      let k = 0; const paid = [];      // cards summoned by one effect are paid for at the same time: no symbol of the first reduces the second (official Q31837); summonPaid ends p.simul before the summoned card's own effects run
      try { for (let j = 0; j < (a.maxSummon || 1); j++) {
        c.p.simul = paid;
        const dep = await chooseCard(c, c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.match) && (!a.costLeCounters || CARDS[x.id].cost <= c.p.count) && (!a.diffName || nameOf(x) !== nameOf(c.src)) && (a.allowBrave && CARDS[x.id].type === 'Brave' ? canPlaceBraveFree(c.p, x) : a.payN != null ? canPlaceN(c.p, x, a.payN) : canPlaceBy(c.p, x, a.pay))), `✨ ${nm}`, 'Choose a revealed card to summon/deploy' + (a.payN != null ? ` (you pay ${a.payN} cost).` : a.pay ? ' (you pay its cost).' : '.'), true);
        if (!dep) break;
        removeFrom(c.p.revealed, dep); c.p.hand.push(dep); c.p.deckSum = dep; const put = await summonBy(c.p, dep, a.pay, a.payN != null ? { costN: a.payN } : a.exhausted ? { exhausted: true } : undefined); c.p.revealed = top;      /* a reveal of the summoned card used the same zone */ if (put) { k++; paid.push(dep); } else { removeFrom(c.p.hand, dep); c.p.revealed.push(dep); break; }
      } } finally { c.p.simul = null; }
      if (a.add && fieldList(c.p).concat(c.p.trash).includes(c.src) && lvNo(c.src) >= a.add.lv) {
        const t = await chooseCard(c, c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.add.match)), `✨ ${nm}`, 'You can add a revealed matching card to your Hand.', true);
        if (t) { removeFrom(c.p.revealed, t); c.p.hand.push(t); handUp(c.p, 1); log(`${nm}: ${CARDS[t.id].name} is added to the Hand.`); k++; }
      }
      const rest = c.p.revealed.splice(0); let toTop = a.rest === 'top'; if (a.rest === 'hand' && rest.length) { c.p.hand.push(...rest); log(`${nm}: ${rest.map(x => CARDS[x.id].name).join(', ')} is added to the Hand.`); handUp(c.p, rest.length); c.ctx.did = true; return; }      // v248 rest 'either': the owner picks the decktop or the deckbottom for all of them (CPU: bottom)
      if (a.rest === 'either' && rest.length && !c.p.cpu) toTop = (await ask({ title: `✨ ${nm}`, peek: true, wide: true, html: 'Return the remaining revealed card(s) to the top or the bottom of your Deck?', cards: cardIds(rest), buttons: [{ label: 'Decktop', cls: 'primary', value: true }, { label: 'Deckbottom', cls: 'blue', value: false }] }, c.p.key)) === true;
      if (toTop) c.p.deck.unshift(...rest); else for (const x of rest) (a.rest === 'trash' ? c.p.trash : c.p.deck).push(x);      // v0.184 rest 'trash': "Discard the remaining cards"; 'top': back on the decktop
      if (rest.length) log(`${nm}: ${rest.length} card${rest.length === 1 ? '' : 's'} ${a.rest === 'trash' ? 'discarded' : toTop ? 'return to the top of the Deck' : 'return to the bottom of the Deck'}.`);
      c.ctx.did = k > 0;
    } },
  /* "destroy any number of opposing Spirits up to a total of X BP" (the destroyed cards are kept in ctx.destroyed) */
  LOOT: { chk: a => Number.isInteger(a.draw) && a.draw >= 1 && a.draw <= 5 && Number.isInteger(a.discard) && a.discard >= 1 && a.discard <= 5
      && (a.drawPlus == null || (a.drawPlus && Number.isInteger(a.drawPlus.n) && a.drawPlus.n >= 1 && a.drawPlus.n <= 3 && a.drawPlus.if && !parseCond(a.drawPlus.if).error))
      && (a.to == null || a.to === 'deckBottom') && (a.discardLessPerName == null || (typeof a.discardLessPerName === 'string' && a.discardLessPerName.length > 0)) && (a.famCostDestroy == null || (typeof a.famCostDestroy === 'string' && a.famCostDestroy.length > 0)) && (a.famAny == null || (typeof a.famAny === 'string' && a.famAny.length > 0 && a.famCostDestroy == null)) && (a.perLegacy == null || a.perLegacy === true),
    txt: a => `draw ${a.draw}${a.drawPlus ? ' (+' + a.drawPlus.n + ' in a set condition)' : ''}, then ${a.to === 'deckBottom' ? 'return' : 'discard'} ${a.discard}${a.to === 'deckBottom' ? ' to the deckbottom' : ''}${a.discardLessPerName ? ' (-1 for each ' + a.discardLessPerName + ' you control)' : ''}${a.famCostDestroy ? '; a discarded ' + a.famCostDestroy + ' card lets you destroy a Spirit with cost equal or less' : ''}${a.famAny ? '; when any ' + a.famAny + ' card is discarded, the next effect applies' : ''}`,
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, n = a.draw + (a.drawPlus && fxIf(c.p, c.opp, a.drawPlus.if, c.ctx) ? a.drawPlus.n : 0) + (a.perLegacy ? (c.src.legacyN || 0) : 0);      // v184 perLegacy: +1 draw and +1 discard per EX Symbol banished via Legacy
      const k = draw(c.p, n); log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k);
      let m = a.discard + (a.perLegacy ? (c.src.legacyN || 0) : 0); if (a.discardLessPerName) { const w = a.discardLessPerName.toLowerCase(); m = Math.max(0, m - fieldList(c.p).filter(f => CARDS[f.id].name.toLowerCase().includes(w)).length); }
      m = Math.min(m, c.p.hand.length); let last = null, hitAny = false; c.ctx.discardedCost = null; c.ctx.discarded = [];
      for (let j = 0; j < m && c.p.hand.length; j++) {
        let d;
        if (c.p.cpu) d = c.p.hand.slice().sort((x, y) => (CARDS[x.id].cost - CARDS[y.id].cost) || (+(CARDS[x.id].type === 'Nexus') - +(CARDS[y.id].type === 'Nexus')))[0];
        else {
          const v = await ask({ title: `✨ ${nm}`, peek: true, html: `${a.to === 'deckBottom' ? 'Return a card from your Hand to the deckbottom' : 'Discard a card from your Hand'} (${m - j} left).`, buttons: c.p.hand.map(x => ({ label: `${CARDS[x.id].name} (cost ${CARDS[x.id].cost})`, cls: 'primary', value: x.uid })) }, c.p.key);
          d = c.p.hand.find(x => x.uid === v) || c.p.hand[0];
        }
        removeFrom(c.p.hand, d); (a.to === 'deckBottom' ? c.p.deck : c.p.trash).push(d); last = d; if (a.to !== 'deckBottom') c.ctx.discarded.push(d); if (a.famAny && (CARDS[d.id].families || []).includes(a.famAny)) hitAny = true;
        log(a.to === 'deckBottom' ? `${nm}: ${who(c.p)} ${c.p.cpu ? 'returns' : 'return'} a card from the Hand to the deckbottom.` : `${nm}: ${who(c.p)} ${c.p.cpu ? 'discards' : 'discard'} ${CARDS[d.id].name}.`);
      }
      c.ctx.lastDiscarded = last;      // v490 DEPLOY_LAST_DISCARDED
      if (a.famAny) c.ctx.did = hitAny;      // v592 famAny: "When this effect discards any <family> card, <next action>" (if prev)
      if (a.famCostDestroy) { const hit = !!last && (CARDS[last.id].families || []).includes(a.famCostDestroy); c.ctx.discardedCost = hit ? CARDS[last.id].cost : null; c.ctx.did = hit; }
    } },
  /* v0.165 "Show up to N <X> cards from your Hand to the opponent. Return them to the deckbottom in any order. For each card returned, draw a card." (drawEach), or
     "If two cards are returned, draw three cards." (drawIf {n, draw}); ctx.did = at least one card was returned, so "If returned, ..." (Then) follows. The human picks each card in turn
     (the pick order is the deck order, as for LOOT to the deckbottom); the CPU returns the cheapest matching cards. Showing is not modelled: the cards stay public in the log. */
  SHOW_RETURN: { chk: a => Number.isInteger(a.max) && a.max >= 1 && a.max <= 3 && (a.min == null || (Number.isInteger(a.min) && a.min >= 1 && a.min <= a.max)) && (a.match == null || hasMatch(a.match)) && (a.drawEach == null || a.drawEach === true)
      && (a.drawIf == null || (a.drawIf && Number.isInteger(a.drawIf.n) && a.drawIf.n >= 1 && a.drawIf.n <= 3 && Number.isInteger(a.drawIf.draw) && a.drawIf.draw >= 1 && a.drawIf.draw <= 5)),
    txt: a => `show up to ${a.max} matching card${a.max === 1 ? '' : 's'} from your Hand and return them to the deckbottom${a.drawEach ? '; draw a card for each returned' : ''}${a.drawIf ? '; if ' + a.drawIf.n + ' returned, draw ' + a.drawIf.draw : ''}`,
    can: (c, a) => c.p.hand.filter(h => !a.match || fxMatch(CARDS[h.id], a.match)).length >= (a.min || 1),
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, ok = h => !a.match || fxMatch(CARDS[h.id], a.match); let k = 0;
      if (a.min && c.p.hand.filter(ok).length < a.min) { c.ctx.did = false; return; }
      for (let j = 0; j < a.max; j++) {
        const L = c.p.hand.filter(ok); if (!L.length) break;
        let d;
        if (c.p.cpu) d = L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0];
        else {
          const v = await ask({ title: `✨ ${nm}`, peek: true, html: `Show a card from your Hand and return it to the deckbottom (${a.max - j} left).`, buttons: L.map(x => ({ label: `${CARDS[x.id].name} (cost ${CARDS[x.id].cost})`, cls: 'primary', value: x.uid })).concat(k >= (a.min || 1) ? [{ label: 'Done', cls: '', value: 'done' }] : []) }, c.p.key);
          d = c.p.hand.find(x => x.uid === v); if (!d) break;
        }
        removeFrom(c.p.hand, d); c.p.deck.push(d); k++;
        log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'shows' : 'show'} ${CARDS[d.id].name} and ${c.p.cpu ? 'returns' : 'return'} it to the deckbottom.`);
      }
      c.ctx.did = k >= (a.min || 1); if (!k) return;
      const n = a.drawEach ? k : (a.drawIf && k === a.drawIf.n ? a.drawIf.draw : 0);
      if (n) { const got = draw(c.p, n); log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${got} card${got === 1 ? '' : 's'}.`); handUp(c.p, got); }
    } },
  /* v0.37 Contract Field of Contractor Nuadha: when doing Neo-Core Charge, instead of +1 core to this Nexus you can +1 counter (the player chooses; the CPU builds the Count first) */
  SUMMON_SELF: { chk: () => true, txt: () => 'summon this card without paying the cost',
    can: c => !!c.burst && (canPlaceFree(c.p, c.src) || canPlaceBraveFree(c.p, c.src)),      // a Brave too (BS67-069)
    run: async c => { if (!FX_ACTIONS.SUMMON_SELF.can(c)) return; await summonFree(c.p, c.src); c.summoned = true; } },
  VOID_TO_RESERVE: { chk: a => (Number.isInteger(a.n) && a.n >= 1 && a.n <= 7) || (a.perExhausted === true && a.n == null) || (a.perDestroyed === true && a.n == null) || (a.perLv === true && a.n == null) || (a.perSource != null && ['own', 'oppColors', 'nexus'].includes(a.perSource) && (a.perMatch == null || typeof a.perMatch === 'object')), txt: a => a.perDestroyed ? 'put one core from the Void to your Reserve for each Spirit destroyed by this effect' : a.perSource ? `put ${a.perSource === 'oppColors' ? 'one core per colour on the opposing field' : a.perSource === 'nexus' ? 'one core per Nexus you control' : 'one core per matching Spirit you control'} from the Void to your Reserve` : a.perLv ? 'put cores from the Void to your Reserve equal to this Spirit\'s level' : `put ${a.n} core${a.n === 1 ? '' : 's'} from the Void to your Reserve`,
    run: async (c, a) => { const lv = c.src.lostLv != null ? c.src.lostLv + lvBase(CARDS[c.src.id]) : lvNo(c.src); const n = a.perExhausted ? c.ctx.exhN || 0 : a.perDestroyed ? (c.ctx.destroyed || []).length : a.perSource === 'oppColors' ? new Set(c.opp.spirits.concat(c.opp.nexus).map(x => { const k = CARDS[x.id]; return ccolors(k, x).filter(Boolean); }).flat()).size : a.perSource === 'nexus' ? c.p.nexus.length : a.perSource === 'own' ? perCount(c.p, a.perMatch) : a.perLv ? lv : a.n; const m = takeFromVoid(c.p, n); c.p.reserve.n += m; log(`${CARDS[c.src.id].name}: ${m} core${m === 1 ? '' : 's'} move from the Void to the Reserve.`); } },
  VOID_TO_TRASH: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7, txt: a => `put ${a.n} core${a.n === 1 ? '' : 's'} from the Void to your Trash`,      // v0.75: the cores come back to the Reserve in the next Refresh Step
    run: async (c, a) => { const m = takeFromVoid(c.p, a.n); c.p.trashCores.n += m; log(`${CARDS[c.src.id].name}: ${m} core${m === 1 ? '' : 's'} move from the Void to the Trash.`); } },
  CORE_OR_COUNTER: { chk: a => a.n === 1, txt: () => '+1 core to this Nexus, or +1 counter instead',
    run: async c => {
      let counter;
      if (c.p.cpu) counter = c.p.count < 5;
      else { const v = await ask({ title: `✨ ${CARDS[c.src.id].name}`, html: 'Neo-Core Charge: choose what you get.', buttons: [{ label: '+1 core to this Nexus', cls: 'primary', value: 'core' }, { label: '+1 counter', cls: 'primary', value: 'counter' }] }, c.p.key); counter = v === 'counter'; }
      if (counter) await FX_ACTIONS.COUNTER.run(c, { n: 1 }); else await FX_ACTIONS.CORE_TO_SELF.run(c, { n: 1 });
    } }
});

/* This part loads after 02k, whose load-time pass wraps every action's cands() with the immunity
   filter (trash-safe cards, opposing cards unaffected by this effect). Run it again so the entries
   defined here get the same wrapper; it is idempotent. */
wrapImmunity(Object.values(FX_ACTIONS));
