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
