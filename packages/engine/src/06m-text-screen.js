/* PF6 (owner 2026-11-13): text-vs-data screens. Each pro-player bug is a class; these read every card's printed text against its effect
   data and the engine limits, so a card whose data disagrees with its own text shows up in tests/unit/pf6_screens.test.mjs.
   coreSource: a complete card adds cores with a Void-sourced action (PF1 voidCore) while its text names another source.
   copies: a printed deck-copy rule that maxCopies does not follow. verb: "deploy this" on a Spirit / "summon this" on a Nexus. */
const NUM_WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
function textDataScreen() {
  const out = { coreSource: [], copies: [], verb: [], copyChecked: 0 }, VOID_CORE = new Set(['CORE_TO_SELF', 'CORE_TO_NEXUS', 'CORE_TO_OTHER']);
  const acts = x => Array.isArray(x) ? x.flatMap(acts) : x && typeof x === 'object' ? (x.do ? [x.do] : []).concat(Object.values(x).flatMap(acts)) : [];
  for (const id of Object.keys(CARDS)) {
    const c = CARDS[id], t = c.desc || c.text || '';      // the printed text is `desc` in the built card table
    const cp = t.match(/(any (?:number|amount) of|up to (\d+|\w+)) copies of (?:this card|\[[^\]]+\]|"[^"]+")/i);
    if (cp && /\bdeck\b/i.test(t) && banStatus(id, 'eternal') !== 'banned' && banStatus(id, 'eternal') !== 'limit1' && !String(BAN_LIST_INFO.limit20 || '').includes(id)) {      // the official list beats the printed rule (P16-26 Limited<20>)
      out.copyChecked++;
      const want = cp[2] ? (NUM_WORD[cp[2].toLowerCase()] || +cp[2]) : Infinity;
      if (maxCopies(id, 'eternal') !== want) out.copies.push({ id, want: String(want), got: String(maxCopies(id, 'eternal')) });
    }
    if (c.partial) continue;
    if (/cores? from (?:your|the) (?:Reserve|Life|Trash)/i.test(t) && acts(c.effects || []).some(d => VOID_CORE.has(d))) out.coreSource.push(id);
    if ((c.type === 'Spirit' && /\bdeploy this\b/i.test(t)) || (c.type === 'Nexus' && /\bsummon this\b/i.test(t))) out.verb.push(id);
  }
  return out;
}
