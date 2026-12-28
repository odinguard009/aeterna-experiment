/* Generic triggers, conditions and actions added for the BS60+ card input of v0.278.0 (schema 672). */
/* Which triggers an effect with zone 'hand' / 'trash' may have: read by the parser (02c) and by collectFx (02d). A function, so that it works while the parts load. */
function zoneHas(zone, trigger) {
  if (zone === 'soul') return trigger === 'SHOWED_UP' || ['STATIC', 'COUNTER_UP', 'ACTIVATE', 'OPP_MILLED', 'OPP_BANISHED', 'ALLY_SUMMONED'].includes(trigger);      // v673 a Contract card that works in the Soul State
  const both = ['ALLY_BLOCKED', 'ALLY_NEXUS_DESTROYED', 'OPP_HAND_UP', 'START_MAIN', 'ALLY_BATTLE_END', 'COUNTER_UP', 'ALLY_ATTACKS', 'ALLY_BLOCKS', 'ALLY_UNBLOCKED', 'ALLY_SUMMONED', 'ALLY_LIFE_HIT', 'OWN_LIFE_HIT', 'SPIRIT_DIED', 'ALLY_DIED', 'ALLY_LOST', 'ALLY_LEAVES', 'OPP_DIED', 'OPP_DESTROYED_FX', 'OPP_KILLED', 'OPP_MILLED', 'OPP_BANISHED', 'EXHAUSTED_FX', 'MAGIC_USED', 'ALLY_DESTROYS'];
  return both.includes(trigger) || (zone === 'hand' ? ['START_ATTACK', 'OPP_START_ATTACK', 'ACCEL_USED', 'UT_HIT', 'CONTRACT_SKILL', 'SILVER_WHEEL', 'NEXUS_SOUL', 'LIFE_GUARD', 'OPP_ATTACKS', 'OPP_UT_HIT', 'OPP_FREE_SUMMON'] : ['ADVENT', 'NEXUS_DOWN', 'OPP_ORACLE', 'SHOWED_UP', 'START_ATTACK', 'END_STEP', 'LIFE_GUARD', 'ACTIVATE', 'OPP_UT_HIT', 'OWN_DISCARD']).includes(trigger);
}
/* a card of p can react to this trigger: on the Field, or in the Hand / Trash with that zone */
const zoneHears = (p, trigger, s) => fieldList(p).concat(s || []).some(f => fxEntries(f).some(({ e }) => (e.trigger === trigger || (trigger === 'OPP_DIED' && e.trigger === 'OPP_KILLED')) && !e.zone))
  || [['hand', p.hand], ['trash', p.trash], ['soul', p.soulState], ['mirage', p.mirage && p.mirage.mirage ? [p.mirage] : []]].some(([z, L]) => L.some(h => (CARDS[h.id].effects || []).some(e => (e.trigger === trigger || (trigger === 'OPP_DIED' && e.trigger === 'OPP_KILLED')) && e.zone === z)));

FX_TRIGGERS.push('OPP_MILLED');
/* ALLY_UNBLOCKED {self|match|other}: "when it isn't blocked": no block was declared against your attack; before the Life is reduced, so symbols gained here count (also when the Life can't be reduced). */
FX_TRIGGERS.push('ALLY_UNBLOCKED'); FX_TRIGGER_TEXT.ALLY_UNBLOCKED = 'When your attack is not blocked';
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
FX_ACTIONS.SUMMON_THIS = { chk: a => (a.payN == null || (Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 9)) && (a.free == null || (a.free === true && a.payN == null)) && (a.soul == null || (a.soul === true && !a.free)) && (a.reduceAll == null || (a.reduceAll === true && a.payN == null && !a.free)) && Object.keys(a).every(k => ['do', 'if', 'payN', 'free', 'reduceAll', 'soul'].includes(k)),
  costN: (c, a) => a.payN != null ? a.payN : a.reduceAll ? reducedCost(CARDS[c.src.id]) : effCost(c.p, CARDS[c.src.id], c.src),      // reduceAll: "fulfilling all its reduction symbols"
  txt: a => a.free ? 'summon this card without paying the cost' : `summon this card (paying ${a.payN != null ? a.payN + ' cost' : 'its cost'}${a.soul ? ', the Soul Core included' : ''})`, zone: c => [c.p.hand, c.p.trash].find(z => z.includes(c.src)),
  can: (c, a) => !!FX_ACTIONS.SUMMON_THIS.zone(c) && (a.free ? canPlaceFree(c.p, c.src) : canPlaceN(c.p, c.src, FX_ACTIONS.SUMMON_THIS.costN(c, a))),
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.SUMMON_THIS.can(c, a)) return;
    const z = FX_ACTIONS.SUMMON_THIS.zone(c), t = z !== c.p.hand, costN = FX_ACTIONS.SUMMON_THIS.costN(c, a); if (t) { removeFrom(z, c.src); c.p.hand.push(c.src); }
    if (a.free ? await summonFree(c.p, c.src) : await summonPaid(c.p, c.src, { costN })) c.ctx.did = true; else if (t) { removeFrom(c.p.hand, c.src); z.push(c.src); }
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

/* UNAFFECTED from.kind (v673): only this kind of effect is stopped ("can't be destroyed / returned / exhausted by opposing red effects", "their cores can't be moved by opposing purple effects").
   FX_CUR.act is the action that is resolving. */
const FROM_KINDS = { destroy: /DESTROY/, return: /BOUNCE|RETURN|ALL_TO_HAND|TO_DECKTOP/, exhaust: /EXHAUST/, cores: /CORE|BUT_ONE_TO_RESERVE/ };
let KIND_ONLY = null;
const fromKind = f => KIND_ONLY ? f.kind === KIND_ONLY : !f.kind || (!!FX_CUR && !!FX_CUR.act && FROM_KINDS[f.kind].test(FX_CUR.act));
/* the same guard where a Spirit is destroyed by an effect that is no Destruction action (0 BP after BP-N): asked by removeSpirit */
function kindSafe(p, s, kind) {
  if (!FX_CUR || !FX_CUR.src || !FX_CUR.p || FX_CUR.p === p) return false;
  KIND_ONLY = kind; try { return unaffectedBy(p, s, FX_CUR.src, (e, h) => !!e.from && !!e.from.kind && !pierced(p, h)); } finally { KIND_ONLY = null; }
}
/* SUMMON_HAND from: a pre-advent card may lie under any of your Spirits */
const UNDER_FROM = { handSoulUnder: 'Hand/Soul State/pre-advent cards', anyUnder: 'pre-advent cards', soulOrUnder: 'Soul State/pre-advent cards' };
const underZone = (p, from) => p.spirits.flatMap(s => s.under || []).concat(from === 'anyUnder' ? [] : p.soulState, from === 'handSoulUnder' ? p.hand : []);
/* PEEK_OPP_BURST {}: "look at the contents of an opposing Burst"; the condition peekedOdd reads its Cost */
FX_ACTIONS.PEEK_OPP_BURST = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'look at the opposing Burst', can: c => !!c.opp.burst && !c.opp.burst.mirage && !burstSetSafe(c.opp),
  run: async c => {
    c.ctx.peekCost = null; if (!FX_ACTIONS.PEEK_OPP_BURST.can(c)) { c.ctx.did = false; return; }
    const b = c.opp.burst; c.ctx.peekCost = CARDS[b.id].cost;
    if (!c.p.cpu) await ask({ title: `✨ ${esc(_nm(c))}`, peek: true, html: `The opposing Burst is <b>${esc(CARDS[b.id].name)}</b> (Cost ${CARDS[b.id].cost}).`, cards: cardIds([b]), buttons: [{ label: 'OK', cls: 'primary', value: true }] }, c.p.key);
    log(`${_nm(c)}: ${who(c.p)} ${c.p.cpu ? 'looks' : 'look'} at the opposing Burst.`); c.ctx.did = true;
  } };
/* BOUNCE_BRAVE {}: "return a Brave of an opposing Brave Spirit to the Hand" */
FX_ACTIONS.BOUNCE_BRAVE = { chk: a => Object.keys(a).every(k => ['do', 'if', 'may'].includes(k)), txt: () => 'return a Brave of an opposing Brave Spirit to the Hand',
  cands: c => c.opp.spirits.filter(t => openBraves(c.opp, t, c).length && CARDS[t.id].type === 'Spirit' && !fxImmune(c.opp, t, c) && !flagActive(c.opp, 'NO_RETURN', t)), can: c => FX_ACTIONS.BOUNCE_BRAVE.cands(c).length > 0,
  run: async c => {
    const L = FX_ACTIONS.BOUNCE_BRAVE.cands(c); c.ctx.did = false; if (!L.length) return;
    const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the opposing Brave Spirit whose Brave returns to the Hand (glowing).`);
    if (!t || !t.brave) return;
    const b = await pickBrave(c, t); for (const h of braveHosts(c.opp, b)) dropBrave(h, b);
    c.opp.hand.push(b); allyLeaves(c.opp, b, true, true, true); handUp(c.opp, 1); c.ctx.did = true; log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[b.id].name} returns to the Hand.`); checkDepletion(c.opp); io.view({ type: 'board' });
  } };
/* OPP_HAND_DISCARD_LOOK match: "look at the entire opposing Hand and discard a <match> card from among them" */
{ const X = FX_ACTIONS.OPP_HAND_DISCARD_LOOK, chk = X.chk, txt = X.txt;
  X.chk = a => (a.match == null || hasMatch(a.match)) && chk(Object.fromEntries(Object.entries(a).filter(([k]) => k !== 'match'))); X.txt = a => a.match ? txt(a).replace(/cards? from/, m => 'matching ' + m) : txt(a); }
/* REVEAL_PICK nPer {per, max}: "for each <per>, reveal a card from your decktop (up to N)" */
{ const X = FX_ACTIONS.REVEAL_PICK, chk = X.chk, run = X.run, can = X.can, num = (c, a) => Math.min(a.nPer.max, perCount(c.p, a.nPer.per, c.opp, c.ctx)), rest = a => { const q = Object.assign({}, a); delete q.nPer; return q; };
  X.chk = a => a.nPer ? perOk(a.nPer.per) && Number.isInteger(a.nPer.max) && a.nPer.max <= 10 && chk(rest(a)) : chk(a);
  X.can = (c, a) => a.nPer ? num(c, a) > 0 && (!can || can(c, Object.assign(rest(a), { n: num(c, a) }))) : !can || can(c, a);
  X.run = async (c, a) => { if (!a.nPer) return run(c, a); const n = num(c, a); if (!n) { c.ctx.did = false; return; } return run(c, Object.assign(rest(a), { n })); }; }
/* LV_COMPARE {turn?}: "when the battle resolves, compare the LVs instead of the BPs" (this battle, or every battle of this turn) */
const lvCompare = () => !!G.lvBattle && (G.lvBattle.turn === G.turnNo || (G.lvBattle.b != null && G.lvBattle.b === G.battleNo));
FX_ACTIONS.LV_COMPARE = { chk: a => (a.turn == null || a.turn === true) && Object.keys(a).every(k => ['do', 'if', 'turn'].includes(k)), txt: a => `${a.turn ? 'during this turn' : 'when this battle resolves'}, compare LVs instead of BP; the Spirit with the lower or the same level is destroyed`,
  can: (c, a) => !!a.turn || !!G.attacker, run: async (c, a) => { G.lvBattle = a.turn ? { turn: G.turnNo } : { b: G.battleNo || 0 }; c.ctx.did = true; log(`${_nm(c)}: LVs are compared instead of BP.`); } };
/* ONCE {key, then: [actions]}: "... and, once per turn, <then>" inside one effect (counted per card on the Field) */
FX_ACTIONS.ONCE = { chk: a => typeof a.key === 'string' && !!a.key && (a.sameName == null || a.sameName === true) && Array.isArray(a.then) && !parseActionList(a.then).error && Object.keys(a).every(k => ['do', 'if', 'key', 'then', 'sameName'].includes(k)), txt: a => 'once per turn, ' + a.then.map(x => FX_ACTIONS[x.do].txt(x)).join(', then '),
  bag: (c, a) => a.sameName ? (c.p.onceNames = c.p.onceNames || {}) : (c.src.fxUsed = c.src.fxUsed || {}), key: (c, a) => 'once-' + a.key + (a.sameName ? '-' + nameOf(c.src) : ''),      // sameName: "Once per Turn: Same Name"
  can: (c, a) => FX_ACTIONS.ONCE.bag(c, a)[FX_ACTIONS.ONCE.key(c, a)] !== G.turnNo,
  run: async (c, a) => {
    if (!FX_ACTIONS.ONCE.can(c, a)) { c.ctx.did = false; return; }
    FX_ACTIONS.ONCE.bag(c, a)[FX_ACTIONS.ONCE.key(c, a)] = G.turnNo; let last = true, any = false;
    for (const x of a.then) { if (G.over) return; c.ctx.prev = last; if (x.if && !fxIf(c.p, c.opp, x.if, c.ctx)) { last = false; continue; } last = await subAct(c, x); if (last) any = true; }
    if (!any) delete FX_ACTIONS.ONCE.bag(c, a)[FX_ACTIONS.ONCE.key(c, a)];      // declined or impossible: not used
    c.ctx.did = any;
  } };
/* STATIC MILL_OPP_PLUS {n, crush: true}: "the number of cards discarded by your Crush gets +n" */
const crushPlus = p => { const seen = new Set(); let n = 0; for (const f of fieldList(p)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'MILL_OPP_PLUS' && e.crush && !(e.noStack && seen.has(nameOf(f))) && (!e.lv || e.lv.includes(lvNo(f))) && fxIf(p, G.p[other(p.key)], e.if, { selfInst: f })) { seen.add(nameOf(f)); n += e.n || 1; } return n; };
/* REVEALED_TO_HAND: "when this card is revealed from the deck, you can add it to the Hand" (trigger REVEALED) */
FX_ACTIONS.REVEALED_TO_HAND = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'add this card to the Hand', can: c => c.p.revealed.includes(c.src),
  run: async c => { c.ctx.did = removeFrom(c.p.revealed, c.src); if (!c.ctx.did) return; c.p.hand.push(c.src); handUp(c.p, 1); log(`${_nm(c)} is added to the Hand.`); } };
/* MAGIC_TO_HAND: "you can return this card to the Hand" at the end of a Magic (castMagic reads toHand) */
FX_ACTIONS.MAGIC_TO_HAND = { chk: a => Object.keys(a).every(k => ['do', 'if', 'may'].includes(k)), txt: () => 'return this card to the Hand', can: () => true, run: async c => { c.src.toHand = true; c.ctx.did = true; } };
/* LIFE_LOCK_BATTLE: "during this battle, your Life can't be reduced" (attacks: a symbol shield from 0 symbols; opposing effects: lifeGuardFx) */
FX_ACTIONS.LIFE_LOCK_BATTLE = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => "during this battle, your Life can't be reduced", can: () => true,
  run: async c => { c.p.symShield = { turn: G.turnNo, b: G.battleNo || 0, ge: 0, all: true }; c.ctx.did = true; log(`${_nm(c)}: ${poss(c.p)} Life can't be reduced in this battle.`); } };
/* magic.once: true = the card once per turn; 'MAIN' = only its main effect is limited; 'EACH' = main and flash are counted apart ("(Once per Turn: Same Name)" printed on both) */
const magicOnceKey = (card, ctx) => 'magic:' + card.name + (card.magic.once === 'EACH' ? (ctx === 'flash' ? ':flash' : ':main') : '');

/* ---- v673 Show Up (ショーアップ), wiki page "Show Up", official Q&A of BSC40 / BSC46 ----
   ACTIVATE with timing ['ATTACK'], action SHOW_UP {match}: in your Attack Step, outside a battle, a Spirit that could attack now returns to the Hand instead of attacking; one card from the Hand that matches is
   shown first, then summoned without paying the cost. No attack happens, so attack effects stay silent.
   STATIC SHOW_UP_ALSO {match, by?, from?: 'hand'|'trash'|'burst', then?}: "<match> can also be the target of this Spirit's (by: of your <by> Spirits') Show Up"; `then` runs when that card is the target.
   STATIC SHOW_UP_STAY {by, once?, soul?}: "it activates as if the Spirit returned to the Hand" (it stays); soul = this card's Soul Core goes to the Trash. STATIC SHOW_UP_TWO {by}: two targets instead of one.
   Trigger SHOWED_UP (subject = the summoned card); conditions viaShowUp / subjViaShowUp. */
for (const [t, x] of Object.entries({ LIFE_GUARD: 'When your Life would go down', FLASH_RESOLVED: 'When a Flash effect resolved', NEXUS_SOUL: 'When the Soul Core is on this Nexus', NEXUS_DOWN: 'When a Nexus is deployed', STATIC: 'Always', END_MAIN: 'End of the Main Step', OWN_RETURNED: 'When your card returned' })) if (!FX_TRIGGER_TEXT[t]) FX_TRIGGER_TEXT[t] = x;      // the log and the prompts said [undefined]
FX_TRIGGERS.push('SHOWED_UP'); FX_TRIGGER_TEXT.SHOWED_UP = 'When you use Show Up'; STATIC_FLAGS.push('SHOW_UP_ALSO', 'SHOW_UP_STAY', 'SHOW_UP_TWO');
const STATIC_PARSE = {
  OPP_DESTROY_NO_FX: (e, o) => { if (e.bySrc == null) return null; if (!hasMatch(e.bySrc) || (e.byField != null && e.byField !== true)) return '"bySrc" must be a match, "byField" true'; o.bySrc = e.bySrc; if (e.byField) o.byField = true; return null; },
  NO_RETURN: (e, o) => { if (e.returnBy == null) return null; if (!Array.isArray(e.returnBy) || !e.returnBy.length || !e.returnBy.every(x => ['Spirit', 'Ultimate', 'Brave', 'Nexus', 'Magic'].includes(x))) return '"returnBy" is a list of card types'; o.returnBy = e.returnBy; return null; },
  FX_PIERCE: (e, o) => { if (!Array.isArray(e.kind) || !e.kind.length || !e.kind.every(x => x in PIERCE_KIND)) return '"kind" is a list of ' + Object.keys(PIERCE_KIND).join(', '); if (!pierceBy(e.by)) return '"by" is heavy, ultra, armor, all or a match'; if (e.to === 'own' && !hasMatch(e.match)) return '"to":"own" needs a "match"';
    o.kind = e.kind; o.by = e.by; o.to = e.to === 'own' ? 'own' : 'self'; if (e.match) o.match = e.match; },
  NO_BLOCK_BY: (e, o) => { const r = noBlockSpec(e); if (r) return r; if (!hasMatch(e.match)) return 'needs a "match"'; o.match = e.match; if (e.any === true) o.any = true; if (e.bpTop === true) o.bpTop = true; if (e.lvIn) o.lvIn = e.lvIn; if (e.onlyLv) o.onlyLv = e.onlyLv; },
  LIFE_SAFE_CORES: (e, o) => { if (e.costLe != null) { if (!Number.isInteger(e.costLe) || e.costLe < 0 || e.costLe > 20) return '"costLe" must be 0-20'; o.costLe = e.costLe; if (e.both === true) o.both = true; return; } if (!Number.isInteger(e.coresGe) || e.coresGe < 1 || e.coresGe > 9) return '"coresGe" must be 1-9'; o.coresGe = e.coresGe; },
  SHOW_UP_ALSO: (e, o) => {
    if (!hasMatch(e.match)) return 'needs a "match"';
    if (e.by != null && !hasMatch(e.by)) return '"by" is a match'; if (e.from != null && !['hand', 'trash', 'burst'].includes(e.from)) return '"from" is hand, trash or burst';
    if (e.then != null) { const r = Array.isArray(e.then) ? parseActionList(e.then) : { error: '"then" is a list' }; if (r.error) return r.error; o.then = e.then; }
    o.match = e.match; if (e.by) o.by = e.by; if (e.from) o.from = e.from; return null; },
  SHOW_UP_STAY: (e, o) => { if (!hasMatch(e.by)) return 'needs "by"'; o.by = e.by; if (e.once === true) o.once = true; if (e.soul === true) o.soul = true; return null; },
  SHOW_UP_TWO: (e, o) => { if (!hasMatch(e.by)) return 'needs "by"'; o.by = e.by; return null; },
};
const showUpStatics = (c, flag) => fieldList(c.p).flatMap(src => fxEntries(src).filter(({ e }) => e.trigger === 'STATIC' && e.flag === flag && (!e.lv || e.lv.includes(lvNo(src))) && (e.by ? fxMatch(CARDS[c.src.id], e.by, c.src) : src === c.src) && fxIf(c.p, c.opp, e.if, { selfInst: src })).map(({ e, idx }) => ({ src, e, idx })));
const showUpReady = c => !!G && G.step === 5 && G.turnNo > 1 && G.active === c.p.key && !attackStepOver() && c.p.spirits.includes(c.src) && !c.src.exhausted && !cantAttack(c.p, c.src) && abTaxOK(c.p, c.src);
/** the cards this Show Up can summon: [{t, from, then, src}] */
function showUpCards(c, a) {
  const p = c.p, room = coresAvailable(p) - freeTotal(c.src) + totalCores(c.src), out = [];
  const ways = showUpStatics(c, 'SHOW_UP_ALSO').map(({ src, e }) => ({ match: e.match, from: e.from || 'hand', then: e.then, src })).concat([{ match: a.match, from: 'hand', then: null, src: c.src }]).sort((x, y) => (y.then ? 1 : 0) - (x.then ? 1 : 0));
  for (const w of ways) for (const t of w.from === 'trash' ? p.trash.filter(x => !trashLocked(x)) : w.from === 'burst' ? (p.burst ? [p.burst] : []) : p.hand)
    if (!out.some(x => x.t === t) && isSpiritForm(CARDS[t.id]) && fxMatch(CARDS[t.id], w.match, t) && summonOK(p, CARDS[t.id]) && minCores(CARDS[t.id], p) <= room) out.push({ t, from: w.from, then: w.then, src: w.src });
  return out;
}
FX_ACTIONS.SHOW_UP = { chk: a => hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'match'].includes(k)), txt: () => 'Show Up: instead of attacking, return this Spirit to the Hand and summon a target card from the Hand without paying the cost',
  can: (c, a) => showUpReady(c) && showUpCards(c, a).length > 0,
  run: async (c, a) => {
    c.ctx.did = false; if (!showUpReady(c)) return;
    const p = c.p, f = c.src, L = showUpCards(c, a), got = [], max = showUpStatics(c, 'SHOW_UP_TWO').length ? 2 : 1;
    while (got.length < max) {
      const M = L.filter(x => !got.includes(x)); if (!M.length) break;
      const t = p.cpu ? M.slice().sort((x, y) => CARDS[y.t.id].cost - CARDS[x.t.id].cost)[0].t : await chooseCard(c, M.map(x => x.t), `✨ Show Up`, 'Choose the card to summon without paying the cost.', true);
      const w = M.find(x => x.t === t); if (!w) break; got.push(w);
    }
    if (!got.length) return;
    let stay = null;
    for (const s of showUpStatics(c, 'SHOW_UP_STAY')) {
      if ((s.e.once && usedThisTurn(p, s.src, s.idx, s.e)) || (s.e.soul && !s.src.soul)) continue;
      if (minCores(CARDS[got[0].t.id], p) > coresAvailable(p)) continue;
      if (p.cpu || (await ask({ title: `✨ ${CARDS[s.src.id].name}`, html: `${s.e.soul ? 'Send its Soul Core to the Trash and leave' : 'Leave'} ${esc(CARDS[f.id].name)} on the Field as if it returned to the Hand?`, buttons: [{ label: 'Yes', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key))) { stay = s; break; }
    }
    if (stay) { if (stay.e.once) markUsed(p, stay.src, stay.idx, stay.e); if (stay.e.soul) { stay.src.soul = false; p.trashCores.soul = true; checkDepletion(p); } log(`${CARDS[f.id].name} stays on the Field (${CARDS[stay.src.id].name}).`); }
    for (const w of got) if (w.then) for (const x of w.then) if (!G.over && fxIf(p, c.opp, x.if, c.ctx) && !(await maySkip({ p, opp: c.opp, src: w.src, ctx: {} }, x))) await FX_ACTIONS[x.do].run({ p, opp: c.opp, src: w.src, ctx: {} }, x);
    log(`${CARDS[f.id].name}: Show Up!`);
    if (!stay) { bounceCard(p, f, 'hand'); checkDepletion(p); handUp(p, 1); }
    for (const w of got) {
      if (w.from === 'burst') { p.burst = null; p.hand.push(w.t); }
      if (!canPlaceFree(p, w.t)) continue;
      if (await summonFree(p, w.t, { showBy: f.id })) c.ctx.did = true;
      if (G.over) return;
    }
    if (c.ctx.did) await fireFx(p, 'SHOWED_UP', null, { subject: got[0].t });
  } };
/** CPU: the Show Up that brings a card of a higher cost than the Spirit it takes back (the costs only rise, so it ends) */
function cpuShowUp(p) {
  for (const f of p.spirits) for (const { idx, e } of activatable(p, f, 'ATTACK')) { const a = e.actions.find(x => x.do === 'SHOW_UP'); if (a && showUpCards({ p, opp: G.p[other(p.key)], src: f, ctx: {} }, a).some(x => CARDS[x.t.id].cost > CARDS[f.id].cost)) return { f, idx }; }
  return null;
}

/* v673 small actions for BS60+ cards. SELF_CORES_TO_TRASH {n}: "by sending n cores of this card to the Trash". SUBJECT_BOOST {n, symbols, unblockable}: the summoned card gets +n BP and its symbols are fixed this turn.
   TRASH_SOUL_TO_HAND {match}: a card from the Trash or the Soul State returns to the Hand. EXHAUST_EACH_LV: one opposing Spirit of each level. OPP_CORES_PER_TRASH {match, per}: a core per `per` matching cards in your Trash, from one card. */
Object.assign(FX_ACTIONS, {
  SELF_CORES_TO_TRASH: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && Object.keys(a).every(k => ['do', 'if', 'n'].includes(k)), txt: a => `send ${a.n} core(s) from this card to the Trash`, can: (c, a) => fieldList(c.p).includes(c.src) && totalCores(c.src) >= a.n,
    run: async (c, a) => { c.ctx.did = false; if (!fieldList(c.p).includes(c.src) || totalCores(c.src) < a.n) return; for (let k = 0; k < a.n; k++) if (c.src.cores > 0) { c.src.cores--; c.p.trashCores.n++; } else { c.src.soul = false; c.p.trashCores.soul = true; } log(`${_pn(c)}: ${a.n} core(s) go to the Trash.`); checkDepletion(c.p); io.view({ type: 'board' }); c.ctx.did = true; } },
  SUBJECT_BOOST: { chk: a => (a.n == null || (Number.isInteger(a.n) && a.n >= 1000)) && (a.symbols == null || [1, 2, 3].includes(a.symbols)) && (a.unblockable == null || a.unblockable === true) && Object.keys(a).every(k => ['do', 'if', 'may', 'n', 'symbols', 'unblockable'].includes(k)), txt: a => `it gets ${a.n ? '+' + a.n + ' BP' : ''}${a.symbols ? ' and has ' + a.symbols + ' symbols' : ''}${a.unblockable ? " and can't be blocked by Spirits" : ''} during this turn`, can: c => !!c.ctx.subject,
    run: async (c, a) => { const t = c.ctx.subject; if (!t || !c.p.spirits.includes(t)) { c.ctx.did = false; return; } if (a.n) t.bpMod += a.n; if (a.symbols) t.symSet = { turn: G.turnNo, battle: 0, n: a.symbols }; if (a.unblockable) t.noBlockTurnBp = { turn: G.turnNo, bpLe: 1e9, noUlt: true }; log(`${_pn(c)}: ${CARDS[t.id].name}${a.n ? ' gets +' + a.n + ' BP' : ''}${a.symbols ? ' and has ' + a.symbols + ' symbols' : ''}${a.unblockable ? " can't be blocked by opposing Spirits" : ''} during this turn.`); io.view({ type: 'board' }); } },
  TRASH_SOUL_TO_HAND: { chk: a => hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'may', 'match'].includes(k)), txt: () => 'return a matching card from your Trash or Soul State to your Hand', cands: (c, a) => c.p.trash.concat(c.p.soulState || []).filter(x => fxMatch(CARDS[x.id], a.match, x) && !(c.p.trash.includes(x) && trashSafe(x, c))), can: (c, a) => FX_ACTIONS.TRASH_SOUL_TO_HAND.cands(c, a).length > 0,
    run: async (c, a) => { const t = await chooseCard(c, FX_ACTIONS.TRASH_SOUL_TO_HAND.cands(c, a), `✨ ${_pn(c)}`, 'Return a card to your Hand.', false); if (!t) { c.ctx.did = false; return; } removeFrom(c.p.trash.includes(t) ? c.p.trash : c.p.soulState, t); t.inSoulState = false; c.p.hand.push(t); log(`${_pn(c)}: ${CARDS[t.id].name} returns to the Hand.`); handUp(c.p, 1); io.view({ type: 'board' }); } },
  EXHAUST_EACH_LV: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'exhaust an opposing Spirit of each level', can: c => c.opp.spirits.some(s => CARDS[s.id].type === 'Spirit' && !s.exhausted && !fxImmune(c.opp, s, c)),
    run: async c => { const T = []; for (const lv of [1, 2, 3, 4]) { const L = c.opp.spirits.filter(s => CARDS[s.id].type === 'Spirit' && lvNo(s) === lv && !s.exhausted && !fxImmune(c.opp, s, c)); if (!L.length) continue; const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap a LV${lv} Spirit to exhaust (glowing).`); if (!t) continue; t.exhausted = true; T.push(t); log(`${_nm(c)}: ${poss(c.opp)} ${CARDS[t.id].name} is exhausted.`); } c.ctx.did = T.length > 0; c.ctx.exhN = T.length; c.ctx.exhT = T; if (T.length) await exhaustedFx(c.p, c.src, T); } },
  OPP_CORES_PER_TRASH: { chk: a => hasMatch(a.match) && Number.isInteger(a.per) && a.per >= 1 && a.per <= 10 && Object.keys(a).every(k => ['do', 'if', 'match', 'per', 'side', 'spirit'].includes(k) && (a.side == null || a.side === 'opp') && (a.spirit == null || a.spirit === true)), txt: a => `send a core for every ${a.per} matching cards in ${a.side ? 'the opposing' : 'your'} Trash from an opposing Spirit/Ultimate to the Reserve`, can: (c, a) => c.opp.spirits.some(s => !a.spirit || !isUlt(s)) && (a.side ? c.opp : c.p).trash.filter(x => fxMatch(CARDS[x.id], a.match, x)).length >= a.per,
    run: async (c, a) => { const n = Math.floor((a.side ? c.opp : c.p).trash.filter(x => fxMatch(CARDS[x.id], a.match, x)).length / a.per); if (!n) { c.ctx.did = false; return; } await FX_ACTIONS.OPP_CORES_TO_RESERVE.run(c, { targets: 1, each: n, ...(a.spirit ? { match: { type: 'Spirit' } } : {}) }); } },
});
/* DISCARD_THIS_MIRAGE: "you can discard this Mirage" (cost of its own Flash). TRASH_CORE_TO_COUNT: a core (not the Soul Core) from the Trash goes to the Count Area: Counters +1.
   OPP_NO_END_ATTACK_TURN: during this turn the opponent can't end the Attack Step via effects */
Object.assign(FX_ACTIONS, {
  DISCARD_THIS_MIRAGE: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'discard this set Mirage', can: c => c.p.mirage === c.src && !!c.src.mirage,
    run: async c => { if (!FX_ACTIONS.DISCARD_THIS_MIRAGE.can(c)) { c.ctx.did = false; return; } c.p.mirage = null; c.src.mirage = false; c.p.trash.push(c.src); c.ctx.did = true; log(`${_pn(c)}: the set Mirage is discarded.`); io.view({ type: 'board' }); } },
  TRASH_CORE_TO_COUNT: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'put a core (not the Soul Core) from your Trash into the Count Area', can: c => c.p.trashCores.n > 0,
    run: async c => { if (c.p.trashCores.n < 1) { c.ctx.did = false; return; } c.p.trashCores.n--; await FX_ACTIONS.COUNTER.run(c, { n: 1 }); } },
  OPP_NO_END_ATTACK_TURN: { chk: a => (a.battle == null || a.battle === true) && Object.keys(a).every(k => ['do', 'if', 'battle'].includes(k)), txt: a => `during this ${a.battle ? 'battle' : 'turn'}, the opponent can't end the Attack Step via effects`, can: (c, a) => !a || !a.battle || !!G.attacker,
    run: async (c, a) => { if (a.battle) c.p.noEndBattle = G.battleNo; else c.p.noEndTurn = G.turnNo; c.ctx.did = true; log(`${_pn(c)}: the opponent can't end the Attack Step via effects this ${a.battle ? 'battle' : 'turn'}.`); } },
  /* NO_BURST_TURN: "during this turn, the opponent can't activate Burst effects" */
  NO_BURST_TURN: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => "during this turn, the opponent can't activate Burst effects", can: () => true,
    run: async c => { c.opp.noBurstTurn = G.turnNo; c.ctx.did = true; log(`${_pn(c)}: ${poss(c.opp)} Burst effects can't be activated this turn.`); } },
  /* REVEAL_OPP_TOP: "you can reveal a card from the opposing decktop ... return it to the deckbottom"; the next actions read its cost with if {pickedCostIn} (odd / even) */
  REVEAL_OPP_TOP: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'reveal a card from the opposing decktop, then return it to the deckbottom', can: c => c.opp.deck.length > 0,
    run: async c => { const t = c.opp.deck.shift(); c.ctx.did = !!t; c.ctx.picked = t || null; if (!t) return; c.opp.deck.push(t); log(`${_pn(c)} reveals ${CARDS[t.id].name} (cost ${CARDS[t.id].cost || 0}) from ${poss(c.opp)} decktop; it returns to the deckbottom.`); io.view({ type: 'board' }); } },
  /* COUNTER_PAY {n}: "by -N your counters" (the cost of a BY); the counters go to the Void */
  COUNTER_PAY: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && Object.keys(a).every(k => ['do', 'if', 'n'].includes(k)), txt: a => `counter -${a.n}`, can: (c, a) => c.p.count >= a.n,
    run: async (c, a) => { c.ctx.did = c.p.count >= a.n; if (!c.ctx.did) return; c.p.count -= a.n; c.p.void += a.n; log(`${_pn(c)}: ${poss(c.p)} counter -${a.n}.`); io.view({ type: 'board' }); } },
});
/* STATIC LIFE_SAFE_CORES {coresGe}: "your Life can't be reduced by the attacks of opposing Spirits/Ultimates with N or more cores on them" (as long as the card is on the Field at that level) */
STATIC_FLAGS.push('LIFE_SAFE_CORES', 'REMAIN_DISCARD', 'REMAIN_RESERVE');
/* {costLe, both?}: the same for attacks of Cost N or less Spirits/Ultimates; both: neither player's Life (BSC45-055) */
const lifeSafeCores = (D, att) => [D, G.p[other(D.key)]].some(q => fieldList(q).some(s => flagActive(q, 'LIFE_SAFE_CORES', s, e => (q === D || !!e.both) && (e.costLe != null ? ccost(CARDS[att.id], att) <= e.costLe : totalCores(att) >= e.coresGe))));
/* keyword '~X' in a match: "with "X"-named effects" (効果名に「X」を含む): Ultra Holy Life and Great Crush are not Holy Life / Crush, but their names contain them. "High Speed" is also printed as "... Swift". */
/** @type {Record<string, any>} */
const FX_NAMED_RE = {};
const fxNamed = (card, w) => cardHasKeyword(card, w) || (w === 'High Speed' && card.highSpeed === true)
  || (FX_NAMED_RE[w] || (FX_NAMED_RE[w] = new RegExp("(?:^|\\n|[\\])}-] ?|\\{\\{)(?:[A-Z][\\w'-]* )*(?:[A-Z]\\w*-)?" + (w === 'High Speed' ? '(?:High Speed|Swift)' : w.replace(/[^A-Za-z ]/g, '')) + '(?:(?: -)? [A-Z]\\w*)*\\s*(?:\\(|\\||\\}\\}|\\n|$|:)'))).test(card.desc || card.text || '');
/* "your <match> Spirits can't be blocked by opposing LV<lvIn> Spirits" / "can only be blocked by opposing LV<onlyLv> Spirits" (then an Ultimate can't block either):
   action NO_BLOCK_TURN {match, lvIn | onlyLv, all?}: during this turn, one Spirit you choose or (all) every one, also those summoned later; STATIC NO_BLOCK_BY {match, lvIn | onlyLv}: while the card is on the Field. */
const noBlockSpec = a => { if (a.bpTop === true || a.any === true || a.diffCost === true) return a.lvIn || a.onlyLv ? '"any" goes without levels' : ''; const L = a.lvIn || a.onlyLv; return !!a.lvIn === !!a.onlyLv || !Array.isArray(L) || !L.length || !L.every(n => Number.isInteger(n) && n >= 1 && n <= 5) ? 'needs "lvIn" or "onlyLv": a list of levels' : ''; };
STATIC_FLAGS.push('NO_BLOCK_BY');
const noBlockHit = (q, s, att) => q.any ? true : q.diffCost ? ccost(CARDS[s.id], s) !== ccost(CARDS[att.id], att) : q.bpTop ? !isUlt(s) && G.p[G.p.player.spirits.includes(s) ? 'player' : 'opponent'].spirits.every(x => isUlt(x) || bpOf(x) <= bpOf(s)) : q.onlyLv ? isUlt(s) || !q.onlyLv.includes(lvNo(s)) : !isUlt(s) && q.lvIn.includes(lvNo(s));
const noBlockLv = (A, att, s) => (A.noBlockTurn || []).some(q => q.turn === G.turnNo && (q.uid != null ? q.uid === att.uid : !isUlt(att) && (!q.match || fxMatch(CARDS[att.id], q.match, att))) && noBlockHit(q, s, att))
  || fieldList(A).concat(A.mirage && A.mirage.mirage ? [A.mirage] : []).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'NO_BLOCK_BY' && (e.zone === 'mirage') === (f === A.mirage) && (!e.lv || e.lv.includes(lvNo(f))) && (!e.oc || ocActive(f)) && !isUlt(att) && fxMatch(CARDS[att.id], e.match, att) && fxIf(A, G.p[other(A.key)], e.if || {}, { selfInst: f }) && noBlockHit(e, s, att)));
Object.assign(FX_ACTIONS, {
  NO_BLOCK_TURN: { chk: a => !noBlockSpec(a) && (a.match == null || hasMatch(a.match)) && (a.all == null || a.all === true) && Object.keys(a).every(k => ['do', 'if', 'match', 'lvIn', 'onlyLv', 'all', 'diffCost'].includes(k)),
    txt: a => `during this turn, ${a.all ? 'all your matching Spirits' : 'one of your matching Spirits'} ${a.diffCost ? "can't be blocked by opposing Spirits/Ultimates with a different cost" : a.onlyLv ? 'can only be blocked by opposing LV' + a.onlyLv.join('/') + ' Spirits' : "can't be blocked by opposing LV" + a.lvIn.join('/') + ' Spirits'}`,
    can: (c, a) => a.all || ownTargetCands(c, { match: a.match }).some(s => !isUlt(s)),
    run: async (c, a) => {
      const q = { turn: G.turnNo, lvIn: a.lvIn, onlyLv: a.onlyLv, diffCost: a.diffCost, match: a.match, uid: null };
      if (!a.all) { const L = ownTargetCands(c, { match: a.match }).filter(s => !isUlt(s)), t = L.length < 2 ? L[0] : c.p.cpu ? L.slice().sort((x, y) => (+!!x.exhausted - +!!y.exhausted) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(_nm(c))}</b><br>Tap the Spirit that gets it (glowing).`); if (!t) { c.ctx.did = false; return; } q.uid = t.uid; }
      c.p.noBlockTurn = (c.p.noBlockTurn || []).filter(x => x.turn === G.turnNo).concat(q); c.ctx.did = true; log(`${_pn(c)}: ${FX_ACTIONS.NO_BLOCK_TURN.txt(a)}.`);
    } },
  /* SUBJECT_COST_BATTLE {n}: "during this battle, that Spirit becomes Cost N" */
  SUBJECT_COST_BATTLE: { chk: a => Number.isInteger(a.n) && a.n >= 0 && a.n <= 12 && Object.keys(a).every(k => ['do', 'if', 'n'].includes(k)), txt: a => `during this battle, that Spirit becomes Cost ${a.n}`, can: c => !!(c.ctx.attacker || c.ctx.subject),
    run: async (c, a) => { const t = c.ctx.attacker || c.ctx.subject; t.costB = { b: G.battleNo, n: a.n }; c.ctx.did = true; log(`${_pn(c)}: ${CARDS[t.id].name} becomes Cost ${a.n} during this battle.`); } },
});
/* is this Nexus of the other player without effects now? q = the locking player: OPP_FX_LOCK this turn, NEXUS_LOCK costLe, NEXUS_LOCK battle (every LV1 Nexus while this battle lasts; `not`: those unaffected by the effect) */
let nxLockBusy = false;
function nexusLocked(q, f) {
  if (q.nexusOff && q.nexusOff.t === G.turnNo && q.nexusOff.uids.includes(f.uid)) return true;      // NEXUS_OFF
  if (q.fxLockTurn === G.turnNo || (q.nexusLockLe != null && CARDS[f.id].cost <= q.nexusLockLe)) return true;
  const L = q.nexusLockB; if (!L || nxLockBusy || L.b !== G.battleNo || !G.attacker || L.not.includes(f.uid)) return false;
  if (L.gw) return isGW(f);
  nxLockBusy = true; try { return lvNo(f) === 1; } finally { nxLockBusy = false; }
}

/** the Field and the set Mirage; mirZoneOK: a "During Set" static counts only there, the others only on the Field */
const withMirage = p => p.mirage && p.mirage.mirage ? fieldList(p).concat([p.mirage]) : fieldList(p), mirZoneOK = (p, src, e) => (e.zone === 'mirage') === (src === p.mirage);
const burstLocked = owner => { if (!G) return false; const opp = G.p[other(owner.key)];
  for (const src of withMirage(opp)) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) { if (e.trigger !== 'STATIC' || e.flag !== 'NO_OPP_BURST' || !mirZoneOK(opp, src, e) || (e.burstType && !(owner.burst && CARDS[owner.burst.id].type === e.burstType)) || (e.lv && !e.lv.includes(L)) || !fxIf(opp, owner, e.if, { selfInst: src, srcInst: src })) continue;
      if (e.mode === 'step') return true;
      const subj = f => f && fxMatch(CARDS[f.id], e.match, f) && fieldList(opp).includes(f);
      if (subj(G.attacker) || (e.mode === 'battling' && subj(G.blocker))) return true; } }
  return false; };

/* targets of ATTACK_SPIRIT_ALLY (02y); ignoreImmune: "this can't be prevented by opposing effects" */
const allyAtkT = (c, a) => G.attacker ? c.opp.spirits.filter(t => (a.kind !== 'spirit' || CARDS[t.id].type !== 'Ultimate') && (a.ignoreImmune === true || !fxImmune(c.opp, t))) : [];
/* COST_PLUS_TURN {n, match}: "during this turn, all your <match> Spirits/Ultimates get cost +n" (those that come later too); read by ccost (02z) */
function costPlusTurn(card, inst) {
  let n = 0;
  for (const p of [G.p.player, G.p.opponent]) if (p.costUpT && p.costUpT.length && p.spirits.includes(inst)) for (const q of p.costUpT) if (q.turn === G.turnNo && fxMatch(card, q.match, inst)) n += q.n;
  return n;
}
Object.assign(FX_ACTIONS, {
  COST_PLUS_TURN: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'n', 'match'].includes(k)),
    txt: a => `during this turn, all your ${_matchTxt(a.match)}cards on the Field get cost +${a.n}`, can: () => true,
    run: async (c, a) => { c.p.costUpT = (c.p.costUpT || []).filter(q => q.turn === G.turnNo).concat({ turn: G.turnNo, n: a.n, match: a.match }); log(`${_pn(c)}: ${FX_ACTIONS.COST_PLUS_TURN.txt(a)}.`); } },
  /* "banish n <match> cards from your Trash": all n or nothing (the cost of a BY) */
  BANISH_OWN_TRASH: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 20 && hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'n', 'match'].includes(k)),
    txt: a => `banish ${a.n} ${_matchTxt(a.match)}cards from your Trash`, cands: (c, a) => c.p.trash.filter(t => t !== c.src && fxMatch(CARDS[t.id], a.match, t)), can: (c, a) => FX_ACTIONS.BANISH_OWN_TRASH.cands(c, a).length >= a.n,
    run: async (c, a) => {
      const L = FX_ACTIONS.BANISH_OWN_TRASH.cands(c, a), got = []; if (L.length < a.n) { c.ctx.did = false; return; }
      while (got.length < a.n) { const R = L.filter(t => !got.includes(t)); got.push((R.length > a.n - got.length && await chooseCard(c, R, `✨ ${_pn(c)}`, `Choose a card in your Trash to banish (${got.length + 1}/${a.n}).`)) || R[0]); }
      for (const t of got) if (removeFrom(c.p.trash, t)) toBanished(c.p, t);
      log(`${_pn(c)}: ${got.length} cards from ${poss(c.p)} Trash are banished.`); io.view({ type: 'board' }); } },
  /* "reveal n cards from your decktop. You can set a <match> Mirage among them without paying the cost" (the set Mirage returns to the Hand); the rest to the Trash / deckbottom */
  REVEAL_SET_MIRAGE: { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && hasMatch(a.match) && ['trash', 'bottom'].includes(a.rest) && Object.keys(a).every(k => ['do', 'if', 'n', 'match', 'rest', 'orHand', 'swap'].includes(k)) && (a.swap == null || a.swap === true) && (a.orHand == null || a.orHand === true),
    txt: a => `reveal ${a.n} cards from the top of your Deck, you can set${a.orHand ? ' (or add to your Hand)' : ''} a matching Mirage among them without paying the cost, ${a.rest === 'trash' ? 'discard' : 'return to the bottom of the Deck'} the rest`, can: c => c.p.deck.length > 0,
    run: async (c, a) => {
      const p = c.p, nm = _pn(c); p.revealed = p.deck.splice(0, a.n);
      log(`${nm}: ${who(p)} ${p.cpu ? 'reveals' : 'reveal'} ${p.revealed.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); io.view({ type: 'board' });
      await revealedFx(p);
      const t = await chooseCard(c, p.revealed.filter(x => CARDS[x.id].mirage && fxMatch(CARDS[x.id], a.match)), `✨ ${nm}`, `Choose a revealed Mirage to set without paying its cost${p.mirage ? ` (your set Mirage ${a.swap ? 'changes places with it' : 'returns to the Hand'})` : ''}.`, true), zone = a.rest === 'trash' ? p.trash : p.deck;
      const add = !!t && !!a.orHand && !p.cpu && !await ask({ title: `✨ ${nm}`, html: 'Set this Mirage without paying the cost, or add it to your Hand?', cards: cardIds([t]), buttons: [{ label: 'Set', cls: 'primary', value: true }, { label: 'Add to Hand', cls: 'blue', value: false }] }, p.key);
      if (t) removeFrom(p.revealed, t);
      if (t && !add && p.mirage && a.swap) { const o = p.mirage; o.mirage = false; p.mirage = null; p.revealed.push(o); log(`${CARDS[o.id].name} changes places with it (${who(p)}).`); }      // the old Mirage goes where the rest goes (official Q&A of BS71-028)
      for (const x of p.revealed.splice(0)) zone.push(x);
      if (add) { p.hand.push(t); handUp(p, 1); log(`${nm}: ${CARDS[t.id].name} is added to the Hand.`); } else if (t) await setMirageFree(p, t);
      c.ctx.did = !!t;
    } },
  /* "you can set this Spirit as your Mirage without paying the cost": from the Field, its cores go to the Reserve */
  SELF_TO_MIRAGE: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'set this Spirit as your Mirage without paying the cost', can: c => c.p.spirits.includes(c.src) && !!CARDS[c.src.id].mirage && !c.src.token,
    run: async c => { bounceCard(c.p, c.src, 'mirage'); if (c.p.spirits.includes(c.src)) { c.ctx.did = false; return; } checkDepletion(c.p); await setMirageFree(c.p, c.src); } },
});

/* ===== v0.282.0: symbols and colours that count as others (schema v682) ===== */
/* STATIC ALSO_TREATED to:'own' + match, on the card being summoned: "when summoning this card, the symbols of every <match> Spirit you control are also treated as <colours>" (official Q&A CB24-003: each symbol still pays for one reduction symbol) */
function sumAlso(p, i, out) {
  if (SUM_CARD && p.spirits.includes(i)) for (const e of SUM_CARD.effects || []) if (e.flag === 'ALSO_TREATED' && e.to === 'own' && fxMatch(CARDS[i.id], e.match, i)) for (const c of e.colors) if (!out.includes(c)) out.push(c);
  return out;
}
/* the symbols of a card outside the Field: "this card/Spirit's symbol is also treated as <colour>" holds there too (an ALSO_TREATED without a level) */
function cardSyms(card) {
  const x = (card.effects || []).filter(e => e.flag === 'ALSO_TREATED' && e.symbol && e.to !== 'own' && !e.lv && !e.if && !e.summoning).flatMap(e => e.colors);
  return symbolAttrs(card).map(a => a.concat(x.filter(c => !a.includes(c))));
}
/* TREAT_COLORLESS: "treat this card as colorless" while the effect resolves; an attacking Spirit stays colorless for the battle (official Q&A CB30-023, CB30-044). Its symbols keep their colour. */
const noColNow = i => !!i.noCol && ((!!FX_CUR && FX_CUR.src === i && FX_CUR.ctx === i.noCol.ctx) || (!!G && G.attacker === i && i.noCol.battle === G.battleNo));
FX_ACTIONS.TREAT_COLORLESS = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'treat this card as colorless', can: () => true,
  run: async c => { c.src.noCol = { ctx: c.ctx, battle: G.attacker === c.src ? G.battleNo : -1 }; } };
/* burst.also ALLY_CADVENT {match}: "when your <match> Contract Advents, you can immediately activate this set card": before the (When Advents) effects (official Q&A CB30-023) */
async function cadvBurst(p, adv) {
  if (p.burst && !p.burst.mirage && ((CARDS[p.burst.id].burst || {}).also || {}).when === 'ALLY_CADVENT') { await maybeBurst(p, 'ALLY_CADVENT', { subject: adv }); await flushBursts(); }
}
/* v686 STATIC FX_PIERCE {kind: [..], by, to: 'self' | 'own', match}: "this Spirit's / your <match>'s "BP Destruction effects" can only be prevented by ... / can't be prevented by opposing effects".
   kind = the printed effect names; `by` as in the action key `pierce`; match = the card whose effect it is (Magic and cards in the Hand too). Asked by pierceOf (02k) for every action that resolves. */
const PIERCE_KIND = {
  destroy: a => /^DESTROY/.test(a.do) && !/OWN|SELF/.test(a.do),
  bpDestroy: a => PIERCE_KIND.destroy(a) && (/^(DESTROY_TOTAL)$/.test(a.do) ? !a.byCost : ['bpLe', 'bpLeSelf', 'bpEqSelf', 'bpLeAttacker', 'bpLeReturned', 'bpRank', 'bpCounter', 'bpPer'].some(k => a[k] != null) || (!!a.match && (a.match.bpLe != null || a.match.bpGe != null))),
  costDestroy: a => PIERCE_KIND.destroy(a) && (/^(DESTROY_TOTAL)$/.test(a.do) ? !!a.byCost : Object.keys(a).some(k => /^cost(Le|Is|In|Rank)/.test(k)) || (!!a.match && ['costLe', 'costGe', 'costIn'].some(k => a.match[k] != null))),
  target: a => a.do === 'ATTACK_SPIRIT', bpMinus: a => a.do === 'BP_MINUS',
  exhaust: a => /EXHAUST(_ALL)?_OPP|EXHAUST_EITHER/.test(a.do), return: a => /^BOUNCE/.test(a.do), banish: a => /^SEND_REMOVED|^REMOVE_OPP/.test(a.do),
  cores: a => /^OPP_(\w+_)?CORES?_|SPIRIT_BUT_ONE/.test(a.do), any: () => true };
STATIC_FLAGS.push('FX_PIERCE');
function pierceFlag(c, a) {
  if (!G || !c || !c.p || !c.src || !CARDS[c.src.id]) return null;
  for (const s of fieldList(c.p).concat(c.p.mirage || [])) {
    if (s.noFx) continue;
    for (const { e } of fxEntries(s)) if (e.trigger === 'STATIC' && e.flag === 'FX_PIERCE' && (e.zone === 'mirage') === (s === c.p.mirage) && e.kind.some(k => PIERCE_KIND[k](a)) && (!e.lv || e.lv.includes(lvNo(s))) && (!e.oc || ocActive(s))
      && (e.to === 'own' ? fxMatch(CARDS[c.src.id], e.match, c.src) : s === c.src) && fxIf(c.p, c.opp, e.if, { selfInst: s })) return { by: e.by, src: c.src, key: c.p.key, c };
  }
  return null;
}

/* ===== v0.283.0 (schema v689) ===== */
Object.assign(FX_ACTIONS, {
  /* CANT_ATTACK_ALL {costGe}: "during this turn, every opposing Cost N or more Spirit/Ultimate can't attack" (those that come later too) */
  CANT_ATTACK_ALL: { chk: a => Number.isInteger(a.costGe) && a.costGe >= 0 && a.costGe <= 30 && Object.keys(a).every(k => ['do', 'if', 'costGe'].includes(k)), txt: a => `during this turn, every opposing Cost ${a.costGe} or more Spirit/Ultimate can't attack`,
    can: () => true, run: async (c, a) => { c.opp.noAtkCost = { t: G.turnNo, ge: a.costGe, src: c.src }; c.ctx.did = true; log(`${_pn(c)}: opposing Cost ${a.costGe} or more Spirits/Ultimates can't attack during this turn.`); } },
  /* NEXUS_OFF: "during this turn, the effects of an opposing Nexus can't activate" (one target) */
  NEXUS_OFF: { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => "during this turn, the effects of an opposing Nexus can't activate", cands: c => c.opp.nexus.filter(n => !fxImmune(c.opp, n, c) && !nexusLocked(c.p, n)), can: c => FX_ACTIONS.NEXUS_OFF.cands(c).length > 0,
    run: async c => { const L = FX_ACTIONS.NEXUS_OFF.cands(c); c.ctx.did = false; if (!L.length) return; const t = L.length === 1 ? L[0] : c.p.cpu ? L.slice().sort((x, y) => CARDS[y.id].cost + y.cores - CARDS[x.id].cost - x.cores)[0] : await fxPickTarget(c, L, `✨ <b>${esc(_pn(c))}</b><br>Tap the opposing Nexus whose effects can't activate this turn (glowing).`); if (!t) return;
      if (!c.p.nexusOff || c.p.nexusOff.t !== G.turnNo) c.p.nexusOff = { t: G.turnNo, uids: [] }; c.p.nexusOff.uids.push(t.uid); c.ctx.did = true; log(`${_pn(c)}: the effects of ${CARDS[t.id].name} can't activate during this turn.`); io.view({ type: 'board' }); } },
  /* MILL_OR_DESTROY {costLe}: "target an opposing Spirit whose cost without its Braves is N or less; unless the opponent discards cards equal to its cost (Braves included, official Q&A BS65-090) from their decktop, destroy it" */
  MILL_OR_DESTROY: { chk: a => Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 20 && Object.keys(a).every(k => ['do', 'if', 'costLe'].includes(k)), txt: a => `target an opposing Cost ${a.costLe} or less Spirit: the opponent discards as many cards as its cost from their Deck, or it is destroyed`,
    cands: (c, a) => c.opp.spirits.filter(t => CARDS[t.id].type === 'Spirit' && CARDS[t.id].cost <= a.costLe && !fxImmune(c.opp, t, c)), can: (c, a) => FX_ACTIONS.MILL_OR_DESTROY.cands(c, a).length > 0,
    run: async (c, a) => { const [t] = await pickOppSpirits(c, FX_ACTIONS.MILL_OR_DESTROY.cands(c, a), 1, `✨ <b>${esc(_pn(c))}</b><br>Tap the opposing Spirit (glowing).`); c.ctx.did = false; if (!t) return; const o = c.opp, n = ccost(CARDS[t.id], t);
      const pay = o.deck.length >= n && (o.cpu ? o.deck.length > n + 6 : await ask({ title: `✨ ${_pn(c)}`, html: `Discard ${n} cards from your decktop to keep ${esc(CARDS[t.id].name)}?`, buttons: [{ label: `Discard ${n}`, cls: 'primary', value: true }, { label: 'Let it be destroyed', cls: 'blue', value: false }] }, o.key));
      if (pay) { const was = o.trash.length; await runAct(c, { do: 'MILL_OPP', n: n - millOppPlus(c.p, c.src) }); if (o.trash.length - was >= n) return; }      // the discard was stopped part-way: the Spirit is destroyed (official Q&A)
      const keep = c.ctx.only; c.ctx.only = [t]; try { await runAct(c, { do: 'DESTROY', match: { type: 'Spirit' } }); } finally { c.ctx.only = keep; } } },
});
/** CANT_ATTACK_ALL on this player's Spirits this turn; those unaffected by the card can attack */
const atkCostLocked = (p, s) => !!p.noAtkCost && p.noAtkCost.t === G.turnNo && ccost(CARDS[s.id], s) >= p.noAtkCost.ge && !fxImmune(p, s, { p: G.p[other(p.key)], src: p.noAtkCost.src });
/** v689 OPP_DESTROY_NO_FX, also from a set Mirage (zone:'mirage') and only for the effects of the cards in `bySrc` ("destroyed by your X family effects"): f = the destroyed card of owner */
const destroyedSilent = (owner, opp, f) => {
  const by = e => f.killedFoe ? !!e.byField && fxMatch(CARDS[f.killedFoe], e.bySrc) : !e.bySrc || (!!f.killedBy && (!e.byField || f.killedOn) && fxMatch(CARDS[f.killedBy], e.bySrc));
  if (flagActive(owner, 'OPP_DESTROY_NO_FX', f, by)) return true;
  const m = opp.mirage; return !!m && !!m.mirage && fxEntries(m).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'OPP_DESTROY_NO_FX' && e.zone === 'mirage' && by(e) && fxMatch(CARDS[f.id], e.match, f) && fxIf(opp, owner, e.if, { selfInst: m }));
};
/** v689 a Nexus's own "when this Nexus would leave the Field due to an opposing effect" (trigger LEAVES, before only read for Spirits); called while its cores are still on it, never twice for one leave */
function nexusLeaves(p, n) {
  if (!G || !G.evQ || !G.fxBy || G.fxBy === p.key || n.noFx || G.evQ.some(e => e.type === 'LEAVES' && e.inst === n) || !(CARDS[n.id].effects || []).some(e => e.trigger === 'LEAVES')) return;
  n.lostLv = lvIndex(n); G.evQ.push({ type: 'LEAVES', key: p.key, inst: n, byOppFx: true });
}
/** v0.283.0 "when your X Spirit is destroyed / leaves the Field": a Spirit with that effect counts itself, and one that left at the same moment still hears it (official Q&A of BS29-011). hushed = its effects can't activate */
const LEFT_TRG = new Set(['ALLY_DIED', 'ALLY_LOST', 'ALLY_LEAVES', 'SPIRIT_DIED']);
const justLeft = (owner, opp, trigger, ctx) => {
  if (!LEFT_TRG.has(trigger) || !ctx) return [];
  return [owner.standby, owner.trash, owner.hand, owner.deck, owner.removed, owner.soulState].flatMap(z => z.filter(x => (x === ctx.subject || (ctx.wv && x.leftWv === ctx.wv)) && !x.hushed && !((ctx.byOppFx || x.killedFoe) && destroyedSilent(owner, opp, x))));
};
/** v689 NO_RETURN returnBy: "is not returned by the effects of opposing Spirits/Nexuses/Magics": only those card types are stopped */
const returnBy = e => { const s = (FX_CUR && FX_CUR.src) || (G && G.fxSrc); return !!s && e.returnBy.includes(CARDS[s.id].type); };
