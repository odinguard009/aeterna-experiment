// The progress definition of "complete" (tools/card_counts.py `complete`) in JavaScript, for tests that pick complete cards.
export function complete(c) {
  const res = c.residual || [];
  if (c.type === 'Magic') { const m = c.magic || {}; return !!(m.effect || m.by) && !res.length; }
  if (!c.text) return true;
  const shape = c.highSpeed === true || c.tribute != null || c.costPer != null || (c.colors != null && c.colors.length);
  return !!((c.effects && c.effects.length) || c.burst || c.brave || c.overCount || shape) && c.fxComplete === true && !res.length;
}
