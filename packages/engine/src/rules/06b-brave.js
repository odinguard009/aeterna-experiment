/* ---------------------------------------------------------------------
   BRAVE (manual p. 34-38): combine, separate, direct summon, the Brave condition re-check and the Imagine Brave (two sides).
   Moved out of 06-rules.js on 2026-11-15 (60 KB part limit).
   --------------------------------------------------------------------- */
/* Brave (official Eternal manual, "What is a Brave"): a combined Brave (inst.brave) adds its BP+, cost, colours, symbols and During Brave effects; no cost to combine, separate or exchange.
   One Brave per card, more only where a card says so: inst.xb holds the further ones (STATIC BRAVE_LIMIT {n, match}; card field brave.free = "is not counted"). An Imagine Brave never shares a card. */
function bravesOf(s) { return s && s.brave ? (s.xb && s.xb.length ? [s.brave].concat(s.xb) : [s.brave]) : []; }
function dropBrave(s, b) { if (s.brave === b || b == null) s.brave = (s.xb && s.xb.shift()) || null; else if (s.xb) removeFrom(s.xb, b); }
function moveBraves(from, to) { to.brave = from.brave; to.xb = from.xb; to.braveSide = from.braveSide; from.brave = null; from.xb = undefined; }
const braveFree = (b, s) => { const f = CARDS[b.id].brave && CARDS[b.id].brave.free; if (!f) return false; if (!f.with) return fxMatch(CARDS[s.id], f, s);
  const L = bravesOf(s).filter(x => x !== b); return L.some(x => fxMatch(CARDS[x.id], f.with, x)) && !L.some(x => CARDS[x.id].name === CARDS[b.id].name); };      // with: one copy, on a Spirit braved with that card (CB29-056)
/* the most Braves the card takes; b (the Brave about to join): an effect with `with` counts only while every Brave on it matches ("up to four White Braves") */
function braveLimit(s, b) {
  const o = ownerOf(s); let n = 1; if (!o) return n;
  for (const f of fieldList(o)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'BRAVE_LIMIT' && (e.to === 'own' || f === s) && (!e.lv || e.lv.includes(lvNo(f))) && (!e.match || fxMatch(CARDS[s.id], e.match, s)) && fxIf(o, G.p[other(o.key)], e.if || {}, { selfInst: f }) && (!e.with || !b || bravesOf(s).filter(x => !braveFree(x, s)).concat(b).every(x => fxMatch(CARDS[x.id], e.with, x)))) n = Math.max(n, e.n);
  return n;
}
function braveRoom(b, s) {
  const L = bravesOf(s); if (!L.length) return true;
  if (isImagine(b) || L.some(isImagine)) return false;
  return braveFree(b, s) || L.filter(x => !braveFree(x, s)).length < braveLimit(s, b);
}
const braveBp = i => bravesOf(i).reduce((n, b) => n + CARDS[b.id].brave.bp, 0);
/* Imagine Brave (rules revision G.cpuRev 4; docs/mechanics/imagine-brave.md): one Brave instance combined with up to two Spirits, a Left and a Right host
   (s.brave === b on both, s.braveSide 'L' / 'R'); each host is its own Braved Spirit (BP+ and symbol on each). Never exhausted; in Spirit form it can't attack or block.
   It counts as Imagine by its printed card (an effect that adds or removes the family does not change that). */
const isImagine = b => !!(b && G && G.cpuRev >= 4 && CARDS[b.id] && CARDS[b.id].type === 'Brave' && (CARDS[b.id].families || []).includes('Imagine'));
const braveHosts = (p, b) => fieldList(p).filter(s => bravesOf(s).includes(b));
const imagineFree = (p, s) => !!(s && s.brave && isImagine(s.brave) && braveHosts(p, s.brave).length === 1);      // a host whose Imagine Brave still has a free side
/* "Condition: has a white symbol" (BS21-061): printed, added and also-treated symbols of the Spirit itself */
const hasSymbolColor = (s, col) => { if (symSetOn(s) && s.symSet.color) return s.symSet.color === col; const o = ownerOf(s); return (o && symReplaced(o, s) ? [] : alsoSyms(s, symbolAttrs(CARDS[s.id]))).concat(o ? extraSymbolsOf(o, s) : [], symTurnCols(s).map(x => [x])).some(a => [].concat(a).includes(col)); };
/* Saga Brave (manual p. 38): a Brave with "brave.nexus" may also combine with a Grandwalker Nexus whose name matches; a Nexus treated as a Spirit cannot be braved (p. 69 Q1) */
/* the printed combine condition: brave.on = its alternatives (onL = the Left side of an Imagine Brave), each {t: 'S' Spirit | 'U' Ultimate | 'SU' | 'N' Grandwalker Nexus, fam: [any of these families],
   symbol: [any], colorAll: [all], ...match keys}. Cards without `on` (imported or test cards) use the older flat fields. v671 costGeR: the Right side's own lower limit. */
function braveOn(s, L) {
  const k = CARDS[s.id], t = k.type === 'Nexus' ? 'N' : k.type === 'Ultimate' ? 'U' : k.type === 'Spirit' ? 'S' : '';
  return !!t && L.some(m => {
    if (!m.t.includes(t) || (m.fam && !m.fam.some(x => cfam(k, s).includes(x))) || (m.symbol && !m.symbol.some(c => hasSymbolColor(s, c))) || (m.colorAll && !m.colorAll.every(c => ccolors(k, s).includes(c)))) return false;
    const q = Object.assign({}, m); for (const x of ['t', 'fam', 'symbol', 'colorAll']) delete q[x];
    return !Object.keys(q).length || fxMatch(k, q, s);
  });
}
const sideFits = (b, s, sd) => { const bc = CARDS[b.id].brave; return bc.on ? braveOn(s, sd === 'L' && bc.onL ? bc.onL : bc.on) : sd === 'L' || !(ccost(CARDS[s.id]) < (bc.costGeR || 0)); };
const rightFits = (b, s) => sideFits(b, s, 'R');
function braveFits(b, s) {
  const bc = CARDS[b.id].brave, k = CARDS[s.id];
  if (!bc || b === s || !braveRoom(b, s)) return false;
  { const o = buddyBase(s) && ownerOf(s); if (o && !buddyFits(o, b, s)) return false; }
  if (k.type === 'Nexus' && (!isGW(s) || (G && [G.p.player, G.p.opponent].some(q => q.spirits.includes(s))))) return false;      // About Braves Q1 (p. 69): not while treated as a Spirit
  if (k.type !== 'Nexus' && G && ownerOf(s) && flagActive(ownerOf(s), 'IGNORE_BRAVE_COND', s)) return true;
  if (bc.on) {
    if (k.type !== 'Nexus' && (k.effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'CANT_BRAVE' && (!e.lv || e.lv.includes(lvNo(s))))) return false;
    if (!isImagine(b)) return sideFits(b, s, 'R');
    const o = ownerOf(s), H = o ? braveHosts(o, b).filter(x => x !== s) : [];
    return H.length > 1 ? false : H.length ? sideFits(b, s, H[0].braveSide === 'L' ? 'R' : 'L') : sideFits(b, s, 'R') || sideFits(b, s, 'L');
  }
  if (k.type === 'Nexus') return !!bc.nexus && !(G && [G.p.player, G.p.opponent].some(q => q.spirits.includes(s))) && (k.families || []).includes('Grandwalker') && (bc.nexus === true || fxMatch(k, { name: bc.nexus.name }));      // About Braves Q1 (p. 69): not while treated as a Spirit
  if (k.type === 'Spirit' && (k.effects || []).some(e => e.trigger === 'STATIC' && e.flag === 'CANT_BRAVE' && (!e.lv || e.lv.includes(lvNo(s))))) return false;      // v554 "can't Brave"
  if (bc.costGeR && !rightFits(b, s)) { const o = ownerOf(s), h = o ? braveHosts(o, b).filter(x => x !== s)[0] : null; if (h && h.braveSide === 'L') return false; }      // only the Right side is left
  if (bc.symbol && !hasSymbolColor(s, bc.symbol)) return false;
  return (k.type === 'Spirit' ? bc.ult !== 'only' : k.type === 'Ultimate' && !!bc.ult) && fxMatch(k, { name: bc.name, family: bc.family, familyAll: bc.familyAll, costGe: bc.costGe, costLe: bc.costLe, noText: bc.noText, keyword: bc.keyword });
}
const braveTargets = (p, b) => p.spirits.concat(p.nexus).filter(s => braveFits(b, s));
function combineBrave(p, b, s, side) {             // from the Field (Spirit form) or straight from the Hand (cost already paid); the Brave's cores move onto the Spirit
  const nx = CARDS[s.id].type === 'Nexus';   // Saga Brave onto a Grandwalker Nexus: its cores go back to the Reserve first (p. 38)
  if (removeFrom(p.spirits, b)) { if (nx) { p.reserve.n += b.cores; if (b.soul) p.reserve.soul = true; } else { s.cores += b.cores; if (b.soul) s.soul = true; if (b.exhausted) s.exhausted = true; } }
  removeFrom(p.hand, b); removeFrom(p.soulState, b);
  b.cores = 0; b.soul = false; b.exhausted = false; b.heavy = false; b.noAB = false; b.bpMod = 0; b.inSoulState = false; b.mirage = false;
  const two = isImagine(b) ? braveHosts(p, b) : [];
  if (isImagine(b)) s.braveSide = two.length ? (two[0].braveSide === 'L' ? 'R' : 'L') : !rightFits(b, s) ? 'L' : !sideFits(b, s, 'L') ? 'R' : side || (G.cpuRev >= 5 ? braveAutoSide(b) : 'L');      // the second host takes the other side; read before the Brave adds its cost
  if (s.brave) (s.xb = s.xb || []).push(b); else s.brave = b;
  bravedLater(p, b, s);
  log(`${CARDS[b.id].name} combines with ${poss(p)} ${CARDS[s.id].name} (${nx ? 'Nexus Brave' : 'Brave +' + CARDS[b.id].brave.bp + ' BP'}).`);
}
/* Imagine slice 2 (cpuRev 5): the first host picks its side; a side effect (braveSide 'L' / 'R') runs only on the host on that side.
   A human is asked (askBraveSide); the CPU and effects take the side with more side effects (Left on a tie). */
const braveSideFx = (b, sd) => (CARDS[b.id].effects || []).filter(e => e.braved && e.braveSide === sd).length;
const braveAutoSide = b => braveSideFx(b, 'R') > braveSideFx(b, 'L') ? 'R' : 'L';
async function askBraveSide(p, b, s) {
  if (!isImagine(b) || braveHosts(p, b).length || G.cpuRev < 5 || (s && !(rightFits(b, s) && sideFits(b, s, 'L')))) return undefined;
  if (p.cpu) return braveAutoSide(b);
  const k = CARDS[b.id], fx = sd => braveSideFx(b, sd) ? ` (${braveSideFx(b, sd)} side effect${braveSideFx(b, sd) === 1 ? '' : 's'})` : '';
  return ask({ title: `🗡 ${k.name}`, peek: true, html: `Combine ${esc(k.name)} on its Left or Right side? The other side stays free for a second Spirit.`, cards: cardIds([b]),
    buttons: [{ label: 'Left' + fx('L'), cls: 'primary', value: 'L' }, { label: 'Right' + fx('R'), cls: 'primary', value: 'R' }] }, p.key);
}
const canSeparate = (p, s, b = s.brave) => !!b && (imagineTwo(p, s) || CARDS[b.id].levels.length > 0 && reserveTotal(p) + fieldList(p).reduce((n, f) => n + Math.max(0, spare(f)), 0) >= minCores(CARDS[b.id], p));
const imagineTwo = (p, s) => isImagine(s.brave) && braveHosts(p, s.brave).length > 1;      // the Imagine Brave stays combined with the other side: separating this side needs no cores
function separateBrave(p, s, b = s.brave) {               // Main Step: the Brave becomes a Spirit again and needs cores for Lv1 (from the Reserve / Field as when summoning)
  if (!b) return false;
  if (imagineTwo(p, s)) { s.brave = null; log(`${CARDS[b.id].name} separates from ${poss(p)} ${CARDS[s.id].name} and stays combined with the other side.`); return true; }
  dropBrave(s, b); b.how = 'apart'; p.spirits.push(b); b.exhausted = s.exhausted; b.heavy = s.heavy;      // both keep the state of the combined card (Q&A BS10-086)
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
/* About Braves Q6 (official manual 17.1): in the Main Step an Imagine Brave changes sides without becoming a Spirit; two hosts change theirs with each other */
function imagineFlip(p, f, run) {
  const b = f.brave; if (!isImagine(b) || !fieldList(p).includes(f)) return false;
  const H = braveHosts(p, b), to = s => (s.braveSide === 'L' ? 'R' : 'L'); if (H.length > 2 || !H.every(s => sideFits(b, s, to(s)))) return false;
  if (run) { const T = H.map(to); H.forEach((s, i) => { s.braveSide = T[i]; }); log(`${CARDS[b.id].name} changes sides (${H.map((s, i) => `${CARDS[s.id].name}: ${T[i] === 'L' ? 'Left' : 'Right'}`).join(', ')}).`); }
  return true;
}
/* no longer fits, or more Braves than the limit allows: it separates at once (official manual); a Brave that cannot keep Lv1 goes to the Trash (not destroyed) */
function braveRecheck(p, s) {
  for (const b of bravesOf(s)) {
    dropBrave(s, b); const ok = braveFits(b, s) && !(isImagine(b) && !sideFits(b, s, s.braveSide || 'L')); if (s.brave) (s.xb = s.xb || []).push(b); else s.brave = b; if (ok) continue;
    if (imagineTwo(p, s) || canSeparate(p, s, b)) { separateBrave(p, s, b); continue; }
    dropBrave(s, b); p.trash.push(b); log(`${CARDS[b.id].name} separates and goes to the Trash (no cores for Lv1).`);
  }
}
/* separate without cores for Lv1: allowed, the Brave goes to the Trash without being destroyed (official manual, Q&A BS10-086) */
function separateToTrash(p, s, b = s.brave) { if (!b || imagineTwo(p, s)) return false; dropBrave(s, b); p.trash.push(b); log(`${CARDS[b.id].name} separates and goes to the Trash (no cores for Lv1).`); return true; }
/* Exchange (official manual, Main Step): a combined Brave moves to another card at once, or two combined cards change Braves; no Brave becomes a Spirit in between, no cores are needed.
   One Brave of each card at a time (Q&A BS13-X01). The condition is checked as if the leaving Brave were gone; a card that ends up with a Brave of an exhausted one is exhausted. */
const fitsWithout = (b, s, gone) => { const k = [s.brave, s.xb]; s.xb = s.xb && s.xb.slice(); dropBrave(s, gone); try { return braveFits(b, s); } finally { [s.brave, s.xb] = k; } };
function exchangeTargets(p, f, b = f.brave) {
  if (!b || imagineTwo(p, f)) return [];
  return fieldList(p).filter(t => t !== f && (braveFits(b, t) || bravesOf(t).some(x => exchangeOK(p, f, b, t, x))));
}
const exchangeOK = (p, f, b, t, x) => !imagineTwo(p, t) && fitsWithout(b, t, x) && fitsWithout(x, f, b);
function exchangeBrave(p, f, b, t, x) {
  if (x ? !exchangeOK(p, f, b, t, x) : !braveFits(b, t)) return false;
  const put = (s, y) => { if (isImagine(y)) s.braveSide = !rightFits(y, s) ? 'L' : !sideFits(y, s, 'L') ? 'R' : braveAutoSide(y); if (s.brave) (s.xb = s.xb || []).push(y); else s.brave = y; }, ex = [f.exhausted, t.exhausted];
  dropBrave(f, b); if (x) { dropBrave(t, x); put(f, x); f.exhausted = ex[0] || ex[1]; } put(t, b); t.exhausted = ex[0] || ex[1];
  log(x ? `${CARDS[b.id].name} and ${CARDS[x.id].name} change places (${CARDS[f.id].name} / ${CARDS[t.id].name}).` : `${CARDS[b.id].name} moves from ${CARDS[f.id].name} to ${CARDS[t.id].name}.`);
  checkDepletion(p); return true;
}
