// Reads the amount a plain printed clause promises (A4). Used by tests/unit/clause_oracle.test.mjs.
import { complete } from './complete.mjs';

const WORD = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const num = (w) => (/^\d+$/.test(w) ? Number(w) : WORD[w.toLowerCase()]);

export function oracleCases(cards) {
  const out = [];
  for (const c of cards) {
    if (!complete(c) || c.type !== 'Spirit') continue;
    for (const e of c.effects || []) {
      const acts = e.actions || [], a = acts[0], raw = e.raw || '';
      if (!['SUMMONED', 'ATTACKS'].includes(e.trigger) || acts.length !== 1 || e.if || e.oc || e.optional || e.once || e.match || e.braved || e.alsoBlocks || a.if || a.may || !raw) continue;
      let m, kind = null, n = 0;
      if (a.do === 'DRAW' && !a.per && !a.nPer && (m = raw.match(/\bDraw (a|one|two|three|four|five|\d+) cards?\b(?! (?:per|for each))/)) && !/(?:If|if|When|Then|then|Also|also)[^.]*\bDraw/.test(raw.replace(/^[^)]*\)\s*/, ''))) { kind = 'draw'; n = num(m[1]); }
      if (a.do === 'CRUSH' && typeof a.n === 'number' && (m = raw.match(/[Dd]iscard (a|one|two|three|four|five|\d+) cards? from the opposing decktop/))) { kind = 'crush'; n = num(m[1]); }
      if (a.do === 'COUNTER' && typeof a.n === 'number' && !a.max && !a.perVoidSent && (m = raw.match(/\b[Cc]ounters? \+(\d+)|\+(\d+) counters?/))) { kind = 'counter'; n = Number(m[1] || m[2]); }
      if (a.do === 'VOID_TO_SELF' && (m = raw.match(/[Pp]ut (a|one|two|three) cores? from the Void to this Spirit/)) && !/\b(If|if|Then|then|Also|also)\b/.test(raw.replace(/^[^)]*\)\s*/, ''))) { kind = 'cores'; n = num(m[1]); if ((a.n || 1) !== n) { out.push({ id: c.id, kind, n, trigger: e.trigger, lv: e.lv || null, mismatch: a.n || 1, raw: raw.slice(0, 120) }); continue; } }
      if (!kind || !n || (['draw', 'crush', 'counter'].includes(kind) && a.n !== n)) {
        if (kind && n && (a.n !== n)) out.push({ id: c.id, kind, n, trigger: e.trigger, lv: e.lv || null, mismatch: a.n, raw: raw.slice(0, 120) });
        continue;
      }
      out.push({ id: c.id, kind, n, trigger: e.trigger, lv: e.lv || null, mismatch: null, raw: raw.slice(0, 120) });
    }
  }
  return out;
}

