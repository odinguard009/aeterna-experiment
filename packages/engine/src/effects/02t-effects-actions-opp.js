/* ---- FX_ACTIONS, part 5 of 5 (v0.106.0 split of the old 516-line 02b-effects-actions.js) ----
   The opponent's side: burst and Magic discard, opposing Life, the block lock, and the by-doing connector.
   Object.assign keeps the original entry order. Only the entries that 02m and 02p capture at
   load time must load before those parts, which is why the targeting actions stay in 02b;
   every other entry here is read from inside a function.
   ------------------------------------------------------------------------------------ */
const dtBoost = (c, a) => !a.boost ? 0 : a.boost.perCounter ? a.boost.perCounter * c.p.count : c.p.count >= a.boost.counterGe ? a.boost.n : 0;      // v472 boost.perCounter: +N per counter (BS63-016)
Object.assign(FX_ACTIONS, {
  /* v212 "Besides this Spirit, target a total of three Spirits you or the opponent controls. Send one core from each of them to the
     Reserve. (The owner chooses which core to send) If depleted, put a core from the Void to this Spirit." */
  CORES_ANY_TO_RESERVE: { chk: a => Number.isInteger(a.total) && a.total >= 2 && a.total <= 4 && (a.excludeSelf == null || a.excludeSelf === true) && (a.thenVoidCore == null || a.thenVoidCore === true) && Object.keys(a).every(k => ['do', 'if', 'total', 'excludeSelf', 'thenVoidCore'].includes(k)),
    txt: a => `send one core each from ${a.total} Spirits you or the opponent controls to the Reserve`,
    cands: (c, a) => c.p.spirits.concat(c.opp.spirits).filter(s => totalCores(s) > 0 && !(a.excludeSelf && s === c.src)),
    can: (c, a) => FX_ACTIONS.CORES_ANY_TO_RESERVE.cands(c, a).length >= a.total,
    run: async (c, a) => {
      const chosen = [];
      for (let j = 0; j < a.total; j++) {
        const L = FX_ACTIONS.CORES_ANY_TO_RESERVE.cands(c, a).filter(s => !chosen.includes(s)); if (!L.length) break;
        const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x) || y.cores - x.cores)[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap a Spirit to send one core to its owner's Reserve (${j + 1}/${a.total}).`);
        if (!t) break; chosen.push(t);
      }
      if (!chosen.length) { c.ctx.did = false; return; }
      let gone = 0;
      for (const t of chosen) {
        const q = c.p.spirits.includes(t) ? c.p : c.opp;
        if (!await takeFx(q, t, 1, 'reserve')) continue;
        log(`${_pn(c)}: one core from ${CARDS[t.id].name} goes to ${poss(q)} Reserve.`);
      }
      checkDepletion(c.p); checkDepletion(c.opp);
      gone = chosen.filter(t => !c.p.spirits.includes(t) && !c.opp.spirits.includes(t)).length;
      if (gone) { log(`${_pn(c)}: ${gone} Spirit${gone === 1 ? ' is' : 's are'} depleted.`); }
      if (a.thenVoidCore && gone && fieldList(c.p).includes(c.src)) {
        const m = takeFromVoid(c.p, 1); c.src.cores += m;
        log(`${_pn(c)}: ${m} core${m === 1 ? '' : 's'} from the Void go to ${CARDS[c.src.id].name}.`);
      }
      io.view({ type: 'board' });
    } } });
Object.assign(FX_ACTIONS, {
  /* v0.183 (schema 38) "Destroy a Nexus" / "Destroy an exhausted Spirit you or the opponent controls": either side is a legal target for a person; the CPU only picks an opposing one (it never destroys its own card) */
  DESTROY_ANY: { chk: a => (a.kind === 'nexus' || (a.kind === 'spirit' && (a.exhaustedOnly === true || Number.isInteger(a.coresLe) || a.costLeSymbol != null || (Number.isInteger(a.bpLe) && a.bpLe >= 1000 && a.bpLe <= 100000)))) && (a.costLeSymbol == null || (a.kind === 'spirit' && a.costLe == null && a.oppOnly === true && ['red', 'purple', 'green', 'white', 'yellow', 'blue'].includes(a.costLeSymbol))) && (a.oppOnly == null || (a.oppOnly === true && a.kind === 'spirit')) && (a.costLe == null || (a.kind === 'spirit' && Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30)) && (a.noTR == null || (a.noTR === true && a.kind === 'nexus')) && (a.braveOnly == null || (a.braveOnly === true && a.kind === 'spirit' && a.oppOnly === true)) && (a.drawIfDone == null || (a.drawIfDone === true && a.kind === 'nexus')) && Object.keys(a).every(k => ['do', 'kind', 'exhaustedOnly', 'coresLe', 'bpLe', 'costLe', 'costLeSymbol', 'oppOnly', 'drawIfOpp', 'noTR', 'drawIfDone', 'braveOnly', 'if'].includes(k)),
    txt: a => a.kind === 'nexus' ? 'destroy 1 ' + (a.noTR ? 'Nexus not in True Release' : 'Nexus') + ' (yours or the opponent\'s)' + (a.drawIfDone ? '; if one is destroyed, draw a card' : '') + (a.drawIfOpp ? '; if it was an opposing Nexus, draw a card' : '') : `destroy 1 ${a.bpLe ? a.bpLe + ' BP or less' : a.coresLe != null ? a.coresLe + ' cores or less' : 'exhausted'} Spirit (yours or the opponent\'s)`,
    cands: (c, a) => (c.p.cpu || a.oppOnly ? [c.opp] : [c.opp, c.p]).flatMap(q => (a.kind === 'nexus' ? q.nexus.filter(x => !a.noTR || !(CARDS[x.id].trueRelease && lvNo(x) >= 2)) : q.spirits.filter(s => !notForUlt(c.src, s, c.spiritOnly) && (!a.exhaustedOnly || s.exhausted) && (a.coresLe == null || totalCores(s) <= a.coresLe) && (!a.braveOnly || s.brave) && (!a.bpLe || bpOf(s) <= a.bpLe) && (a.costLe == null || ccost(CARDS[s.id], s) <= a.costLe) && (a.costLeSymbol == null || ccost(CARDS[s.id], s) <= (symbolsOn(c.p)[a.costLeSymbol] || 0))))),      // v299 costLe; v301 costLeSymbol: cost <= your Field symbols of that colour, oppOnly
    can: (c, a) => FX_ACTIONS.DESTROY_ANY.cands(c, a).length > 0,
    run: async (c, a) => {
      const t = await fxPickTarget(c, FX_ACTIONS.DESTROY_ANY.cands(c, a), `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the ${a.kind === 'nexus' ? 'Nexus' : 'Spirit'} to destroy (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      const q = c.p.nexus.includes(t) || c.p.spirits.includes(t) ? c.p : c.opp;
      if (a.kind === 'nexus') { removeNexus(q, t, 'destroyed'); if ((a.drawIfOpp && q === c.opp) || a.drawIfDone) { const k = draw(c.p, 1); log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'draws' : 'draw'} ${k} card.`); handUp(c.p, k); } } else { removeSpirit(q, t, 'destroyed', q === c.opp); checkDepletion(q); }
    } },
  /* v0.183 (schema 42) "Destroy every N BP / Cost N or less / Cost N Spirit" (opposing:true = "every opposing ..."): otherwise both sides, this Spirit included when it qualifies */
  DESTROY_EVERY: { chk: a => [a.bpLe, a.costLe, a.costIs].filter(x => x != null).length === 1 && (a.bpLe == null || (Number.isInteger(a.bpLe) && a.bpLe >= 1000 && a.bpLe <= 100000)) && [a.costLe, a.costIs].every(x => x == null || (Number.isInteger(x) && x >= 0 && x <= 30))
      && (a.opposing == null || a.opposing === true) && Object.keys(a).every(k => ['do', 'bpLe', 'costLe', 'costIs', 'opposing', 'noBraveCost', 'drawEach', 'match', 'if'].includes(k)) && (a.match == null || hasMatch(a.match)),      // match: "every non-X family Spirit/Ultimate" (with costLe 30 = any cost)
    txt: a => `destroy every ${a.opposing ? 'opposing ' : ''}${a.match ? 'matching ' : ''}${a.bpLe != null ? a.bpLe + ' BP or less' : a.costLe != null ? 'Cost ' + a.costLe + ' or less' : 'Cost ' + a.costIs} Spirit${a.opposing ? '' : ' (both sides)'}`,
    can: () => true,
    run: async (c, a) => {
      const hit = s => a.bpLe != null ? bpOf(s) <= a.bpLe : a.costLe != null ? ccost(CARDS[s.id], s, a.noBraveCost) <= a.costLe : ccost(CARDS[s.id], s, a.noBraveCost) === a.costIs, Q = a.opposing ? [c.opp] : [c.opp, c.p];
      const had = c.p.spirits.concat(c.opp.spirits); for (const q of Q) for (const s of q.spirits.filter(x => hit(x) && (!a.match || fxMatch(CARDS[x.id], a.match, x)) && !ultOutOfReach(q, x, c) && !(q === c.p && notForUlt(c.src, x, c.spiritOnly)))) removeSpirit(q, s, 'destroyed', q === c.opp);      // this walks the field itself, so the Spirit-only rule is applied here
      if (a.drawEach) { const n = had.filter(x => !c.p.spirits.includes(x) && !c.opp.spirits.includes(x)).length; if (n) await FX_ACTIONS.DRAW.run(c, { do: 'DRAW', n }); }
      for (const q of Q) checkDepletion(q);
    } },
  /* v0.183 (schema 45) "Destroy all Nexuses" (both sides) / "every Nexus on the opposing Field" / "every LV1 Nexus" / "all Nexuses with a core on them" */
  DESTROY_NEXUS_ALL: { chk: a => (a.opposing == null || a.opposing === true) && (a.withCore == null || a.withCore === true) && (a.lv == null || [1, 2, 3].includes(a.lv)) && (a.noFx == null || a.noFx === true) && (a.drawEach == null || (a.drawEach === true && a.opposing === true)) && Object.keys(a).every(k => ['do', 'opposing', 'lv', 'withCore', 'drawEach', 'noFx', 'if'].includes(k)),      // v267 drawEach: "for each Nexus destroyed, draw a card"
    txt: a => `destroy every ${a.opposing ? 'opposing ' : ''}${a.lv ? 'LV' + a.lv + ' ' : ''}Nexus${a.withCore ? ' with a core on it' : ''}${a.opposing ? '' : ' (both sides)'}${a.noFx ? "; their effects can't activate" : ''}`,
    can: (c, a) => !a || !a.noFx || c.opp.nexus.some(x => !a.lv || lvNo(x) === a.lv),      // a choice of two effects: the CPU must see that this one does nothing
    run: async (c, a) => {
      let k = 0;
      for (const q of a.opposing ? [c.opp] : [c.opp, c.p]) for (const x of q.nexus.filter(x => (!a.lv || lvNo(x) === a.lv) && (!a.withCore || x.cores > 0))) { if (a.noFx) x.noFx = true; removeNexus(q, x, 'destroyed'); k++; }
      if (a.drawEach && k) draw(c.p, k);
    } },
  /* v0.196 DESTROY_EITHER {two, one} "Target either two opposing <two> BP or less Spirits or an opposing <one> BP or less Spirit. Destroy those": the owner picks the branch when both are possible (the CPU takes two) */
  DESTROY_EITHER: { chk: a => Number.isInteger(a.two) && Number.isInteger(a.one) && a.two < a.one && a.two >= 1000 && a.one <= 12000,
    txt: a => `destroy either two opposing ${a.two} BP or less Spirits or one opposing ${a.one} BP or less Spirit`,
    can: (c, a) => FX_ACTIONS.DESTROY.cands(c, { do: 'DESTROY', bpLe: a.one }).length > 0,
    run: async (c, a) => {
      const D = FX_ACTIONS.DESTROY, two = D.cands(c, { do: 'DESTROY', bpLe: a.two }).length >= 2, one = D.cands(c, { do: 'DESTROY', bpLe: a.one }).length > 0;
      if (!two && !one) { c.ctx.did = false; return; }
      let both = two;
      if (two && one && !c.p.cpu) both = await ask({ title: `✨ ${esc(_nm(c))}`, html: `Destroy two opposing ${a.two} BP or less Spirits, or one ${a.one} BP or less Spirit?`, buttons: [{ label: 'Two', cls: 'primary', value: true }, { label: 'One', cls: 'blue', value: false }] }, c.p.key);
      for (let i = 0; i < (both ? 2 : 1); i++) await D.run(c, { do: 'DESTROY', bpLe: both ? a.two : a.one });
    } },
  /* v0.196 TREAT_LV2 {match} "Target one of your <match> Spirits. During this turn, treat it as LV2" (inst.lv2Turn, read by lvIndex, cleared at the end of the turn) */
  TREAT_LV2: { chk: a => (hasMatch(a.match) || a.self === true || (a.all === true && a.highest === true && (a.match == null || hasMatch(a.match)))) && (a.battle == null || a.battle === true) && (a.highest == null || (a.highest === true && !a.battle && !a.self)),
    txt: a => `target one of your matching Spirits; during this turn, treat it as ${a.highest ? 'its highest level' : 'LV2'}`,
    cands: (c, a) => (a.self ? c.p.spirits.filter(s => s === c.src) : c.p.spirits.filter(s => (a.all && !a.match) || fxMatch(CARDS[s.id], a.match, s))).filter(s => CARDS[s.id].levels.length > 1 && !(a.highest ? s.lvHighTurn : s.lv2Turn)),
    can: (c, a) => FX_ACTIONS.TREAT_LV2.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.TREAT_LV2.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      if (a.all) { turnAll(c, c.p.key, { sets: { lvHighTurn: true } }, { match: a.match }); for (const s of L) s.lvHighTurn = true; io.view({ type: 'board' }); return; }      // v339 "each Spirit you control is treated as its highest LV this turn"
      const t = c.p.cpu || a.self ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap your Spirit to treat as LV2 (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      if (a.highest) t.lvHighTurn = true; else if (a.battle) t.lv2Battle = G.battleNo; else t.lv2Turn = true; io.view({ type: 'board' });
    } },
  /* v205 TREAT_LV1 "Target an opposing attacking Spirit. During this battle, treat it as LV1" (inst.lv1Battle, read by lvIndex) */
  TREAT_LV1: { chk: a => invokeMatchOK(a.match) && (a.attacking == null || a.attacking === true) && (a.turn == null || (a.turn === true && a.attacking == null)) && (a.all == null || (a.all === true && a.turn === true)),      // v333 all: every opposing Spirit
    txt: () => 'target an opposing attacking Spirit; during this battle, treat it as LV1',
    cands: (c, a) => c.opp.spirits.concat(a.turn && a.match && (a.match.typeAny || []).includes('Nexus') ? c.opp.nexus : []).filter(s => (!a.attacking || s === G.attacker) && !(a.turn && s.lv1Turn) && (!a.match || fxMatch(CARDS[s.id], a.match, s))),
    can: (c, a) => FX_ACTIONS.TREAT_LV1.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.TREAT_LV1.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      if (a.all) { turnAll(c, c.opp.key, { sets: { lv1Turn: true } }, { match: a.match }, true); for (const s of L) if (!fxImmune(c.opp, s)) { s.lv1Turn = true; s.lvPlusTurn = 0; } io.view({ type: 'board' }); log('Opposing Spirits are treated as LV1 during this turn.'); return; }
      const t = c.p.cpu ? (L.find(s => s === G.attacker) || L[0]) : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing attacking Spirit to treat as LV1 (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      if (a.turn) { t.lv1Turn = true; t.lvPlusTurn = 0; } else t.lv1Battle = G.battleNo; io.view({ type: 'board' }); log(`${CARDS[t.id].name} is treated as LV1 during this ${a.turn ? 'turn' : 'battle'}.`);
    } },
  /* v196 LIFE_CAP_ONE "Target an opposing <match> Spirit. During this turn, your Life can only be reduced by one by that" (inst.lifeCapTurn, read by 08-battle) */
  LIFE_CAP_ONE: { chk: a => hasMatch(a.match) && (a.symbols == null || (Number.isInteger(a.symbols) && a.symbols >= 1 && a.symbols <= 3)),
    txt: () => 'target an opposing Spirit; during this turn, your Life can only be reduced by one by that Spirit',
    cands: (c, a) => c.opp.spirits.filter(s => fxMatch(CARDS[s.id], a.match, s) && (a.symbols == null || csymbols(CARDS[s.id], s) === a.symbols)),
    can: (c, a) => FX_ACTIONS.LIFE_CAP_ONE.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.LIFE_CAP_ONE.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Spirit whose attack can only take 1 Life (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      t.lifeCapTurn = { turn: G.turnNo, cap: 1 }; io.view({ type: 'board' }); log(`${CARDS[t.id].name}: ${poss(c.opp)} Life can only be reduced by one by it this turn.`);
    } },
  /* v0.181 (schema 30) "By setting a card with Burst effect from your Hand, <next>": sets one (a previous Burst is discarded, setBurst); ctx.did = false when the Hand has none, so the next actions use {"if":{"prev":true}} */
  SET_BURST: { chk: () => true, txt: () => 'set a card with Burst effect from your Hand',
    cands: c => c.p.hand.filter(h => h !== c.src && CARDS[h.id].burst),
    can: c => FX_ACTIONS.SET_BURST.cands(c).length > 0,
    run: async c => {
      const L = FX_ACTIONS.SET_BURST.cands(c); if (!L.length) { c.ctx.did = false; return; }
      const h = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, 'Choose a card with Burst effect from your Hand to set.', false);
      h.burstHold = true; c.heldBurst = h; setBurst(c.p, h, false); io.view({ type: 'board' }); await fireBurstSet(c.p);
    } },
  DISCARD_OPP_BURST: { chk: a => (a.toHand == null || a.toHand === true) && (a.toBottom == null || (a.toBottom === true && !a.toHand)), txt: a => a.toBottom ? 'return the opposing Burst to the deckbottom' : a.toHand ? "return the opposing Burst to the opponent's Hand" : 'discard the opposing Burst',      // v597 toHand
    run: async (c, a) => { const b = c.opp.burst; if (!b || burstSetSafe(c.opp, !(a && (a.toHand || a.toBottom)))) { c.ctx.did = false; return; } if (a && a.toBottom) { c.opp.burst = null; b.mirage = false; c.opp.deck.push(b); log(`${CARDS[c.src.id].name}: the opposing Burst returns to the deckbottom.`); return; } if (a && a.toHand) { c.opp.burst = null; b.mirage = false; c.opp.hand.push(b); log(`${CARDS[c.src.id].name}: the opposing Burst returns to the Hand.`); return; }
      if (await burstOnDiscard(c.opp, b)) return; c.opp.burst = null; b.mirage = false; c.opp.trash.push(b); log(`${CARDS[c.src.id].name}: the opposing Burst is discarded.`); } },
  /* v0.42 "Unless the opponent discards a Magic card from their Hand, <next actions>": the opponent chooses (modal for the human, CPU rule).
     ctx.did = true when the effect goes ahead (no Magic card to discard, or the opponent declines), false when they discarded, so the
     following actions use {"if":{"prev":true}}. {needExhausted:true}: nothing to ask when this card is not exhausted (refresh clauses). */
  OPP_DISCARD_MAGIC_OR: { chk: a => a.needExhausted == null || typeof a.needExhausted === 'boolean',
    txt: () => 'unless the opponent discards a Magic card from their Hand, the following effect applies',
    can: (c, a) => !a.needExhausted || !!c.src.exhausted,
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, o = c.opp, M = o.hand.filter(x => CARDS[x.id].type === 'Magic' && !handSafe(x, o, c));
      if (!M.length) { c.ctx.did = true; return; }
      let d = null;
      if (o.cpu) d = cpuKeepMagicOrPay(o, c, M);
      else {
        const v = await ask({ title: `✨ ${nm}`, peek: true, html: `Discard a Magic card from your Hand to stop this effect?`, buttons: M.map(x => ({ label: `Discard ${CARDS[x.id].name}`, cls: 'primary', value: x.uid })).concat([{ label: 'Do not discard', value: 'no' }]) }, o.key || 'player');   // v0.105.0 (M6 step 1): ask for the owner's seat - the port marks CPU seats by it and the attacking seat may be a CPU
        d = M.find(x => x.uid === v) || null;
      }
      if (!d) { c.ctx.did = true; log(`${nm}: ${who(o)} ${o.cpu ? 'does' : 'do'} not discard a Magic card.`); return; }
      removeFrom(o.hand, d); o.trash.push(d); c.ctx.did = false;
      log(`${nm}: ${who(o)} ${o.cpu ? 'discards' : 'discard'} ${CARDS[d.id].name}, the effect does not apply.`);
      await handDiscardedFx(o, d);
    } },
  /* v0.180 "The opponent discards N card(s) from their Hand": the opponent picks (modal for the human, the CPU throws away the cheapest). */
  OPP_DISCARD: { chk: a => a.downTo != null ? (Number.isInteger(a.downTo) && a.downTo >= 1 && a.downTo <= 5 && a.n == null) : (Number.isInteger(a.n) && a.n >= 1 && a.n <= 3),      // v396 downTo: "discards until only N cards remain"
    txt: a => a.downTo != null ? `the opponent discards cards until ${a.downTo} remain in their Hand` : `the opponent discards ${a.n === 1 ? 'a card' : a.n + ' cards'} from their Hand`,
    can: c => c.opp.hand.length > 0,
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, o = c.opp; let k = 0;
      for (let j = 0, N = a.downTo != null ? Math.max(0, o.hand.length - a.downTo) : a.n; j < N; j++) {
        const L = o.hand.filter(x => !handSafe(x, o, c)); if (!L.length) break;
        let d;
        if (o.cpu) d = L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0];
        else { const v = await ask({ title: `✨ ${nm}`, peek: true, html: 'Choose a card from your Hand to discard.', buttons: L.map(x => ({ label: CARDS[x.id].name, cls: 'primary', value: x.uid })) }, o.key || 'player'); d = L.find(x => x.uid === v) || L[0]; }
        removeFrom(o.hand, d); o.trash.push(d); k++;
        log(`${nm}: ${who(o)} ${o.cpu ? 'discards' : 'discard'} ${CARDS[d.id].name}.`);
        await handDiscardedFx(o, d);
      }
      if (!k) c.ctx.did = false;
      io.view({ type: 'board' });
    } },
  /* "send all cores from an opposing <family> Nexus" (one Nexus), {n, spread:true}: "send n cores from any opposing <family> Nexuses",
     orAllIfLifeLe: "Or, if your Life is X or less, you can send all cores from an opposing <family> Nexus". The Soul Core is never moved by these effects. */
  OPP_LIFE_TO_TRASH: { chk: a => (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 5)) && (a.perBraveNames == null || (typeof a.perBraveNames === 'string' && a.perBraveNames.length > 0)) && (a.n != null || a.perBraveNames != null),
    txt: a => a.perBraveNames ? `for each differently named "${a.perBraveNames}" family Brave you control, send an opposing Life to the Trash` : `send ${a.n} opposing Life to the Trash`,
    count: (c, a) => {
      if (!a.perBraveNames) return a.n;
      const nm = new Set();
      for (const i of fieldList(c.p)) for (const b of [...bravesOf(i), CARDS[i.id].type === 'Brave' ? i : null]) if (b && (CARDS[b.id].families || []).includes(a.perBraveNames)) nm.add(nameOf(b));
      return nm.size;
    },
    can: c => c.opp.life > 0,
    run: async (c, a) => {
      let m = Math.min(FX_ACTIONS.OPP_LIFE_TO_TRASH.count(c, a), c.opp.life); if (!m) { c.ctx.did = false; return; }
      m = await lifeGuardFx(c.opp, m, FX_ACTIONS.OPP_LIFE_TO_TRASH.count(c, a)); if (!m) { c.ctx.did = false; return; }
      await lifeTakeAsk(c.opp, m, 'trash'); log(`${CARDS[c.src.id].name}: ${m} opposing Life ${m === 1 ? 'is' : 'are'} sent to the opposing Trash.`); io.view({ type: 'board' });
      if (c.opp.life <= 0) { win(c.p.key, `${poss(c.opp)} Life reached 0`); return; }
      await maybeBurst(c.opp, 'LIFE_DECREASE', {});
    } },
  /* v0.45 "(Your Attack Step) the opponent can't block" while this card stays on the Field at minLv or higher (Agateram Lv2-3) */
  OPP_NO_BLOCK: { chk: a => a.minLv == null || (Number.isInteger(a.minLv) && a.minLv >= 1 && a.minLv <= 5), txt: () => 'the opponent can\'t block during this Attack Step',
    run: async (c, a) => { c.opp.noBlock = { turn: G.turnNo, uid: c.src.uid, owner: c.p.key, minLv: a.minLv || 1 }; log(`${CARDS[c.src.id].name}: ${who(c.opp)} can't block during this Attack Step.`); io.view({ type: 'board' }); } },
  /* v0.48 Seal (manual p.49): send your Soul Core to your Life (from wherever it is: Trash, Reserve or a card that keeps enough cores) */
  LIFE_TO_RESERVE: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && (a.keepOne == null || a.keepOne === true), txt: a => `send ${a.n} opposing Life to the opposing Reserve${a.keepOne ? ' (never to zero)' : ''}`,      // keepOne: "this effect can't bring the opposing Life to zero"
    can: (c, a) => c.opp.life > (a && a.keepOne ? 1 : 0),
    run: async (c, a) => {
      let m = Math.min(a.n, c.opp.life - (a.keepOne ? 1 : 0)); if (m < 1) { c.ctx.did = false; return; }
      m = await lifeGuardFx(c.opp, m, a.keepOne ? 0 : a.n); if (!m) { c.ctx.did = false; return; }
      await lifeTakeAsk(c.opp, m, 'reserve'); log(`${CARDS[c.src.id].name}: ${m} opposing Life moves to the opposing Reserve.`); io.view({ type: 'board' });
      if (c.opp.life <= 0) { win(c.p.key, `${poss(c.opp)} Life reached 0`); return; }
      await maybeBurst(c.opp, 'LIFE_DECREASE', {});
    } },
  REVEAL_LIFE_RESERVE: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && Array.isArray(a.names) && a.names.length > 0 && a.names.every(x => typeof x === 'string' && x),
    txt: a => `reveal ${a.n} cards from the top of your Deck; for each ${a.names.map(x => `"${x}"`).join('/')}, send an opposing Life to the Reserve; add the revealed cards to the Hand`,
    can: c => c.p.deck.length > 0,
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name, top = c.p.deck.splice(0, Math.min(bombardN(c, a.n), c.p.deck.length)); c.p.revealed = top;
      log(`${nm}: ${who(c.p)} ${c.p.cpu ? 'reveals' : 'reveal'} ${top.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' });
      await revealedFx(c.p);
      const k = c.p.revealed.filter(x => a.match ? fxMatch(CARDS[x.id], a.match, x) : a.names.some(s => nameHas(CARDS[x.id].name + alsoNamed(CARDS[x.id], x), s))).length;
      const got = c.p.revealed.splice(0); for (const x of got) c.p.hand.push(x); if (got.length) { handUp(c.p, got.length); log(`${nm}: ${got.length} revealed card${got.length === 1 ? '' : 's'} added to the Hand.`); }
      c.ctx.did = k > 0; if (a.gwCore && k) await revealGwCore(c, a, k);
      let m = Math.min(k, c.opp.life); if (m) m = await lifeGuardFx(c.opp, m, k); if (!m) { if (a.miss) for (const x of a.miss) await subAct(c, x); await missHeard(c); return; }
      await lifeTakeAsk(c.opp, m, 'reserve'); log(`${nm}: ${m} opposing Life moves to the opposing Reserve.`); io.view({ type: 'board' });
      if (c.opp.life <= 0) { win(c.p.key, `${poss(c.opp)} Life reached 0`); return; }
      await maybeBurst(c.opp, 'LIFE_DECREASE', {});
    } },
  NEXUS_CORES_TO_VOID: { chk: a => typeof a.family === 'string' && a.family.length > 0 && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 10)) && (a.spread == null || typeof a.spread === 'boolean') && (a.orAllIfLifeLe == null || (Number.isInteger(a.orAllIfLifeLe) && a.n != null)) && (a.ignoreImmune == null || a.ignoreImmune === true) && (a.perSymColor == null || (a.perSymColor === true && a.n === 1 && a.spread === true)) && (a.perCounter == null || (a.perCounter === true && a.n != null && a.spread === true)) && (a.perRemovedColors == null || (hasMatch(a.perRemovedColors) && a.n != null && a.spread === true)),      // v605 perRemovedColors: "for each color of <match> cards on your Removed Zone, send n cores ..."      // v604 perCounter: "for each counter you have, send n cores ..."      // v541 perSymColor: "for each of your symbol colors, send a core ..." (n = number of your symbol colors)
    txt: a => (a.ignoreImmune ? "(can't be prevented) " : '') + (a.n ? `send ${a.n} core${a.n === 1 ? '' : 's'} from ${a.spread ? 'any opposing "' + a.family + '" Nexuses' : 'an opposing "' + a.family + '" Nexus'}` : `send all cores from an opposing "${a.family}" Nexus`) + ' to the Void' + (a.perCounter ? ' for each counter you have' : '') + (a.perRemovedColors ? ' for each color of matching cards on your Removed Zone' : '') + (a.orAllIfLifeLe != null ? `, or, if your Life is ${a.orAllIfLifeLe} or less, all cores from one such Nexus` : ''),
    cands: (c, a) => c.opp.nexus.filter(x => x.cores > 0 && (a.ignoreImmune === true || c.ctx.noPrevent || !fxImmune(c.opp, x)) && cfam(CARDS[x.id], x).some(f => f.toLowerCase().includes(a.family.toLowerCase()))),
    can: (c, a) => FX_ACTIONS.NEXUS_CORES_TO_VOID.cands(c, a).length > 0,
    run: async (c, a) => {
      if (a.perSymColor) a = Object.assign({}, a, { n: COLORS.filter(k => (symbolsOn(c.p)[k] || 0) >= 1).length });
      if (a.perCounter) a = Object.assign({}, a, { n: a.n * c.p.count });
      if (a.perRemovedColors) a = Object.assign({}, a, { n: a.n * COLORS.filter(k => c.p.removed.some(x => { const d = CARDS[x.id]; return fxMatch(d, a.perRemovedColors) && (d.colors || [d.symbol]).includes(k); })).length });
      const L = FX_ACTIONS.NEXUS_CORES_TO_VOID.cands(c, a); if (!L.length || ((a.perSymColor || a.perCounter || a.perRemovedColors) && !a.n)) { c.ctx.did = false; return; }
      const nm = CARDS[c.src.id].name, total = L.reduce((t, x) => t + x.cores, 0), most = Math.max(...L.map(x => x.cores));
      let all = a.n == null;
      if (!all && a.orAllIfLifeLe != null && c.p.life <= a.orAllIfLifeLe) {
        const nAmt = Math.min(a.n, a.spread ? total : most);
        if (c.p.cpu) all = most > nAmt;
        else all = (await ask({ title: `✨ ${nm}`, peek: true, html: `Your Life is ${c.p.life}. Choose which cores go to the opposing Void.`,
          buttons: [{ label: `${a.n} core${a.n === 1 ? '' : 's'} from ${a.spread ? 'any Nexuses' : 'one Nexus'}`, cls: 'primary', value: false }, { label: 'All cores from one Nexus', cls: 'purple', value: true }] }, c.p.key)) === true;
      }
      let k = 0;
      const pick = async (lst, what) => fxPickTarget(c, lst.slice().sort((x, y) => y.cores - x.cores), `✨ <b>${esc(nm)}</b><br>Tap the opposing Nexus ${what} (glowing).`);
      if (all) { const t = await pick(L, 'whose cores all go to the Void'); if (t) { k = Math.min(t.cores, coreTakeCap(c.opp, t, t.cores)); if (k) { coreEvN(c.opp, t.uid, 'void', k, false); c.opp.void += k; t.cores -= k; } } }      // v190 CORE_SAFE
      else if (!a.spread) { const t = await pick(L, `that loses ${a.n} core${a.n === 1 ? '' : 's'}`); if (t) { k = Math.min(a.n, t.cores, coreTakeCap(c.opp, t, a.n)); if (k) { coreEvN(c.opp, t.uid, 'void', k, false); t.cores -= k; c.opp.void += k; } } }
      else for (let j = 0; j < a.n; j++) {
        const lst = L.filter(x => x.cores > 0 && c.opp.nexus.includes(x) && coreTakeCap(c.opp, x, 1) > 0); if (!lst.length) break;
        const t = await pick(lst, `that loses core ${j + 1} of ${a.n}`); if (!t || !coreTakeCap(c.opp, t, 1)) break;
        coreEv(c.opp, 'core', t.uid, 'void'); t.cores--; c.opp.void++; k++;
      }
      c.ctx.did = k > 0; c.ctx.voidSent = k; if (k) log(`${nm}: ${k} core${k === 1 ? '' : 's'} are sent to the opposing Void.`);      // v607 voidSent: read by COUNTER.perVoidSent
    } },
  /* v0.45 "for each differently named <family> family Brave you control, send an opposing Life to the Trash" (Agateram Unleash).
     Braves counted: combined on your Spirits/Nexuses and Brave cards on the Field as Spirits; distinct names. Not damage: one Burst check. */
  DESTROY_TOTAL: { chk: a => (a.noBraveCost == null || (a.noBraveCost === true && a.byCost === true)) && (a.boost == null || (typeof a.boost === 'object' && (a.boost.perCounter != null || a.boost.counterGe != null))) && (a.max == null || (Number.isInteger(a.max) && a.max >= 1 && a.max <= 10)) && Number.isInteger(a.total) && (a.byCost === true ? a.total >= 1 && a.total <= 30 : a.total >= 1000 && a.total <= 100000), txt: a => a.byCost ? `destroy any number of opposing Spirits/Ultimates up to a total cost of ${a.total}` : `destroy any number of opposing Spirits up to a total of ${a.total} BP`,
    cands: (c, budget, a) => c.opp.spirits.filter(s => (a && a.byCost ? ccost(CARDS[s.id], s, a.noBraveCost) : bpOf(s)) <= budget),
    can: (c, a) => FX_ACTIONS.DESTROY_TOTAL.cands(c, a.total + dtBoost(c, a), a).length > 0,
    run: async (c, a) => {
      let budget = a.total + dtBoost(c, a); const picked = [];       // v0.41: boost = { counterGe, n } (Dana Draw)
      for (let g = 0; g < (a.max || 10); g++) {      // v0.197 max: "up to three"
        const val = x => (a.byCost ? ccost(CARDS[x.id], x, a.noBraveCost) : bpOf(x)), L = FX_ACTIONS.DESTROY_TOTAL.cands(c, budget, a).filter(s => !picked.includes(s)); if (!L.length) break;
        let t;
        if (c.p.cpu) t = L.slice().sort((x, y) => (val(y) - val(x)) || (y.cores - x.cores))[0];
        else {
          const v = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `Choose opposing Spirits to destroy. ${a.byCost ? 'Cost' : 'BP'} left: ${budget}.`,
            buttons: L.map(x => ({ label: `${CARDS[x.id].name} (${a.byCost ? 'cost ' + val(x) : val(x) + ' BP'})`, cls: 'primary', value: x.uid })).concat([{ label: picked.length ? 'Done' : 'Destroy none', cls: 'cancel', value: null }]) }, c.p.key);
          t = L.find(x => x.uid === v);
        }
        if (!t) break;
        picked.push(t); budget -= val(t);
      }
      c.ctx.destroyed = [];
      for (const t of picked) if (c.opp.spirits.includes(t)) { removeSpirit(c.opp, t, 'destroyed', true); if (!c.opp.spirits.includes(t)) c.ctx.destroyed.push(t); }
      checkDepletion(c.opp);
      c.ctx.destroyedN = c.ctx.destroyed.length; c.ctx.did = c.ctx.destroyedN > 0;
    } },
  /* banish one of the cards destroyed by the previous action of this effect (it moves from the Trash to the Banished zone) */
  BANISH_DESTROYED: { chk: () => true, txt: () => 'banish one of the Spirits destroyed by this effect',
    cands: c => (c.ctx.destroyed || []).filter(t => c.opp.trash.includes(t) || c.opp.standby.includes(t)),
    can: c => FX_ACTIONS.BANISH_DESTROYED.cands(c).length > 0,
    run: async c => {
      const t = await chooseCard(c, FX_ACTIONS.BANISH_DESTROYED.cands(c), `✨ ${CARDS[c.src.id].name}`, 'Choose a destroyed card to banish.', false);
      if (!t) { c.ctx.did = false; return; }
      removeFrom(c.opp.trash, t); removeFrom(c.opp.standby, t); toBanished(c.opp, t); log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} is banished.`);
    } },
  /* "By doing X, do Y" (Eternal Rule Manual FAQ, About Effects in General Q5): X must be performable, X is not done when Y cannot be done,
     and the player chooses whether to do it (ask:true asks the human; the CPU does it). {do:'BY', cost:{action X}, then:[actions Y], ask} */
  /* v0.196 PAY_COST {n}: the "pay N cost" step of "you can pay one cost. If you've done so, ..." (BY.cost); the cores go to the Trash like an Invoke cost */
  PAY_COST: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 7 && (a.withSelf == null || a.withSelf === true),
    txt: a => `pay ${a.n} cost${a.n === 1 ? '' : 's'}`,
    can: (c, a) => coresForFx(c.p, c.src) >= a.n || (a.withSelf === true && c.src.cores >= a.n),
    run: async (c, a) => {
      if (a.withSelf && coresForFx(c.p, c.src) < a.n) { coreEvN(c.p, c.src.uid, 'trash', a.n, false); c.src.cores -= a.n; c.p.trashCores.n += a.n; log(`${_nm(c)}: ${who(c.p)} ${c.p.cpu ? 'pays' : 'pay'} ${a.n} cost from its own cores.`); checkDepletion(c.p); return; }      // v689 withSelf: this card's own cores may pay, also the last one (official Q&A of BS67-001)
      if (!(await payInvokeCost(c.p, c.src, { pay: a.n }))) c.ctx.did = false; } },
  /* v257 CHOOSE_ONE {options:[[actions],[actions]]}: "Do A. Or, do B." The player picks one list (the CPU takes the first one that can run); each list is 1-2 plain actions. */
  CHOOSE_ONE: { chk: a => Array.isArray(a.options) && a.options.length >= 2 && a.options.length <= 3 && a.options.every(o => Array.isArray(o) && o.length >= 1 && o.length <= 2 && o.every(x => x && x.do !== 'BY' && x.do !== 'CHOOSE_ONE' && x.if == null) && !parseActionList(o).error) && (a.onceOpt == null || (Number.isInteger(a.onceOpt) && a.onceOpt >= 0 && a.onceOpt < a.options.length)) && Object.keys(a).every(k => ['do', 'if', 'options', 'onceOpt'].includes(k)),      // v627 onceOpt: that option only once per turn per card ("Or, once per turn, ...")
    txt: a => a.options.map(o => o.map(x => FX_ACTIONS[x.do].txt(x)).join(', then ')).join(' / or, '),
    can: (c, a) => a.options.some((o, k) => !(a.onceOpt === k && c.src.chOnce === G.turnNo) && actCan(c, o[0])),
    run: async (c, a) => {
      const ok = a.options.map((o, k) => !(a.onceOpt === k && c.src.chOnce === G.turnNo) && actCan(c, o[0])), cap = t => t.charAt(0).toUpperCase() + t.slice(1);
      if (!ok.some(Boolean)) { c.ctx.did = false; return; }
      let i = ok.indexOf(true);
      if (ok.filter(Boolean).length > 1 && !c.p.cpu) { const v = await ask({ title: `✨ ${esc(_nm(c))}`, peek: true, html: 'Choose one effect.', buttons: a.options.map((o, k) => ok[k] ? { label: cap(FX_ACTIONS.CHOOSE_ONE.txt({ options: [o] })), cls: k ? 'blue' : 'primary', value: k } : null).filter(Boolean) }, c.p.key); i = Number.isInteger(v) ? v : i; }
      c.ctx.did = true; if (i === a.onceOpt) c.src.chOnce = G.turnNo;
      for (const x of a.options[i]) { if (G.over) return; await subAct(c, x); }
    } },
  BY: { chk: a => !!a.cost && typeof a.cost === 'object' && a.cost.do !== 'BY' && !parseActionList([a.cost]).error && Array.isArray(a.then) && a.then.length >= 1 && a.then.length <= 4 && a.then.every(x => x && x.do !== 'BY') && !parseActionList(a.then).error && (a.ask == null || typeof a.ask === 'boolean') && (a.costOnly == null || a.costOnly === true),      // v680 costOnly: the first part is worth doing by itself ("you can return A and B")
    txt: a => `${a.ask ? 'you can, ' : ''}by ${FX_ACTIONS[a.cost.do].txt(a.cost)}, ${a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', then ')}`,
    can: (c, a) => { const ok = x => actCan(c, x); return ok(a.cost) && (a.costOnly || ok(a.then[0])) && !(a.cost.do === 'MILL' && c.p.deck.length < a.cost.n); },
    run: async (c, a) => {
      const nm = CARDS[c.src.id].name;
      if (!FX_ACTIONS.BY.can(c, a)) { c.ctx.did = false; return; }
      if (a.ask && !c.p.cpu && !(await ask({ title: `✨ ${nm}`, peek: true, html: `You can ${esc(FX_ACTIONS.BY.txt(Object.assign({}, a, { ask: false })))}.`, buttons: [{ label: 'Do it', cls: 'primary', value: true }, { label: 'Skip', cls: 'cancel', value: false }] }, c.p.key))) { c.ctx.did = false; return; }
      c.ctx.did = true; await actRun(c, a.cost);
      if (c.ctx.did === false || G.over) { c.ctx.did = false; return; }
      let last = true;                                    // v0.45: {"prev":true} inside "then" tests the previous "then" action
      for (const x of a.then) {
        if (G.over) return;
        c.ctx.prev = last;
        if (x.if && !fxIf(c.p, c.opp, x.if, Object.assign({}, c.ctx, { selfUid: c.src.uid, selfInst: c.src }))) { last = false; continue; }      // v706 the source card, for "if this Spirit is still LV3"
        last = await subAct(c, x);
      }
      c.ctx.did = true;
    } }
});

/* This part loads after 02k, whose load-time pass wraps every action's cands() with the immunity
   filter (trash-safe cards, opposing cards unaffected by this effect). Run it again so the entries
   defined here get the same wrapper; it is idempotent. */
wrapImmunity(Object.values(FX_ACTIONS));
/* v413 LIFE_GUARD (zone hand/trash): "When your Life would be reduced by an opposing effect, by <paying the cost to summon this card | banishing this card from the Trash>, <your Life won't be reduced | the effect reduces 1 less Life>" */
async function lifeGuardFx(D, m, raw) {      // raw: the printed number, before the remaining Life limits it (Barrier)
  const m0 = m;
  const sh = D.symShield, kc = G.fxSrc && CARDS[G.fxSrc.id];      // v592 LIFE_SYMBOL_SHIELD printed: the effects of opposing Spirits/Ultimates with printed effects don't reduce the Life either
  if (sh && sh.all && sh.b === (G.battleNo || 0)) { log(`${poss(D)} Life is not reduced in this battle.`); return 0; }      // v673 LIFE_LOCK_BATTLE
  if (sh && sh.printed && sh.turn === G.turnNo && (sh.b == null || sh.b === G.battleNo) && kc && (kc.type === 'Spirit' || kc.type === 'Ultimate') && !fxNoText(kc)) { log(`${poss(D)} Life is not reduced (${kc.name} has printed effects).`); return 0; }
  for (const z of ['hand', 'trash']) for (const h of D[z].slice()) {
    if (m <= 0 || G.over || !D[z].includes(h)) continue;
    const g = (CARDS[h.id].effects || []).find(e => e.trigger === 'LIFE_GUARD' && e.zone === z); if (!g) continue;
    if (z === 'hand' && handFlashLocked(D, CARDS[h.id])) continue;      // v633 OPP_HAND_FLASH_ONLY
    const a = g.actions[0], nm = CARDS[h.id].name;
    if (!fxIf(D, G.p[other(D.key)], g.if || {}, { selfInst: h }) || (a.pay === 'summon' && !(a.payN != null || a.reduceAll ? canPlaceN(D, h, a.reduceAll ? reducedCost(CARDS[h.id]) : a.payN) : canPlacePaid(D, h)))) continue;
    if (!D.cpu && !(await ask({ title: `🛡 ${esc(nm)}`, peek: true, wide: true, html: `Your Life would be reduced by an opposing effect. ${a.pay === 'summon' ? 'Pay the cost to summon' : a.pay === 'discard' ? 'Discard' : 'Banish'} ${esc(nm)}${a.pay === 'banish' ? ' from the Trash' : ''} ${a.mode === 'none' ? 'now' : a.mode === 'prevent' ? 'to stop the reduction' : 'to reduce 1 less Life'}?`, cards: cardIds([h]), buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, D.key))) continue;
    if (a.pay === 'summon') { if (!(await summonPaid(D, h, a.payN != null || a.reduceAll ? { costN: a.reduceAll ? reducedCost(CARDS[h.id]) : a.payN } : undefined))) continue; if (a.mode === 'none') continue; }
    else if (a.pay === 'discard') { removeFrom(D.hand, h); D.trash.push(h); }      // v673
    else { D[z].splice(D[z].indexOf(h), 1); toBanished(D, h); }
    m = a.mode === 'prevent' ? 0 : m - 1; log(`${who(D)} ${D.cpu ? 'uses' : 'use'} ${nm}: ${a.mode === 'prevent' ? 'the Life reduction is prevented' : 'the effect reduces 1 less Life'}.`); io.view({ type: 'board' });
  }
  const k = lifeFxCap(D, m); return barrierGuard(D, k < m ? k : k + Math.max(0, (raw || 0) - m0));
}
Object.assign(FX_ACTIONS, {
  LIFE_GUARD: { chk: a => (['prevent', 'minus1'].includes(a.mode) || (a.mode === 'none' && a.pay === 'summon')) && (a.payN == null || (a.pay === 'summon' && Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 5)) && ['summon', 'banish', 'discard'].includes(a.pay) && (a.reduceAll == null || (a.reduceAll === true && a.pay === 'summon' && a.payN == null)) && Object.keys(a).every(k => ['do', 'mode', 'pay', 'payN', 'reduceAll', 'if'].includes(k)), txt: a => a.mode === 'none' ? 'summon this card before your Life is reduced' : `${a.mode === 'prevent' ? "prevent the Life reduction" : 'reduce 1 less Life'} (guard from the ${a.pay === 'banish' ? 'Trash' : 'Hand'})`, run: async c => { c.ctx.did = false; } },
});
