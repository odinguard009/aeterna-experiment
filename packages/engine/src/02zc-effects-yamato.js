/* Lane K, Contractor / Amahara family (BS73-CX03 Yamato Takeru): trigger and actions added in v585, see docs/ai/effect-format.md. */
/* v585 trigger DECK_RETURNED (listed in 02a): "when your cards or the opposing cards are returned to the deck via your effects". Fired by the action runner (02d, deckReturnCheck) for the owner of the effect when either Deck grew during one action. */
async function deckReturnCheck(c, dk) {
  if (!G || G.over || !c.src || !c.src.id) return;
  if (G.p.player.deck.length > dk[0] || G.p.opponent.deck.length > dk[1]) await fireFx(c.p, 'DECK_RETURNED', null, { by: c.src });
}
Object.assign(FX_ACTIONS, {
  /* v585 RETURN_OPP_TRASH_BOTTOM {costLe}: "return every Cost N or less card in the opposing Trash to the deckbottom" */
  RETURN_OPP_TRASH_BOTTOM: { chk: a => Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 20, txt: a => `return every Cost ${a.costLe} or less card in the opposing Trash to the deckbottom`,
    cands: (c, a) => c.opp.trash.filter(h => CARDS[h.id] && CARDS[h.id].cost <= a.costLe),
    can: () => true,
    run: async (c, a) => {
      const L = FX_ACTIONS.RETURN_OPP_TRASH_BOTTOM.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      for (const h of L) { removeFrom(c.opp.trash, h); c.opp.deck.push(h); }
      log(`${CARDS[c.src.id].name}: ${L.length} Cost ${a.costLe} or less card(s) from ${poss(c.opp)} Trash return to the deckbottom.`); io.view({ type: 'board' });
    } },
  /* v585 RETURN_OR_DESTROY_COUNTERS: "return to the deckbottom an opposing Spirit with a cost equal or inferior to your number of counters, or destroy it" (the cost limit is read when the action runs) */
  RETURN_OR_DESTROY_COUNTERS: { chk: a => a.n == null, txt: () => 'return to the deckbottom an opposing Spirit with a cost equal or inferior to your number of counters, or destroy it',
    cands: c => c.opp.spirits.filter(t => CARDS[t.id].cost <= c.p.count && !fxImmune(c.opp, t)),
    can: c => FX_ACTIONS.RETURN_OR_DESTROY_COUNTERS.cands(c).length > 0,
    run: async (c) => {
      const L = FX_ACTIONS.RETURN_OR_DESTROY_COUNTERS.cands(c); if (!L.length) { c.ctx.did = false; return; }
      const T = await pickOppSpirits(c, L, 1, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit (cost ${c.p.count} or less) to return to the deckbottom or destroy (glowing).`); if (!T.length) { c.ctx.did = false; return; }
      const t = T[0];
      let ret = true;
      if (!c.p.cpu) ret = (await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, cards: [t.id], html: `Return ${esc(CARDS[t.id].name)} to the deckbottom, or destroy it?`, buttons: [{ label: 'Return to deckbottom', value: 'ret' }, { label: 'Destroy', value: 'des' }] })) !== 'des';
      if (ret) { bounceCard(c.opp, t, 'deckBottom'); log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} returns to the deckbottom.`); }
      else removeSpirit(c.opp, t, 'destroyed', true);
      io.view({ type: 'board' });
    } },
});
