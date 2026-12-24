/* ---------------------------------------------------------------------
   LEGACY (v0.69, moved out of 06-rules.js on 2026-11-08 to keep that part under 60 KB)
   legacyPlan: which EX-symbol Trash cards pay reduction slots for the lowest cost; p.legacyOff = the card id the human player
   said No to Legacy for (05b-decide.js askLegacy), cleared when the cost is paid.
   --------------------------------------------------------------------- */
function legacyPlan(p, card, syms, extra) {
  if (!card || !card.legacy || !p || costAltActive(p, card) || p.legacyOff === card.id) return null;
  const slots = []; for (const [k, n] of Object.entries(card.reduction || {})) for (let i = 0; i < n; i++) slots.push(k);
  const pool = p.trash.filter(t => hasExSym(t) || legacyExFor(t, card));
  if (!slots.length || !pool.length) return null;
  syms = syms || fieldSymbols(p, card.soulReduce, true).concat(trashSymsOn(p, card) ? p.trash.flatMap(t => symbolAttrs(CARDS[t.id])) : []);
  const fits = (k, a) => (k === 'all' ? a.some(x => COLORS.includes(x)) : a.includes(k));
  const need = slots.map((k, i) => ({ k, i, fit: syms.filter(a => fits(k, a)).length })).sort((a, b) => a.fit - b.fit);   // slots the Field cannot pay come first
  const left = pool.slice(), pick = [];
  for (const s of need) {
    const j = left.findIndex(t => { const c = CARDS[t.id], cols = c.colors && c.colors.length ? c.colors : [c.symbol]; return s.k === 'all' ? cols.some(x => COLORS.includes(x)) : cols.includes(s.k); });
    if (j >= 0) { pick.push({ s, t: left[j] }); left.splice(j, 1); }
  }
  let best = null;
  for (let k = 0; k <= pick.length; k++) {                      // fewest EX cards for the lowest cost
    const gone = new Set(pick.slice(0, k).map(x => x.s.i)), rest = { reduction: {} };
    slots.forEach((c, i) => { if (!gone.has(i)) rest.reduction[c] = (rest.reduction[c] || 0) + 1; });
    const total = k + reductionOf(rest, syms, extra || extraReduction(p, card));
    if (!best || total > best.total) best = { n: k, cards: pick.slice(0, k).map(x => x.t), total };
  }
  return best.n > 0 ? best : null;
}
function legacyPay(p, inst) {                     // v0.69: banish the Legacy cards (call once, before the cost is paid: the state must still be the one effCost saw)
  const lp = legacyPlan(p, CARDS[inst.id]); p.legacyOff = null; inst.legacyN = lp ? lp.n : 0; inst.legacyCards = lp ? lp.cards.map(t => t.id) : [];      // v193: the banished ids ("EX Symbols of <family> cards banished via this Legacy")
  if (!lp) return 0;
  for (const t of lp.cards) { removeFrom(p.trash, t); p.removed.push(t); }
  log(`${who(p)} ${p.cpu ? 'banishes' : 'banish'} ${lp.n} EX-symbol card${lp.n === 1 ? '' : 's'} from the Trash via Legacy.`);
  return lp.n;
}
