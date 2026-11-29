/* ---------------------------------------------------------------------
   DRAW ODDS (2026-11-29, Aegis function E1; docs/ai/aegis-missing-functions.md): the exact chance to have SEEN a key card
   from the opening hand to the draw step of each own turn. Pure arithmetic on the deck size, no RNG and no game state,
   so a deck editor can recompute it on every edit. Rules followed (the engine's own setup, 05-state.js redrawHand and
   07-turn.js drawStep): the opening hand is 4 cards (HAND0); every turn of either player draws 1 card, turn 1 included
   (only the Core Step is skipped on turn 1); one optional redraw puts the whole hand back, shuffles and draws 4 again.
   Not modelled: extra draws from effects, Contract cards in the opening hand, searching and milling.
   "By turn n" = the first HAND0 + n cards of the shuffled deck; with the redraw policy "redraw when the hand has none of
   the row's cards" a missed hand is replaced by a fresh shuffle.
   --------------------------------------------------------------------- */
const ODDS_HAND0 = 4;
/** n choose k as a float (exact enough for decks up to ~60 cards); 0 outside the range. */
function oddsChoose(n, k) {
  if (k < 0 || k > n || n < 0) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
  return r;
}
/** P(none of `c` marked cards is among the first m cards of a shuffled deck of n). */
function oddsMiss(n, c, m) { return m > n ? 0 : oddsChoose(n - c, m) / oddsChoose(n, m); }
/** P(every group is seen in the first m cards); counts = copies per key card (one entry per distinct key card). */
function oddsAll(n, counts, m) {
  let p = 0;
  for (let mask = 0; mask < (1 << counts.length); mask++) {
    let c = 0, bits = 0;
    for (let i = 0; i < counts.length; i++) if (mask & (1 << i)) { c += counts[i]; bits++; }
    p += (bits % 2 ? -1 : 1) * oddsMiss(n, c, m);
  }
  return Math.max(0, Math.min(1, p));
}
/** deckOdds({ deckSize, copies: [n1, n2, ...] (copies of each key card in the deck), turns = 6, redraw = false })
 *  -> { hand: P(seen in the opening hand), turns: [P by turn 1..turns] } for the row "at least one of key card i" (rows[i])
 *  and the row "all key cards" (all). With redraw, a hand that has none of the row's cards is redrawn once. Values 0..1. */
function deckOdds(o) {
  const n = o.deckSize | 0, turns = o.turns || 6, cs = (o.copies || []).map(x => Math.max(0, x | 0)).slice(0, 4), redraw = !!o.redraw;
  if (n < ODDS_HAND0 + 1 || !cs.length || cs.some(c => c > n)) return { hand: [], turns: [], rows: [], all: null, deckSize: n };
  const one = c => {              // a single key card
    const out = [], miss0 = oddsMiss(n, c, ODDS_HAND0);
    const at = m => 1 - (redraw ? miss0 * oddsMiss(n, c, m) : oddsMiss(n, c, m));
    out.push(at(ODDS_HAND0));
    for (let t = 1; t <= turns; t++) out.push(at(ODDS_HAND0 + t));
    return out;
  };
  const rows = cs.map(one);
  // "all key cards": without a redraw, inclusion-exclusion on the first m cards; with one (hand has none of ANY key card), P =
  // P(all in m) - P(all in m and hand1 none) + P(hand1 none) * P(all in a fresh m); the middle term has the first HAND0 cards free of
  // every key card and the rest holding all of them.
  const all = (() => {
    const pAll = m => oddsAll(n, cs, m), tot = cs.reduce((a, b) => a + b, 0), none0 = oddsMiss(n, tot, ODDS_HAND0);
    const tail = m => {           // P(all keys in cards HAND0+1..m | first HAND0 hold none): inclusion-exclusion over the other n - HAND0 cards
      const rest = n - ODDS_HAND0, k = m - ODDS_HAND0; let p = 0;
      for (let mask = 0; mask < (1 << cs.length); mask++) {
        let c = 0, bits = 0; for (let i = 0; i < cs.length; i++) if (mask & (1 << i)) { c += cs[i]; bits++; }
        p += (bits % 2 ? -1 : 1) * (k > rest ? 0 : oddsChoose(rest - c, k) / oddsChoose(rest, k));
      }
      return Math.max(0, p);
    };
    const at = m => (redraw ? Math.max(0, Math.min(1, pAll(m) - none0 * tail(m) + none0 * pAll(m))) : pAll(m));
    const out = [at(ODDS_HAND0)]; for (let t = 1; t <= turns; t++) out.push(at(ODDS_HAND0 + t));
    return out;
  })();
  return { deckSize: n, copies: cs, redraw, rows, all, hand: rows.map(r => r[0]), turns: Array.from({ length: turns }, (_, i) => i + 1) };
}
