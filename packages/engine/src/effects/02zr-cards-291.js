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
/* ---- schema 716 ---- */
/* conditions: soulInCount = the Soul Core lies in your Count Area */
const FX_COND30 = { soulInCount: { ok: v => typeof v === 'boolean', is: (o, v) => !!o.soulCount === v } };
Object.assign(FX_COND2, FX_COND30); FX_COND_KEYS.add('soulInCount');
/* per {type:'Returned'}: cards the last RETURN_TRASH all / OPP_TRASH_TO_DECKBOTTOM of this effect moved */
PER_TYPES.push('Returned'); PER_TXT.Returned = 'cards returned';
{ const base = perCount; perCount = (owner, q, opp, ctx) => q.type === 'Returned' ? (ctx && ctx.returnedN) || 0 : base(owner, q, opp, ctx); }
{ const X = FX_ACTIONS.RETURN_TRASH, { run } = X; X.run = async (c, a) => { const n = a.all ? X.cands(c, a).length : 0; await run(c, a); if (a.all) c.ctx.returnedN = n; }; }
/* OPP_TRASH_TO_DECKBOTTOM {n}: "return up to n cards from the opposing Trash to the deckbottom"; MILL_OPP perReturned: "for each card this effect returns, discard a card from the opposing decktop" (one discard) */
FX_ACTIONS.OPP_TRASH_TO_DECKBOTTOM = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 9, txt: a => `return up to ${a.n} cards from the opposing Trash to the bottom of their Deck`,
  cands: c => c.opp.trash.filter(t => !trashSafe(t, c)), can: (c, a) => FX_ACTIONS.OPP_TRASH_TO_DECKBOTTOM.cands(c, a).length > 0,
  run: async (c, a) => { let k = 0; for (; k < a.n; k++) { const L = FX_ACTIONS.OPP_TRASH_TO_DECKBOTTOM.cands(c, a); if (!L.length) break;
      const t = c.p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Which card goes to the bottom of the opposing Deck (${k + 1} of up to ${a.n})?`, k > 0); if (!t) break; removeFrom(c.opp.trash, t); c.opp.deck.push(t); }
    c.ctx.returnedN = k; c.ctx.did = k > 0; log(`${CARDS[c.src.id].name}: ${k} card${k === 1 ? '' : 's'} from ${poss(c.opp)} Trash go to the bottom of their Deck.`); io.view({ type: 'board' }); } };
{ const X = FX_ACTIONS.MILL_OPP, { chk, txt, run, can } = X; X.chk = a => a.perReturned == null ? chk(a) : a.perReturned === true && kwKeys(a, ['perReturned']); X.txt = a => a.perReturned ? 'discard as many cards from the opposing decktop' : txt(a);
  X.can = (c, a) => a && a.perReturned ? c.opp.deck.length > 0 : !can || can(c, a); X.run = async (c, a) => { if (!a.perReturned) return run(c, a); if (!c.ctx.returnedN) { c.ctx.did = false; return; } await run(c, { do: 'MILL_OPP', n: c.ctx.returnedN }); }; }
/* EXHAUST_SAFE_TURN: "during this turn, all your Spirits can't be exhausted by opposing effects": belongs to the player, so a Spirit summoned later has it too */
FX_ACTIONS.EXHAUST_SAFE_TURN = { chk: a => kwKeys(a, []), txt: () => "during this turn, your Spirits can't be exhausted by opposing effects", can: () => true, run: async c => { c.p.exhSafeT = G.turnNo; c.ctx.did = true; log(`${_pn(c)}: ${poss(c.p)} Spirits can't be exhausted by opposing effects this turn.`); } };
const exhSafe = (o, t) => !!G && o.exhSafeT === G.turnNo && o.spirits.includes(t) && !isUlt(t) && (KIND_ONLY ? KIND_ONLY === 'exhaust' : !!FX_CUR && !!FX_CUR.act && FROM_KINDS.exhaust.test(FX_CUR.act));
/* OPP_CORES_TO_RESERVE didStay: the next action's if:{prev:true} asks whether the Spirit that lost a core was not depleted by it; one that "remains on the Field" after a depletion counts as depleted (official Q&A CB23-056) */
{ const X = FX_ACTIONS.OPP_CORES_TO_RESERVE, { chk, txt, run } = X, rest = a => (({ didStay, ...r }) => r)(a);
  X.chk = a => (a.didStay == null || (a.didStay === true && a.targets === 1)) && chk(rest(a)); X.txt = a => txt(rest(a));
  X.run = async (c, a) => { if (!a.didStay) return run(c, a); const on = c.opp.spirits.map(s => [s, totalCores(s), CARDS[s.id].levels[0].cores + lvCostUp(s)]); await run(c, rest(a));
    c.ctx.did = on.some(([s, n, need]) => totalCores(s) < n && n - a.each >= need && c.opp.spirits.includes(s)); }; }
/* DESTROY_ANY coresIn: "with 1/3 cores on it" */
{ const X = FX_ACTIONS.DESTROY_ANY, { chk, cands, txt } = X, ok = a => Array.isArray(a.coresIn) && a.coresIn.length > 0 && a.coresIn.every(n => Number.isInteger(n) && n >= 0 && n <= 20);
  X.chk = a => { if (a.coresIn == null) return chk(a); const { coresIn, ...r } = a; return ok(a) && a.kind === 'spirit' && chk({ ...r, coresLe: 20 }); };
  X.txt = a => a.coresIn ? `destroy a Spirit (yours or the opponent's) with ${a.coresIn.join('/')} cores` : txt(a); X.cands = (c, a) => cands(c, a).filter(s => !a.coresIn || a.coresIn.includes(totalCores(s))); }
/* DESTROY_EACH_CORES {cores}: "destroy opposing Spirits with 0/1/2 cores on them, one of each", at the same time */
FX_ACTIONS.DESTROY_EACH_CORES = { chk: a => kwKeys(a, ['cores']) && Array.isArray(a.cores) && a.cores.length > 0 && a.cores.every(n => Number.isInteger(n) && n >= 0 && n <= 20), txt: a => `destroy opposing Spirits with ${a.cores.join('/')} cores, one of each`,
  cands: (c, a) => c.opp.spirits.filter(s => !isUlt(s) && a.cores.includes(totalCores(s))), can: (c, a) => FX_ACTIONS.DESTROY_EACH_CORES.cands(c, a).length > 0,
  run: async (c, a) => { const T = []; for (const n of a.cores) { const L = FX_ACTIONS.DESTROY_EACH_CORES.cands(c, a).filter(s => totalCores(s) === n); if (!L.length) continue;
      const t = L.length < 2 ? L[0] : c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap a Spirit with ${n} core${n === 1 ? '' : 's'} to destroy (glowing).`); if (t) T.push(t); }
    for (const t of T) removeSpirit(c.opp, t, 'destroyed', true); c.ctx.destroyedN = T.filter(t => !c.opp.spirits.includes(t)).length; c.ctx.did = c.ctx.destroyedN > 0; checkDepletion(c.opp); io.view({ type: 'board' }); } };
/* VOID_TO_MATCHING diffName: "to every differently-named <match>": one of each name */
{ const X = FX_ACTIONS.VOID_TO_MATCHING, { chk, txt, cands, run } = X, rest = a => (({ diffName, ...r }) => r)(a); let only = null;
  X.chk = a => (a.diffName == null || (a.diffName === true && a.all === true)) && chk(rest(a)); X.txt = a => txt(rest(a)) + (a.diffName ? ' with different names' : ''); X.cands = (c, a) => cands(c, a).filter(t => !only || only.includes(t));
  X.run = async (c, a) => { if (!a.diffName) return run(c, a); const N = new Map(), P = []; for (const t of X.cands(c, a)) N.set(nameOf(t), (N.get(nameOf(t)) || []).concat(t));
    for (const L of N.values()) P.push(L.length < 2 ? L[0] : c.p.cpu ? L.slice().sort((x, y) => x.cores - y.cores)[0] : (await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the ${esc(CARDS[L[0].id].name)} that receives the core (glowing).`)) || L[0]);
    only = P; try { await run(c, rest(a)); } finally { only = null; } }; }
/* TREAT_HIGH_WHILE {n, match}: "during this turn, n <match> Spirits are treated as being on their highest levels", only while they match (official Q&A CB24-071: lost after a Change, back when they match again) */
FX_ACTIONS.TREAT_HIGH_WHILE = { chk: a => kwKeys(a, ['n', 'match']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && hasMatch(a.match), txt: a => `during this turn, ${a.n} of your matching Spirits are treated as being on their highest level`,
  cands: (c, a) => c.p.spirits.filter(s => fxMatch(CARDS[s.id], a.match, s) && !highWhile(s)), can: (c, a) => FX_ACTIONS.TREAT_HIGH_WHILE.cands(c, a).length > 0,
  run: async (c, a) => { let k = 0; for (; k < a.n; k++) { const L = FX_ACTIONS.TREAT_HIGH_WHILE.cands(c, a); if (!L.length) break; const t = L.length <= a.n - k ? L[0] : c.p.cpu ? L.slice().sort((x, y) => (+!!x.exhausted - +!!y.exhausted) || lvNo(x) - lvNo(y))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap a Spirit for its highest level (${k + 1}/${a.n}).`); if (!t) break;
      t.lvHiIf = { t: G.turnNo, m: a.match }; log(`${_nm(c)}: ${CARDS[t.id].name} is treated as being on its highest level this turn.`); } c.ctx.did = k > 0; io.view({ type: 'board' }); } };
const highWhile = i => !!i.lvHiIf && i.lvHiIf.t === G.turnNo && fxMatch(CARDS[i.id], i.lvHiIf.m, i);
/* DREW_BY {match}: "when you draw via your <match> effect" */
FX_TRIGGERS.push('DREW_BY'); FX_TRIGGER_TEXT.DREW_BY = 'When you draw via your X effect';
{ const base = drawnEv; drawnEv = (p, k) => { base(p, k); const s = k && G && !G.over && G.evQ && G.fxBy === p.key ? G.fxSrc : null; if (s && zoneHears(p, 'DREW_BY')) G.evQ.push({ type: 'FX', key: p.key, trig: 'DREW_BY', src: null, ctx: { subject: s } }); }; }
/* card field removedCost: "this card in the Removed Zone is Cost N" for matches and payments (06c handCostSet, ccost) */
const inRemoved = h => !!G && (G.p.player.removed.includes(h) || G.p.opponent.removed.includes(h));
const remInst = h => CARDS[h.id].removedCost != null ? h : undefined, remCost = h => { const k = CARDS[h.id]; return k.removedCost != null && inRemoved(h) ? k.removedCost : k.cost; };
/* ---- v717 ---- */
/* STATIC CORE_PLUS {n}: "you gain +N cores in the Core Step" (drawPlusOf); Burst condition OPP_GRAND_SKILL; magic.once 'GAME' = "(Once per Game: Same Name)" */
STATIC_FLAGS.push('CORE_PLUS');
/* trashNamesGe {n, match}: "N or more differently named <match> cards in your Trash" */
const FX_COND31 = { trashNamesGe: { ok: v => !!v && Number.isInteger(v.n) && v.n >= 1 && v.n <= 20 && hasMatch(v.match), is: (o, v) => new Set(o.trash.filter(t => fxMatch(CARDS[t.id], v.match, t)).map(nameOf)).size >= v.n } };
Object.assign(FX_COND2, FX_COND31); FX_COND_KEYS.add('trashNamesGe');
/* DESTROY_EVERY pure: "the effects of the destroyed Spirits can't activate; this can't be prevented by either player's effects". A Grandwalker Nexus that is treated as a Spirit is not reached (official Q&A CB23-060). */
{ const X = FX_ACTIONS.DESTROY_EVERY, { chk, run, txt } = X, rest = a => (({ pure, ...r }) => r)(a);
  X.chk = a => (a.pure == null || a.pure === true) && chk(rest(a)); X.txt = a => txt(rest(a)) + (a.pure ? "; their effects can't activate, and no effect prevents it" : '');
  X.run = async (c, a) => { if (!a.pure) return run(c, a); const un = G.fxUnprev; G.fxUnprev = 'both'; c.ctx.did = false;
    try { for (const q of [c.opp, c.p]) for (const s of q.spirits.filter(x => !isUlt(x) && !isGW(x) && fxMatch(CARDS[x.id], a.match || { costGe: 0 }, x) && (a.costLe == null || ccost(CARDS[x.id], x) <= a.costLe) && (a.bpLe == null || bpOf(x) <= a.bpLe) && (a.costIs == null || ccost(CARDS[x.id], x) === a.costIs))) {
      s.noFx = s.noRemain = true; if (removeSpirit(q, s, 'destroyed', q === c.opp) !== 'safe') c.ctx.did = true; delete s.noRemain; if (q.spirits.includes(s)) s.noFx = false; } } finally { G.fxUnprev = un; }
    checkDepletion(c.p); checkDepletion(c.opp); io.view({ type: 'board' }); }; }
/* BOUNCE_OPP orBattling (kind 'any'): "either the opposing battling Spirit, or an opposing Nexus" */
{ const X = FX_ACTIONS.BOUNCE_OPP, { chk, cands, txt } = X, rest = a => (({ orBattling, ...r }) => r)(a);
  X.chk = a => (a.orBattling == null || (a.orBattling === true && a.kind === 'any')) && chk(rest(a)); X.txt = a => a.orBattling ? `return the opposing battling Spirit or an opposing Nexus to the ${a.to === 'hand' ? 'Hand' : 'bottom of the Deck'}` : txt(a);
  X.cands = (c, a) => cands(c, a).filter(t => !a.orBattling || c.opp.nexus.includes(t) || ((t === G.attacker || t === G.blocker) && !isUlt(t))); }
/* LOOK_SORT {n}: "you can look at N cards from your decktop and return them one by one to the decktop or deckbottom": only that player sees them, the log names none (official Q&A CB26-056) */
FX_ACTIONS.LOOK_SORT = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5, txt: a => `look at ${a.n} cards from your decktop and return each to the decktop or the deckbottom`, can: c => c.p.deck.length > 0,
  run: async (c, a) => { const L = c.p.deck.slice(0, a.n); c.ctx.did = L.length > 0; if (!L.length || c.p.cpu) return;      // shortcut: the CPU keeps the order, it does not rate its next draws; upgrade with a CPU draw plan
    let up = 0, down = 0; while (L.length) { const v = await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: 'Only you see these cards. Return them one by one; the last one put on the decktop is drawn first.', cards: cardIds(L), buttons: L.flatMap((x, i) => [{ label: `${CARDS[x.id].name}: Decktop`, cls: 'primary', value: 't' + i }, { label: `${CARDS[x.id].name}: Deckbottom`, cls: 'purple', value: 'b' + i }]) }, c.p.key);
      const i = Math.max(0, Math.min(L.length - 1, Number(String(v || 't0').slice(1)) || 0)), x = L.splice(i, 1)[0]; removeFrom(c.p.deck, x); if (String(v || 't0')[0] === 'b') { c.p.deck.push(x); down++; } else { c.p.deck.splice(0, 0, x); up++; } }
    log(`${CARDS[c.src.id].name}: ${who(c.p)} looked at ${up + down} cards: ${up} to the decktop, ${down} to the deckbottom.`); io.view({ type: 'board' }); } };
/* LOCK_BRAVED {name}: "during this turn, a Spirit (yours or the opponent's; the CPU never locks its own) that is braved to <name> can't attack/block" */
FX_ACTIONS.LOCK_BRAVED = { chk: a => kwKeys(a, ['name']) && hasMatch({ name: a.name }), txt: a => `during this turn, one Spirit braved to "${a.name.join('/')}" can't attack/block`,
  cands: (c, a) => (c.p.cpu ? [c.opp] : [c.opp, c.p]).flatMap(q => q.spirits.filter(s => !isUlt(s) && !s.noAB && (q === c.p || !fxImmune(q, s, c)) && bravesOf(s).some(b => fxMatch(CARDS[b.id], { name: a.name }, b)))), can: (c, a) => FX_ACTIONS.LOCK_BRAVED.cands(c, a).length > 0,
  run: async (c, a) => { const L = FX_ACTIONS.LOCK_BRAVED.cands(c, a); c.ctx.did = false; if (!L.length) return; const t = L.length < 2 ? L[0] : c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the Spirit that can't attack/block this turn (glowing).`); if (!t) return;
    t.noAB = true; t.noABTurn = G.turnNo; c.ctx.did = true; log(`${_nm(c)}: ${CARDS[t.id].name} can't attack/block during this turn.`); io.view({ type: 'board' }); } };
