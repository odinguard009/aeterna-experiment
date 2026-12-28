/* Card input of v0.291.0: small generic additions (schema 714). */
/* burst.also CURSE_USED: "when your "Curse"-named effect activates, you can immediately activate this set card" */
{ const base = curseUsed; curseUsed = (p, src) => { base(p, src); const b = p.burst && !p.burst.mirage && CARDS[p.burst.id].burst; if (b && b.also && b.also.when === 'CURSE_USED') G.burstQ.push({ key: p.key, when: 'CURSE_USED' }); }; }
/* HOLY_USED: "when you've activated a "Holy Life"-named effect": Holy Life after the Life was reduced, Ultra Holy Life blocked or not */
FX_TRIGGERS.push('HOLY_USED'); FX_TRIGGER_TEXT.HOLY_USED = 'When you have activated a "Holy Life"-named effect';
function holyUsed(p, src, e, trg) {
  const heal = trg === 'ALLY_LIFE_HIT' && e.actions.some(a => a.do === 'VOID_TO_LIFE'), ultra = trg === 'ALLY_BLOCKED' || trg === 'ALLY_UNBLOCKED';
  if (!e.self || !(heal || ultra) || !cardHasKeyword(CARDS[src.id], '~Holy Life') || !zoneHears(p, 'HOLY_USED')) return;
  G.evQ.push({ type: 'FX', key: p.key, trig: 'HOLY_USED', src: null, ctx: { subject: src } });
}
/* STATIC SYM_ZERO to self: "this Spirit's symbol is fixed as zero" while its condition holds */
STATIC_FLAGS.push('SYM_ZERO');
const symZeroSelf = (p, s) => fxEntries(s).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'SYM_ZERO' && (!e.lv || e.lv.includes(lvNo(s))) && fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: s }));
/* STATIC REMAIN_MILL_OPP to own {match, n}: "once per turn, when your <match> would leave the Field due to opposing effects, you can discard n cards from the opposing decktop; when you've done so, one of those targets remains on the Field, exhausted".
   A depleted Spirit can't stay (official Q&A BSC48-023).
   shortcut: always taken while the opposing Deck holds n cards; ask the player when the leave path can wait for an answer */
{ const base = leaveHook;
  leaveHook = (p, s, why, battle) => {
    if (base(p, s, why, battle)) return true;
    if (!G || battle || s.noRemain || !G.fxBy || G.fxBy === p.key || !['destroyed', 'returned'].includes(why) || !p.spirits.includes(s) || deckDiscardLocked()) return false;
    const q = G.p[other(p.key)]; if (zoneStatic(q, 'DECK_SAFE')) return false;
    for (const src of fieldList(p)) for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'REMAIN_MILL_OPP' || e.to !== 'own' || src.remainMillT === G.turnNo || q.deck.length < (e.n || 1) || (e.lv && !e.lv.includes(lvNo(src))) || !fxMatch(CARDS[s.id], e.match, s) || !fxIf(p, q, e.if || {}, { selfInst: src })) continue;
      src.remainMillT = G.turnNo; const d = q.deck.splice(0, e.n || 1); q.trash.push(...d); s.exhausted = true; log(`${CARDS[src.id].name}: ${d.map(x => CARDS[x.id].name).join(', ')} are discarded from ${poss(q)} decktop; ${CARDS[s.id].name} remains on the Field, exhausted.`); return true;
    }
    return false;
  }; }
/* SWAP_IN from:'trash' with self: "switch a <match> Spirit card in your Trash with this Spirit in refreshed state": this Spirit goes to the Trash (official Q&A CB24-029) */
{ const X = FX_ACTIONS.SWAP_IN, { chk, txt, can, run } = X, L = (c, a) => c.p.spirits.includes(c.src) ? c.p.trash.filter(h => CARDS[h.id].type === 'Spirit' && !trashLocked(h) && fxMatch(CARDS[h.id], a.match, h) && buddyFits(c.p, h, c.src)) : [];
  X.chk = a => a.from == null ? chk(a) : a.from === 'trash' && a.self === true && hasMatch(a.match) && kwKeys(a, ['match', 'self', 'from']);
  X.txt = a => a.from ? 'this Spirit changes places with a matching card in your Trash, refreshed' : txt(a); X.can = (c, a) => a && a.from ? L(c, a).length > 0 : can(c, a);
  X.run = async (c, a) => { if (!a.from) return run(c, a); c.ctx.did = false; const T = L(c, a); if (!T.length) return;
    const t = c.p.cpu ? T.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : T.length < 2 ? T[0] : await chooseCard(c, T, `✨ ${CARDS[c.src.id].name}`, 'Change places with which card in your Trash?', true); if (!t) return;
    removeFrom(c.p.trash, t); const from = CARDS[c.src.id].name; swapPlaces(c.p, c.src, t, 'trash', true); c.ctx.did = true; log(`${from} changes places with ${CARDS[t.id].name} from the Trash, refreshed.`); checkDepletion(c.p); io.view({ type: 'board' }); }; }
/* VOID_TO_CARD perOppExhausted: "put n cores ... for each exhausted opposing Spirit/Ultimate" */
{ const X = FX_ACTIONS.VOID_TO_CARD, { chk, txt, can, run } = X, rest = a => (({ perOppExhausted, ...r }) => r)(a), k = c => c.opp.spirits.filter(s => s.exhausted).length;
  X.chk = a => (a.perOppExhausted == null || a.perOppExhausted === true) && chk(rest(a)); X.txt = a => txt(rest(a)) + (a.perOppExhausted ? ' for each exhausted opposing Spirit / Ultimate' : '');
  X.can = (c, a) => a && a.perOppExhausted ? k(c) > 0 && can(c, rest(a)) : can(c, a); X.run = async (c, a) => { if (!a.perOppExhausted) return run(c, a); const n = k(c); if (!n) { c.ctx.did = false; return; } await run(c, { ...rest(a), n: a.n * n }); }; }
/* condition ctrlSoulUnder {match}: such a card on your Field, in your Soul State or under a card of your Field ("including being in Soul State / pre-Advent condition") */
const FX_COND29 = { ctrlSoulUnder: { ok: hasMatch, is: (o, v) => { const F = fieldList(o); return F.concat(o.soulState, ...F.map(f => f.under || [])).some(f => fxMatch(CARDS[f.id], v, f)); } } };
Object.assign(FX_COND2, FX_COND29); FX_COND_KEYS.add('ctrlSoulUnder');
