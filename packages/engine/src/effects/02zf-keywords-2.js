/* Keywords of the older sets, part 2 (v0.284.0): face-down cards under a card (Load, Fast Draw, Poison Blade, Bunshin), All For One, Ultimate Hand, Kagemusha, Showdown,
   Dispersion, swap keywords (Equip, NT-D), Reload, Field-type Magic. Rules: docs/ai/effect-format.md, "Schema 698". */
let fxEntries = function (f) {
  const card = CARDS[f.id], out = [];
  if (f.asSpirit && !f.gpBp) return out;      // v154 NEXUS_AS_SPIRIT: a Nexus treated as a Spirit activates no Nexus effects
  (card.effects || []).forEach((e, idx) => { if (!e.nexusBrave && (!e.braved || f.brave)) out.push({ e, idx }); });
  if (f.brave && card.type !== 'Nexus') bravesOf(f).forEach((b, m) => (CARDS[b.id].effects || []).forEach((e, j) => { if (e.braved && !e.nexusBrave && (!e.braveSide || e.braveSide === f.braveSide)) out.push({ e, idx: BR_IDX + 20 * m + j, fromBrave: true }); }));
  if (f.brave && card.type === 'Nexus') bravesOf(f).forEach((b, m) => (CARDS[b.id].effects || []).forEach((e, j) => { if (e.nexusBrave && (e.trigger !== 'STATIC' || e.bp || ['UNAFFECTED', 'CHARGE', 'HAND_UNAFFECTED'].includes(e.flag)) && e.trigger !== 'ACTIVATE') out.push({ e, idx: BR_IDX + 20 * m + j, fromBrave: true }); }));      // v669 triggered effects of a Nexus Brave (BS72-058)
  if (f.caSrc && (f.under || []).includes(f.caSrc)) caEntries(f.caSrc).forEach((e, j) => { if (e) out.push({ e, idx: CA_IDX + j }); });
  for (const x of sharedFx(f)) out.push(x);
  if (f.grantFx) f.grantFx.forEach((g, j) => { if (G && (g.until === 'battle' ? g.battleNo === G.battleNo : g.turnNo === G.turnNo)) out.push({ e: g.e, idx: GRANT_IDX + j }); });      // v0.205 GRANT_FX: a temporarily granted effect (this turn / this battle)
  return G && (trashLocked(f) || heavyLocked(f)) ? [] : G && !fxLockBusy && (card.type === 'Spirit' || card.type === 'Ultimate') && fxLocked(f) ? out.filter(({ e }) => e.trigger === 'STATIC') : G && card.type === 'Nexus' && [G.p.player, G.p.opponent].some(p => p.nexus.includes(f) && nexusLocked(G.p[other(p.key)], f)) ? [] : G && card.type === 'Nexus' && [G.p.player, G.p.opponent].some(p => p.nexus.includes(f) && G.p[other(p.key)].nexusLockLv1) ? out.filter(({ e }) => !(e.lv && e.lv.includes(1))) : out;      // v617 NEXUS_LOCK lv1
}
/* effect field share {match}: All For One: "give this Spirit and every <match> card you control, pre-advent cards included, the effect ...". The holder's level opens it; a copy
   counts "once per turn" by the name of its holder (official Q&A BS62-061). */
let SHARE_IDS = null, _shareBusy = false;
const shareIds = () => SHARE_IDS || (SHARE_IDS = new Set(Object.keys(CARDS).filter(k => CARDS[k] && (CARDS[k].effects || []).some(e => e.share))));
function sharedFx(f) {
  const out = []; if (_shareBusy || !G || !shareIds().size) return out;
  const o = ownerOf(f); if (!o || !fieldList(o).includes(f)) return out;
  for (const h of o.spirits) {
    if (h === f || !shareIds().has(h.id)) continue;
    _shareBusy = true; let L = 0; try { L = lvNo(h); } finally { _shareBusy = false; }
    CARDS[h.id].effects.forEach((e, j) => {
      if (!e.share || (e.lv && !e.lv.includes(L)) || ![f].concat(f.caSrc ? [f.caSrc] : []).some(x => fxMatch(CARDS[x.id], e.share.match, x))) return;
      const x = Object.assign({}, e, { onceKey: 'share:' + CARDS[h.id].name + ':' + j }); delete x.lv; delete x.share; out.push({ e: x, idx: 'S' + h.uid + ':' + j });
    });
  }
  return out;
}
/* a Field-type Magic on the Field works like a card there: its effects with zone 'field' */
const fieldMagOn = p => p.fieldMag && p.fieldMag.length ? fieldList(p).concat(p.fieldMag) : fieldList(p);
const nMatchOk = v => !!v && Number.isInteger(v.n) && v.n >= 1 && hasMatch(v.match) && Object.keys(v).every(k => k === 'n' || k === 'match');
/* conditions: fieldMagicGe {n, match} = your Magic cards on the Field; anyFieldGe {n, match} = cards of either player's Field */
const FX_COND4 = {
  fieldMagicGe: { ok: nMatchOk, is: (o, v) => (o.fieldMag || []).filter(x => fxMatch(CARDS[x.id], v.match, x)).length >= v.n },
  anyFieldGe: { ok: nMatchOk, is: (o, v) => [G.p.player, G.p.opponent].flatMap(fieldList).filter(x => fxMatch(CARDS[x.id], v.match, x)).length >= v.n },
};
Object.assign(FX_COND2, FX_COND4); for (const k of Object.keys(FX_COND4)) FX_COND_KEYS.add(k);
/* LIFE_LIMIT {both?}: "during this turn, your Life can only be reduced by one": counted from now on, attacks, effects and own payments together (official Q&A BS49-017, BS63-086) */
const lifeLim = p => Math.min(lifeFxOneLeft(p), lifeLim0(p)), lifeLim0 = p => p.lifeLim && G && p.lifeLim.t === G.turnNo && (p.lifeLim.b == null || p.lifeLim.b === G.battleNo) ? p.lifeLim.left : 99;
const lifeLimUse = (p, m) => { if (m > 0 && lifeFxOneLeft(p) < 99) p.lifeFxOne = G.turnNo; if (m > 0 && lifeLim0(p) < 99) p.lifeLim.left = Math.max(0, p.lifeLim.left - m); };
FX_ACTIONS.LIFE_LIMIT = { chk: a => (a.both == null || a.both === true) && (a.battle == null || a.battle === true) && kwKeys(a, ["both", "battle"]), txt: a => `during this turn, ${a.both ? 'both players\' Life' : 'your Life'} can only be reduced by one`, can: () => true,
  run: async (c, a) => { for (const p of a.both ? [c.p, c.opp] : [c.p]) p.lifeLim = { t: G.turnNo, b: a.battle && lifeLim(p) > 1 ? G.battleNo : p.lifeLim && lifeLim(p) <= 1 ? p.lifeLim.b : null, left: Math.min(1, lifeLim(p)) }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${a.both ? 'both players\' Life' : poss(c.p) + ' Life'} can only be reduced by one this turn.`); io.view({ type: 'board' }); } };
/* OPP_SUMMON_LOCK {costLe}: during this turn the opponent can't summon Spirits/Ultimates/Braves of that cost or less (BS33-004) */
FX_ACTIONS.OPP_SUMMON_LOCK = { chk: a => Number.isInteger(a.costLe) && a.costLe >= 0 && a.costLe <= 30 && kwKeys(a, ['costLe', 'thruOpp', 'hand']) && (a.hand == null || a.hand === true) && (a.thruOpp == null || a.thruOpp === true), txt: a => `${a.thruOpp ? 'until the end of the next opposing turn' : 'during this turn'}, the opponent can't summon Cost ${a.costLe} or less Spirits/Ultimates/Braves`, can: () => true,
  run: async (c, a) => { c.opp.sumLock = { hand: !!a.hand, t: G.turnNo, thru: a.thruOpp ? G.turnNo + (G.active === c.opp.key ? 0 : 1) : 0, le: Math.max(a.costLe, c.opp.sumLock && c.opp.sumLock.t === G.turnNo ? c.opp.sumLock.le : 0) }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${poss(c.opp)} Cost ${a.costLe} or less Spirits, Ultimates and Braves can't be summoned this turn.`); } };
const sumLocked = (p, k) => !!p.sumLock && !!G && (p.sumLock.t === G.turnNo || p.sumLock.thru >= G.turnNo) && (p.sumLock.hand ? ['Spirit', 'Brave'].includes(k.type) && p.hand.some(h => CARDS[h.id] === k) : ['Spirit', 'Ultimate', 'Brave'].includes(k.type)) && k.cost <= p.sumLock.le;
/* ---- face-down cards under a card: inst.fd. They are no pre-advent cards; they stay while the card keeps its place or enters the Soul State and are discarded when it leaves. ---- */
function fdDrop(p, i) { if (!i.fd || !i.fd.length) return; p.trash.push(...i.fd); log(`${i.fd.length} face-down card(s) under ${CARDS[i.id].name} go to the Trash.`); i.fd = []; }
const fdHosts = p => fieldList(p).concat(p.soulState, ...fieldList(p).map(s => s.under || []));
const fdCount = p => fdHosts(p).reduce((a, i) => a + (i.fd ? i.fd.length : 0), 0);
const fdMatch = a => a.match == null || hasMatch(a.match);
/* FACE_DOWN {n, match?} (Load: under your matching cards, Soul State and pre-advent cards included) / {n, opp:true, match?} (Poison Blade: the opposing decktop, under opposing Spirits/Ultimates).
   The n cards may be divided. upToN: until that many are under one card (Steel Load). */
FX_ACTIONS.FACE_DOWN = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && (a.opp == null || a.opp === true) && (a.upToN == null || a.upToN === true) && fdMatch(a) && (a.opp || !!a.match) && kwKeys(a, ['n', 'opp', 'match', 'upToN']),
  txt: a => a.opp ? `put ${a.n} card(s) from the opposing decktop face-down under opposing Spirits/Ultimates` : `put ${a.upToN ? 'cards until there are ' : ''}${a.n} card(s) from your decktop face-down under your matching card`,
  cands: (c, a) => (a.opp ? c.opp.spirits.filter(t => !fxImmune(c.opp, t, c)) : fdHosts(c.p)).filter(t => fxMatch(CARDS[t.id], a.match, t) && (!a.upToN || (t.fd || []).length < a.n)),
  can: (c, a) => (a.opp ? c.opp : c.p).deck.length > 0 && FX_ACTIONS.FACE_DOWN.cands(c, a).length > 0,
  run: async (c, a) => {
    c.ctx.did = false; const q = a.opp ? c.opp : c.p; let t = null;
    for (let k = 0; k < a.n && q.deck.length; k++) {
      const L = a.upToN && t ? [t] : FX_ACTIONS.FACE_DOWN.cands(c, a); if (!L.length || (a.upToN && t && t.fd.length >= a.n)) break;
      const F = L.every(x => fieldList(q).includes(x));
      t = c.p.cpu || L.length === 1 ? L.slice().sort((x, y) => (a.opp ? bpOf(y) - bpOf(x) : 0))[0] : F ? await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Put a face-down card under which card (glowing)?`) : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, 'Put a face-down card under which card?');
      if (!t) break; t.fd = (t.fd || []).concat(q.deck.shift()); c.ctx.did = true;
      log(`A card from ${poss(q)} decktop goes face-down under ${CARDS[t.id].name}.`);
    }
    io.view({ type: 'board' });
  } };
/* SHOOT {n, match}: discard n face-down cards from under your matching cards (the cost of Fast Draw). A card discarded this way hears FAST_DRAWN. */
FX_TRIGGERS.push('FAST_DRAWN'); FX_TRIGGER_TEXT.FAST_DRAWN = 'When this card is discarded by your Fast Draw';
FX_ACTIONS.SHOOT = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 10 && hasMatch(a.match) && kwKeys(a, ['n', 'match']), txt: a => `discard ${a.n} face-down card(s) from under your matching card`,
  pool: (c, a) => fdHosts(c.p).filter(t => fxMatch(CARDS[t.id], a.match, t)).flatMap(t => (t.fd || []).map(x => ({ t, x }))),
  can: (c, a) => FX_ACTIONS.SHOOT.pool(c, a).length >= a.n,
  run: async (c, a) => {
    c.ctx.did = false; if (!FX_ACTIONS.SHOOT.can(c, a)) return; const got = [];
    for (let k = 0; k < a.n; k++) {
      const L = FX_ACTIONS.SHOOT.pool(c, a), x = c.p.cpu || L.length === 1 ? L[0].x : await chooseCard(c, L.map(o => o.x), `✨ ${CARDS[c.src.id].name}`, 'Discard which face-down card?'), o = L.find(q => q.x === x) || L[0];
      removeFrom(o.t.fd, o.x); c.p.trash.push(o.x); got.push(o.x);
    }
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${got.map(x => CARDS[x.id].name).join(', ')} discarded from under a card.`);
    for (const x of got) for (const e of CARDS[x.id].effects || []) if (e.trigger === 'FAST_DRAWN' && !G.over && c.p.trash.includes(x)) await runActions({ p: c.p, opp: c.opp, src: x, ctx: {} }, e, 'FAST_DRAWN');
  } };
/* BUNSHIN {n}: up to n cards from your decktop become face-down Spirits (Cost 0, "Bunshin", Lv1 3000 BP, a Green symbol) with at least one core from the Reserve. The card is the one
   face-down card under a Token Spirit, so it goes to the Trash whichever way the Spirit leaves. */
const BUNSHIN_ID = 'BUNSHIN';
FX_ACTIONS.BUNSHIN = { chk: a => Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 && kwKeys(a, ['n']), txt: a => `put up to ${a.n} card(s) from your decktop face-down onto your Field as Bunshin Spirits, each with a core or more from the Reserve`,
  can: c => c.p.deck.length > 0 && c.p.reserve.n + (c.p.reserve.soul ? 1 : 0) > 0 && !!CARDS[BUNSHIN_ID],
  run: async (c, a) => {
    const p = c.p; c.ctx.did = false; let want = a.n;
    if (!p.cpu && a.n > 1) want = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'How many Bunshin Spirits?', buttons: Array.from({ length: a.n }, (_, k) => ({ label: String(a.n - k), cls: 'primary', value: a.n - k })) }, p.key) || 1;
    for (let k = 0; k < want && FX_ACTIONS.BUNSHIN.can(c, a); k++) {
      const left = Math.max(1, p.reserve.n - (want - k - 1)); let n = 1;
      if (!p.cpu && left > 1) n = await ask({ title: '✨ Bunshin', peek: true, html: 'How many cores from your Reserve go onto it?', buttons: [1, 2, 3, left].filter((v, i, L) => v <= left && L.indexOf(v) === i).map(v => ({ label: String(v), cls: v === 1 ? 'primary' : '', value: v })) }, p.key) || 1;
      const t = mkInst(BUNSHIN_ID); t.token = true; t.summonedTurn = G.turnNo; t.fd = [p.deck.shift()];
      if (p.reserve.n) { t.cores = Math.min(n, p.reserve.n); p.reserve.n -= t.cores; } else { p.reserve.soul = false; t.soul = true; }
      p.spirits.push(t); c.ctx.did = true; log(`${who(p)} ${p.cpu ? 'puts' : 'put'} a Bunshin Spirit onto the Field.`);
    }
    io.view({ type: 'board' });
  } };
/* STATIC ULT_HAND {colors}: Ultimate Hand: once per turn a Burst card of that colour whose condition is met can be activated from the Hand; "can't activate Bursts" does not stop it. */
STATIC_FLAGS.push('ULT_HAND'); STATIC_PARSE.ULT_HAND = (e, o) => { if (e.to !== 'self') return 'ULT_HAND needs to:"self"'; if (!Array.isArray(e.colors) || !e.colors.length || e.colors.some(x => !COLORS.includes(x))) return '"colors" must be a list of colours'; o.colors = e.colors.slice(); return null; };
async function ultHandBurst(owner, trigger, ctx) {
  if (!G || G.over || !owner.hand.length || (owner.onceUsed && owner.onceUsed.ultHand === G.turnNo)) return false;
  const cols = owner.spirits.flatMap(s => fxEntries(s).filter(({ e }) => e.trigger === 'STATIC' && e.flag === 'ULT_HAND' && (!e.lv || e.lv.includes(lvNo(s)))).flatMap(({ e }) => e.colors)); if (!cols.length) return false;
  const seen = new Set();
  for (const h of owner.hand.slice()) {
    if (!CARDS[h.id].burst || seen.has(h.id) || !fxMatch(CARDS[h.id], { color: cols })) continue; seen.add(h.id);
    if (await maybeBurst1(owner, trigger, Object.assign({}, ctx, { fromHand: h }))) { owner.onceUsed = owner.onceUsed || {}; owner.onceUsed.ultHand = G.turnNo; return true; }
  }
  return false;
}
/* SHOWDOWN {oppPicks?}: Showdown / Bushido: compare the BP of this Spirit and one opposing Spirit; the one with equal or lower BP is destroyed (a BP comparison, not an effect). The action "did"
   something only when just the opposing Spirit was destroyed: the reward follows with if:{prev:true}. */
FX_ACTIONS.SHOWDOWN = { chk: a => (a.oppPicks == null || a.oppPicks === true) && kwKeys(a, ['oppPicks']), txt: a => `compare the BP of this Spirit and an opposing Spirit${a.oppPicks ? ' the opponent chooses' : ''}; the one with equal or lower BP is destroyed`,
  cands: c => c.opp.spirits.filter(t => CARDS[t.id].type.replace('Token ', '') === 'Spirit' && !fxImmune(c.opp, t, c)), can: c => c.p.spirits.includes(c.src) && FX_ACTIONS.SHOWDOWN.cands(c).length > 0,
  run: async (c, a) => {
    c.ctx.did = false; const L = FX_ACTIONS.SHOWDOWN.cands(c); if (!c.p.spirits.includes(c.src) || !L.length) return;
    const by = a.oppPicks ? c.opp : c.p, s = L.slice().sort((x, y) => bpOf(y) - bpOf(x)), t = L.length === 1 ? L[0] : by.cpu ? (a.oppPicks ? s[0] : s.find(x => bpOf(x) < bpOf(c.src)) || s[s.length - 1]) : by === c.p ? await fxPickTarget(c, L, `⚔️ <b>${esc(CARDS[c.src.id].name)}</b><br>Compare BP with which opposing Spirit (glowing)?`)
      : L.find(x => x.uid === 0) || await (async () => { const u = await pickFromField({ text: `⚔️ <b>${esc(CARDS[c.src.id].name)}</b><br>Choose your Spirit for the BP comparison.`, uids: L.map(x => x.uid) }, by.key); return L.find(x => x.uid === u) || s[0]; })();
    if (!t) return;
    const m = bpOf(c.src), o = bpOf(t), safe = x => (!!G.attacker && x.noBpDestroy === G.battleNo) || x.noBpTurn === G.turnNo || bpCompareLocked(x);
    log(`${CARDS[c.src.id].name} (BP ${m}) against ${CARDS[t.id].name} (BP ${o}).`); newWave();
    if (m >= o && !safe(t)) removeSpirit(c.opp, t, 'destroyed', 'battle'); if (m <= o && !safe(c.src)) removeSpirit(c.p, c.src, 'destroyed', 'battle');
    c.ctx.did = !c.opp.spirits.includes(t) && c.p.spirits.includes(c.src); checkDepletion(c.p); checkDepletion(c.opp); io.view({ type: 'board' });
  } };
/* STATIC DISPERSE {n}: Dispersion: while this Spirit battles, a Magic you use whose effect targets one opposing Spirit/Ultimate targets n. shortcut: the target actions below only; add others when a card needs them */
STATIC_FLAGS.push('DISPERSE'); STATIC_PARSE.DISPERSE = (e, o) => { if (e.to !== 'self') return 'DISPERSE needs to:"self"'; if (!Number.isInteger(e.n) || e.n < 2 || e.n > 5) return '"n" must be 2-5'; o.n = e.n; return null; };
const DISPERSE_N = { DESTROY: 'n', BOUNCE_OPP: 'n', EXHAUST_OPP: 'n', HEAVY_EXHAUST_OPP: 'n', BP_MINUS: 'targets' };
function disperse(c, a) {
  const f = DISPERSE_N[a.do]; if (!f || c.burst || !G || !c.src || CARDS[c.src.id].type !== 'Magic' || a.all || a.nexus || (a[f] != null && a[f] !== 1) || a.kind === 'nexus') return a;
  let n = 1; for (const s of [G.attacker, G.blocker]) if (s && c.p.spirits.includes(s)) for (const { e } of fxEntries(s)) if (e.trigger === 'STATIC' && e.flag === 'DISPERSE' && (!e.lv || e.lv.includes(lvNo(s)))) n = Math.max(n, e.n);
  if (n > 1) log(`Dispersion: ${CARDS[c.src.id].name} targets up to ${n}.`);
  return n > 1 ? Object.assign({}, a, { [f]: n }) : a;
}
/* SWAP_IN {match, with?, subject?, oncePer?}: this card in the Hand changes places with your Spirit, refreshed (Equip, Super Transform: subject:true = the Spirit that attacked or blocked);
   self:true: this Spirit changes places with a <match> card in the Hand, refreshed (NT-D). oncePer: the keyword is used once per turn by a player. */
FX_ACTIONS.SWAP_IN = { chk: a => hasMatch(a.match) && ['subject', 'self'].every(k => a[k] == null || a[k] === true) && (a.oncePer == null || (typeof a.oncePer === 'string' && a.oncePer.length < 20)) && kwKeys(a, ['match', 'subject', 'self', 'oncePer']),
  txt: a => a.self ? 'this Spirit changes places with a matching card in your Hand, refreshed' : `change places with ${a.subject ? 'that' : 'your matching'} Spirit, refreshed${a.oncePer ? ' (once per turn)' : ''}`,
  used: (p, a) => !!a.oncePer && !!p.onceUsed && p.onceUsed['kw:' + a.oncePer] === G.turnNo,
  pairs: (c, a) => FX_ACTIONS.SWAP_IN.used(c.p, a) ? [] : a.self ? (c.p.spirits.includes(c.src) ? c.p.hand.filter(h => CARDS[h.id].type === 'Spirit' && fxMatch(CARDS[h.id], a.match)).map(h => [h, c.src]) : [])
    : c.p.hand.includes(c.src) ? c.p.spirits.filter(t => (!a.subject || t === c.ctx.subject || t === c.ctx.attacker) && fxMatch(CARDS[t.id], a.match, t)).map(t => [c.src, t]) : [],
  can: (c, a) => FX_ACTIONS.SWAP_IN.pairs(c, a).length > 0,
  run: async (c, a) => {
    c.ctx.did = false; const P = FX_ACTIONS.SWAP_IN.pairs(c, a); if (!P.length) return;
    const k = P.length === 1 ? P[0][a.self ? 0 : 1] : c.p.cpu ? P[0][a.self ? 0 : 1] : a.self ? await chooseCard(c, P.map(x => x[0]), `✨ ${CARDS[c.src.id].name}`, 'Change places with which card?', true) : await fxPickTarget(c, P.map(x => x[1]), `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit to change places with (glowing).`);
    const pr = P.find(x => x[a.self ? 0 : 1] === k); if (!pr) return;
    if (a.oncePer) { c.p.onceUsed = c.p.onceUsed || {}; c.p.onceUsed['kw:' + a.oncePer] = G.turnNo; }
    const s = c.src; await FX_ACTIONS.SWAP_HAND_WITH_FIELD.run(Object.assign({}, c, { src: pr[0], ctx: c.ctx, swapWith: pr[1] }), { match: {} }); c.src = s;
    if (c.p.spirits.includes(pr[0])) { pr[0].exhausted = false; pr[0].heavy = false; c.ctx.did = true; }
  } };
/* Kagemusha for effects without a pick ("all", "each"): the owner is asked once before the action; the effect then reaches only the summoned Spirit (every other card of the owner is out of it) */
const kageCards = p => p.hand.filter(h => CARDS[h.id] && CARDS[h.id].targetSummon && (CARDS[h.id].targetSummon.soul || CARDS[h.id].targetSummon.any) && summonOK(p, CARDS[h.id]) && canPlacePaid(p, h));
let kageAll = async function (c, a) {
  const o = c.opp, X = FX_ACTIONS[a.do]; if (!(a.all || /_ALL/.test(a.do)) || !X || !o || o === c.p || G.kageOnly || c.ctx.tenmaDone) return null;
  const hit = o.spirits.filter(s => (s.soul || kageCards(o).some(h => CARDS[h.id].targetSummon.any)) && !fxImmune(o, s, c) && (X.cands ? X.cands(c, a).includes(s) : fxMatch(CARDS[s.id], a.match, s))); if (!hit.length || !kageCards(o).length) return null;
  const t = await tenmaRedirect(c, hit[0]); return t !== hit[0] ? t : null;
}
let kageOut = (owner, t) => !!G && !!G.kageOnly && ownerOf(G.kageOnly) === owner && t !== G.kageOnly;
