/* PF6 (owner 2026-11-13): text-vs-data screens. Each pro-player bug is a class; these read every card's printed text against its effect
   data and the engine limits, so a card whose data disagrees with its own text shows up in tests/unit/pf6_screens.test.mjs.
   coreSource: a complete card adds cores with a Void-sourced action (PF1 voidCore) while its text names another source.
   copies: a printed deck-copy rule that maxCopies does not follow. verb: "deploy this" on a Spirit / "summon this" on a Nexus.
   burst: the printed Burst condition names another event than the card's burst.when (PF6.2: a Burst fires only on its printed event). */
const burstWhenOf = p => /opposing life/.test(p) ? 'LIFE_ANY' : /your life is (?:reduced|decreased)/.test(p) ? 'LIFE_DECREASE' : /attacks/.test(p) ? 'OPP_ATTACK'
  : /hand increases/.test(p) ? 'OPP_HAND_UP' : /summoned\/advent|when summoned\)\/\(when advent/.test(p) ? 'OPP_SUMMON_ADV_FX' : /when summoned/.test(p) ? 'OPP_SUMMON_FX'
  : /destroyed/.test(p) && /depleted|removed/.test(p) ? 'ALLY_LOST' : /destroyed/.test(p) ? 'ALLY_DESTROYED' : null;
const NUM_WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
function textDataScreen() {
  const out = { coreSource: [], copies: [], verb: [], burst: [], copyChecked: 0, burstChecked: 0 }, VOID_CORE = new Set(['CORE_TO_SELF', 'CORE_TO_NEXUS', 'CORE_TO_OTHER']);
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
    const bw = c.burst && (t.match(/\{\{Burst\|(?:[a-z]\|)?([^}]+)\}\}/i) || t.match(/Burst: ?([^.\n]+)/));
    if (bw) { out.burstChecked++; const want = burstWhenOf(bw[1].toLowerCase()); if (want && want !== c.burst.when) out.burst.push({ id, want, got: c.burst.when }); }
    if ((c.type === 'Spirit' && /\bdeploy this\b/i.test(t)) || (c.type === 'Nexus' && /\bsummon this\b/i.test(t))) out.verb.push(id);
  }
  return out;
}
/* v0.47 "you can use this card from the Trash" (magic.trashUse): usable from the Trash while its condition holds; trashUse.actions replace the effect ("when used from the Trash, instead ...") */
const magicFromTrash = (p, inst) => !!p && p.trash.includes(inst);
function magicFxAt(p, inst, ctx) {
  const card = CARDS[inst.id], m = magicFx(card, ctx), tu = card.magic && card.magic.trashUse;
  return m && tu && tu.actions && magicFromTrash(p, inst) ? Object.assign({}, m, { effect: 'ACTIONS', actions: tu.actions }) : m;
}
function magicTrashOK(p, inst) { const tu = CARDS[inst.id].magic && CARDS[inst.id].magic.trashUse; return !!tu && (!tu.if || fxIf(p, G.p[other(p.key)], tu.if)) && (!tu.gwToVoid || !!trashUseNexus(p, tu)) && !(tu.onceGame && p.onceGame && p.onceGame['trashuse:' + nameOf(inst)]); }
const trashUseNexus = (p, tu) => p.nexus.find(n => isGW(n) && n.cores >= tu.gwToVoid && fxMatch(CARDS[n.id], tu.match));
function payTrashUse(p, card) {      // v671 the printed price of a use from the Trash
  const tu = card.magic.trashUse; if (!tu) return;
  if (tu.onceGame) (p.onceGame = p.onceGame || {})['trashuse:' + plainName(card)] = true;
  const n = tu.gwToVoid && trashUseNexus(p, tu); if (!n) return;
  n.cores -= tu.gwToVoid; p.void += tu.gwToVoid; nexusVoided(p, n.uid); log(`${who(p)} ${p.cpu ? 'sends' : 'send'} ${tu.gwToVoid} core${tu.gwToVoid === 1 ? '' : 's'} from ${CARDS[n.id].name} to the Void.`);
}
function magicText(card) {
  const m = card.magic; if (!m) return card.desc;
  if (m.by) return Object.entries(m.by).map(([k, b]) => `[${k === 'MAIN' ? 'Main' : 'Flash'}] ${MAGIC_FX[b.effect].text(b.value, b)}`).join(' ');
  return `${m.timing.map(x => '[' + (x === 'MAIN' ? 'Main' : 'Flash') + ']').join('')} ${m.effect ? MAGIC_FX[m.effect].text(m.value, m) : card.desc}`;
}
