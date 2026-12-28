/* Card input of v0.290.0: small generic additions (schemas 711, 712). */
/* OPP_CORES_TO_RESERVE didDepl: "and when depletes, ...": the next action's if:{prev:true} asks whether this very effect depleted something, not whether cores moved (BS61-X03) */
{ const X = FX_ACTIONS.OPP_CORES_TO_RESERVE, { chk, txt, run } = X, rest = a => (({ didDepl, ...r }) => r)(a);
  X.chk = a => (a.didDepl == null || a.didDepl === true) && chk(rest(a)); X.txt = a => txt(rest(a));
  X.run = async (c, a) => { if (!a.didDepl) return run(c, a); const on = c.opp.spirits.slice(); await run(c, rest(a)); c.ctx.did = on.some(s => !c.opp.spirits.includes(s)); }; }
/* UNBLOCKABLE_PICK self: "during this turn, this Spirit can't be blocked" */
{ const X = FX_ACTIONS.UNBLOCKABLE_PICK, { chk, txt, can, run } = X;
  X.chk = a => a.self == null ? chk(a) : kwKeys(a, ['self']) && a.self === true; X.txt = a => a.self ? "this Spirit can't be blocked during this turn" : txt(a);
  X.can = (c, a) => a.self ? c.p.spirits.includes(c.src) : can(c, a);
  X.run = async (c, a) => { if (!a.self) return run(c, a); c.ctx.did = c.p.spirits.includes(c.src); if (!c.ctx.did) return; c.src.noBlockTurn = G.turnNo; log(`${_pn(c)} can't be blocked during this turn.`); }; }
/* Cards revealed from your deck.
   REVEALED_SET: "this card revealed from the deck can be set" (as a Burst; the set one before goes to the Trash, so the CPU only fills an empty Burst Area).
   REVEALED_BURST: "... you can immediately activate the following Burst": declared while the cards are shown, resolved right after the revealing effect and before everything that comes from it (official Q&A CB28-RV007, BS66-030). */
const revealedOne = c => c.p.revealed.includes(c.src) && !!CARDS[c.src.id].burst;
FX_ACTIONS.REVEALED_SET = { chk: a => kwKeys(a, []), txt: () => 'set this card as a Burst', can: c => revealedOne(c) && !(c.p.cpu && c.p.burst),
  run: async c => { c.ctx.did = revealedOne(c); if (!c.ctx.did) return; removeFrom(c.p.revealed, c.src); setBurst(c.p, c.src, false); io.view({ type: 'board' }); await fireBurstSet(c.p); } };
FX_ACTIONS.REVEALED_BURST = { chk: a => kwKeys(a, []), txt: () => 'immediately activate the Burst of this card', can: c => revealedOne(c) && !burstLocked(c.p) && c.p.noBurstTurn !== G.turnNo && G.noBurst !== c.p.key && G.noBurst !== 'both' && !burstKindLocked(c.p, c.src),
  run: async c => { c.ctx.did = FX_ACTIONS.REVEALED_BURST.can(c); if (!c.ctx.did) return; removeFrom(c.p.revealed, c.src); let k = 0; while (G.evQ[k] && G.evQ[k].type === 'NOW') k++; G.evQ.splice(k, 0, { type: 'NOW', key: c.p.key, src: c.src }); } };
async function nowBurst(p, b) { if (!await maybeBurst1(p, 'NOW', { force: true, fromPool: b })) { p.trash.push(b); log(`${CARDS[b.id].name} can't be activated now and goes to the Trash.`); } }
/* CONTRACT_SKILL: "after your Contract Skill resolves", heard on the Field and in the Hand */
FX_TRIGGERS.push('CONTRACT_SKILL'); FX_TRIGGER_TEXT.CONTRACT_SKILL = 'After your Contract Skill resolves';
const FX_COND20 = {
  byBurstFx: { ok: v => typeof v === 'boolean', is: (o, v) => (!!FX_CUR && FX_CUR.burst === true) === v },      // "besides via Burst effects"
};
Object.assign(FX_COND2, FX_COND20); for (const k of Object.keys(FX_COND20)) FX_COND_KEYS.add(k);
/* manifest.mirageGe: "this set Mirage can Mani while you have N counters or more, treating the Soul Core as sent to the Trash" (Once per Turn: Same Name) */
const maniMirage = (p, inst) => { const n = (CARDS[inst.id].manifest || {}).mirageGe; return n != null && p.mirage === inst && inst.mirage === true && p.count >= n && !(p.onceUsed && p.onceUsed['maniFree:' + nameOf(inst)] === G.turnNo); };
/* trashTrigger summon: "when sent from the deck to the Trash by the effect of your <by>, this card can be summoned" (its cost is paid) */
async function trashSummon(c, x) {
  const d = { ...c, src: x, ctx: {} }, a = { do: 'SUMMON_THIS' }, k = CARDS[x.id]; if (!FX_ACTIONS.SUMMON_THIS.can(d, a)) return;
  if (!c.p.cpu && !await ask({ title: `✨ ${k.name}`, peek: true, wide: true, html: 'It was sent to the Trash from your Deck. Summon it (paying its cost)?', cards: cardIds([x]), buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, c.p.key)) return;
  await actRun(d, a);
}
/* SET_SELF_MIRAGE: "then you can set this card" on a resolving Magic: its Mirage cost is paid (official Q&A CB30-069, CB31-023); the effect sets it, so the once-a-turn action of the Main Step is not used up */
FX_ACTIONS.SET_SELF_MIRAGE = { chk: a => kwKeys(a, []), txt: () => 'set this card as your Mirage by paying its Mirage cost', can: c => c.p.limbo === c.src && !c.src.fromTrash && !!CARDS[c.src.id].mirage && mirageCost(c.p, CARDS[c.src.id]) <= coresAvailable(c.p),
  run: async c => { const p = c.p, k = CARDS[c.src.id]; c.ctx.did = false; if (!FX_ACTIONS.SET_SELF_MIRAGE.can(c)) return; const n = mirageCost(p, k); let plan = null;
    if (!p.cpu && wantPayChoice(p, n, 0)) { plan = await askPayment(p, k, n, 0); if (!plan) return; } payCost(p, n, plan); checkDepletion(p); c.src.toMirage = true; c.ctx.did = true; } };
/* STATIC REMAIN_CORE: "when this Spirit would leave the Field by opposing effects, by sending a core from it to the Trash it remains, exhausted": not when its last level would be lost (official Q&A SD61-003) */
STATIC_FLAGS.push('REMAIN_CORE');
function remainCore(p, q, s) {
  if (totalCores(s) - 1 < minCores(CARDS[s.id], p) || !fxEntries(s).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'REMAIN_CORE' && (!e.lv || e.lv.includes(lvNo(s))) && fxIf(p, q, e.if || {}, { selfInst: s }))) return false;
  if (s.cores > 0) { s.cores--; p.trashCores.n++; } else { s.soul = false; p.trashCores.soul = true; }
  s.exhausted = true; log(`${CARDS[s.id].name}: a core from it goes to the Trash; it remains on the Field, exhausted.`); return true;
}
/* TRASH_SELF_TO_TOP: "return this card from the Trash to the decktop" */
FX_ACTIONS.TRASH_SELF_TO_TOP = { chk: a => kwKeys(a, []), txt: () => 'return this card from the Trash to the top of your Deck', can: c => c.p.trash.includes(c.src),
  run: async c => { c.ctx.did = removeFrom(c.p.trash, c.src); if (!c.ctx.did) return; c.p.deck.unshift(c.src); log(`${CARDS[c.src.id].name} returns to the top of the Deck.`); io.view({ type: 'board' }); } };
/* REVEAL_BOTTOM {n, match?, per?}: "reveal N cards from your decktop. For each <match> among them, ... Return the revealed cards to the deckbottom": per = an action with "total", run with total = the number of matching cards */
FX_ACTIONS.REVEAL_BOTTOM = { chk: a => kwKeys(a, ['n', 'match', 'per']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 7 && (a.match == null) === (a.per == null) && (a.match == null || (hasMatch(a.match) && !!FX_ACTIONS[a.per.do] && a.per.total === 1 && FX_ACTIONS[a.per.do].chk(a.per))),
  txt: a => `reveal ${a.n} cards from your decktop${a.per ? `, for each matching card: ${FX_ACTIONS[a.per.do].txt(a.per)}` : ''}, then return them to the deckbottom`, can: c => c.p.deck.length > 0,
  run: async (c, a) => {
    const p = c.p; p.revealed = p.deck.splice(0, a.n); c.ctx.did = p.revealed.length > 0; if (!c.ctx.did) return; log(`${_nm(c)}: reveals ${p.revealed.map(x => CARDS[x.id].name).join(', ')}.`);
    const n = a.match ? p.revealed.filter(x => fxMatch(CARDS[x.id], a.match, x)).length : 0; await revealedFx(p);
    if (n && !G.over) await actRun(c, { ...a.per, total: Math.min(n, 7) });
    p.deck.push(...p.revealed.splice(0));
  } };
/* ---- batch c ---- */
/* ALLY_REFRESHED {match}: "when your <match> refreshes": fired beside REFRESHED (an effect refreshed it; the Refresh Step is no event) */
FX_TRIGGERS.push('ALLY_REFRESHED'); FX_TRIGGER_TEXT.ALLY_REFRESHED = 'When your Spirit refreshes';
/* STATIC REMAIN_REMOVE {match}: "when this Spirit would leave the Field by opposing effects, by putting a <match> card from your Hand onto the Removed Zone it remains, exhausted".
   STATIC REMOVED_KEEP {zone:'removed', match}: "when your <match> Spirits would leave the Field by the opponent, by discarding this card from the Removed Zone one of them remains, exhausted".
   A depleted Spirit can't be kept (official Q&A BS66-013, BS62-039).
   shortcut: always taken, as REMAIN_DISCARD; ask the player when the leave path can wait for an answer */
STATIC_FLAGS.push('REMAIN_REMOVE', 'REMOVED_KEEP');
STATIC_PARSE.REMAIN_REMOVE = (e, o) => { if (!hasMatch(e.match)) return 'needs "match" (the Hand card)'; o.match = e.match; return null; };
STATIC_PARSE.REMOVED_KEEP = (e, o) => { if (!hasMatch(e.match) || e.zone !== 'removed') return 'needs zone "removed" and "match"'; o.match = e.match; o.zone = 'removed'; return null; };
{ const base = leaveHook;
  leaveHook = (p, s, why, battle) => {
    if (base(p, s, why, battle)) return true;
    if (!G || s.noRemain || !['destroyed', 'returned'].includes(why) || !p.spirits.includes(s)) return false;
    const q = G.p[other(p.key)], fx = !battle && !!G.fxBy && G.fxBy !== p.key; if (!fx && !battle) return false;
    const own = fx && fxEntries(s).map(x => x.e).find(e => e.trigger === 'STATIC' && e.flag === 'REMAIN_REMOVE' && (!e.lv || e.lv.includes(lvNo(s))) && fxIf(p, q, e.if || {}, { selfInst: s }) && p.hand.filter(h => fxMatch(CARDS[h.id], e.match)).length > (p.remainDue || 0));
    if (own) { p.remainDue = (p.remainDue || 0) + 1; s.exhausted = true; G.evQ.push({ type: 'REMAIN_DISCARD', key: p.key, inst: s, act: { do: 'HAND_TO_REMOVED', match: own.match } }); log(`${CARDS[s.id].name} remains on the Field, exhausted, by putting a card from the Hand onto the Removed Zone.`); return true; }
    const r = !removedLocked(p) && p.removed.find(x => !x.faceDown && (CARDS[x.id].effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'REMOVED_KEEP' && fxMatch(CARDS[s.id], e.match, s)));
    if (!r) return false;
    removeFrom(p.removed, r); p.trash.push(r); s.exhausted = true; log(`${CARDS[r.id].name} is discarded from the Removed Zone: ${CARDS[s.id].name} remains on the Field, exhausted.`); return true;
  }; }
/* OWN_LIFE_TO_ALLY {match}: "send one of your Life to any of your <match>" */
FX_ACTIONS.OWN_LIFE_TO_ALLY = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'send one of your Life to one of your matching Spirits', cands: (c, a) => c.p.spirits.filter(s => fxMatch(CARDS[s.id], a.match, s)),
  can: (c, a) => c.p.life > 1 && FX_ACTIONS.OWN_LIFE_TO_ALLY.cands(c, a).length > 0,
  run: async (c, a) => { c.ctx.did = false; const L = FX_ACTIONS.OWN_LIFE_TO_ALLY.cands(c, a); if (c.p.life <= 1 || !L.length) return; const t = c.p.cpu || L.length < 2 ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Which Spirit gets the core from your Life (glowing)?`); if (!t) return;
    await lifeTakeAsk(c.p, 1, t); c.ctx.did = true; log(`${CARDS[c.src.id].name}: a Life of ${poss(c.p)} moves to ${CARDS[t.id].name}.`); io.view({ type: 'board' }); } };
/* HAND_SAME_COST_TO_REMOVED {n}: "put n cards with the same cost from your Hand onto the Removed Zone" */
{ const sets = (p, a) => { const m = {}; for (const h of p.hand) (m[CARDS[h.id].cost] = m[CARDS[h.id].cost] || []).push(h); return Object.values(m).filter(L => L.length >= a.n); };
  FX_ACTIONS.HAND_SAME_COST_TO_REMOVED = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 2 && a.n <= 5, txt: a => `put ${a.n} cards with the same cost from your Hand onto the Removed Zone`, can: (c, a) => sets(c.p, a).length > 0,
    run: async (c, a) => { c.ctx.did = false; let pool = sets(c.p, a).flat(); if (!pool.length) return; const got = [];
      while (got.length < a.n) { if (got.length === 1) pool = pool.filter(x => CARDS[x.id].cost === CARDS[got[0].id].cost); const t = c.p.cpu || pool.length === a.n - got.length ? pool[0] : await chooseCard(c, pool, `✨ ${CARDS[c.src.id].name}`, `Put which card onto the Removed Zone (${got.length + 1} of ${a.n}, all with the same cost)?`, false) || pool[0]; got.push(t); pool = pool.filter(x => x !== t); }
      for (const t of got) { removeFrom(c.p.hand, t); toRemoved(c.p, t); } c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${got.map(x => CARDS[x.id].name).join(', ')} are put onto the Removed Zone.`); io.view({ type: 'board' }); } }; }
/* GW_CORES_EACH {n, targets, costLe}: "send n cores each from <targets> opposing Cost costLe or less Grandwalker Nexuses to the Void" */
FX_ACTIONS.GW_CORES_EACH = { chk: a => kwKeys(a, ['n', 'targets', 'costLe']) && [a.n, a.targets].every(x => Number.isInteger(x) && x >= 1 && x <= 10) && Number.isInteger(a.costLe), txt: a => `send ${a.n} cores each from ${a.targets} opposing Cost ${a.costLe} or less Grandwalker Nexuses to the Void`,
  cands: (c, a) => c.opp.nexus.filter(x => isGW(x) && x.cores > 0 && ccost(CARDS[x.id], x) <= a.costLe && !fxImmune(c.opp, x)), can: (c, a) => FX_ACTIONS.GW_CORES_EACH.cands(c, a).length > 0,
  run: async (c, a) => { let L = FX_ACTIONS.GW_CORES_EACH.cands(c, a).sort((x, y) => y.cores - x.cores); c.ctx.did = false;
    for (let i = 0; i < a.targets && L.length; i++) { const t = c.p.cpu || L.length <= a.targets - i ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap an opposing Grandwalker Nexus (${i + 1}/${a.targets}, glowing).`) || L[0]; L = L.filter(x => x !== t);
      const k = Math.min(a.n, t.cores); t.cores -= k; c.opp.void += k; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${k} cores of ${CARDS[t.id].name} go to the Void.`); } checkDepletion(c.opp); io.view({ type: 'board' }); } };
/* OPP_CORES_TO_RESERVE eachPerMilled: "for each card discarded by your Crush, send a core from a single opposing Spirit" */
{ const X = FX_ACTIONS.OPP_CORES_TO_RESERVE, { chk, txt, run } = X, rest = a => (({ eachPerMilled, ...r }) => r)(a);
  X.chk = a => (a.eachPerMilled == null || (a.eachPerMilled === true && a.targets === 1 && a.each === 1)) && chk(rest(a)); X.txt = a => txt(rest(a)) + (a.eachPerMilled ? ' for each discarded card' : '');
  X.run = async (c, a) => a.eachPerMilled ? run(c, { ...rest(a), each: (c.ctx.milled || []).length }) : run(c, a); }
/* OPP_HAND_TAX: "during this turn, when any opposing Spirit / Ultimate would attack / block, unless the opponent puts a card from their Hand onto the Removed Zone, it can't". No immunity of the attacker counts, and a Hand that is unaffected can't pay (official Q&A BS70-083) */
FX_ACTIONS.OPP_HAND_TAX = { chk: a => kwKeys(a, []), txt: () => 'during this turn, opposing Spirits / Ultimates can only attack or block if the opponent puts a card from their Hand onto the Removed Zone', can: () => true,
  run: async c => { c.opp.handTax = { turn: G.turnNo, src: c.src }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${who(c.opp)} must put a Hand card onto the Removed Zone for each attack or block this turn.`); } };
const handTaxCands = p => p.hand.filter(h => !handSafe(h, p, { p: G.p[other(p.key)], opp: p, src: p.handTax.src, ctx: {} })), handTaxed = p => !!p.handTax && p.handTax.turn === G.turnNo;
async function payHandTax(p, s, verb) {
  if (!handTaxed(p)) return true; const L = handTaxCands(p), k = CARDS[s.id]; if (!L.length) { log(`${k.name} can't ${verb}: no Hand card can be put onto the Removed Zone.`); return false; }
  const t = p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard({ p }, L, `✋ ${k.name}`, `To ${verb}, put a card from your Hand onto the Removed Zone.`, true);
  if (!t) return false; removeFrom(p.hand, t); toRemoved(p, t); log(`${who(p)} ${p.cpu ? 'puts' : 'put'} ${CARDS[t.id].name} onto the Removed Zone so that ${k.name} can ${verb}.`); io.view({ type: 'board' }); return true;
}
{ const ok = blockTaxOK, pay = payBlockTax; blockTaxOK = (D, att, s) => ok(D, att, s) && (!handTaxed(D) || handTaxCands(D).length > 0); payBlockTax = async (D, att, s) => await pay(D, att, s) && await payHandTax(D, s, 'block'); }
/* STATIC REDUCTION_ALSO {colors, match}: "the reduction symbols of every <match> card in your Hand are also treated as <colours>" */
STATIC_FLAGS.push('REDUCTION_ALSO'); STATIC_PARSE.REDUCTION_ALSO = (e, o) => { if (!hasMatch(e.match) || !Array.isArray(e.colors) || !e.colors.every(x => COLORS.includes(x))) return 'needs "match" and "colors"'; o.match = e.match; o.colors = e.colors.slice(); return null; };
const reductionAs = (p, card) => { if (!G || !p.hand.some(h => h.id === card.id)) return card; const L = [];
  for (const f of fieldList(p)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'REDUCTION_ALSO' && (!e.lv || e.lv.includes(lvNo(f))) && fxMatch(card, e.match) && fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: f })) L.push(...e.colors);
  return L.length ? { ...card, reductionAlso: (card.reductionAlso || []).concat(L) } : card; };
/* zone 'burst': an effect of a card that is set as a Burst ("when ..., you can summon this set card"): no Burst activation, so "can't activate Bursts" does not stop it (official Q&A BS64-019) */
FX_ACTIONS.SUMMON_SET_SELF = { chk: a => kwKeys(a, []), txt: () => 'summon this set card without paying the cost', can: c => c.p.burst === c.src && !c.src.mirage && canPlaceFree(c.p, c.src),
  run: async c => { c.ctx.did = false; if (!FX_ACTIONS.SUMMON_SET_SELF.can(c)) return; c.p.burst = null; io.view({ type: 'board' }); if (await summonFree(c.p, c.src)) c.ctx.did = true; else c.p.burst = c.src; } };
/* DEPLOY_NAMED_TRASH_SOUL payN: "by paying n cost" */
{ const X = FX_ACTIONS.DEPLOY_NAMED_TRASH_SOUL, { chk, txt, can, run } = X, rest = a => (({ payN, ...r }) => r)(a), pay = a => ({ do: 'PAY_COST', n: a.payN });
  X.chk = a => (a.payN == null || (Number.isInteger(a.payN) && a.payN >= 1 && a.payN <= 5)) && chk(rest(a)); X.txt = a => a.payN ? txt(rest(a)).replace('without paying the cost', `by paying ${a.payN} cost`) : txt(a);
  X.can = (c, a) => can(c, rest(a)) && (!a.payN || FX_ACTIONS.PAY_COST.can(c, pay(a)));
  X.run = async (c, a) => { if (a.payN) { c.ctx.did = false; if (!X.can(c, a)) return; c.ctx.did = true; await FX_ACTIONS.PAY_COST.run(c, pay(a)); if (c.ctx.did === false) return; } return run(c, rest(a)); }; }
/* SUMMON_DISCARDED pay:true: "you can summon one of the discarded <match> cards" for its cost */
{ const X = FX_ACTIONS.SUMMON_DISCARDED, { chk, txt, can, run } = X, L = (c, a) => (c.ctx.discarded || []).filter(x => c.p.trash.includes(x) && fxMatch(CARDS[x.id], a.match) && canPlacePaid(c.p, x));
  X.chk = a => { const { pay, ...r } = a; return (pay == null || (pay === true && !a.any)) && chk(r); }; X.txt = a => a.pay ? 'summon a matching card that your effect discarded from the Hand (paying its cost)' : txt(a); X.can = (c, a) => a && a.pay ? L(c, a).length > 0 : can(c, a);
  X.run = async (c, a) => { if (!a.pay) return run(c, a); c.ctx.did = false; const T = L(c, a), t = !T.length ? null : c.p.cpu || T.length < 2 ? T[0] : await chooseCard(c, T, `✨ ${CARDS[c.src.id].name}`, 'Choose the discarded card to summon (you pay its cost).', true); if (!t) return;
    t.trashPay = true; removeFrom(c.p.trash, t); c.p.hand.push(t); const ok = await summonPaid(c.p, t); delete t.trashPay; if (ok) c.ctx.did = true; else { removeFrom(c.p.hand, t); c.p.trash.push(t); } }; }
/* OWN_FIELD_TO_REMOVED self:true: "you can put this Spirit onto the Removed Zone" */
{ const X = FX_ACTIONS.OWN_FIELD_TO_REMOVED, { chk, txt, cands } = X; X.chk = a => { const { self, ...r } = a; return self == null ? chk(a) : self === true && a.match == null && kwKeys(r, []); };
  X.txt = a => a.self ? 'put this Spirit onto your Removed Zone' : txt(a); X.cands = (c, a) => a.self ? c.p.spirits.filter(t => t === c.src && !t.token) : cands(c, a); }
