/* Card input of v0.288.0: small generic additions (schema 710). */
/* OPP_VOID_CORE: "when the opponent increases cores from the Void by an effect": the player whose effect it is, wherever the cores go, the counter included (official Q&A BS33-020); the Core Step is no effect */
FX_TRIGGERS.push('OPP_VOID_CORE'); FX_TRIGGER_TEXT.OPP_VOID_CORE = 'When the opponent increases cores from the Void';
function voidCoreHeard() {
  if (!G || !G.fxBy || !G.evQ || G.over) return; const q = G.p[other(G.fxBy)], T = 'OPP_VOID_CORE';
  if (!fieldList(q).concat(q.mirage && q.mirage.mirage ? [q.mirage] : []).some(f => (CARDS[f.id].effects || []).some(e => e.trigger === T)) || G.evQ.some(x => x.type === 'FX' && x.trig === T && x.key === q.key)) return;
  G.evQ.push({ type: 'FX', key: q.key, trig: T, src: null, ctx: {} });
}
/* SELF_REMOVED: "when this card is put onto your Removed Zone via your effect" */
FX_TRIGGERS.push('SELF_REMOVED'); FX_TRIGGER_TEXT.SELF_REMOVED = 'When put onto the Removed Zone by your effect';
function selfRemovedEv(owner, card) { if (G.fxBy === owner.key && !card.faceDown && (CARDS[card.id].effects || []).some(e => e.trigger === 'SELF_REMOVED')) G.evQ.push({ type: 'FX', key: owner.key, trig: 'SELF_REMOVED', src: card, ctx: { subject: card } }); }
/* CURSE_USED: "when you activate "Curse"-named effects": Curse at the battle resolution (official Q&A BS71-013), True-Curse when it answers */
FX_TRIGGERS.push('CURSE_USED'); FX_TRIGGER_TEXT.CURSE_USED = 'When you activate a "Curse"-named effect';
const curseUsed = (p, src) => { if (fieldList(p).some(f => (CARDS[f.id].effects || []).some(e => e.trigger === 'CURSE_USED'))) G.evQ.push({ type: 'FX', key: p.key, trig: 'CURSE_USED', src: null, ctx: { subject: src } }); };
/* statics of the owner's Field: TRASH_SAFE {match, if} = "your <match> cards in the Trash", REMOVED_SAFE = "the cards in your Removed Zone are unaffected by opposing effects", DECK_SAFE = "cards can't be discarded from your deck via opposing effects" */
STATIC_FLAGS.push('TRASH_SAFE', 'REMOVED_SAFE', 'DECK_SAFE'); STATIC_PARSE.TRASH_SAFE = (e, o) => { if (!hasMatch(e.match)) return 'needs a "match"'; o.match = e.match; return null; };
const zoneStatic = (p, flag, card) => fieldList(p).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === flag && (!e.lv || e.lv.includes(lvNo(f))) && (!e.match || fxMatch(card, e.match)) && fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: f })));
/* LIFE_LIMIT costGe: "during this turn, your Life can only be reduced by one by opposing Cost N or more Spirits/Ultimates": their attacks and effects together, counted from now on. A lasting effect that has resolved
   before is no effect of that card any more (official Q&A BS70-CP02): G.lasting */
const lifeCostLeft = (D, s) => { const l = D.lifeCost; return l && l.t === G.turnNo && s && !G.lasting && ['Spirit', 'Ultimate'].includes(CARDS[s.id].type) && ccost(CARDS[s.id], s) >= l.ge ? l.left : 99; };
const lifeCostUse = (D, s, n) => { if (n > 0 && lifeCostLeft(D, s) < 99) D.lifeCost.left = Math.max(0, D.lifeCost.left - n); };
{ const X = FX_ACTIONS.LIFE_LIMIT, { chk, txt, run } = X;
  X.chk = a => a.costGe == null ? chk(a) : kwKeys(a, ['costGe']) && Number.isInteger(a.costGe) && a.costGe >= 1 && a.costGe <= 30;
  X.txt = a => a.costGe == null ? txt(a) : `during this turn, your Life can only be reduced by one by opposing Cost ${a.costGe} or more Spirits/Ultimates`;
  X.run = async (c, a) => { if (a.costGe == null) return run(c, a);
    const l = c.p.lifeCost, on = l && l.t === G.turnNo; c.p.lifeCost = { t: G.turnNo, ge: on ? Math.min(l.ge, a.costGe) : a.costGe, left: on ? l.left : 1 }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: Cost ${a.costGe} or more Spirits/Ultimates can only reduce ${poss(c.p)} Life by one this turn.`); }; }
/* STATIC REMAIN_SWAP {to:'own', match}: "when your <match> Spirits would leave the Field due to opposing effects, by destroying this Spirit, one of them remains on the Field, exhausted". A depleted Spirit can't be kept (official Q&A BS73-034).
   shortcut: always taken, as NEXUS_SWAP; ask the player when the leave path can wait for an answer */
STATIC_FLAGS.push('REMAIN_SWAP'); STATIC_PARSE.REMAIN_SWAP = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match)) return 'needs to:"own" and "match"'; o.match = e.match; return null; };
{ const base = leaveHook;
  leaveHook = (p, s, why, battle) => {
    if (base(p, s, why, battle)) return true;
    if (battle || !G || !G.fxBy || G.fxBy === p.key || s.noRemain || s.swapOut || !['destroyed', 'returned'].includes(why) || !p.spirits.includes(s) || CARDS[s.id].type !== 'Spirit') return false;
    const src = p.spirits.find(f => f !== s && !f.swapOut && fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'REMAIN_SWAP' && (!e.lv || e.lv.includes(lvNo(f))) && fxMatch(CARDS[s.id], e.match, s) && fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: f })));
    if (!src) return false;
    const by = G.fxBy, fs = G.fxSrc; G.fxBy = p.key; G.fxSrc = src; src.swapOut = true; try { removeSpirit(p, src, 'destroyed'); } finally { G.fxBy = by; G.fxSrc = fs; delete src.swapOut; }
    if (p.spirits.includes(src)) return false;
    s.exhausted = true; log(`${CARDS[src.id].name} is destroyed: ${CARDS[s.id].name} remains on the Field, exhausted.`); return true;
  }; }
/* condition killedBy {match}: the subject was destroyed by the effect of such a card */
const FX_COND17 = { killedBy: { ok: hasMatch, is: (o, v, x) => { const s = x && (x.subject || x.victim); return !!s && !!s.killedBy && fxMatch(CARDS[s.killedBy], v); } } };
Object.assign(FX_COND2, FX_COND17); FX_COND_KEYS.add('killedBy');

/* ---- batch 2 ---- */
/* REVEAL_SET_MIRAGE orAdd {match}: "either add a <orAdd> card among them to the Hand, or set a <match> Mirage": one of the two, not declined when one fits (Japanese text of BS66-033) */
{ const X = FX_ACTIONS.REVEAL_SET_MIRAGE, { chk, txt, run } = X, rest = a => (({ orAdd, ...r }) => r)(a);
  X.chk = a => (a.orAdd == null || (hasMatch(a.orAdd) && a.orHand == null && a.swap == null)) && chk(rest(a));
  X.txt = a => txt(rest(a)) + (a.orAdd ? '; or add the other named card among them to your Hand instead' : '');
  X.run = async (c, a) => { if (!a.orAdd) return run(c, a);
    const p = c.p, nm = _pn(c); p.revealed = p.deck.splice(0, a.n); log(`${nm}: ${who(p)} ${p.cpu ? 'reveals' : 'reveal'} ${p.revealed.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' }); await revealedFx(p);
    const set = x => !!CARDS[x.id].mirage && fxMatch(CARDS[x.id], a.match), t = await chooseCard(c, p.revealed.filter(x => set(x) || fxMatch(CARDS[x.id], a.orAdd)), `✨ ${nm}`, `Choose one revealed card: a Mirage is set without paying its cost${p.mirage ? ' (your set Mirage returns to the Hand)' : ''}, the other card is added to your Hand.`);
    if (t) removeFrom(p.revealed, t); for (const x of p.revealed.splice(0)) (a.rest === 'trash' ? p.trash : p.deck).push(x);
    if (t && set(t)) await setMirageFree(p, t); else if (t) { p.hand.push(t); handUp(p, 1); log(`${nm}: ${CARDS[t.id].name} is added to the Hand.`); }
    c.ctx.did = !!t; }; }
/* DESTROY costLeDiscarded + ofMatch: "with a cost equal or inferior to one of the discarded <ofMatch> cards'" */
{ const X = FX_ACTIONS.DESTROY, { chk, can, run } = X, rest = a => (({ ofMatch, ...r }) => r)(a), cost = (c, a) => { const L = (c.ctx.discarded || []).filter(x => fxMatch(CARDS[x.id], a.ofMatch)).map(x => CARDS[x.id].cost); c.ctx.discardedCost = L.length ? Math.max(...L) : null; };
  X.chk = a => (a.ofMatch == null || (hasMatch(a.ofMatch) && a.costLeDiscarded === true)) && chk(rest(a));
  X.can = (c, a) => { if (a && a.ofMatch) cost(c, a); return can(c, a && rest(a)); }; X.run = async (c, a) => { if (a.ofMatch) cost(c, a); return run(c, rest(a)); }; }
/* MILL_OPP perLv: "for each LV this Spirit has, discard n cards" (Great Crush, which does not count as Crush) */
{ const X = FX_ACTIONS.MILL_OPP, { chk, txt, run } = X, rest = a => (({ perLv, ...r }) => r)(a);
  X.chk = a => (a.perLv == null || (a.perLv === true && kwKeys(a, ['n', 'perLv']))) && chk(rest(a)); X.txt = a => txt(rest(a)) + (a.perLv ? ' for each LV of this Spirit' : '');
  X.run = async (c, a) => { if (!a.perLv) return run(c, a); if (!fieldList(c.p).includes(c.src)) { c.ctx.did = false; return; } c.ctx.crushed = null; await run(c, { do: 'MILL_OPP', n: a.n * lvNo(c.src) }); c.ctx.milled = c.ctx.crushed || []; }; }
/* SOUL_SWAP rest:'trash': "discard the revealed cards" */
{ const X = FX_ACTIONS.SOUL_SWAP, { chk, txt, run } = X, rest = a => (({ rest: _, ...r }) => r)(a);
  X.chk = a => (a.rest == null || a.rest === 'trash') && chk(rest(a)); X.txt = a => a.rest ? txt(rest(a)).replace('return the revealed cards to the bottom of the Deck', 'discard the revealed cards') : txt(a);
  X.run = async (c, a) => { if (!a.rest) return run(c, a); const p = c.p, had = p.deck.slice(a.n); await run(c, rest(a)); const L = p.deck.filter(x => !had.includes(x)); for (const x of L) { removeFrom(p.deck, x); p.trash.push(x); } if (L.length) log(`${_pn(c)}: ${L.length} revealed card${L.length === 1 ? ' is' : 's are'} discarded.`); io.view({ type: 'board' }); }; }
/* read by attackLifeOff (02zd), field NO_ATTACK_LIFE unblock: also the attacks of "can't be blocked" Spirits */
const cantBeBlocked = s => s.noBlockTurn === G.turnNo || (!!s.noBlockBtl && s.noBlockBtl === G.battleNo);
/* SUMMON_THIS from the Mirage area: "you can summon this Mirage", paying the cost of the card, not its Mirage cost (official Q&A BS68-002) */
{ const X = FX_ACTIONS.SUMMON_THIS, { can, run } = X, set = c => c.p.mirage === c.src && !!c.src.mirage;
  X.can = (c, a) => set(c) ? canPlaceN(c.p, c.src, X.costN(c, a || {})) : can(c, a);
  X.run = async (c, a) => { if (!set(c)) return run(c, a); c.ctx.did = false; if (!X.can(c, a)) return; const p = c.p, m = c.src;
    p.mirage = null; m.mirage = false; m.thru = true; p.hand.push(m); if (await summonPaid(p, m, { costN: X.costN(c, a) })) { c.ctx.did = true; return; } removeFrom(p.hand, m); m.mirage = true; p.mirage = m; }; }
/* DESTROY_NEXUS_ANY oneSide: "up to N Nexuses you or the opponent controls": all of one player (official Q&A BS70-010); per {type:'Destroyed'} reads how many went */
{ const X = FX_ACTIONS.DESTROY_NEXUS_ANY, { chk, run, txt } = X, cands = X.cands, rest = a => (({ oneSide, ...r }) => r)(a);
  X.chk = a => (a.oneSide == null || a.oneSide === true) && chk(rest(a)); X.txt = a => txt(a) + (a.oneSide ? ', all of the same player' : '');
  X.run = async (c, a) => { if (!a.oneSide) return run(c, a); let k = 0, side = null;
    for (let j = 0; j < a.n; j++) {
      const L = cands(c).filter(t => !side || side.nexus.includes(t)); if (!L.length || (j && !await fxMore(c))) break;
      const t = await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the Nexus to destroy (glowing).`); if (!t) break;
      side = c.p.nexus.includes(t) ? c.p : c.opp; log(`${_nm(c)}: ${CARDS[t.id].name} is destroyed.`); removeNexus(side, t, 'destroyed'); k++; }
    c.ctx.destroyedN = k; c.ctx.did = k > 0; io.view({ type: 'board' }); }; }
/* DISCARD_FIELD_MAGIC to:'deckBottom': "return a Magic card on the opposing Field to the deckbottom" */
{ const X = FX_ACTIONS.DISCARD_FIELD_MAGIC, { chk, txt, run } = X, rest = a => (({ to, ...r }) => r)(a);
  X.chk = a => (a.to == null || a.to === 'deckBottom') && chk(rest(a)); X.txt = a => a.to ? 'return a Magic card on the opposing Field to the deckbottom' : txt(a);
  X.run = async (c, a) => { const n = c.opp.fieldMag || [], was = n.slice(); await run(c, rest(a)); if (!a.to) return; const t = was.find(x => !n.includes(x)); if (t && removeFrom(c.opp.trash, t)) { c.opp.deck.push(t); log(`${CARDS[t.id].name} returns to the deckbottom instead.`); } }; }
/* the pool is fixed when the effect starts: a card that one of the placed cards brings to the Hand is no target any more */
async function placeMany(c, pool, ok, place, ask1) {
  const left = pool.slice(); let k = 0;
  while (left.length && !G.over) {
    const L = left.filter(ok); if (!L.length) break;
    const t = c.p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, L, `✨ ${_pn(c)}`, `${ask1} (${k} so far). Skip to finish.`, true);
    if (!t) break; removeFrom(left, t); if (await place(t)) k++;
  }
  c.ctx.did = k > 0; io.view({ type: 'board' });
}
/* SUMMON_HAND many + fullCost: "summon any number of <match> cards by paying their original costs" (no reduction). reduceAll: a Brave card has to be paid for too */
{ const X = FX_ACTIONS.SUMMON_HAND, { chk, cands, run, txt } = X, rest = a => (({ many, fullCost, ...r }) => r)(a), zone = (c, t) => [c.p.hand, c.p.removed].find(z => z.includes(t));
  X.chk = a => ((a.many == null && a.fullCost == null) || (a.many === true && a.fullCost === true && a.pay === true && ['hand', 'handOrRemoved'].includes(a.from))) && chk(rest(a));
  X.txt = a => a.many ? `summon any number of matching cards from your Hand${a.from === 'handOrRemoved' ? '/Removed Zone' : ''} by paying their original costs` : txt(a);
  const pool = (c, a) => c.p.hand.concat(a.from === 'handOrRemoved' && !removedLocked(c.p) ? c.p.removed : []).filter(t => !t.faceDown && fxMatch(CARDS[t.id], a.match)), full = c => t => !!zone(c, t) && canPlaceN(c.p, t, CARDS[t.id].cost);
  X.cands = (c, a) => a.many ? pool(c, a).filter(full(c)) : cands(c, a).filter(t => !a.reduceAll || canPlaceN(c.p, t, reducedCost(CARDS[t.id])));
  X.run = async (c, a) => a.many ? placeMany(c, pool(c, a), full(c), async t => { const z = zone(c, t), out = z !== c.p.hand; if (out) { removeFrom(z, t); t.thru = true; c.p.hand.push(t); } const ok = await summonPaid(c.p, t, { costN: CARDS[t.id].cost }); if (!ok && out) { removeFrom(c.p.hand, t); z.push(t); } return ok; }, 'Choose a card to summon by paying its original cost') : run(c, a); }
/* DEPLOY_TRASH many: "deploy any number of <match> cards from your Hand/Trash" */
{ const X = FX_ACTIONS.DEPLOY_TRASH, { chk, can, run, txt } = X, L = (c, a) => c.p.hand.concat(c.p.trash.filter(t => !trashLocked(t))).filter(t => CARDS[t.id].type === 'Nexus' && fxMatch(CARDS[t.id], a.match));
  X.chk = a => a.many == null ? chk(a) : a.many === true && kwKeys(a, ['match', 'many']) && hasMatch(a.match); X.txt = a => a.many ? 'deploy any number of matching Nexus cards from your Hand/Trash without paying the costs' : txt(a);
  X.can = (c, a) => a && a.many ? L(c, a).some(t => canPlaceFree(c.p, t)) : can(c, a);
  X.run = async (c, a) => a.many ? placeMany(c, L(c, a), t => [c.p.hand, c.p.trash].some(z => z.includes(t)) && canPlaceFree(c.p, t), t => summonFree(c.p, t), 'Choose a Nexus card to deploy') : run(c, a); }
/* STATIC SELF_REDUCTION {color, if}: "while ..., this card gains a <color> reduction symbol" (color 'all' = the six-colour one), read for the card itself wherever it is paid from */
STATIC_FLAGS.push('SELF_REDUCTION'); STATIC_PARSE.SELF_REDUCTION = (e, o) => { if (e.color !== 'all' && !COLORS.includes(e.color)) return 'needs a "color"'; o.color = e.color; return null; };
const selfReduction = (p, card) => (card.effects || []).filter(e => e.trigger === 'STATIC' && e.flag === 'SELF_REDUCTION' && fxIf(p, G.p[other(p.key)], e.if || {}, {})).map(e => e.color);
