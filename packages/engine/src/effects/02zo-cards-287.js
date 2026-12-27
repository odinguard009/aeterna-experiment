/* Card input of v0.287.0: small generic additions (schema 703). */
/* OPP_ORACLE: "when the opponent Core Charges" = an Oracle (a new Grandwalker Nexus sends its cards from the Deck), also when no card matched (official Q&A of BS63-004). */
FX_TRIGGERS.push('OPP_ORACLE'); FX_TRIGGER_TEXT.OPP_ORACLE = 'When the opponent Core Charges';
{ const X = FX_ACTIONS.DECK_TO_TRASH_CORES, run = X.run;
  X.run = async (c, a) => { const n = c.p.deck.length; await run(c, a); if (a.fresh && c.p.deck.length < n && !G.over) await fireFx(c.opp, 'OPP_ORACLE', null, { by: c.src }); }; }
/* LIFE_BACK_TURN: "during this turn, when your Life is reduced by the opponent, for each Life reduced, put a core from the Void to your Life". It holds when this card leaves; lifeBack runs where the Life reduction is answered. */
FX_ACTIONS.LIFE_BACK_TURN = { chk: a => kwKeys(a, []), txt: () => 'during this turn, each Life the opponent takes comes back from the Void', can: () => true,
  run: async c => { (c.p.lifeBackT = (c.p.lifeBackT || []).filter(x => x.t === G.turnNo)).push({ t: G.turnNo, src: c.src }); c.ctx.did = true; log(`${CARDS[c.src.id].name}: this turn each Life the opponent takes comes back.`); } };
async function lifeBack(p, n) {
  for (const x of (p.lifeBackT || []).filter(y => y.t === G.turnNo)) if (n > 0 && !G.over) await FX_ACTIONS.VOID_TO_LIFE.run({ p, opp: G.p[other(p.key)], src: x.src, ctx: {} }, { n });
}
/* UNAFFECTED_ALL_TURN {match}: "during this turn, all your X Spirits are unaffected by opposing effects" (those that come later too) */
FX_ACTIONS.UNAFFECTED_ALL_TURN = { chk: a => hasMatch(a.match) && kwKeys(a, ['match']), txt: () => 'during this turn, all your matching Spirits are unaffected by opposing effects', can: () => true,
  run: async (c, a) => { turnAll(c, c.p.key, { sets: { unaffTurn: 'turn', unaffB: false } }, { match: a.match }); for (const s of c.p.spirits) if (fxMatch(CARDS[s.id], a.match, s)) { s.unaffTurn = G.turnNo; s.unaffB = false; }
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: matching Spirits are unaffected by opposing effects this turn.`); } };
