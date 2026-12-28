/* Card input of v0.290.0: small generic additions (schema 711). */
/* OPP_CORES_TO_RESERVE didDepl: "and when depletes, ...": the next action's if:{prev:true} asks whether this very effect depleted something, not whether cores moved (BS61-X03) */
{ const X = FX_ACTIONS.OPP_CORES_TO_RESERVE, { chk, txt, run } = X, rest = a => (({ didDepl, ...r }) => r)(a);
  X.chk = a => (a.didDepl == null || a.didDepl === true) && chk(rest(a)); X.txt = a => txt(rest(a));
  X.run = async (c, a) => { if (!a.didDepl) return run(c, a); const on = c.opp.spirits.slice(); await run(c, rest(a)); c.ctx.did = on.some(s => !c.opp.spirits.includes(s)); }; }
/* UNBLOCKABLE_PICK self: "during this turn, this Spirit can't be blocked" */
{ const X = FX_ACTIONS.UNBLOCKABLE_PICK, { chk, txt, can, run } = X;
  X.chk = a => a.self == null ? chk(a) : kwKeys(a, ['self']) && a.self === true; X.txt = a => a.self ? "this Spirit can't be blocked during this turn" : txt(a);
  X.can = (c, a) => a.self ? c.p.spirits.includes(c.src) : can(c, a);
  X.run = async (c, a) => { if (!a.self) return run(c, a); c.ctx.did = c.p.spirits.includes(c.src); if (!c.ctx.did) return; c.src.noBlockTurn = G.turnNo; log(`${_pn(c)} can't be blocked during this turn.`); }; }
