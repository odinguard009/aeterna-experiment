const DESTROY_LIMITS = ['bpLe', 'bpLeAttacker', 'costLe', 'costIs', 'costLeSelf', 'coresLe', 'symbolsLe'];      // limits that add up with `match` / `ultimate`
const FX_ACTIONS = {
  BOUNCE_OPP: { chk: a => ['hand', 'deckBottom', 'deckTop'].includes(a.to) && (a.match == null || hasMatch(a.match)) && ['spirit', 'any', 'nexus'].includes(a.kind) && (a.lv == null || (Array.isArray(a.lv) && a.lv.length > 0 && a.lv.every(x => Number.isInteger(x) && x >= 1 && x <= 6))) && (a.ultLv == null || (Array.isArray(a.ultLv) && a.ultLv.length > 0 && a.ultLv.every(x => Number.isInteger(x) && x >= 1 && x <= 6))) && (a.notColor == null || typeof a.notColor === 'string') && (a.costLeSubject == null || a.costLeSubject === true) && (a.exhaustedOnly == null || a.exhaustedOnly === true) && (a.ignoreImmune == null || a.ignoreImmune === true) && (a.eachCore == null || a.eachCore === true) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30)) && (a.bpLe == null || (Number.isInteger(a.bpLe) && a.bpLe >= 1000 && a.bpLe <= 100000)) && (a.n == null || (Number.isInteger(a.n) && a.n >= 2 && a.n <= 3)) && (a.upTo == null || (a.upTo === true && a.n != null)) && (a.spiritCore == null || (a.spiritCore === true && a.kind === 'any' && a.n == null)) && (a.nexusSymbol == null || (COLORS.includes(a.nexusSymbol) && a.kind === 'any' && a.n == null)) && (a.bpPer == null || (a.bpLe != null && Number.isInteger(a.bpPer.n) && (typeof a.bpPer.keyword === 'string' || perOk(a.bpPer.per)))) && (a.bpLeSelf == null || (a.bpLeSelf === true && a.bpLe == null)) && (a.symbolsGe == null || (Number.isInteger(a.symbolsGe) && a.symbolsGe >= 1 && a.symbolsGe <= 5)) && (a.all == null || (a.all === true && a.n == null && a.upTo == null)) && (a.costPerCounter == null || (a.costPerCounter === 1 && a.costLe != null)) && (a.blockedOnly == null || (a.blockedOnly === true && a.kind === 'spirit' && a.n == null && a.all == null)),      // v269 blockedOnly: "the Spirit this Spirit blocks" (only the attacker of the block)
         // v239 "return every N BP or less Spirit"      // v234 "BP equal or inferior to this Spirit's"      // v0.197 spiritCore / nexusSymbol (Gigantocheires); v0.195 bpLe ("3000 BP or less") and n ("Target two opposing ...": exactly n distinct targets)
    txt: a => `return ${a.n || 'an'} opposing ${a.lv ? 'LV' + a.lv.join('/') + ' ' : ''}${a.ultLv ? '(Ultimates: LV' + a.ultLv.join('/') + ') ' : ''}${a.kind === 'any' ? 'Spirit/Nexus' : a.kind === 'nexus' ? 'Nexus' : 'Spirit'}${a.costLeSubject ? ' with cost equal or inferior to the attacking card' : ''}${a.costLe != null ? ' with cost ' + a.costLe + ' or less' : ''}${a.bpLe != null ? ' with ' + a.bpLe + ' BP or less' : ''}${a.bpLeSelf ? ' with BP equal or inferior to this Spirit\'s' : ''} to the ${a.to === 'hand' ? 'Hand' : 'bottom of the Deck'}${a.all ? ' (every matching Spirit)' : ''}`,
    cands: (c, a) => {
      const sub = c.ctx.subject || c.ctx.attacker, lim = a.costLeSubject ? (sub ? ccost(CARDS[sub.id], sub) : -1) : null;
      return (a.kind === 'any' ? c.opp.spirits.concat(c.opp.nexus) : a.kind === 'nexus' ? c.opp.nexus : c.opp.spirits).filter(t => (lim == null || ccost(CARDS[t.id], t) <= lim) && (a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe + (a.costPerCounter ? c.p.count : 0)) && (a.bpLe == null || (a.kind === 'any' && c.opp.nexus.includes(t)) || bpOf(t) <= a.bpLe + (a.bpPer ? bpPerN(c, a.bpPer) : 0)) && (a.bpLeSelf == null || bpOf(t) <= bpOf(c.src)) && (a.symbolsGe == null || csymbols(CARDS[t.id], t) >= a.symbolsGe) && (a.ultLv && CARDS[t.id].type === 'Ultimate' ? a.ultLv.includes(lvNo(t)) : (!a.lv || a.lv.includes(lvNo(t)))) && (!a.notColor || !ccolors(CARDS[t.id], t).includes(a.notColor)) && (!a.exhaustedOnly || t.exhausted) && (!a.blockedOnly || t === c.ctx.attacker) && (!a.match || fxMatch(CARDS[t.id], a.match, t)) && !flagActive(c.opp, 'NO_RETURN', t, (e, h) => !pierced(c.opp, h)) && (a.ignoreImmune === true || !fxImmune(c.opp, t)));
    },
    can: (c, a) => FX_ACTIONS.BOUNCE_OPP.cands(c, a).length > 0,      // "two opposing Spirits" with one there: that one (official Q&A BS06-094, BS10-062: an effect is carried out as far as possible)
    run: async (c, a) => {
      if (!FX_ACTIONS.BOUNCE_OPP.cands(c, a).length) { c.ctx.did = false; return; }
      const got = [];
      if (a.all) {
        const all = FX_ACTIONS.BOUNCE_OPP.cands(c, a);
        if (!all.length) { c.ctx.did = false; return; }
        for (const t of all) bounceCard(c.opp, t, a.to);      // releases the cores to the Reserve (a raw hand.push left them on the card)
        io.view({ type: 'board' });
        return;
      }
      for (let j = 0; j < (a.n || 1); j++) {
        const rest = FX_ACTIONS.BOUNCE_OPP.cands(c, a).filter(x => !got.includes(x));
        if (!rest.length) break;
        if (a.upTo && ( (c.p.cpu === false && j > 0 && !await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, html: 'Return another one?', buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'blue', value: false }] }, c.p.key)))) break;
        const t = await fxPickTarget(c, rest, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing card to return${a.n ? ` (${j + 1}/${a.n})` : ''} (glowing).`);
        if (!t) { c.ctx.did = false; return; }
        got.push(t);
      }
      c.ctx.bouncedN = got.length;
      for (const t of got) {
        const nx = c.opp.nexus.includes(t); bounceCard(c.opp, t, a.to);
        if (a.eachCore && !fieldList(c.opp).includes(t) && c.p.spirits.length) { const v = { do: 'VOID_TO_CARD', n: 1, to: 'anySpirit' }; if (actCan(c, v)) await actRun(c, v); }      // "for each target returned, a core from the Void to one of your Spirits"
        if (!nx && a.spiritCore && c.p.spirits.includes(c.src) && takeFromVoid(c.p, 1)) { c.src.cores += 1; log(`${CARDS[c.src.id].name}: a core moves from the Void to this Spirit.`); }
        if (nx && a.nexusSymbol) { if (!c.src.symTurn || c.src.symTurn.turn !== G.turnNo) c.src.symTurn = { turn: G.turnNo, cols: [] }; c.src.symTurn.cols.push(a.nexusSymbol); log(`${CARDS[c.src.id].name}: gets an extra ${cap(a.nexusSymbol)} symbol.`); }
      }
      checkDepletion(c.opp);
    } },
  DESTROY: { chk: a => (a.noTR == null || (a.noTR === true && a.nexus === true)) && (a.all == null || (a.all === true && !a.nexus)) && (a.nexus === true || a.ultimate === true || a.match != null || a.bpRank != null || a.costLeSubj === true || a.bpLe != null || a.bpLeAttacker === true || a.symbolsLe != null || a.bpLeReturned === true || a.familyInOppTrash === true || a.costLe != null || a.costIs != null || a.costLeSelf === true || a.costLeDiscarded === true || a.costRank != null || (Array.isArray(a.keywords) && a.keywords.length > 0 && a.keywords.length <= 8 && a.keywords.every(k => typeof k === 'string' && /^[A-Za-z ]{3,20}$/.test(k))) || (Number.isInteger(a.coresLe) && a.coresLe >= 0 && a.coresLe <= 10)) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30)) && (a.costRank == null || ['lowest', 'highest'].includes(a.costRank)) && (a.bpRank == null || (['lowest', 'highest'].includes(a.bpRank) && !a.nexus && !a.all)) && (a.costBoost == null || (a.costBoost && Number.isInteger(a.costBoost.counterGe) && Number.isInteger(a.costBoost.n) && a.costBoost.n > 0)) && (a.bpLe == null || (Number.isInteger(a.bpLe) && a.bpLe >= 0)) && (a.symbolsLe == null || Number.isInteger(a.symbolsLe)) && (a.thenDraw == null || (Number.isInteger(a.thenDraw) && a.thenDraw >= 1 && a.thenDraw <= 3)) && (a.lifeBoost == null || (a.lifeBoost && Number.isInteger(a.lifeBoost.le) && Number.isInteger(a.lifeBoost.n) && a.lifeBoost.n > 0)) && (a.noFx == null || a.noFx === true) && (a.ultimate == null || (a.ultimate === true && !a.nexus && !a.all)) && (a.n == null || (Number.isInteger(a.n) && a.n >= 2 && a.n <= 4 && !a.all && !a.nexus)) && (a.bpPer == null || (a.bpLe != null && a.bpPer && (typeof a.bpPer.family === 'string' ? a.bpPer.keyword == null && (a.bpPer.other == null || a.bpPer.other === true) : /^[A-Za-z ]{3,20}$/.test(a.bpPer.keyword)) && Number.isInteger(a.bpPer.n) && a.bpPer.n > 0 && a.bpPer.n <= 3000)) && (a.bpCounter == null || (a.bpLe != null && Number.isInteger(a.bpCounter) && a.bpCounter > 0 && a.bpCounter <= 3000)) && (a.costPerOppTrash == null || (Number.isInteger(a.costPerOppTrash.n) && a.costPerOppTrash.n >= 1 && Number.isInteger(a.costPerOppTrash.add) && a.costPerOppTrash.add >= 1 && a.costLe != null)) && (a.costPerOwn == null || ((a.costPerOwn === true || hasMatch(a.costPerOwn)) && a.costLe != null)) && (a.ownNexusBump == null || (a.ownNexusBump === true && a.costLe != null)) && (a.ignoreImmune == null || (a.ignoreImmune === true && (a.costLe != null || a.coresLe != null))),
    txt: a => a.ultimate ? 'destroy an opposing Ultimate' : a.keywords ? `destroy ${a.all ? 'every' : '1'} opposing Spirit/Ultimate with ${a.keywords.join('/')}` : a.all ? 'destroy every opposing Spirit/Ultimate with ' + (a.coresLe != null ? a.coresLe + ' core(s) or less on it' : a.bpLe + ' BP or less') + (a.thenDraw ? ', then draw ' + a.thenDraw : '') + (a.noFx ? "; the effects of the destroyed targets can't activate" : '') : (a.coresLe != null ? `destroy 1 opposing Spirit/Ultimate with ${a.coresLe} core${a.coresLe === 1 ? '' : 's'} or less on it` : a.nexus ? 'destroy 1 opposing Nexus' : a.costRank ? `destroy 1 opposing Spirit/Ultimate with the ${a.costRank} cost` : (a.costLe != null || a.costLeSelf || a.costLeDiscarded) ? `destroy 1 opposing Spirit/Ultimate with ${a.costLe != null ? 'cost ' + a.costLe + ' or less' : a.costLeSelf ? 'a cost equal or inferior to this Spirit' : 'a cost equal or inferior to the discarded card'}${a.costBoost ? ' (+' + a.costBoost.n + ' with ' + a.costBoost.counterGe + ' counters or more)' : ''}` : `destroy 1 opposing Spirit${a.bpLe != null ? ' with ' + a.bpLe + ' BP or less' + (a.lifeBoost ? ' (+' + a.lifeBoost.n + ' if your Life is ' + a.lifeBoost.le + ' or less)' : '') : a.symbolsLe != null ? ' with ' + a.symbolsLe + ' symbol(s) or less' : a.bpLeReturned ? ' with BP equal or inferior to the LV1 BP of the returned card' : a.familyInOppTrash ? ' with the same family as a card in the opposing Trash' : ' with BP equal or inferior to the attacker'}${a.thenDraw ? ', then draw ' + a.thenDraw : ''}`) + (a.noFx ? "; the effects of the destroyed target can't activate" : ''),
    cands: (c, a) => {
      if ((a.match || a.ultimate) && !a.nexus && DESTROY_LIMITS.some(k => a[k] != null && a[k] !== false)) {      // "an opposing 3000 BP or less Spirit with X": the other limit holds too (audit 2026-12)
        const rest = Object.assign({}, a); delete rest.match; delete rest.ultimate;
        return FX_ACTIONS.DESTROY.cands(c, rest).filter(s => (!a.ultimate || CARDS[s.id].type === 'Ultimate') && (!a.match || fxMatch(CARDS[s.id], a.match, s)));
      }
      if (a.match && !a.nexus) return c.opp.spirits.filter(s => !fxImmune(c.opp, s) && fxMatch(CARDS[s.id], a.match, s));
      if (a.bpRank) { const all = c.opp.spirits.filter(s => !fxImmune(c.opp, s, c)); if (!all.length) return []; const bs = all.map(bpOf), m = a.bpRank === 'lowest' ? Math.min(...bs) : Math.max(...bs); return all.filter(s => bpOf(s) === m); }      // v388 "the opposing Spirit/Ultimate with the lowest BP"
      if (a.ultimate) return c.opp.spirits.filter(s => !fxImmune(c.opp, s) && CARDS[s.id].type === 'Ultimate');      // v237 "destroy an opposing Ultimate"
      if (a.nexus) return c.opp.nexus.filter(n => (c.ctx.noPrevent || !fxImmune(c.opp, n)) && (a.costLe == null || ccost(CARDS[n.id], n) <= a.costLe) && (!a.match || fxMatch(CARDS[n.id], a.match, n)) && !(a.noTR && CARDS[n.id].trueRelease && lvNo(n) >= 2));      // v0.196 noTR: "a Nexus that isn't during True Release"
      if (a.costIs != null) return c.opp.spirits.filter(s => !fxImmune(c.opp, s) && ccost(CARDS[s.id], s) === a.costIs);      // v174 costIs: "Cost N Spirit" exactly
      if (a.costRank || a.costLe != null || a.costLeSelf || a.costLeDiscarded) {                    // v0.37 cost based destruction ("Cost Destruction effect")
        const all = c.opp.spirits.filter(s => a.ignoreImmune === true || !fxImmune(c.opp, s, c));      // v589 ignoreImmune: "this effect can't be prevented by opposing effects"
        if (a.costRank) { if (!all.length) return []; const cs = all.map(s => ccost(CARDS[s.id], s)), m = a.costRank === 'lowest' ? Math.min(...cs) : Math.max(...cs); return all.filter(s => ccost(CARDS[s.id], s) === m); }
        const base = a.costLe != null ? a.costLe : a.costLeSelf ? ccost(CARDS[c.src.id], c.src) : (c.ctx.discardedCost == null ? -1 : c.ctx.discardedCost);
        if (base < 0) return [];
        const lim = base + (a.costPerCounter ? a.costPerCounter * c.p.count : 0) + (a.costPerOppTrash ? a.costPerOppTrash.add * Math.floor(c.opp.trash.length / a.costPerOppTrash.n) : 0) + (a.costBoost && c.p.count >= a.costBoost.counterGe ? a.costBoost.n : 0) + costDestroyBonus(c.p, c.src) + (a.costPerOwn ? (a.costPerOwn === true ? c.p.spirits.length + c.p.nexus.length : c.p.spirits.filter(x => fxMatch(CARDS[x.id], a.costPerOwn, x)).length) : 0) + (a.ownNexusBump && c.p.nexus.length ? Math.max(...c.p.nexus.map(n => ccost(CARDS[n.id], n))) : 0);      // v208 ownNexusBump: a destroyed own Nexus raises the limit by its cost      // v0.195 costPerOwn: "for each Spirit/Nexus you control, the target cost gets +1"
        return all.filter(s => ccost(CARDS[s.id], s, a.noBraveCost) <= lim);
      }
      if (a.coresLe != null) return c.opp.spirits.filter(s => (a.ignoreImmune === true || !fxImmune(c.opp, s)) && totalCores(s) <= a.coresLe);      // v0.39 (Purple): "with N cores or less on it"
      let lim = null;
      if (a.bpLeReturned) { const r = c.ctx.returned, k = r && CARDS[r.id]; lim = k && k.type === 'Spirit' ? k.levels[0].bp : -1; }
      const fams = a.familyInOppTrash ? new Set([].concat(...c.opp.trash.map(t => CARDS[t.id].families || []))) : null;
      const bpLim = a.bpLe == null ? null : a.bpLe + (a.lifeBoost && c.p.life <= a.lifeBoost.le ? a.lifeBoost.n : 0) + (a.bpPer ? bpPerN(c, a.bpPer) : 0) + (a.bpCounter ? a.bpCounter * c.p.count : 0);      // v0.195 bpPer: "for each Spirit with Clash you control, the targeting BP gets +1000"
      return c.opp.spirits.filter(s => (bpLim == null || bpOf(s) <= bpLim) && (a.symbolsLe == null || csymbols(CARDS[s.id], s) <= a.symbolsLe) && (!a.bpLeAttacker || (c.ctx.attacker && bpOf(s) <= bpOf(c.ctx.attacker)))
        && (lim == null || bpOf(s) <= lim) && (!fams || (CARDS[s.id].families || []).some(f => fams.has(f))) && (!a.keywords || a.keywords.some(k => cardHasKeyword(CARDS[s.id], k))));      // v0.181 "with Clash/Windstorm"
    },
    can: (c, a) => FX_ACTIONS.DESTROY.cands(c, a).length > 0,
    run: async (c, a) => {
      if (a.ownNexusBump && c.p.nexus.length) {      // v208 "you can target one of your Nexuses. Destroy it. For each cost of the Nexus destroyed, the target cost increases by +1"
        const base = a.costLe, miss = c.opp.spirits.filter(s => ccost(CARDS[s.id], s) > base);
        const pick = c.p.nexus.slice().sort((x, y) => ccost(CARDS[x.id], x) - ccost(CARDS[y.id], y)).find(n => miss.some(m => ccost(CARDS[m.id], m) <= base + ccost(CARDS[n.id], n)));
        if (pick) { const bump = CARDS[pick.id].cost; log(`${_pn(c)}: ${poss(c.p)} ${CARDS[pick.id].name} is destroyed; the target cost goes up by ${bump}.`); removeNexus(c.p, pick, 'destroyed'); return FX_ACTIONS.DESTROY.run(c, Object.assign({}, a, { costLe: base + bump, ownNexusBump: false })); }
      }
      if (a.all) {      // v0.75 "Destroy every / all opposing <bound> Spirits": every candidate at once
        const L = FX_ACTIONS.DESTROY.cands(c, a).slice(); if (!L.length) { c.ctx.did = false; return; }
        const noFx = a.noFx || (!!a.noFxIf && fxIf(c.p, c.opp, a.noFxIf, {}));
        let hit = 0; for (const t of L) { if (noFx) t.noFx = true; if (removeSpirit(c.opp, t, 'destroyed', true) !== 'safe') hit++; }
        if (!hit && G.cpuRev >= 9) c.ctx.did = false;
        checkDepletion(c.opp); c.ctx.destroyedN = L.length;
        if (a.thenDraw && (c.ctx.did !== false || G.cpuRev < 9)) { const k = draw(c.p, a.thenDraw); log(`${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
        return;
      }
      if (a.n) {      // v0.195 "Target two opposing ... Spirits. Destroy them": up to n distinct targets (fewer when fewer qualify)
        const got = [];
        for (let j = 0; j < a.n; j++) { if (a.upTo && j > 0 && (!FX_ACTIONS.DESTROY.cands(c, a).some(x => !got.includes(x)) || !await fxMore(c))) break; const t = await fxPickTarget(c, FX_ACTIONS.DESTROY.cands(c, a).filter(x => !got.includes(x)), `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit to destroy (${j + 1}/${a.n}, glowing).`); if (!t) break; got.push(t); }
        if (!got.length) { c.ctx.did = false; return; }
        c.ctx.destroyedN = got.length;
        const noFxG = a.noFx || (!!a.noFxIf && fxIf(c.p, c.opp, a.noFxIf, {}));
        let hit = 0; for (const t of got) { if (noFxG) t.noFx = true; c.ctx.destroyedCost = CARDS[t.id].cost; if (removeSpirit(c.opp, t, 'destroyed', true) !== 'safe') hit++; }
        if (!hit && G.cpuRev >= 9) c.ctx.did = false;
        checkDepletion(c.opp);
        if (a.thenDraw && (c.ctx.did !== false || G.cpuRev < 9)) { const k = draw(c.p, a.thenDraw); log(`${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
        return;
      }
      const t = await fxPickTarget(c, FX_ACTIONS.DESTROY.cands(c, a), c.burst ? `💥 <b>Choose a target</b><br>Tap the opposing ${a.nexus ? 'Nexus' : 'Spirit'} to destroy (glowing).` : `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing ${a.nexus ? 'Nexus' : 'Spirit'} to destroy (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      if (a.noFx || (!!a.noFxIf && fxIf(c.p, c.opp, a.noFxIf, {}))) t.noFx = true;
      if (!a.nexus) c.ctx.destroyedCost = ccost(CARDS[t.id], t);
      const dBp = a.nexus ? null : bpOf(t); c.ctx.destroyedBp = null;
      if (a.nexus) { removeNexus(c.opp, t, 'destroyed'); if (c.opp.nexus.includes(t)) c.ctx.did = false; } else { if (removeSpirit(c.opp, t, 'destroyed', true) === 'safe') c.ctx.did = false; if (!c.opp.spirits.includes(t)) c.ctx.destroyedBp = dBp; checkDepletion(c.opp); }
      if (a.thenDraw && (c.ctx.did !== false || G.cpuRev < 9)) { const k = draw(c.p, a.thenDraw); log(`${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
    } },
  REFRESH: { chk: a => !a || a.oncePerTurn == null || a.oncePerTurn === true, txt: a => 'refresh this card' + (a && a.oncePerTurn ? ' (once per turn)' : ''), can: (c, a) => c.src.exhausted && !(a && a.oncePerTurn && c.src.refOnce === G.turnNo),      // v669 oncePerTurn: the refresh alone is limited, the rest of the effect is not
    run: async (c, a) => { if (a && a.oncePerTurn) { if (c.src.refOnce === G.turnNo) { c.ctx.did = false; return; } c.src.refOnce = G.turnNo; } refreshOne(c.src); log(`${CARDS[c.src.id].name} is refreshed.`); await fireFx(ownerOf(c.src) || c.p, 'REFRESHED', c.src, {}); } },      // v211
  /* v0.195 "You can exhaust this Spirit. If you've done so, ..." (optional effect; the next action reads prev) */
  EXHAUST_SELF: { chk: () => true, txt: () => 'exhaust this Spirit', can: c => (c.p.spirits.includes(c.src) || c.p.nexus.includes(c.src)) && !c.src.exhausted,      // v0.197 a Nexus can exhaust itself (Red Stella Stage)
    run: async c => { c.src.exhausted = true; log(`${CARDS[c.src.id].name} is exhausted.`); await exhaustedFx(c.p, c.src, [c.src]); } },
  ASSAULT: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7, txt: a => `refresh this Spirit by exhausting one of your Nexuses (up to ${a.n} per turn)`,      // v0.185 {{Assault|N}}
    can: c => c.src.exhausted && c.p.nexus.some(x => !x.exhausted),
    run: async (c, a) => {
      const s = c.src, used = s.assaultT === G.turnNo ? s.assaultN : 0, L = c.p.nexus.filter(x => !x.exhausted);
      if (!s.exhausted || used >= a.n || !L.length) { c.ctx.did = false; return; }
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[s.id].name)}</b><br>Tap one of your Nexuses to exhaust.`);
      if (!t) { c.ctx.did = false; return; }
      t.exhausted = true; refreshOne(s); s.assaultT = G.turnNo; s.assaultN = used + 1;
      log(`${CARDS[s.id].name} is refreshed (Assault, exhausting ${CARDS[t.id].name}).`);
    } },
  SUMMON_HAND: { chk: a => hasMatch(a.match) && (a.from == null || ['hand', 'handOrSoul', 'soul', 'trash', 'soulOrTrash', 'handOrTrash', 'under', 'handSoulUnder', 'anyUnder', 'soulOrUnder', 'handOrRemoved', 'removed'].includes(a.from)) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30)) && (a.costPerCounter == null || (Number.isInteger(a.costPerCounter) && a.costPerCounter >= 1 && a.costLe != null)) && (a.pay == null || typeof a.pay === 'boolean') && (a.payN == null || (Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 5 && a.pay === true)) && (a.noFx == null || a.noFx === true) && (a.noTribute == null || (a.noTribute === true && a.pay === true)) && (a.allowBrave == null || (a.allowBrave === true && !a.pay)) && (a.reduceAll == null || (a.reduceAll === true && a.pay === true)) && (a.types == null || (Array.isArray(a.types) && a.types.every(t => ['Spirit', 'Brave', 'Nexus', 'Ultimate'].includes(t)))),
    txt: a => `summon/deploy a matching card${a.costLe != null ? ' with cost ' + a.costLe + ' or less' : ''}${a.costPerCounter ? ' (+1 for every ' + a.costPerCounter + ' of your counters)' : ''} from your ${UNDER_FROM[a.from] ? UNDER_FROM[a.from] : a.from === 'under' ? 'pre-advent cards under this Spirit' : a.from === 'trash' ? 'Trash' : a.from === 'soul' ? 'Soul State' : a.from === 'handOrSoul' ? 'Hand/Soul State' : a.from === 'handOrTrash' ? 'Hand/Trash' : a.from === 'handOrRemoved' ? 'Hand/Removed Zone' : a.from === 'removed' ? 'Removed Zone' : 'Hand'}${a.payN != null ? ` (paying ${a.payN} cost)` : a.pay ? ' (paying its cost)' : ' without paying the cost'}${a.noTribute ? ' without using Tribute' : ''}${a.noFx ? "; its (When Summoned) effects can't activate" : ''}`,
    cands: (c, a) => (UNDER_FROM[a.from] ? underZone(c.p, a.from) : a.from === 'under' ? (c.src && c.src.under) || [] : a.from === 'trash' ? c.p.trash : a.from === 'soul' ? c.p.soulState : a.from === 'soulOrTrash' ? c.p.soulState.concat(c.p.trash) : a.from === 'handOrTrash' ? c.p.hand.concat(c.p.trash) : a.from === 'handOrSoul' ? c.p.hand.concat(c.p.soulState) : a.from === 'handOrRemoved' ? c.p.hand.concat(c.p.removed) : a.from === 'removed' ? (removedLocked(c.p) ? [] : c.p.removed.filter(x => !x.faceDown)) : c.p.hand).filter(h => { const k = CARDS[h.id]; if (a.types && !a.types.includes(k.type)) return false; if (a.noTribute && !k.tribute) return false; if ((a.allowBrave || (a.types && a.types.includes('Brave'))) && k.type === 'Brave') return fxMatch(k, a.match, remInst(h)) && (a.costLe == null || remCost(h) <= a.costLe + (a.costPerCounter ? Math.floor(c.p.count / a.costPerCounter) : 0)) && (a.payN != null ? canPlaceN(c.p, h, a.payN) : canPlaceBraveFree(c.p, h));    // v0.37: a Brave card is summoned as a Spirit
      return (k.type === 'Spirit' || k.type === 'Nexus' || (k.type === 'Ultimate' && !!a.types)) && fxMatch(k, a.match, remInst(h)) && (a.costLe == null || remCost(h) <= a.costLe + (a.costPerCounter ? Math.floor(c.p.count / a.costPerCounter) : 0)) && (a.payN != null ? canPlaceN(c.p, h, a.payN) : a.reduceAll ? canPlaceN(c.p, h, reducedCost(k)) : canPlaceBy(c.p, h, a.pay, a.noTribute)); }),
    can: (c, a) => FX_ACTIONS.SUMMON_HAND.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.SUMMON_HAND.cands(c, a); if (!L.length) { c.ctx.did = false; return; }      // v570: "when you've done so" (prev) must read false when nothing was summoned
      let t;
      if (c.p.cpu) t = L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0];
      else {
        const ids = Array.from(new Set(L.map(x => x.id)));
        const id = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, wide: true, html: (a.pay ? 'Choose a card to summon/deploy (you pay its cost).' : 'Choose a card to summon/deploy without paying the cost.'), cards: cardIds(ids), buttons: ids.map(i => ({ label: CARDS[i].name, value: i })) }, c.p.key);
        t = L.find(x => x.id === id) || L[0];
      }
      if (UNDER_FROM[a.from]) for (const f of c.p.spirits) removeFrom(f.under || [], t); if (a.from === 'under') removeFrom(c.src.under, t); if (a.from === 'handOrRemoved' || a.from === 'removed') t.remPay = removeFrom(c.p.removed, t);      // v596 the pre-advent card leaves the stack
      const shaman = a.from === 'trash' && (cardHasKeyword(CARDS[c.src.id], 'Shamanism') || /\{\{Shaman\|/.test(CARDS[c.src.id].text || ''));      // v201 "summoned via Shamanism"
      await summonBy(c.p, t, a.pay, Object.assign({ noFx: a.noFx, noTribute: a.noTribute }, shaman ? { viaShaman: true } : {}, a.payN != null ? { costN: a.payN } : {}, a.reduceAll ? { costN: reducedCost(CARDS[t.id]) } : {})); delete t.remPay;      // v540 reduceAll: "treating all reduction symbols as fulfilled"
      c.ctx.picked = t;      // v0.254 pickedFamily: "when this effect summons any <family> card"
    } },
  VOID_TO_CARD: { chk: a => (a.other == null || (a.other === true && ['anySpirit', 'anyCard'].includes(a.to))) && (a.perCrushed != null ? (a.perCrushed === true && a.to === 'self' && a.n === 1 && Object.keys(a).every(k => ['do', 'if', 'n', 'to', 'perCrushed'].includes(k))) : a.perMatchSpirit != null ? (a.to === 'self' && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && hasMatch(a.perMatchSpirit) && Object.keys(a).every(k => ['do', 'if', 'n', 'to', 'perMatchSpirit'].includes(k))) : (Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && ['self', 'anySpirit', 'anyNexus', 'anyCard', 'eachSpirit', 'eachNexus', 'subject'].includes(a.to) && (a.match == null || (a.to !== 'self' && hasMatch(a.match))) && (a.perLegacy == null || (a.perLegacy === true && a.to === 'anyNexus')) && ((a.perNexus == null && a.perOtherSpirit == null && a.perLv == null) || (a.to === 'self' && [a.perNexus, a.perOtherSpirit, a.perLv].filter(v => v === true).length === 1 && [a.perNexus, a.perOtherSpirit, a.perLv].filter(v => v != null).length === 1)))),      // v345 perMatchSpirit (to self): a.n cores per matching Spirit you control, this Spirit included; // v272 perLv (to self): a.n cores per level of this Spirit      // v261 perNexus / perOtherSpirit (to self): a.n cores per Nexus / other Spirit you control
         // v0.196 perLegacy: "for each EX Symbol banished via this Legacy, you can target one of your Nexuses" (up to that many different Nexuses, n core(s) each); v0.74: match = "any of your <colour|family> Spirits"; v0.75: Nexus targets, "each to every <X> you control"
    cands: (c, a) => a.to === 'subject' ? (c.ctx.subject && c.p.spirits.includes(c.ctx.subject) ? [c.ctx.subject] : []) : (a.to === 'anyCard' ? c.p.spirits.concat(c.p.nexus) : /Nexus$/.test(a.to) ? c.p.nexus : c.p.spirits).filter(x => !(a.other && x === c.src) && fxMatch(CARDS[x.id], a.match, x)),      // v706 other: "your other Spirit"; v0.212 anyCard: "a Spirit/Nexus you control"
    txt: a => a.perLv ? 'put cores from the Void to this Spirit equal to its level' : a.perNexus ? 'put a core from the Void to this Spirit for each Nexus you control' : a.perOtherSpirit ? 'put a core from the Void to this Spirit for each other Spirit you control' : a.perOppHandPairs ? 'put a core from the Void to one of your Spirits for every two cards in the opposing Hand' : a.perDistinctSoul ? 'put a core from the Void to one of your Spirits for each differently-named card in Soul State' : `put ${a.n} core${a.n === 1 ? '' : 's'} from the Void ${/^each/.test(a.to) ? 'to each of your ' : 'to '}${a.to === 'self' ? 'this Spirit' : (/^any/.test(a.to) ? 'one of your ' : '') + (a.match ? 'matching ' : '') + (a.to === 'anyCard' ? 'Spirits/Nexuses' : /Nexus$/.test(a.to) ? 'Nexuses' : 'Spirits')}`,
    can: (c, a) => (!a.perLegacy || (c.src.legacyN || 0) > 0) && (!a.perOppHandPairs || c.opp.hand.length >= 2) && (!a.perDistinctSoul || c.p.soulState.length > 0) && (a.to === 'self' ? fieldList(c.p).includes(c.src) : FX_ACTIONS.VOID_TO_CARD.cands(c, a).length > 0),
    run: async (c, a) => {
      if (/^each/.test(a.to)) {      // v0.75: every matching card gets n cores (each one its own)
        const L = FX_ACTIONS.VOID_TO_CARD.cands(c, a); let m = 0;
        for (const t of L) { const k = takeFromVoid(c.p, a.n); t.cores += k; m += k; }
        c.ctx.put = m; if (!m) { c.ctx.did = false; return; }
        log(`${CARDS[c.src.id].name}: ${a.n} core${a.n === 1 ? '' : 's'} from the Void to each of ${L.map(t => CARDS[t.id].name).join(', ')}.`); return;
      }
      if (a.perLegacy) {
        let L = FX_ACTIONS.VOID_TO_CARD.cands(c, a), m = 0;
        for (let i = 0; i < (c.src.legacyN || 0) && L.length; i++) {
          const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap a Nexus that receives a core from the Void (${i + 1}/${c.src.legacyN}).`); if (!t) break;
          const k = takeFromVoid(c.p, a.n); t.cores += k; m += k; L = L.filter(x => x !== t); if (k) log(`${CARDS[c.src.id].name}: ${k} core${k === 1 ? '' : 's'} move from the Void to ${CARDS[t.id].name}.`);
        }
        c.ctx.put = m; if (!m) c.ctx.did = false; return;
      }
      const t = a.to === 'self' ? (fieldList(c.p).includes(c.src) ? c.src : null) : await fxPickTarget(c, FX_ACTIONS.VOID_TO_CARD.cands(c, a), `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the ${/Nexus$/.test(a.to) ? 'Nexus' : 'Spirit'} that receives the core${a.n === 1 ? '' : 's'} from the Void (glowing).`);
      const want = a.perCrushed ? (c.ctx.crushed || []).length : a.perLv ? lvNo(c.src) * a.n : a.perNexus ? c.p.nexus.length * a.n : a.perOtherSpirit ? c.p.spirits.filter(x => x !== c.src).length * a.n : a.perMatchSpirit ? c.p.spirits.filter(x => fxMatch(CARDS[x.id], a.perMatchSpirit, x)).length * a.n : a.perOppHandPairs ? Math.floor(c.opp.hand.length / 2) : a.perDistinctSoul ? new Set(c.p.soulState.map(x => x.id)).size : a.n;
      const m = t ? takeFromVoid(c.p, want) : 0; c.ctx.put = m; if (!m) { c.ctx.did = false; return; }
      t.cores += m; log(`${CARDS[c.src.id].name}: ${m} core${m === 1 ? '' : 's'} move from the Void to ${CARDS[t.id].name}.`);
    } }
};
