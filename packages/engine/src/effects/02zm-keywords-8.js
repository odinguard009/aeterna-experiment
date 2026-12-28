/* Glossary keywords, batch 8 (v0.284.0): On Stage, Quantum Burst, Yata-no-Kagami, Toppa Awaken, Crimson Awaken, G Assault, Flash Speed, True Kagemusha, Mystery Seal, Vision (life). */
/* trigger OPP_LIFE_DOWN: the opposing Life went down, by an attack, an effect or a cost of its own player */
FX_TRIGGERS.push('OPP_LIFE_DOWN', 'TARGET_SHIELD'); Object.assign(FX_TRIGGER_TEXT, { OPP_LIFE_DOWN: 'When the opposing Life is reduced', TARGET_SHIELD: 'After an opposing Spirit/Nexus effect targeted this Spirit' });
function lifeWentDown(p) {
  p.lifeRedTurn = G.turnNo; const o = G.p[other(p.key)];
  if (fieldList(o).concat(o.fieldMag || []).some(f => fxEntries(f).some(({ e }) => e.trigger === 'OPP_LIFE_DOWN'))) G.evQ.push({ type: 'FX', key: o.key, trig: 'OPP_LIFE_DOWN', src: null, ctx: {} });
}
/* SEAL {from:'swap'}: Mystery Seal: the Soul Core of the Reserve and one core of the Life change places; the Life neither falls nor rises (official Q&A SD47-002) */
{ const X = FX_ACTIONS.SEAL, { chk, txt, can, run } = X, ok = c => !isSealed(c.p) && c.p.reserve.soul && c.p.life > 0;
  X.chk = a => a.from === 'swap' ? kwKeys(a, ['from']) : chk(a); X.txt = a => a && a.from === 'swap' ? 'Mystery Seal: one core of your Life and the Soul Core of your Reserve change places' : txt(a); X.can = (c, a) => a && a.from === 'swap' ? ok(c) : can(c, a);
  X.run = async (c, a) => { if (a.from !== 'swap') return run(c, a); c.ctx.did = ok(c); if (!c.ctx.did) return; c.p.reserve.soul = false; c.p.reserve.n++; c.p.lifeSoul = true; log(`${poss(c.p)} Soul Core changes places with a core of the Life: Sealed.`); io.view({ type: 'board' }); }; }
/* DISCARD_SELF_FIELD: "by discarding this card" for a Magic card on the Field */
FX_ACTIONS.DISCARD_SELF_FIELD = { chk: a => kwKeys(a, []), txt: () => 'discard this card from your Field', can: c => (c.p.fieldMag || []).includes(c.src),
  run: async c => { c.ctx.did = (c.p.fieldMag || []).includes(c.src); if (!c.ctx.did) return; removeFrom(c.p.fieldMag, c.src); c.p.trash.push(c.src); log(`${CARDS[c.src.id].name} is discarded from the Field.`); io.view({ type: 'board' }); } };
/* G_ASSAULT {n}: up to n times per turn a Nexus / Grandwalker Nexus is exhausted; this Spirit refreshes twice (heavy exhausted -> refreshed) and the opposing Hand / Removed Zone cards cost 2 more in this battle.
   shortcut: the extra cost is read in the Flash windows (handTaxN); a card used through another effect pays nothing more, when players ask for it */
FX_ACTIONS.G_ASSAULT = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5, txt: a => `up to ${a.n} times per turn: exhaust one of your Nexuses; this Spirit refreshes twice and the opposing Hand/Removed Zone cards cost +2 during this battle`,
  can: (c, a) => c.p.nexus.some(x => !x.exhausted) && (c.src.gAssT !== G.turnNo || c.src.gAssUsed < a.n),
  run: async (c, a) => {
    const s = c.src, used = s.gAssT === G.turnNo ? s.gAssUsed : 0, L = c.p.nexus.filter(x => !x.exhausted); c.ctx.did = false; if (used >= a.n || !L.length) return;
    const t = await fxPickTarget(c, L, `✨ <b>${esc(CARDS[s.id].name)}</b><br>Tap one of your Nexuses to exhaust.`); if (!t) return;
    t.exhausted = true; exhaustedLater(c.p, s, [t]); if (c.p.spirits.includes(s)) { refreshOne(s); if (s.exhausted || s.heavy) refreshOne(s); }
    s.gAssT = G.turnNo; s.gAssUsed = used + 1; const n = c.opp.handTaxB && c.opp.handTaxB.b === G.battleNo ? c.opp.handTaxB.n : 0; c.opp.handTaxB = { b: G.battleNo, n: n + 2 }; c.ctx.did = true;
    log(`${CARDS[s.id].name}: G Assault, ${CARDS[t.id].name} is exhausted; the opposing Hand cards cost +${n + 2} during this battle.`); io.view({ type: 'board' }); } };
{ const base = handTaxN; handTaxN = p => base(p) + (p.handTaxB && G.attacker && p.handTaxB.b === G.battleNo && !handLocked(p, { p: G.p[other(p.key)] }, null) ? p.handTaxB.n : 0); }
/* MILL_OPP {perDestroyedCost}: "for each cost of the target destroyed by this effect" */
{ const X = FX_ACTIONS.MILL_OPP, { chk, txt, run } = X; X.chk = a => a.perDestroyedCost == null ? chk(a) : a.perDestroyedCost === true && kwKeys(a, ['perDestroyedCost']); X.txt = a => a.perDestroyedCost ? 'discard a card from the opposing decktop for each cost of the destroyed target' : txt(a);
  X.run = async (c, a) => { if (!a.perDestroyedCost) return run(c, a); const n = c.ctx.destroyedCost || 0; if (n) await run(c, { do: 'MILL_OPP', n }); else c.ctx.did = false; }; }
/* QUANTUM_BURST {n}: discard n cards from your own decktop; only when all n were discarded both players return their whole Hand to the deckbottom, each in an order of their own, unseen.
   STATIC QUANTUM_SET {n}: the number written on your Quantum Burst becomes n. */
STATIC_FLAGS.push('QUANTUM_SET'); STATIC_PARSE.QUANTUM_SET = (e, o) => { if (!Number.isInteger(e.n) || e.n < 1 || e.n > 40) return 'needs "n"'; o.n = e.n; return null; };
const quantumN = (p, n) => { for (const f of fieldList(p)) if (flagActive(p, 'QUANTUM_SET', f)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'QUANTUM_SET') n = Math.min(n, e.n); return n; };
async function handToBottomAll(c, p) {
  const L = p.hand.filter(h => p === c.p || !handLocked(p, c, h)); let rest = L.slice(); if (!L.length) return;
  if (!p.cpu && L.length > 1 && await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: `Your ${L.length} Hand cards go to the deckbottom.`, buttons: [{ label: 'As they are', cls: 'primary', value: false }, { label: 'Choose the order', cls: 'blue', value: true }] }, p.key)) {
    const out = []; while (rest.length > 1) { const t = await chooseCard({ p, opp: G.p[other(p.key)], src: c.src, ctx: {} }, rest, '✨ Order', `Which card goes under the Deck next? (${out.length + 1}/${L.length})`); out.push(t || rest[0]); removeFrom(rest, t || rest[0]); } rest = out.concat(rest); }
  for (const h of rest) { removeFrom(p.hand, h); p.deck.push(h); } log(`${who(p)} ${p.cpu ? 'returns' : 'return'} ${rest.length} card${rest.length === 1 ? '' : 's'} from the Hand to the deckbottom.`);
}
FX_ACTIONS.QUANTUM_BURST = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 40, txt: a => `discard ${a.n} cards from your decktop; when you did, both players return their Hand to the deckbottom`,
  can: c => c.p.deck.length > 0 && !deckDiscardLocked() && (!c.p.cpu || (c.p.deck.length > quantumN(c.p, 25) + 3 && c.opp.hand.length > c.p.hand.length)),
  run: async (c, a) => { const n = quantumN(c.p, a.n), was = c.p.deck.length; c.ctx.did = false; await FX_ACTIONS.MILL.run(c, { do: 'MILL', n }); if (was < n || G.over) return; for (const p of [c.p, c.opp]) await handToBottomAll(c, p); c.ctx.did = true; io.view({ type: 'board' }); } };
/* COST_UP_SELF {n}: this Spirit's cost rises by n during this turn; DESTROY_TOTAL {selfCost}: the total is this Spirit's cost */
FX_ACTIONS.COST_UP_SELF = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 20, txt: a => `this Spirit gets cost +${a.n} during this turn`, can: () => true, run: async (c, a) => { const s = c.src; s.costUpT = { t: G.turnNo, n: (s.costUpT && s.costUpT.t === G.turnNo ? s.costUpT.n : 0) + a.n }; c.ctx.did = true; log(`${CARDS[s.id].name} gets cost +${a.n}.`); } };
{ const X = FX_ACTIONS.DESTROY_TOTAL, { chk, txt, can, run } = X, tot = (c, a) => a && a.selfCost ? { do: 'DESTROY_TOTAL', byCost: true, noBraveCost: a.noBraveCost, total: ccost(CARDS[c.src.id], c.src) } : a;
  X.chk = a => a.selfCost == null ? chk(a) : a.selfCost === true && (a.noBraveCost == null || a.noBraveCost === true) && kwKeys(a, ['selfCost', 'noBraveCost']); X.txt = a => a.selfCost ? "destroy any number of opposing Spirits/Ultimates up to this Spirit's cost in total" : txt(a); X.can = (c, a) => can(c, tot(c, a)); X.run = (c, a) => run(c, tot(c, a)); }
/* SHOW_UP {stage:true}: On Stage: the Spirit goes to the deckbottom, the card comes from the Hand or the Removed Zone, then draw a card. The Show Up statics do not speak of it; "when you On Stage/Show Up" does (SHOWED_UP). */
{ const X = FX_ACTIONS.SHOW_UP, { chk, txt, can, run } = X;
  const L = (c, a) => { const p = c.p, room = coresAvailable(p) - freeTotal(c.src) + totalCores(c.src); return p.hand.concat(removedLocked(p) ? [] : p.removed).filter(t => isSpiritForm(CARDS[t.id]) && fxMatch(CARDS[t.id], a.match, t) && summonOK(p, CARDS[t.id]) && minCores(CARDS[t.id], p) <= room); };
  X.chk = a => a.stage == null ? chk(a) : a.stage === true && hasMatch(a.match) && kwKeys(a, ['stage', 'match']); X.txt = a => a.stage ? 'On Stage: instead of attacking, return this Spirit to the deckbottom, summon a target card from the Hand/Removed Zone without paying the cost and draw a card' : txt(a);
  X.can = (c, a) => a && a.stage ? showUpReady(c) && L(c, a).length > 0 : can(c, a);
  X.run = async (c, a) => { if (!a.stage) return run(c, a); c.ctx.did = false; if (!X.can(c, a)) return; const p = c.p, f = c.src, M = L(c, a), t = p.cpu ? M.slice().sort((x, y) => CARDS[y.id].cost - CARDS[x.id].cost)[0] : await chooseCard(c, M, '✨ On Stage', 'Choose the card to summon without paying the cost.', true); if (!t) return;
    log(`${CARDS[f.id].name}: On Stage!`); bounceCard(p, f, 'deckBottom'); checkDepletion(p); if (!canPlaceFree(p, t)) return;
    if (p.removed.includes(t)) { removeFrom(p.removed, t); p.hand.push(t); } t.viaStage = G.turnNo; if (!await summonFree(p, t, { showBy: f.id }) || G.over) return; c.ctx.did = true; draw(p, 1); io.view({ type: 'board' }); await fireFx(p, 'SHOWED_UP', null, { subject: t }); }; }
/* BRAVE_SUBJECT {n}: "the summoned Spirit can brave with up to n Braves on your Field" (also one that is combined with another of your Spirits: official Q&A BSC23-X01) */
FX_ACTIONS.BRAVE_SUBJECT = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 4, txt: a => `that Spirit can brave with up to ${a.n} Braves on your Field`,
  cands: c => { const s = c.ctx.subject; return !s || !fieldList(c.p).includes(s) ? [] : c.p.spirits.filter(b => CARDS[b.id].type === 'Brave').concat(c.p.spirits.flatMap(h => h === s ? [] : bravesOf(h))).filter((b, i, r) => r.indexOf(b) === i && !(isImagine(b) && braveHosts(c.p, b).length > 1) && braveFits(b, s)); },
  can: c => FX_ACTIONS.BRAVE_SUBJECT.cands(c).length > 0,
  run: async (c, a) => { let k = 0; const s = c.ctx.subject; while (k < a.n) { const L = FX_ACTIONS.BRAVE_SUBJECT.cands(c).filter(b => !c.p.cpu || c.p.spirits.includes(b)); if (!L.length) break; const b = c.p.cpu ? L[0] : await chooseCard(c, L, `✨ ${esc(CARDS[s.id].name)}`, 'Brave with which card on your Field?', true); if (!b) break;
    if (!isImagine(b)) for (const h of braveHosts(c.p, b)) dropBrave(h, b); combineBrave(c.p, b, s); k++; } c.ctx.did = k > 0; checkDepletion(c.p); io.view({ type: 'board' }); } };
/* TARGET_SHIELD: Yata-no-Kagami: an opposing Spirit / Nexus effect that reaches this Spirit (chosen, or one that reaches all) does nothing to it; after that effect the actions of this entry run once per effect.
   An effect that can't be prevented still works (then the entry stays silent). shortcut: a lasting mark on all Spirits ("during this turn, all get -1000 BP") is not kept off, when a real card needs it */
const shieldOn = (owner, t, c) => !!c && !!c.src && c.p !== owner && ['Spirit', 'Nexus'].includes(CARDS[c.src.id].type) && owner.spirits.includes(t) && fxEntries(t).some(({ e }) => e.trigger === 'TARGET_SHIELD' && (!e.lv || e.lv.includes(lvNo(t))));
function shieldHit(owner, t, c) { if (c.ctx.shielded !== t) { c.ctx.shielded = t; G.evQ.push({ type: 'FX', key: owner.key, trig: 'TARGET_SHIELD', src: t, ctx: { subject: t } }); } log(`${CARDS[t.id].name} is unaffected by ${CARDS[c.src.id].name}.`); }
{ const base = tenmaRedirect; tenmaRedirect = async (c, t) => { const o = G.p[other(c.p.key)]; if (c.opp === o && shieldOn(o, t, c) && !c.ctx.pierceNow) { shieldHit(o, t, c); return null; }
  const h = await base(c, t); return h && h !== t && c.opp === o && o.spirits.includes(h) && !c.ctx.pierceNow && fxImmune(o, h, c) ? null : h; }; }      // the Spirit that took the effect over is unaffected by it: nothing happens
{ const base = kageAll; kageAll = async (c, a) => {
  const o = c.opp, X = FX_ACTIONS[a.do]; if (o && o !== c.p && X && !a.ignoreImmune && (a.all || /_ALL/.test(a.do))) { const S = o.spirits.filter(t => shieldOn(o, t, c) && !fxImmune(o, t, c) && (X.cands ? X.cands(c, a).includes(t) : fxMatch(CARDS[t.id], a.match, t))); if (S.length) { G.shieldOut = S; for (const t of S) shieldHit(o, t, c); } }
  if (c.ctx) c.ctx.pierceNow = !!a.ignoreImmune; return base(c, a); }; }
{ const base = kageOut; kageOut = (owner, t) => base(owner, t) || !!(G && G.shieldOut && G.shieldOut.includes(t)); }
{ const base = runAct; runAct = async (c, a) => { const was = G && G.shieldOut; try { return await base(c, a); } finally { if (G) G.shieldOut = was || null; } }; }
/* CORES_ANY_TO {match}: Toppa Awaken: any number of cores from your Field / Reserve to one of your matching Spirits / Nexuses */
FX_ACTIONS.CORES_ANY_TO = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'put any number of cores from your Field/Reserve to one of your matching cards',
  cands: (c, a) => fieldList(c.p).filter(x => !isGW(x) && fxMatch(CARDS[x.id], a.match, x)), from: (c, t) => fieldList(c.p).filter(x => x !== t && !isGW(x) && !coreLocked(x) && x.cores > 0),
  can: (c, a) => FX_ACTIONS.CORES_ANY_TO.cands(c, a).some(t => c.p.reserve.n > 0 || FX_ACTIONS.CORES_ANY_TO.from(c, t).length > 0 || !!awakenSoulAt(c, t, fieldList(c.p), true)),
  run: async (c, a) => { const X = FX_ACTIONS.CORES_ANY_TO, L = X.cands(c, a); c.ctx.did = false; if (!L.length) return; let k = 0;
    const t = L.length === 1 ? L[0] : c.p.cpu ? L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the card that receives the cores (glowing).`); if (!t) return;
    if (c.p.cpu) k = Math.min(c.p.reserve.n, 2); else if (c.p.reserve.n) k = Number(await ask({ title: `✨ ${esc(CARDS[t.id].name)}`, peek: true, html: `How many cores from your Reserve (${c.p.reserve.n})?`, buttons: Array.from({ length: Math.min(c.p.reserve.n, 12) }, (_, i) => ({ label: String(i + 1), cls: 'primary', value: i + 1 })).concat([{ label: 'None', cls: 'cancel', value: 0 }]) }, c.p.key)) || 0;
    if (k) { coreEvN(c.p, 'reserve', t.uid, k, false); c.p.reserve.n -= k; t.cores += k; }
    if (!c.p.cpu && X.from(c, t).length) k += await takeCoresOf(c, () => X.from(c, t), { one: x => { coreEv(c.p, 'core', x.uid, t.uid, 0); t.cores++; } }, 'Cores from your Field');
    { const sc = awakenSoulAt(c, t, fieldList(c.p), true); if (sc) k += await awakenSoul(c, t, sc); }
    c.ctx.did = k > 0; if (k) log(`${CARDS[c.src.id].name}: ${k} core${k === 1 ? '' : 's'} to ${CARDS[t.id].name}.`); checkDepletion(c.p); io.view({ type: 'board' }); } };
/* CORE_ALLY_LIFE_TO_SELF: Crimson Awaken: one core of another Spirit of yours or of your Life to this Spirit */
FX_ACTIONS.CORE_ALLY_LIFE_TO_SELF = { chk: a => kwKeys(a, []), txt: () => 'put a core from your Spirits/Life to this Spirit', from: c => c.p.spirits.filter(x => x !== c.src && !coreLocked(x) && (c.p.cpu ? spare(x) > 0 : x.cores > 0)), life: c => c.p.life > (c.p.cpu ? 3 : 1),
  can: c => c.p.spirits.includes(c.src) && (FX_ACTIONS.CORE_ALLY_LIFE_TO_SELF.life(c) || FX_ACTIONS.CORE_ALLY_LIFE_TO_SELF.from(c).length > 0),
  run: async c => { const X = FX_ACTIONS.CORE_ALLY_LIFE_TO_SELF, L = X.from(c); c.ctx.did = false; if (!X.can(c)) return;
    const life = !L.length || (X.life(c) && (c.p.cpu ? false : await ask({ title: `✨ ${esc(CARDS[c.src.id].name)}`, peek: true, html: 'From where does the core come?', buttons: [{ label: 'A Spirit', cls: 'primary', value: false }, { label: 'Your Life', cls: 'purple', value: true }] }, c.p.key)));
    if (life) { await FX_ACTIONS.LIFE_TO_SELF.run(c, { do: 'LIFE_TO_SELF', n: 1 }); c.ctx.did = true; return; }
    const t = L.length === 1 ? L[0] : c.p.cpu ? L.slice().sort((x, y) => spare(y) - spare(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit that gives a core (glowing).`); if (!t) return;
    coreEv(c.p, 'core', t.uid, c.src.uid, 0); t.cores--; c.src.cores++; c.ctx.did = true; log(`${CARDS[t.id].name} gives a core to ${CARDS[c.src.id].name}.`); checkDepletion(c.p); io.view({ type: 'board' }); } };
/* SUMMON_THIS also from the Removed Zone (an entry with zone:'hand' and orRemoved:true) */
{ const X = FX_ACTIONS.SUMMON_THIS, z = X.zone; X.zone = c => z(c) || (c.p.removed.includes(c.src) && !removedLocked(c.p) ? c.p.removed : undefined);
  const can = X.can; X.can = (c, a) => a && a.free && CARDS[c.src.id].type === 'Brave' ? !!X.zone(c) && canPlaceBraveFree(c.p, c.src) : can(c, a); }
/* the Accel entry flashSpeed:true (Flash Speed): after the card lies in the Removed Zone, in either Attack Step and when the whole Accel cost came from the Reserve, it can be summoned without paying the cost */
async function flashSpeedSummon(p, inst, full) {
  if (!full || G.over || G.step !== 5 || !p.removed.includes(inst) || removedLocked(p) || !canPlaceFree(p, inst)) return;
  if (!p.cpu && !await ask({ title: `✨ ${esc(CARDS[inst.id].name)}`, peek: true, html: 'Flash Speed: summon it without paying the cost?', buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, p.key)) return;
  removeFrom(p.removed, inst); await summonFree(p, inst);
}
/* conditions: oppFieldType "Field" = a Magic card with [Type: Field] on the opposing Field; selfBlocks = this card is blocking; subjViaStage <match> = the subject came through On Stage and matches; viaAwaken = cores moved by an effect with "Awaken" in its name */
/* ctrlDeep <match> = a card of the Field, its Advent Source cards or the Soul State matches; bravedWith [names] = braved with a Brave of every name; spiritsLe n = at most n Spirits (Braves in Spirit form count); trashLe {n, match} */
const FX_COND12 = { oppFieldType: { ok: v => typeof v === 'string' && !!v, is: (o, v) => (G.p[other(o.key)].fieldMag || []).some(x => new RegExp('Type: ' + v + '\\s*(?:\\(|\\n|$)').test(CARDS[x.id].desc || CARDS[x.id].text || '')) },
  selfBlocks: { ok: v => v === true, is: (o, v, x) => !!(x && x.selfInst && G.blocker === x.selfInst) }, viaAwaken: { ok: v => v === true, is: (o, v, x) => !!(x && x.awaken) },
  subjViaStage: { ok: v => hasMatch(v), is: (o, v, x) => !!(x && x.subject && x.subject.viaStage === G.turnNo && fxMatch(CARDS[x.subject.id], v, x.subject)) },
   ctrlBrave: { ok: v => hasMatch(v), is: (o, v) => fieldList(o).some(f => [f, ...bravesOf(f)].some(b => CARDS[b.id].type === 'Brave' && fxMatch(CARDS[b.id], v, b))) },      // a Brave of yours, combined or in Spirit form
  ctrlDeep: { ok: v => hasMatch(v), is: (o, v) => fieldList(o).concat(o.soulState).some(x => [x].concat(x.under || []).some(y => fxMatch(CARDS[y.id], v, y))) },
  bravedWith: { ok: v => Array.isArray(v) && v.length > 0 && v.every(x => typeof x === 'string' && !!x), is: (o, v, x) => !!(x && x.selfInst) && v.every(nm => bravesOf(x.selfInst).some(b => fxMatch(CARDS[b.id], { name: [nm] }, b))) },
  spiritsLe: { ok: v => Number.isInteger(v) && v >= 0 && v <= 20, is: (o, v) => o.spirits.filter(s => CARDS[s.id].type !== 'Ultimate').length <= v },
  trashLe: { ok: v => !!v && Number.isInteger(v.n) && v.n >= 0 && hasMatch(v.match), is: (o, v) => o.trash.filter(t => fxMatch(CARDS[t.id], v.match)).length <= v.n } };
Object.assign(FX_COND2, FX_COND12); for (const k of Object.keys(FX_COND12)) FX_COND_KEYS.add(k);
/* shortcut: the effect's own name is not in the data, so a core-moving action of a card that prints an "... Awaken" head counts as that effect; split it when a card prints both kinds */
const isAwakenFx = (c, a) => /Awaken/.test(CARDS[c.src.id].desc || CARDS[c.src.id].text || '') && /"(?:AWAKEN|SOUL_AWAKEN|CORE_ANY_FROM_ALLY|CORES_ANY_TO|CORE_ALLY_LIFE_TO_SELF|TRASH_CORES_TO|VOID_TO_SELF|DRAGON_CORES)"/.test(JSON.stringify(a));

/* STATIC GAIN_UNDER {match}: "this Spirit gains every effect of one <match> card it was stacked on, ignoring the LV" (Extreme Armor of BS63-CP07) */
STATIC_FLAGS.push('GAIN_UNDER'); STATIC_PARSE.GAIN_UNDER = e => e.to !== 'self' ? 'GAIN_UNDER needs to:"self"' : null;
{ const base = fxEntries; fxEntries = f => {
  const out = base(f); if (!G || !(f.under || []).length) return out; const g = out.find(({ e }) => e.flag === 'GAIN_UNDER'); if (!g) return out;
  const o = ownerOf(f); if (!o || (g.e.oc && !ocActive(f)) || (g.e.if && g.e.if.counterGe > o.count)) return out; const u = f.under.find(x => fxMatch(CARDS[x.id], g.e.match, x)); if (!u) return out;
  return out.concat((CARDS[u.id].effects || []).map((e, j) => { const q = Object.assign({}, e); delete q.lv; return { e: q, idx: 'U' + u.uid + ':' + j }; })); }; }
/* OPP_NO_HAND {removed}: the cards of the Removed Zone neither. SYMBOL_PLUS {color}: the extra symbols have that colour. SYMBOLS_FIX_ALL {self}: this card only, color 'ultimate' = Ultimate symbols */
{ const X = FX_ACTIONS.OPP_NO_HAND, { chk, run } = X; X.chk = a => (a.removed == null || a.removed === true) && chk((({ removed, ...q }) => q)(a)); X.run = async (c, a) => { await run(c, a); if (a.removed) c.opp.noRemB = G.battleNo; }; }
{ const X = FX_ACTIONS.SYMBOL_PLUS, { chk, run, txt } = X, bare = a => { const q = Object.assign({}, a); delete q.color; return q; };
  X.chk = a => (a.color == null || COLORS.includes(a.color)) && chk(bare(a)); X.txt = a => txt(bare(a)) + (a.color ? ` (${a.color})` : '');
  X.run = async (c, a) => { if (!a.color) return run(c, a); const s = c.src, n = s.symBattle || 0; await run(c, bare(a)); const k = (s.symBattle || 0) - n; s.symBattle = n; if (!s.symTurn || s.symTurn.turn !== G.turnNo) s.symTurn = { turn: G.turnNo, cols: [] }; for (let i = 0; i < k; i++) s.symTurn.cols.push({ c: a.color, b: G.battleNo }); }; }
{ const X = FX_ACTIONS.SYMBOLS_FIX_ALL, { chk, can, run, txt } = X, q = (c, a) => Object.assign({}, a, { match: {} });
  X.chk = a => a.self ? kwKeys(a, ['self', 'n', 'color']) && a.self === true && Number.isInteger(a.n) && a.n >= 1 && a.n <= 6 && (a.color === 'ultimate' || COLORS.includes(a.color)) : chk(a); X.txt = a => a.self ? `during this turn, the symbols of this card are fixed as ${a.n} ${a.color} symbols` : txt(a);
  X.can = (c, a) => a.self ? c.p.spirits.includes(c.src) : can(c, a);
  X.run = async (c, a) => { if (!a.self) return run(c, a); c.src.symSet = { turn: G.turnNo, battle: 0, n: a.n, color: a.color }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${a.n} ${a.color} symbols during this turn.`); io.view({ type: 'board' }); }; }
/* REVEALED_SUMMON {payN?}: "this card revealed by ... can be summoned by paying N"; without payN: paying its cost */
FX_ACTIONS.REVEALED_SUMMON = { chk: a => kwKeys(a, ['payN']) && (a.payN == null || (Number.isInteger(a.payN) && a.payN >= 0 && a.payN <= 9)), txt: a => `summon / deploy this card by paying ${a.payN == null ? 'its cost' : a.payN}`, cost: (c, a) => a.payN == null ? effCost(c.p, CARDS[c.src.id]) : a.payN,
  can: (c, a) => c.p.revealed.includes(c.src) && summonOK(c.p, CARDS[c.src.id]) && canPlaceN(c.p, c.src, FX_ACTIONS.REVEALED_SUMMON.cost(c, a)),
  run: async (c, a) => { c.ctx.did = false; if (!FX_ACTIONS.REVEALED_SUMMON.can(c, a)) return; const r = payInvokeCost(c.p, c.src, { pay: FX_ACTIONS.REVEALED_SUMMON.cost(c, a) }); if (!(await r)) return; removeFrom(c.p.revealed, c.src); c.ctx.did = await summonFree(c.p, c.src) !== false; } };
/* TRASH_SOUL_TO_RESERVE: "send the Soul Core from your Trash to your Reserve" */
FX_ACTIONS.TRASH_SOUL_TO_RESERVE = { chk: a => kwKeys(a, []), txt: () => 'send the Soul Core from your Trash to your Reserve', can: c => c.p.trashCores.soul, run: async c => { c.ctx.did = !!c.p.trashCores.soul; if (!c.ctx.did) return; c.p.trashCores.soul = false; c.p.reserve.soul = true; log(`${CARDS[c.src.id].name}: the Soul Core goes from the Trash to the Reserve.`); io.view({ type: 'board' }); } };
