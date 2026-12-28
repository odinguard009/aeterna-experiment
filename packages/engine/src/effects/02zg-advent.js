/* Advent (moved out of 02d in v0.284.0). contractAdvent fields of the later forms:
   over:true  Super Contract Advent: stack onto the named partner, also in the Soul State or as a pre-advent card; your Soul Core (Life / Field / Reserve / Trash) goes onto this Spirit. Once per turn by name.
   rev:true   Reverse Contract Advent: the same targets; pay with your or the opposing Soul Core (to its owner's Trash) or with one opposing counter. Once per turn by name.
   grand:true Grand Advent: your Soul Core to the Trash, or a core of one of your Grandwalker Nexuses. sealFree:true: while Sealed the Soul Core counts as paid, once per turn by name. once:true: once per turn by name.
   STATIC RELOAD (a Brave in Spirit form): a card can be stacked on it via Advent and the Brave can then combine with that Spirit. */
STATIC_FLAGS.push('RELOAD'); STATIC_PARSE.RELOAD = e => e.to === 'self' ? null : 'RELOAD needs to:"self"';
/* ult:true: the target is an Ultimate (also a Contract Ultimate in Soul State). final:true Final Contract Advent: the Soul Core of the Field / Reserve is removed from the game. orNexusName: like orNexus, the Nexus is found by its name. */
const soulPool = p => p.reserve.n + fieldList(p).filter(x => !isGW(x)).reduce((n, x) => n + fieldSpare(x), 0);
const advKey = inst => 'advOnce:' + nameOf(inst);
const advUsed = (p, inst) => !!p.onceUsed && p.onceUsed[advKey(inst)] === G.turnNo;
const advNamed = (S, x) => fxMatch(CARDS[x.id], { name: S.name, notName: S.notName }, x);
const oppSoulAt = o => o.reserve.soul ? 'reserve' : fieldList(o).find(x => x.soul) || null;
const ownSoulAt = p => p.lifeSoul ? 'life' : p.reserve.soul ? 'reserve' : p.trashCores.soul ? 'trash' : fieldList(p).find(x => x.soul) || null;
const fieldSpare = x => coreLocked(x) ? 0 : Math.max(0, Math.min(x.cores, totalCores(x) - (CARDS[x.id].type === 'Nexus' ? 0 : minCores(CARDS[x.id]))));
function overTargets(p, inst, S) {
  const need = minCores(CARDS[inst.id]), o = G.p[other(p.key)], soul = S.over ? ownSoulAt(p) : null, oppPay = S.rev && (o.count > 0 || !!oppSoulAt(o));
  const F = p.spirits.filter(sp => !isUlt(sp) && !sp.under.includes(inst) && [sp].concat(sp.under).some(x => advNamed(S, x)) && (S.over ? sp.cores + (soul ? 1 : 0) >= need : (oppPay && totalCores(sp) >= need) || (sp.soul ? sp.cores >= need : soulCoreHolder(p, null) !== null)));
  const pool = p.reserve.n + fieldList(p).filter(x => !isGW(x)).reduce((n, x) => n + fieldSpare(x), 0);
  return F.concat(p.soulState.filter(x => x !== inst && CARDS[x.id].type === 'Spirit' && advNamed(S, x) && pool + (soul ? 1 : 0) >= need && (S.over || oppPay || soulCoreHolder(p, null) !== null)));
}
/* returns 'soul' / 'none' (Super: the Soul Core was taken for the new Spirit or there is none), 'own' (paid like a Contract Advent), 'opp' */
function takeOwnSoul(p) {
  const at = ownSoulAt(p); if (!at) return false;
  if (at === 'life') { p.life--; p.lifeSoul = false; } else if (at === 'reserve') p.reserve.soul = false; else if (at === 'trash') p.trashCores.soul = false; else at.soul = false;
  return true;
}
async function overPay(p, S, src) {
  const o = G.p[other(p.key)];
  if (S.over) {
    if (!takeOwnSoul(p)) return 'none';
    return 'soul';
  }
  const own = src.soul && p.spirits.includes(src) ? src : soulCoreHolder(p, null), os = oppSoulAt(o), L = [];
  if (o.count > 0) L.push({ label: 'Opposing counter -1', cls: 'primary', value: 'count' });
  if (os) L.push({ label: 'Opposing Soul Core to the Trash', cls: 'primary', value: 'opp' });
  if (own) L.push({ label: 'Your Soul Core to the Trash', cls: 'purple', value: 'own' });
  const v = L.length < 2 ? L[0].value : p.cpu ? (os && os !== 'reserve' ? 'opp' : L[0].value) : (await ask({ title: `✨ ${CARDS[src.id].name}`, peek: true, html: 'Reverse Contract Advent: how do you pay?', buttons: L }, p.key)) || L[0].value;
  if (v === 'own') return 'own';
  if (v === 'count') { o.count--; o.void++; log(`${poss(o)} counter -1.`); }
  else { soulToTrash(o, os); checkDepletion(o); }
  return 'opp';
}
/* onto a Soul State card: the new Spirit needs its Lv1 cores; they come from the Reserve first, then from the other Field cards */
function overCores(p, adv) {
  const need = minCores(CARDS[adv.id]);
  while (totalCores(adv) < need && p.reserve.n > 0) { p.reserve.n--; adv.cores++; }
  for (const x of fieldList(p)) while (x !== adv && !isGW(x) && totalCores(adv) < need && fieldSpare(x) > 0) { x.cores--; adv.cores++; }
}
async function reloadJoin(p, adv, b) {
  if (!adv.under.includes(b) || !p.spirits.includes(adv)) return;
  adv.under = adv.under.filter(x => x !== b);
  if (braveFits(b, adv) && (p.cpu || await ask({ title: `✨ ${CARDS[b.id].name}`, peek: true, html: `Reload: combine it with ${esc(CARDS[adv.id].name)}?`, buttons: [{ label: 'Combine', cls: 'primary', value: true }, { label: 'Leave it under the card', cls: 'cancel', value: false }] }, p.key))) { combineBrave(p, b, adv); io.view({ type: 'board' }); }
  else adv.under.push(b);
}
/* v430 contractAdvent.freeGe: "(Once per Turn: Same Name) with N or more counters, treat the Soul Core as sent to the Trash" = no Soul Core needed */
const cadvFree = (p, inst) => { const sp = CARDS[inst.id].contractAdvent; return (sp.freeGe ? p.count >= sp.freeGe : sp.freeTrashGe ? G.p[other(p.key)].trash.length >= sp.freeTrashGe : sp.freeOpp ? G.step === 5 && G.active !== p.key : !!sp.sealFree && isSealed(p)) && !(p.onceUsed && p.onceUsed['cadvfree:' + nameOf(inst)] === G.turnNo); };
const advTiming = (p, spec, where) => where === 'fx' || where === 'fxpay' ? !handFlashLocked(p) : spec.turn === 'MAIN' ? where !== 'flash' && G.active === p.key && isMainStep() : spec.turn === 'YOUR_ATTACK' ? where === 'flash' && G.step === 5 && G.active === p.key : spec.turn === 'EITHER' || spec.turn === 'OPP' ? where === 'flash' && G.step === 5 && (spec.turn !== 'OPP' || G.active !== p.key) : G.active === p.key;      // v602 'fx': an effect's Contract Advent (ADVENT_HAND) ignores the card's own timing; EITHER = printed (Either Attack Step): not in the Main Step
const soulAdventOK = (p, inst) => p.soulState.includes(inst) && p.csAdventTurn === G.turnNo && (CARDS[inst.id].families || []).includes('Awakened Dragon');   // Contract Field: this turn only
const cadvSources = p => p.hand.concat(p.csAdventTurn === G.turnNo ? p.soulState : []).filter(h => CARDS[h.id].contractAdvent);
/* rules audit 2026-11-12, manual 17.0 FAQ "About Advent", question 2: no Advent onto a Brave or a Nexus that is treated as a Spirit (only a card spec with nexus:true targets p.nexus). */
/* card field caSoul: "you can Contract Advent onto this card in Soul State" (a Contract Nexus in Soul State: only by a Flag Contract Advent). The new Spirit gets its cores from the Field / Reserve (overCores). */
/* card field buddy: [name A, name B] (official Q1539-1555, Q27195): two cards can be Contract Advented onto it, one on the left and one on the right, each a Spirit of its own that has this card as Contract Advent Source.
   The card lies in `under` of both. The second one takes any number of cores from the Field / Reserve (as from Soul State) and looks at this card's own cost. While one of them stays, this card stays with it (underLeave).
   Nothing but the named cards can be combined with, stacked on or swapped with it or the Spirits on it (buddyFits). "Once per turn" counts for each side, "(Same Name)" for both. */
const buddyBase = x => x ? [x].concat(x.under || []).find(u => CARDS[u.id].buddy) || null : null;
const buddyTops = (p, b) => p.spirits.filter(s => (s.under || []).includes(b));
function buddyFits(p, card, t) {
  const b = buddyBase(t); if (!b) return true; const N = CARDS[b.id].buddy, is = (c, i) => fxMatch(CARDS[c.id], { name: [N[i]] }, c), o = buddyTops(p, b).find(s => s !== t);
  return [0, 1].some(i => is(card, i) && (!o || is(o, 1 - i)));
}
const buddyFree = p => [...new Set(p.spirits.flatMap(s => s.under || []))].filter(u => CARDS[u.id].buddy && buddyTops(p, u).length === 1);
const advGain = (h, t) => CARDS[h.id].levels[0].bp > (CARDS[t.id].levels[0].bp || 0);      // the CPU's reason to stack: more BP (a Nexus has none)
const nxCpu = p => !p.cpu || G.cpuRev >= 9;      // the CPU stacks onto a Nexus too since rules revision 9
function soulAdvTargets(p, inst, spec, where, fits) {
  const L = buddyFree(p).filter(b => !spec.advented && !spec.ult && fits(b) && buddyFits(p, inst, b)).concat(p.soulState.filter(x => x !== inst && (CARDS[x.id].caSoul || (spec.nexus && nxCpu(p) && CARDS[x.id].contract && CARDS[x.id].type === 'Nexus')) && !spec.advented && (CARDS[x.id].type === 'Ultimate') === !!spec.ult && fits(x)));
  if (!L.length || !(where === 'fx' || spec.soulTo || cadvFree(p, inst) || soulCoreHolder(p, null) !== null || advNexus(p, spec))) return [];
  const pool = p.reserve.n + fieldList(p).filter(x => !isGW(x)).reduce((n, x) => n + fieldSpare(x), 0) + (spec.soulTo ? 1 : 0);
  return pool >= minCores(CARDS[inst.id]) ? L : [];
}
function contractAdventTargets(p, inst, where) {
  const spec = CARDS[inst.id].contractAdvent; if (!spec || !(p.hand.includes(inst) || soulAdventOK(p, inst) || (ADV_FX && ADV_FX.inst === inst)) || !advTiming(p, spec, where)) return [];
  if (p.count < (spec.counterGe || 0)) return [];
  if (!summonOK(p, CARDS[inst.id]) || advUsed(p, inst) || (noHand(p) && p.hand.includes(inst))) return [];
  if (spec.over || spec.rev) return overTargets(p, inst, spec);
  if (spec.soulTo && !p.reserve.soul && !p.trashCores.soul) return [];      // v425 UTadvent: the Soul Core comes from the Reserve/Trash and goes to the target
  const fits = sp => (spec.orContract && p.spirits.includes(sp) && !!CARDS[sp.id].contract && fxMatch(CARDS[sp.id], { type: 'Spirit', color: spec.orContract }, sp)) || ((spec.family === '*' || [].concat(spec.family).some(f => cfam(CARDS[sp.id], sp).includes(f))) && (!spec.name || fxMatch(CARDS[sp.id], { name: spec.name, notName: spec.notName }, sp)) && (!spec.color || fxMatch(CARDS[sp.id], { color: spec.color }, sp)) && advCost(p, sp) >= (spec.costGe || 0) && (!spec.costIn || spec.costIn.includes(ccost(CARDS[sp.id], sp, true))));
  const pool = p.reserve.n + fieldList(p).filter(x => !isGW(x)).reduce((n, x) => n + fieldSpare(x), 0), need = minCores(CARDS[inst.id]);
  return p.spirits.concat(spec.nexus && nxCpu(p) ? p.nexus : []).filter(sp => (p.spirits.includes(sp) || totalCores(sp) >= need || (!!CARDS[sp.id].contract && pool >= need)) && isUlt(sp) === !!spec.ult && buddyFits(p, inst, sp) && (['Spirit', 'Ultimate'].includes(CARDS[sp.id].type) || !p.spirits.includes(sp) || flagActive(p, 'RELOAD', sp)) && (!spec.advented || (sp.under || []).length > 0) && (advAny(p, inst, sp) || fits(sp)) && !sp.under.includes(inst) && (spec.soulTo ? !sp.soul || sp.cores >= minCores(CARDS[inst.id]) : sp.soul ? sp.cores >= minCores(CARDS[inst.id]) : (where === 'fx' || cadvFree(p, inst) || soulCoreHolder(p, null) !== null || !!advNexus(p, spec)))).concat(soulAdvTargets(p, inst, spec, where, fits));
}
/* v568 contractAdvent.costIn (original cost list) / orNexus (family): Advent2 - "either send the Soul Core to the Trash, or put a core from your <family> Grandwalker Nexus to a Spirit" (the Soul Core is used when it can be taken, else the Nexus core goes onto the adventing card) */
const advNexus = (p, spec) => spec.orNexus || spec.orNexusName || spec.grand ? p.nexus.find(n => n.cores > 0 && isGW(n) && (spec.grand || (!!spec.orNexusName && fxMatch(CARDS[n.id], { name: spec.orNexusName }, n)) || (CARDS[n.id].families || []).includes(spec.orNexus))) || null : null;
/* v632 caSrc ("Contract Pre-Advent/Spirit", manual 17.0 sections "Contract Advent" and "Soul State"): an effect with caSrc:true also works as an effect of the Spirit that
   Contract Advented onto this card (f.caSrc = that card, still underneath), at any LV of that Spirit; never under a normal Advent.
   The clone keeps the partner instance (caInst) so "once per turn" and (Can't Stack) count the partner card, not the adventing Spirit (FAQ Q3). */
function caEntries(u) {
  if (!u._caE) u._caE = (CARDS[u.id].effects || []).map((e, j) => { if (!e.caSrc) return null; const x = Object.assign({}, e, { caInst: u, caJ: j }); delete x.lv; return x; });
  return u._caE;
}
async function doContractAdvent(p, adv, src, where) {
  if (!contractAdventTargets(p, adv, where || 'main').includes(src)) return false;
  const S = CARDS[adv.id].contractAdvent, second = !p.soulState.includes(src) && !fieldList(p).includes(src), onSoul = second || p.soulState.includes(src), reload = p.spirits.includes(src) && CARDS[src.id].type === 'Brave';
  if (S.over || S.rev || S.once) (p.onceUsed = p.onceUsed || {})[advKey(adv)] = G.turnNo;
  const alt = S.over || S.rev ? await overPay(p, S, src) : null;
  const fxFree = where === 'fx';      // v602 ADVENT_HAND: "treating your Soul Core as being sent to the Trash"
  const nxG = S.grand && !p.cpu && !fxFree && advNexus(p, S) && (src.soul || soulCoreHolder(p, null)) && await ask({ title: `✨ ${CARDS[adv.id].name}`, peek: true, html: 'Grand Advent: how do you pay?', buttons: [{ label: 'Soul Core to the Trash', cls: 'purple', value: false }, { label: 'A core from a Grandwalker Nexus', cls: 'primary', value: true }] }, p.key) === true;
  const nxc = nxG ? advNexus(p, S) : alt ? null : !fxFree && !src.soul && !CARDS[adv.id].contractAdvent.soulTo && !cadvFree(p, adv) && soulCoreHolder(p, null) === null ? advNexus(p, CARDS[adv.id].contractAdvent) : null;
  const free = (alt && alt !== 'own') || (nxG && src.soul) || fxFree || (!nxc && !CARDS[adv.id].contractAdvent.soulTo && cadvFree(p, adv)), sh = src.soul ? src : soulCoreHolder(p, null), toTarget = !!CARDS[adv.id].contractAdvent.soulTo;
  const by0 = G.fxBy, bs0 = G.fxSrc; G.fxBy = p.key; G.fxSrc = adv;      // the Soul Core this Advent moves may deplete a Spirit too: also an own effect of the adventing card (official Q&A BS61-010)
  try {
  if (nxc || (alt && alt !== 'own')) { /* the Nexus core is paid below; Super / Reverse paid in overPay */ } else if (free) { if (!fxFree && !nxG) { p.onceUsed = p.onceUsed || {}; p.onceUsed['cadvfree:' + nameOf(adv)] = G.turnNo; } }      // the Soul Core stays where it is
  else if (toTarget) { if (!src.soul) { if (p.reserve.soul) p.reserve.soul = false; else p.trashCores.soul = false; } }      // v425 the Soul Core ends up on the adventing card
  else if (!p.lifeSoul && (CARDS[adv.id].contractAdvent.seal || await twinkleSeal(p, src))) soulToLife(p, sh); else if (S.final) { if (sh === 'reserve') p.reserve.soul = false; else if (sh === 'life') { p.life--; p.lifeSoul = false; } else sh.soul = false; p.soulGone = true; log(`${poss(p)} Soul Core is removed from the game.`); } else soulToTrash(p, sh);   // v0.48 Seal Contract Advent: the Soul Core goes to the Life
  } finally { G.fxBy = by0; G.fxSrc = bs0; }
  if (!onSoul) await fireFx(p, 'ADVENT_SOURCE', src, { subject: adv }); if (G.over || !(second ? buddyFree(p) : onSoul ? p.soulState : fieldList(p)).includes(src)) return true;      // "when a card is stacked on this Spirit via Advent": while the source is still on the Field (BS42-039)
  const fromSoul = p.soulState.includes(adv);
  removeFrom(p.hand, adv); removeFrom(p.soulState, adv); adv.inSoulState = false; if (p.limbo === adv) p.limbo = null;
  const nx = p.nexus.indexOf(src), idx = nx >= 0 ? -1 : p.spirits.indexOf(src);
  adv.cores = src.cores + (nxc ? (nxc.cores--, 1) : 0); adv.soul = S.over ? alt === 'soul' : toTarget || (free && src.soul); adv.exhausted = src.exhausted; adv.summonedTurn = src.summonedTurn; adv.bpMod = src.bpMod; adv.fxUsed = {};
  adv.under = src.under.concat([src]); adv.caSrc = S.over || S.rev ? (advNamed(S, src) ? src : adv.under.find(u => advNamed(S, u))) : /contract advent/i.test(CARDS[adv.id].desc || '') ? src : null;      // v632 only a 《Contract Advent》 inherits [Contract Advent Source] effects, a plain 《Advent》 does not (manual PDF p. 55)
  adv.how = /contract advent/i.test(CARDS[adv.id].desc || '') ? 'contractAdvent' : 'advent'; src.underLv = onSoul ? 0 : lvNo(src); src.under = []; src.cores = 0; src.soul = false; src.exhausted = false; src.heavy = false; src.noAB = false; src.bpMod = 0;
  if (onSoul) { removeFrom(p.soulState, src); src.inSoulState = false; adv.exhausted = false; adv.summonedTurn = G.turnNo; adv.bpMod = 0; if (second) p.spirits.splice(p.spirits.findIndex(x => x.under.includes(src)) + 1, 0, adv); else p.spirits.push(adv); overCores(p, adv); }
  else if (nx >= 0) { p.nexus.splice(nx, 1); p.spirits.push(adv); if (CARDS[src.id].contract) overCores(p, adv); } else p.spirits[idx] = adv;
  if (src.brave) { moveBraves(src, adv); braveRecheck(p, adv); }
  log(`${who(p)} ${p.cpu ? 'performs' : 'perform'} ${CARDS[adv.id].contractAdvent.seal ? 'Seal ' : ''}Contract Advent${fromSoul ? ' from Soul State' : ''}: ${CARDS[adv.id].name} on ${CARDS[src.id].name}.`);
  if (fromSoul || onSoul || (nx >= 0 && CARDS[src.id].contract)) await soulStateCores(p, adv);      // a Contract Flag Nexus: any number of cores from the Field / Reserve, also while it is on the Field
  { const by = G.fxBy, bs = G.fxSrc; G.fxBy = p.key; G.fxSrc = adv; try { checkDepletion(p); } finally { G.fxBy = by; G.fxSrc = bs; } }      // a Spirit depleted by the cores this Advent took: by your own effect of the adventing card (official Q&A BS61-010)
  io.view({ type: 'board' }); await wait(450);
  if (reload) await reloadJoin(p, adv, src);
  if (!G.over && adv.caSrc) await cadvBurst(p, adv);
  if (!G.over && p.spirits.includes(adv)) await fireFx(p, 'ADVENT', adv, { adv: true });
  await resummonUnder(p, adv, src);
  return true;
}
/* "put any number of cores from your Field / Reserve onto it": Reserve first, then (a human) the other Field cards (never a Soul Core, never below a Spirit's Lv1) */
async function soulStateCores(p, adv) {
  if (p.reserve.n > 0) {
    let k = Math.min(p.reserve.n, 2);
    if (!p.cpu) {
      const mx = Math.min(p.reserve.n, 6), opts = [0, 1, 2, 3, mx].filter((v, i, a) => v <= mx && a.indexOf(v) === i);
      const v = await ask({ title: `✨ ${CARDS[adv.id].name}`, peek: true, html: 'Put how many cores from your Reserve onto the adventing card?', buttons: opts.map(n => ({ label: n === mx && mx > 3 ? `All (${n})` : String(n), cls: n ? 'primary' : 'cancel', value: n })) }, p.key);
      k = Number.isInteger(v) ? Math.min(v, p.reserve.n) : 0;
    }
    if (k > 0) { p.reserve.n -= k; adv.cores += k; log(`${CARDS[adv.id].name}: ${k} core${k === 1 ? '' : 's'} from the Reserve.`); }
  }
  if (!p.cpu) await adventFieldCores(p, adv);
}
async function adventFieldCores(p, adv) {
  const spare = x => Math.min(x.cores, totalCores(x) - (CARDS[x.id].type === 'Nexus' ? 0 : minCores(CARDS[x.id])));      // normal cores only (the Soul Core is not in .cores), never below Lv1
  const pool = fieldList(p).filter(x => x !== adv && spare(x) > 0), tot = pool.reduce((a, x) => a + spare(x), 0); if (!tot) return;
  const mx = Math.min(tot, 6), opts = [0, 1, 2, mx].filter((v, i, a) => v <= mx && a.indexOf(v) === i);
  const v = await ask({ title: `✨ ${CARDS[adv.id].name}`, peek: true, html: 'Put how many cores from your other Field cards onto the adventing card?', buttons: opts.map(n => ({ label: n === mx && mx > 2 ? `All (${n})` : String(n), cls: n ? 'primary' : 'cancel', value: n })) }, p.key);
  let k = Number.isInteger(v) ? Math.min(v, tot) : 0, moved = 0;
  for (const x of pool.sort((a, b) => spare(b) - spare(a))) while (moved < k && spare(x) > 0) { coreEv(p, 'core', x.uid, adv.uid, moved); x.cores--; adv.cores++; moved++; }
  if (moved) log(`${CARDS[adv.id].name}: ${moved} core${moved === 1 ? '' : 's'} from the Field.`);
}
