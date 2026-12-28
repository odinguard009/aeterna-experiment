/* v0.284.0 part 9: Buddy (rules in 02zg), Vision Magic, Rebirth into a Brave (Release, Grand Mystery, Sortie Rebirth), Supremacy */
FX_TRIGGERS.push('ALLY_REBORN'); FX_TRIGGER_TEXT.ALLY_REBORN = 'When a card of yours is Reborn';
/* the now-Reborn Brave combines with one of your Spirits, or stays in Spirit form (its cores go onto that Spirit, Q&A CB21-050) */
async function rebirthJoin(p, b) {
  if (CARDS[b.id].type !== 'Brave' || !p.spirits.includes(b)) return;
  const L = p.spirits.filter(s => s !== b && braveFits(b, s)); if (!L.length) return;
  const uid = p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0].uid : await pickFromField({ text: `✨ <b>${esc(CARDS[b.id].name)}</b><br>Tap the Spirit it combines with, or keep it in Spirit form.`, uids: L.map(x => x.uid), buttons: [{ label: 'Spirit form', cls: 'cancel', value: 'none' }] }, p.key);
  const t = L.find(x => x.uid === uid); if (!t) return;
  const side = await askBraveSide(p, b, t); combineBrave(p, b, t, side); checkDepletion(p); io.view({ type: 'board' });
}
/* SUPREMACY {then, lifeLe, payN}: "(Once per Turn: Supremacy) when the opponent reduces your Life, use this effect from the Hand without paying the cost; when it did so, you can activate this card's Rebirth: your Life is N or less, pay M,
   put any number of cores from your Field / Reserve onto the now-Reborn Spirit". Without the Rebirth the used card goes to the Trash. The effect sits in the Hand (zone 'hand', OWN_LIFE_HIT, onceKey 'kw-supremacy'). */
FX_ACTIONS.SUPREMACY = { chk: a => kwKeys(a, ['then', 'lifeLe', 'payN']) && !parseActionList(a.then).error && Number.isInteger(a.lifeLe) && a.lifeLe >= 1 && a.lifeLe <= 9 && Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 9,
  txt: a => a.then.map(x => FX_ACTIONS[x.do].txt(x)).join('; ') + `; then with a Life of ${a.lifeLe} or less you can pay ${a.payN} and flip this card (Rebirth)`,
  can: (c, a) => c.p.hand.includes(c.src) && magicUsable(c.p, c.src, 'flash', true) && a.then.some(x => actCan(c, x)),
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.SUPREMACY.can(c, a)) return; const { p, src } = c; removeFrom(p.hand, src); p.limbo = src; log(`${who(p)} ${p.cpu ? 'uses' : 'use'} ${CARDS[src.id].name} from the Hand (Supremacy).`);
    await runActions({ p, opp: c.opp, src, ctx: c.ctx }, { actions: a.then }); const done = c.ctx.did; if (p.limbo === src) p.limbo = null; c.ctx.did = true; const bid = CARDS[src.id].rebirthTo;
    const ok = !G.over && done && p.life <= a.lifeLe && !!CARDS[bid] && a.payN + minCores(CARDS[bid], p) <= coresAvailable(p)
      && (p.cpu || await ask({ title: `✨ ${esc(CARDS[src.id].name)}`, peek: true, html: `Pay ${a.payN} and flip this card (Rebirth) to ${esc(CARDS[bid].name)}?`, buttons: [{ label: 'Flip', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key));
    if (!ok) { p.trash.push(src); io.view({ type: 'board' }); return; }
    await payInvokeCost(p, src, { pay: a.payN }); Object.assign(src, { baseId: src.id, id: bid, flipTurn: G.turnNo, cores: 0, soul: false, exhausted: false, heavy: false, bpMod: 0, fxUsed: {}, under: [], summonedTurn: G.turnNo });
    p.spirits.push(src); G.rbN = (G.rbN || 0) + 1; overCores(p, src); log(`${CARDS[src.baseId].name} flips to ${CARDS[bid].name} (Rebirth).`); await soulStateCores(p, src); checkDepletion(p); io.view({ type: 'board' });
    if (p.spirits.includes(src)) await rebirthAfter(p, src); } };
/* REVEAL_SORT {n}: "reveal N cards from your decktop; return each of them to the decktop or the deckbottom" */
FX_ACTIONS.REVEAL_SORT = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5, txt: a => `reveal ${a.n} cards from your decktop and return each to the decktop or the deckbottom`, can: c => c.p.deck.length > 0,
  run: async (c, a) => { c.ctx.did = false; const L = c.p.deck.splice(0, a.n); if (!L.length) return; c.p.revealed.push(...L); log(`${CARDS[c.src.id].name}: ${poss(c.p)} deck reveals ${L.map(x => CARDS[x.id].name).join(', ')}.`); io.view({ type: 'board' }); const top = [];
    for (const x of L) { const up = c.p.cpu || await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: `Return ${esc(CARDS[x.id].name)} to the decktop or the deckbottom?`, cards: cardIds([x]), buttons: [{ label: 'Decktop', cls: 'primary', value: true }, { label: 'Deckbottom', cls: 'purple', value: false }] }, c.p.key);
      removeFrom(c.p.revealed, x); if (up) top.unshift(x); else c.p.deck.push(x); }
    c.p.deck.unshift(...top); c.ctx.did = true; io.view({ type: 'board' }); } };
/* SYMBOLS_ZERO_OPP {pick, battle}: for this battle only */
{ const X = FX_ACTIONS.SYMBOLS_ZERO_OPP, { chk, run, txt } = X, bare = a => { const q = Object.assign({}, a); delete q.battle; return q; };
  X.chk = a => (a.battle == null || (a.battle === true && a.pick === true)) && chk(bare(a)); X.txt = a => txt(bare(a)) + (a.battle ? ' (this battle)' : '');
  X.run = async (c, a) => { if (!a.battle) return run(c, a); const was = new Map(c.opp.spirits.map(s => [s, s.symZeroTurn])); await run(c, bare(a)); for (const [s, v] of was) if (s.symZeroTurn !== v) { s.symZeroTurn = v; s.symZeroB = G.battleNo; } }; }
/* OPP_NO_MAGIC_ACCEL: "the opponent can't use Magic cards / Accel", while this Spirit attacks (Q&A BSC47-RV014: over when it leaves the Field; a Hand that is unaffected by opposing effects can still use them) */
const magAccOut = (p, inst) => !!p.noMagA && p.noMagA.no === G.battleNo && G.attacker === p.noMagA.src && fieldList(G.p[other(p.key)]).includes(G.attacker) && !(inst && handSafe(inst, p, { p: G.p[other(p.key)], opp: p, src: G.attacker, ctx: {} }));
FX_ACTIONS.OPP_NO_MAGIC_ACCEL = { chk: a => kwKeys(a, []), txt: () => "the opponent can't use Magic cards or Accel while this Spirit attacks", can: () => true,
  run: async c => { c.opp.noMagA = { no: G.battleNo, src: c.src }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${who(c.opp)} can't use Magic or Accel while it attacks.`); } };
{ const base = noMagicHit; noMagicHit = (p, card) => base(p, card) || magAccOut(p, p.hand.find(h => CARDS[h.id] === card)); }
/* END_TURN: "end that turn" (BS44-X06). Everything still waiting resolves, then the turn is over: no Attack Step, no End Step effects, a battle in progress is cut. */
const turnCut = () => !G || G.over || G.endTurn === G.turnNo;
FX_ACTIONS.END_TURN = { chk: a => kwKeys(a, []), txt: () => 'end the turn', can: () => !!G,
  run: async c => { G.endTurn = G.turnNo; G.attackEnded = G.turnNo; if (G.attacker) G.battleCut = G.battleNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: the turn ends.`); } };
/* STATIC OPP_NO_REDUCTION {match}: "while your <match> attacks, the opponent can't reduce costs with reduction symbols" (a Hand card unaffected by opposing effects still can) */
STATIC_FLAGS.push('OPP_NO_REDUCTION');
const redLock = (p, card) => { if (!G || !G.attacker) return false; const o = G.p[other(p.key)]; if (!o.spirits.includes(G.attacker) || !flagActive(o, 'OPP_NO_REDUCTION', G.attacker)) return false; const h = p.hand.find(x => CARDS[x.id] === card); return !(h && handSafe(h, p, { p: o, opp: p, src: G.attacker, ctx: {} })); };
/* OPP_KEEP {n, upGe, handGe}: "if the opponent's Hand went up by <upGe> or more at once or holds <handGe> or more: target n cards of their Hand / Removed Zone / Field and return all others to the deckbottom" (BS43-X04).
   Grandwalker / Grandstone Nexuses, Advent Source cards and what is unaffected are neither targeted nor returned; a combined Brave counts as a card of its own. shortcut: the order on the deckbottom is Hand, Removed Zone, Field. */
FX_ACTIONS.OPP_KEEP = { chk: a => kwKeys(a, ['n', 'upGe', 'handGe']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 9 && Number.isInteger(a.upGe) && Number.isInteger(a.handGe), txt: a => `if the opponent's Hand went up by ${a.upGe}+ cards at once or has ${a.handGe}+ cards, target ${a.n} cards of their Hand, Removed Zone and Field and return all others to the deckbottom`,
  can: (c, a) => (c.ctx.handN || 0) >= a.upGe || c.opp.hand.length >= a.handGe,
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.OPP_KEEP.can(c, a)) return; const o = c.opp, F = fieldList(o).filter(f => !isGW(f) && !fxImmune(o, f, c)), B = F.flatMap(f => openBraves(o, f, c)), H = o.hand.filter(h => !handSafe(h, o, c)), R = o.removed.filter(h => !remSafe(h, o, c));
    const all = [...H, ...R, ...F, ...B], keep = new Set(), nm = x => H.includes(x) ? `Hand card ${H.indexOf(x) + 1}` : `${CARDS[x.id].name}${R.includes(x) ? ' (Removed Zone)' : B.includes(x) ? ' (Brave)' : ''}`;
    const auto = all.slice().sort((x, y) => (H.includes(x) ? 0 : 1) - (H.includes(y) ? 0 : 1) || CARDS[x.id].cost - CARDS[y.id].cost);      // the CPU leaves unseen Hand cards first, then the cheapest
    while (keep.size < Math.min(a.n, all.length)) { const L = all.filter(x => !keep.has(x)), v = c.p.cpu ? 0 : await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, wide: true, html: `Which card may stay? (${keep.size + 1}/${a.n}) All others go to the deckbottom.`, buttons: L.map((x, i) => ({ label: nm(x), cls: i ? 'blue' : 'primary', value: String(x.uid) })) }, c.p.key);
      keep.add(c.p.cpu ? auto[keep.size] : L.find(x => String(x.uid) === v) || L[0]); }
    for (const x of H) if (!keep.has(x) && removeFrom(o.hand, x)) o.deck.push(x); for (const x of R) if (!keep.has(x) && removeFrom(o.removed, x)) o.deck.push(x);
    for (const f of F) for (const b of bravesOf(f)) if (keep.has(f) && !keep.has(b)) { dropBrave(f, b); if (!braveHosts(o, b).length) { o.deck.push(b); allyLeaves(o, b, true, true, true); } }
    for (const f of F) if (!keep.has(f) && fieldList(o).includes(f)) bounceCard(o, f, 'deckBottom'); for (const b of B) if (!keep.has(b) && o.spirits.includes(b)) bounceCard(o, b, 'deckBottom');
    log(`${CARDS[c.src.id].name}: ${poss(o)} ${all.length - keep.size} cards go to the deckbottom.`); c.ctx.did = true; checkDepletion(o); io.view({ type: 'board' }); } };
/* REVEALED_TO_FIELD: "this card revealed from the deck by the effect of your <match> can be put onto your Field" (Type: Driver Magic; trigger REVEALED with viaFxOf). Its Main / Flash effect does not run. */
FX_ACTIONS.REVEALED_TO_FIELD = { chk: a => kwKeys(a, []), txt: () => 'put this card onto your Field', can: c => c.p.revealed.includes(c.src),
  run: async c => { c.ctx.did = removeFrom(c.p.revealed, c.src); if (!c.ctx.did) return; (c.p.fieldMag = c.p.fieldMag || []).push(c.src); log(`${CARDS[c.src.id].name} is put onto ${poss(c.p)} Field.`); io.view({ type: 'board' }); } };
