/* v0.186 STATIC HAND_COST {n, match} ("The cost of all <family> Spirit cards in your Hand becomes N"): the base cost of a matching card the owner pays for */
function handCostSet(p, card, inst) {
  if (!G) return null; if (card.costLife) return p.life; const opp = G.p[other(p.key)];
  if (inst && card.trashCost != null && (inst.trashPay || p.trash.includes(inst))) return card.trashCost;      // card field trashCost: "when summoning this card from the Trash, this card becomes Cost N"
  if (inst && card.removedCost != null && (inst.remPay || p.removed.includes(inst))) return card.removedCost;      // card field removedCost: "this card in the Removed Zone is Cost N"
  for (const src of fieldList(p)) {
    const L = lvNo(src);
    for (const { e } of fxEntries(src)) if (e.trigger === 'STATIC' && e.flag === 'HAND_COST' && !(e.lv && !e.lv.includes(L)) && fxMatch(card, e.match) && fxIf(p, opp, e.if, { selfInst: src })) return e.n;
  }
  if (card.handCost && Number.isInteger(card.handCost.n) && fxIf(p, opp, card.handCost.if, { selfInst: card })) return card.handCost.n;      // v198 card field handCost {n, if}: "this card in Hand becomes Cost N"
  return null;
}
