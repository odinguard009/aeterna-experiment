/* Keywords, part 6 (v0.284.0). docs/ai/effect-format.md, "Schema 701". */
/* STATIC BRAVE_COST_ZERO to self, on a Brave: "while combined, this Brave is Cost 0" (read by ccost) */
STATIC_FLAGS.push('BRAVE_COST_ZERO'); STATIC_PARSE.BRAVE_COST_ZERO = STATIC_PARSE.ADVENT_ANY;
const braveCost0 = b => (CARDS[b.id].effects || []).some(e => e.flag === 'BRAVE_COST_ZERO');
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
const remainThen = async ev => { const p = G.p[ev.key], c = { p, opp: G.p[other(ev.key)], src: ev.inst, ctx: {} }; if (!p.spirits.includes(ev.inst)) return; for (const a of ev.then) if (actCan(c, a) && (p.cpu || await ask({ title: `✨ ${esc(CARDS[ev.inst.id].name)}`, html: `Do you want to ${FX_ACTIONS[a.do].txt(a)}?`, buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key))) await subAct(c, a); };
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
STATIC_PARSE.IMMORTALITY = (e, o) => { const ci = e.costIn, fam = e.family; if ([ci, fam, e.match].filter(x => x != null).length !== 1) return 'needs one of "costIn", "family", "match"';
  if (e.match) { o.match = e.match; return hasMatch(e.match) ? null : '"match" is empty'; }
  if (ci != null) { o.costIn = ci; return Array.isArray(ci) && ci.length && ci.length <= 8 && ci.every(x => Number.isInteger(x) && x >= 0 && x <= 30) ? null : '"costIn" must be a list of costs 0-30'; }
  o.family = fam; return typeof fam === 'string' && fam && fam.length <= 60 ? null : '"family" must be a family name'; };
/* names the card texts quote whose English spelling is ambiguous (measured against the Japanese names of all cards, 2026-12-27): "Z" is not every z, "Steel" not every steel */
const NAME_SETS = { z: n => /(^|[^A-Za-z])Z{1,2}(?![A-Za-z])|RZ-|CZN-|Phoenix Zephyr|GODZILLA|Rider Z[OX]/.test(n) && !/Cross-Z/.test(n),
  steel: n => /Steel/.test(n) && !/Steel(anodon|horn|-Harpon|Machine|BondDeity|BladeDragon|Guardian|Ultimate|Wing|Wyvern| Barrage| Moon)|The Steel Forest/.test(n),
  nether: n => /Nether(?!dwarf|d-Baaral|Witch)|Evil Gate to the Thanatos/.test(n),
  godking: n => /God-?King|Deity Catastrophedragon|ElectricGodEmperor|HolyEvilDivineEmperor|KnightsEmperor Avalo/.test(n) };
function nameHas(name, q) { const k = q.toLowerCase(), f = Object.hasOwn(NAME_SETS, k) && NAME_SETS[k]; return f ? f(name) : name.toLowerCase().includes(k); }
