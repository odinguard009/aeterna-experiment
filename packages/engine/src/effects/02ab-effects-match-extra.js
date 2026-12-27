/* D3: match keys that fxMatch (02a) hands over here, kept in their own part because 02a is at its size limit.
   grandwalker: true  a Grandwalker / Grandstone Nexus (BS69-027 "Green-only Grandwalker Nexus", with mono + color).
   Before schema v645 no code read it, so the filter let every card of the rest of the match through. */
/* a card that prints a (When Blocks) / (When Attacks) effect; one that only gives BP for the battle is a STATIC blockingOnly / attackingOnly in the data, "(When Attacks/Blocks)" an ATTACKS with alsoBlocks */
const HEAD_RE = { BLOCKS: /\(When [^)]*Block/, ATTACKS: /\(When [^)]*Attack/ };
const hasHead = (card, t) => (card.effects || []).some(e => e.trigger === t) || !!(HEAD_RE[t] && HEAD_RE[t].test(card.desc || card.text || ''));
function fxMatchExtra(card, m, inst) {
  if (m.notFamily && [].concat(m.notFamily).some(f => cfam(card, inst).includes(f))) return false;      // "without the X family"
  if (m.heavy && !(inst && inst.heavy)) return false;      // v0.266 'heavily exhausted'
  if (m.grandwalker && !(card.type === 'Nexus' && (card.families || []).some(x => x === 'Grandwalker' || x === 'Grandstone'))) return false;
  if (m.hasEx && !(card.exSymbols > 0)) return false;      // "with EX Symbol"
  if (m.exact && ![].concat(m.name || []).includes(plainName(card))) return false;      // JP カード名：「X」, not a name that contains X
  if (m.notExact && [].concat(m.notExact).includes(plainName(card))) return false;      // JP: a card other than カード名：「X」
  if (m.contract && !card.contract) return false;      // a Contract Spirit
  if (m.viaDeckTurn && !(inst && inst.viaDeck && inst.summonedTurn === G.turnNo)) return false;      // "summoned from the deck this turn"
  if (m.contractAdvented != null && !(inst && !!inst.caSrc === m.contractAdvented)) return false;      // under Contract Advent or not
  if (m.lvIn && !(inst && m.lvIn.includes(lvNo(inst)))) return false;
  if (m.soulBurst && !isSoulBurst(card)) return false;      // "Soul Burst card"
  if (m.manifest && !card.manifest) return false;      // "with Manifest"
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
