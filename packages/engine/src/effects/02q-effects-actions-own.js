/* ---- FX_ACTIONS, part 2 of 5 (v0.106.0 split of the old 516-line 02b-effects-actions.js) ----
   Your own board: draw, counters, tokens, symbols, BP, cores, refresh, set-as-Mirage and self-deploy.
   Object.assign keeps the original entry order. Only the entries that 02m and 02p capture at
   load time must load before those parts, which is why the targeting actions stay in 02b;
   every other entry here is read from inside a function.
   ------------------------------------------------------------------------------------ */
function voidCore(p, f) { takeFromVoid(p, 1); coreEv(p, 'core', 'void', f.uid); f.cores++; return true; }      // PF1 (pro-player report 2026-11-12): '+N core' / Core Charge cores come from the Void
Object.assign(FX_ACTIONS, {
  /* v619 SRC_DRAW_PLUS (STATIC, to own, match): "your <name>'s effect draws +1 card" (plain DRAW n only) */
  DRAW: { chk: a => ((Number.isInteger(a.n) && a.n >= 1 && a.n <= 7) || a.perOppHand === true) && (a.perOppHand == null || (a.perOppHand === true && a.per == null && a.dbl == null)) && (a.per == null || perOk(a.per)) && (a.dbl == null || (Number.isInteger(a.dbl) && a.dbl >= 0 && a.dbl <= 5 && a.per == null)) && (a.oppNoNexus == null || a.oppNoNexus === true) && (a.plusOppRemoved == null || (a.plusOppRemoved === true && a.perOppHand === true)), txt: a => a.perOppHand ? `draw a card for each card in the opposing Hand${a.plusOppRemoved ? '/Removed Zone' : ''}` : a.dbl != null ? `draw ${a.n} card${a.n === 1 ? '' : 's'} (${a.n * 2} if your Hand is ${a.dbl} or less)` : a.per ? `draw ${a.n} card${a.n === 1 ? '' : 's'} for each of your matching Spirits/Nexuses` : `draw ${a.n} card${a.n === 1 ? '' : 's'}`,      // v137 per: "For each Spirit with X you control, draw a card"
    run: async (c, a) => { const q0 = G.evQ ? G.evQ.length : 0, k = draw(c.p, a.perOppHand ? c.opp.hand.length + (a.plusOppRemoved ? c.opp.removed.length : 0) : a.per ? a.n * perCount(c.p, a.per, c.opp) : a.dbl != null && c.p.hand.length <= a.dbl ? a.n * 2 : a.n + (flagActive(c.p, 'SRC_DRAW_PLUS', c.src) ? 1 : 0)); log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); if (a.oppNoNexus && G.evQ) G.evQ.slice(q0).forEach(ev => { ev.noNexus = true; }); } },      // v613 oppNoNexus: "the opponent can't activate Nexus effects via this draw"
  DRAW_UNTIL: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10, txt: a => `draw until your Hand is ${a.n}`,      // v0.185 "draw until your Hand is three"
    run: async (c, a) => { const k = c.p.hand.length < a.n ? draw(c.p, a.n - c.p.hand.length) : 0; log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); } },
  COUNTER: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7 && (a.max == null || (Number.isInteger(a.max) && a.max >= 1 && a.max <= 30)) && (a.perVoidSent == null || (Number.isInteger(a.perVoidSent) && a.perVoidSent >= 1 && a.perVoidSent <= 5)) && (a.opp == null || a.opp === true), txt: a => `${a.opp ? 'the opposing ' : ''}counter +${a.n}${a.perVoidSent ? ' for every ' + a.perVoidSent + ' cores sent' : ''}${a.max ? ' (max ' + a.max + ' counters)' : ''}`,      // v607 perVoidSent: "for every N cores sent (by NEXUS_CORES_TO_VOID before it), your counter +n"
    run: async (c, a) => {
      const n0 = a.perVoidSent ? a.n * Math.floor((c.ctx.voidSent || 0) / a.perVoidSent) : a.n; if (!n0) { c.ctx.did = false; return; }
      const q = a.opp ? c.opp : c.p, n = a.max != null ? Math.max(0, Math.min(n0, a.max - q.count)) : n0;      // v686 opp: "the opponent's counter +n"
      if (!n) { c.ctx.did = false; log(`${CARDS[c.src.id].name}: the counter is already at its maximum.`); return; }
      takeFromVoid(q, n); q.count += n; log(`${CARDS[c.src.id].name}: ${a.opp ? poss(q) + ' ' : ''}counter +${n}.`); await counterBurst(q); await fireFx(q, 'COUNTER_UP', null, { by: c.src });      // official: Count Area cores come from the Void
    } },
  /* v0.35 Tokens: "send out (up to) N of your <Token>" — no cost, cores for Lv1 from the Field/Reserve, not a summon; ask:true = "you can" inside the effect */
  SEND_TOKEN: { chk: a => typeof a.token === 'string' && /^[A-Z0-9-]{3,30}$/.test(a.token) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && (a.ask == null || typeof a.ask === 'boolean'),
    txt: a => `${a.ask ? 'you can ' : ''}send out ${a.n === 1 ? 'one' : 'up to ' + a.n} of your "${CARDS[a.token] ? CARDS[a.token].name : a.token}" Token${a.n === 1 ? '' : 's'}`,
    can: (c, a) => canSendToken(c.p, a.token),
    run: async (c, a) => {
      if (!canSendToken(c.p, a.token)) { c.ctx.did = false; return; }
      let want = a.n;
      if (!c.p.cpu && (a.ask || a.n > 1)) {
        const buttons = [];
        for (let k = a.n; k >= 1; k--) buttons.push({ label: `Send out ${k}`, cls: 'primary', value: k });
        if (a.ask) buttons.push({ label: 'Skip', cls: 'cancel', value: 0 });
        want = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `Send out "${esc(CARDS[a.token].name)}" Token${a.n === 1 ? '' : 's'}? (${c.p.tokens[a.token]} left in your Token supply)`, buttons }, c.p.key);
      }
      let k = 0; for (let j = 0; j < (want || 0); j++) if (sendToken(c.p, a.token)) k++;
      c.ctx.did = k > 0;
    } },
  /* "during this battle, this Spirit gains N extra symbol(s)" (cleared when the battle ends) */
  SYMBOL_PLUS: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5, txt: a => `during this battle, this Spirit gains ${a.n} extra symbol${a.n === 1 ? '' : 's'}`,
    can: c => c.p.spirits.includes(c.src) && !!G.attacker,
    run: async (c, a) => { c.src.symBattle = (c.src.symBattle || 0) + a.n; log(`${CARDS[c.src.id].name} gains ${a.n} extra symbol${a.n === 1 ? '' : 's'} during this battle.`); } },
  BP_PLUS: { chk: a => Number.isInteger(a.n) && a.n >= 1000 && (a.perCrushed == null || (a.perCrushed === 'spirit' && (a.to || 'self') === 'self' && a.per == null && a.perReserve == null)) && ['self', 'attacker', 'own'].includes(a.to || 'self') && (a.pick == null || ((a.to || 'self') === 'own' && Number.isInteger(a.pick) && a.pick >= 1 && a.pick <= 3)) && (a.per == null || perOk(a.per)) && (a.live == null || (a.live === true && a.per != null && !a.battle)) && (a.perReserve == null || (a.perReserve === true && a.per == null && (a.to || 'self') === 'self')) && (a.pickPerLegacy == null || (a.pickPerLegacy === true && a.pick >= 1)) && (a.battle == null || a.battle === true || ((a.battle === 'attacking' || a.battle === 'blocking') && a.to === 'own' && a.pick == null)),      // v195 pickPerLegacy: "for each EX Symbol banished via this Legacy, target +1 Spirits"
    txt: a => `${a.to === 'own' ? 'your matching Spirits' : a.to === 'attacker' ? 'the attacking Spirit' : 'this Spirit'} gain +${a.n} BP${a.per ? ' for each matching card you control' : ''} this ${a.battle === true ? 'battle' : 'turn'}`,
    run: async (c, a) => {
      let L = (a.to || 'self') === 'self' ? [c.src] : a.to === 'attacker' ? (c.ctx.attacker ? [c.ctx.attacker] : []) : c.p.spirits.filter(s => fxMatch(CARDS[s.id], a.match, s) && (!a.battle || a.battle === true || s === (a.battle === 'attacking' ? G.attacker : G.blocker)) && !notForUlt(c.src, s, c.spiritOnly));      // v302 battle: only your Spirit currently attacking / blocking
      const pickN = (a.pick || 0) + (a.pickPerLegacy ? (c.src.legacyN || 0) : 0);      // v195
      if (pickN && L.length > pickN) { const ch = []; while (ch.length < pickN) { const t = await fxPickTarget(c, L.filter(x => !ch.includes(x)), `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap up to ${pickN} of your Spirits (${ch.length} chosen) for +${a.n} BP.`); if (!t) break; ch.push(t); } L = ch; }      // v0.196 pick: "target up to N Spirits you control"
      if (a.live) { for (const s of a.to === 'own' && !pickN ? [null] : L) liveBpAdd(c, a, s); return; }
      const n = a.perCrushed ? a.n * (c.ctx.crushed || []).filter(x => ['Spirit', 'Ultimate', 'Token Spirit'].includes(CARDS[x.id].type)).length : a.perReserve ? a.n * c.p.reserve.n : a.per ? a.n * perCount(c.p, a.per, c.opp) : a.n;     // v0.72 per: counted when it resolves; v0.195 perReserve: cores in your Reserve
      if (n && a.to === 'own' && !pickN && !a.battle) turnAll(c, c.p.key, { bp: n }, { match: a.match });      // FAQ BP Q3: Spirits arriving later this turn get it too
      if (n) for (const s of L) { if (a.battle === true) addBattleBp(s, n); else s.bpMod = (s.bpMod || 0) + n; log(`${CARDS[s.id].name} gets +${n} BP.`); log(`Effect · ${CARDS[c.src.id].name}: ${CARDS[s.id].name} +${n} BP this ${a.battle === true ? 'battle' : 'turn'}${a.if ? ' (condition met)' : ''}`); }
    } },
  CORE_TO_SELF: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7, txt: a => `+${a.n} core to this card`,
    can: () => true,
    run: async (c, a) => { let k = 0; for (let j = 0; j < a.n; j++) if (voidCore(c.p, c.src)) k++; if (k) log(`${CARDS[c.src.id].name} gets +${k} core${k === 1 ? '' : 's'}.`); } },
  REFRESH_SPIRIT: { chk: a => (a.orUnder == null || (a.orUnder === true && !!a.match)) && (a.subject == null || (a.subject === true && a.match == null && a.self == null && a.other == null && a.perBp == null && a.perN == null)) && (a.match == null || hasMatch(a.match)) && (a.self == null || (a.self === true && a.match == null)) && (a.noAttack == null || a.noAttack === true || (a.noAttack === 'unbraved' && a.all === true)) && (a.n == null || a.n === 1) && (a.other == null || (a.other === true && a.self == null)) && (a.sameCostAttacker == null || a.sameCostAttacker === true) && (a.perBp == null || (Number.isInteger(a.perBp) && a.perBp >= 10000 && a.perBp <= 50000 && a.perBp % 1000 === 0 && a.self == null)) && (a.perN == null || (Number.isInteger(a.perN) && a.perN >= 1 && a.perN <= 4 && a.per != null && perOk(a.per) && a.self == null && a.bp == null && a.noAttack == null)) && (a.per == null || a.perN != null) && (a.count == null || (Number.isInteger(a.count) && a.count >= 2 && a.count <= 4 && a.self == null && a.perN == null && a.perBp == null)) && (a.all == null || (a.all === true && a.self == null && a.count == null && a.perN == null && a.perBp == null && a.bp == null)) && (a.both == null || (a.both === true && a.all === true)) && (a.drawGe == null || (Number.isInteger(a.drawGe) && a.drawGe >= 2 && a.drawGe <= 5 && a.all === true && a.both == null)) && (a.bp == null || (a.bp && Number.isInteger(a.bp.n) && a.bp.n >= 1000 && a.bp.n <= 5000 && a.bp.n % 1000 === 0 && (a.bp.oppAttackStep == null || a.bp.oppAttackStep === true))) && (a.sameFamily == null || (a.sameFamily === true && a.count != null && a.match == null)),      // v0.233 sameFamily: "Target a family. Refresh N of your Spirits in it"; v0.195 bp {n, oppAttackStep}: "refresh it, and during this turn it gains +n BP" (only in the opposing Attack Step with oppAttackStep); v193 sameCostAttacker: "with the same cost as that Spirit"; v195 perBp: "for every N BP this Spirit has"
    txt: a => `refresh one of your ${a.match ? 'matching ' : ''}Spirits`,
    cands: (c, a) => c.p.spirits.filter(s => s.exhausted && (!a || !a.subject || s === c.ctx.subject) && (!a || !a.self || s === c.src) && (!a || !a.other || s !== c.src) && (!a || !a.match || fxMatch(CARDS[s.id], a.match, s) || (a.orUnder && (s.under || []).some(u => fxMatch(CARDS[u.id], a.match)))) && (!a || !a.sameCostAttacker || (G.attacker && ccost(CARDS[G.attacker.id], G.attacker) === ccost(CARDS[s.id], s)))),
    can: (c, a) => FX_ACTIONS.REFRESH_SPIRIT.cands(c, a).length > 0 || (a && a.both && c.opp.spirits.some(s => s.exhausted && fxMatch(CARDS[s.id], a.match, s))),
    run: async (c, a) => {
      if (a.all) {      // v307 "Refresh all <match> Spirits" (both: either player's)
        const sides = a.both ? [c.p, c.opp] : [c.p]; let n = 0;
        for (const pl of sides) for (const t of pl.spirits.filter(s => s.exhausted && spiritReach(pl, s, c) && (!a.match || fxMatch(CARDS[s.id], a.match, s)))) { refreshOne(t); n++; log(`${CARDS[t.id].name} is refreshed.`); if (a.noAttack && !(a.noAttack === 'unbraved' && t.brave)) t.noAtkTurn = G.turnNo; await fireFx(pl, 'REFRESHED', t, {}); }      // v382 noAttack with all: "the Spirits refreshed by this effect can't attack this turn"
        if (a.drawGe && n >= a.drawGe) await FX_ACTIONS.DRAW.run(c, { do: 'DRAW', n: 1 });      // v311 "when N or more Spirits are refreshed by this effect, draw a card"
        if (!n) c.ctx.did = false; return;
      }
      if (a.perBp) { for (let i = Math.floor(bpOf(c.src) / a.perBp); i > 0; i--) { const L = FX_ACTIONS.REFRESH_SPIRIT.cands(c, a); if (!L.length) break; const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your exhausted Spirits to refresh (glowing).`); if (!t) break; refreshOne(t); log(`${CARDS[t.id].name} is refreshed.`); await fireFx(ownerOf(t) || c.p, 'REFRESHED', t, {}); } return; }      // v195 perBp: "for every 10000 BP this Spirit has, target a Cost 6 or less Spirit you control"
      if (a.perN) { for (let i = Math.floor(perCount(c.p, a.per, c.opp) / a.perN); i > 0; i--) { const L = FX_ACTIONS.REFRESH_SPIRIT.cands(c, a); if (!L.length) break; const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your exhausted Spirits to refresh (glowing).`); if (!t) break; refreshOne(t); log(`${CARDS[t.id].name} is refreshed.`); await fireFx(ownerOf(t) || c.p, 'REFRESHED', t, {}); } return; }      // v139 "For every N <per> you control, target one ... Refresh them."
      let fams = null; const famsOf = s => CARDS[s.id].families || [];      // sameFamily: every pick shares one family with the picks before it (= the targeted family)
      for (let k = a.count || 1; k > 0; k--) {      // v251 count (Charge: "refresh +1 bodies")
        const L = FX_ACTIONS.REFRESH_SPIRIT.cands(c, a).filter(s => !a.sameFamily || famsOf(s).some(f => !fams || fams.includes(f))), t = (a.self || a.subject) ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your exhausted Spirits to refresh (glowing).`);
        if (!t) break; c.ctx.picked = t; refreshOne(t); log(`${CARDS[t.id].name} is refreshed.`); if (a.sameFamily) fams = famsOf(t).filter(f => !fams || fams.includes(f)); await fireFx(ownerOf(t) || c.p, 'REFRESHED', t, {});
        if (a.noAttack) { t.noAtkTurn = G.turnNo; log(`${CARDS[t.id].name} can't attack this turn.`); }      // v97 "Refresh it. Then, during this turn, it can't attack."
        if (a.bp && (!a.bp.oppAttackStep || (G.step === 5 && G.active !== c.p.key))) { t.bpMod = (t.bpMod || 0) + a.bp.n; log(`${CARDS[t.id].name} gains +${a.bp.n} BP this turn.`); }
      }
    } },
  REFRESH_NEXUS: { chk: () => true, txt: () => 'refresh one of your Nexuses',
    cands: c => c.p.nexus.filter(n => n.exhausted),
    can: c => FX_ACTIONS.REFRESH_NEXUS.cands(c).length > 0,
    run: async c => {
      const t = await fxPickTarget(c, FX_ACTIONS.REFRESH_NEXUS.cands(c), `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your exhausted Nexuses to refresh (glowing).`);
      if (!t) return; refreshOne(t); log(`${CARDS[t.id].name} is refreshed.`); await fireFx(ownerOf(t) || c.p, 'REFRESHED', t, {});
    } },
  /* v0.33 effects of a card that is not on the field: revealed from the deck, or in the Hand */
  RETURN_TRASH: { chk: a => !!a.match && hasMatch(a.match) && (a.all == null || a.all === true) && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 6 && a.all == null)) && (a.diffName == null || a.diffName === true) && (a.milled == null || a.milled === true) && (a.toTop == null || a.toTop === true) && (a.toBottom == null || (a.toBottom === true && a.n != null && a.toTop == null && a.handIfAtk == null)) && (a.handIfAtk == null || (a.handIfAtk >= 2 && a.handIfAtk <= 5 && a.toTop === true)) && (a.from == null || (a.from === 'removed' && a.toTop == null && a.toBottom == null && a.milled == null)),      // PF5.5 from 'removed': "return a <match> card from your Removed Zone to the Hand" (BS51-040, BSC44-RV001, BS39-039)      // v0.168: any match shape (colour, cost, keyword), not only a name or family
    txt: a => `return a matching ${a.anyType ? 'card' : 'Spirit'} from your ${a.from === 'removed' ? 'Removed Zone' : 'Trash'} to your Hand`,
    cands: (c, a) => (a.from === 'removed' ? c.p.removed : c.p.trash).filter(t => (a.anyType || (a.match && (a.match.type || a.match.typeAny)) || CARDS[t.id].type === 'Spirit') && fxMatch(CARDS[t.id], a.match) && !(a.diffName && nameOf(t) === nameOf(c.src)) && (!a.milled || (c.ctx.milled || []).includes(t))),      // v0.196 milled: only cards the earlier MILL sent to the Trash; v0.195 diffName: "besides <this card's name>" / "a different name to this Spirit's"
    can: (c, a) => FX_ACTIONS.RETURN_TRASH.cands(c, a).length >= (a.toBottom ? a.n : 1),      // v692 "by returning two cards to the deckbottom" needs both
    run: async (c, a) => {
      const L = FX_ACTIONS.RETURN_TRASH.cands(c, a); if (!L.length) return;
      if (a.n) { let got = 0; const pool = L.slice(); while (got < a.n && pool.length) { const t = c.p.cpu ? pool.shift() : (await fxPickTarget(c, pool, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap a card to return to the Hand (${got + 1}/${a.n}).`)); if (!t) break; removeFrom(pool, t); removeFrom(a.from === 'removed' ? c.p.removed : c.p.trash, t); if (a.toBottom) c.p.deck.push(t); else c.p.hand.push(t); got++; }      // v270 toBottom: "return N cards from your Trash to the deckbottom" (order = pick order)
       if (!got) { c.ctx.did = false; return; } log(`${CARDS[c.src.id].name}: ${got} matching card${got === 1 ? '' : 's'} return to the ${a.toBottom ? 'deckbottom' : 'Hand'}.`); io.view({ type: 'board' }); return; }
      if (a.all) { for (const x of L.slice()) { removeFrom(a.from === 'removed' ? c.p.removed : c.p.trash, x); c.p.hand.push(x); } log(`${CARDS[c.src.id].name}: ${L.length} matching card${L.length === 1 ? '' : 's'} return to the Hand.`); io.view({ type: 'board' }); return; }
      let t;
      if (c.p.cpu) t = L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0];
      else {
        const ids = Array.from(new Set(L.map(x => x.id)));
        const id = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, wide: true, html: `Choose a card to return from your ${a.from === 'removed' ? 'Removed Zone' : 'Trash'} to your Hand.`, cards: cardIds(ids), buttons: ids.map(i => ({ label: CARDS[i].name, value: i })) }, c.p.key);
        t = L.find(x => x.id === id) || L[0];
      }
      removeFrom(a.from === 'removed' ? c.p.removed : c.p.trash, t);
      if (a.toTop && !(a.handIfAtk && (c.p.attacksThisTurn || 0) >= a.handIfAtk)) { c.p.deck.unshift(t); c.ctx.returned = t; log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} returns from the Trash to the decktop.`); return; }      // v173 toTop / handIfAtk ("return it to the decktop; if you've attacked N or more times this turn, to the Hand instead")
      c.p.hand.push(t); c.ctx.returned = t; handUp(c.p, 1); log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} returns from the ${a.from === 'removed' ? 'Removed Zone' : 'Trash'} to the Hand.`);
    } },
  /* v192 "return that card to the Hand": the card of the trigger's ctx.subject (the Magic card just used, or the ally just destroyed) */
  RETURN_SUBJECT: { chk: a => Object.keys(a).every(k => ['do', 'if', 'to'].includes(k)) && (a.to == null || a.to === 'hand'),
    txt: () => 'return that card to the Hand',
    can: c => !!c.ctx && !!c.ctx.subject && (c.p.trash.includes(c.ctx.subject) || c.p.standby.includes(c.ctx.subject)),
    run: async c => {
      const s = c.ctx && c.ctx.subject;
      if (!s || (!removeFrom(c.p.trash, s) && !removeFrom(c.p.standby, s))) { c.ctx.did = false; return; }
      c.p.hand.push(s); handUp(c.p, 1); c.ctx.returned = s; log(`${CARDS[c.src.id].name}: ${CARDS[s.id].name} returns to the Hand.`);
    } },
  /* v0.185 (schema 69) HAND_RECYCLE {perOppHand?, drawIfAll?: {match, n}}: "Return all your Hand to the deckbottom (any order; kept in Hand order). When one or more cards are returned, draw a card for each card in the opposing Hand" / "If all the cards returned have <X>, draw N cards" */
  HAND_RECYCLE: { chk: a => Object.keys(a).every(k => ['do', 'if', 'perOppHand', 'drawIfAll'].includes(k)) && (a.perOppHand === true) !== !!a.drawIfAll
      && (!a.drawIfAll || (!!a.drawIfAll.match && hasMatch(a.drawIfAll.match) && Number.isInteger(a.drawIfAll.n) && a.drawIfAll.n >= 1 && a.drawIfAll.n <= 5)),
    txt: () => 'return all your Hand to the deckbottom, then draw',
    run: async (c, a) => {
      const L = c.p.hand.splice(0); if (L.length) handLess(c.p.hand); const opp = G.p[other(c.p.key)].hand.length; c.ctx.did = L.length > 0; if (!L.length) return;
      for (const t of L) c.p.deck.push(t);
      log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'returns' : 'return'} ${L.length} card${L.length === 1 ? '' : 's'} from the Hand to the deckbottom.`);
      const n = a.perOppHand ? opp : L.every(t => fxMatch(CARDS[t.id], a.drawIfAll.match)) ? a.drawIfAll.n : 0;
      if (n) { const k = draw(c.p, n); log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(c.p, k); }
    } },
  /* v0.185 (schema 66) DEPLOY_TRASH {match}: "Target a <X> Nexus card in your Trash. Deploy it without paying the cost." (Nexus only) */
  DEPLOY_TRASH: { chk: a => !!a.match && hasMatch(a.match) && (a.all == null || a.all === true) && Object.keys(a).every(k => ['do', 'match', 'all', 'if', 'ownNexusLe'].includes(k)) && (a.ownNexusLe == null || (Number.isInteger(a.ownNexusLe) && a.ownNexusLe >= 0 && a.ownNexusLe <= 2)),      // v442 ownNexusLe: "if you control two or less Grandwalker Nexuses" (counted when it resolves)
    txt: a => a.ownNexusLe != null ? `if you control ${a.ownNexusLe} or fewer Grandwalker Nexuses, deploy a matching Nexus card from your Trash without paying the cost` : a.all ? 'deploy every matching Nexus card from your Trash without paying the cost' : 'deploy a matching Nexus card from your Trash without paying the cost',
    cands: (c, a) => a.ownNexusLe != null && gwNexusCount(c.p) > a.ownNexusLe ? [] : c.p.trash.filter(t => CARDS[t.id].type === (a.match.type === 'Spirit' ? 'Spirit' : 'Nexus') && fxMatch(CARDS[t.id], a.match) && canPlaceFree(c.p, t)),      // v0.199 (schema 149) match.type "Spirit" summons a Spirit instead
    can: (c, a) => FX_ACTIONS.DEPLOY_TRASH.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.DEPLOY_TRASH.cands(c, a); c.ctx.did = false; if (!L.length) return;
      if (a.all) {      // v262 "Deploy every <X> Nexus card from your Trash, without paying the costs"
        for (const t of L.slice()) { if (!c.p.trash.includes(t) || !canPlaceFree(c.p, t)) continue; removeFrom(c.p.trash, t); c.p.hand.push(t); t.thru = true; if (await summonFree(c.p, t)) c.ctx.did = true; else { removeFrom(c.p.hand, t); c.p.trash.push(t); } }
        return;
      }
      let t;
      if (c.p.cpu) t = L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0];
      else {
        const ids = Array.from(new Set(L.map(x => x.id)));
        const id = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, wide: true, html: `Choose a ${a.match.type === 'Spirit' ? 'Spirit to summon' : 'Nexus to deploy'} from your Trash.`, cards: cardIds(ids), buttons: ids.map(i => ({ label: CARDS[i].name, value: i })) }, c.p.key);
        t = L.find(x => x.id === id) || L[0];
      }
      removeFrom(c.p.trash, t); c.p.hand.push(t);
      if (await summonFree(c.p, t)) c.ctx.did = true; else { removeFrom(c.p.hand, t); c.p.trash.push(t); }
    } },
  /* v166 REVEAL_SUMMON {n, count, match, diffName?}: "reveal n cards from your decktop. Among them, summon up to `count` matching Spirit cards without paying the cost (diffName: a name different from this Spirit's). Return the rest to the deckbottom" (house reading: in revealed order) */
  REVEAL_SUMMON: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 6 && Number.isInteger(a.count) && a.count >= 1 && a.count <= 3 && hasMatch(a.match) && (a.diffName == null || a.diffName === true) && (a.rest == null || a.rest === 'trash') && Object.keys(a).every(k => ['do', 'n', 'count', 'match', 'diffName', 'if', 'rest'].includes(k)),      // v628 rest:'trash': "Discard any remaining cards"
    txt: a => `reveal ${a.n} cards from your decktop, summon up to ${a.count} matching Spirit without paying the cost, ${a.rest ? 'discard' : 'return'} the rest${a.rest ? '' : ' to the deckbottom'}`,
    can: c => c.p.deck.length > 0,
    run: async (c, a) => {
      const nm = _pn(c), top = c.p.deck.splice(0, Math.min(a.n, c.p.deck.length)); c.p.revealed = top; c.ctx.did = false;
      log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'reveals' : 'reveal'} ${top.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' });
      await revealedFx(c.p);
      for (let j = 0; j < a.count; j++) {
        const L = c.p.revealed.filter(x => CARDS[x.id].type === 'Spirit' && fxMatch(CARDS[x.id], a.match) && !(a.diffName && nameOf(x) === nameOf(c.src)) && canPlaceFree(c.p, x)); if (!L.length) break;
        const t = await chooseCard(c, L, `✨ ${nm}`, 'Choose a revealed Spirit to summon.', true); if (!t) break;
        removeFrom(c.p.revealed, t); c.p.hand.push(t); c.p.deckSum = t;
        const put = await summonFree(c.p, t); c.p.revealed = top; if (put) c.ctx.did = true; else { removeFrom(c.p.hand, t); c.p.revealed.push(t); break; }
      }
      const rest = c.p.revealed.splice(0); for (const x of rest) (a.rest ? c.p.trash : c.p.deck).push(x);
      if (rest.length) log(`${nm}: ${rest.length} card${rest.length === 1 ? '' : 's'} ${a.rest ? 'discarded' : 'returned to the deckbottom'}.`);
    } },
  /* v167 LIFE_HIT_NEXUS {costLe}: "during this turn, when [the Spirit picked just before] reduces the opposing Life, target an opposing Cost N or less Nexus. Destroy it" (flag read in 08-battle after an unblocked hit) */
  LIFE_HIT_NEXUS: { chk: a => Number.isInteger(a.costLe) && a.costLe >= 1 && a.costLe <= 15 && Object.keys(a).every(k => ['do', 'costLe', 'if'].includes(k)),
    txt: a => `during this turn, when that Spirit reduces the opposing Life, destroy an opposing Cost ${a.costLe} or less Nexus`,
    can: c => !!c.ctx.picked && c.p.spirits.includes(c.ctx.picked),
    run: async (c, a) => { const t = c.ctx.picked; if (!t || !c.p.spirits.includes(t)) { c.ctx.did = false; return; } t.lifeHitNexus = { turn: G.turnNo, costLe: a.costLe }; log(`${CARDS[t.id].name}: when it reduces the opposing Life this turn, an opposing Cost ${a.costLe} or less Nexus is destroyed.`); } },
  MIRAGE_SET: { chk: () => true, txt: () => 'set this card as a Mirage without paying the cost',
    can: c => !!CARDS[c.src.id].mirage && (c.p.revealed.includes(c.src) || c.p.hand.includes(c.src)),
    run: async c => { if (!FX_ACTIONS.MIRAGE_SET.can(c)) { c.ctx.did = false; return; } await setMirageFree(c.p, c.src); } },
  DEPLOY_SELF: { chk: a => a.fromTrash == null || a.fromTrash === true, txt: () => 'summon/deploy this card without paying the cost',
    can: (c, a) => (c.p.revealed.includes(c.src) || c.p.hand.includes(c.src) || (a && a.fromTrash === true && c.p.trash.includes(c.src))) && canPlaceFree(c.p, c.src),
    run: async (c, a) => {
      if (!FX_ACTIONS.DEPLOY_SELF.can(c, a)) { c.ctx.did = false; return; }
      removeFrom(c.p.revealed, c.src); await summonFree(c.p, c.src); c.ctx.did = fieldList(c.p).includes(c.src);
    } },
  /* v195 "send up to N cores from this Spirit to one of your matching Spirits" (another Spirit; the source may be depleted) */
  CORE_TO_ALLY: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && hasMatch(a.match) && (a.upto == null || a.upto === true),
    txt: a => `send up to ${a.n} core${a.n === 1 ? '' : 's'} from this Spirit to one of your matching Spirits`,
    cands: (c, a) => c.p.spirits.filter(s => s !== c.src && fxMatch(CARDS[s.id], a.match)),
    can: (c, a) => c.p.spirits.includes(c.src) && c.src.cores > 0 && FX_ACTIONS.CORE_TO_ALLY.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.CORE_TO_ALLY.cands(c, a); if (!L.length || !c.p.spirits.includes(c.src) || c.src.cores < 1) { c.ctx.did = false; return; }
      const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to receive the cores (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      const m = Math.min(a.n, c.src.cores); coreEvN(c.p, c.src.uid, t.uid, m, false); c.src.cores -= m; t.cores += m;
      log(`${CARDS[c.src.id].name}: ${m} core${m === 1 ? '' : 's'} move to ${CARDS[t.id].name}.`); checkDepletion(c.p); io.view({ type: 'board' });
    } },
  /* reveal n cards, add one matching card to the Hand, the rest go to the Trash or the bottom of the Deck (v0.33, e.g. Rainydle) */
  CORE_TO_NEXUS: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7 && hasMatch(a.match) && (a.perDestroyedCost == null || (a.perDestroyedCost === true && Number.isInteger(a.max) && a.max >= 1 && a.max <= 30)), txt: a => `+${a.n} core to one of your matching Nexuses`,
    cands: (c, a) => c.p.nexus.filter(x => fxMatch(CARDS[x.id], a.match)),
    can: (c, a) => FX_ACTIONS.CORE_TO_NEXUS.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.CORE_TO_NEXUS.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Nexus that receives +${a.n} core (glowing).`); let k = 0;
      const total = a.perDestroyedCost ? Math.min(c.ctx.destroyedCost || 0, a.max) : a.n;          // v0.37: +1 core per cost of the Spirit destroyed by the previous action
      for (let j = 0; j < total; j++) if (voidCore(c.p, t)) k++;
      c.ctx.did = k > 0; if (k) log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} gets +${k} core${k === 1 ? '' : 's'}.`);
    } }
});

/* v154 NEXUS_AS_SPIRIT: "(send a core to) one of your Nexuses; during this step it doesn't activate its Nexus effects and is treated as a Spirit with LV1 5000 BP, LV2 7000 BP". The Nexus moves into p.spirits with i.asSpirit until the step ends (revertNexusSpirits in setStep). {self?, match?, sendCore?: 'reserve'|'src', battle?: until the battle ends}.
   v660 sendCore 'reserve' = "send one or more cores from your Field/Reserve": you choose how many; the CPU sends enough for LV2 when the Reserve has them */
FX_ACTIONS.NEXUS_AS_SPIRIT = {
  chk: a => (a.self == null || a.self === true) && (a.match == null || hasMatch(a.match)) && (a.sendCore == null || a.sendCore === 'reserve' || a.sendCore === 'src') && (a.self === true || !!a.match) && (a.battle == null || a.battle === true) && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 3)),      // v214 n: up to N
  txt: a => `${a.sendCore ? 'send a core to ' : ''}${a.self ? 'this Nexus' : 'one of your Nexuses'}; this step it is treated as a Spirit with LV1 5000 BP, LV2 7000 BP`,
  cands: (c, a) => a.self ? c.p.nexus.filter(x => x === c.src) : c.p.nexus.filter(x => fxMatch(CARDS[x.id], a.match, x)),      // v189 match.coresGe "with one or more core on it"
  can: (c, a) => FX_ACTIONS.NEXUS_AS_SPIRIT.cands(c, a).length > 0 && (a.sendCore !== 'reserve' || FX_ACTIONS.NEXUS_AS_SPIRIT.room(c.p) > 0) && (a.sendCore !== 'src' || (c.p.spirits.includes(c.src) && c.src.cores > 0)),
  room: (p, t) => p.reserve.n + (p.reserve.soul ? 1 : 0) + fieldList(p).reduce((n, f) => n + (f === t || isGW(f) ? 0 : Math.max(0, Math.min(spare(f), f.cores))), 0),
  send: async (c, t) => {
    const P = c.p, room = FX_ACTIONS.NEXUS_AS_SPIRIT.room(P, t), L = CARDS[t.id].levels, lv2 = L[1] ? L[1].cores - t.cores - (t.soul ? 1 : 0) : 0, cap = Math.min(room, Math.max(1, lv2, 5));
    if (cap < 1) return false;
    let n = lv2 > 1 && P.reserve.n >= lv2 ? lv2 : 1;
    if (!P.cpu) n = cap < 2 ? 1 : await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, html: `How many cores to send to ${esc(CARDS[t.id].name)}?${lv2 > 0 ? ` ${lv2} more for LV2 (7000 BP).` : ''}`, buttons: Array.from({ length: cap }, (_, j) => ({ label: String(j + 1), cls: j ? 'blue' : 'primary', value: j + 1 })) }, P.key) || 1;
    const got = takeCores(P, n, t.uid); t.cores += got.n; if (got.soul) t.soul = true;
    checkDepletion(P); return got.n > 0 || got.soul;
  },
  run: async (c, a) => {
    const N = a.n || 1, done = [];
    for (let j = 0; j < N; j++) {
      const L = FX_ACTIONS.NEXUS_AS_SPIRIT.cands(c, a).filter(x => !done.includes(x)); if (!L.length) break;
      const t = L.length === 1 ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Nexus that is treated as a Spirit this step (glowing).`);
      if (!t) break;
      if (a.sendCore === 'reserve') { if (!(await FX_ACTIONS.NEXUS_AS_SPIRIT.send(c, t))) break; }
      else if (a.sendCore === 'src') { if (!(c.src.cores > 0)) break; c.src.cores--; t.cores++; }
      c.p.nexus.splice(c.p.nexus.indexOf(t), 1); c.p.spirits.push(t); t.asSpirit = true; if (a.battle) t.asBattle = true; done.push(t);
      log(`${CARDS[t.id].name} is treated as a Spirit this step.`);
    }
    c.ctx.did = done.length > 0;
  } };

/* v0.169 REFRESH_SPIRIT n (1-3): "Target up to two <X> you control. Refresh them." (each pick is a still-exhausted matching Spirit); all: "Refresh all your <X> Spirits." */
(() => {
  const R = FX_ACTIONS.REFRESH_SPIRIT, rChk = R.chk, rTxt = R.txt, rRun = R.run;
  R.chk = a => (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 10)) && (a.all == null || a.all === true) && (!(a.all && a.n != null)) && rChk(a);
  R.txt = a => a.all ? `refresh all your ${a.match ? 'matching ' : ''}Spirits` : a.n > 1 ? `refresh up to ${a.n} of your ${a.match ? 'matching ' : ''}Spirits` : rTxt(a);
  R.run = async (c, a) => {
    if (a.all) return rRun(c, a);
    if (!(a.n > 1)) return rRun(c, a);
    let k = 0;
    for (let j = 0; j < a.n; j++) {
      const L = R.cands(c, a); if (!L.length) break;
      const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap an exhausted Spirit to refresh (${j + 1}/${a.n}, glowing).`);
      if (!t) break; refreshOne(t); k++; log(`${CARDS[t.id].name} is refreshed.`); if (a.noAttack) t.noAtkTurn = G.turnNo; await fireFx(ownerOf(t) || c.p, 'REFRESHED', t, {});
    }
    if (!k) c.ctx.did = false;
  };
})();
/* v0.200 EXHAUST_OWN {match}: "You can target one of your <X> Spirits. Exhaust it." (ctx.did = false when none; "If you've done so, ..." reads prev) */
FX_ACTIONS.EXHAUST_OWN = {
  chk: a => a.match != null && hasMatch(a.match) && Object.keys(a).every(k => k === 'do' || k === 'match' || k === 'if'),
  txt: () => 'exhaust one of your matching Spirits',
  cands: (c, a) => c.p.spirits.filter(s => !s.exhausted && fxMatch(CARDS[s.id], a.match)),
  can: (c, a) => FX_ACTIONS.EXHAUST_OWN.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.EXHAUST_OWN.cands(c, a), t = L.length && smartRev8(c.p) ? L.slice().sort((x, y) => bpOf(x) - bpOf(y))[0] : L.length ? await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap one of your Spirits to exhaust.`) : null;
    if (!t) { c.ctx.did = false; return; }
    t.exhausted = true; log(`${CARDS[t.id].name} is exhausted.`); await exhaustedFx(c.p, c.src, [t]);
  } };
/* This part loads after 02k, whose load-time pass wraps every action's cands() with the immunity
   filter (trash-safe cards, opposing cards unaffected by this effect). Run it again so the entries
   defined here get the same wrapper; it is idempotent. */
wrapImmunity(Object.values(FX_ACTIONS));
