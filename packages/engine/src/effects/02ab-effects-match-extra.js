/* D3: match keys that fxMatch (02a) hands over here, kept in their own part because 02a is at its size limit.
   colors: [c, ...]   the card's colours are exactly the listed ones (BS21-066 "White/Blue Nexus"; a six-colour card is not "White/Blue" - a reading, not a rule text).
   grandwalker: true  a Grandwalker / Grandstone Nexus (BS69-027 "Green-only Grandwalker Nexus", with mono + color).
   Before schema v645 no code read these two keys, so the filter let every card of the rest of the match through. */
function fxMatchExtra(card, m, inst) {
  if (m.heavy && !(inst && inst.heavy)) return false;      // v0.266 'heavily exhausted'
  if (m.colors) { const have = card.colors || [card.symbol], want = [].concat(m.colors); if (have.length !== want.length || !want.every(x => have.includes(x))) return false; }
  if (m.grandwalker && !(card.type === 'Nexus' && (card.families || []).some(x => x === 'Grandwalker' || x === 'Grandstone'))) return false;
  return true;
}

/* moved here from 02a-effects-base.js (size limit; no change): */
/* v0.59.4 STRICT EFFECTS: an unknown trigger/action/condition/STATIC flag throws in automated runs (webdriver, ?strict=1), warns once in release. */
let FX_STRICT = (() => { try { return !!(navigator.webdriver || /[?&]strict=1(&|$)/.test(location.search)); } catch (e) { return false; } })();
const FX_WARNED = new Set();
function fxUnknown(kind, name) {
  const m = `unknown effect ${kind} "${name}"`;
  if (FX_STRICT) throw new Error(m);
  if (!FX_WARNED.has(m)) { FX_WARNED.add(m); try { console.warn('[effects] ' + m); } catch (e) { /* no console */ } }
  return false;
}
