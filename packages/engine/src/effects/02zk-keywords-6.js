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
