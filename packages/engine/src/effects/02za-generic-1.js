/* Generic actions added in the 2026-11 upgrade run (schema 584+). Each one is named for what it does and takes plain fields so other cards can reuse it. */
/* v584 OPP_CARD_LOCK_TURN {color | notColor}: "during this turn, the opponent can't use <color> cards" / "... non-<color> cards" (BS75-CP05). Sets opp.useLock, read by
   cardUseLocked (06-rules.js) in summonOK (summon / deploy / Brave from the Hand), magicUsable and accelOK. Burst activation is not "using" a card and stays possible. */
FX_ACTIONS.OPP_CARD_LOCK_TURN = { chk: a => { const C = ['red', 'purple', 'green', 'white', 'yellow', 'blue']; return (C.includes(a.color) !== C.includes(a.notColor)) && Object.keys(a).every(k => ['do', 'if', 'color', 'notColor'].includes(k)); },
  txt: a => `during this turn, the opponent can't use ${a.notColor ? 'non-' + a.notColor : a.color} cards`, can: () => true,
  run: async (c, a) => { c.opp.useLock = a.notColor ? { t: G.turnNo, notColor: a.notColor } : { t: G.turnNo, color: a.color }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: this turn ${c.opp.name} can't use ${a.notColor ? 'non-' + a.notColor : a.color} cards.`); } };
/* v584 BP_SET {n}: "during this turn, an opposing Spirit/Ultimate becomes N BP" (BS75-CP05). The printed BP is replaced for the turn (target.bpSet, read by bpOf); BP changes made after it still apply. */
FX_ACTIONS.BP_SET = { chk: a => Number.isInteger(a.n) && a.n >= 0 && a.n <= 30000 && a.n % 1000 === 0 && Object.keys(a).every(k => ['do', 'if', 'n'].includes(k)),
  txt: a => `during this turn, an opposing Spirit/Ultimate becomes ${a.n} BP`,
  cands: c => c.opp.spirits.filter(t => !fxImmune(c.opp, t)), can: c => FX_ACTIONS.BP_SET.cands(c).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.BP_SET.cands(c); c.ctx.did = false; if (!L.length) return;
    const T = await pickOppSpirits(c, L, 1, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing Spirit/Ultimate that becomes ${a.n} BP this turn (glowing).`); if (!T.length) return;
    const t = T[0]; t.bpSet = { t: G.turnNo, n: a.n, m: bpMods(t) }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} ${CARDS[t.id].name} becomes ${a.n} BP this turn.`); io.view({ type: 'board' });
  } };
/* v594 REVEAL_OPP_TOP_COUNTER {per}: "reveal a card from the opposing decktop. For every <per> cost that card has, your counter +1. Return the revealed card to the deckbottom" (BS60-052). */
FX_ACTIONS.REVEAL_OPP_TOP_COUNTER = { chk: a => Number.isInteger(a.per) && a.per >= 1 && a.per <= 5 && Object.keys(a).every(k => ['do', 'if', 'per'].includes(k)),
  txt: a => `reveal a card from the opposing decktop, counter +1 for every ${a.per} cost it has, then return it to the deckbottom`,
  can: c => c.opp.deck.length > 0,
  run: async (c, a) => {
    const t = c.opp.deck.shift(); c.ctx.did = !!t; if (!t) return;
    const k = CARDS[t.id], n = Math.floor((k.cost || 0) / a.per); log(`${CARDS[c.src.id].name}: reveals ${k.name} (cost ${k.cost || 0}) from ${poss(c.opp)} decktop; it returns to the deckbottom.`); c.opp.deck.push(t);
    if (n) await FX_ACTIONS.COUNTER.run(c, { n });
  } };
// v597 wording of CANT_BE_BLOCKED_BY all:true (02p is at its size limit)
{ const t0 = FX_ACTIONS.CANT_BE_BLOCKED_BY.txt; FX_ACTIONS.CANT_BE_BLOCKED_BY.txt = a => a && a.all ? "this Spirit can't be blocked during this battle" : t0(a); }
/* v598 OPP_HAND_DOWN_TO {n}: "discard cards from the opposing Hand without looking until they have n" (random picks, OPP_DISCARD_RANDOM's hand protection); did = false when the Hand already has n or less */
FX_ACTIONS.OPP_HAND_DOWN_TO = { chk: a => Number.isInteger(a.n) && a.n >= 0 && a.n <= 9 && Object.keys(a).every(k => ['do', 'if', 'n', 'may'].includes(k)),
  txt: a => `discard cards at random from the opposing Hand until they have ${a.n}`, can: (c, a) => c.opp.hand.length > a.n,
  run: async (c, a) => { const k = c.opp.hand.length - a.n; if (k <= 0) { c.ctx.did = false; return; } await FX_ACTIONS.OPP_DISCARD_RANDOM.run(c, { n: k }); } };
/* pay: true = the Soul Core is sent as printed (official Q&A of BS68-003). v602 ADVENT_HAND {match}: "you can Contract Advent a <match> Spirit card from your Hand, treating your Soul Core as being sent to the Trash" (BS60-094; the card's own counter / target rules apply, its timing does not) */
const advHandCands = (c, a) => c.p.hand.filter(h => CARDS[h.id].contractAdvent && fxMatch(CARDS[h.id], a.match) && contractAdventTargets(c.p, h, a.pay ? 'fxpay' : 'fx').length);
FX_ACTIONS.ADVENT_HAND = { chk: a => hasMatch(a.match) && Object.keys(a).every(k => ['do', 'if', 'match', 'may', 'pay'].includes(k)),
  txt: a => `Contract Advent a matching Spirit card from your Hand${a.pay ? '' : ', treating your Soul Core as being sent to the Trash'}`, can: (c, a) => advHandCands(c, a).length > 0,
  run: async (c, a) => {
    const L = advHandCands(c, a); if (!L.length) { c.ctx.did = false; return; }
    let h = L.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0];
    if (!c.p.cpu && L.length > 1) { const ids = Array.from(new Set(L.map(x => x.id))); const id = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, wide: true, html: 'Choose a card to Contract Advent.', cards: cardIds(ids), buttons: ids.map(i => ({ label: CARDS[i].name, value: i })) }, c.p.key); h = L.find(x => x.id === id) || h; }
    const w = a.pay ? 'fxpay' : 'fx', T = contractAdventTargets(c.p, h, w); let t = T.slice().sort((x, y) => bpOf(y) - bpOf(x))[0];
    if (!c.p.cpu && T.length > 1) { const v = await ask({ title: `✨ ${CARDS[h.id].name}`, peek: true, html: 'Contract Advent: choose the target.', buttons: T.map(x => ({ label: `${CARDS[x.id].name} (${bpOf(x)} BP)`, cls: 'purple', value: x.uid })) }, c.p.key); t = T.find(x => x.uid === v) || t; }
    if (!(await doContractAdvent(c.p, h, t, w))) c.ctx.did = false;
  } };
/* v608 DESTROY_OWN_NEXUS.noFx ("by destroying a Nexus you control ..., and the effects of those Nexuses can't activate"): the chosen Nexus is marked noFx before it goes */
{ const D = FX_ACTIONS.DESTROY_OWN_NEXUS, dChk = D.chk, dRun = D.run;
  D.chk = a => { const b = Object.assign({}, a); delete b.noFx; return (a.noFx == null || a.noFx === true) && dChk(b); };
  D.run = async (c, a) => { if (!a || !a.noFx) return dRun(c, a);
    const L = c.p.nexus.filter(n => !n.noFx); if (!L.length) { c.ctx.did = false; return; }
    const t = c.p.cpu ? L.slice().sort((x, y) => x.cores - y.cores)[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Nexus to destroy (glowing).`);
    if (!t) { c.ctx.did = false; return; }
    t.noFx = true; log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} is destroyed.`); removeNexus(c.p, t, 'destroyed'); delete t.noFx; c.ctx.did = true; io.view({ type: 'board' }); } }
/* v611 canPlaceN: can p summon inst by paying exactly n cost (not its own cost); was a full-cost check before v611 */
const reducedCost = k => Math.max(0, k.cost - Object.values(k.reduction || {}).reduce((x, y) => x + y, 0));      // "treating all reduction symbols as fulfilled"
const canPlaceN = (p, inst, n) => { const k = CARDS[inst.id]; return summonOK(p, k) && n + minCores(k, p) <= coresAvailable(p) && (!k.tribute || tributeList(p, k).length > 0); };
/* v250 Charge: STATIC CHARGE { kind, n, noUlt? } raises the numbers of the owner's matching effects (cores = core removal, mill = opposing-deck discard, bp = BP destruction limit, exhaust = opponent-targeting exhaustion). Sums over the owner's Field. */
const CHARGE_KINDS = { OPP_CORES_TO_RESERVE: 'cores', MILL_OPP: 'mill', DESTROY: 'bp', DESTROY_EVERY: 'bp', DESTROY_ANY: 'bp', DESTROY_BOTH: 'bp', DESTROY_TOTAL: 'bp', EXHAUST_OPP: 'exhaust', BP_MINUS: 'bpMinus', REFRESH_SPIRIT: 'refresh' };
function chargeSum(owner, kind, srcCard) {
  if (!G || !owner) return 0; let n = 0;
  for (const src of fieldList(owner).concat(owner.mirage ? [owner.mirage] : [])) { const L = lvNo(src);
    for (const { e } of fxEntries(src)) {
      if (e.trigger !== 'STATIC' || e.flag !== 'CHARGE' || e.kind !== kind || (e.zone === 'mirage') !== (src === owner.mirage) || (FX_CUR && FX_CUR.burst && FX_CUR.src === src) || (e.lv && !e.lv.includes(L)) || (e.match && !(srcCard && fxMatch(CARDS[srcCard.id], e.match, srcCard))) || (e.oc && !ocActive(src)) || (e.own && src !== srcCard) || (e.noUlt && srcCard && CARDS[srcCard.id].type === 'Ultimate') || (e.if && !fxIf(owner, G.p[other(owner.key)], e.if, { selfInst: src }))) continue;      // v616 if
      n += e.perCounter ? e.n * (owner.count || 0) : e.n;      // v615 perCounter: "+N for each of your counters"
    } }
  for (const t of owner.chargeTurn || []) if (t.turn === G.turnNo && t.kind === kind && srcCard && fxMatch(CARDS[srcCard.id], t.match, srcCard)) n += t.n;      // v710 CHARGE_TURN
  return n;
}
/* a "BP destruction effect" names its limit in numbers: "N BP or less" (one, any, every) or "a total of N BP" (official Q&A SD10-X02, BS32-009, CB29-001), never "this Spirit's BP" or a cost */
const bpTotal = a => a.do === 'DESTROY_TOTAL' && a.total != null && !a.byCost && !a.selfCost, bpKill = a => CHARGE_KINDS[a.do] === 'bp' && (a.bpLe != null || bpTotal(a));
function chargeAction(c, a) {
  const kind = CHARGE_KINDS[a.do]; if (!kind || (kind === 'bp' && !bpKill(a))) return a;
  const n = chargeSum(c.p, kind, c.src); if (!n) return a;
  const b = Object.assign({}, a);
  if (kind === 'cores') { if (b.total != null) b.total += n; else if (b.each != null) b.each += n; else return a; }
  else if (kind === 'bp') b[bpTotal(a) ? 'total' : 'bpLe'] += n; else if (kind === 'refresh') { if (b.self || b.perN || b.perBp) return a; b.count = (b.count || 1) + n; } else if (kind === 'bpMinus') b.n = Math.min(30000, b.n + n); else b.n += n;
  return b;
}
/* has this action a target: checked with the same raised numbers as it runs with */
function actCan(c, a) { const d = FX_ACTIONS[a.do], was = PIERCE; PIERCE = pierceOf(c, a); try { return !d.can || d.can(c, chargeAction(c, a)); } finally { PIERCE = was; } }
/* "return them to the deckbottom in any order": the player who uses the effect puts the cards that went there in order (one question, "Keep this order" first). The CPU keeps them as they are.
   Opposing cards only when they lay open on the Field. Only the outermost action asks. */
let bottomBusy = false;
async function bottomOrder(c, run) {
  if (bottomBusy || c.p.cpu || G.cpuRev < 9 || !c.src || !/any order/i.test(CARDS[c.src.id].text || '')) return run();
  const at = [c.p, c.opp].map(q => ({ q, last: q.deck[q.deck.length - 1], open: q === c.p ? null : new Set(fieldList(q).flatMap(f => [f, ...bravesOf(f), ...(f.under || [])]).map(x => x.uid)) }));
  bottomBusy = true; let r; try { r = await run(); } finally { bottomBusy = false; }
  for (const { q, last, open } of at) {
    if (G.over) break; const i = last ? q.deck.indexOf(last) : -1; if (i < 0) continue;
    let L = q.deck.slice(i + 1); if (new Set(L.map(x => x.id)).size < 2 || (open && L.some(x => !open.has(x.uid)))) continue;
    const out = [];
    while (new Set(L.map(x => x.id)).size > 1) {
      const ids = [...new Set(L.map(x => x.id))];
      const v = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, wide: true, html: `Order on the deckbottom: which card lies ${out.length ? 'next' : 'highest'}?`, cards: cardIds(ids), buttons: [{ label: 'Keep this order', cls: 'cancel', value: 'keep' }].concat(ids.map(x => ({ label: CARDS[x].name, cls: 'primary', value: x }))) }, c.p.key);
      const t = L.find(x => x.id === v); if (!t) break;
      out.push(t); L = L.filter(x => x !== t);
    }
    q.deck.splice(i + 1, q.deck.length, ...out, ...L);
  }
  return r;
}
async function actRun(c, a) { return bottomOrder(c, () => actRun1(c, a)); }
let actRun1 = async function (c, a) { const was = PIERCE, un = G.fxUnprev; PIERCE = pierceOf(c, a); if (PIERCE && typeof PIERCE.by === 'string') G.fxUnprev = true; try { return await FX_ACTIONS[a.do].run(c, chargeAction(c, a)); } finally { PIERCE = was; if (!was) G.fxUnprev = un; } };
/* v621 EXTRA_DRAW_STEP: "after the step ends, an extra Draw Step can occur (once)" — read by endAttackFx (07-turn) when your Attack Step ends this turn */
FX_TRIGGER_TEXT.END_ATTACK = 'End of Your Attack Step';
FX_ACTIONS.EXTRA_DRAW_STEP = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'after the Attack Step ends, an extra Draw Step occurs once', can: () => true,
  run: async c => { c.p.extraDraw = G.turnNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: an extra Draw Step follows this Attack Step.`); } };
/* v624 EXTRA_REFRESH_STEP: the same for "an extra Refresh Step can occur after this step ends" (BS60-079); runs after a pending extra Draw Step */
FX_ACTIONS.EXTRA_REFRESH_STEP = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'after the Attack Step ends, an extra Refresh Step occurs once', can: () => true,
  run: async c => { c.p.extraRefresh = G.turnNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: an extra Refresh Step follows this Attack Step.`); } };
/* v625 STATIC OPP_HEAVY_LOCK (BS60-077 LV2; zone 'mirage' for a set Mirage): "the effects of every opposing heavily exhausted Spirit/Nexus can't activate,
   and those Spirits/Nexuses can't refresh". Read by fxEntries (no effects, STATIC included) and refreshOne. */
let heavyBusy = false;
function heavyLocked(f) {
  if (!G || !f || !f.heavy || heavyBusy) return false;
  const own = ownerOf(f); if (!own) return false;
  const foe = G.p[other(own.key)], mir = foe.mirage && foe.mirage.mirage ? foe.mirage : null;
  heavyBusy = true;
  try { return fieldList(foe).concat(mir ? [mir] : []).some(src => fxEntries(src).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'OPP_HEAVY_LOCK' && (e.zone === 'mirage') === (src === mir) && (!e.lv || e.lv.includes(lvNo(src))) && fxIf(foe, own, e.if, { selfInst: src }))); }
  finally { heavyBusy = false; }
}
/* v629 SET_BURST_HAND: "set a Burst card from your Hand" (BS60-046, as the second choice of its Burst; the Burst Area is empty while a Burst resolves) */
FX_ACTIONS.SET_BURST_HAND = { chk: a => Object.keys(a).every(k => ['do', 'if'].includes(k)), txt: () => 'set a Burst card from your Hand',
  cands: c => c.p.burst ? [] : c.p.hand.filter(h => h !== c.src && CARDS[h.id].burst),
  can: c => FX_ACTIONS.SET_BURST_HAND.cands(c).length > 0,
  run: async c => {
    const L = FX_ACTIONS.SET_BURST_HAND.cands(c); c.ctx.did = false; if (!L.length) return;
    const h = c.p.cpu ? L.slice().sort((x, y) => CARDS[x.id].cost - CARDS[y.id].cost)[0] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, 'Set a card with Burst effect from your Hand.', true);
    if (!h) return; c.ctx.did = true; h.burstHold = true; c.heldBurst = h; setBurst(c.p, h, false); io.view({ type: 'board' }); await fireBurstSet(c.p);
  } };
