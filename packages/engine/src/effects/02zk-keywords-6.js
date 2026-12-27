/* Keywords, part 6 (v0.284.0). docs/ai/effect-format.md, "Schema 701". */
/* STATIC BRAVE_COST_ZERO to self, on a Brave: "while combined, this Brave is Cost 0" (read by ccost) */
STATIC_FLAGS.push('BRAVE_COST_ZERO'); STATIC_PARSE.BRAVE_COST_ZERO = (e, o) => { if (e.to !== 'self' || (e.match != null && !(e.match.type && Object.keys(e.match).length === 1))) return 'needs to:"self" (and a "match" with only the type of the card it is combined with)'; if (e.match) o.match = e.match; return null; };
const braveCost0 = (b, host) => (CARDS[b.id].effects || []).some(e => e.flag === 'BRAVE_COST_ZERO' && (!e.match || (!!host && CARDS[host.id].type === e.match.type)));
/* ACCEL costIf {cost, if}: "during <condition> the Accel cost of this card is N" (the reduction still applies) */
const costIfOK = v => !!v && Number.isInteger(v.cost) && v.cost >= 0 && v.cost <= 15 && !!v.if && !parseCond(v.if).error;
/* conditions: trashCoresGe n = n or more cores in your Trash, the Soul Core included; handSrc [types] = the opposing Hand grew by the effect of a card of these types (OPP_HAND_UP; a braved effect counts as
   the Brave's); lifeBySelf = the Life grew by an effect of this card (LIFE_UP); bouncedGe n = this effect returned n or more cards */
const FX_COND8 = {
  trashCoresGe: { ok: v => Number.isInteger(v) && v >= 1 && v <= 30, is: (o, v) => o.trashCores.n + (o.trashCores.soul ? 1 : 0) >= v },
  handSrc: { ok: v => Array.isArray(v) && v.length > 0 && v.every(x => ['Spirit', 'Ultimate', 'Brave', 'Nexus', 'Magic'].includes(x)), is: (o, v, x) => !!(x && x.handSrc && CARDS[x.handSrc.id]) && v.includes(CARDS[x.handSrc.id].type) },
  blockerIs: { ok: v => ['Spirit', 'Ultimate'].includes(v), is: (o, v, x) => { const b = (x && x.blocker) || G.blocker; return !!b && (CARDS[b.id].type === 'Ultimate' ? 'Ultimate' : 'Spirit') === v; } },
  bouncedGe: { ok: v => Number.isInteger(v) && v >= 1 && v <= 9, is: (o, v, x) => ((x && x.bouncedN) || 0) >= v },
  lifeBySelf: { ok: v => v === true, is: (o, v, x) => !!(x && x.lifeBy && x.lifeBy === x.selfInst) } };
Object.assign(FX_COND2, FX_COND8); for (const k of Object.keys(FX_COND8)) FX_COND_KEYS.add(k);
/* TRASH_CORES_BACK {summon?}: "put all cores from your Trash onto your Field / Reserve in any way you like" (the Soul Core too); summon:true = then summon this card without paying the cost (these cores may go onto it) */
FX_ACTIONS.TRASH_CORES_BACK = { chk: a => kwKeys(a, ['summon']) && (a.summon == null || a.summon === true), txt: a => `put all cores from your Trash onto your Field or Reserve in any way you like${a.summon ? ', then summon this card without paying the cost' : ''}`,
  can: (c, a) => { const p = c.p, k = p.trashCores.n + (p.trashCores.soul ? 1 : 0); if (!k || coreFrozen(p)) return false; if (!a || !a.summon) return true; p.reserve.n += k; try { return p.hand.includes(c.src) && canPlaceFree(p, c.src); } finally { p.reserve.n -= k; } },
  run: async (c, a) => {
    const p = c.p, T = p.trashCores; c.ctx.did = false; if (coreFrozen(p) || !(T.n || T.soul)) return; let rest = p.cpu ? 'res' : null, k = 0; const got = new Map();
    while (T.n > 0 || T.soul) {
      const so = T.soul, L = fieldList(p).filter(f => !so || !f.soul); let v = rest;
      if (v == null) v = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `${T.n + (so ? 1 : 0)} cores left in your Trash. Where does ${so ? 'the Soul Core' : 'a core'} go?`,
        buttons: [{ label: 'All the rest to the Reserve', cls: 'primary', value: 'rest' }, { label: 'Reserve', cls: 'blue', value: 'res' }].concat(L.map(f => ({ label: `${CARDS[f.id].name} (${totalCores(f)} cores)`, cls: 'blue', value: f.uid }))) }, p.key) || 'rest';
      if (v === 'rest') v = rest = 'res'; const f = v === 'res' ? null : L.find(x => x.uid === v);
      if (so) { T.soul = false; if (f) f.soul = true; else p.reserve.soul = true; } else { T.n--; if (f) f.cores++; else p.reserve.n++; } k++; if (f) got.set(f, (got.get(f) || 0) + 1);
    }
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${k} cores leave ${poss(p)} Trash.`); for (const [t, n] of got) coresSent(p, t, n); io.view({ type: 'board' });
    if (a.summon) c.ctx.did = await summonFree(p, c.src) !== false;
  } };
/* SUMMON_THIS soul:true: "you can summon this card by including the Soul Core in the payment" */
{ const X = FX_ACTIONS.SUMMON_THIS, { can, run } = X, one = (c, a) => X.costN(c, a);
  X.can = (c, a) => can(c, a) && (!a.soul || (one(c, a) >= 1 && soulCoreHolder(c.p, null) !== null));
  X.run = async (c, a) => { if (!a.soul) return run(c, a); c.ctx.did = false; if (!X.can(c, a)) return; const n = one(c, a); soulToTrash(c.p, soulCoreHolder(c.p, null)); await run(c, { do: 'SUMMON_THIS', payN: n - 1 }); }; }
/* OPP_TRASH_TO_DECKTOP {n}: "return n cards from the opposing Trash to the decktop" */
FX_ACTIONS.OPP_TRASH_TO_DECKTOP = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 9, txt: a => `return ${a.n} cards from the opposing Trash to the top of their Deck`, can: c => c.opp.trash.length > 0,
  run: async (c, a) => { let k = 0; for (; k < a.n && c.opp.trash.length; k++) { const L = c.opp.trash, t = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Which card goes on top of the opposing Deck (${k + 1} of ${a.n}, the last one on top)?`, false) || L[0]; removeFrom(L, t); c.opp.deck.unshift(t); } c.ctx.did = k > 0; log(`${CARDS[c.src.id].name}: ${k} cards return from ${poss(c.opp)} Trash to the top of their Deck.`); io.view({ type: 'board' }); } };
/* CC_BREAK {a, b, small:[..], big:[..]}: C-C Break a/b: pay a or b of your Counter; b only once per game and card name */
FX_ACTIONS.CC_BREAK = { chk: a => kwKeys(a, ['a', 'b', 'small', 'big']) && [a.a, a.b].every(n => Number.isInteger(n) && n >= 1 && n <= 20) && a.a < a.b && !parseActionList(a.small).error && !parseActionList(a.big).error,
  txt: a => `counter -${a.a}: ${a.small.map(x => FX_ACTIONS[x.do].txt(x)).join(', ')}; or counter -${a.b} (once per game): ${a.big.map(x => FX_ACTIONS[x.do].txt(x)).join(', ')}`,
  bigOK: (c, a) => c.p.count >= a.b && !(c.p.ccUsed || []).includes(CARDS[c.src.id].name) && a.big.every(x => actCan(c, x)), can: (c, a) => (c.p.count >= a.a && a.small.every(x => actCan(c, x))) || FX_ACTIONS.CC_BREAK.bigOK(c, a),
  run: async (c, a) => {
    c.ctx.did = false; const B = FX_ACTIONS.CC_BREAK.bigOK(c, a), S = c.p.count >= a.a && a.small.every(x => actCan(c, x)); if (!B && !S) return;
    const v = c.p.cpu ? (B ? 'b' : 's') : await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `Counter ${c.p.count}: which break?`, buttons: (B ? [{ label: `-${a.b}: ${a.big.map(x => FX_ACTIONS[x.do].txt(x)).join(', ')} (once per game)`, cls: 'primary', value: 'b' }] : []).concat(S ? [{ label: `-${a.a}: ${a.small.map(x => FX_ACTIONS[x.do].txt(x)).join(', ')}`, cls: 'blue', value: 's' }] : [], [{ label: 'No', cls: 'cancel', value: 'n' }]) }, c.p.key);
    if (v !== 'b' && v !== 's') return; if (v === 'b') (c.p.ccUsed = c.p.ccUsed || []).push(CARDS[c.src.id].name);
    await FX_ACTIONS.COUNTER_PAY.run(c, { do: 'COUNTER_PAY', n: v === 'b' ? a.b : a.a }); for (const x of v === 'b' ? a.big : a.small) await subAct(c, x); c.ctx.did = true;
  } };
/* SUMMON_ACCEL_SELF pay:n = "or pay n costs and summon it" after its own Accel */
{ const X = FX_ACTIONS.SUMMON_ACCEL_SELF, { can, run, txt } = X;
  X.chk = a => kwKeys(a, ['pay']) && (a.pay == null || (Number.isInteger(a.pay) && a.pay >= 0 && a.pay <= 9)); X.txt = a => a.pay == null ? txt(a) : `you can pay ${a.pay} cost and summon this card`;
  X.can = (c, a) => a && a.pay != null ? canPlaceN(c.p, c.src, a.pay) : can(c, a);
  X.run = async (c, a) => { if (a.pay == null) return run(c, a); c.ctx.did = false; if (!X.can(c, a) || (!c.p.cpu && !await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `Pay ${a.pay} and summon ${esc(CARDS[c.src.id].name)}?`, buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'Removed Zone', cls: 'cancel', value: false }] }, c.p.key))) return;
    if (await summonPaid(c.p, c.src, { costN: a.pay })) { c.summoned = true; c.ctx.did = true; } }; }
/* TRASH_TO_BOTTOM {n, match, per, then:[..]}: "return up to n <match> cards from your Trash to the deckbottom; for every `per` cards returned, ..." */
FX_ACTIONS.TRASH_TO_BOTTOM = { chk: a => kwKeys(a, ['n', 'match', 'per', 'then']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 20 && hasMatch(a.match) && Number.isInteger(a.per) && a.per >= 1 && a.per <= a.n && !parseActionList(a.then).error,
  txt: a => `return up to ${a.n} matching cards from your Trash to the bottom of your Deck; for every ${a.per} returned, ${a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', ')}`, cands: (c, a) => c.p.trash.filter(t => fxMatch(CARDS[t.id], a.match)), can: (c, a) => FX_ACTIONS.TRASH_TO_BOTTOM.cands(c, a).length > 0,
  run: async (c, a) => {
    c.ctx.did = false; let k = 0, max = Math.min(a.n, FX_ACTIONS.TRASH_TO_BOTTOM.cands(c, a).length); if (c.p.cpu) max -= max % a.per;
    for (; k < max; k++) { const L = FX_ACTIONS.TRASH_TO_BOTTOM.cands(c, a), t = c.p.cpu ? L[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Return which card to the bottom of your Deck (${k} of up to ${a.n})?`, true); if (!t) break; removeFrom(c.p.trash, t); c.p.deck.push(t); }
    if (!k) return; log(`${CARDS[c.src.id].name}: ${k} cards return from ${poss(c.p)} Trash to the bottom of the Deck.`); io.view({ type: 'board' });
    for (let i = Math.floor(k / a.per); i > 0 && !G.over; i--) for (const x of a.then) await subAct(c, x); c.ctx.did = true;
  } };
/* EXHAUST_OWN_AS {match, then:[..]}: "exhaust one of your <match> (a Nexus too when the match allows it); when you've done so, ..." where then may use costLeSubject (the exhausted Spirit is the subject) */
FX_ACTIONS.EXHAUST_OWN_AS = { chk: a => kwKeys(a, ['match', 'then']) && hasMatch(a.match) && !parseActionList(a.then).error, txt: a => `exhaust one of your matching cards, then ${a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', then ')}`,
  cands: (c, a) => fieldList(c.p).filter(s => !s.exhausted && fxMatch(CARDS[s.id], a.match, s)), can: (c, a) => FX_ACTIONS.EXHAUST_OWN_AS.cands(c, a).some(s => actCan({ ...c, ctx: { ...c.ctx, subject: s } }, a.then[0])),
  run: async (c, a) => {
    c.ctx.did = false; const L = FX_ACTIONS.EXHAUST_OWN_AS.cands(c, a); if (!L.length) return;
    const t = c.p.cpu ? L.filter(s => actCan({ ...c, ctx: { ...c.ctx, subject: s } }, a.then[0])).sort((x, y) => ccost(CARDS[x.id], x) - ccost(CARDS[y.id], y))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Exhaust which of your cards (glowing)?`); if (!t) return;
    t.exhausted = true; log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} is exhausted.`); await exhaustedFx(c.p, c.src, [t]);
    const was = c.ctx.subject; c.ctx.subject = t; try { for (const x of a.then) await subAct(c, x); } finally { c.ctx.subject = was; } c.ctx.did = true;
  } };
/* GRANT_FX to:'self': this card itself gains the effect */
{ const X = FX_ACTIONS.GRANT_FX, { chk, can, run } = X; X.chk = a => a.to === 'self' ? a.match == null && a.later == null && chk(Object.assign({}, a, { to: 'pick' })) : chk(a); X.can = (c, a) => a.to === 'self' ? fieldList(c.p).includes(c.src) : can(c, a);
  X.run = async (c, a) => { if (a.to !== 'self') return run(c, a); (c.src.grantFx = c.src.grantFx || []).push({ e: parseEffects([a.fx]).effects[0], until: a.until, battleNo: G.battleNo, turnNo: G.turnNo }); c.ctx.did = true; }; }
/* REVEAL_LIFE_RESERVE {gwCore: colour, miss: [actions]}: each counted card also puts a Void core on one of your Grandwalker Nexuses of that colour; miss = "when this doesn't reduce the opposing Life" (Bombardment) */
const revealGwCore = async (c, a, k) => { for (let i = 0; i < k; i++) { const L = c.p.nexus.filter(n => isGW(n) && ccolors(CARDS[n.id], n).includes(a.gwCore)); if (!L.length) return; const t = c.p.cpu || L.length < 2 ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Which Nexus gets the core (glowing)?`) || L[0]; if (takeFromVoid(c.p, 1)) t.cores++; } io.view({ type: 'board' }); };
/* FLASH_TAX {n}: "when the opponent would use a Flash effect, unless they pay n extra cost, it can't be used" (this battle). While the opponent chooses, reserveTotal counts the tax as gone, so only what they can still pay is offered;
   it is paid before the effect. shortcut: a payment picked by hand is planned again after the tax, when players ask for it */
FX_ACTIONS.FLASH_TAX = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 9, txt: a => `during this battle, the opponent pays ${a.n} more for each Flash effect they use`, can: () => !!G.attacker, run: async (c, a) => { c.opp.flashTax = { b: G.battleNo, n: a.n }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} Flash effects cost ${a.n} more in this battle.`); } };
const taxView = p => G && G.flashTaxView && G.flashTaxView.key === p.key ? G.flashTaxView.n : 0;
const flashTaxN = p => p.flashTax && p.flashTax.b === G.battleNo ? p.flashTax.n : 0;
const payRoom = p => reserveTotal(p) + fieldList(p).reduce((n, f) => n + (isGW(f) ? 0 : Math.max(0, spare(f))), 0);
async function payFlashTax(p, ch, n) { delete ch.plan; if (ch.accel) ch.accel.plan = null; const got = takeCores(p, n); p.trashCores.n += got.n; if (got.soul) p.trashCores.soul = true; log(`${who(p)} ${p.cpu ? 'pays' : 'pay'} ${n} more to use a Flash effect.`); io.view({ type: 'board' }); }
/* selfFighting: this card is the attacking or blocking Spirit of the current battle */
const FX_COND9 = { selfFighting: { ok: v => typeof v === 'boolean', is: (o, v, x) => { const s = x && x.selfInst; return !!(s && G.attacker && (G.attacker === s || G.blocker === s)) === v; } },
  fieldOnly: { ok: v => !!v && Number.isInteger(v.n) && typeof v.color === 'string' && ['trash', 'removed', 'field'].includes(v.with), is: (o, v) => { const L = fieldList(o).flatMap(s => [s, ...bravesOf(s)]).concat(v.with === 'trash' ? o.trash : v.with === 'removed' ? o.removed : []).map(s => ccolors(CARDS[s.id], s)).filter(c => c.length); return L.length >= v.n && L.every(c => c.length === 1 && c[0] === v.color); } } };
Object.assign(FX_COND2, FX_COND9); for (const k of Object.keys(FX_COND9)) FX_COND_KEYS.add(k);
/* STATIC REMAIN_VOID {then?: [actions]} to self: "when depleted / destroyed by opposing effects, by putting a core from the Void to this Spirit, it remains on the Field, exhausted. Then, ..." (then is asked at the next event flush) */
STATIC_FLAGS.push('REMAIN_VOID'); STATIC_PARSE.REMAIN_VOID = (e, o) => { if (e.to !== 'self') return 'needs to:"self"'; if (e.then) { const L = parseActionList(e.then); if (L.error) return L.error; o.then = L.actions || e.then; } return null; };
{ const base = leaveHook; leaveHook = (p, s, why, battle) => {
  if (!battle && (why === 'destroyed' || why === 'depleted') && G && G.fxBy && G.fxBy !== p.key && p.spirits.includes(s) && !s.noRemain) {
    const x = fxEntries(s).find(({ e }) => e.trigger === 'STATIC' && e.flag === 'REMAIN_VOID' && (!e.lv || e.lv.includes(lvNo(s) || 1)) && fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: s }));
    if (x && totalCores(s) + 1 >= minCores(CARDS[s.id]) + lvCostUp(s)) { takeFromVoid(p, 1); s.cores++; s.exhausted = true; log(`${CARDS[s.id].name}: a core comes from the Void; it remains on the Field, exhausted.`); if (x.e.then) G.evQ.push({ type: 'REMAIN_THEN', key: p.key, inst: s, then: x.e.then }); return true; }
  }
  return base(p, s, why, battle); }; }
const remainThen = async ev => { const p = G.p[ev.key], c = { p, opp: G.p[other(ev.key)], src: ev.inst, ctx: {} }; if (!p.spirits.includes(ev.inst)) return; for (const a of ev.then) if (actCan(c, a) && (ev.now || p.cpu || await ask({ title: `✨ ${esc(CARDS[ev.inst.id].name)}`, html: `Do you want to ${FX_ACTIONS[a.do].txt(a)}?`, buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key))) await subAct(c, a); };
/* DISCARD_DESTROY_BP {match}: "discard a <match> Spirit card from your Hand; destroy an opposing Spirit / Ultimate with BP equal or inferior to its LV1 BP" (Card Slash) */
FX_ACTIONS.DISCARD_DESTROY_BP = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'discard a matching Spirit card from your Hand and destroy an opposing Spirit or Ultimate with BP up to its LV1 BP',
  cands: (c, a) => c.p.hand.filter(h => h !== c.src && CARDS[h.id].levels && CARDS[h.id].levels.length && fxMatch(CARDS[h.id], a.match)), can: (c, a) => FX_ACTIONS.DISCARD_DESTROY_BP.cands(c, a).length > 0,
  run: async (c, a) => { const X = FX_ACTIONS.DISCARD_DESTROY_BP, bp = h => CARDS[h.id].levels[0].bp || 0, d = h => ({ do: 'DESTROY_ANY', bpLe: bp(h) }), L = X.cands(c, a); c.ctx.did = false; if (!L.length) return;
    const t = c.p.cpu ? L.slice().sort((x, y) => bp(x) - bp(y)).find(h => bp(h) >= 1000 && actCan(c, d(h))) : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, 'Discard which Spirit card?', false) || L[0]; if (!t) return;
    removeFrom(c.p.hand, t); c.p.trash.push(t); log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} is discarded.`); io.view({ type: 'board' }); c.ctx.did = true; if (bp(t) >= 1000 && actCan(c, d(t))) await subAct(c, d(t)); } };
/* OPP_CORES_DOWN_TO {n, banish: {n, match}}: "by banishing n <match> cards from your Trash, the opponent sends their own cores to the Void until n are left on their Field, Reserve and Trash" (Time Vent; nothing prevents it) */
const coreSpots = p => fieldList(p).filter(f => totalCores(f) > 0).map(f => ({ k: CARDS[f.id].name, n: totalCores(f), f })).concat([{ k: 'Reserve', n: p.reserve.n + (p.reserve.soul ? 1 : 0), z: p.reserve }, { k: 'Trash', n: p.trashCores.n + (p.trashCores.soul ? 1 : 0), z: p.trashCores }]).filter(x => x.n > 0);
FX_ACTIONS.OPP_CORES_DOWN_TO = { chk: a => kwKeys(a, ['n', 'banish']) && Number.isInteger(a.n) && a.n >= 1 && !!a.banish && Number.isInteger(a.banish.n) && hasMatch(a.banish.match), txt: a => `banish ${a.banish.n} matching cards from your Trash; the opponent sends their cores to the Void until ${a.n} are left`,
  can: (c, a) => c.p.trash.filter(x => fxMatch(CARDS[x.id], a.banish.match)).length >= a.banish.n && coreSpots(c.opp).reduce((n, x) => n + x.n, 0) > a.n,
  run: async (c, a) => {
    if (!FX_ACTIONS.OPP_CORES_DOWN_TO.can(c, a)) { c.ctx.did = false; return; } const q = c.opp; for (const x of c.p.trash.filter(y => fxMatch(CARDS[y.id], a.banish.match)).slice(0, a.banish.n)) { removeFrom(c.p.trash, x); c.p.banished.push(x); }
    const S = coreSpots(q); for (const x of S) x.keep = 0;
    for (let i = 0; i < a.n; i++) { const L = S.filter(x => x.keep < x.n), t = q.cpu ? L.slice().sort((x, y) => (y.f ? (y.keep < minCores(CARDS[y.f.id]) ? bpOf(y.f) + 1 : 0) : 0) - (x.f ? (x.keep < minCores(CARDS[x.f.id]) ? bpOf(x.f) + 1 : 0) : 0))[0] : L[await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, html: `You keep ${a.n} cores in all. Where does core ${i + 1} stay?`, buttons: L.map((x, j) => ({ label: `${x.k} (${x.keep} of ${x.n})`, cls: 'blue', value: j })) }, q.key) || 0]; t.keep++; }
    for (const x of S) { const h = x.f || x.z, soul = h.soul && x.keep > 0, num = x.f ? 'cores' : 'n', nn = x.keep - (soul ? 1 : 0); q.void += h[num] - nn; if (h.soul && !soul) { h.soul = false; q.void += 1; } h[num] = nn; }
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${who(q)} ${q.cpu ? 'keeps' : 'keep'} ${a.n} cores.`); checkDepletion(q); io.view({ type: 'board' }); } };
/* BOUNCE_OPP.perBrave: one target for each Brave on the Spirit of this event */
{ const X = FX_ACTIONS.BOUNCE_OPP, { chk, run } = X, bare = a => { const q = Object.assign({}, a); delete q.perBrave; return q; }, k = c => { const s = c.ctx.subject || c.ctx.attacker || c.src; return s ? bravesOf(s).length : 0; };
  X.chk = a => (a.perBrave == null || (a.perBrave === true && a.n == null && !a.all)) && chk(bare(a)); const can = X.can; X.can = (c, a) => a && a.perBrave ? k(c) > 0 && can(c, bare(a)) : can(c, a); X.run = (c, a) => a.perBrave ? run(c, Object.assign(bare(a), { n: k(c) })) : run(c, a); }
/* STATIC IMMORTALITY to self: costIn [costs] | family | match: which destroyed Spirit of yours lets this card come from the Trash (match: Nether Immortality; a Nexus is deployed) */
STATIC_PARSE.IMMORTALITY = (e, o) => { const ci = e.costIn, fam = e.family; if ([ci, fam, e.match].filter(x => x != null).length !== 1 || (e.mirage != null && e.mirage !== true)) return 'needs one of "costIn", "family", "match" (and "mirage": true)'; if (e.mirage) o.mirage = true;
  if (e.match) { o.match = e.match; return hasMatch(e.match) ? null : '"match" is empty'; }
  if (ci != null) { o.costIn = ci; return Array.isArray(ci) && ci.length && ci.length <= 8 && ci.every(x => Number.isInteger(x) && x >= 0 && x <= 30) ? null : '"costIn" must be a list of costs 0-30'; }
  o.family = fam; return typeof fam === 'string' && fam && fam.length <= 60 ? null : '"family" must be a family name'; };
/* names the card texts quote whose English spelling is ambiguous (measured against the Japanese names of all cards, 2026-12-27): "Z" is not every z, "Steel" not every steel */
const NAME_SETS = { z: n => /(^|[^A-Za-z])Z{1,2}(?![A-Za-z])|RZ-|CZN-|Phoenix Zephyr|GODZILLA|Rider Z[OX]/.test(n) && !/Cross-Z/.test(n),
  steel: n => /Steel/.test(n) && !/Steel(anodon|horn|-Harpon|Machine|BondDeity|BladeDragon|Guardian|Ultimate|Wing|Wyvern| Barrage| Moon)|The Steel Forest/.test(n),
  key: n => /[(/]Key[)/]/.test(n), ba: n => /[(/]Ba[)/]/.test(n), dr: n => /[(/]Dr[)/]/.test(n),
  nether: n => /Nether(?!dwarf|d-Baaral|Witch)|Evil Gate to the Thanatos/.test(n),
  godking: n => /God-?King|Deity Catastrophedragon|ElectricGodEmperor|HolyEvilDivineEmperor|KnightsEmperor Avalo/.test(n) };
function nameHas(name, q) { const k = q.toLowerCase(), f = Object.hasOwn(NAME_SETS, k) && NAME_SETS[k]; return f ? f(name) : name.toLowerCase().includes(k); }
/* conditions: anyIf [conditions] = one of them holds; mirageOnly 'colour' = your set Mirage has this colour and no other */
const FX_COND10 = { anyIf: { ok: v => Array.isArray(v) && v.length > 1 && v.length <= 4 && v.every(x => !parseCond(x).error), is: (o, v, x) => v.some(q => fxIf(o, G.p[other(o.key)], q, x || {})) },
  mirageOnly: { ok: v => COLORS.includes(v), is: (o, v) => { const m = o.mirage && o.mirage.mirage && ccolors(CARDS[o.mirage.id], o.mirage); return !!m && m.length === 1 && m[0] === v; } } };
Object.assign(FX_COND2, FX_COND10); for (const k of Object.keys(FX_COND10)) FX_COND_KEYS.add(k);
/* STATIC MIRAGE_TRANCE {colors}: "your <colours> Mirage also activates its LV1/LV2 Nexus effects, except (When Deployed)": the set card itself has them, as During Set effects, whatever the number of Trance Spirits.
   STATIC MIRAGE_SYNCHRO {match} (zone:'mirage'): "every <match> Spirit you control also activates its (Your / Opposing / Either Attack Step) Mirage effects": the Spirit has them as its own */
STATIC_FLAGS.push('MIRAGE_TRANCE', 'MIRAGE_SYNCHRO');
STATIC_PARSE.MIRAGE_TRANCE = (e, o) => { if (e.to !== 'self' || !Array.isArray(e.colors) || !e.colors.length || !e.colors.every(x => COLORS.includes(x))) return 'needs to:"self" and "colors"'; o.colors = e.colors.slice(); return null; };
STATIC_PARSE.MIRAGE_SYNCHRO = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match) || e.zone !== 'mirage') return 'needs to:"own", a "match" and zone:"mirage"'; o.match = e.match; return null; };
let MIR_IDS = null, _mirBusy = false; const mirIds = () => MIR_IDS || (MIR_IDS = new Set(Object.keys(CARDS).filter(k => CARDS[k] && (CARDS[k].effects || []).some(e => e.flag === 'MIRAGE_TRANCE' || e.flag === 'MIRAGE_SYNCHRO'))));
const inAttackStep = e => !!e.if && (e.if.attackStep === true || e.if.step === 'ATTACK') || ['START_ATTACK', 'ALLY_ATTACKS', 'OPP_ATTACKS'].includes(e.trigger);
{ const base = fxEntries; fxEntries = f => {
  const out = base(f); if (_mirBusy || !G || !mirIds().size) return out;
  const o = [G.p.player, G.p.opponent].find(q => q && q.mirage && q.mirage.mirage && (q.mirage === f || q.spirits.includes(f))); if (!o) return out;
  const live = (h, e) => (!e.lv || e.lv.includes(lvNo(h))) && (!e.oc || ocActive(h)) && fxIf(o, G.p[other(o.key)], e.if, { selfInst: h }), M = CARDS[o.mirage.id]; _mirBusy = true;
  try {
    if (f === o.mirage) return M.type === 'Nexus' && o.spirits.some(h => fxEntries(h).some(({ e }) => e.flag === 'MIRAGE_TRANCE' && live(h, e) && ccolors(M, f).some(x => e.colors.includes(x))))
      ? out.map(x => x.e.zone || x.e.trigger === 'SUMMONED' ? x : { e: Object.assign({}, x.e, { zone: 'mirage', lv: undefined, to: x.e.to }), idx: x.idx }) : out;
    const own = (CARDS[f.id].effects || []).map((e, j) => ({ e, j })).filter(({ e }) => e.zone === 'mirage' && e.flag !== 'MIRAGE_SYNCHRO' && inAttackStep(e));
    return own.length && fxEntries(o.mirage).some(({ e }) => e.flag === 'MIRAGE_SYNCHRO' && live(o.mirage, e) && fxMatch(CARDS[f.id], e.match, f)) ? out.concat(own.map(({ e, j }) => ({ e: Object.assign({}, e, { zone: undefined }), idx: 'Y' + j }))) : out;
  } finally { _mirBusy = false; } }; }
/* DISCARD_MIRAGE {}: "by discarding your Mirage" (Mirage Boost) */
FX_ACTIONS.DISCARD_MIRAGE = { chk: a => kwKeys(a, []), txt: () => 'discard your set Mirage', can: c => !!c.p.mirage && !!c.p.mirage.mirage,
  run: async c => { const m = c.p.mirage; c.ctx.did = false; if (!m || !m.mirage) return; m.mirage = false; c.p.mirage = null; c.p.trash.push(m); c.ctx.did = true; log(`${CARDS[c.src.id].name}: the Mirage ${CARDS[m.id].name} is discarded.`); io.view({ type: 'board' }); } };
/* SYMBOLS_FIX_ALL {n, color, match}: "during this turn, the symbols of all your <match> are fixed as n <colour> symbols" (those on the Field now) */
FX_ACTIONS.SYMBOLS_FIX_ALL = { chk: a => kwKeys(a, ['n', 'color', 'match']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 6 && COLORS.includes(a.color) && hasMatch(a.match), txt: a => `during this turn, the symbols of all your matching cards are fixed as ${a.n} ${a.color} symbols`,
  can: (c, a) => c.p.spirits.some(s => fxMatch(CARDS[s.id], a.match, s)), run: async (c, a) => { const L = c.p.spirits.filter(s => fxMatch(CARDS[s.id], a.match, s)); for (const s of L) s.symSet = { turn: G.turnNo, battle: 0, n: a.n, color: a.color };
    c.ctx.did = L.length > 0; if (L.length) { log(`${CARDS[c.src.id].name}: ${L.map(s => CARDS[s.id].name).join(', ')}: ${a.n} ${a.color} symbols each during this turn.`); io.view({ type: 'board' }); } } };
/* STATIC DEPLETE_NO_FX to self: "the effects of targets depleted by this card's effects can't activate" (nothing keeps them on the Field either) */
STATIC_FLAGS.push('DEPLETE_NO_FX'); STATIC_PARSE.DEPLETE_NO_FX = e => e.to === 'self' ? null : 'needs to:"self"';
{ const base = leaveHook; leaveHook = (p, s, why, battle) => {
  if (why === 'depleted' && G && G.fxSrc && G.fxBy && G.fxBy !== p.key && p.spirits.includes(s) && flagActive(G.p[G.fxBy], 'DEPLETE_NO_FX', G.fxSrc)) { s.noFx = true; return false; }
  return base(p, s, why, battle); }; }
/* DESTROY coresTrash: "the cores of the Spirit destroyed by this effect are sent to the Trash, not the Reserve"; {mark}: only when this card was summoned that way */
{ const X = FX_ACTIONS.DESTROY, { chk, run, can, txt } = X, bare = a => { const q = Object.assign({}, a); delete q.coresTrash; return q; };
  X.chk = a => (a.coresTrash == null || a.coresTrash === true || (typeof a.coresTrash === 'object' && typeof a.coresTrash.mark === 'string')) && chk(bare(a)); X.can = (c, a) => can(c, a && bare(a)); X.txt = a => txt(bare(a)) + (a.coresTrash ? '; its cores go to the Trash' : '');
  X.run = async (c, a) => {
    if (!a.coresTrash || (a.coresTrash.mark && !fxIf(c.p, c.opp, { viaMark: a.coresTrash.mark }, { selfInst: c.src }))) return run(c, bare(a)); const q = c.opp, was = q.spirits.slice(); await run(c, bare(a));
    for (const s of was) if (!q.spirits.includes(s) && s.lostCores != null) { const n = Math.min(s.lostCores, q.reserve.n); q.reserve.n -= n; q.trashCores.n += n; if (s.soulLost && q.reserve.soul) { q.reserve.soul = false; q.trashCores.soul = true; } log(`${n} core${n === 1 ? '' : 's'} of ${CARDS[s.id].name} go to the Trash.`); io.view({ type: 'board' }); } }; }
/* REVEAL_DEPLOY seen {lvGe, match, then}: "when it reveals a <match> card, immediately ..." once, before the summon (Resonance Blast) */
const revealSeen = async (c, a, top) => { const q = a.seen; if (q && lvNo(c.src) >= q.lvGe && top.some(x => fxMatch(CARDS[x.id], q.match))) for (const x of q.then) await subAct(c, x); };
{ const X = FX_ACTIONS.REVEAL_DEPLOY, chk = X.chk; X.chk = a => (a.seen == null || (Number.isInteger(a.seen.lvGe) && hasMatch(a.seen.match) && !parseActionList(a.seen.then).error)) && chk(a); }
/* TWIN_BATTLE {}: Consecutive Blade: "the opponent must block with two Spirits/Ultimates if possible (the opponent chooses; with one only, that one), and both battle this Spirit at the same time" (att.twin, read by doBattleInner).
   life N: while this Spirit is LV N or more, each one destroyed by that BP comparison sends an opposing Life to the Reserve (TWIN_TARGET: each one that leaves by depletion / destruction once the battle is on; below LV N the targeting does nothing)
   TWIN_TARGET {}: True Consecutive Blade: "target up to two opposing Spirits/Ultimates and battle them at once" (exhausted ones too) */
const twinLvOK = a => kwKeys(a, ['life']) && (a.life == null || (Number.isInteger(a.life) && a.life >= 1 && a.life <= 5));
FX_ACTIONS.TWIN_BATTLE = { chk: twinLvOK, txt: () => 'the opponent must block with two Spirits/Ultimates if possible, and this Spirit battles both at the same time', can: c => !!G.attacker && G.attacker === c.src,
  run: async (c, a) => { c.ctx.did = G.attacker === c.src; if (c.ctx.did) { c.src.twin = { b: G.battleNo, life: a.life }; log(`${CARDS[c.src.id].name}: two Spirits must block if possible, and both battle at once.`); } } };
FX_ACTIONS.TWIN_TARGET = { chk: twinLvOK, txt: () => 'target up to two opposing Spirits/Ultimates and battle them at once', cands: c => c.opp.spirits.filter(t => !fxImmune(c.opp, t)), can: c => !!G.attacker && G.attacker === c.src && FX_ACTIONS.TWIN_TARGET.cands(c).length > 0,
  run: async (c, a) => { c.ctx.did = false; const T = []; let L = FX_ACTIONS.TWIN_TARGET.cands(c); if (G.attacker !== c.src || (a.life && lvNo(c.src) < a.life)) return;
    if (c.p.cpu) { L.sort((x, y) => bpOf(x) - bpOf(y)); L = L.filter((x, i) => !i || bpOf(x) < bpOf(c.src)); }
    while (T.length < Math.min(2, L.length)) { const R = L.filter(x => !T.includes(x)); if (c.p.cpu) { T.push(R[0]); continue; }
      const uid = await pickFromField({ text: `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Battle which opposing Spirit (${T.length + 1} of up to 2)?`, uids: R.map(x => x.uid), buttons: T.length ? [{ label: 'Only this one', cls: 'cancel', value: 'none' }] : [] }, c.p.key), t = R.find(x => x.uid === uid) || (T.length ? null : R[0]); if (!t) break; T.push(t); }
    if (!T.length) return; c.src.atkT = { s: T[0], b: G.battleNo }; c.src.twin = { b: G.battleNo, s: T, life: a.life }; c.ctx.did = true; log(`${CARDS[c.src.id].name} battles ${T.map(t => CARDS[t.id].name).join(' and ')} at once.`); } };
const twinOf = att => att.twin && att.twin.b === G.battleNo ? att.twin : null;
const twinLife = async (A, D, att, tw, n, lv) => { if (n > 0 && tw.life && lv >= tw.life && D.life > 0) await runActions({ p: A, opp: D, src: att, ctx: {} }, { actions: [{ do: 'LIFE_TO_RESERVE', n: Math.min(n, 5) }] }); };
/* SUMMON_THIS soulAll: Soul Swift: "the Soul Core of your Reserve alone pays the whole summon cost; the cores put onto it come from the Reserve" */
{ const X = FX_ACTIONS.SUMMON_THIS, { chk, can, run, txt } = X, bare = a => { const q = Object.assign({}, a); delete q.soulAll; return q; };
  X.chk = a => (a.soulAll == null || (a.soulAll === true && a.payN == null && !a.free && !a.soul)) && chk(bare(a)); X.txt = a => a.soulAll ? 'summon this card: the Soul Core of your Reserve pays the whole cost' : txt(a);
  X.can = (c, a) => a && a.soulAll ? c.p.reserve.soul && c.p.reserve.n >= minCores(CARDS[c.src.id], c.p) && can(c, { do: 'SUMMON_THIS', payN: 0 }) : can(c, a);
  X.run = async (c, a) => { if (!a.soulAll) return run(c, a); c.ctx.did = false; if (!X.can(c, a)) return; soulToTrash(c.p, soulCoreHolder(c.p, null)); await run(c, { do: 'SUMMON_THIS', payN: 0 }); }; }
/* SOUL_OR_GW_TO_TRASH {}: "by sending your Soul Core, or a core from your Grandwalker Nexus, to the Trash" (War Catalyze) */
FX_ACTIONS.SOUL_OR_GW_TO_TRASH = { chk: a => kwKeys(a, []), txt: () => 'send your Soul Core or a core from your Grandwalker Nexus to the Trash', gws: c => c.p.nexus.filter(n => isGW(n) && n.cores > 0), can: c => !coreFrozen(c.p) && (soulCoreHolder(c.p, null) !== null || FX_ACTIONS.SOUL_OR_GW_TO_TRASH.gws(c).length > 0),
  run: async c => { const p = c.p, G1 = FX_ACTIONS.SOUL_OR_GW_TO_TRASH.gws(c), h = soulCoreHolder(p, null); c.ctx.did = false; if (!FX_ACTIONS.SOUL_OR_GW_TO_TRASH.can(c)) return;
    const v = h === null ? G1[0].uid : !G1.length ? 'soul' : p.cpu ? G1.slice().sort((x, y) => y.cores - x.cores)[0].uid : await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Which core goes to the Trash?', buttons: [{ label: 'The Soul Core', cls: 'primary', value: 'soul' }].concat(G1.map(n => ({ label: `A core of ${CARDS[n.id].name} (${n.cores})`, cls: 'blue', value: n.uid }))) }, p.key), n = G1.find(x => x.uid === v);
    if (n) { n.cores--; p.trashCores.n++; } else if (h !== null) soulToTrash(p, h); else return; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${n ? 'a core of ' + CARDS[n.id].name : 'the Soul Core'} goes to the Trash.`); checkDepletion(p); io.view({ type: 'board' }); } };
/* TRASH_ALL_TO_SELF {}: "put all cores from your Trash on this Spirit" (the Soul Core too) */
FX_ACTIONS.TRASH_ALL_TO_SELF = { chk: a => kwKeys(a, []), txt: () => 'put all cores from your Trash on this Spirit', can: c => !coreFrozen(c.p) && c.p.spirits.includes(c.src) && c.p.trashCores.n + (c.p.trashCores.soul ? 1 : 0) > 0,
  run: async c => { const T = c.p.trashCores; c.ctx.did = false; if (!FX_ACTIONS.TRASH_ALL_TO_SELF.can(c)) return; const n = T.n + (T.soul ? 1 : 0); c.src.cores += T.n; if (T.soul) { c.src.soul = true; T.soul = false; } T.n = 0; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${n} cores come from ${poss(c.p)} Trash onto it.`); coresSent(c.p, c.src, n); io.view({ type: 'board' }); } };
/* SUMMON_SELF_BY_RETURN {n, mark}: "by returning n of your <match> Spirits to the Hand, summon this card without paying the cost" (DNA Digivolution); mark = how it came (condition viaMark) */
{ const X = FX_ACTIONS.SUMMON_SELF_BY_RETURN, { chk, can, run } = X, bare = a => { const q = Object.assign({}, a); delete q.n; delete q.mark; return q; }, room = (c, a) => X.cands(c, a).length >= a.n && asIfReturned(c.p, X.cands(c, a).slice(0, a.n), () => canPlaceFree(c.p, c.src));
  X.chk = a => a.n == null ? a.mark == null && chk(a) : Number.isInteger(a.n) && a.n >= 1 && a.n <= 4 && (a.mark == null || typeof a.mark === 'string') && chk(bare(a)); X.can = (c, a) => a && a.n != null ? c.p.hand.includes(c.src) && room(c, a) : can(c, a);
  X.run = async (c, a) => { if (a.n == null) return run(c, a); c.ctx.did = false; if (!X.can(c, a)) return; const T = [];
    while (T.length < a.n) { const L = X.cands(c, a).filter(s => !T.includes(s)), t = c.p.cpu ? L.slice().sort((x, y) => bpOf(x) - bpOf(y))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Return which of your Spirits to the Hand (${T.length + 1} of ${a.n})?`); if (!t) return; T.push(t); }
    for (const t of T) { bounceCard(c.p, t, 'hand'); log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} returns to the Hand.`); } checkDepletion(c.p); handUp(c.p, T.length); io.view({ type: 'board' });
    await FX_ACTIONS.SUMMON_THIS.run(c, Object.assign({ do: 'SUMMON_THIS', free: true }, a.mark ? { mark: a.mark } : {})); }; }
