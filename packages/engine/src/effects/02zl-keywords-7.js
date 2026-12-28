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
    for (let i = 0; i < n; i++) { t.cores--; put.one(t); moved++; } checkDepletion(c.p); io.view({ type: 'board' }); if (put.max && moved >= put.max()) break;
  }
  return moved;
}
FX_ACTIONS.AWAKEN = { chk: a => kwKeys(a, []), txt: () => 'send any number of cores from your other Spirits to this Spirit',
  can: c => fieldList(c.p).includes(c.src) && (awakenFrom(c).some(x => !c.p.cpu || spare(x) > 0) || !!awakenSoulAt(c, c.src, c.p.spirits)),
  run: async c => {
    const sp = x => Math.min(spare(x), x.cores), F = awakenFrom(c), max = F.reduce((t, x) => t + sp(x), 0), put = { one: x => { coreEv(c.p, 'core', x.uid, c.src.uid, 0); c.src.cores++; } }; /** @type {any} */ let n = max; let moved = 0;
    const sc = awakenSoulAt(c, c.src, c.p.spirits);
    if ((!F.length && !sc) || (c.p.cpu && !max)) { c.ctx.did = false; return; }
    if (!c.p.cpu && !F.length) n = 0;
    else if (!c.p.cpu) { const opts = [1, 2, 3, max].filter((v, i, r) => v > 0 && v <= max && r.indexOf(v) === i);
      n = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Awaken: send how many cores from your other Spirits to this Spirit? (Quick numbers leave every Spirit on the Field.)', buttons: opts.map(k => ({ label: k === max && max > 3 ? `All spare (${k})` : String(k), cls: 'primary', value: k })).concat([{ label: 'Choose the Spirits', cls: 'purple', value: 'pick' }, { label: 'None', cls: 'cancel', value: 0 }]) }, c.p.key); }
    if (n === 'pick') moved = await takeCoresOf(c, () => awakenFrom(c), put, 'Awaken');
    else for (const x of F.slice().sort((p, q) => sp(q) - sp(p))) while (moved < (Number(n) || 0) && sp(x) > 0) { coreEv(c.p, 'core', x.uid, c.src.uid, moved); x.cores--; c.src.cores++; moved++; }
    if (sc) moved += await awakenSoul(c, c.src, sc);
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
const contractSpirits = p => [...new Set(fieldList(p).flatMap(x => [x].concat(x.under || [])))].filter(x => CARDS[x.id].contract && CARDS[x.id].type === 'Spirit');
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
{ const X = FX_ACTIONS.OPP_LV_COST_UP, { chk, txt, cands, can, run } = X, bare = a => { const q = Object.assign({}, a); delete q.pick; delete q.pickTurn; return q; };
  X.chk = a => (a.pick == null || a.pick === true || a.pick === 'spirit') && (a.pickTurn == null || (!a.pick && ['spirit', 'nexus'].includes(a.pickTurn))) && chk(bare(a)); X.txt = a => a.pickTurn ? `during this turn, the LV cost of an opposing ${a.pickTurn === 'nexus' ? 'Nexus' : 'Spirit/Ultimate'} gets +${a.n || 1}` : a.pick ? `during this battle, the LV cost of an opposing ${a.pick === 'spirit' ? 'Spirit' : 'Spirit/Nexus'} gets +${a.n || 1}` : txt(a);
  X.cands = (c, a) => !a || !(a.pick || a.pickTurn) ? cands(c, a) : c.opp.spirits.filter(t => a.pickTurn ? a.pickTurn === 'spirit' : CARDS[t.id].type === 'Spirit').concat(a.pickTurn === 'spirit' || a.pick === 'spirit' ? [] : c.opp.nexus.filter(t => !isGW(t))).filter(t => !fxImmune(c.opp, t) && !flagActive(c.opp, 'LV_COST_FIXED', t));
  X.can = (c, a) => a && (a.pick || a.pickTurn) ? (!!a.pickTurn || !!G.attacker) && X.cands(c, a).length > 0 : can(c, a);
  X.run = async (c, a) => {
    if (!a.pick && !a.pickTurn) return run(c, a); const L = X.can(c, a) ? X.cands(c, a) : []; c.ctx.did = false; if (!L.length) return; const need = t => totalCores(t) - CARDS[t.id].levels[0].cores - a.n;
    const t = c.p.cpu ? L.slice().sort((x, y) => (need(y) < 0 ? 1 : 0) - (need(x) < 0 ? 1 : 0) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing ${a.pickTurn === 'nexus' ? 'Nexus' : a.pickTurn ? 'Spirit/Ultimate' : a.pick === 'spirit' ? 'Spirit' : 'Spirit/Nexus'} whose LV cost gets +${a.n || 1}.`); if (!t) return;
    c.opp.lvCostUp = (c.opp.lvCostUp || []).filter(x => x.turn === G.turnNo).concat({ turn: G.turnNo, battle: a.pickTurn ? null : G.battleNo, uid: t.uid, n: a.n || 1, match: null, nexus: CARDS[t.id].type === 'Nexus', src: { id: c.src.id, uid: c.src.uid } });
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: the LV cost of ${CARDS[t.id].name} gets +${a.n || 1} during this ${a.pickTurn ? 'turn' : 'battle'}.`); checkDepletion(c.opp); io.view({ type: 'board' }); }; }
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
  const T = c.p.spirits.filter(s => was.has(s) && CARDS[s.id].type === 'Spirit' && lvNo(s) !== was.get(s) && [2, 3].includes(lvNo(s))); if (T.length) G.evQ.push({ type: 'FX', key: c.p.key, trig: 'LV_BECOMES', src: null, ctx: { subject: T[0], subjects: T, awaken: isAwakenFx(c, a) } }); return r; }; }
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
/* ---- v0.284.0 batch 7 (schema 702) ---- */
/* Draw Lock: the face-up cards on top of a Deck lie in p.deckUp, so everything that looks at, discards from or returns to the decktop works on p.deck below them (official Q&A BS64-X04). Only the Draw Step of the turn player takes them
   (06 draw); while one is left in either Deck an effect draws one card. shortcut: a cost "by drawing two cards" is not refused, when a card with that cost meets it */
const upTop = p => G && G.step === 2 && G.active === p.key && p.deckUp && p.deckUp.length;
const deckLeft = p => p.deck.length + (p.deckUp || []).length;
FX_ACTIONS.DRAW_LOCK = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5, txt: a => `reveal ${a.n} cards from each player's decktop; their owners put them back face-up in any order`, can: c => c.p.deck.length + c.opp.deck.length > 0,
  run: async (c, a) => { c.ctx.did = false;
    for (const p of [c.p, c.opp]) { const L = p.deck.splice(0, a.n), out = []; if (!L.length) continue; log(`${CARDS[c.src.id].name}: ${poss(p)} decktop is revealed: ${L.map(x => CARDS[x.id].name).join(', ')}.`);
      while (L.length > 1 && !p.cpu) { const t = await chooseCard({ p, opp: G.p[other(p.key)], src: c.src, ctx: {} }, L, `✨ ${CARDS[c.src.id].name}`, `Which card goes ${out.length ? 'next' : 'on top (it is drawn first)'}? The cards stay face-up.`) || L[0]; removeFrom(L, t); out.push(t); }
      p.deckUp = out.concat(L, p.deckUp || []); c.ctx.did = true; }
    io.view({ type: 'board' }); } };
/* trigger OPP_HAND_DOWN: "when the opposing Hand decreases": discarded, used or returned, once for what one effect moves (official Q&A BS39-X06). A card that only passes through the Hand (inst.thru, p.deckSum) does not count */
FX_TRIGGERS.push('OPP_HAND_DOWN', 'OPP_BANISHED'); Object.assign(FX_TRIGGER_TEXT, { OPP_HAND_DOWN: 'When the opposing Hand decreases', OPP_BANISHED: 'When your effect banishes cards from the opposing Deck' });
function handLess(arr, x) {
  const thru = x && (x.thru || G.p.player.deckSum === x || G.p.opponent.deckSum === x); if (x && x.thru) delete x.thru; if (thru || !G.evQ || G.over) return;
  const q = G.p[arr === G.p.player.hand ? 'opponent' : 'player']; if (!zoneHears(q, 'OPP_HAND_DOWN') || G.evQ.some(e => e.trig === 'OPP_HAND_DOWN' && e.key === q.key)) return;
  G.evQ.push({ type: 'FX', key: q.key, trig: 'OPP_HAND_DOWN', src: null, ctx: {} });
}
/* UP_TO_TIMES {n, then}: "up to n times per turn, ..." of this card */
FX_ACTIONS.UP_TO_TIMES = { chk: a => kwKeys(a, ['n', 'then']) && Number.isInteger(a.n) && a.n >= 2 && a.n <= 5 && Array.isArray(a.then) && a.then.length > 0 && !parseActionList(a.then).error, txt: a => `up to ${a.n} times per turn: ${a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', ')}`,
  can: (c, a) => !(c.src.uttT === G.turnNo && c.src.uttN >= a.n) && actCan(c, a.then[0]),
  run: async (c, a) => { c.ctx.did = false; if (!FX_ACTIONS.UP_TO_TIMES.can(c, a)) return; c.src.uttN = c.src.uttT === G.turnNo ? c.src.uttN + 1 : 1; c.src.uttT = G.turnNo; for (const x of a.then) await subAct(c, x); } };
/* BANISH_OPP_DECK {n, perCost}: "banish n cards from the opposing decktop, +1 for each <perCost> cost this Spirit has" (Wave Crush; not Crush, and no discard) */
FX_ACTIONS.BANISH_OPP_DECK = { chk: a => kwKeys(a, ['n', 'perCost']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && (a.perCost == null || (Number.isInteger(a.perCost) && a.perCost >= 1)), txt: a => `banish ${a.n} card${a.n === 1 ? '' : 's'} from the opposing decktop${a.perCost ? `, +1 for each ${a.perCost} cost of this Spirit` : ''}`, can: c => c.opp.deck.length > 0,
  run: async (c, a) => { const L = c.opp.deck.splice(0, a.n + (a.perCost ? Math.floor(ccost(CARDS[c.src.id], c.src) / a.perCost) : 0)); c.ctx.did = L.length > 0; if (!L.length) return; for (const x of L) toBanished(c.opp, x);
    if (zoneHears(c.p, 'OPP_BANISHED')) G.evQ.push({ type: 'FX', key: c.p.key, trig: 'OPP_BANISHED', src: null, ctx: { by: c.src, milled: L } });
    log(`${CARDS[c.src.id].name}: ${L.length} card${L.length === 1 ? '' : 's'} from ${poss(c.opp)} Deck ${L.length === 1 ? 'is' : 'are'} banished (${L.map(x => CARDS[x.id].name).join(', ')}).`); io.view({ type: 'board' }); } };
FX_ACTIONS.SYMBOL_ZERO_SELF = { chk: a => kwKeys(a, ['battle']) && [undefined, true].includes(a.battle), txt: a => `this Spirit's symbols are fixed as zero (this ${a.battle ? 'battle' : 'turn'})`, can: () => true, run: async (c, a) => { if (a.battle) c.src.symZeroB = G.battleNo; else c.src.symZeroTurn = G.turnNo; c.ctx.did = true; } };
/* STATIC HAND_USE_TAX {n, match} to:'own': "when the opponent would use cards from their Hand / Removed Zone, for each <match> Spirit you control they pay n more" (BS66-X07, in the owner's Attack Step, so in the Flash
   windows). shortcut: a Hand card used through another effect ("use a Magic from your Hand without paying the cost") pays nothing more, when players ask for it */
STATIC_FLAGS.push('HAND_USE_TAX'); STATIC_PARSE.HAND_USE_TAX = (e, o) => { if (e.to !== 'own' || !Number.isInteger(e.n) || !hasMatch(e.match)) return 'needs to:"own", n and a "match"'; o.n = e.n; o.match = e.match; return null; };
const hasFxNamed = (s, m) => fxMatch(CARDS[s.id], m, s) || (!!s.caSrc && (CARDS[s.caSrc.id].effects || []).some(e => e.caSrc) && fxMatch(CARDS[s.caSrc.id], m));      // also through the card under it
let handTaxN = function (p) {
  const q = G.p[other(p.key)]; let n = 0;
  for (const f of fieldList(q)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'HAND_USE_TAX' && (!e.lv || e.lv.includes(lvNo(f))) && (!e.if || fxIf(q, p, e.if, { selfInst: f }))) n += e.n * q.spirits.filter(s => CARDS[s.id].type === 'Spirit' && hasFxNamed(s, e.match)).length;
  return n;
}
/* one choice of a Flash window: base = extra cost of every Flash effect, hand = of a card from the Hand / Removed Zone. A hand tax that can't be paid only closes the Hand. */
function flashTaxOpen(p) {
  const base = flashTaxN(p), t = { base, hand: handTaxN(p), out: false }; if (!base && !t.hand) return t; G.flashTaxView = { key: p.key, n: base + t.hand };
  if (t.hand && payRoom(p) < 0) { G.noHandTax = p.key; G.flashTaxView.n = base; } t.out = !!base && payRoom(p) < 0; return t;
}
const flashTaxClose = () => { G.flashTaxView = null; G.noHandTax = null; };
async function flashTaxPay(p, ch, t) { const x = [ch.inst, ch.cadv, ch.hs, ch.manifest, ch.accel && ch.accel.inst].map(i => i && i.inst || i), n = t.base + (x.some(i => p.hand.includes(i) || p.removed.includes(i)) ? t.hand : 0); if (n) await payFlashTax(p, ch, n); }
/* a Magic card that is used from another place and stays there: modes 'flash' / 'main'. back() puts it where it was. */
async function borrowCast(c, h, modes, back) {
  const p = c.p, k = CARDS[h.id], o = G.p[other(p.key)], own = o.hand === undefined || ![o.trash].some(z => z.includes(h)); for (const z of [p.trash, o.trash]) removeFrom(z, h); if (p.mirage === h) p.mirage = null;
  if (!own) { p.deckSize++; o.deckSize--; } h.thru = true; p.hand.push(h); const keep = k.magic && k.magic.summonAfter; if (keep) k.magic.summonAfter = false; let did = false;
  try {
    const ok = modes.filter(m => magicUsable(p, h, m, true)); let m = ok[0];
    if (ok.length && !p.cpu) m = await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: `Activate the effect of ${esc(k.name)} without paying the cost?`, cards: cardIds([h]), buttons: ok.map(x => ({ label: x === 'flash' ? 'Flash effect' : 'Main effect', cls: 'primary', value: x })).concat([{ label: 'Do not use', cls: 'cancel', value: null }]) }, p.key);
    if (m) { let ch; if (p.cpu) { const tg = magicTargets(p, h, m); ch = { inst: h, target: tg && tg.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] || null, plan: null, ctx: m, free: true }; } else ch = await prepareHumanMagic(p, h, m, true);
      if (ch) { log(`${CARDS[c.src.id].name}: the ${m === 'flash' ? 'Flash' : 'Main'} effect of ${k.name} is activated without paying the cost.`); await castMagic(p, ch); did = true; } }
  } finally { if (keep) k.magic.summonAfter = true; h.thru = true; for (const z of [p.hand, p.trash, p.deck, p.removed, p.banished, p.fieldMag || []]) removeFrom(z, h); delete h.thru; if (!own) { p.deckSize--; o.deckSize++; } back(); }
  io.view({ type: 'board' }); return did;
}
/* PLUNDER: "look at the entire opposing Hand and discard a Magic card among them; you can immediately activate its Main / Flash effect without paying the cost". The card stays in its owner's Trash (official Q&A BS39-X06).
   STATIC PLUNDER_SPIRIT (No. 41): a Spirit card can be chosen too, its Accel (Main or Flash) is activated. */
STATIC_FLAGS.push('PLUNDER_SPIRIT'); STATIC_PARSE.PLUNDER_SPIRIT = e => e.to === 'own' ? null : 'needs to:"own"';
FX_ACTIONS.PLUNDER = { chk: a => kwKeys(a, []), txt: () => 'look at the entire opposing Hand, discard a Magic card among them, and you can activate its effect without paying the cost', can: c => c.opp.hand.length > 0,
  run: async c => {
    const { p, opp: o } = c, sp = flagActive(p, 'PLUNDER_SPIRIT', c.src), L = o.hand.filter(h => (CARDS[h.id].type === 'Magic' || (sp && CARDS[h.id].type === 'Spirit')) && !handSafe(h, o, c)); c.ctx.did = false;
    let d = L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0];
    if (!p.cpu) { const v = await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: L.length ? 'The opposing Hand. Discard which card?' : 'The opposing Hand: no card to discard.', cards: cardIds(o.hand), buttons: L.length ? L.map((x, i) => ({ label: CARDS[x.id].name, cls: 'primary', value: i })) : [{ label: 'OK', cls: 'primary', value: 0 }] }, p.key); d = L[v] || d; }
    if (!d) { log(`${CARDS[c.src.id].name}: ${poss(o)} Hand is looked at, no card is discarded.`); return; }
    removeFrom(o.hand, d); o.trash.push(d); c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${CARDS[d.id].name} is discarded from ${poss(o)} Hand.`); io.view({ type: 'board' }); await handDiscardedFx(o, d); if (G.over || !o.trash.includes(d) || trashLocked(d, c.src)) return;
    if (CARDS[d.id].type === 'Magic') { await borrowCast(c, d, ['flash', 'main'], () => o.trash.push(d)); return; }
    const A = accelList(CARDS[d.id]).filter(({ e }) => fxIf(p, o, e.if || {}, {}) && fxCan({ p, opp: o, src: d, ctx: {} }, e)); if (!A.length) return;
    if (!p.cpu && !await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: `Activate the Accel of ${esc(CARDS[d.id].name)} without paying the cost?`, cards: cardIds([d]), buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key)) return;
    log(`${CARDS[c.src.id].name}: the Accel of ${CARDS[d.id].name} is activated without paying the cost.`); await asResolving(() => runActions({ p, opp: o, src: d, ctx: {} }, A[0].e, 'ACCEL')); await fireFx(p, 'ACCEL_USED', null, { subject: d }); io.view({ type: 'board' });
  } };
/* MIRAGE_FLASH {match}: "activate a Flash effect (other than During Set) of your set <match> Magic card without paying the cost"; the card stays set (official Q&A BS57-X06) */
FX_ACTIONS.MIRAGE_FLASH = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'activate the Flash effect of your set Mirage Magic card without paying the cost',
  can: (c, a) => { const m = c.p.mirage; if (!m || CARDS[m.id].type !== 'Magic' || !fxMatch(CARDS[m.id], a.match)) return false; m.thru = true; c.p.hand.push(m); const ok = magicUsable(c.p, m, 'flash', true); removeFrom(c.p.hand, m); return ok; },
  run: async (c, a) => { c.ctx.did = false; const m = c.p.mirage; if (!FX_ACTIONS.MIRAGE_FLASH.can(c, a)) return; c.ctx.did = await borrowCast(c, m, ['flash'], () => { c.p.mirage = m; m.mirage = true; }); } };
/* HAND_TO_DECKTOP {n, match}: "return up to n <match> cards from your Hand / Removed Zone to the decktop" */
FX_ACTIONS.HAND_TO_DECKTOP = { chk: a => kwKeys(a, ['n', 'match']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && hasMatch(a.match), txt: a => `return up to ${a.n} matching cards from your Hand/Removed Zone to the decktop`,
  pool: (c, a) => c.p.hand.concat(c.p.removed).filter(h => fxMatch(CARDS[h.id], a.match)), can: (c, a) => FX_ACTIONS.HAND_TO_DECKTOP.pool(c, a).length > 0,
  run: async (c, a) => { let k = 0; for (; k < a.n; k++) { const L = FX_ACTIONS.HAND_TO_DECKTOP.pool(c, a), t = await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, `Return a card to the decktop (${k + 1}/${a.n})? The last one is on top.`, true); if (!t) break; for (const z of [c.p.hand, c.p.removed]) removeFrom(z, t); c.p.deck.unshift(t); } c.ctx.did = k > 0; if (k) log(`${CARDS[c.src.id].name}: ${k} card${k === 1 ? '' : 's'} returned to the decktop.`); io.view({ type: 'board' }); } };
/* GENESIS {n, match, color}: "reveal cards from your decktop until a <match> card is revealed, up to n times; put one core from your Field / <color> Grandwalker Nexuses to each of them to summon it (the cost is paid); discard the rest" (official Q&A BS48-X01) */
FX_ACTIONS.GENESIS = { chk: a => kwKeys(a, ['n', 'match', 'color']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && hasMatch(a.match) && COLORS.includes(a.color), txt: a => `up to ${a.n} times, reveal cards from your decktop until a matching card is revealed; summon them with one core each from your Field, discard the rest`, can: c => c.p.deck.length > 0,
  run: async (c, a) => {
    const p = c.p, seen = [], hits = []; c.ctx.did = false;
    for (let i = 0; i < a.n && p.deck.length && !G.over; i++) {
      if (i && (p.cpu ? p.deck.length < 10 : !await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: `Reveal again (${i + 1}/${a.n})?`, cards: cardIds(hits), buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key))) break;
      while (p.deck.length) { const x = p.deck.shift(); seen.push(x); p.revealed.push(x); if (fxMatch(CARDS[x.id], a.match)) { hits.push(x); break; } } }
    log(`${CARDS[c.src.id].name}: revealed ${seen.map(x => CARDS[x.id].name).join(', ')}.`); io.view({ type: 'board' }); c.ctx.did = seen.length > 0;
    for (const x of hits) {
      const S = fieldList(p).filter(f => f.cores > 0 && !coreLocked(f) && (!isGW(f) || ccolors(CARDS[f.id], f).includes(a.color)) && (!p.cpu || isGW(f) || spare(f) > 0)); if (!S.length || !['Spirit', 'Ultimate', 'Brave'].includes(CARDS[x.id].type) || minCores(CARDS[x.id], p) > 1 || (p.cpu && reserveTotal(p) + fieldList(p).reduce((m, f) => m + Math.max(0, spare(f)), 0) < effCost(p, CARDS[x.id]) + 1)) continue;      // the CPU never depletes a Spirit for this
      const t = p.cpu ? S.slice().sort((m, n) => (isGW(n) ? 1 : 0) - (isGW(m) ? 1 : 0))[0] : await fxPickTarget(c, S, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Summon ${esc(CARDS[x.id].name)}: which card gives the core?`); if (!t) continue;
      t.cores--; p.reserve.n++; removeFrom(p.revealed, x); p.hand.push(x); p.deckSum = x;      // the core passes through the Reserve: cores are alike, and exactly one is placed
      if (!await summonPaid(p, x)) { x.thru = true; removeFrom(p.hand, x); p.deckSum = null; p.revealed.push(x); p.reserve.n--; t.cores++; } else checkDepletion(p);
    }
    for (const x of seen) if (removeFrom(p.revealed, x)) p.trash.push(x); io.view({ type: 'board' });
  } };
