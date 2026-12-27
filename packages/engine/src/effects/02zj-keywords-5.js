/* Keywords, part 5 (v0.284.0): Advent by an effect, cards under a Spirit, extra turns and steps, frozen cores. docs/ai/effect-format.md, "Schema 701". */
/* ADVENT_CARD {who:'self'|match, onto:'self'|'subject'|match, any?, free?}: stack a card via Advent. who self = this card (from the Hand, or the Burst card that resolves); a match = a card of your Hand.
   The Advent condition and the Soul Core are needed as printed (official Q&A of BS41-045) unless any:true "ignoring the condition"; free 'keep' = "without sending the Soul Core to the Trash" (it must not be
   in the Trash already), 'paid' = "treating it as sent". */
let ADV_FX = null;
const advAny = (p, inst, sp) => !!(ADV_FX && ADV_FX.inst === inst && ADV_FX.any) || flagActive(p, 'ADVENT_ANY', sp);
const isAdvented = i => !!(i.under || []).length || (!!G && i.advT === G.turnNo);
STATIC_FLAGS.push('ADVENT_ANY', 'ADVENT_SEAL', 'RESUMMON_UNDER');
STATIC_PARSE.ADVENT_ANY = STATIC_PARSE.RESUMMON_UNDER = e => e.to === 'self' ? null : 'needs to:"self"';
/* STATIC ADVENT_SEAL (Twinkle Seal): "when stacking a card onto this Spirit via Advent, instead of sending the Soul Core to the Trash, you can send it to your Life" */
STATIC_PARSE.ADVENT_SEAL = STATIC_PARSE.ADVENT_ANY;
async function twinkleSeal(p, src) {
  if (isSealed(p) || !flagActive(p, 'ADVENT_SEAL', src)) return false;
  return p.cpu || await ask({ title: `✨ ${CARDS[src.id].name}`, peek: true, html: 'Twinkle Seal: where does the Soul Core go?', buttons: [{ label: 'To your Life (Seal)', cls: 'primary', value: true }, { label: 'To the Trash', cls: 'cancel', value: false }] }, p.key);
}
function advCardPairs(c, a) {
  const p = c.p, w = a.free === 'paid' || a.free === 'keep' ? 'fx' : 'fxpay', L = a.who === 'self' ? [c.src] : p.hand.filter(h => CARDS[h.id].contractAdvent && fxMatch(CARDS[h.id], a.who)), was = ADV_FX, out = [];
  if (a.free === 'keep' && soulCoreHolder(p, null) === null) return [];
  for (const h of L) { ADV_FX = { inst: h, any: !!a.any }; try { for (const t of contractAdventTargets(p, h, w)) if (a.onto === 'self' ? t === c.src : a.onto === 'subject' ? t === (c.ctx.subject || c.ctx.attacker) : !hasMatch(a.onto) || fxMatch(CARDS[t.id], a.onto, t)) out.push([h, t]); } finally { ADV_FX = was; } }
  return out;
}
FX_ACTIONS.ADVENT_CARD = { chk: a => kwKeys(a, ['who', 'onto', 'any', 'free', 'may']) && (a.who === 'self' || hasMatch(a.who)) && (['self', 'subject', 'any'].includes(a.onto) || hasMatch(a.onto)) && (a.any == null || a.any === true) && (a.free == null || ['keep', 'paid'].includes(a.free)),
  txt: a => `stack ${a.who === 'self' ? 'this card' : 'a matching card from your Hand'} ${a.onto === 'self' ? 'onto this Spirit' : a.onto === 'subject' ? 'onto that Spirit' : 'onto your Spirit'} via Advent${a.any ? ', ignoring the condition' : ''}${a.free ? ', without sending your Soul Core to the Trash' : ''}`,
  can: (c, a) => advCardPairs(c, a).length > 0,
  run: async (c, a) => {
    c.ctx.did = false; const P = advCardPairs(c, a); if (!P.length) return;
    const H = [...new Set(P.map(x => x[0]))]; let h = H.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0];
    if (!c.p.cpu && H.length > 1) h = await chooseCard(c, H, `✨ ${CARDS[c.src.id].name}`, 'Stack which card via Advent?', false) || h;
    const T = P.filter(x => x[0] === h).map(x => x[1]); let t = T.slice().sort((x, y) => bpOf(y) - bpOf(x))[0];
    if (!c.p.cpu && T.length > 1) t = await fxPickTarget(c, T, `✨ <b>${esc(CARDS[h.id].name)}</b><br>Advent onto which Spirit (glowing)?`) || t;
    const was = ADV_FX; ADV_FX = { inst: h, any: !!a.any };
    try { c.ctx.did = await doContractAdvent(c.p, h, t, a.free ? 'fx' : 'fxpay') && c.p.spirits.includes(h); } finally { ADV_FX = was; }
    if (c.ctx.did && c.burst && h === c.src) c.summoned = true;
  } };
/* STATIC RESUMMON_UNDER to self (Clash X): "when you Advent onto this Spirit, you can summon this pre-advent card without paying the cost; then the Spirit that advented counts as During Advent this turn" */
async function resummonUnder(p, adv, src) {
  if (G.over || !(adv.under || []).includes(src) || !p.spirits.includes(adv)) return;
  const e = (CARDS[src.id].effects || []).find(x => x.flag === 'RESUMMON_UNDER' && (!x.lv || x.lv.includes(src.underLv)) && fxIf(p, G.p[other(p.key)], x.if || {}, { selfInst: src }));
  if (!e || !canPlaceFree(p, src)) return;
  if (!p.cpu && !await ask({ title: `✨ ${CARDS[src.id].name}`, peek: true, html: `Summon ${esc(CARDS[src.id].name)} from under ${esc(CARDS[adv.id].name)} without paying the cost?`, buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'Leave it', cls: 'cancel', value: false }] }, p.key)) return;
  removeFrom(adv.under, src); if (adv.caSrc === src) adv.caSrc = null; adv.advT = G.turnNo;
  if (!await summonFree(p, src)) { adv.under.push(src); adv.advT = 0; }
  io.view({ type: 'board' });
}
/* DISCARD_UNDER {n, match}: "by discarding n <match> pre-advent cards of this Spirit" */
{ const X = FX_ACTIONS.DISCARD_UNDER, { chk, can, run, txt } = X, L = (c, a) => (c.src.under || []).filter(u => fxMatch(CARDS[u.id], a.match));
  X.chk = a => a.n == null ? chk(a) : Number.isInteger(a.n) && a.n >= 1 && a.n <= 9 && hasMatch(a.match) && kwKeys(a, ['n', 'match']); X.txt = a => a.n == null ? txt(a) : `discard ${a.n} matching pre-advent cards of this Spirit`;
  X.can = (c, a) => a && a.n != null ? L(c, a).length >= a.n : can(c, a);
  X.run = async (c, a) => { if (a.n == null) return run(c, a); c.ctx.did = false; for (let i = 0; i < a.n; i++) { const Q = L(c, a), t = Q.length <= a.n - i || c.p.cpu ? Q[0] : await chooseCard(c, Q, `✨ ${CARDS[c.src.id].name}`, `Discard which card under it (${i + 1} of ${a.n})?`, false) || Q[0]; if (!t) return; removeFrom(c.src.under, t); c.p.trash.push(t); } c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${a.n} pre-advent cards are discarded.`); io.view({ type: 'board' }); }; }
/* EXTRA_TURN: "after this turn ends, perform your turn once more" (once, however often it was used this turn). OPP_SKIP_TURN: "the opponent can't perform their next turn". */
FX_ACTIONS.EXTRA_TURN = { chk: a => kwKeys(a, []), txt: () => 'take another turn after this one', can: () => true, run: async c => { c.p.extraTurn = G.turnNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${who(c.p)} will take another turn after this one.`); } };
FX_ACTIONS.OPP_SKIP_TURN = { chk: a => kwKeys(a, []), txt: () => 'the opponent can not take their next turn', can: () => true, run: async c => { c.opp.skipTurn = true; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${who(c.opp)} will skip the next turn.`); } };
function nextSeat(key) { const p = G.p[key], q = G.p[other(key)]; if (p.extraTurn === G.turnNo) { p.extraTurn = 0; log(`— ${p.name}: an extra turn —`); return key; } if (q.skipTurn) { q.skipTurn = false; log(`— ${q.name} skips a turn —`); return key; } return other(key); }
/* EXTRA_ATTACK_STEP: "when your turn ends, an extra Attack Step and End Step occur once": fixed when this resolves, however often it was used */
FX_ACTIONS.EXTRA_ATTACK_STEP = { chk: a => kwKeys(a, []), txt: () => 'when your turn ends, an extra Attack Step and End Step take place once', can: () => G.active != null, run: async c => { if (!G.xAtk) c.p.extraAtk = G.turnNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: an extra Attack Step and End Step will follow this turn.`); } };
async function extraAttack(p) {
  p.extraAtk = 0; G.xAtk = true; G.attackEnded = 0;
  try {
    setStep(5); log(`${who(p)}: an extra Attack Step.`); G.busy = true; await startAttackFx(p);
    if (!G.over && p.cpu) { await cpuAttack(p); if (!G.over) await endAttackFx(p); } else if (!G.over) { await seatTurn(p.key); G.busy = true; }
    if (!G.over) await endStep(p.key);
  } finally { if (G) G.xAtk = false; }
}
/* MILL_UNTIL_SUMMON {type}: "name a family; discard your decktop cards until a <type> card of that family is discarded; summon it without paying the cost" (Twinkle Equip). Without such a card the whole Deck goes. */
FX_ACTIONS.MILL_UNTIL_SUMMON = { chk: a => kwKeys(a, ['type']) && a.type === 'Brave', txt: () => 'name a family; discard cards from your decktop until a Brave of that family is discarded, then summon it without paying the cost',
  can: c => c.p.deck.length > 0 && !deckDiscardLocked() && (!c.p.cpu || c.p.deck.some(x => CARDS[x.id].type === 'Brave')),
  run: async (c, a) => {
    c.ctx.did = false; const cnt = {}; for (const x of c.p.deck.concat(c.p.hand, c.p.trash)) if (CARDS[x.id].type === a.type) for (const f of CARDS[x.id].families || []) cnt[f] = (cnt[f] || 0) + (c.p.deck.includes(x) ? 1 : 0);
    const F = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x] || (x < y ? -1 : 1)); if (!F.length) return;
    const f = c.p.cpu ? F[0] : await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Name a family (families of the Braves you play).', buttons: F.slice(0, 24).map(x => ({ label: x, cls: 'primary', value: x })) }, c.p.key) || F[0];
    const i = c.p.deck.findIndex(x => CARDS[x.id].type === a.type && (CARDS[x.id].families || []).includes(f)), b = i < 0 ? null : c.p.deck[i];
    log(`${CARDS[c.src.id].name}: the named family is ${f}.`); await FX_ACTIONS.MILL.run(c, { do: 'MILL', n: i < 0 ? c.p.deck.length : i + 1 }); c.ctx.did = false;
    if (b && c.p.trash.includes(b) && canPlaceBraveFree(c.p, b)) c.ctx.did = await summonFree(c.p, b) !== false;
  } };
/* OPP_CORES_FROZEN: "during this battle, the cores other than the Soul Core on the opposing Field, Grandwalker Nexuses and Trash can't be moved" (read by coreLocked; the Trash by the two actions that empty it) */
FX_ACTIONS.OPP_CORES_FROZEN = { chk: a => kwKeys(a, []), txt: () => 'during this battle, the opposing cores on the Field and in the Trash can not be moved', can: () => !!G.attacker, run: async c => { c.opp.coreFrz = G.battleNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} cores on the Field and in the Trash can't be moved in this battle.`); } };
const coreFrozen = p => !!p && !!p.coreFrz && !!G.attacker && p.coreFrz === G.battleNo;
const coresFrozen = f => !!(G.p.player.coreFrz || G.p.opponent.coreFrz) && coreFrozen(ownerOf(f));
for (const k of ['TRASH_CORES_TO', 'TRASH_TO_RESERVE']) { const X = FX_ACTIONS[k], can = X.can, run = X.run; X.can = (c, a) => !coreFrozen(c.p) && (!can || can(c, a)); X.run = async (c, a) => { if (coreFrozen(c.p)) { c.ctx.did = false; return; } await run(c, a); }; }
/* STATIC CORE_CAP {n, to:'opp'} (Hollow Sky): opposing Spirits can't have more than n cores; what is over it goes to the Reserve. An unaffected Spirit keeps its cores. */
STATIC_FLAGS.push('CORE_CAP'); STATIC_PARSE.CORE_CAP = (e, o) => { if (e.to !== 'opp' || !Number.isInteger(e.n) || e.n < 1 || e.n > 9) return 'needs to:"opp" and "n" 1-9'; o.n = e.n; return null; };
function coreCap(p) {
  if (!G || !G.p) return; const o = G.p[other(p.key)];
  for (const h of fieldList(o)) if ((CARDS[h.id].effects || []).some(e => e.flag === 'CORE_CAP')) for (const { e } of fxEntries(h)) if (e.flag === 'CORE_CAP' && (!e.lv || e.lv.includes(lvNo(h))) && fxIf(o, p, e.if || {}, { selfInst: h }))
    for (const s of p.spirits) { const x = totalCores(s) - e.n; if (x < 1 || isUlt(s) || fxImmune0(p, s, { p: o, src: h })) continue; const k = Math.min(x, s.cores); coreEvN(p, s.uid, 'reserve', k, false); s.cores -= k; p.reserve.n += k; log(`${CARDS[h.id].name}: ${CARDS[s.id].name} keeps ${e.n} cores.`); }
}
/* BURST_TAX {n}: "(this battle) when the opponent would activate a Burst, they can't unless they pay n costs" */
FX_ACTIONS.BURST_TAX = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 9, txt: a => `during this battle, the opponent must pay ${a.n} costs to activate a Burst`, can: () => !!G.attacker, run: async (c, a) => { c.opp.burstTax = { b: G.battleNo, n: a.n }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} Bursts cost ${a.n} in this battle.`); } };
const burstTaxN = p => p.burstTax && G.attacker && p.burstTax.b === G.battleNo ? p.burstTax.n : 0, burstTaxOK = p => coresAvailable(p) >= burstTaxN(p);
const payBurstTax = async p => { const n = burstTaxN(p); return !n || await payInvokeCost(p, p.burst || p.limbo, { pay: n }) !== false; };
/* NEXUS_CORES_TO_SELF.to 'spirit': "send n cores from your <name> to one of your Spirits" */
{ const X = FX_ACTIONS.NEXUS_CORES_TO_SELF, { chk, can, run, txt, cands } = X, bare = a => { const q = Object.assign({}, a); delete q.to; return q; };
  X.chk = a => (a.to == null || a.to === 'spirit') && chk(bare(a)); X.txt = a => a.to ? txt(a).replace('to this Spirit', 'to one of your Spirits') : txt(a); X.can = (c, a) => a.to ? c.p.spirits.length > 0 && cands(c, a).length > 0 : can(c, a);
  X.run = async (c, a) => { if (!a.to) return run(c, a); const L = c.p.spirits, t = L.length < 2 || c.p.cpu ? (L.includes(c.src) ? c.src : L[0]) : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Which Spirit gets the cores (glowing)?`) || L[0]; if (!t) { c.ctx.did = false; return; } const x = { ...c, src: t }; await run(x, bare(a)); }; }
/* Turns with another order of steps. OPP_STEP_ORDER (Advent Revolution): until the next one, the opponent takes the Attack Step in the place of the Refresh Step: Start, Core, Draw, Attack, Main, Refresh, End.
   OPP_STEP_SKIP (Shackles): the opponent names Core / Draw / Main / Attack Step and does not take it in their next turn; each step once per game and player. */
FX_ACTIONS.OPP_STEP_ORDER = { chk: a => kwKeys(a, []), txt: () => 'until the next such effect, the opponent swaps the Refresh Step and the Attack Step', can: () => true, run: async c => { c.opp.swapRA = true; c.p.swapRA = false; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${who(c.opp)} swaps the Refresh Step and the Attack Step from now on.`); } };
FX_ACTIONS.OPP_STEP_SKIP = { chk: a => kwKeys(a, []), txt: () => 'the opponent names a step (Core, Draw, Main or Attack) and does not take it in their next turn', can: c => (c.p.shackled || []).length < 4,
  run: async c => {
    const S = c.p.shackled = c.p.shackled || [], L = [1, 2, 5, 4].filter(i => !S.includes(i)); if (!L.length) { c.ctx.did = false; return; }
    const v = c.opp.cpu ? L[0] : await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Which step do you skip in your next turn?', buttons: L.map(i => ({ label: ['', 'Core Step', 'Draw Step', '', 'Main Step', 'Attack Step'][i], cls: 'primary', value: i })) }, c.opp.key), i = L.includes(v) ? v : L[0];
    S.push(i); c.opp.skipNext = (c.opp.skipNext || []).concat(i); c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${who(c.opp)} skips the ${STEPS[i] || ''} step of the next turn.`);
  } };
const stepOff = (p, i) => !!p.skipNow && p.skipNow.includes(i), oddTurn = p => !!p.swapRA || stepOff(p, 4) || stepOff(p, 5);
const oddPlan = p => (p.swapRA ? [5, 4, 3] : G.format === 'standard' ? [3, 4, 5, 6] : [3, 4, 5]).filter(i => !stepOff(p, i));
/* ends the step `from` and starts the next step the player acts in; null = the turn is over */
async function oddStep(p, from) {
  if (from === 4) await endMainFx(p); else if (from === 5) await endAttackFx(p);
  for (const i of oddPlan(p).slice(from == null ? 0 : oddPlan(p).indexOf(from) + 1)) {
    if (G.over) return null;
    if (i === 3) { await eachStepFx(p, 3); if (!G.over) refreshStep(p, p.key); continue; }
    if (i === 4) { G.attackEnded = 0; await startMain(p); } else { setStep(i); if (i === 5) await startAttackFx(p); else await eachStepFx(p); }
    return G.over ? null : i;
  }
  return null;
}
async function oddBody(p) {
  G.busy = true; let i = await oddStep(p, null);
  if (!p.cpu) { if (i != null) await seatTurn(p.key); G.busy = true; return; }
  while (i != null && !G.over) { if (i === 5) await cpuAttack(p); else await cpuMain(p); if (!G.over) i = await oddStep(p, i); }
}
/* trigger ACCEL_USED: "after the effect of your Accel" (subject = the card) */
FX_TRIGGERS.push('ACCEL_USED'); FX_TRIGGER_TEXT.ACCEL_USED = 'After you use an Accel';
/* EXHAUSTED_FX with cause:'all' = "when a Spirit is exhausted" by an effect, an attack or a block */
function exhByBattle(L) { if (!L.length) return; for (const k of ['player', 'opponent']) if (zoneHears(G.p[k], 'EXHAUSTED_FX')) for (const s of L) G.evQ.push({ type: 'FX', key: k, trig: 'EXHAUSTED_FX', src: null, ctx: { subject: s, subjects: [s], all: [s], side: ownerOf(s) === G.p[k] ? 'own' : 'opp', by: null, battle: true } }); }
/* STATIC NO_DESTROY_OPP both:true = "can't be destroyed by effects" (your own effects too) */
STATIC_PARSE.NO_DESTROY_OPP = (e, o) => { if (e.both != null && e.both !== true) return '"both" must be true'; if (e.both) o.both = true; return null; };
const fxSafe = (p, s) => flagActive(p, 'NO_DESTROY_OPP', s, e => e.both === true);
/* STATIC OPP_ACCEL_LOCK to own: "while your <match> attacks, the opponent can't use Accel from the Hand" */
STATIC_FLAGS.push('OPP_ACCEL_LOCK'); STATIC_PARSE.OPP_ACCEL_LOCK = e => e.to === 'own' && hasMatch(e.match) ? null : 'needs to:"own" and a "match"';
const accelHandLock = p => { const A = G.attacker && ownerOf(G.attacker); return !!A && A !== p && flagActive(A, 'OPP_ACCEL_LOCK', G.attacker); };
/* condition trashSymbols {color, n}: "there are only <colour> symbols in your Trash, n or more" (Magic cards have none) */
const FX_COND7 = { trashSymbols: { ok: v => !!v && COLORS.includes(v.color) && Number.isInteger(v.n) && kwKeys(v, ['color', 'n']), is: (o, v) => { let n = 0; for (const t of o.trash) { const k = CARDS[t.id]; if (k.type === 'Magic' || !k.symbols) continue; if ((k.symbolColors || k.colors || [k.color]).some(x => x !== v.color)) return false; n += k.symbols; } return n >= v.n; } } };
Object.assign(FX_COND2, FX_COND7); for (const k of Object.keys(FX_COND7)) FX_COND_KEYS.add(k);
/* DEPLETE_THEN {options:[action,..], then:[..]}: do one of the actions; "when a Spirit is depleted by this effect", go on with then */
FX_ACTIONS.DEPLETE_THEN = { chk: a => kwKeys(a, ['options', 'then']) && Array.isArray(a.options) && a.options.length >= 1 && a.options.length <= 3 && !parseActionList(a.options).error && !parseActionList(a.then).error, txt: a => a.options.map(x => FX_ACTIONS[x.do].txt(x)).join(', or ') + '; if a Spirit is depleted by this effect, ' + a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', '),
  can: (c, a) => a.options.some(x => actCan(c, x)),
  run: async (c, a) => {
    const ok = a.options.filter(x => actCan(c, x)), was = c.opp.spirits.slice(); c.ctx.did = false; if (!ok.length) return; let x = ok[0];
    if (ok.length > 1 && !c.p.cpu) { const v = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Choose one effect.', buttons: ok.map((o, i) => ({ label: cap(FX_ACTIONS[o.do].txt(o)), cls: i ? 'blue' : 'primary', value: i })) }, c.p.key); x = ok[v] || x; }
    if (!await subAct(c, x)) return; checkDepletion(c.opp);
    if (was.some(s => !c.opp.spirits.includes(s))) for (const y of a.then) if (!y.if || fxIf(c.p, c.opp, y.if, { ...c.ctx, selfInst: c.src })) await subAct(c, y); c.ctx.did = true;
  } };
/* ACCEL_FREE: "activate an Accel from your Hand / Field without paying the cost"; the card then goes onto the Removed Zone (a Field card with its cores back to the Reserve) */
const accelFree = c => c.p.hand.concat(c.p.spirits).flatMap(h => accelList(CARDS[h.id]).filter(({ e }) => fxIf(c.p, c.opp, e.if || {}, {}) && fxCan({ p: c.p, opp: c.opp, src: h, ctx: {} }, e)).map(({ e, idx }) => ({ h, e, idx })));
FX_ACTIONS.ACCEL_FREE = { chk: a => kwKeys(a, []), txt: () => 'activate an Accel from your Hand or Field without paying the cost', can: c => accelFree(c).length > 0,
  run: async c => {
    const L = accelFree(c); c.ctx.did = false; if (!L.length) return; let x = L.slice().sort((m, n) => (c.p.hand.includes(n.h) - c.p.hand.includes(m.h)) || n.e.cost - m.e.cost)[0];
    if (L.length > 1 && !c.p.cpu) { const v = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, wide: true, html: 'Which Accel do you activate?', cards: cardIds(L.map(y => y.h)), buttons: L.map((y, i) => ({ label: `${CARDS[y.h.id].name}${c.p.hand.includes(y.h) ? '' : ' (Field)'}`, cls: 'primary', value: i })) }, c.p.key); x = L[v] || x; }
    const field = c.p.spirits.includes(x.h), prev = c.p.limbo; log(`${CARDS[c.src.id].name}: the Accel of ${CARDS[x.h.id].name} is activated without paying the cost.`);
    if (!field) { removeFrom(c.p.hand, x.h); c.p.limbo = x.h; }
    try { await asResolving(() => runActions({ p: c.p, opp: c.opp, src: x.h, ctx: {} }, x.e, 'ACCEL')); } finally { if (c.p.limbo === x.h) c.p.limbo = prev; }
    if (field && c.p.spirits.includes(x.h)) { removeSpirit(c.p, x.h, 'banished', false); removeFrom(c.p.trash, x.h); }
    if (![c.p.spirits, c.p.removed, c.p.trash, c.p.hand].some(z => z.includes(x.h))) toRemoved(c.p, x.h);
    await fireFx(c.p, 'ACCEL_USED', null, { subject: x.h }); c.ctx.did = true; io.view({ type: 'board' });
  } };
/* DISCARD_SAME_COST {n, match}: "by discarding n <match> cards with the same cost from your Hand / Removed Zone" */
const sameCostSets = (p, a) => { const m = {}; for (const h of p.hand.concat(p.removed)) if (fxMatch(CARDS[h.id], a.match)) (m[CARDS[h.id].cost] = m[CARDS[h.id].cost] || []).push(h); return Object.values(m).filter(L => L.length >= a.n); };
FX_ACTIONS.DISCARD_SAME_COST = { chk: a => kwKeys(a, ['n', 'match']) && Number.isInteger(a.n) && a.n >= 2 && a.n <= 6 && hasMatch(a.match), txt: a => `discard ${a.n} matching cards with the same cost from your Hand or Removed Zone`, can: (c, a) => sameCostSets(c.p, a).length > 0,
  run: async (c, a) => {
    const S = sameCostSets(c.p, a); c.ctx.did = false; if (!S.length) return; const hs = []; let pool = S.flat();
    while (hs.length < a.n) { if (hs.length === 1) pool = pool.filter(x => CARDS[x.id].cost === CARDS[hs[0].id].cost); const t = c.p.cpu || pool.length === a.n - hs.length ? pool.find(x => c.p.removed.includes(x)) || pool[0] : await chooseCard(c, pool, `✨ ${CARDS[c.src.id].name}`, `Discard which card (${hs.length + 1} of ${a.n}, all with the same cost)?`, false) || pool[0]; hs.push(t); pool = pool.filter(x => x !== t); }
    for (const t of hs) { removeFrom(c.p.hand, t); removeFrom(c.p.removed, t); c.p.trash.push(t); } c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${a.n} cards of cost ${CARDS[hs[0].id].cost} are discarded.`); io.view({ type: 'board' });
  } };
/* CORE_ANY_FROM_ALLY.n: "send n cores from one of your Spirits to this card" (True-Awaken: a core goes onto the Ultimate) */
{ const X = FX_ACTIONS.CORE_ANY_FROM_ALLY, { can, run, txt } = X, src = c => c.p.spirits.filter(s => s !== c.src && !isUlt(s) && s.cores > 0);
  X.chk = a => kwKeys(a, ['n']) && (a.n == null || a.n === 1); X.txt = a => a.n ? 'send a core from one of your Spirits to this card' : txt(a); X.can = (c, a) => a && a.n ? c.p.spirits.includes(c.src) && src(c).length > 0 : can(c, a);
  X.run = async (c, a) => { if (!a.n) return run(c, a); const L = src(c).sort((x, y) => spare(y) - spare(x)); if (!L.length) { c.ctx.did = false; return; } const t = c.p.cpu || L.length < 2 ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Which Spirit gives a core (glowing)?`) || L[0]; coreEvN(c.p, t.uid, c.src.uid, 1, false); t.cores--; c.src.cores++; c.ctx.did = true; log(`${CARDS[c.src.id].name}: a core comes from ${CARDS[t.id].name}.`); checkDepletion(c.p); io.view({ type: 'board' }); }; }
/* STATIC ADVENT_COST {n} to self: "when you stack a card via Advent, this Spirit can be treated as cost n" */
STATIC_FLAGS.push('ADVENT_COST'); STATIC_PARSE.ADVENT_COST = (e, o) => { if (e.to !== 'self' || !Number.isInteger(e.n)) return 'needs to:"self" and "n"'; o.n = e.n; return null; };
const advCost = (p, sp) => { let n = ccost(CARDS[sp.id], sp); flagActive(p, 'ADVENT_COST', sp, e => { n = Math.max(n, e.n || 0); return false; }); return n; };
