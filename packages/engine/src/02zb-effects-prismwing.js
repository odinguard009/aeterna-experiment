/* Lane K, Contractor / Prismwing family (BS75-CP05): actions added in v584, see docs/ai/effect-format.md. */
Object.assign(FX_ACTIONS, {
  /* v584 OPP_NO_NONCOLOR {color}: "during this turn, the opponent can't use non-<colour> cards" (BS75-CP05); read by canPlayCard and magicUsable (06-rules) */
  OPP_NO_NONCOLOR: { chk: a => typeof a.color === 'string' && ['red', 'purple', 'green', 'white', 'yellow', 'blue'].includes(a.color), txt: a => `during this turn, the opponent can't use non-${a.color} cards`,
    run: async (c, a) => { c.opp.noUseTurn = { turn: G.turnNo, color: a.color }; log(`${CARDS[c.src.id].name}: ${who(c.opp)} can't use non-${a.color} cards this turn.`); } },
  /* v584 BP_BECOME {n}: "during this turn, an opposing Spirit/Ultimate becomes N BP" (bpMod brings the current BP to N; later BP changes add on top) */
  BP_BECOME: { chk: a => Number.isInteger(a.n) && a.n >= 0 && a.n <= 30000 && a.n % 1000 === 0, txt: a => `during this turn, an opposing Spirit/Ultimate becomes ${a.n} BP`,
    cands: c => c.opp.spirits.filter(t => !fxImmune(c.opp, t)),
    can: c => FX_ACTIONS.BP_BECOME.cands(c).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.BP_BECOME.cands(c); if (!L.length) { c.ctx.did = false; return; }
      const T = await pickOppSpirits(c, L, 1, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit that becomes ${a.n} BP (glowing).`); if (!T.length) { c.ctx.did = false; return; }
      const t = T[0]; t.bpMod = (t.bpMod || 0) + a.n - bpOf(t); log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} becomes ${bpOf(t)} BP.`);
    } },
  /* v584 USE_FLASH_TRASH {match}: "use one of the Flash effects of a <match> Magic card from your Trash, without paying the cost". The card moves Trash -> Hand for the check and the cast (castMagic sends it back to the Trash) and returns to the Trash when nothing is cast */
  USE_FLASH_TRASH: { chk: a => hasMatch(a.match), txt: () => 'use the Flash effect of a matching Magic card from your Trash without paying the cost',
    cands: (c, a) => c.p.trash.filter(h => CARDS[h.id].type === 'Magic' && fxMatch(CARDS[h.id], a.match) && (() => { removeFrom(c.p.trash, h); c.p.hand.push(h); const ok = magicUsable(c.p, h, 'flash', true); removeFrom(c.p.hand, h); c.p.trash.push(h); return ok; })()),
    can: (c, a) => FX_ACTIONS.USE_FLASH_TRASH.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.USE_FLASH_TRASH.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const back = h => { removeFrom(c.p.hand, h); if (!c.p.trash.includes(h)) c.p.trash.push(h); };
      let h;
      if (c.p.cpu) h = L.map(x => ({ x, tg: (c.p.trash.splice(c.p.trash.indexOf(x), 1), c.p.hand.push(x), magicTargets(c.p, x, 'flash')) })).map(o => { back(o.x); return o; }).filter(o => o.tg === null || o.tg.length).sort((u, v) => CARDS[v.x.id].cost - CARDS[u.x.id].cost).map(o => o.x)[0];
      else { const ids = Array.from(new Set(L.map(x => x.id))).slice(0, 8), id = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, wide: true, html: 'Use the Flash effect of which Magic card in your Trash (no cost)?', cards: cardIds(ids), buttons: [...ids.map(i => ({ label: CARDS[i].name, value: i })), { label: 'Do not use', cls: 'cancel', value: null }] }); h = L.find(x => x.id === id); }
      if (!h) { c.ctx.did = false; return; }
      removeFrom(c.p.trash, h); c.p.hand.push(h);
      let ch = null; try { ch = c.p.cpu ? { inst: h, target: (magicTargets(c.p, h, 'flash') || []).slice().sort((u, v) => bpOf(v) - bpOf(u))[0] || null, plan: null, ctx: 'flash', free: true } : await prepareHumanMagic(c.p, h, 'flash', true); } finally { if (!ch) back(h); }
      if (!ch) { c.ctx.did = false; return; }
      log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'uses' : 'use'} the Flash effect of ${CARDS[h.id].name} from the Trash without paying the cost.`);
      await castMagic(c.p, ch); io.view({ type: 'board' });
    } }
});
