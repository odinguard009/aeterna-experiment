/* ---------------------------------------------------------------------
   v0.38 GREEN (Contractor Hermes / Lionheart): Heavy Exhaust, the Removed Zone, exhaust effects, "the opponent can't activate Burst effects".
   Rules: Heavy Exhaust = the card is turned upside down; it cannot attack or block, and one Refresh turns it into a normal Exhausted card
   (glossary HEAVY_EXHAUST; the engine keeps `heavy` next to `exhausted`, so every "exhausted" check already stops attack/block).
   Removed Zone = p.removed. A card put onto the opposing Removed Zone queues a REMOVED event; the other player's OPP_REMOVED effects fire from flushBursts.
   --------------------------------------------------------------------- */
function setHeavy(t) { t.exhausted = true; t.heavy = true; }
function refreshOne(t) { if (t.gpNoRefresh || (G && ownerOf(t) && flagActiveField(ownerOf(t), 'NO_REFRESH', t)) || heavyLocked(t)) return;      // v551 STATIC NO_REFRESH (to:'opp'): "every opposing Spirit/Ultimate/Grandwalker Nexus can't refresh"
  if (t.heavy) t.heavy = false; else { const was = t.exhausted; t.exhausted = false; if (was) refreshedEv(t); } }          // one Refresh: Heavy Exhaust -> Exhaust, Exhaust -> Ready
function toRemoved(owner, card) { owner.removed.push(card); if (G && G.evQ && !G.over) { evPush({ type: 'REMOVED', key: owner.key }); selfRemovedEv(owner, card); } }
/* 2026-12-25: a card banished from the game (JP ゲームから除外) is not in the Removed Zone (JP 手元): it is in p.banished, which nothing brings back and no Removed Zone effect counts */
function toBanished(owner, card) { if (!banishInstead(owner, card)) owner.banished.push(card); }
function fromHandRemoved(owner, card) { removeFrom(owner.hand, card); toRemoved(owner, card); }
const _nm = c => CARDS[c.src.id].name;
/* the cards one effect discards leave the Hand together: "while your Hand is N or less" is read as it was before the action (official Q&A BS67-074) */
const handSafe = (h, o, c) => { const at = G && G.handAt, was = HAND_AT; HAND_AT = at && o && c && c.p !== o ? { p: o, n: Math.max(o.hand.length, at[o.key]) } : null; try { return handSafe0(h, o, c); } finally { HAND_AT = was; } };
const handSafe0 = (h, o, c) => (hu => !!hu && (hu === true || (!!o && fxIf(o, G.p[other(o.key)], hu.if, {}))))(CARDS[h.id].handUnaffected) || (!!o && handLocked(o, c, h));
/* v0.58 STATIC HAND_UNAFFECTED: "your Hand is unaffected by opposing effects" while that Field card (level, condition) is active */
const handLocked = (o, c, h) => !!c && c.p !== o && fieldMagOn(o).some(f => flagActive(o, 'HAND_UNAFFECTED', f, e => !e.match || (!!h && fxMatch(CARDS[h.id], e.match))));      // v620 match: only matching Hand cards      // v0.47 Lightning Tempest: "this card in Hand/Removed Zone is unaffected by opposing effects"
/* v0.258 "up to N": after the first target a human may stop (the CPU keeps taking targets) */
const fxMore = async (c) => c.p.cpu !== false || !!await ask({ title: `✨ ${esc(c.src && CARDS[c.src.id] ? CARDS[c.src.id].name : 'Effect')}`, html: 'Target another one?', buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'blue', value: false }] }, c.p.key);
async function pickOppSpirits(c, L, n, text, upTo) {                       // up to n distinct targets; the CPU takes the strongest untapped ones first
  const out = [];
  for (let j = 0; j < n; j++) {
    const left = L.filter(t => !out.includes(t)); if (!left.length || (upTo && j > 0 && !await fxMore(c))) break;
    const t = c.p.cpu ? left.slice().sort((a, b) => (a.exhausted - b.exhausted) || (bpOf(b) - bpOf(a)) || (b.cores - a.cores))[0] : await fxPickTarget(c, left, text);
    if (!t) break; out.push(t);
  }
  return out;
}
Object.assign(FX_ACTIONS, {
  EXHAUST_OPP: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && (a.bpLe == null || (Number.isInteger(a.bpLe) && a.bpLe >= 0)) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30)) && (a.noSoul == null || a.noSoul === true) && (a.nonBrave == null || a.nonBrave === true) && (a.nexus == null || a.nexus === true) && (a.lv == null || [1, 2, 3].includes(a.lv)),      // v256 lv: "a LV1 Spirit"
    txt: a => `exhaust ${a.n === 1 ? 'an' : 'up to ' + a.n} opposing Spirit${a.n === 1 ? '' : 's'}${a.nexus ? '/Nexus' + (a.n === 1 ? '' : 'es') : ''}${a.costLe != null ? ' with cost ' + a.costLe + ' or less' : ''}${a.bpLe != null ? ' with ' + a.bpLe + ' BP or less' : ''}`,
    cands: (c, a) => (a.nexus ? c.opp.spirits.concat(c.opp.nexus) : c.opp.spirits).filter(t => !t.exhausted && (!fxImmune(c.opp, t) || exhUnprev(c, a)) && (a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe) && (a.bpLe == null || (CARDS[t.id].type !== 'Nexus' && bpOf(t) <= a.bpLe)) && !(a.noSoul && t.soul) && !(a.nonBrave && t.brave) && (a.lv == null || (CARDS[t.id].type === 'Spirit' && lvNo(t) === a.lv))),      // v256 lv; v0.197 noSoul: "without (Soul Core) on it"
    can: (c, a) => FX_ACTIONS.EXHAUST_OPP.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.EXHAUST_OPP.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const T = await pickOppSpirits(c, L, a.n, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Spirit to exhaust (glowing).`, a.upTo);
      if (!T.length) { c.ctx.did = false; return; }
      c.ctx.exhN = T.length; c.ctx.exhT = T; for (const t of T) { t.exhausted = true; log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} is exhausted.`); }
      await exhaustedFx(c.p, c.src, T);
    } },
  /* v0.55 BP minus: "during this turn, give an opposing Spirit/Ultimate -N BP". Lasts until the end of the turn (bpMod is cleared in
     beginTurn); BP never shows below 0 (Standard CR 1-4-6). A Spirit at 0 BP is NOT destroyed by a rule (Eternal manual FAQ p. 68);
     destruction needs the card's own "Then, if its BP is 0, destroy it" clause. */
  BP_MINUS: { chk: a => Number.isInteger(a.n) && a.n >= 1000 && a.n <= 30000 && a.n % 1000 === 0 && (a.blockerOnly == null || a.blockerOnly === true) && (a.attackingOnly == null || a.attackingOnly === true) && (a.targets == null || (Number.isInteger(a.targets) && a.targets >= 1 && a.targets <= 3)) && (a.ignoreImmune == null || a.ignoreImmune === true),      // v462 ignoreImmune "can't be prevented"; v192 targets: "target up to two opposing Spirits"
    txt: a => a.targets > 1 ? `give up to ${a.targets} opposing Spirits -${a.n} BP this turn` : `give an opposing Spirit -${a.n} BP this turn`,
    cands: (c, a) => c.opp.spirits.filter(t => (a && a.ignoreImmune === true || !fxImmune(c.opp, t)) && !(a && a.blockerOnly && t !== c.ctx.blocker) && !(a && a.attackingOnly && t !== G.attacker)),      // v646 attackingOnly: "target an opposing attacking Spirit" (26RDB01-030 on Blocks)      // v157 blockerOnly: "target an opposing blocking Spirit"
    can: (c, a) => FX_ACTIONS.BP_MINUS.cands(c, a).length > 0,
    run: async (c, a) => {
      let L = FX_ACTIONS.BP_MINUS.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      if (c.p.cpu && a.zeroDestroy && !(a.targets > 1) && L.some(t => bpOf(t) <= a.n)) L = L.filter(t => bpOf(t) <= a.n);      // v672 the CPU takes a target that this destroys
      const T = await pickOppSpirits(c, L, a.targets || 1, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Spirit to give -${a.n} BP (glowing).`);
      if (!T.length) { c.ctx.did = false; return; }
      for (const t of T) { t.bpMod = (t.bpMod || 0) - a.n; log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} gets -${a.n} BP (${bpOf(t)} BP).`); }
    } },
  HEAVY_EXHAUST_OPP: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && (a.exhaustedOnly == null || a.exhaustedOnly === true) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 20)) && (a.per == null || perOk(a.per)) && (a.perRemoved == null || (Number.isInteger(a.perRemoved) && a.perRemoved >= 2 && a.perRemoved <= 5 && a.per == null)) && (a.nexus == null || a.nexus === true),      // v588 nexus: "an opposing Spirit/Nexus"; v476 perRemoved: "for each N cards banished, heavy exhaust an opposing Spirit" (after REMOVE_OPP_TRASH, use {if:{prev:true}}); v189 per: "target an opposing Spirit for each <X> you control"
    txt: a => a.per ? 'heavy exhaust an opposing Spirit for each matching card you control' : `heavy exhaust ${a.n === 1 ? 'an' : 'up to ' + a.n} ${a.exhaustedOnly ? 'exhausted ' : ''}opposing Spirit${a.nexus ? '/Nexus' : ''}${a.n === 1 ? '' : 's'}`,
    cands: (c, a) => c.opp.spirits.concat(a && a.nexus ? c.opp.nexus : []).filter(t => !t.heavy && (!fxImmune(c.opp, t) || exhUnprev(c, a)) && (!a || !a.exhaustedOnly || t.exhausted) && (!a || a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe)),      // v0.195 exhaustedOnly: "target an opposing exhausted Spirit"
    can: (c, a) => (a.per == null || perCount(c.p, a.per) > 0) && FX_ACTIONS.HEAVY_EXHAUST_OPP.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.HEAVY_EXHAUST_OPP.cands(c, a), nR = a.perRemoved ? Math.min(3, Math.floor((c.ctx.removedN || 0) / a.perRemoved)) : null; if (!L.length || nR === 0) { c.ctx.did = false; return; }
      const T = await pickOppSpirits(c, L, nR != null ? nR : a.per ? Math.max(1, a.n * perCount(c.p, a.per)) : a.n, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Spirit to Heavy Exhaust (glowing).`, a.upTo);
      if (!T.length) { c.ctx.did = false; return; }
      for (const t of T) { setHeavy(t); log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} is heavy exhausted.`); }
      await exhaustedFx(c.p, c.src, T, true);
    } },
  /* v198 EXHAUST_EITHER "Target an opposing Spirit. If it is refreshed, exhaust it; if it's exhausted, heavy exhaust it" */
  EXHAUST_EITHER: { chk: a => (a.match == null || hasMatch(a.match)) && (a.costLe == null || (Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 20)),
    txt: a => 'target an opposing Spirit; exhaust it if it is refreshed, heavy exhaust it if it is exhausted',
    cands: (c, a) => c.opp.spirits.filter(t => !fxImmune(c.opp, t) && (!a || a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe) && (!a || !a.match || fxMatch(CARDS[t.id], a.match, t))),
    can: (c, a) => FX_ACTIONS.EXHAUST_EITHER.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.EXHAUST_EITHER.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const t = c.p.cpu ? (L.find(s => !s.exhausted) || L[0]) : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Spirit to exhaust or heavy exhaust (glowing).`);
      if (!t) { c.ctx.did = false; return; }
      if (!t.exhausted) { t.exhausted = true; log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} is exhausted.`); }
      else { setHeavy(t); log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} is heavy exhausted.`); }
      io.view({ type: 'board' });
      await exhaustedFx(c.p, c.src, [t], t.heavy);
    } },
  /* "put a random card from the opposing Hand onto their Removed Zone" (the cards are kept in ctx.removedCards / ctx.removedN) */
  REMOVE_OPP_HAND: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && (a.toSize == null || (Number.isInteger(a.toSize) && a.toSize >= 0 && a.toSize <= 10)) && (a.counterIfCostLe == null || (a.counterIfCostLe && Number.isInteger(a.counterIfCostLe.cost) && Number.isInteger(a.counterIfCostLe.n) && a.counterIfCostLe.n >= 1 && a.counterIfCostLe.n <= 5)),
    txt: a => a.toSize != null ? `put random cards from the opposing Hand onto their Removed Zone until it holds ${a.toSize}` : `put ${a.n} random card${a.n === 1 ? '' : 's'} from the opposing Hand onto their Removed Zone`,
    can: (c, a) => c.opp.hand.filter(h => !handSafe(h, c.opp, c)).length > (a.toSize != null ? a.toSize : 0),
    run: async (c, a) => {
      const H = () => c.opp.hand.filter(h => !handSafe(h, c.opp, c)), k = a.toSize != null ? H().length - a.toSize : Math.min(a.n, H().length);   // v0.47: cards unaffected in the Hand stay
      if (k <= 0) { c.ctx.did = false; return; }
      c.ctx.removedCards = [];
      for (let j = 0; j < k && H().length; j++) { const L = H(), t = L[Math.floor(rng() * L.length)]; fromHandRemoved(c.opp, t); c.ctx.removedCards.push(t); }
      c.ctx.removedN = c.ctx.removedCards.length;
      log(`${_nm(c)}: ${c.ctx.removedN} random card${c.ctx.removedN === 1 ? '' : 's'} from ${poss(c.opp)} Hand go onto their Removed Zone.`);
      if (a.counterIfCostLe && c.ctx.removedCards.some(t => CARDS[t.id].cost <= a.counterIfCostLe.cost)) await FX_ACTIONS.COUNTER.run(c, { n: a.counterIfCostLe.n });
    } },
  /* "the opponent puts a card from their Hand onto their Removed Zone": the OPPONENT chooses (the CPU gives up its cheapest card) */
  OPP_CHOOSES_REMOVE_HAND: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && (a.counterIfCostLe == null || (a.counterIfCostLe && Number.isInteger(a.counterIfCostLe.cost) && Number.isInteger(a.counterIfCostLe.n) && a.counterIfCostLe.n >= 1 && a.counterIfCostLe.n <= 5)),
    txt: a => `the opponent puts ${a.n} card${a.n === 1 ? '' : 's'} from their Hand onto their Removed Zone`,
    can: c => c.opp.hand.some(h => !handSafe(h, c.opp, c)),
    run: async (c, a) => {
      c.ctx.removedCards = [];
      const H = () => c.opp.hand.filter(h => !handSafe(h, c.opp, c));
      for (let j = 0; j < a.n && H().length; j++) {
        let t;
        if (c.opp.cpu) t = H().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0];
        else {
          const ids = Array.from(new Set(H().map(x => x.id)));
          const id = await ask({ title: `✨ ${_nm(c)}`, peek: true, wide: true, html: 'Choose a card from your Hand to put onto your Removed Zone.', cards: cardIds(ids), buttons: ids.map(i => ({ label: CARDS[i].name, value: i })) }, c.opp.key);
          t = H().find(x => x.id === id) || H()[0];
        }
        fromHandRemoved(c.opp, t); c.ctx.removedCards.push(t);
      }
      if (!c.ctx.removedCards.length) { c.ctx.did = false; return; }
      c.ctx.removedN = c.ctx.removedCards.length;
      log(`${_nm(c)}: ${poss(c.opp)} ${c.ctx.removedCards.map(t => CARDS[t.id].name).join(', ')} goes onto their Removed Zone.`);
      if (a.counterIfCostLe && c.ctx.removedCards.some(t => CARDS[t.id].cost <= a.counterIfCostLe.cost)) await FX_ACTIONS.COUNTER.run(c, { n: a.counterIfCostLe.n });
    } },
  /* "put a card (or every card) from the opposing Trash onto their Removed Zone" */
  REMOVE_OPP_TRASH: { chk: a => (a.match == null || hasMatch(a.match)) && (a.all === true || (Number.isInteger(a.n) && a.n >= 1 && a.n <= 5)),
    txt: a => a.all ? 'banish every card in the opposing Trash' : `banish ${a.n > 1 ? 'up to ' + a.n + ' cards' : 'a card'} from the opposing Trash`,
    can: (c, a) => c.opp.trash.some(t => !trashSafe(t, c) && (!a || !a.match || fxMatch(CARDS[t.id], a.match, t))),
    run: async (c, a) => {
      const T = c.opp.trash.filter(t => !trashSafe(t, c) && (!a.match || fxMatch(CARDS[t.id], a.match, t)));   // v0.58: "this card in Trash is unaffected by any effects" stays
      if (!T.length) { c.ctx.did = false; return; }
      let list = a.all ? T : [];
      if (!a.all) for (let j = 0; j < (a.n || 1); j++) { const L = T.filter(t => !list.includes(t)); if (!L.length) break; const t = await chooseCard(c, L, `✨ ${_nm(c)}`, `Choose a card from the opposing Trash to banish.${a.n > 1 ? ' (' + (j + 1) + '/' + a.n + ')' : ''}`, j > 0); if (!t) break; list.push(t); }   // v406: n up to 5 ("banish up to five cards")
      let k = 0; c.ctx.removedCards = []; for (const t of list) { if (t && removeFrom(c.opp.trash, t)) { toBanished(c.opp, t); k++; c.ctx.removedCards.push(t); } }
      c.ctx.removedN = k; if (!k) { c.ctx.did = false; return; }
      log(`${_nm(c)}: ${k} card${k === 1 ? '' : 's'} from ${poss(c.opp)} Trash ${k === 1 ? 'is' : 'are'} banished.`);
    } },
  /* "send an opposing Spirit/Ultimate to the Removed Zone" (cores go to its Reserve; Tokens return to the supply instead) */
  SEND_REMOVED: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && (a.costLe == null || Number.isInteger(a.costLe)) && (a.exhaustedOnly == null || a.exhaustedOnly === true) && (a.match == null || hasMatch(a.match)) && (a.armor == null || a.armor === true),
    txt: a => `send ${a.n === 1 ? 'an' : a.n} opposing ${a.exhaustedOnly ? 'exhausted ' : ''}Spirit${a.n === 1 ? '' : 's'}${a.costLe != null ? ' with cost ' + a.costLe + ' or less' : ''} to the Removed Zone`,
    cands: (c, a) => c.opp.spirits.filter(t => !(fxImmune(c.opp, t, c) && (!a.armor || armorStops(c.opp, t, { by: 'ultra', src: c.src }))) && (!a.match || fxMatch(CARDS[t.id], a.match, t)) && (a.costLe == null || ccost(CARDS[t.id], t) <= a.costLe) && (!a.exhaustedOnly || t.exhausted)),
    can: (c, a) => FX_ACTIONS.SEND_REMOVED.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.SEND_REMOVED.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const T = await pickOppSpirits(c, L, a.n, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Spirit to send to the Removed Zone (glowing).`);
      let k = 0;
      for (const t of T) {
        if (flagActive(c.opp, 'REMAIN_RETURN', t) && flagActive(c.opp, 'REMAIN_DESTROY', t)) { t.exhausted = true; log(`${CARDS[t.id].name} remains on the Field, exhausted.`); continue; }
        removeSpirit(c.opp, t, 'banished', false);
        const i = c.opp.trash.lastIndexOf(t); if (i >= 0) { c.opp.trash.splice(i, 1); toRemoved(c.opp, t); k++; }
        log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} is sent to the Removed Zone.`);
      }
      c.ctx.removedN = k; if (!T.length) c.ctx.did = false;
      checkDepletion(c.opp);
    } },
  /* "put a core from the Void each to N of your <family> Spirits (/Nexuses)": one core per target, distinct targets; counterIfFamily: when a core goes to ANOTHER Spirit of that family, your counter +1 (once) */
  VOID_TO_MATCHING: { chk: a => (a.all === true ? a.targets == null : a.all == null && Number.isInteger(a.targets) && a.targets >= 1 && a.targets <= 5) && hasMatch(a.match) && (a.incNexus == null || typeof a.incNexus === 'boolean') && (a.exhausted == null || a.exhausted === true) && (a.other == null || a.other === true) && (a.counterIfFamily == null || (typeof a.counterIfFamily === 'string' && a.counterIfFamily.length > 0)),
    txt: a => `put a core from the Void each to ${a.all ? 'all' : 'up to ' + a.targets + ' of'} your matching Spirits${a.incNexus ? '/Nexuses' : ''}${a.counterIfFamily ? '; when that puts a core to another "' + a.counterIfFamily + '" Spirit, your counter +1' : ''}`,
    cands: (c, a) => c.p.spirits.concat(a.incNexus || a.match.type === 'Nexus' ? c.p.nexus : []).filter(t => fxMatch(CARDS[t.id], a.match, t) && (!a.exhausted || t.exhausted) && !(a.other && t === c.src)),      // v0.196 exhausted: "your exhausted <X>"
    can: (c, a) => FX_ACTIONS.VOID_TO_MATCHING.cands(c, a).length > 0,
    run: async (c, a) => {
      const L = FX_ACTIONS.VOID_TO_MATCHING.cands(c, a); if (!L.length) { c.ctx.did = false; return; }
      const T = a.all ? L.slice() : [];
      for (let j = 0; j < (a.targets || 0); j++) {
        const left = L.filter(t => !T.includes(t)); if (!left.length) break;
        const t = c.p.cpu ? left.slice().sort((x, y) => (x.cores - y.cores) || (bpOf(y) - bpOf(x)))[0] : await fxPickTarget(c, left, `✨ <b>${esc(_nm(c))}</b><br>Tap a card that receives a core from the Void (glowing). ${j + 1}/${Math.min(a.targets, L.length)}`);
        if (!t) break; T.push(t);
      }
      let k = 0, bonus = false;
      for (const t of T) {
        if (!takeFromVoid(c.p, 1)) break; t.cores += 1; k++;
        if (a.counterIfFamily && t !== c.src && c.p.spirits.includes(t) && (CARDS[t.id].families || []).includes(a.counterIfFamily)) bonus = true;
        log(`${_nm(c)}: a core moves from the Void to ${CARDS[t.id].name}.`);
      }
      c.ctx.put = k; if (!k) { c.ctx.did = false; return; }
      if (bonus) await FX_ACTIONS.COUNTER.run(c, { n: 1 });
    } },
  /* "during this battle, the opponent can't activate Burst effects" (cleared when the battle ends) */
  NO_BURST_BATTLE: { chk: a => (a.color == null || COLORS.includes(a.color)) && (a.types == null || (a.color == null && Array.isArray(a.types) && a.types.length > 0 && a.types.every(t => ['Spirit', 'Ultimate', 'Brave', 'Nexus', 'Magic'].includes(t)))), txt: a => `during this battle, the opponent can't activate ${a.color ? cap(a.color) + ' ' : a.types ? a.types.join('/') + ' ' : ''}Burst effects`,
    can: () => !!G && !!G.attacker,
    run: async (c, a) => { if (a && (a.color || a.types)) G.noBurstType = { key: c.opp.key, color: a.color, types: a.types }; else G.noBurst = c.opp.key; log(`${_nm(c)}: ${poss(c.opp)} ${a && a.color ? cap(a.color) + ' ' : ''}Burst effects cannot be activated during this battle.`); } }
});
/* "During this turn, <do X> to all (your / opposing) Spirits" also reaches Spirits that come onto that side's Field later in the turn
   (Eternal manual p. 67, FAQ "About Targeting Effects" Q4; p. 68, FAQ "About 'BP+' and 'BP-' effects" Q3); a "Then, if 0 BP, destroy" part
   does not (p. 68). turnAll(c, side, spec, pred, imm) records it with every Spirit already there as seen. spec: {bp: n} adds to bpMod,
   {sets: {field: v}} sets fields (v 'turn' = this turn's number), {sym: color} adds a symbol this turn, {noAB: true} = can't attack or block this turn. pred: {match, costLe, costIn}.
   imm: an opposing protected Spirit is skipped. turnAllStamp gives a later Spirit the record once (read by fieldList and bpMods); the uid
   is marked before the check, so a check that reads BP or the Field cannot recurse. Records end with the turn (07-turn). */
function turnAll(c, side, spec, pred, imm) {
  const seen = {}; for (const s of G.p[side].spirits) seen[s.uid] = 1;
  (G.turnAll = (G.turnAll || []).filter(e => e.t === G.turnNo)).push({ t: G.turnNo, side, spec, pred: pred || {}, imm: !!imm, by: c.p.key, src: c.src, so: c.spiritOnly, seen });
}
function turnAllStamp(i) {
  const L = G && G.turnAll; if (!L || !L.length) return 0;
  for (const e of L) {
    if (e.t !== G.turnNo || e.seen[i.uid] || !G.p[e.side].spirits.includes(i)) continue;
    e.seen[i.uid] = 1; const k = CARDS[i.id], q = e.pred;
    if ((q.match && !fxMatch(k, q.match, i)) || notForUlt(e.src, i, e.so) || (q.costLe != null && ccost(k, i) > q.costLe) || (q.costIn && !q.costIn.includes(ccost(k, i))) || (e.imm && fxImmune(G.p[e.side], i, { p: G.p[e.by], src: e.src }))) continue;
    const sp = e.spec;
    if (sp.bp) i.bpMod = (i.bpMod || 0) + sp.bp; else if (sp.noAB) { i.noAB = true; i.noABTurn = G.turnNo; } else if (sp.sym) { if (!i.symTurn || i.symTurn.turn !== G.turnNo) i.symTurn = { turn: G.turnNo, cols: [] }; i.symTurn.cols.push(sp.sym); } else for (const f in sp.sets) i[f] = sp.sets[f] === 'turn' ? G.turnNo : sp.sets[f];
    log(`${k.name} arrives under ${CARDS[e.src.id].name}'s effect on all Spirits this turn${sp.bp ? ` (${sp.bp > 0 ? '+' : ''}${sp.bp} BP)` : ''}.`);
  }
  return 0;
}
const turnAllSide = p => { for (const s of p.spirits) turnAllStamp(s); };
/* v354 CANT_BLOCK_OPP_ALL {costLe}: "During this turn, every opposing Cost N or less Spirit can't block." Opposing side only; protected Spirits skipped; mark noBlockT = turn number (read by canBlockState). */
FX_ACTIONS.CANT_BLOCK_OPP_ALL = {
  chk: a => Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30 && Object.keys(a).every(k => ['do', 'if', 'costLe'].includes(k)),
  txt: a => `during this turn, every opposing Spirit with cost ${a.costLe} or less can't block`,
  cands: (c, a) => c.opp.spirits.filter(s => ccost(CARDS[s.id], s) <= a.costLe && !fxImmune(c.opp, s, c)),
  can: (c, a) => FX_ACTIONS.CANT_BLOCK_OPP_ALL.cands(c, a).length > 0,
  run: async (c, a) => { const L = FX_ACTIONS.CANT_BLOCK_OPP_ALL.cands(c, a); c.ctx.did = L.length > 0; for (const t of L) t.noBlockT = G.turnNo; turnAll(c, c.opp.key, { sets: { noBlockT: 'turn' } }, { costLe: a.costLe }, true);
    if (L.length) log(`${CARDS[c.src.id].name}: ${L.length} opposing Spirit${L.length === 1 ? '' : 's'} can't block during this turn.`); } };
/* v0.205 SACRIFICE_RUMBLE: "Target one of your attacking Spirits with Rumble. Destroy it. Discard a number of cards from the opposing decktop equal to the number specified by its Rumble." */
const rumbleNOf = (p, s) => { for (const { e } of fxEntries(s)) { const r = (e.actions || []).find(x => x.do === 'RUMBLE'); if (r) return r.n + rumblePlusOf(p); } return 0; };
FX_ACTIONS.SACRIFICE_RUMBLE = {
  chk: () => true,
  txt: () => 'destroy one of your attacking Spirits with Rumble, then discard cards from the opposing decktop equal to its Rumble number',
  cands: c => c.p.spirits.filter(s => G && G.attacker === s && rumbleNOf(c.p, s) > 0),
  can: c => FX_ACTIONS.SACRIFICE_RUMBLE.cands(c).length > 0,
  run: async c => {
    const L = FX_ACTIONS.SACRIFICE_RUMBLE.cands(c); if (!L.length) { c.ctx.did = false; return; }
    const t = L.length === 1 ? L[0] : c.p.cpu ? L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap your attacking Spirit with Rumble (glowing).`);
    if (!t || !c.p.spirits.includes(t)) { c.ctx.did = false; return; }
    const n = rumbleNOf(c.p, t);
    log(`${CARDS[c.src.id].name}: ${poss(c.p)} ${CARDS[t.id].name} is destroyed.`);
    removeSpirit(c.p, t, 'destroyed', false); checkDepletion(c.p);
    if (!await deckGuard(c.opp)) { const top = c.opp.deck.splice(0, Math.min(n, c.opp.deck.length)); for (const x of top) c.opp.trash.push(x); if (top.length) turnNote(c.p, 'milled', c.src, top); log(`${CARDS[c.src.id].name}: ${top.length} card${top.length === 1 ? '' : 's'} from the opposing Deck go to the Trash.`); }
    io.view({ type: 'board' });
  } };

