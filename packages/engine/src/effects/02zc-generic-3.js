/* Generic triggers, conditions and actions added for the BS60+ card input of v0.278.0 (schema 672). */
/* Which triggers an effect with zone 'hand' / 'trash' may have: read by the parser (02c) and by collectFx (02d). A function, so that it works while the parts load. */
function zoneHas(zone, trigger) {
  const both = ['ALLY_NEXUS_DESTROYED', 'OPP_HAND_UP', 'START_MAIN', 'ALLY_BATTLE_END', 'COUNTER_UP', 'ALLY_ATTACKS', 'ALLY_BLOCKS', 'ALLY_SUMMONED', 'ALLY_LIFE_HIT', 'OWN_LIFE_HIT', 'SPIRIT_DIED', 'ALLY_DIED', 'ALLY_LOST', 'ALLY_LEAVES', 'OPP_DIED', 'OPP_DESTROYED_FX', 'OPP_MILLED', 'EXHAUSTED_FX', 'MAGIC_USED', 'ALLY_DESTROYS'];
  return both.includes(trigger) || (zone === 'hand' ? ['ALLY_BLOCKED', 'SILVER_WHEEL', 'NEXUS_SOUL', 'LIFE_GUARD'] : ['ADVENT', 'NEXUS_DOWN', 'START_ATTACK', 'END_STEP', 'LIFE_GUARD', 'ACTIVATE']).includes(trigger);
}
/* a card of p can react to this trigger: on the Field, or in the Hand / Trash with that zone */
const zoneHears = (p, trigger) => fieldList(p).some(f => fxEntries(f).some(({ e }) => e.trigger === trigger && !e.zone))
  || [['hand', p.hand], ['trash', p.trash]].some(([z, L]) => L.some(h => (CARDS[h.id].effects || []).some(e => e.trigger === trigger && e.zone === z)));

FX_TRIGGERS.push('OPP_MILLED');
Object.assign(FX_TRIGGER_TEXT, { OPP_MILLED: 'When your effect discards cards from the opposing Deck' });      // match = the card whose effect it was

/* Card field banishTo {to: 'hand' | 'summon', cost?}: "when this card would be banished, instead you can return it to the Hand / summon it (at Cost N)". The card is banished and its owner gets the offer
   as soon as the resolving effect has finished. */
function banishInstead(owner, card) {
  const b = CARDS[card.id].banishTo; if (!b || !G || !G.evQ || G.over) return false;
  owner.banished.push(card); G.evQ.push({ type: 'BANISH_SUMMON', key: owner.key, src: card }); return true;
}
async function banishSummonOffer(p, inst) {
  const k = CARDS[inst.id], b = k.banishTo; if (!b || !p.banished.includes(inst)) return;
  const n = b.to === 'summon' ? effCost(p, b.cost != null ? Object.assign({}, k, { cost: b.cost }) : k) : 0;
  if (b.to === 'summon' && !canPlaceN(p, inst, n)) return;
  if (!p.cpu && !await ask({ title: `✨ ${esc(k.name)}`, peek: true, html: b.to === 'hand' ? 'This card would be banished. Return it to your Hand instead?' : `This card would be banished. Summon it instead (cost to pay: ${n})?`, cards: cardIds([inst]), buttons: [{ label: b.to === 'hand' ? 'To the Hand' : 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key)) return;
  removeFrom(p.banished, inst); p.hand.push(inst);
  if (b.to === 'hand') { log(`${k.name}: returns to ${poss(p)} Hand instead of being banished.`); handUp(p, 1); io.view({ type: 'board' }); return; }
  if (!await summonPaid(p, inst, { costN: n })) { removeFrom(p.hand, inst); p.banished.push(inst); }
}

/* SUMMON_THIS {payN?}: "you can summon this card": from the Hand or the Trash, paying its cost (payN = paying N cost instead) */
FX_ACTIONS.SUMMON_THIS = { chk: a => (a.payN == null || (Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 9)) && Object.keys(a).every(k => ['do', 'if', 'payN'].includes(k)),
  txt: a => `summon this card (paying ${a.payN != null ? a.payN + ' cost' : 'its cost'})`, zone: c => [c.p.hand, c.p.trash].find(z => z.includes(c.src)),
  can: (c, a) => !!FX_ACTIONS.SUMMON_THIS.zone(c) && (a.payN != null ? canPlaceN(c.p, c.src, a.payN) : canPlaceN(c.p, c.src, effCost(c.p, CARDS[c.src.id]))),
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.SUMMON_THIS.can(c, a)) return;
    const z = FX_ACTIONS.SUMMON_THIS.zone(c), t = z === c.p.trash; if (t) { removeFrom(z, c.src); c.p.hand.push(c.src); }
    if (await summonPaid(c.p, c.src, { costN: a.payN != null ? a.payN : effCost(c.p, CARDS[c.src.id]) })) c.ctx.did = true; else if (t) { removeFrom(c.p.hand, c.src); z.push(c.src); }
  } };
/* SELF_TO_REMOVED: "put this card (from the Hand, or as it leaves the Field) onto the Removed Zone" */
FX_ACTIONS.SELF_TO_REMOVED = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'put this card onto your Removed Zone',
  zone: c => [c.p.hand, c.p.standby, c.p.trash, c.p.deck].find(z => z.includes(c.src)), can: c => !!FX_ACTIONS.SELF_TO_REMOVED.zone(c),
  run: async c => { const z = FX_ACTIONS.SELF_TO_REMOVED.zone(c); if (!z) { c.ctx.did = false; return; } removeFrom(z, c.src); delete c.src.standbyTo; toRemoved(c.p, c.src); c.ctx.did = true; log(`${_nm(c)} is put onto ${poss(c.p)} Removed Zone.`); io.view({ type: 'board' }); } };
/* OPP_DESTROYS_NEXUS: "the opponent destroys one of their Nexuses" (the opponent chooses; a target of no effect, so no immunity screens it: they do it themselves) */
FX_ACTIONS.OPP_DESTROYS_NEXUS = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'the opponent destroys one of their Nexuses', can: c => c.opp.nexus.length > 0,
  run: async c => {
    const L = c.opp.nexus; if (!L.length) { c.ctx.did = false; return; }
    const t = L.length === 1 ? L[0] : c.opp.cpu ? L.slice().sort((x, y) => (CARDS[x.id].cost + x.cores) - (CARDS[y.id].cost + y.cores))[0] : await chooseCard({ p: c.opp, opp: c.p, src: c.src, ctx: {} }, L, `✨ ${_nm(c)}`, 'Choose one of your Nexuses to destroy.', false) || L[0];
    log(`${_nm(c)}: ${who(c.opp)} ${c.opp.cpu ? 'destroys' : 'destroy'} ${CARDS[t.id].name}.`); removeNexus(c.opp, t, 'destroyed'); c.ctx.did = true; io.view({ type: 'board' });
  } };
/* DESTROY_NEXUS_ANY {n, noFx?}: "destroy up to N Nexuses" of either player */
FX_ACTIONS.DESTROY_NEXUS_ANY = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 3 && (a.noFx == null || a.noFx === true) && Object.keys(a).every(k => ['do', 'if', 'n', 'noFx'].includes(k)),
  txt: a => `destroy up to ${a.n} Nexuses (yours or the opponent's)${a.noFx ? "; their effects can't activate" : ''}`,
  cands: c => c.opp.nexus.filter(n => !fxImmune(c.opp, n)).concat(c.p.cpu ? [] : c.p.nexus), can: c => FX_ACTIONS.DESTROY_NEXUS_ANY.cands(c).length > 0,
  run: async (c, a) => {
    let k = 0;
    for (; k < a.n; k++) {
      const L = FX_ACTIONS.DESTROY_NEXUS_ANY.cands(c); if (!L.length || (k && !await fxMore(c))) break;
      const t = await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the Nexus to destroy (glowing).`); if (!t) break;
      if (a.noFx) t.noFx = true; log(`${_nm(c)}: ${CARDS[t.id].name} is destroyed.`); removeNexus(c.p.nexus.includes(t) ? c.p : c.opp, t, 'destroyed');
    }
    c.ctx.did = k > 0; io.view({ type: 'board' });
  } };

/* MAGIC_BANISH: "then, banish this card" at the end of a Magic (castMagic puts it in p.banished instead of the Trash) */
FX_ACTIONS.MAGIC_BANISH = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'banish this card', can: () => true, run: async c => { c.src.toBanish = true; c.ctx.did = true; } };
/* MILL_OPP n + plusPer <match>: "discard N cards from the opposing decktop, +1 card for each <match> Spirit you control": one discard */
{ const M = FX_ACTIONS.MILL_OPP, chk = M.chk, run = M.run, rest = a => (({ plusPer, ...r }) => r)(a);
  M.chk = a => a.plusPer == null ? chk(a) : Number.isInteger(a.n) && hasMatch(a.plusPer) && chk(rest(a));
  M.run = async (c, a) => a.plusPer == null ? run(c, a) : run(c, Object.assign(rest(a), { n: Math.min(20, a.n + c.p.spirits.filter(x => fxMatch(CARDS[x.id], a.plusPer, x)).length) })); }
/* EXHAUST_ALL_OPP sameCostAttacker: "exhaust every opposing Spirit with the same Cost as the attacking Spirit" */
{ const X = FX_ACTIONS.EXHAUST_ALL_OPP, chk = X.chk, cands = X.cands, txt = X.txt, cost = () => (G.attacker ? ccost(CARDS[G.attacker.id], G.attacker) : -1);
  X.chk = a => a.sameCostAttacker == null ? chk(a) : a.sameCostAttacker === true && Object.keys(a).every(k => ['do', 'if', 'sameCostAttacker'].includes(k));
  X.txt = a => a.sameCostAttacker ? 'exhaust every opposing Spirit with the same Cost as the attacking Spirit' : txt(a);
  X.cands = (c, a) => a.sameCostAttacker ? cands(c, { costLe: 99 }).filter(s => CARDS[s.id].type !== 'Ultimate' && ccost(CARDS[s.id], s) === cost()) : cands(c, a); }
