/* ---------------------------------------------------------------------
   v0.228.0 (CrossOver gap plan, D11): LIFETIME COUNTERS for achievements that the 100-match history cannot hold: total wins and matches, wins per
   deck colour, Tag Battles won, and one-off flags (guided match, perfect quiz round). Stored on this device only; display only (no rewards that
   touch the rules). recordMatch() calls statsBump once per finished match.
   --------------------------------------------------------------------- */
const STATS_KEY = 'aeterna.stats.v1', STAT_COLORS = ['red', 'purple', 'green', 'white', 'yellow', 'blue'];
function statsLoad() {
  try { const o = JSON.parse(localStorage.getItem(STATS_KEY)); if (o && typeof o === 'object') return { won: o.won | 0, n: o.n | 0, col: o.col && typeof o.col === 'object' ? o.col : {}, tag: o.tag | 0, flags: o.flags && typeof o.flags === 'object' ? o.flags : {}, got: Array.isArray(o.got) ? o.got.filter(x => typeof x === 'string').slice(0, 200) : [] }; } catch (e) { /* blocked or damaged: start again */ }
  return { won: 0, n: 0, col: {}, tag: 0, flags: {}, got: [] };      // got: names of the badges earned (13ze-moments.js)
}
function statsSave(o) { try { localStorage.setItem(STATS_KEY, JSON.stringify(o)); } catch (e) { /* blocked: this visit only */ } }
/** the colour most of the player's deck cards have in this match ('' when no colour card) */
function deckColorOf(p) {
  const n = {}; for (const id of sideIds(p)) for (const c of cardColors(CARDS[id]) || []) n[c] = (n[c] || 0) + 1;
  let best = '', bn = 0; for (const c of STAT_COLORS) if ((n[c] || 0) > bn) { best = c; bn = n[c]; }
  return best;
}
function statsBump(won) {
  const o = statsLoad(); o.n++; if (won) { o.won++; let c = ''; try { c = G ? deckColorOf(G.p.player) : ''; } catch (e) { c = ''; } if (c) o.col[c] = (o.col[c] | 0) + 1; }
  statsSave(o);
}
function statsFlag(k, tag) { const o = statsLoad(); if (tag) o.tag++; else o.flags[k] = 1; statsSave(o); }
