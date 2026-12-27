/* Keyword readiness, part 7 (v0.284.0, schema 701): battles that go on (Stampede, Emperor Road), what happens when the targeted Spirit is lost, pre-advent cards added by effects, High Speed - Mystery and more. */
/* STAMPEDE {mill?, any?, sure?}: "target and attack the opposing Spirit with the lowest cost. When the blocking Spirit is destroyed (any: or depleted), (discard <mill> cards from the opposing decktop,) target the next one and make it block" (sure: not prevented by opposing effects).
   Official Q&A BS36-X06, BS76-X12: the battle goes back to the block declaration; exhausted Spirits too, not those that can't block or are unaffected; the attack effects are not used again. */
const stampTargets = (A, D, att, S) => { const L = D.spirits.filter(t => CARDS[t.id].type !== 'Ultimate' && !S.done.includes(t.uid) && !isImagine(t) && !flagActive(D, 'CANT_BLOCK', t) && (S.sure || !fxImmune0(D, t, { p: A, src: att }))), lo = Math.min(...L.map(t => ccost(CARDS[t.id], t))); return L.filter(t => ccost(CARDS[t.id], t) === lo); };
async function stampPick(A, D, att, S) {
  const L = stampTargets(A, D, att, S); if (!L.length) return null;
  const t = L.length === 1 ? L[0] : A.cpu ? L.slice().sort((x, y) => (bpOf(y) <= bpOf(att) ? bpOf(y) : -1) - (bpOf(x) <= bpOf(att) ? bpOf(x) : -1))[0] : await fxPickTarget({ p: A, opp: D, src: att, ctx: {} }, L, `✨ <b>${esc(CARDS[att.id].name)}</b><br>Tap which Spirit with the lowest cost must block (glowing).`) || L[0];
  att.atkT = { s: t, b: G.battleNo }; log(`${CARDS[att.id].name} targets ${poss(D)} ${CARDS[t.id].name}.`); return t;
}
FX_ACTIONS.STAMPEDE = { chk: a => kwKeys(a, ['mill', 'any', 'sure']) && (a.mill == null || (Number.isInteger(a.mill) && a.mill >= 1 && a.mill <= 20)) && [a.any, a.sure].every(x => x == null || x === true),
  txt: a => `target and attack the opposing Spirit with the lowest cost; when the blocking Spirit is ${a.any ? 'depleted / ' : ''}destroyed, ${a.mill ? `discard ${a.mill} cards from the opposing decktop and ` : ''}make the next one block`,
  can: c => !!c.src && G.attacker === c.src, run: async (c, a) => { const S = { b: G.battleNo, done: [], any: !!a.any, sure: !!a.sure, mill: a.mill || 0 }; c.ctx.did = false; if (G.attacker !== c.src) return; c.src.stamp = S; c.ctx.did = !!(await stampPick(c.p, c.opp, c.src, S)); } };
/* CHAIN_BATTLES {n, lv}: "once per turn, this Spirit can battle up to n times in a row" (Emperor Road): after each battle its owner may go on from the Flash Timing before the block, while the Spirit is on level lv or higher.
   Official Q&A BS57-X01: "at the end of the battle" waits for the last one; the attack effects are not used again; it does not exhaust again; an attack that never went on does not use up the turn. */
FX_ACTIONS.CHAIN_BATTLES = { chk: a => kwKeys(a, ['n', 'lv']) && Number.isInteger(a.n) && a.n >= 2 && a.n <= 9 && (a.lv == null || (Number.isInteger(a.lv) && a.lv >= 1 && a.lv <= 6)), txt: a => `this Spirit can battle up to ${a.n} times in a row`,
  can: c => !!c.src && G.attacker === c.src && c.src.chainT !== G.turnNo, run: async (c, a) => { c.src.chain = { b: G.battleNo, left: a.n - 1, lv: a.lv || 1 }; c.ctx.did = true; } };
/* trigger OPP_BLOCKER_LOST: "when a Spirit that blocked your <match> Spirit is depleted / destroyed" (subject = your attacking Spirit); read after each battle of the attack */
FX_TRIGGERS.push('OPP_BLOCKER_LOST'); FX_TRIGGER_TEXT.OPP_BLOCKER_LOST = 'When a Spirit that blocked your Spirit is depleted / destroyed';
/* ON_TARGET_LOST {then}: "when the specified target is depleted / destroyed, ..." (True Infinite Flame), also when the attacker is lost with it */
FX_ACTIONS.ON_TARGET_LOST = { chk: a => kwKeys(a, ['then']) && Array.isArray(a.then) && !parseActionList(a.then).error, txt: a => `when that target is depleted / destroyed: ${a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', ')}`,
  can: c => { const t = G.attacker; return !!(t && t.atkT && t.atkT.b === G.battleNo); }, run: async (c, a) => { const t = G.attacker; t.onLost = { b: G.battleNo, t: t.atkT.s, src: c.src, then: a.then }; c.ctx.did = true; } };
/* does the battle go on? Read by doBattleInner (08) after every round */
async function nextRound(A, D, att) {
  if (!G || G.over) return false;
  const L = att.onLost, no = G.battleNo;
  if (L && L.b === no && L.t.lostB === no) { att.onLost = null; await runActions({ p: A, opp: D, src: L.src, ctx: { attacker: att, subject: att } }, { actions: L.then }); await flushBursts(); if (G.over) return false; }
  if (G.battleCut === no || !A.spirits.includes(att)) return false;
  const S = att.stamp, foe = G.foe && G.foe.no === no ? G.foe.s : null;
  if (foe && foe.lostB === no && foe.toldB !== no) { foe.toldB = no; await fireFx(A, 'OPP_BLOCKER_LOST', null, { subject: att, attacker: att }); await flushBursts(); if (G.over) return false; }
  if (S && S.b === no && foe && !S.done.includes(foe.uid) && foe.lostB === no && (S.any || foe.lostW === 'destroyed')) {
    S.done.push(foe.uid); if (S.mill) await runActions({ p: A, opp: D, src: att, ctx: { attacker: att } }, { actions: [{ do: 'MILL_OPP', n: S.mill }] }); await flushBursts();
    if (!G.over && A.spirits.includes(att) && await stampPick(A, D, att, S)) { G.blocker = null; return true; }
  }
  const C = att.chain; if (G.over || !C || C.b !== no || C.left < 1 || !A.spirits.includes(att) || lvNo(att) < C.lv || (att.chainT === G.turnNo && att.chainB !== no)) return false;
  const top = Math.max(0, ...D.spirits.filter(t => canBlockState(D, t)).map(bpOf));
  const go = A.cpu ? top < bpOf(att) : await ask({ title: `✨ ${esc(CARDS[att.id].name)}`, peek: true, html: `Battle again (${C.left} left)?`, buttons: [{ label: 'Battle again', cls: 'primary', value: true }, { label: 'End the battle', cls: 'cancel', value: false }] }, A.key);
  if (!go) return false;
  C.left--; att.chainT = G.turnNo; att.chainB = no; att.atkT = null; G.blocker = null; log(`${CARDS[att.id].name} battles again.`); io.view({ type: 'board' }); return true;
}
/* how a Spirit was lost in this battle, and how many Spirits / Ultimates were destroyed in it (either side): per {type:'BattleKills'} */
{ const base = leaveHook; leaveHook = (p, s, why, battle) => { if (G && (why === 'destroyed' || why === 'depleted')) { s.lostW = why; if (why === 'destroyed') { if (!G.kills || G.kills.b !== G.battleNo) G.kills = { b: G.battleNo, n: 0 }; G.kills.n++; } } return base(p, s, why, battle); }; }
PER_TYPES.push('BattleKills'); PER_TXT.BattleKills = 'Spirits / Ultimates destroyed in this battle';
{ const base = perCount; perCount = (owner, q, opp, ctx) => q.type !== 'BattleKills' ? base(owner, q, opp, ctx) : G.kills && G.kills.b === G.battleNo ? Math.min(q.max != null ? q.max : Infinity, G.kills.n) : 0; }
/* TREAT_HIGHEST_ALL.self: "during this turn, this Spirit is treated as being on its highest level" */
{ const X = FX_ACTIONS.TREAT_HIGHEST_ALL, { chk, can, run, txt } = X; X.chk = a => a.self === true ? kwKeys(a, ['self']) : chk(a); X.txt = a => a && a.self ? 'this turn this Spirit is treated as being on its highest level' : txt(a);
  X.can = (c, a) => a && a.self ? c.p.spirits.includes(c.src) && !c.src.lvHighTurn : can(c, a); X.run = async (c, a) => { if (!a.self) return run(c, a); c.ctx.did = X.can(c, a); if (c.ctx.did) { c.src.lvHighTurn = true; log(`${CARDS[c.src.id].name} is treated as being on its highest level this turn.`); io.view({ type: 'board' }); } }; }
/* BLOCK_MIN {lv, who?}: "the opponent can only block with Spirits / Ultimates whose levels add up to lv or more; only one of them battles" (who 'attacker': the attack of another Spirit of yours) */
{ const X = FX_ACTIONS.BLOCK_MIN, { chk, can, run, txt } = X; X.chk = a => a.lv == null ? a.who == null && chk(a) : kwKeys(a, ['lv', 'who']) && Number.isInteger(a.lv) && a.lv >= 2 && a.lv <= 12 && (a.who == null || a.who === 'attacker'); X.txt = a => a.lv ? `the opponent can only block with levels that add up to ${a.lv} or more` : txt(a);
  X.can = (c, a) => a && a.lv ? !!G.attacker : can(c, a); X.run = async (c, a) => { if (!a.lv) return run(c, a); const t = a.who ? G.attacker : c.src; t.blockN = { b: G.battleNo, n: 1, lv: a.lv }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: only levels that add up to ${a.lv} or more can block ${CARDS[t.id].name}.`); }; }
/* STATIC REMAIN_DRAW {match} to own: "when your <match> are destroyed by opposing effects, by drawing a card from the deckbottom, all those targets remain on the Field, exhausted" (one card for all that are destroyed at once) */
STATIC_FLAGS.push('REMAIN_DRAW'); STATIC_PARSE.REMAIN_DRAW = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match)) return 'needs to:"own" and a "match"'; o.match = e.match; return null; };
{ const base = leaveHook; leaveHook = (p, s, why, battle) => {
  if (!battle && why === 'destroyed' && G && G.fxBy && G.fxBy !== p.key && p.spirits.includes(s) && !s.noRemain && flagActive(p, 'REMAIN_DRAW', s)) {
    const same = G.evQ.some(e => e.type === 'REMAIN_THEN' && e.now && e.key === p.key && e.then[0].do === 'DRAW_BOTTOM');
    if (same || p.deck.length) { if (!same) G.evQ.push({ type: 'REMAIN_THEN', key: p.key, inst: s, now: true, then: [{ do: 'DRAW_BOTTOM', n: 1 }] }); s.exhausted = true; log(`${CARDS[s.id].name} remains on the Field, exhausted.`); return true; } }
  return base(p, s, why, battle); }; }
/* PREADVENT_ADD {from: 'field' | 'nexus' | 'hand', match?, onto?, n?}: "add <any number> of your Spirits / Nexuses / a card from your Hand as pre-advent cards underneath this Spirit (onto: one of your <onto> Spirits each)". The event number = how many were added. */
FX_ACTIONS.PREADVENT_ADD = { chk: a => kwKeys(a, ['from', 'match', 'onto', 'n']) && ['field', 'nexus', 'hand'].includes(a.from) && [a.match, a.onto].every(m => m == null || hasMatch(m)) && (a.n == null || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 9)),
  txt: a => `add ${a.n || 'any number of'} ${a.from === 'hand' ? 'cards from your Hand' : a.from === 'nexus' ? 'your Nexuses' : 'your other Spirits'} as pre-advent cards underneath ${a.onto ? 'your matching Spirits' : 'this Spirit'}`,
  pool: (c, a) => (a.from === 'hand' ? c.p.hand : a.from === 'nexus' ? c.p.nexus : c.p.spirits.filter(x => x !== c.src && !x.token)).filter(x => x !== c.src && !x.token && (!a.match || fxMatch(CARDS[x.id], a.match, x))),
  hosts: (c, a) => a.onto ? c.p.spirits.filter(x => fxMatch(CARDS[x.id], a.onto, x)) : c.p.spirits.includes(c.src) ? [c.src] : [],
  can: (c, a) => FX_ACTIONS.PREADVENT_ADD.pool(c, a).length > 0 && FX_ACTIONS.PREADVENT_ADD.hosts(c, a).length > 0,
  run: async (c, a) => { const X = FX_ACTIONS.PREADVENT_ADD; let n = 0; c.ctx.did = false;
    while (n < (a.n || 99)) { const L = X.pool(c, a); let t = null; if (!L.length || !X.hosts(c, a).length) break;
      if (c.p.cpu) t = a.from === 'field' ? L.filter(x => x.exhausted && !bravesOf(x).length).sort((x, y) => bpOf(x) - bpOf(y))[0] : L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0];
      else t = await chooseCard(c, L, `✨ ${esc(CARDS[c.src.id].name)}`, `Add which card as a pre-advent card?${n ? ` (${n} added)` : ''}`, a.n == null || n > 0);
      if (!t) break;
      const H = X.hosts(c, a), h = H.length === 1 || c.p.cpu ? (H.includes(c.src) ? c.src : H[0]) : await fxPickTarget(c, H, `✨ <b>${esc(CARDS[t.id].name)}</b><br>Tap the Spirit it goes underneath (glowing).`); if (!h) break;
      if (a.from === 'hand') removeFrom(c.p.hand, t); else { for (const u of t.under || []) c.p.trash.push(u); t.under = []; bounceCard(c.p, t, 'mirage'); }
      h.under = (h.under || []).concat([t]); n++; log(`${CARDS[t.id].name} is added underneath ${CARDS[h.id].name} as a pre-advent card.`); }
    c.ctx.did = n > 0; c.ctx.n = n; c.ctx.added = n; checkDepletion(c.p); io.view({ type: 'board' }); } };
PER_TYPES.push('Added'); PER_TXT.Added = 'cards added that way';
{ const base = perCount; perCount = (owner, q, opp, ctx) => q.type !== 'Added' ? base(owner, q, opp, ctx) : (ctx && ctx.added) || 0; }
/* card field targetSummon {under: true} on the targeted Spirit (Twinkle Body Substitution): "when this Spirit would become the target of an opposing effect, you can summon a pre-advent card underneath it without paying the cost; then the effect targets that Spirit only" (official Q&A BS43-X03: also when it is unaffected; not when the Spirit itself is lost or falls below lv) */
{ const base = tenmaRedirect; tenmaRedirect = async (c, t) => {
  const owner = G.p[other(c.p.key)], S = CARDS[t.id].targetSummon;
  if (S && S.under && !G.over && c.opp === owner && owner.spirits.includes(t) && lvNo(t) >= (S.lv || 1) && !c.ctx.tenmaDone) {
    const L = (t.under || []).filter(u => isSpiritForm(CARDS[u.id]) && canPlaceFree(owner, u));
    if (L.length) { const u = owner.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard({ p: owner, opp: c.p, src: t, ctx: {} }, L, `✨ ${esc(CARDS[t.id].name)}`, 'It is targeted by an opposing effect. Summon a pre-advent card to take the effect instead?', true);
      if (u) { c.ctx.tenmaDone = true; removeFrom(t.under, u); const was = G.fxBy; G.fxBy = owner.key; try { await summonFree(owner, u); } finally { G.fxBy = was; }
        if (owner.spirits.includes(u) && CARDS[u.id].type !== 'Ultimate' && owner.spirits.includes(t) && lvNo(t) >= (S.lv || 1)) { log(`The effect now targets ${CARDS[u.id].name} only.`); return u; } } } }
  return base(c, t); }; }
/* SUMMON_THIS.countKeep n: High Speed - Mystery: "from your Reserve, or from your counters as long as n are left, pay the cost to summon this card from the Hand" */
{ const X = FX_ACTIONS.SUMMON_THIS, { chk, can, run, txt } = X, plan = c => { const k = CARDS[c.src.id], cost = effCost(c.p, k), need = minCores(k), res = reserveTotal(c.p) - need; return { cost, res, max: 0 }; };
  X.chk = a => a.countKeep == null ? chk(a) : kwKeys(a, ['countKeep']) && Number.isInteger(a.countKeep) && a.countKeep >= 0 && a.countKeep <= 20; X.txt = a => a.countKeep != null ? `summon this card from your Hand, paying from your Reserve or your counters (${a.countKeep} stay)` : txt(a);
  X.can = (c, a) => { if (!a || a.countKeep == null) return can(c, a); if (!c.p.hand.includes(c.src) || !summonOK(c.p, CARDS[c.src.id])) return false; const q = plan(c); return q.res >= 0 && q.res + Math.max(0, c.p.count - a.countKeep) >= q.cost; };
  X.run = async (c, a) => { if (a.countKeep == null) return run(c, a); c.ctx.did = false; if (!X.can(c, a)) return; const q = plan(c), lo = Math.max(0, q.cost - q.res), hi = Math.min(q.cost, Math.max(0, c.p.count - a.countKeep));
    let k = lo; if (!c.p.cpu && hi > lo) k = Number(await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: `The cost is ${q.cost}. How many cores come from your counters?`, buttons: Array.from({ length: hi - lo + 1 }, (_, i) => ({ label: String(lo + i), cls: i ? 'blue' : 'primary', value: lo + i })) }, c.p.key));
    if (!(k >= lo && k <= hi)) k = lo; if (k) { c.p.count -= k; c.p.trashCores.n += k; log(`${CARDS[c.src.id].name}: ${k} of the cost is paid from ${poss(c.p)} counters.`); }
    c.src.viaHS = true; await summonPaid(c.p, c.src, { costN: q.cost - k, hs: true }); c.ctx.did = c.p.spirits.includes(c.src); }; }
/* card field revealAs {color, type, families}: "when revealed from the deck by your <color> effect, this card is also treated as a <families> family <type> card" (a Brave can't be summoned that way: official Q&A BS47-094) */
for (const k of ['REVEAL_ADD', 'REVEAL_PICK', 'REVEAL_DISCARD']) { const X = FX_ACTIONS[k], run = X.run; X.run = async (c, a) => { const was = REV_BY; REV_BY = c.src ? ccolors(CARDS[c.src.id], c.src) : null; try { return await run(c, a); } finally { REV_BY = was; } }; }
/* STATIC NEGATE_USE {cost: action} to self: "when the opponent uses a Magic card / Accel, before the effect activates, by <cost>, negate that effect" (the card goes to the Trash: official Q&A BS43-X01) */
STATIC_FLAGS.push('NEGATE_USE'); STATIC_PARSE.NEGATE_USE = (e, o) => { if (e.to !== 'self' || !e.cost) return 'needs to:"self" and a "cost"'; const L = parseActionList([e.cost]); if (L.error) return L.error; o.cost = e.cost; return null; };
async function negateUse(user, opp, inst) {
  if (!G || G.over) return false;
  for (const f of fieldList(opp)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'NEGATE_USE' && (!e.lv || e.lv.includes(lvNo(f))) && fxIf(opp, user, e.if || {}, { selfInst: f })) {
    const c = { p: opp, opp: user, src: f, ctx: {} }; if (!actCan(c, e.cost)) continue;
    if (!opp.cpu && !await ask({ title: `✨ ${esc(CARDS[f.id].name)}`, peek: true, html: `The opponent uses ${esc(CARDS[inst.id].name)}. ${esc(cap(FX_ACTIONS[e.cost.do].txt(e.cost)))} to negate its effect?`, cards: cardIds([inst]), buttons: [{ label: 'Negate', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, opp.key)) continue;
    await subAct(c, e.cost); if (c.ctx.did === false) continue; log(`${CARDS[f.id].name}: the effect of ${CARDS[inst.id].name} is negated.`); return true; }
  return false;
}
/* per {type:'Under'} / {type:'BraveOnAttacker'}: the pre-advent cards underneath / the Braves on the attacking card */
PER_TYPES.push('Under', 'BraveOnAttacker'); Object.assign(PER_TXT, { Under: 'pre-advent cards underneath it', BraveOnAttacker: 'Braves combined with it' });
{ const base = perCount; perCount = (owner, q, opp, ctx) => q.type === 'Under' ? (G.attacker && G.attacker.under || []).length : q.type === 'BraveOnAttacker' ? bravesOf(G.attacker).length : base(owner, q, opp, ctx); }
/* STATIC RETURN_LIFE {match} to own: "your <match> aren't returned from the Field to the Hand / Deck by opposing effects; when they would be, send an opposing Life to the Trash" */
STATIC_FLAGS.push('RETURN_LIFE'); STATIC_PARSE.RETURN_LIFE = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match)) return 'needs to:"own" and a "match"'; o.match = e.match; return null; };
{ const base = bounceCard; bounceCard = (owner, t, to) => {
  if (to !== 'mirage' && G && G.fxBy && G.fxBy !== owner.key && fieldList(owner).includes(t) && flagActive(owner, 'RETURN_LIFE', t)) { log(`${CARDS[t.id].name} stays on the Field.`); G.evQ.push({ type: 'REMAIN_THEN', key: owner.key, inst: t, now: true, then: [{ do: 'OPP_LIFE_TO_TRASH', n: 1 }] }); return; }
  return base(owner, t, to); }; }
/* DESTROY.nPer {per}: "destroy up to as many ... as <per>" (Pyro Drive): with nothing counted, nothing is destroyed */
{ const X = FX_ACTIONS.DESTROY, { chk, run, can, txt } = X, bare = (a, n) => { const q = Object.assign({}, a); delete q.nPer; if (n) { q.n = n; q.upTo = true; } return q; };
  X.chk = a => a.nPer == null ? chk(a) : perOk(a.nPer) && a.n == null && a.upTo == null && a.all == null && chk(bare(a)); X.txt = a => txt(bare(a)) + (a.nPer ? ` (up to one for each of ${PER_TXT[a.nPer.type]})` : '');
  X.can = (c, a) => can(c, a.nPer ? bare(a) : a) && (!a.nPer || perCount(c.p, a.nPer, c.opp, c.ctx) > 0);
  X.run = async (c, a) => { if (!a.nPer) return run(c, a); const n = Math.min(20, perCount(c.p, a.nPer, c.opp, c.ctx)); if (n < 1) { c.ctx.did = false; return; } await run(c, bare(a, n)); }; }
/* AWAKEN: "send any number of cores from your other Spirits to this Spirit", in the Reserve's place never (official Q&A BS33-010, BS25-002: a Spirit may give its last core and is depleted).
   The CPU and the quick buttons only take the cores a Spirit can spare; "Choose the Spirits" takes any. */
const awakenFrom = c => c.p.spirits.filter(x => x !== c.src && !isUlt(x) && !coreLocked(x) && x.cores > 0);
/** @param {any} put {one(card), max?()} */
async function takeCoresOf(c, L, put, what) {      // the human names the cards and the number, one card after the other
  let moved = 0;
  for (;;) {
    const F = L().filter(x => x.cores > 0); if (!F.length) break;
    const t = await fxPickTarget(c, F, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>${what}: tap a card that gives cores (glowing), or cancel to finish.`); if (!t) break;
    let n = t.cores; if (n > 1) n = Number(await ask({ title: `✨ ${esc(CARDS[t.id].name)}`, peek: true, html: 'How many cores?', buttons: Array.from({ length: Math.min(n, 12) }, (_, i) => ({ label: String(i + 1), cls: 'primary', value: i + 1 })) }, c.p.key)) || 0;
    n = Math.min(n, t.cores, put.max ? put.max() - moved : 99); if (n < 1) break;
    for (let i = 0; i < n; i++) { t.cores--; put.one(t); moved++; } io.view({ type: 'board' }); if (put.max && moved >= put.max()) break;
  }
  return moved;
}
FX_ACTIONS.AWAKEN = { chk: a => kwKeys(a, []), txt: () => 'send any number of cores from your other Spirits to this Spirit',
  can: c => fieldList(c.p).includes(c.src) && awakenFrom(c).some(x => !c.p.cpu || spare(x) > 0),
  run: async c => {
    const sp = x => Math.min(spare(x), x.cores), F = awakenFrom(c), max = F.reduce((t, x) => t + sp(x), 0), put = { one: x => { coreEv(c.p, 'core', x.uid, c.src.uid, 0); c.src.cores++; } }; /** @type {any} */ let n = max; let moved = 0;
    if (!F.length || (c.p.cpu && !max)) { c.ctx.did = false; return; }
    if (!c.p.cpu) { const opts = [1, 2, 3, max].filter((v, i, r) => v > 0 && v <= max && r.indexOf(v) === i);
      n = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Awaken: send how many cores from your other Spirits to this Spirit? (Quick numbers leave every Spirit on the Field.)', buttons: opts.map(k => ({ label: k === max && max > 3 ? `All spare (${k})` : String(k), cls: 'primary', value: k })).concat([{ label: 'Choose the Spirits', cls: 'purple', value: 'pick' }, { label: 'None', cls: 'cancel', value: 0 }]) }, c.p.key); }
    if (n === 'pick') moved = await takeCoresOf(c, () => awakenFrom(c), put, 'Awaken');
    else for (const x of F.slice().sort((p, q) => sp(q) - sp(p))) while (moved < (Number(n) || 0) && sp(x) > 0) { coreEv(c.p, 'core', x.uid, c.src.uid, moved); x.cores--; c.src.cores++; moved++; }
    c.ctx.did = moved > 0; if (!moved) return;
    log(`${CARDS[c.src.id].name}: Awaken, ${moved} core${moved === 1 ? '' : 's'} sent from other Spirits.`); coresSent(c.p, c.src, moved); checkDepletion(c.p); io.view({ type: 'board' }); } };
/* STATIC ACCEL_COST {colors, cost, reduction} to own: "treat every <colour> Accel in your Hand as Cost N" (its own reduction symbols, nothing else of the card changes) */
STATIC_FLAGS.push('ACCEL_COST'); STATIC_PARSE.ACCEL_COST = (e, o) => { if (e.to !== 'own' || !Array.isArray(e.colors) || !e.colors.length || !e.colors.every(x => COLORS.includes(x)) || !Number.isInteger(e.cost) || e.cost < 0 || e.cost > 12) return 'needs to:"own", "colors" and "cost" 0-12'; o.colors = e.colors.slice(); o.cost = e.cost; if (e.reduction) o.reduction = e.reduction; return null; };
function accelAs(p, e, i) {
  if (!i || !G || !p.hand.includes(i)) return e;
  for (const f of fieldList(p)) for (const { e: q } of fxEntries(f)) if (q.trigger === 'STATIC' && q.flag === 'ACCEL_COST' && (!q.lv || q.lv.includes(lvNo(f))) && ccolors(CARDS[i.id], i).some(x => q.colors.includes(x)) && fxIf(p, G.p[other(p.key)], q.if || {}, { selfInst: f })) return { cost: q.cost, reduction: q.reduction };
  return e;
}
/* IMMORTALITY mirage:true (Illusive Immortality): the card may also be set as your Mirage from the Trash, paying its Mirage cost (not the one set of the turn) */
const immortalMirage = (p, x) => !!CARDS[x.id].mirage && (CARDS[x.id].effects || []).some(e => e.flag === 'IMMORTALITY' && e.mirage) && mirageCost(p, CARDS[x.id]) <= coresAvailable(p);
async function immortalSet(p, x) {
  if (!immortalMirage(p, x)) return false; const sum = canPlacePaid(p, x), c = mirageCost(p, CARDS[x.id]);
  if (sum && (p.cpu || await ask({ title: `✨ ${esc(CARDS[x.id].name)}`, peek: true, html: 'Illusive Immortality: summon it, or set it as your Mirage?', buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: `Set as Mirage (Pay ${c})`, cls: 'purple', value: false }] }, p.key) !== false)) return false;
  payCost(p, c, null); checkDepletion(p); await setMirageFree(p, x); return true;
}
/* trigger BURST_USED: "after your Burst activates" (when its effects have resolved; subject = the Burst card) */
FX_TRIGGERS.push('BURST_USED'); FX_TRIGGER_TEXT.BURST_USED = 'After your Burst activates';
/* BURST_TRIBUTE {tribute: {family | costGe, to}}: "by sending all cores of one of your <family> Spirits to the Void, summon this card" (Burst Tribute); official Q&A BS18-X01: without such a Spirit nothing of the Burst works.
   LIFE_FILL {to}: "until your Life is <to>, send any number of cores from your Field / Reserve to your Life" (never the Soul Core) */
FX_ACTIONS.BURST_TRIBUTE = { chk: a => kwKeys(a, ['tribute']) && !!a.tribute && ['void', 'trash'].includes(a.tribute.to) && (typeof a.tribute.family === 'string') !== Number.isInteger(a.tribute.costGe),
  txt: a => `by sending all cores from one of your ${a.tribute.family || `Cost ${a.tribute.costGe} or more`} Spirits to the ${a.tribute.to === 'void' ? 'Void' : 'Trash'}, summon this card`,
  can: (c, a) => tributeList(c.p, a).some(s => s !== c.src) && canPlaceFree(c.p, c.src), run: async (c, a) => { c.ctx.did = false; if (!FX_ACTIONS.BURST_TRIBUTE.can(c, a)) return; await tributePay(c.p, c.src, a.tribute); if (G.over || !canPlaceFree(c.p, c.src)) return; await summonFree(c.p, c.src); c.ctx.did = fieldList(c.p).includes(c.src); } };
FX_ACTIONS.LIFE_FILL = { chk: a => kwKeys(a, ['to']) && Number.isInteger(a.to) && a.to >= 1 && a.to <= 10, txt: a => `until your Life is ${a.to}, send any number of cores from your Field / Reserve to your Life`,
  can: (c, a) => c.p.life < a.to, run: async (c, a) => {
    const p = c.p, sp = x => coreLocked(x) ? 0 : isGW(x) ? x.cores : Math.min(spare(x), x.cores), F = () => fieldList(p).filter(x => !coreLocked(x) && x.cores > 0), room = a.to - p.life, quick = Math.min(room, p.reserve.n + fieldList(p).filter(x => !isGW(x)).reduce((t, x) => t + sp(x), 0)); let k = 0;
    /** @type {any} */ let n = quick; c.ctx.did = false; if (room < 1) return;
    if (!p.cpu) n = await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: `Send how many cores to your Life? (Reserve first, then cores your Field cards can spare.)`, buttons: /** @type {any[]} */ (Array.from({ length: quick }, (_, i) => ({ label: String(quick - i), cls: 'primary', value: quick - i }))).concat([{ label: 'Choose the cards', cls: 'purple', value: 'pick' }, { label: 'None', cls: 'cancel', value: 0 }]) }, p.key);
    if (n === 'pick') k = await takeCoresOf(c, F, { one: () => { p.life++; }, max: () => room }, 'To your Life');
    else { n = Math.min(Number(n) || 0, quick); while (k < n && p.reserve.n > 0) { p.reserve.n--; p.life++; k++; } for (const x of fieldList(p).filter(x => !isGW(x))) while (k < n && sp(x) > 0) { x.cores--; p.life++; k++; } }
    c.ctx.did = k > 0; if (!k) return; log(`${CARDS[c.src.id].name}: ${k} core${k === 1 ? '' : 's'} go to ${poss(p)} Life.`); checkDepletion(p); io.view({ type: 'board' }); await fireFx(p, 'LIFE_UP', null, {}); } };
/* ---- v0.284.0 batch 6, part 2 (schema 702) ---- */
/* Barrier: p.barrier = face-down cards that nothing else touches or uses (their own pile beside the Removed Zone, official Q&A BS64-087). When your Life would be reduced, each one added to the Hand
   takes one off the PRINTED number: Life 1, two symbols and one Barrier still lose the Life. shortcut: not offered for a Life you pay yourself as a cost. */
async function barrierGuard(D, hit) {
  const L = D.barrier || [], m = Math.min(hit, D.life); if (m < 1 || !L.length) return m;
  const max = Math.min(L.length, hit), least = hit - D.life + 1;      // fewer than that change nothing
  let k = D.cpu ? (max >= least ? max : 0) : Number(await ask({ title: '🛡 Barrier', peek: true, html: `Your Life would be reduced by ${hit} (Life: ${D.life}). Add how many Barrier cards to your Hand? Each one reduces one less Life.`, buttons: Array.from({ length: max }, (_, i) => ({ label: String(max - i), cls: 'primary', value: max - i })).concat([{ label: 'None', cls: 'cancel', value: 0 }]) }, D.key)) || 0;
  k = Math.max(0, Math.min(k, max)); if (!k) return m;
  for (let i = 0; i < k; i++) D.hand.push(L.shift()); log(`Barrier: ${who(D)} ${D.cpu ? 'adds' : 'add'} ${k} card${k === 1 ? '' : 's'} to the Hand, ${k} less Life reduced.`); io.view({ type: 'board' });
  return Math.min(hit - k, D.life);
}
const contractSpirits = p => fieldList(p).flatMap(x => [x].concat(x.under || [])).filter(x => CARDS[x.id].contract && CARDS[x.id].type === 'Spirit');
FX_ACTIONS.BARRIER = { chk: a => kwKeys(a, []), txt: () => 'for each Contract Spirit you control (pre-advent cards included), put a card from your decktop face-down as a Barrier (up to three)',
  can: c => c.p.deck.length > 0 && (c.p.barrier || []).length < 3 && contractSpirits(c.p).length > 0,
  run: async c => { const L = c.p.barrier = c.p.barrier || [], k = Math.min(contractSpirits(c.p).length, 3 - L.length, c.p.deck.length); c.ctx.did = k > 0; if (k < 1) return; L.push(...c.p.deck.splice(0, k)); log(`${CARDS[c.src.id].name}: ${k} Barrier card${k === 1 ? '' : 's'} (${L.length} in all).`); io.view({ type: 'board' }); } };
/* HAND_DECK_TO_TRASH {n, limit?: uses per turn of this card}: "send n cards in total from your Hand and decktop to the Trash" (all n or nothing) */
FX_ACTIONS.HAND_DECK_TO_TRASH = { chk: a => kwKeys(a, ['n', 'limit']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 7 && (a.limit == null || (Number.isInteger(a.limit) && a.limit >= 1 && a.limit <= 5)), txt: a => `send ${a.n} cards in total from your Hand and decktop to the Trash${a.limit ? ` (up to ${a.limit} times per turn)` : ''}`,
  can: (c, a) => !(a.limit && c.src.hdT === G.turnNo && c.src.hdN >= a.limit) && c.p.hand.filter(x => x !== c.src).length + c.p.deck.length >= a.n,
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.HAND_DECK_TO_TRASH.can(c, a)) return; const H = () => c.p.hand.filter(x => x !== c.src), got = [], low = Math.max(0, a.n - c.p.deck.length), high = Math.min(a.n, H().length);
    let k = c.p.cpu ? Math.max(low, c.p.deck.length > a.n + 8 ? 0 : Math.min(high, 1)) : low === high ? low : Number(await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: `How many of the ${a.n} cards come from your Hand? The rest comes from the top of your Deck.`, buttons: Array.from({ length: high - low + 1 }, (_, i) => ({ label: String(low + i), cls: 'primary', value: low + i })) }, c.p.key)); if (!(k >= low && k <= high)) k = low;
    for (let i = 0; i < k; i++) { const L = H(), t = c.p.cpu ? L[L.length - 1] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Send which card from your Hand to the Trash (${i + 1}/${k})?`) || L[0]; removeFrom(c.p.hand, t); got.push(t); }
    got.push(...c.p.deck.splice(0, a.n - k)); c.p.trash.push(...got); c.src.hdN = c.src.hdT === G.turnNo ? c.src.hdN + 1 : 1; c.src.hdT = G.turnNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${got.map(x => CARDS[x.id].name).join(', ')} sent to the Trash.`); io.view({ type: 'board' }); } };
/* OPP_LV_COST_UP {n, pick:true}: "during this battle, increase the LV cost of an opposing Spirit/Nexus by n" (the card is chosen; a Grandwalker Nexus is no target) */
{ const X = FX_ACTIONS.OPP_LV_COST_UP, { chk, txt, cands, can, run } = X, bare = a => { const q = Object.assign({}, a); delete q.pick; return q; };
  X.chk = a => (a.pick == null || a.pick === true) && chk(bare(a)); X.txt = a => a.pick ? `during this battle, the LV cost of an opposing Spirit/Nexus gets +${a.n || 1}` : txt(a);
  X.cands = (c, a) => !a || !a.pick ? cands(c, a) : c.opp.spirits.filter(t => CARDS[t.id].type === 'Spirit').concat(c.opp.nexus.filter(t => !isGW(t))).filter(t => !fxImmune(c.opp, t) && !flagActive(c.opp, 'LV_COST_FIXED', t));
  X.can = (c, a) => a && a.pick ? !!G.attacker && X.cands(c, a).length > 0 : can(c, a);
  X.run = async (c, a) => {
    if (!a.pick) return run(c, a); const L = X.can(c, a) ? X.cands(c, a) : []; c.ctx.did = false; if (!L.length) return; const need = t => totalCores(t) - CARDS[t.id].levels[0].cores - a.n;
    const t = c.p.cpu ? L.slice().sort((x, y) => (need(y) < 0 ? 1 : 0) - (need(x) < 0 ? 1 : 0) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit/Nexus whose LV cost gets +${a.n || 1}.`); if (!t) return;
    c.opp.lvCostUp = (c.opp.lvCostUp || []).filter(x => x.turn === G.turnNo).concat({ turn: G.turnNo, battle: G.battleNo, uid: t.uid, n: a.n || 1, match: null, nexus: CARDS[t.id].type === 'Nexus', src: { id: c.src.id, uid: c.src.uid } });
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: the LV cost of ${CARDS[t.id].name} gets +${a.n || 1} during this battle.`); checkDepletion(c.opp); io.view({ type: 'board' }); }; }
/* DRAGON_CORES {n}: "send n cores from your Counter Area / Spirits to this Spirit" (Dragon Awaken; all n or nothing). A Spirit may give its last core and is depleted; the CPU takes spare cores, then counters. */
FX_ACTIONS.DRAGON_CORES = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5, txt: a => `send ${a.n} cores from your Counter Area/Spirits to this Spirit`,
  can: (c, a) => fieldList(c.p).includes(c.src) && c.p.count + awakenFrom(c).reduce((t, x) => t + (c.p.cpu ? Math.min(spare(x), x.cores) : x.cores), 0) >= a.n,
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.DRAGON_CORES.can(c, a)) return; const p = c.p, F = () => awakenFrom(c).filter(x => !p.cpu || spare(x) > 0);
    for (let i = 0; i < a.n; i++) {
      const L = F(); let t = null;
      if (p.cpu) t = L[0] || null;
      else if (L.length && (!p.count || await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: `Core ${i + 1} of ${a.n}: from where?`, buttons: [{ label: 'One of your Spirits', cls: 'primary', value: 'spirit' }, { label: `Counter Area (${p.count})`, cls: 'purple', value: 'count' }] }, p.key) !== 'count')) t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit that gives a core.`) || (p.count ? null : L[0]);
      if (t) { coreEv(p, 'core', t.uid, c.src.uid, i); t.cores--; } else p.count--;
      c.src.cores++; }
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${a.n} cores sent to this Spirit.`); coresSent(p, c.src, a.n); checkDepletion(p); io.view({ type: 'board' }); } };
/* REUSE_FX {action}: "activate one of your <keyword> effects, ignoring its once per turn" (the effect of a Field card that holds that action) */
FX_ACTIONS.REUSE_FX = { chk: a => kwKeys(a, ['action']) && !!FX_ACTIONS[a.action], txt: a => `activate one of your effects "${FX_ACTIONS[a.action].txt({ n: 2 })}", ignoring its once per turn`,
  list: (c, a) => fieldList(c.p).flatMap(f => fxEntries(f).filter(({ e }) => e.trigger === 'ACTIVATE' && (!e.lv || e.lv.includes(lvNo(f))) && JSON.stringify(e.actions).includes(`"do":"${a.action}"`) && fxIf(c.p, c.opp, e.if || {}, { selfInst: f }) && actCan({ p: c.p, opp: c.opp, src: f, ctx: {} }, e.actions[0].do === 'BY' ? e.actions[0].cost : e.actions[0])).map(({ e }) => ({ f, e }))),
  can: (c, a) => FX_ACTIONS.REUSE_FX.list(c, a).length > 0,
  run: async (c, a) => { const L = FX_ACTIONS.REUSE_FX.list(c, a); c.ctx.did = false; if (!L.length) return; const t = c.p.cpu || L.length === 1 ? L[0].f : await fxPickTarget(c, L.map(x => x.f), `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit whose effect activates again.`), o = L.find(x => x.f === t); if (!o) return;
    await runActions({ p: c.p, opp: c.opp, src: o.f, ctx: {} }, o.e, 'ACTIVATE'); c.ctx.did = true; } };
/* trigger OPP_KILLED: "when you destroy opposing Spirits / Ultimates / Nexuses" (by an effect or a BP comparison): once for everything one effect destroys (official Q&A BS64-XV01) */
FX_TRIGGERS.push('OPP_KILLED', 'LV_BECOMES', 'BATTLE_OVER'); Object.assign(FX_TRIGGER_TEXT, { OPP_KILLED: 'When you destroy opposing Spirits/Ultimates/Nexuses', LV_BECOMES: 'When your Spirit becomes LV2/LV3 via your effects', BATTLE_OVER: 'At the end of a battle' });
{ const base = evPush; evPush = ev => { base(ev); if ((ev.type === 'OPP_DIED' || (ev.type === 'NEXUS_DIED' && !ev.left && !['Spirit', 'Ultimate'].includes(CARDS[ev.inst.id].type))) && G.fxBy !== ev.key && !G.evQ.some(x => x.type === 'FX' && x.trig === 'OPP_KILLED' && x.key !== ev.key)) G.evQ.push({ type: 'FX', key: other(ev.key), trig: 'OPP_KILLED', src: null, ctx: { subject: ev.inst } }); }; }
/* trigger LV_BECOMES: one of your Spirits is LV2 or LV3 after your effect and had another level before (up or down: official Q&A BS66-001) */
{ const base = runAct; runAct = async (c, a) => {
  if (!G || !zoneHears(c.p, 'LV_BECOMES')) return base(c, a); const was = new Map(c.p.spirits.map(s => [s, lvNo(s)])), r = await base(c, a); if (!G || G.over) return r;
  const t = c.p.spirits.find(s => was.has(s) && CARDS[s.id].type === 'Spirit' && lvNo(s) !== was.get(s) && [2, 3].includes(lvNo(s))); if (t) G.evQ.push({ type: 'FX', key: c.p.key, trig: 'LV_BECOMES', src: null, ctx: { subject: t } }); return r; }; }
/* STATIC SOUL_OWN_DEPLETED {match} to own: "your <match> depleted by your effects can enter the Soul State" (02aa soulInstead). STATIC OUGI_FREE to own: "your Dark Ougi - Hell / Heaven activate ignoring their conditions" (fieldOnly) */
STATIC_FLAGS.push('SOUL_OWN_DEPLETED', 'OUGI_FREE'); STATIC_PARSE.SOUL_OWN_DEPLETED = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match)) return 'needs to:"own" and a "match"'; o.match = e.match; return null; }; STATIC_PARSE.OUGI_FREE = e => e.to === 'own' ? null : 'needs to:"own"';
{ const X = FX_COND2.fieldOnly, is = X.is; X.is = (o, v, x) => (v.with !== 'field' && !!x && !!x.selfInst && CARDS[x.selfInst.id].type === 'Spirit' && flagActive(o, 'OUGI_FREE', x.selfInst)) || is(o, v, x); }
/* SHOOT {any:true}: "discard any number of face-down cards" (Fast Draw X); ctx.shotN = how many, read by per {type:'Shot'} */
{ const X = FX_ACTIONS.SHOOT, { chk, txt, can, run } = X, one = a => ({ do: 'SHOOT', n: 1, match: a.match });
  X.chk = a => a.any == null ? chk(a) : a.any === true && a.n == null && kwKeys(a, ['any', 'match']) && hasMatch(a.match); X.txt = a => a.any ? 'discard any number of face-down cards from under your matching card' : txt(a); X.can = (c, a) => can(c, a.any ? one(a) : a);
  X.run = async (c, a) => { if (!a.any) return run(c, a); const have = X.pool(c, a).length; c.ctx.did = false; c.ctx.shotN = 0; if (!have) return;
    const n = c.p.cpu ? have - have % 3 : Number(await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: `Discard how many of the ${have} face-down cards?`, buttons: Array.from({ length: have }, (_, i) => ({ label: String(have - i), cls: 'primary', value: have - i })).concat([{ label: 'None', cls: 'cancel', value: 0 }]) }, c.p.key)) || 0;
    if (n < 1) return; await run(c, { do: 'SHOOT', n: Math.min(n, have, 10), match: a.match }); c.ctx.shotN = Math.min(n, have, 10); }; }
PER_TYPES.push('Shot'); PER_TXT.Shot = 'cards discarded this way'; { const base = perCount; perCount = (owner, q, opp, ctx) => q.type === 'Shot' ? (ctx && ctx.shotN) || 0 : base(owner, q, opp, ctx); }
/* conditions: trashSameGe n = "n or more cards with the same name in your Trash"; battleMagic <match> = "you used a <match> Magic card in this battle" */
const FX_COND11 = { trashSameGe: { ok: v => Number.isInteger(v) && v >= 2 && v <= 10, is: (o, v) => { const m = {}; return o.trash.some(x => (m[CARDS[x.id].name] = (m[CARDS[x.id].name] || 0) + 1) >= v); } },
  battleMagic: { ok: v => hasMatch(v), is: (o, v) => (G.battleMagic || []).some(x => x.key === o.key && fxMatch(CARDS[x.inst.id], v)) } };
Object.assign(FX_COND2, FX_COND11); for (const k of Object.keys(FX_COND11)) FX_COND_KEYS.add(k);
