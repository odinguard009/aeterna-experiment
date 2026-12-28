/* Keywords of the sets before BS60 (v0.284.0, "the platform first"): Evolution, Friend, My Unit, Catalyze, Ultimate Trigger family, Trigger Counter, Zero Counter,
   Summon Bolt, Unsheathe, Armed Intervention, Soul Drive, A.T. Field. Rules: docs/ai/effect-format.md, "Schema 696". */
const kwKeys = (a, L) => Object.keys(a).every(k => k === 'do' || k === 'if' || (k === 'cost' && a.cost === true) || L.includes(k));
/* what p could pay for if these Spirits were already back in the Hand (their cores are in the Reserve then) */
function asIfReturned(p, L, fn) {
  const was = p.spirits.slice(), n = p.reserve.n, soul = p.reserve.soul;
  for (const t of L) { p.spirits.splice(p.spirits.indexOf(t), 1); p.reserve.n += t.cores; if (t.soul) p.reserve.soul = true; }
  try { return fn(); } finally { p.spirits.length = 0; p.spirits.push(...was); p.reserve.n = n; p.reserve.soul = soul; }
}
/* EVOLVE {match}: (Super) Evolution: "by returning this Spirit to the Hand, summon a <match> card from the Hand without paying the cost"; with: another of your Spirits returns too (Jogress).
   EVOLVE {from:'hand', match, pay}: Armor Evolution: "by returning your <match> Spirit to the Hand, summon this card paying <pay>" */
FX_ACTIONS.EVOLVE = { chk: a => hasMatch(a.match) && kwKeys(a, ['match', 'from', 'pay', 'with']) && (a.from == null ? a.pay == null : a.from === 'hand' && Number.isInteger(a.pay) && a.pay >= 0 && a.pay <= 9 && a.with == null) && (a.with == null || hasMatch(a.with)),
  txt: a => a.from ? `return one of your matching Spirits to the Hand and summon this card (paying ${a.pay})` : `return this Spirit${a.with ? ' and another matching Spirit' : ''} to the Hand and summon a matching card from the Hand without paying the cost`,
  hosts: (c, a) => a.from ? (c.p.hand.includes(c.src) ? c.p.spirits.filter(t => CARDS[t.id].type === 'Spirit' && fxMatch(CARDS[t.id], a.match, t) && asIfReturned(c.p, [t], () => canPlaceN(c.p, c.src, a.pay))) : [])
    : !c.p.spirits.includes(c.src) ? [] : !a.with ? [c.src] : c.p.spirits.filter(t => t !== c.src && fxMatch(CARDS[t.id], a.with, t) && FX_ACTIONS.EVOLVE.cards(c, a, t).length),
  cards: (c, a, t) => asIfReturned(c.p, t && t !== c.src ? [c.src, t] : [c.src], () => c.p.hand.filter(h => fxMatch(CARDS[h.id], a.match) && canPlaceFree(c.p, h))),
  can: (c, a) => { const H = FX_ACTIONS.EVOLVE.hosts(c, a); return H.length > 0 && (!!a.from || FX_ACTIONS.EVOLVE.cards(c, a, H[0]).length > 0); },
  run: async (c, a) => {
    const { p, src } = c, nm = CARDS[src.id].name; c.ctx.did = false; if (!FX_ACTIONS.EVOLVE.can(c, a)) return;
    const H = FX_ACTIONS.EVOLVE.hosts(c, a), t = H.length === 1 && !a.from ? H[0] : p.cpu ? H.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, H, `✨ ${nm}`, 'Return which Spirit to the Hand?', true);
    if (!t) return;
    let k = src;
    if (!a.from) { const L = FX_ACTIONS.EVOLVE.cards(c, a, t); k = p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, L, `✨ ${nm}`, 'Summon which card without paying the cost?', true); if (!k) return; }
    for (const x of a.from || t === src ? [t] : [src, t]) { bounceCard(p, x, 'hand'); if (p.spirits.includes(x)) return; }
    c.ctx.did = a.from ? await summonPaid(p, src, { costN: a.pay }) : await summonFree(p, k);
  } };
/* ALIGN {n, match}: My Unit: put n of your refreshed <match> Spirits beside this Spirit (the cost of a BY). Each of them hears ALIGNED; lining up changes nothing else. */
FX_TRIGGERS.push('ALIGNED'); FX_TRIGGER_TEXT.ALIGNED = 'When this Spirit is lined up for My Unit';
FX_ACTIONS.ALIGN = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 4 && hasMatch(a.match) && kwKeys(a, ['n', 'match']),
  txt: a => `line up ${a.n} of your matching refreshed Spirits beside this Spirit`,
  cands: (c, a) => c.p.spirits.filter(t => t !== c.src && !t.exhausted && !t.heavy && fxMatch(CARDS[t.id], a.match, t)),
  can: (c, a) => c.p.spirits.includes(c.src) && FX_ACTIONS.ALIGN.cands(c, a).length >= a.n,
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.ALIGN.can(c, a)) return; const got = [];
    for (let i = 0; i < a.n; i++) {
      const L = FX_ACTIONS.ALIGN.cands(c, a).filter(t => !got.includes(t)), t = c.p.cpu || L.length === a.n - i ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap a Spirit to line up beside it (glowing).`);
      if (!t) return; got.push(t);
    }
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: lined up with ${got.map(t => CARDS[t.id].name).join(' and ')}.`);
    for (const t of got) await fireFx(c.p, 'ALIGNED', t, { subject: c.src });
  } };
/* ACTIVATE_SET_BURST {soulBurst, colors, catalyze}: Catalyze and its kin: only a Soul Burst ({{Burst|s|...}}), of one of these colours. catalyze: the Burst knows it (condition viaCatalyze); True / Twinkle / War Catalyze do not count as Catalyze. */
const isSoulBurst = k => !!k.burst && (k.desc || '').toLowerCase().includes('{{burst|s|');
{ const X = FX_ACTIONS.ACTIVATE_SET_BURST, { chk, can, run } = X, rest = a => { const q = Object.assign({}, a); delete q.soulBurst; delete q.colors; delete q.catalyze; return q; };
  const fits = (c, a) => { const b = c.p.burst; return !(a.soulBurst || a.catalyze) || (!!b && isSoulBurst(CARDS[b.id]) && (!a.colors || ccolors(CARDS[b.id]).some(x => a.colors.includes(x)))); };
  X.chk = a => (a.soulBurst == null || a.soulBurst === true) && (a.catalyze == null || a.catalyze === true) && (a.colors == null || (Array.isArray(a.colors) && a.colors.length > 0 && a.colors.every(x => COLORS.includes(x)))) && chk(rest(a));
  X.can = (c, a) => can(c, a) && fits(c, a || {});
  X.run = async (c, a) => { if (!fits(c, a)) { c.ctx.did = false; return; } const was = c.p.catalyzing; c.p.catalyzing = !!a.catalyze; try { await run(c, rest(a)); } finally { c.p.catalyzing = was; } }; }
/* events the opponent answers at once, from the Field, the Hand or the Trash, before the effect that caused them goes on */
async function reactNow(p, trigger, ctx) {
  const opp = G.p[other(p.key)];
  for (const [zone, L] of [[null, fieldList(p)], ['hand', p.hand], ['trash', p.trash]]) for (const h of L.slice()) for (const { e, idx } of fxEntries(h)) {
    if (e.trigger !== trigger || (e.zone || null) !== zone || G.over || !L.includes(h) || (!zone && e.lv && !e.lv.includes(lvNo(h))) || ((e.once || e.onceGame) && usedThisTurn(p, h, idx, e))) continue;
    const c = { p, opp, src: h, ctx: Object.assign({ selfInst: h }, ctx) };
    if (!fxIf(p, opp, e.if, c.ctx) || !e.actions.some(a => (!a.if || fxIf(p, opp, a.if, c.ctx)) && actCan(c, a))) continue;
    if (e.optional && !p.cpu && !(await ask({ title: `✨ ${CARDS[h.id].name}`, peek: true, wide: true, html: `${esc(FX_TRIGGER_TEXT[trigger])}: ${esc(fxDescribe(e))}.`, cards: cardIds([h]), buttons: [{ label: 'Use it', cls: 'primary', value: true }, { label: 'Not now', cls: 'cancel', value: false }] }, p.key))) continue;
    if (e.once || e.onceGame) markUsed(p, h, idx, e);
    await runActions(c, e, trigger);
  }
}
/* Ultimate Trigger, times N (Double / Triple / Quad ...): one card at a time; each hit first lets the opponent answer (Trigger Counter, Guard), then counts. utHits = hits of this effect, timesPer type UtHits.
   OPP_UT_HIT: an opposing Ultimate Trigger hit (utCard, before the hit effects); UT_HIT: yours did. UT_GUARD {match}: "if the card that hit is <match>, it is guarded" = no hit. */
FX_TRIGGERS.push('OPP_UT_HIT', 'UT_HIT', 'OPP_FREE_SUMMON');
Object.assign(FX_TRIGGER_TEXT, { OPP_UT_HIT: 'When an opposing Ultimate Trigger hits', UT_HIT: 'When your Ultimate Trigger hits', OPP_FREE_SUMMON: 'When the opponent summons a Spirit/Brave without paying the cost (not by a Burst)' });
PER_TYPES.push('UtHits'); PER_TXT.UtHits = 'Ultimate Trigger hits';
{ const was = perCount; perCount = (o, q, opp, ctx) => q.type === 'UtHits' ? (ctx && ctx.utHits) || 0 : was(o, q, opp, ctx); }
FX_ACTIONS.ULT_TRIGGER = { chk: a => kwKeys(a, ['times', 'vs']) && (a.vs == null || a.vs === 'counter') && (a.times == null || (Number.isInteger(a.times) && a.times >= 2 && a.times <= 10)),
  txt: a => `${a.times ? `Ultimate Trigger x${a.times}` : 'Ultimate Trigger'}: send ${a.times || 'the'} opposing decktop card${a.times ? 's' : ''} to the Trash; a lower cost than this card is a hit`,
  can: c => c.opp.deck.length > 0,
  run: async (c, a) => {
    const cost = a.vs === 'counter' ? c.p.count : ccost(CARDS[c.src.id], c.src); c.ctx.utHit = false; c.ctx.utHits = 0; c.ctx.utCost = 0; c.ctx.did = false; let up = null;
    for (let i = 0; i < (a.times || 1) && !G.over; i++) {
      const x = c.opp.deck.shift(); if (!x) { log(`${_nmK(c)}: Ultimate Trigger - the opposing deck is empty, no hit.`); break; }
      c.opp.trash.push(x); turnNote(c.p, 'milled', c.src);
      const k = CARDS[x.id], g = { utCard: x, utSrc: c.src, guard: { on: false } }; if (up === null) up = await utPlus(c, k); let hit = k.cost + up < cost; c.ctx.utCost = k.cost + up;
      log(`${_nmK(c)}: Ultimate Trigger sends ${k.name} (cost ${k.cost + up}) from ${poss(c.opp)} Deck to the Trash - ${hit ? 'hit!' : 'no hit.'}`); await triggerShow(c.p, x.id, cost, hit); io.view({ type: 'board' });
      if (hit) { await reactNow(c.opp, 'OPP_UT_HIT', g); if (g.guard.on) { hit = false; log(`${k.name} is guarded: no hit.`); await triggerShow(c.p, x.id, cost, false, true); } }
      if (hit) { c.ctx.utHits++; c.ctx.utHit = c.ctx.did = true; }
    }
    if (c.ctx.utHits) await fireFx(c.p, 'UT_HIT', null, { subject: c.src });
  } };
FX_ACTIONS.UT_GUARD = { chk: a => kwKeys(a, ['match']) && (a.match == null || hasMatch(a.match)), txt: a => `guard${a.match ? ' if the card that hit matches' : ''}`,
  can: (c, a) => !!c.ctx.guard && !c.ctx.guard.on && (!a.match || fxMatch(CARDS[c.ctx.utCard.id], a.match)), run: async c => { c.ctx.guard.on = true; c.ctx.did = true; } };
/* USE_THIS {free, then, back}: "you can use the following effect of this Magic in your Hand": the cost is paid unless free, the card goes to the Trash afterwards; back: then, by paying that much, it returns to the Hand. */
FX_ACTIONS.USE_THIS = { chk: a => kwKeys(a, ['free', 'then', 'back', 'payN', 'trash']) && (a.trash == null || a.trash === true) && (a.payN == null || (Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 9 && !a.free)) && (a.free == null || a.free === true) && (a.back == null || (Number.isInteger(a.back) && a.back >= 0 && a.back <= 9)) && Array.isArray(a.then) && a.then.length > 0 && !parseActionList(a.then).error,
  txt: a => `use this card${a.trash ? ' from the Trash' : ''}${a.free ? ' without paying the cost' : a.payN != null ? ` by paying ${a.payN}` : ''}: ${a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', then ')}${a.back != null ? `; then, by paying ${a.back}, return it to the Hand` : ''}`,
  can: (c, a) => { const k = CARDS[c.src.id]; return (a.trash ? c.p.trash : c.p.hand).includes(c.src) && !noMagicHit(c.p, k) && !cardUseLocked(c.p, k) && (a.free || (a.payN ?? effCostM(c.p, k)) <= coresAvailable(c.p)) && a.then.some(x => (!x.if || fxIf(c.p, c.opp, x.if, c.ctx)) && actCan(c, x)); },
  run: async (c, a) => {
    const { p, src } = c, k = CARDS[src.id]; c.ctx.did = false; if (!FX_ACTIONS.USE_THIS.can(c, a)) return;
    const from = a.trash ? p.trash : p.hand; if (!a.free) { const n = a.payN ?? effCostM(p, k); let plan = null; if (wantPayChoice(p, n, 0)) { plan = await askPayment(p, k, n, 0); if (!plan) return; } removeFrom(from, src); payCost(p, n, plan); checkDepletion(p); } else removeFrom(from, src);
    const was = p.limbo; p.limbo = src; log(`${who(p)} ${p.cpu ? 'uses' : 'use'} ${k.name} from the ${a.trash ? 'Trash' : 'Hand'}${a.free ? ' without paying the cost' : ''}.`); io.view({ type: 'board' });
    try { for (const x of a.then) if (!G.over && (!x.if || fxIf(p, c.opp, x.if, c.ctx))) await actRun(c, x); } finally { p.limbo = was; if (a.trash) { toBanished(p, src); log(`${k.name} is banished (used from the Trash).`); } else p.trash.push(src); }
    c.ctx.did = true; if (G.over) return;
    if (a.back != null && coresAvailable(p) >= a.back && (p.cpu || await ask({ title: `✨ ${k.name}`, html: `Pay ${a.back} to return this card to your Hand?`, buttons: [{ label: `Pay ${a.back}`, cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key))) {
      payCost(p, a.back, null); checkDepletion(p); removeFrom(p.trash, src); p.hand.push(src); log(`${k.name} returns to the Hand.`); }
    await fireFx(p, 'MAGIC_USED', null, { subject: src }); await useTaxed(p); await fireFx(c.opp, 'OPP_MAGIC_USED', null, { subject: src }); io.view({ type: 'board' });
  } };
/* Zero Counter: the opponent of the player whose effect (not a Burst) summoned a Spirit/Brave free answers before its When Summoned effects (official Q&A BS39-037, BS54-X09) */
async function zeroCounter(p, inst) {
  const by = FX_CUR || { p }; if (G.over || by.burst || !['Spirit', 'Brave'].includes(CARDS[inst.id].type)) return;
  await reactNow(G.p[other(by.p.key)], 'OPP_FREE_SUMMON', { subject: inst });
}
/* SUMMON_KIN {by:'family'|'brave'|'any', match, n?, total?}: summon a card from your Hand that shares a family with this Spirit (Summon Bolt) / a Brave that can be combined with it (Unsheathe) / a matching Brave ('any'), without paying the cost; n = up to so many, total = any number whose costs add up to so much */
FX_ACTIONS.SUMMON_KIN = { chk: a => kwKeys(a, ['by', 'match', 'n', 'total']) && ['family', 'brave', 'any'].includes(a.by) && (a.by === 'any' ? hasMatch(a.match) : a.match == null || hasMatch(a.match)) && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 9)) && (a.total == null || (Number.isInteger(a.total) && a.total >= 1 && a.total <= 30)),
  txt: a => `summon ${a.total ? `Braves with a total cost of ${a.total} or less` : a.by === 'family' ? 'a Spirit of the same family' : `${a.n ? 'up to ' + a.n : 'a'} Brave${a.n ? 's' : ''}${a.by === 'brave' ? ' that fit this card' : ''}`} from your Hand without paying the cost`,
  cards: (c, a, left) => { const f = () => c.p.hand.filter(h => fxMatch(CARDS[h.id], a.match) && (left == null || CARDS[h.id].cost <= left) && (a.by === 'family' ? CARDS[h.id].type === 'Spirit' && cfam(CARDS[h.id], h).some(x => cfam(CARDS[c.src.id], c.src).includes(x)) && canPlaceFree(c.p, h) : CARDS[h.id].type === 'Brave' && canPlaceBraveFree(c.p, h) && (a.by === 'any' || braveFits(h, c.src))));
    return a.by === 'family' && c.p.spirits.includes(c.src) ? asIfReturned(c.p, [c.src], f) : f(); },
  can: (c, a) => FX_ACTIONS.SUMMON_KIN.cards(c, a, a.total).length > 0,
  run: async (c, a) => { let k = 0, left = a.total, any = false;
    while (k < (a.total ? 20 : a.n || 1)) { const L = FX_ACTIONS.SUMMON_KIN.cards(c, a, left), t = !L.length ? null : c.p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Summon which card without paying the cost?${left != null ? ` (total cost left: ${left})` : ''}`, true);
      if (!t || !await summonFree(c.p, t)) break; k++; any = true; if (left != null) left -= CARDS[t.id].cost; if (G.over) break; }
    c.ctx.did = any; } };
/* SUMMON_THIS {payN, reduce, mark}: "you can summon this card at Cost 4 (blue blue blue)": payN with its own reduction symbols; mark: how it came (condition viaMark), e.g. "armed" for Armed Intervention */
{ const X = FX_ACTIONS.SUMMON_THIS, { chk, costN, run } = X, rest = a => { const q = Object.assign({}, a); delete q.reduce; delete q.mark; return q; };
  X.chk = a => (a.reduce == null || (a.payN != null && Object.entries(a.reduce).every(([k, n]) => (COLORS.includes(k) || k === 'god' || k === 'all') && Number.isInteger(n) && n > 0))) && (a.mark == null || (typeof a.mark === 'string' && !!a.mark)) && chk(rest(a));
  X.costN = (c, a) => a.reduce ? Math.max(0, a.payN - reductionOf({ reduction: a.reduce }, fieldSymbols(c.p), [])) : costN(c, a);
  X.run = async (c, a) => { c.src.mark = a.mark ? { m: a.mark, t: G.turnNo } : null; await run(c, a); if (!c.ctx.did) c.src.mark = null; }; }
{ const X = FX_ACTIONS.SELF_SOUL_TO, { chk, can, run, txt } = X;      // to:'gone' = "remove the Soul Core on this Ultimate from the game" (Soul Drive); not when it is the last core that keeps the card on the Field
  X.chk = a => a.to === 'gone' ? kwKeys(a, ['to']) : chk(a); X.txt = a => a.to === 'gone' ? 'remove the Soul Core on this card from the game' : txt(a);
  X.can = (c, a) => can(c, a) && (a.to !== 'gone' || totalCores(c.src) - 1 >= CARDS[c.src.id].levels[0].cores);
  X.run = async (c, a) => { if (a.to !== 'gone') return run(c, a); c.ctx.did = false; if (!X.can(c, a)) return; c.src.soul = false; c.p.soulGone = true; coreEvN(c.p, c.src.uid, 'void', 0, true); c.ctx.did = true; log(`${CARDS[c.src.id].name}: the Soul Core is removed from the game.`); io.view({ type: 'board' }); }; }
/* A.T. Field: STATIC UNAFFECTED {from:{noSoul}, fightingOnly}: every opposing effect except those of an opposing Spirit with the Soul Core on it; fightingOnly = while this Spirit attacks or blocks */
STATIC_PARSE.UNAFFECTED = (e, o) => { if (e.fightingOnly != null) { if (e.fightingOnly !== true) return '"fightingOnly" must be true'; o.fightingOnly = true; } return e.from && e.from.noSoul != null && e.from.noSoul !== true ? '"from.noSoul" must be true' : e.from && e.from.lvIn != null && !(Array.isArray(e.from.lvIn) && e.from.lvIn.length && e.from.lvIn.every(Number.isInteger)) ? '"from.lvIn" is a list of levels' : null; };
const atPasses = (e, src, t) => (e.fightingOnly && t !== G.attacker && t !== G.blocker) || (!!(e.from && e.from.noSoul) && CARDS[src.id].type === 'Spirit' && !!src.soul) || (!!(e.from && e.from.lvIn) && !e.from.lvIn.includes(src.lostLv != null && !ownerOf(src) ? src.lostLv + lvBase(CARDS[src.id]) : lvNo(src)));
const FX_COND3 = {
  utHitsGe: { ok: v => Number.isInteger(v) && v >= 1 && v <= 10, is: (o, v, x) => !!x && (x.utHits || 0) >= v },
  viaCatalyze: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.catalyze) === v },
  viaMark: { ok: v => typeof v === 'string' && !!v, is: (o, v, x) => { const s = x && x.selfInst; return !!s && !!s.mark && s.mark.m === v && s.mark.t === s.summonedTurn; } },
  soulCoreGone: { ok: v => typeof v === 'boolean', is: (o, v) => !!o.soulGone === v },
};
Object.assign(FX_COND2, FX_COND3); for (const k of Object.keys(FX_COND3)) FX_COND_KEYS.add(k);
