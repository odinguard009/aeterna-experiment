/* ---------------------------------------------------------------------
   BRAVE (manual p. 34-38): combine, separate, direct summon, the Brave condition re-check and the Imagine Brave (two sides).
   Moved out of 06-rules.js on 2026-11-15 (60 KB part limit).
   --------------------------------------------------------------------- */
/* Brave (manual p. 34-36): a combined Brave (inst.brave) adds its BP+ and symbol to the Spirit; one Brave per Spirit; no cost to combine or separate */
const braveBp = i => (i.brave ? CARDS[i.brave.id].brave.bp : 0);
/* Imagine Brave (rules revision G.cpuRev 4; docs/mechanics/imagine-brave.md): one Brave instance combined with up to two Spirits, a Left and a Right host
   (s.brave === b on both, s.braveSide 'L' / 'R'); each host is its own Braved Spirit (BP+ and symbol on each). Never exhausted; in Spirit form it can't attack or block.
   It counts as Imagine by its printed card (an effect that adds or removes the family does not change that). */
const isImagine = b => !!(b && G && G.cpuRev >= 4 && CARDS[b.id] && CARDS[b.id].type === 'Brave' && (CARDS[b.id].families || []).includes('Imagine'));
const braveHosts = (p, b) => fieldList(p).filter(s => s.brave === b);
const imagineFree = (p, s) => !!(s && s.brave && isImagine(s.brave) && braveHosts(p, s.brave).length === 1);      // a host whose Imagine Brave still has a free side
/* "Condition: has a white symbol" (BS21-061): printed, added and also-treated symbols of the Spirit itself */
const hasSymbolColor = (s, col) => { if (symSetOn(s) && s.symSet.color) return s.symSet.color === col; const o = ownerOf(s); return (o && symReplaced(o, s) ? [] : alsoSyms(s, symbolAttrs(CARDS[s.id]))).concat(o ? extraSymbolsOf(o, s) : [], symTurnCols(s).map(x => [x])).some(a => [].concat(a).includes(col)); };
/* Saga Brave (manual p. 38): a Brave with "brave.nexus" may also combine with a Grandwalker Nexus whose name matches; a Nexus treated as a Spirit cannot be braved (p. 69 Q1) */
/* v671 brave.costGeR (BS37-073 "Right: Cost 5 or more / Left: Cost 4 or more"): costGe is the lower limit of both sides, costGeR the Right side's own */
const rightFits = (b, s) => !(ccost(CARDS[s.id]) < (CARDS[b.id].brave.costGeR || 0));
function braveFits(b, s) {
  const bc = CARDS[b.id].brave, k = CARDS[s.id];
  if (!bc || b === s || s.brave) return false;
  if (k.type === 'Nexus') return !!bc.nexus && !(G && [G.p.player, G.p.opponent].some(q => q.spirits.includes(s))) && (k.families || []).includes('Grandwalker') && (bc.nexus === true || fxMatch(k, { name: bc.nexus.name }));      // About Braves Q1 (p. 69): not while treated as a Spirit
  if (k.type === 'Spirit' && (k.effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'CANT_BRAVE' && (!e.lv || e.lv.includes(lvNo(s))))) return false;      // v554 "can't Brave"
  if (bc.costGeR && !rightFits(b, s)) { const o = ownerOf(s), h = o ? braveHosts(o, b).filter(x => x !== s)[0] : null; if (h && h.braveSide === 'L') return false; }      // only the Right side is left
  if (bc.symbol && !hasSymbolColor(s, bc.symbol)) return false;
  return k.type === 'Spirit' && fxMatch(k, { name: bc.name, family: bc.family, familyAll: bc.familyAll, costGe: bc.costGe, costLe: bc.costLe, noText: bc.noText, keyword: bc.keyword });
}
const braveTargets = (p, b) => p.spirits.concat(p.nexus).filter(s => braveFits(b, s));
function combineBrave(p, b, s, side) {             // from the Field (Spirit form) or straight from the Hand (cost already paid); the Brave's cores move onto the Spirit
  const nx = CARDS[s.id].type === 'Nexus';   // Saga Brave onto a Grandwalker Nexus: its cores go back to the Reserve first (p. 38)
  if (removeFrom(p.spirits, b)) { if (nx) { p.reserve.n += b.cores; if (b.soul) p.reserve.soul = true; } else { s.cores += b.cores; if (b.soul) s.soul = true; if (b.exhausted) s.exhausted = true; } }
  removeFrom(p.hand, b); removeFrom(p.soulState, b);
  b.cores = 0; b.soul = false; b.exhausted = false; b.heavy = false; b.noAB = false; b.bpMod = 0; b.inSoulState = false; b.mirage = false;
  const two = isImagine(b) ? braveHosts(p, b) : [];
  s.brave = b; if (isImagine(b)) s.braveSide = two.length ? (two[0].braveSide === 'L' ? 'R' : 'L') : !rightFits(b, s) ? 'L' : side || (G.cpuRev >= 5 ? braveAutoSide(b) : 'L');      // the second host takes the other side
  log(`${CARDS[b.id].name} combines with ${poss(p)} ${CARDS[s.id].name} (${nx ? 'Nexus Brave' : 'Brave +' + CARDS[b.id].brave.bp + ' BP'}).`);
}
/* Imagine slice 2 (cpuRev 5): the first host picks its side; a side effect (braveSide 'L' / 'R') runs only on the host on that side.
   A human is asked (askBraveSide); the CPU and effects take the side with more side effects (Left on a tie). */
const braveSideFx = (b, sd) => (CARDS[b.id].effects || []).filter(e => e.braved && e.braveSide === sd).length;
const braveAutoSide = b => braveSideFx(b, 'R') > braveSideFx(b, 'L') ? 'R' : 'L';
async function askBraveSide(p, b, s) {
  if (!isImagine(b) || braveHosts(p, b).length || G.cpuRev < 5 || (s && !rightFits(b, s))) return undefined;
  if (p.cpu) return braveAutoSide(b);
  const k = CARDS[b.id], fx = sd => braveSideFx(b, sd) ? ` (${braveSideFx(b, sd)} side effect${braveSideFx(b, sd) === 1 ? '' : 's'})` : '';
  return ask({ title: `🗡 ${k.name}`, peek: true, html: `Combine ${esc(k.name)} on its Left or Right side? The other side stays free for a second Spirit.`, cards: cardIds([b]),
    buttons: [{ label: 'Left' + fx('L'), cls: 'primary', value: 'L' }, { label: 'Right' + fx('R'), cls: 'primary', value: 'R' }] }, p.key);
}
const canSeparate = (p, s) => !!s.brave && (imagineTwo(p, s) || CARDS[s.brave.id].levels.length > 0 && reserveTotal(p) + fieldList(p).reduce((n, f) => n + Math.max(0, spare(f)), 0) >= minCores(CARDS[s.brave.id], p));
const imagineTwo = (p, s) => isImagine(s.brave) && braveHosts(p, s.brave).length > 1;      // the Imagine Brave stays combined with the other side: separating this side needs no cores
function separateBrave(p, s) {               // Main Step: the Brave becomes a Spirit again and needs cores for Lv1 (from the Reserve / Field as when summoning)
  const b = s.brave; if (!b) return false;
  if (imagineTwo(p, s)) { s.brave = null; log(`${CARDS[b.id].name} separates from ${poss(p)} ${CARDS[s.id].name} and stays combined with the other side.`); return true; }
  s.brave = null; p.spirits.push(b);
  const got = takeCores(p, minCores(CARDS[b.id], p), b.uid); b.cores = got.n; b.soul = got.soul;
  log(`${CARDS[b.id].name} separates from ${poss(p)} ${CARDS[s.id].name}.`);
  checkDepletion(p);
  return true;
}
const braveAfford = (p, b) => effCost(p, CARDS[b.id]) <= reserveTotal(p) + fieldList(p).reduce((n, f) => n + Math.max(0, spare(f)), 0);
function braveSummon(p, b, s, plan, side) {        // Summon a Brave directly combined (manual p. 34): pay its cost, no cores go on the Brave; it is not a Spirit summon
  const c = effCost(p, CARDS[b.id]);
  removeFrom(p.hand, b); payCost(p, c, plan);
  b.summonedTurn = G.turnNo;
  log(`${who(p)} ${p.cpu ? 'summons' : 'summon'} ${CARDS[b.id].name} (paid ${c}).`);
  combineBrave(p, b, s, side); checkDepletion(p);
}
function braveRecheck(p, s) {               // the combined Spirit no longer meets the Brave condition: it separates at once (manual p. 35); a Brave that cannot keep Lv1 goes to the Trash (not destroyed)
  const b = s.brave; if (!b) return;
  s.brave = null; const ok = braveFits(b, s) && !(isImagine(b) && s.braveSide === 'R' && !rightFits(b, s)); s.brave = b; if (ok) return;
  if (imagineTwo(p, s)) { separateBrave(p, s); return; }
  if (canSeparate(p, s)) { separateBrave(p, s); return; }
  s.brave = null; p.trash.push(b); log(`${CARDS[b.id].name} separates and goes to the Trash (no cores for Lv1).`);
}
