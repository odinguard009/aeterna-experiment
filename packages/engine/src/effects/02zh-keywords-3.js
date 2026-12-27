/* Keywords, part 3 (v0.284.0): Diva Chain, Sonic, Super Awaken, Soul Drive events, Constellation Appeal, B Engage, chains of discards. docs/ai/effect-format.md, "Schema 699". */
/* conditions: teamsGe n = n of your Spirits can each stand for a different team (Diva Chain); viaGrandAdvent = the card stacked on this Spirit came by Grand Advent */
function teamCount(L) {
  const own = new Map(), go = (s, seen) => { for (const t of [...cardTeams(CARDS[s.id])]) { if (seen.has(t)) continue; seen.add(t); if (!own.has(t) || go(own.get(t), seen)) { own.set(t, s); return true; } } return false; };
  return L.reduce((n, s) => n + (go(s, new Set()) ? 1 : 0), 0);      // a matching: one Spirit counts for one team only
}
const FX_COND5 = {
  teamsGe: { ok: v => Number.isInteger(v) && v >= 2 && v <= 9, is: (o, v) => teamCount(o.spirits) >= v },
  /* doubleDrive <match>: the Imagine Brave on this card has both sides combined, each with a Spirit that matches */
  doubleDrive: { ok: v => hasMatch(v), is: (o, v, x) => { const b = x && x.selfInst && bravesOf(x.selfInst).find(isImagine), H = b ? braveHosts(o, b) : []; return H.length === 2 && H.every(s => !isUlt(s) && fxMatch(CARDS[s.id], v, s)); } },
  /* braveHost {coresGe, name}: the card the Brave of this event was just combined with */
  braveHost: { ok: v => !!v && kwKeys(v, ['coresGe', 'name', 'caUnder', 'family']) && [v.name, v.caUnder, v.family].some(Array.isArray), is: (o, v, x) => { const f = x && x.subject && fieldList(o).find(s => bravesOf(s).includes(x.subject)); return !!f && f.cores >= (v.coresGe || 0) && fxMatch(CARDS[f.id], v.family ? { family: v.family } : { name: v.name }, f) && (!v.caUnder || (!!f.caSrc && f.under.some(u => fxMatch(CARDS[u.id], { name: v.caUnder })))); } },
  /* battleLifeHit: the attack of the Spirit of this event reduced the opposing Life in this very battle (oppLifeReduced looks at the whole turn) */
  battleLifeHit: { ok: v => typeof v === 'boolean', is: (o, v, x) => { const s = x && (x.attacker || x.subject); return !!(s && s.lifeB && s.lifeB === G.battleNo) === v; } },
  viaGrandAdvent: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.subject && (CARDS[x.subject.id].contractAdvent || {}).grand) === v },
};
Object.assign(FX_COND2, FX_COND5); for (const k of Object.keys(FX_COND5)) FX_COND_KEYS.add(k);
/* CORE_LOCK (STATIC, to self): "neither player can remove the cores on this Spirit": no effect of either side, no payment and no move by the owner */
STATIC_FLAGS.push('CORE_LOCK'); STATIC_PARSE.CORE_LOCK = e => e.to === 'self' ? null : 'CORE_LOCK needs to:"self"';
let _clBusy = false;
function coreLocked(f) {
  if (G && coresFrozen(f)) return true; if (_clBusy || !G || !(CARDS[f.id].effects || []).some(e => e.flag === 'CORE_LOCK')) return false;
  _clBusy = true; try { return fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'CORE_LOCK' && (!e.lv || e.lv.includes(lvNo(f)))); } finally { _clBusy = false; }
}
/* SYMBOL_PLUS.per {type, ...}: the extra symbols are counted ("for each opposing exhausted Spirit, add a symbol") */
{ const X = FX_ACTIONS.SYMBOL_PLUS, { chk, run, txt } = X, bare = a => { const q = Object.assign({}, a); delete q.per; return q; };
  X.chk = a => (a.per == null || perOk(a.per)) && chk(bare(a)); X.txt = a => txt(bare(a)) + (a.per ? ` for each of ${PER_TXT[a.per.type] || 'those cards'}` : '');
  X.run = async (c, a) => { const k = a.per ? perCount(c.p, a.per, c.opp, c.ctx) : 1; if (k < 1) { c.ctx.did = false; return; } await run(c, Object.assign(bare(a), { n: a.n * k })); }; }
/* VOID_TO_LIFE.until n: "put cores from the Void so that your Life becomes n" */
{ const X = FX_ACTIONS.VOID_TO_LIFE, { chk, can, run, txt } = X;
  X.chk = a => a.until == null ? chk(a) : kwKeys(a, ['until']) && Number.isInteger(a.until) && a.until >= 2 && a.until <= 10;
  X.txt = a => a.until == null ? txt(a) : `put cores from the Void to your Life until it is ${a.until}`; X.can = (c, a) => a.until == null ? can(c, a) : c.p.life < a.until;
  X.run = async (c, a) => { if (a.until == null) return run(c, a); const n = a.until - c.p.life; if (n < 1) { c.ctx.did = false; return; } await run(c, { do: 'VOID_TO_LIFE', n }); }; }
/* SELF_TO_BURST: "set this Spirit as a Burst": it leaves the Field (its cores go to the Reserve) and is set face-down; a Burst that was there is discarded */
FX_ACTIONS.SELF_TO_BURST = { chk: a => kwKeys(a, []), txt: () => 'set this card as a Burst', can: c => c.p.spirits.includes(c.src) && !!CARDS[c.src.id].burst,
  run: async c => {
    c.ctx.did = false; if (!FX_ACTIONS.SELF_TO_BURST.can(c)) return;
    bounceCard(c.p, c.src, 'hand'); if (!c.p.hand.includes(c.src)) return;
    setBurst(c.p, c.src, false); c.ctx.did = true; io.view({ type: 'board' }); await fireBurstSet(c.p);
  } };
/* later events, run with the queued events after the current effect: SOUL_DRIVEN (after your Soul Drive resolved), BRAVED (this card was just combined; subject = the Brave) */
FX_TRIGGERS.push('SOUL_DRIVEN', 'BRAVED');
Object.assign(FX_TRIGGER_TEXT, { SOUL_DRIVEN: 'After your Soul Drive resolved', BRAVED: 'When this Brave combines' });
const laterFx = (p, trig, src, ctx) => { G.evQ.push({ type: 'FX', key: p.key, trig, src, ctx: ctx || {} }); };
const bravedLater = (p, b, s) => { if (G && (CARDS[b.id].effects || []).some(e => e.trigger === 'BRAVED')) laterFx(p, 'BRAVED', s, { subject: b }); };
for (const k of ['SELF_SOUL_TO', 'SOUL_DRIVE_VOID']) { const X = FX_ACTIONS[k], run = X.run; X.run = async (c, a) => { const was = !!c.p.soulGone; await run(c, a); if (!was && c.p.soulGone) laterFx(c.p, 'SOUL_DRIVEN', null); }; }
/* EVOLVE.zone 'trash': the matching card comes from the Trash (Trans-Am) */
{ const X = FX_ACTIONS.EVOLVE, { chk, cards } = X, bare = a => { const q = Object.assign({}, a); delete q.zone; return q; };
  X.chk = a => (a.zone == null || (a.zone === 'trash' && a.from == null)) && chk(bare(a));
  X.cards = (c, a, t) => a.zone ? asIfReturned(c.p, t && t !== c.src ? [c.src, t] : [c.src], () => c.p.trash.filter(h => fxMatch(CARDS[h.id], a.match) && canPlaceFree(c.p, h))) : cards(c, a, t); }
/* SUMMON_THIS.gw [colours] (Sonic): the summon cost is paid from the Reserve, or from your Grandwalker Nexuses of those colours to the Void; the cores on it come as usual */
{ const X = FX_ACTIONS.SUMMON_THIS, { chk, can, run } = X, bare = a => { const q = Object.assign({}, a); delete q.gw; return q; };
  const gws = (c, a) => c.p.nexus.filter(n => isGW(n) && n.cores > 0 && ccolors(CARDS[n.id], n).some(x => a.gw.includes(x)));
  const ways = (c, a) => { const n = X.costN(c, bare(a)), o = []; if (!X.zone(c) || !summonOK(c.p, CARDS[c.src.id])) return o; const free = coresAvailable(c.p), need = minCores(CARDS[c.src.id], c.p);
    if (reserveTotal(c.p) >= n && free - n >= need) o.push('reserve'); if (gws(c, a).reduce((t, x) => t + x.cores, 0) >= n && free >= need) o.push('gw'); return o; };
  X.chk = a => (a.gw == null || (Array.isArray(a.gw) && a.gw.length > 0 && a.gw.every(x => COLORS.includes(x)) && !a.free)) && chk(bare(a));
  X.can = (c, a) => a.gw ? ways(c, a).length > 0 : can(c, a);
  X.run = async (c, a) => {
    if (!a.gw) return run(c, a); c.ctx.did = false; const L = ways(c, a), n = X.costN(c, bare(a)); if (!L.length) return;
    const w = L.length < 2 || c.p.cpu ? L[0] : await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `Sonic: pay ${n} from where?`, buttons: [{ label: 'Reserve', cls: 'primary', value: 'reserve' }, { label: 'Grandwalker Nexus (to the Void)', cls: 'purple', value: 'gw' }] }, c.p.key) || L[0];
    if (w === 'gw') { let k = n; for (const x of gws(c, a).sort((p, q) => q.cores - p.cores)) while (k > 0 && x.cores > 0) { x.cores--; c.p.void++; k--; } }
    else { const m = Math.min(n, c.p.reserve.n); c.p.reserve.n -= m; c.p.trashCores.n += m; if (m < n) { c.p.reserve.soul = false; c.p.trashCores.soul = true; } }
    log(`${CARDS[c.src.id].name}: ${n} paid from ${w === 'gw' ? 'the Grandwalker Nexuses to the Void' : 'the Reserve'}.`);
    await run(c, { do: 'SUMMON_THIS', payN: 0, mark: a.mark });
  }; }
/* MILL_SUMMON {match, max}: "you can discard your decktop card; a <match> card among them can be summoned without paying; when summoned, do it again (max times in all)" */
FX_ACTIONS.MILL_SUMMON = { chk: a => kwKeys(a, ['match', 'max']) && hasMatch(a.match) && Number.isInteger(a.max) && a.max >= 1 && a.max <= 10,
  txt: a => `discard your decktop card and summon it without paying the cost if it matches; when summoned, repeat (${a.max} times at most)`, can: c => c.p.deck.length > 0 && !deckDiscardLocked(),
  run: async (c, a) => {
    let any = false;
    for (let i = 0; i < a.max && !G.over && c.p.deck.length; i++) {
      if (i && !c.p.cpu && !await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Do it again?', buttons: [{ label: 'Again', cls: 'primary', value: true }, { label: 'Stop', cls: 'cancel', value: false }] }, c.p.key)) break;
      const x = c.p.deck[0]; await FX_ACTIONS.MILL.run(c, { do: 'MILL', n: 1 }); any = true;
      if (!c.p.trash.includes(x) || !fxMatch(CARDS[x.id], a.match) || !(CARDS[x.id].type === 'Brave' ? canPlaceBraveFree(c.p, x) : canPlaceFree(c.p, x))) break;
      if (!c.p.cpu && !await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: `Summon ${esc(CARDS[x.id].name)} without paying the cost?`, buttons: [{ label: 'Summon', cls: 'primary', value: true }, { label: 'No', cls: 'cancel', value: false }] }, c.p.key)) break;
      if (!await summonFree(c.p, x)) break;
    }
    c.ctx.did = any;
  } };
/* OPP_CORE_SHIFT {n}: "move n cores of an opposing Spirit onto another opposing Spirit" (the source keeps its core protection) */
FX_ACTIONS.OPP_CORE_SHIFT = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5, txt: a => `move ${a.n} core${a.n === 1 ? '' : 's'} of an opposing Spirit onto another opposing Spirit`,
  from: (c, a) => c.opp.spirits.filter(s => !isUlt(s) && !fxImmune(c.opp, s, c) && coreTakeCap(c.opp, s, Math.min(a.n, s.cores)) > 0),
  can: (c, a) => c.opp.spirits.filter(s => !isUlt(s) && !fxImmune(c.opp, s, c)).length > 1 && FX_ACTIONS.OPP_CORE_SHIFT.from(c, a).length > 0,
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.OPP_CORE_SHIFT.can(c, a)) return; const nm = esc(CARDS[c.src.id].name);
    const f = await fxPickTarget(c, FX_ACTIONS.OPP_CORE_SHIFT.from(c, a), `✨ <b>${nm}</b><br>Tap the opposing Spirit that loses the core (glowing).`); if (!f) return;
    const L = c.opp.spirits.filter(s => s !== f && !isUlt(s) && !fxImmune(c.opp, s, c)); if (!L.length) return;
    const t = c.p.cpu ? L.slice().sort((x, y) => bpOf(x) - bpOf(y))[0] : await fxPickTarget(c, L, `✨ <b>${nm}</b><br>Tap the opposing Spirit that receives it (glowing).`); if (!t) return;
    const k = coreTakeCap(c.opp, f, Math.min(a.n, f.cores)); f.cores -= k; t.cores += k; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${k} core${k === 1 ? '' : 's'} of ${CARDS[f.id].name} move${k === 1 ? 's' : ''} to ${CARDS[t.id].name}.`); checkDepletion(c.opp); io.view({ type: 'board' });
  } };
/* ATTACK_AGAIN {}: "after the battle ends, this Spirit can continue to attack once more", also while exhausted (official Q&A BS38-CP01): right after that battle, before any other attack */
const attackAgain = s => !!(G && s && s.againB && s.againB === G.battleNo && !G.attacker);
FX_ACTIONS.ATTACK_AGAIN = { chk: a => kwKeys(a, []), txt: () => 'after this battle this Spirit can attack once more', can: () => true, run: async c => { c.src.againB = G.battleNo; c.ctx.did = true; } };
/* OPP_NO_HAND {}: "the opponent can't use cards from their Hand" during this battle: no Magic, no effect of a Hand card; Ultimate Hand still works (official Q&A BS38-CP02) */
const noHand = p => !!(G && p && (G.noHandTax === p.key || (p.noHandB && p.noHandB === G.battleNo && G.attacker)));
FX_ACTIONS.OPP_NO_HAND = { chk: a => kwKeys(a, []), txt: () => "during this battle, the opponent can't use cards from their Hand", can: () => true, run: async c => { c.opp.noHandB = G.battleNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} Hand can't be used during this battle.`); } };
/* LIFE_TO_SELF.pick: the core goes to one of your Spirits you choose */
{ const X = FX_ACTIONS.LIFE_TO_SELF, { chk, run } = X, bare = a => { const q = Object.assign({}, a); delete q.pick; return q; };
  X.chk = a => (a.pick == null || a.pick === true) && chk(bare(a));
  X.run = async (c, a) => { if (!a.pick) return run(c, a); const L = c.p.spirits.filter(s => !isUlt(s)), t = L.length < 2 || c.p.cpu ? c.src : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit that gets the Life core (glowing).`); if (!t) { c.ctx.did = false; return; } await run(Object.assign({}, c, { src: t }), bare(a)); }; }
