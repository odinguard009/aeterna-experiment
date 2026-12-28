/* Card input of v0.288.0: small generic additions (schema 710). */
/* OPP_VOID_CORE: "when the opponent increases cores from the Void by an effect": the player whose effect it is, wherever the cores go, the counter included (official Q&A BS33-020); the Core Step is no effect */
FX_TRIGGERS.push('OPP_VOID_CORE'); FX_TRIGGER_TEXT.OPP_VOID_CORE = 'When the opponent increases cores from the Void';
function voidCoreHeard() {
  if (!G || !G.fxBy || !G.evQ || G.over) return; const q = G.p[other(G.fxBy)], T = 'OPP_VOID_CORE';
  if (!fieldList(q).concat(q.mirage && q.mirage.mirage ? [q.mirage] : [], q.burst ? [q.burst] : []).some(f => (CARDS[f.id].effects || []).some(e => e.trigger === T)) || G.evQ.some(x => x.type === 'FX' && x.trig === T && x.key === q.key)) return;
  G.evQ.push({ type: 'FX', key: q.key, trig: T, src: null, ctx: {} });
}
/* SELF_REMOVED: "when this card is put onto your Removed Zone via your effect" */
FX_TRIGGERS.push('SELF_REMOVED'); FX_TRIGGER_TEXT.SELF_REMOVED = 'When put onto the Removed Zone by your effect';
function selfRemovedEv(owner, card) {
  if (G.fxBy !== owner.key || card.faceDown || !(CARDS[card.id].effects || []).some(e => e.trigger === 'SELF_REMOVED')) return;
  const ev = { type: 'FX', key: owner.key, trig: 'SELF_REMOVED', src: card, ctx: { subject: card, by: G.fxSrc, via: G.remVia || null, fam: G.remFam || null } };
  if ((CARDS[card.id].effects || []).some(e => e.trigger === 'SELF_REMOVED' && (e.actions || []).some(a => a.do === 'REMOVED_BURST'))) G.evQ.unshift(ev); else G.evQ.push(ev);
}
/* CURSE_USED: "when you activate "Curse"-named effects": Curse at the battle resolution (official Q&A BS71-013), True-Curse when it answers */
FX_TRIGGERS.push('CURSE_USED'); FX_TRIGGER_TEXT.CURSE_USED = 'When you activate a "Curse"-named effect';
let curseUsed = (p, src) => { if (fieldList(p).some(f => (CARDS[f.id].effects || []).some(e => e.trigger === 'CURSE_USED'))) G.evQ.push({ type: 'FX', key: p.key, trig: 'CURSE_USED', src: null, ctx: { subject: src } }); };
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
  const pool = (c, a) => c.p.hand.concat(a.from === 'handOrRemoved' && !removedLocked(c.p) ? c.p.removed : []).filter(t => !t.faceDown && fxMatch(CARDS[t.id], a.match, remInst(t))), full = c => t => !!zone(c, t) && canPlaceN(c.p, t, remCost(t));
  X.cands = (c, a) => a.many ? pool(c, a).filter(full(c)) : cands(c, a).filter(t => !a.reduceAll || canPlaceN(c.p, t, reducedCost(CARDS[t.id])));
  X.run = async (c, a) => a.many ? placeMany(c, pool(c, a), full(c), async t => { const z = zone(c, t), out = z !== c.p.hand, costN = remCost(t); if (out) { removeFrom(z, t); t.thru = true; c.p.hand.push(t); } const ok = await summonPaid(c.p, t, { costN }); if (!ok && out) { removeFrom(c.p.hand, t); z.push(t); } return ok; }, 'Choose a card to summon by paying its original cost') : run(c, a); }
/* DEPLOY_TRASH many: "deploy any number of <match> cards from your Hand/Trash" */
{ const X = FX_ACTIONS.DEPLOY_TRASH, { chk, can, run, txt } = X, L = (c, a) => c.p.hand.concat(c.p.trash.filter(t => !trashLocked(t))).filter(t => CARDS[t.id].type === 'Nexus' && fxMatch(CARDS[t.id], a.match));
  X.chk = a => a.many == null ? chk(a) : a.many === true && kwKeys(a, ['match', 'many']) && hasMatch(a.match); X.txt = a => a.many ? 'deploy any number of matching Nexus cards from your Hand/Trash without paying the costs' : txt(a);
  X.can = (c, a) => a && a.many ? L(c, a).some(t => canPlaceFree(c.p, t)) : can(c, a);
  X.run = async (c, a) => a.many ? placeMany(c, L(c, a), t => [c.p.hand, c.p.trash].some(z => z.includes(t)) && canPlaceFree(c.p, t), t => summonFree(c.p, t), 'Choose a Nexus card to deploy') : run(c, a); }
/* STATIC SELF_REDUCTION {color, if}: "while ..., this card gains a <color> reduction symbol" (color 'all' = the six-colour one), read for the card itself wherever it is paid from */
STATIC_FLAGS.push('SELF_REDUCTION'); STATIC_PARSE.SELF_REDUCTION = (e, o) => { if (e.color !== 'all' && !COLORS.includes(e.color)) return 'needs a "color"'; o.color = e.color; return null; };
const selfReduction = (p, card) => (card.effects || []).filter(e => e.trigger === 'STATIC' && e.flag === 'SELF_REDUCTION' && fxIf(p, G.p[other(p.key)], e.if || {}, {})).map(e => e.color);

/* ---- batch 3 ---- */
/* how a card came onto the Removed Zone: G.remVia 'swap' | 'reveal' | 'field', read by the conditions remVia [..] and remBy {match} of SELF_REMOVED. A card whose Burst answers goes first (official Q&A BS61-042).
   remBy family: a Contract Skill that says "this effect gains the X family" gives it with asFamily */
async function viaRemoved(c, via, a, run) { const was = [G.remVia, G.remFam]; G.remVia = via; G.remFam = (a && a.asFamily) || null; try { return await run(); } finally { [G.remVia, G.remFam] = was; } }
/* conditions: remVia, remBy; selfRemovedZone = this card is on your Removed Zone; byDepletion = the opposing Spirit of this event was depleted, not destroyed; nexusAll {match} = every Nexus you control matches (one at least);
   crushNamed = the cards were discarded / banished by an effect with "Crush" in its name (Crush, Great Crush, Wave Crush, XV Crush) */
const FX_COND18 = {
  remVia: { ok: v => Array.isArray(v) && v.length > 0 && v.every(x => ['swap', 'reveal', 'field'].includes(x)), is: (o, v, x) => !!x && v.includes(x.via) },
  remBy: { ok: v => !!v && Array.isArray(v.family) && kwKeys(Object.assign({}, v), ['family']), is: (o, v, x) => !!x && (v.family.includes(x.fam) || (!!x.by && fxMatch(CARDS[x.by.id], v))) },
  selfRemovedZone: { ok: v => v === true, is: (o, v, x) => !!(x && x.selfInst && o.removed.includes(x.selfInst)) },
  oppCounterGe: { ok: v => Number.isInteger(v) && v > 0, is: (o, v) => G.p[other(o.key)].count >= v },
  byDepletion: { ok: v => v === true, is: (o, v, x) => !!(x && x.depl) },
  nexusAll: { ok: hasMatch, is: (o, v) => o.nexus.length > 0 && o.nexus.every(n => fxMatch(CARDS[n.id], v, n)) },
  crushNamed: { ok: v => v === true, is: (o, v, x) => !!x && (!!x.crush || (!!x.by && fxMatch(CARDS[x.by.id], { keywordAny: ['Great Crush', 'Wave Crush', 'XV Crush'] }))) },
};
for (const k of Object.keys(FX_COND18)) { if (FX_COND_KEYS.has(k)) throw new Error('condition ' + k + ' exists already'); FX_COND_KEYS.add(k); } Object.assign(FX_COND2, FX_COND18);
/* REVEAL_REMOVE {n, match, also?, all?, rest}: "reveal n cards from your decktop, put a <match> (and an <also>) card / every <match> card among them onto your Removed Zone, the rest to the deckbottom / Trash" */
FX_ACTIONS.REVEAL_REMOVE = { chk: a => kwKeys(a, ['n', 'match', 'also', 'all', 'rest', 'asFamily']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && hasMatch(a.match) && (a.also == null || (hasMatch(a.also) && a.all == null)) && (a.all == null || a.all === true) && ['trash', 'bottom'].includes(a.rest),
  txt: a => `reveal ${a.n} card${a.n === 1 ? '' : 's'} from the top of your Deck, put ${a.all ? 'every' : 'a'} matching card${a.also ? ' of each kind' : ''} among them onto your Removed Zone, ${a.rest === 'trash' ? 'discard' : 'return to the bottom of the Deck'} the rest`, can: c => c.p.deck.length > 0,
  run: async (c, a) => {
    const p = c.p, nm = _pn(c), out = []; p.revealed = p.deck.splice(0, a.n); log(`${nm}: ${who(p)} ${p.cpu ? 'reveals' : 'reveal'} ${p.revealed.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' }); await revealedFx(p);
    if (a.all) out.push(...p.revealed.filter(x => fxMatch(CARDS[x.id], a.match)));
    else for (const m of [a.match, a.also]) { const t = m && await chooseCard(c, p.revealed.filter(x => !out.includes(x) && fxMatch(CARDS[x.id], m)), `✨ ${nm}`, 'Choose a revealed card to put onto your Removed Zone.'); if (t) out.push(t); }
    await viaRemoved(c, 'reveal', a, () => { for (const t of out) { removeFrom(p.revealed, t); toRemoved(p, t); log(`${nm}: ${CARDS[t.id].name} is put onto the Removed Zone.`); } });
    for (const x of p.revealed.splice(0)) (a.rest === 'trash' ? p.trash : p.deck).push(x);
    c.ctx.did = out.length > 0; io.view({ type: 'board' }); } };
/* SWAP_HAND_REMOVED {match}: "swap a card from your Hand with a <match> card on your Removed Zone" (a swap is no Hand increase) */
FX_ACTIONS.SWAP_HAND_REMOVED = { chk: a => kwKeys(a, ['match', 'asFamily']) && hasMatch(a.match) && (a.asFamily == null || typeof a.asFamily === 'string'), txt: () => 'swap a card from your Hand with a matching card on your Removed Zone',
  cands: (c, a) => removedLocked(c.p) ? [] : c.p.removed.filter(x => !x.faceDown && fxMatch(CARDS[x.id], a.match, remInst(x))), can: (c, a) => c.p.hand.some(h => h !== c.src) && FX_ACTIONS.SWAP_HAND_REMOVED.cands(c, a).length > 0,
  run: async (c, a) => {
    const p = c.p, nm = _pn(c), L = FX_ACTIONS.SWAP_HAND_REMOVED.cands(c, a), H = p.hand.filter(h => h !== c.src); c.ctx.did = false; if (!L.length || !H.length) return;
    const wants = h => (CARDS[h.id].effects || []).some(e => e.trigger === 'SELF_REMOVED') ? 0 : 1;
    const h = p.cpu ? H.slice().sort((x, y) => wants(x) - wants(y) || CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, H, `✨ ${nm}`, 'Choose the card from your Hand that goes onto the Removed Zone.'); if (!h) return;
    const t = p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, L, `✨ ${nm}`, 'Choose the card on your Removed Zone that comes into your Hand.'); if (!t) return;
    removeFrom(p.removed, t); p.hand.push(t); removeFrom(p.hand, h); await viaRemoved(c, 'swap', a, () => toRemoved(p, h)); c.ctx.did = true;
    log(`${nm}: ${CARDS[h.id].name} (Hand) and ${CARDS[t.id].name} (Removed Zone) change places.`); io.view({ type: 'board' }); } };
/* SELF_TO_REMOVED from the Field (a LEAVES effect) and OWN_FIELD_TO_REMOVED {match}: "put a <match> Spirit you control onto the Removed Zone" */
{ const X = FX_ACTIONS.SELF_TO_REMOVED, run = X.run; X.run = async (c, a) => viaRemoved(c, c.trg === 'LEAVES' ? 'field' : null, a, () => run(c, a)); }
FX_ACTIONS.OWN_FIELD_TO_REMOVED = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'put a matching Spirit you control onto your Removed Zone',
  cands: (c, a) => c.p.spirits.filter(t => !t.token && CARDS[t.id].type === 'Spirit' && fxMatch(CARDS[t.id], a.match, t)), can: (c, a) => FX_ACTIONS.OWN_FIELD_TO_REMOVED.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.OWN_FIELD_TO_REMOVED.cands(c, a); c.ctx.did = false; if (!L.length) return;
    const wants = t => (CARDS[t.id].effects || []).some(e => e.trigger === 'SELF_REMOVED') ? 0 : 1, t = c.p.cpu ? L.slice().sort((x, y) => +(x === c.src) - +(y === c.src) || wants(x) - wants(y) || bpOf(x) - bpOf(y))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_pn(c))}</b><br>Tap the Spirit to put onto your Removed Zone (glowing).`); if (!t) return;
    await viaRemoved(c, 'field', a, () => { removeSpirit(c.p, t, 'banished', false); const z = [c.p.trash, c.p.standby].find(q => q.includes(t)); if (z) { removeFrom(z, t); delete t.standbyTo; toRemoved(c.p, t); } }); c.ctx.did = c.p.removed.includes(t); if (!c.ctx.did) return; log(`${_pn(c)}: ${CARDS[t.id].name} is put onto the Removed Zone.`); io.view({ type: 'board' }); } };
/* REMOVED_BURST: "you can immediately activate the following Burst" for this card on the Removed Zone; the locks on Burst activation hold for it too */
FX_ACTIONS.REMOVED_BURST = { chk: a => kwKeys(a, []), txt: () => "activate this card's Burst at once", can: c => c.p.removed.includes(c.src) && !!CARDS[c.src.id].burst && !removedLocked(c.p) && G.noBurst !== c.p.key && G.noBurst !== 'both' && !burstLocked(c.p) && c.p.noBurstTurn !== G.turnNo && !burstKindLocked(c.p, c.src),
  run: async c => { c.ctx.did = false; if (!FX_ACTIONS.REMOVED_BURST.can(c)) return; const p = c.p, i = p.removed.indexOf(c.src); p.removed.splice(i, 1); p.hand.push(c.src);
    c.ctx.did = await maybeBurst1(p, CARDS[c.src.id].burst.when, { fromHand: c.src, force: true }); if (!c.ctx.did && p.hand.includes(c.src)) { removeFrom(p.hand, c.src); p.removed.splice(i, 0, c.src); } } };
/* STATIC LIFE_FX_ONE {to:'self', if}: "your Life can only be reduced by one per turn by opposing effects", counted from the moment it is active (official Q&A BSC44-CX03); read by lifeLim (02zf) */
STATIC_FLAGS.push('LIFE_FX_ONE');
const lifeFxOneLeft = p => !G || !G.fxBy || G.fxBy === p.key || !fieldList(p).some(f => flagActive(p, 'LIFE_FX_ONE', f)) ? 99 : p.lifeFxOne === G.turnNo ? 0 : 1;
/* SOUL_TO_COUNT: "put the Soul Core from your Reserve/Trash into the Count Area": Counters +1. shortcut: nothing takes it out of the Count Area again, when a card does */
FX_ACTIONS.SOUL_TO_COUNT = { chk: a => kwKeys(a, []), txt: () => 'put the Soul Core from your Reserve/Trash into the Count Area', can: c => c.p.reserve.soul || c.p.trashCores.soul,
  run: async c => { const p = c.p, z = p.reserve.soul ? 'reserve' : p.trashCores.soul ? 'trashCores' : null; c.ctx.did = false; if (!z) return; p[z].soul = false; p.soulCount = true; p.made++; p.void++; log(`${_pn(c)}: the Soul Core goes into the Count Area.`); await FX_ACTIONS.COUNTER.run(c, { do: 'COUNTER', n: 1 }); c.ctx.did = true; } };
/* SUMMON_HAND max + diffStage: "summon up to N <match> cards with different Stage Names": the name without its ［...］ head */
const stageName = i => CARDS[i.id].name.replace(/^\s*[\[［][^\]］]*[\]］]\s*/, '').toLowerCase();
{ const X = FX_ACTIONS.SUMMON_HAND, { chk, run, txt } = X, rest = a => (({ max, diffStage, ...r }) => r)(a);
  X.chk = a => ((a.max == null && a.diffStage == null) || (Number.isInteger(a.max) && a.max >= 2 && a.max <= 5 && a.diffStage === true && !a.pay && !a.many && (a.from == null || a.from === 'hand'))) && chk(rest(a));
  X.txt = a => txt(rest(a)) + (a.max ? `, up to ${a.max} with different Stage Names` : '');
  X.run = async (c, a) => { if (!a.max) return run(c, a); const p = c.p, used = new Set(), ok = t => p.hand.includes(t) && used.size < a.max && !used.has(stageName(t)) && (CARDS[t.id].type === 'Brave' ? canPlaceBraveFree : canPlaceFree)(p, t);
    await placeMany(c, p.hand.filter(t => fxMatch(CARDS[t.id], a.match)), ok, async t => { const r = await summonFree(p, t); if (r) used.add(stageName(t)); return r; }, 'Choose a card to summon without paying the cost'); }; }
/* REVEAL_PICK toTrash {match, n}: "and put up to n <match> cards among them into the Trash" */
{ const X = FX_ACTIONS.REVEAL_PICK, { chk, txt } = X, rest = a => (({ toTrash, ...r }) => r)(a);
  X.chk = a => (a.toTrash == null || (hasMatch(a.toTrash.match) && Number.isInteger(a.toTrash.n) && a.toTrash.n >= 1 && a.toTrash.n <= 5)) && chk(rest(a)); X.txt = a => txt(rest(a)) + (a.toTrash ? `, after up to ${a.toTrash.n} matching cards go to the Trash` : ''); }
async function revealTrash(c, a, nm) {
  for (let j = 0; j < a.toTrash.n; j++) { const u = await chooseCard(c, c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.toTrash.match)), `✨ ${nm}`, `Choose a revealed card to put into your Trash (${j + 1}/${a.toTrash.n}). Skip to stop.`, true); if (!u) return; removeFrom(c.p.revealed, u); c.p.trash.push(u); log(`${nm}: ${CARDS[u.id].name} goes to the Trash.`); } }
/* STATIC IMMORTAL_FREE (once per turn, same name): "when you summon a card via your "Immortality"-named effect, you can summon it without paying the cost" (read by immortalOffer, 02j) */
STATIC_FLAGS.push('IMMORTAL_FREE');
STATIC_PARSE.IMMORTAL_FREE = (e, o) => { if (e.once === true) o.once = true; if (e.sameName === true) o.sameName = true; return null; };
function immortalFree(p) { for (const f of fieldList(p)) if (flagActive(p, 'IMMORTAL_FREE', f) && !(p.onceUsed && p.onceUsed['immortalfree:' + plainName(CARDS[f.id])] === G.turnNo)) return f; return null; }
/* SWAP_HAND_DECK: "swap a card from your Hand with a card from your decktop or deckbottom": the Deck card is not seen before, and the Hand does not increase (official Q&A BSC50-010) */
FX_ACTIONS.SWAP_HAND_DECK = { chk: a => kwKeys(a, []), txt: () => 'swap a card from your Hand with the card on the top or the bottom of your Deck', can: c => c.p.hand.length > 0 && c.p.deck.length > 0,
  run: async c => { const p = c.p, nm = _pn(c); c.ctx.did = false; if (!p.hand.length || !p.deck.length) return;
    const h = p.cpu ? p.hand.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, p.hand, `✨ ${nm}`, 'Choose the card from your Hand that goes into the Deck.'); if (!h) return;
    const top = p.cpu || p.deck.length === 1 || (await ask({ title: `✨ ${esc(nm)}`, peek: true, html: 'Swap it with the card on the top or on the bottom of your Deck?', buttons: [{ label: 'Decktop', cls: 'primary', value: true }, { label: 'Deckbottom', cls: 'blue', value: false }] }, p.key)) !== false;
    const t = top ? p.deck.shift() : p.deck.pop(); removeFrom(p.hand, h); p.hand.push(t); if (top) p.deck.unshift(h); else p.deck.push(h); c.ctx.did = true; log(`${nm}: a card from the Hand and the card on the deck${top ? 'top' : 'bottom'} change places.`); io.view({ type: 'board' }); } };
/* UNBLOCKABLE_PICK all + match {type:'Brave'}: "all your Braves in Spirit condition can't be blocked during this turn" */
{ const X = FX_ACTIONS.UNBLOCKABLE_PICK, { chk, can, run, txt } = X, br = a => !!a && a.all === true && !!a.match && a.match.type === 'Brave', L = c => c.p.spirits.filter(t => CARDS[t.id].type === 'Brave');
  X.chk = a => br(a) ? kwKeys(a, ['all', 'match']) && kwKeys(a.match, ['type']) : chk(a); X.txt = a => br(a) ? "all your Braves in Spirit condition can't be blocked during this turn" : txt(a);
  X.can = (c, a) => br(a) ? L(c).length > 0 : can(c, a);
  X.run = async (c, a) => { if (!br(a)) return run(c, a); const T = L(c); turnAll(c, c.p.key, { sets: { noBlockTurn: 'turn' } }, { match: a.match }); for (const t of T) t.noBlockTurn = G.turnNo; c.ctx.did = T.length > 0; if (T.length) log(`${_pn(c)}: ${T.map(t => CARDS[t.id].name).join(', ')} can't be blocked during this turn.`); }; }

/* ---- batch 4 ---- */
/* conditions: haveOther {match} = such a card on your Field or in your Soul State besides this one; counterOddOr n = your counter is odd or n and more */
const FX_COND19 = {
  haveOther: { ok: hasMatch, is: (o, v, x) => fieldList(o).flatMap(s => [s, ...bravesOf(s)]).concat(o.soulState).some(s => !(x && x.selfInst === s) && fxMatch(CARDS[s.id], v, s)) },
  counterOddOr: { ok: v => Number.isInteger(v) && v > 0, is: (o, v) => o.count % 2 === 1 || o.count >= v },
};
for (const k of Object.keys(FX_COND19)) { if (FX_COND_KEYS.has(k)) throw new Error('condition ' + k + ' exists already'); FX_COND_KEYS.add(k); } Object.assign(FX_COND2, FX_COND19);
/* Awaken moves the Soul Core too (official Q&A BS31-008, BS33-008): a card that holds it is offered after the other cores. The CPU leaves it where it is */
const awakenSoulAt = (c, to, L, reserve) => c.p.cpu || to.soul ? null : reserve && c.p.reserve.soul ? 'reserve' : L.find(x => x !== to && x.soul && !isUlt(x) && !isGW(x) && !coreLocked(x)) || null;
async function awakenSoul(c, to, h) {
  const p = c.p; if (h !== 'reserve' && (!fieldList(p).includes(h) || !h.soul)) return 0;
  if (!await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: `Send the Soul Core from ${h === 'reserve' ? 'your Reserve' : esc(CARDS[h.id].name)} to ${esc(CARDS[to.id].name)} too?${soulCost(p, h)}`, buttons: [{ label: 'Send it', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key) || !soulTake(p, h)) return 0;
  to.soul = true; log(`${CARDS[c.src.id].name}: the Soul Core is sent to ${CARDS[to.id].name}.`); return 1;
}
/* CHARGE_TURN {n, match}: "during this turn, increase the limit of your <match> Spirits' BP destruction effects by n" (read by chargeSum) */
FX_ACTIONS.CHARGE_TURN = { chk: a => kwKeys(a, ['n', 'match']) && Number.isInteger(a.n) && a.n >= 1000 && a.n <= 30000 && hasMatch(a.match), txt: a => `during this turn, the limit of your matching Spirits' "BP destruction effects" is raised by ${a.n}`, can: () => true,
  run: async (c, a) => { c.p.chargeTurn = (c.p.chargeTurn || []).filter(t => t.turn === G.turnNo).concat([{ turn: G.turnNo, kind: 'bp', n: a.n, match: Object.assign({ type: 'Spirit' }, a.match) }]); c.ctx.did = true; log(`${_pn(c)}: BP destruction limits +${a.n} this turn.`); } };
/* STATIC BP_NO_REMAIN {to:'self'}: "Spirits/Braves can't remain on the Field with this Spirit's BP destruction effect", a side turned over by Rebirth included (official Q&A CB28-008).
   STATIC BRAVE_NO_REMAIN {to:'own', match}: "when opposing Brave Spirits are destroyed by your <match> effects, Braves can't remain on the Field". braveStuck is read by shedOne (02aa) */
STATIC_FLAGS.push('BP_NO_REMAIN', 'BRAVE_NO_REMAIN');
STATIC_PARSE.BRAVE_NO_REMAIN = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match)) return 'needs to:"own" and a "match"'; o.match = e.match; return null; };
let fxNoRemain = false, braveStuck = false;
{ const base = actRun1; actRun1 = async (c, a) => { const was = fxNoRemain; if (bpKill(a) && c.src && fieldList(c.p).includes(c.src) && flagActive(c.p, 'BP_NO_REMAIN', c.src)) fxNoRemain = true; try { return await base(c, a); } finally { fxNoRemain = was; } }; }
const bravesFall = (q, src) => !!src && fieldList(q).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'BRAVE_NO_REMAIN' && (!e.lv || e.lv.includes(lvNo(f))) && fxMatch(CARDS[src.id], e.match, src) && fxIf(q, G.p[other(q.key)], e.if || {}, { selfInst: f })));
/* STATIC UT_COST_PLUS {to:'self'}: "you can give +1 to the cost of all cards sent to the Trash by your Ultimate Trigger": asked once, when the first card lies open; the CPU never wants it (a higher cost hits less) */
STATIC_FLAGS.push('UT_COST_PLUS');
async function utPlus(c, k) {
  const n = fieldList(c.p).filter(f => flagActive(c.p, 'UT_COST_PLUS', f)).length; if (!n || c.p.cpu) return 0;
  return Number(await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}: Ultimate Trigger`, peek: true, wide: true, cards: [k.id], html: `${esc(k.name)} (cost ${k.cost}): raise the cost of the cards sent by this Ultimate Trigger?`, buttons: Array.from({ length: n + 1 }, (_, i) => ({ label: i ? `Cost +${i}` : 'Keep the cost', cls: i ? 'primary' : 'cancel', value: i })) }, c.p.key)) || 0;
}
/* trigger CORES_PUT (self:true = on this Spirit): "when cores are put on this Spirit via your effects". The Soul Core that such an effect puts on a Spirit fires SOUL_PLACED as well
   (SOUL_CORE_TO_SELF does that itself) */
FX_TRIGGERS.push('CORES_PUT'); FX_TRIGGER_TEXT.CORES_PUT = 'When your effects put cores on this Spirit';
{ const base = runAct; runAct = async (c, a) => {
  const cp = G && zoneHears(c.p, 'CORES_PUT'), sp = G && zoneHears(c.p, 'SOUL_PLACED') && !/"SOUL_CORE_TO_SELF"/.test(JSON.stringify(a)); if (!cp && !sp) return base(c, a);
  const was = new Map(c.p.spirits.map(s => [s, { n: totalCores(s), soul: s.soul }])), r = await base(c, a); if (!G || G.over) return r;
  const T = c.p.spirits.filter(s => was.has(s) && totalCores(s) > was.get(s).n), t = c.p.spirits.find(s => was.has(s) && s.soul && !was.get(s).soul);
  if (cp && T.length) G.evQ.push({ type: 'FX', key: c.p.key, trig: 'CORES_PUT', src: null, ctx: { subject: T[0], subjects: T } });
  if (sp && t) G.evQ.push({ type: 'FX', key: c.p.key, trig: 'SOUL_PLACED', src: null, ctx: { subject: t } });
  return r; }; }

/* ---- batch 5 ---- */
/* STATIC REMAIN_DISCARD {to:'own', match, all?, once?}: "when your <match> Spirits would leave the Field due to opposing effects, by discarding a card from your Hand, one of them remains, exhausted". One card per simultaneous leaving
   (official Q&A of CB30-046); all: every one of them for that one card; once: once per turn. A depleted Spirit can't be kept (official Q&A of CB34-RV010).
   shortcut: always taken, as REMAIN_SWAP; ask the player when the leave path can wait for an answer */
STATIC_PARSE.REMAIN_DISCARD = (e, o) => { if (e.to === 'own') { if (!hasMatch(e.match)) return 'needs "match"'; o.match = e.match; if (e.all === true) o.all = true; if (e.once === true) o.once = true; } return null; };
{ const base = leaveHook;
  leaveHook = (p, s, why, battle) => {
    if (base(p, s, why, battle)) return true;
    if (battle || !G || !G.fxBy || G.fxBy === p.key || s.noRemain || !['destroyed', 'returned'].includes(why) || !p.spirits.includes(s)) return false;
    const wave = G.waveN || 0;
    for (const f of fieldList(p)) for (const { e } of fxEntries(f)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'REMAIN_DISCARD' || e.to !== 'own' || (e.lv && !e.lv.includes(lvNo(f))) || !fxMatch(CARDS[s.id], e.match, s) || !fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: f })) continue;
      const same = f.keepW === wave && f.keepT === G.turnNo; if (same ? !e.all : (e.once && f.keepT === G.turnNo) || p.hand.length <= (p.remainDue || 0)) continue;
      if (!same) { f.keepW = wave; f.keepT = G.turnNo; p.remainDue = (p.remainDue || 0) + 1; G.evQ.push({ type: 'REMAIN_DISCARD', key: p.key, inst: f }); }
      s.exhausted = true; log(`${CARDS[f.id].name}: ${CARDS[s.id].name} remains on the Field, exhausted${same ? '' : ', by discarding a card from the Hand'}.`); return true; }
    return false;
  }; }
/* STATIC NO_END_ATTACK with zone 'soul': the card in your Soul State protects the attack too */
const soulEndLock = (o, att) => o.soulState.some(f => (CARDS[f.id].effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'NO_END_ATTACK' && e.zone === 'soul' && fxMatch(CARDS[att.id], e.match, att) && fxIf(o, G.p[other(o.key)], e.if || {}, { selfInst: f })));
/* REVEAL_DEPLOY costLeCounters: "with a cost equal or inferior to your number of counters" */
{ const X = FX_ACTIONS.REVEAL_DEPLOY, { chk, txt } = X; X.chk = a => (a.costLeCounters == null || a.costLeCounters === true) && chk((({ costLeCounters, ...r }) => r)(a)); X.txt = a => txt(a) + (a.costLeCounters ? ' (its cost can be your number of counters at most)' : ''); }
/* REVEAL_SWAP {match}: "reveal a card from your decktop; you can switch it with a <match> card from your Hand; return the revealed card to the decktop or deckbottom". A swap is no Hand increase (official Q&A of CB34-034) */
FX_ACTIONS.REVEAL_SWAP = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'reveal a card from your decktop; you can switch it with a matching card from your Hand, then the revealed card returns to the decktop or the deckbottom',
  can: c => c.p.deck.length > 0,
  run: async (c, a) => {
    const p = c.p, nm = _pn(c), top = p.deck.splice(0, 1); p.revealed = top; log(`${nm}: ${who(p)} ${p.cpu ? 'reveals' : 'reveal'} ${top.map(x => CARDS[x.id].name).join(', ')}.`); io.view({ type: 'board' });
    await revealedFx(p); if (G.over) return; let r = p.revealed[0]; if (!r) return;
    const L = p.hand.filter(h => h !== c.src && fxMatch(CARDS[h.id], a.match) && (!p.cpu || (CARDS[h.id].cost < CARDS[r.id].cost && canPlayCard(p, h) === false)));      // the CPU gives a card it cannot pay now for a stronger one
    const h = L.length ? await chooseCard(c, L, `✨ ${nm}`, `You can switch ${esc(CARDS[r.id].name)} with a card from your Hand.`, true) : null;
    if (h) { removeFrom(p.hand, h); p.hand.push(r); p.revealed = [h]; log(`${nm}: ${CARDS[r.id].name} (revealed) and ${CARDS[h.id].name} (Hand) change places.`); r = h; io.view({ type: 'board' }); }
    const up = p.cpu ? canPlayCard(p, r) : (await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: 'Return the revealed card to the top or the bottom of your Deck?', cards: cardIds([r]), buttons: [{ label: 'Decktop', cls: 'primary', value: true }, { label: 'Deckbottom', cls: 'blue', value: false }] }, p.key)) === true;
    removeFrom(p.revealed, r); if (up) p.deck.unshift(r); else p.deck.push(r); log(`${nm}: the revealed card returns to the ${up ? 'top' : 'bottom'} of the Deck.`); c.ctx.did = true; io.view({ type: 'board' }); } };
/* SUMMON_HAND noCharge: "this effect doesn't trigger Core Charge" (Neo-Core Charge included, official Q&A of CB32-049): the summon is not heard by the Core Charge of a Grandwalker Nexus */
{ const X = FX_ACTIONS.SUMMON_HAND, { chk, txt, run } = X, rest = a => (({ noCharge, ...r }) => r)(a);
  X.chk = a => (a.noCharge == null || a.noCharge === true) && chk(rest(a)); X.txt = a => txt(a) + (a.noCharge ? "; this doesn't trigger Core Charge" : '');
  X.run = async (c, a) => { c.p.noChargeNow = a.noCharge === true; try { return await run(c, a); } finally { c.p.noChargeNow = false; } }; }
/* SOUL_TRASH_TO other: "another <match> Spirit/Nexus you control" */
{ const X = FX_ACTIONS.SOUL_TRASH_TO, { chk, cands } = X; X.chk = a => (a.other == null || (a.other === true && a.self == null)) && chk((({ other, ...r }) => r)(a)); X.cands = (c, a) => cands(c, a).filter(x => !a.other || x !== c.src); }
/* OPP_CORES_TO_RESERVE voidPerDepleted: "for each Spirit depleted, put a core from the Void to this Spirit" */
{ const X = FX_ACTIONS.OPP_CORES_TO_RESERVE, { chk, txt, run } = X, rest = a => (({ voidPerDepleted, ...r }) => r)(a);
  X.chk = a => (a.voidPerDepleted == null || a.voidPerDepleted === true) && chk(rest(a)); X.txt = a => txt(a) + (a.voidPerDepleted ? ', and put a core from the Void to this Spirit for each depleted target' : '');
  X.run = async (c, a) => { const was = c.opp.spirits.slice(); await run(c, a); if (!a.voidPerDepleted || !c.p.spirits.includes(c.src)) return; const n = was.filter(t => !c.opp.spirits.includes(t)).length;
    if (n) { const k = takeFromVoid(c.p, n); c.src.cores += k; log(`${_pn(c)}: ${k} core${k === 1 ? '' : 's'} from the Void.`); io.view({ type: 'board' }); } }; }
/* BRAVE_HAND {match}: "summon a <match> Brave card from your Hand to directly brave it to your Spirit" at any time: its cost is paid, no cores go on it */
const braveHandTo = (p, h) => braveTargets(p, h).filter(s => CARDS[s.id].type === 'Spirit');
FX_ACTIONS.BRAVE_HAND = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'summon a matching Brave card from your Hand directly combined with one of your Spirits (paying its cost)',
  cands: (c, a) => c.p.hand.filter(h => CARDS[h.id].brave && CARDS[h.id].type === 'Brave' && fxMatch(CARDS[h.id], a.match) && !cardUseLocked(c.p, CARDS[h.id]) && braveAfford(c.p, h) && braveHandTo(c.p, h).length > 0), can: (c, a) => FX_ACTIONS.BRAVE_HAND.cands(c, a).length > 0,
  run: async (c, a) => {
    const p = c.p, L = FX_ACTIONS.BRAVE_HAND.cands(c, a); c.ctx.did = false; if (!L.length) return;
    const h = await chooseCard(c, L, `✨ ${_pn(c)}`, 'Choose the Brave card to summon (you pay its cost).'); if (!h) return; const T = braveHandTo(p, h), k = CARDS[h.id];
    const t = p.cpu ? T.slice().sort((x, y) => Number(y === G.attacker) - Number(x === G.attacker) || Number(x.exhausted) - Number(y.exhausted) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, T, `🗡 <b>${esc(k.name)}</b><br>Tap the Spirit to combine with.`); if (!t || !braveFits(h, t)) return;
    const n = effCost(p, k); let plan = null; if (wantPayChoice(p, n, 0)) { plan = await askPayment(p, k, n, 0); if (!plan) return; }
    const side = await askBraveSide(p, h, t); if (!p.hand.includes(h) || !fieldList(p).includes(t)) return;
    braveSummon(p, h, t, plan, side); c.ctx.did = true; c.ctx.picked = h; io.view({ type: 'board' }); await braveSummonedFx(p, h); } };
/* OPP_MAGIC_LIFE_TAX_TURN: "during this turn, unless the opponent sends one of their Lives to the Reserve, they can't use Magic cards/Accel": one Life for each use. A Hand unaffected by opposing effects pays nothing (official Q&A of CB32-054).
   The CPU never pays its last Life. */
function lifeTaxOn(p, inst) { const t = p.magLifeTax; return !!(t && G && t.turn === G.turnNo && inst && !(p.hand.includes(inst) && handSafe(inst, p, { p: G.p[other(p.key)], opp: p, src: t.src, ctx: {} }))); }
function lifeTaxHit(p, inst) { return lifeTaxOn(p, inst) && (Math.min(p.life, lifeLim(p)) < 1 || (p.cpu && p.life < 2)); }
function lifeTaxPay(p, inst) { if (!lifeTaxOn(p, inst) || p.life < 1) return; const k = lifeTake(p, 1, 'reserve'); log(`${CARDS[p.magLifeTax.src.id].name}: ${k} of ${poss(p)} Life goes to the Reserve to use ${CARDS[inst.id].name}.`); if (p.life <= 0) win(other(p.key), `${poss(p)} Life reached 0`); else if (k) G.burstQ.push({ key: p.key, when: 'LIFE_DECREASE', inst: null }); }
{ const base = noMagicHit; noMagicHit = (p, card) => base(p, card) || lifeTaxHit(p, [...p.hand, ...p.trash, ...p.removed, ...p.soulState].find(h => CARDS[h.id] === card)); }
FX_ACTIONS.OPP_MAGIC_LIFE_TAX_TURN = { chk: a => kwKeys(a, []), txt: () => "during this turn, the opponent can't use Magic cards or Accel unless they send one of their Life cores to the Reserve each time",
  run: async c => { c.opp.magLifeTax = { turn: G.turnNo, src: c.src }; c.ctx.did = true; log(`${_pn(c)}: this turn each Magic or Accel costs ${poss(c.opp)} side one Life.`); } };
