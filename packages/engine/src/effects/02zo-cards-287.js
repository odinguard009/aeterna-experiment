/* Card input of v0.287.0: small generic additions (schema 703). */
/* OPP_ORACLE: "when the opponent Core Charges" = an Oracle (a new Grandwalker Nexus sends its cards from the Deck), also when no card matched (official Q&A of BS63-004). */
FX_TRIGGERS.push('OPP_ORACLE'); FX_TRIGGER_TEXT.OPP_ORACLE = 'When the opponent Core Charges';
{ const X = FX_ACTIONS.DECK_TO_TRASH_CORES, run = X.run;
  X.run = async (c, a) => { const n = c.p.deck.length; await run(c, a); if (a.fresh && c.p.deck.length < n && !G.over) await fireFx(c.opp, 'OPP_ORACLE', null, { by: c.src }); }; }
/* LIFE_BACK_TURN: "during this turn, when your Life is reduced by the opponent, for each Life reduced, put a core from the Void to your Life". It holds when this card leaves; lifeBack runs where the Life reduction is answered. */
FX_ACTIONS.LIFE_BACK_TURN = { chk: a => kwKeys(a, []), txt: () => 'during this turn, each Life the opponent takes comes back from the Void', can: () => true,
  run: async c => { (c.p.lifeBackT = (c.p.lifeBackT || []).filter(x => x.t === G.turnNo)).push({ t: G.turnNo, src: c.src }); c.ctx.did = true; log(`${CARDS[c.src.id].name}: this turn each Life the opponent takes comes back.`); } };
async function lifeBack(p, n) {
  for (const x of (p.lifeBackT || []).filter(y => y.t === G.turnNo)) if (n > 0 && !G.over) await FX_ACTIONS.VOID_TO_LIFE.run({ p, opp: G.p[other(p.key)], src: x.src, ctx: {} }, { n });
}
/* UNAFFECTED_ALL_TURN {match}: "during this turn, all your X Spirits are unaffected by opposing effects" (those that come later too) */
FX_ACTIONS.UNAFFECTED_ALL_TURN = { chk: a => hasMatch(a.match) && kwKeys(a, ['match']), txt: () => 'during this turn, all your matching Spirits are unaffected by opposing effects', can: () => true,
  run: async (c, a) => { turnAll(c, c.p.key, { sets: { unaffTurn: 'turn', unaffB: false } }, { match: a.match }); for (const s of c.p.spirits) if (fxMatch(CARDS[s.id], a.match, s)) { s.unaffTurn = G.turnNo; s.unaffB = false; }
    c.ctx.did = true; log(`${CARDS[c.src.id].name}: matching Spirits are unaffected by opposing effects this turn.`); } };
/* STATIC UNAFFECTED with zone "removed": "while this card is in your Removed Zone, all your X are unaffected by ..." (CB24-023) */
let REM_IDS = null;
function removedGuard(owner, subject, pred) {
  if (!G || !owner || !subject || !owner.removed.length) return false;
  REM_IDS = REM_IDS || new Set(Object.keys(CARDS).filter(k => ((CARDS[k] || {}).effects || []).some(e => e.zone === 'removed')));
  return REM_IDS.size > 0 && owner.removed.some(r => REM_IDS.has(r.id) && CARDS[r.id].effects.some(e => e.zone === 'removed' && !e.cards && e.flag === 'UNAFFECTED' && fxMatch(CARDS[subject.id], e.match, subject) && (!pred || pred(e, r)) && fxIf(owner, G.p[other(owner.key)], e.if, { selfInst: r })));
}
/* a card on the Field whose Load / Fast Draw is printed only on its "During Set" effect is no Spirit with that keyword (official Q&A of BS63-041, BS63-050) */
const setOnlyKw = (card, i, kw) => !!i && !!G && !!card.mirage && /^(load|fast draw)$/i.test(kw) && !!ownerOf(i) && !(card.desc || card.text || '').split('\n').some(l => !/^During Set/.test(l) && l.toLowerCase().includes('{{' + kw.toLowerCase()));
/* NO_BURST_BY_THIS: "the opponent can't activate Burst effects via this effect": the cards this effect has just put into your Hand set off no Burst */
FX_ACTIONS.NO_BURST_BY_THIS = { chk: a => kwKeys(a, []), txt: () => 'the opponent can not activate Burst effects by this effect', can: () => true,
  run: async c => { for (const ev of G.evQ || []) if (ev.type === 'HAND_UP' && ev.key === c.p.key && ev.src === c.src) ev.noBurst = true; } };
/* DESTROY_OWN_NEXUS {match}: "by destroying an <X> you control" */
{ const D = FX_ACTIONS.DESTROY_OWN_NEXUS, { chk, run, can, txt } = D, list = (c, a) => c.p.nexus.filter(n => fxMatch(CARDS[n.id], a.match, n));
  D.chk = a => { const b = Object.assign({}, a); delete b.match; return (a.match == null || (hasMatch(a.match) && !a.noFx)) && chk(b); };
  D.txt = a => a.match ? 'destroying a matching Nexus you control' : txt(a);
  D.can = (c, a) => a && a.match ? list(c, a).length > 0 : !can || can(c, a);
  D.run = async (c, a) => { if (!a || !a.match) return run(c, a);
    const L = list(c, a); c.ctx.did = false; if (!L.length) return;
    const t = L.length === 1 || c.p.cpu ? L.slice().sort((x, y) => x.cores - y.cores)[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Nexus to destroy (glowing).`);
    if (!t) return; log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} is destroyed.`); removeNexus(c.p, t, 'destroyed'); c.ctx.did = true; io.view({ type: 'board' }); }; }
/* condition ctrlTwo [match, match]: "while you control both A and B": two different cards (official Q&A of CB24-077: one card with both names is not enough) */
const FX_COND13 = {
  ctrlTwo: { ok: v => Array.isArray(v) && v.length === 2 && v.every(hasMatch), is: (o, v) => { const F = fieldList(o), [A, B] = v.map(m => F.filter(f => fxMatch(CARDS[f.id], m, f))); return A.some(a => B.some(b => a !== b)); } } };
Object.assign(FX_COND2, FX_COND13); for (const k of Object.keys(FX_COND13)) FX_COND_KEYS.add(k);
/* match millsOpp: a card with "opposing Deck discarding / banishing effects" (BS66-044): its data has such an action, or a partial card prints it */
const MILLS = new Map();
function millsOpp(card, how) {
  if (how === 'banish') return /"do":"BANISH_OPP_DECK"/.test(JSON.stringify([card.effects, card.magic, card.burst])) || /banish[^.\n]{0,70}(opposing deck(?!.?discard)|both player)/i.test(card.text || card.desc || '');      // "Opposing Deck Banishing effects" only
  if (!MILLS.has(card)) MILLS.set(card, /"do":"(MILL_OPP\w*|CRUSH|\w*RUMBLE\w*|BANISH_OPP_DECK)"/.test(JSON.stringify([card.effects, card.magic, card.burst])) || /(discard|banish)[^.\n]{0,70}(opposing deck(?!.?discard)|both player)/i.test(card.text || card.desc || ''));
  return MILLS.get(card);
}
/* conditions: subjMark = how the subject was summoned this turn ("armed" = by Armed Intervention) */
const FX_COND14 = { subjMark: { ok: v => typeof v === 'string' && !!v, is: (o, v, x) => { const s = x && x.subject; return !!s && !!s.mark && s.mark.m === v && s.mark.t === s.summonedTurn; } } };
Object.assign(FX_COND2, FX_COND14); FX_COND_KEYS.add('subjMark');
/* REMAIN_BATTLE_TURN {match}: "during this turn, your <match> Spirits destroyed by an opposing Spirit via BP comparison can remain on the Field, exhausted" (BSC42-082) */
FX_ACTIONS.REMAIN_BATTLE_TURN = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), can: () => true, txt: () => 'during this turn, your matching Spirits destroyed by an opposing Spirit in a BP comparison remain on the Field, exhausted',
  run: async (c, a) => { c.p.remainBattle = { t: G.turnNo, match: a.match }; c.ctx.did = true; log(`${CARDS[c.src.id].name}: matching Spirits of ${who(c.p)} that lose a BP comparison this turn stay on the Field, exhausted.`); } };
{ const base = leaveHook;
  leaveHook = (p, s, why, battle) => {
    const r = p.remainBattle, foe = s === G.attacker ? G.blocker : G.attacker;
    if (why === 'destroyed' && battle && r && r.t === G.turnNo && !s.noRemain && p.spirits.includes(s) && CARDS[s.id].type === 'Spirit' && fxMatch(CARDS[s.id], r.match, s) && foe && CARDS[foe.id].type === 'Spirit') {
      s.exhausted = true; log(`${CARDS[s.id].name} remains on the Field, exhausted.`); return true; }
    return base(p, s, why, battle);
  }; }
/* FX_OFF_PICK {until, ult}: "during this turn / battle, the effects of an opposing Spirit (ult: /Ultimate) can't activate" */
const fxOffNow = f => f.fxOffT === G.turnNo || (!!f.fxOffB && f.fxOffB === G.battleNo && !!G.attacker);
FX_ACTIONS.FX_OFF_PICK = { chk: a => kwKeys(a, ['until', 'ult']) && ['turn', 'battle'].includes(a.until) && [undefined, true].includes(a.ult), txt: a => `the effects of an opposing Spirit${a.ult ? '/Ultimate' : ''} can't activate (this ${a.until})`,
  cands: (c, a) => c.opp.spirits.filter(t => (a.ult || !isUlt(t)) && !fxOffNow(t)), can: (c, a) => (a.until === 'turn' || !!G.attacker) && FX_ACTIONS.FX_OFF_PICK.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.FX_OFF_PICK.cands(c, a); c.ctx.did = false; if (!L.length) return;
    const t = c.p.cpu || L.length === 1 ? L.find(x => x === G.attacker || x === G.blocker) || L.slice().sort((x, y) => bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the opposing card whose effects can't activate (glowing).`); if (!t) return;
    if (a.until === 'turn') t.fxOffT = G.turnNo; else t.fxOffB = G.battleNo; c.ctx.did = true; log(`${CARDS[c.src.id].name}: the effects of ${CARDS[t.id].name} can't activate during this ${a.until}.`); io.view({ type: 'board' }); } };
/* burst "also" COUNTER_UP {if}: "when your counter increases to N or more, you can immediately activate this set card", before the other effects of that moment (official Q&A BS63-082) */
/* burst "also" OPP_COUNTER_UP {if}: "when the opposing counter increases to N or more, you can immediately activate this set card", before the other effects of that moment (official Q&A BS62-044) */
async function counterBurst(p) { for (const [q, w] of [[p, 'COUNTER_UP'], [G.p[other(p.key)], 'OPP_COUNTER_UP']]) if (!G.over && q.burst && !q.burst.mirage && ((CARDS[q.burst.id].burst || {}).also || {}).when === w) await maybeBurst(q, w, {}); }
/* LIFE_ON_USE_TURN {n}: "during this turn, when the opponent uses a Magic card / Accel, after that effect resolves, send an opposing Life to the Trash" */
FX_ACTIONS.LIFE_ON_USE_TURN = { chk: a => kwKeys(a, ['n']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 3, can: () => true, txt: a => `this turn, after each Magic card / Accel the opponent uses, send ${a.n} opposing Life to the Trash`,
  run: async (c, a) => { if (!c.p.useTax || c.p.useTax.t !== G.turnNo) c.p.useTax = { t: G.turnNo, L: [] }; c.p.useTax.L.push({ n: a.n, src: c.src }); c.ctx.did = true; log(`${CARDS[c.src.id].name}: this turn, each Magic card / Accel of ${who(c.opp)} costs a Life.`); } };
async function useTaxed(user) { G.lasting = true; try { await useTaxed0(user); } finally { G.lasting = false; } }
async function useTaxed0(user) { const h = G.p[other(user.key)], q = h.useTax; if (!q || q.t !== G.turnNo) return; for (const x of q.L) if (!G.over) await asResolving(() => FX_ACTIONS.OPP_LIFE_TO_TRASH.run({ p: h, opp: user, src: x.src, ctx: {} }, { do: 'OPP_LIFE_TO_TRASH', n: x.n })); }
/* REVEAL_PICK orAll {match}: "add either one <match>, or every <orAll> among them": asked after the reveal; the CPU takes the larger number */
/* "you can add every matching card among them" (REVEAL_PICK all + addMay): the player may decline the whole add */
async function mayAll(c, a, nm) { const L = c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.match)); return !a.addMay || c.p.cpu || !L.length || (await ask({ title: `✨ ${nm}`, peek: true, wide: true, html: `Add ${L.length === 1 ? 'this card' : `these ${L.length} cards`} to your Hand?`, cards: cardIds(L), buttons: [{ label: 'Add', cls: 'primary', value: true }, { label: 'Skip', cls: 'cancel', value: false }] }, c.p.key)) === true; }
async function wantsAll(c, a, nm) {
  const one = c.p.revealed.some(x => fxMatch(CARDS[x.id], a.match)), L = c.p.revealed.filter(x => fxMatch(CARDS[x.id], a.orAll)); if (!L.length) return false; if (!one || c.p.cpu) return !one || L.length > 1;
  return (await ask({ title: `✨ ${nm}`, peek: true, wide: true, html: `Add every one of these ${L.length} card(s), or choose one other card?`, cards: cardIds(L), buttons: [{ label: `Add all ${L.length}`, cls: 'primary', value: true }, { label: 'Choose one', cls: 'blue', value: false }] }, c.p.key)) === true; }
/* STAGE_GUARD_PICK {match}: "during this battle, one of your <match> Spirits can't be blocked, and when it would leave the Field due to opposing effects, you can return it to the Hand" (BSC43-076) */
FX_ACTIONS.STAGE_GUARD_PICK = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => "one of your matching Spirits can't be blocked in this battle and may return to your Hand when an opposing effect removes it",
  cands: (c, a) => c.p.spirits.filter(t => fxMatch(CARDS[t.id], a.match, t)), can: (c, a) => !!G.attacker && FX_ACTIONS.STAGE_GUARD_PICK.cands(c, a).length > 0,
  run: async (c, a) => {
    const L = FX_ACTIONS.STAGE_GUARD_PICK.cands(c, a); c.ctx.did = false; if (!L.length) return;
    const t = c.p.cpu || L.length === 1 ? L.find(x => x === G.attacker || x === G.blocker) || L[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit to protect (glowing).`); if (!t) return;
    t.noBlockBtl = G.battleNo; const e = parseEffects([{ trigger: 'LEAVES', optional: true, if: { byOppFx: true }, actions: [{ do: 'SELF_TO_HAND' }] }]).effects[0];
    (t.grantFx = t.grantFx || []).push({ e, until: 'battle', turnNo: G.turnNo, battleNo: G.battleNo }); c.ctx.did = true; log(`${CARDS[c.src.id].name}: ${CARDS[t.id].name} can't be blocked in this battle.`); io.view({ type: 'board' }); } };
/* STATIC NAME_GIVE {to:'own', match, also: name}: "all your <match> are also treated as <name>": Spirits on the Field only (official Q&A BS62-054) */
STATIC_FLAGS.push('NAME_GIVE'); STATIC_PARSE.NAME_GIVE = (e, o) => { if (e.to !== 'own' || !e.match || !Array.isArray(e.match.name) || typeof e.also !== 'string' || !e.also) return 'needs to:"own", "match" {name} and "also" (a name)'; o.match = e.match; o.also = e.also; return null; };
function givenName(card, inst) {
  const o = inst && G && G.p ? ownerOf(inst) : null; if (!o || !o.spirits.includes(inst)) return ''; let add = '';
  for (const h of fieldList(o)) for (const e of CARDS[h.id].effects || []) if (e.flag === 'NAME_GIVE' && (!e.lv || e.lv.includes(lvNo(h))) && !fxLocked(h) && e.match.name.some(n => nameHas(card.name, n))) add += ' ' + e.also;
  return add; }
/* the name a condition ("if you control any <name>") reads: the printed one and every "also treated as" */
const condName = f => (CARDS[f.id].name + alsoNamed(CARDS[f.id], f)).toLowerCase();
function trashSummonLock(p, inst) {      // v422 OPP_TRASH_SUMMON_LOCK (Shimavajdra): the opponent summons from the Trash -> this turn the effects of one of their Spirits can't activate
  if (!G || !p.trash.includes(inst)) return;
  const foe = G.p[other(p.key)];
  // each copy stops one opposing Spirit (official Q&A: two copies stop two), the summoned one first. shortcut: the player is not asked for another target, when somebody wants one
  const n = fieldList(foe).reduce((k, src) => k + (CARDS[src.id].effects || []).filter(e => e.trigger === 'STATIC' && e.flag === 'OPP_TRASH_SUMMON_LOCK' && (!e.lv || e.lv.includes(lvNo(src))) && fxIf(foe, p, e.if, { selfInst: src })).length, 0); if (!n) return;
  const more = p.spirits.filter(t => t !== inst && !isUlt(t) && !fxOffNow(t)).sort((x, y) => bpOf(y) - bpOf(x));
  for (const t of (CARDS[inst.id].type === 'Spirit' ? [inst] : []).concat(more).slice(0, n)) { t.fxOffT = G.turnNo; log(`The effects of ${poss(p)} ${CARDS[t.id].name} can't activate during this turn.`); }
}
/* ---- fifth batch (schema 707) ---- */
/* what destroyed a card: killedBy = the card whose effect did it, killedOn = that card was on the Field, killedFoe = the Spirit / Ultimate that beat it in battle (OPP_DESTROY_NO_FX: bySrc, byField) */
function killMark(p, s, how) {
  const src = G && G.fxSrc, foe = how === 'battle' && G ? (s === G.attacker ? G.blocker : G.attacker) : null;
  s.killedFoe = foe ? foe.id : null; s.killedBy = !foe && src ? src.id : null; s.killedOn = !!s.killedBy && !!ownerOf(src);
}
/* MILL upTo: how many cards; the CPU keeps 10 in its Deck */
async function millN(c, n) {
  const m = Math.min(n, c.p.deck.length); if (m < 2) return m; if (c.p.cpu) return Math.max(1, Math.min(m, c.p.deck.length - 10));
  const v = await ask({ title: `✨ ${CARDS[c.src.id].name}`, peek: true, html: 'Discard how many cards from your decktop?', buttons: Array.from({ length: m }, (_, i) => ({ label: String(m - i), cls: i ? 'blue' : 'primary', value: m - i })) }, c.p.key); return Number.isInteger(v) ? v : m; }
/* STATIC BOMBARD_N {n}: "the number of cards revealed by the "Bombardment"-named effects of your "Z" becomes n" (BS76-005): REVEAL_LIFE_RESERVE of a card named "Z" that prints that effect name */
STATIC_FLAGS.push('BOMBARD_N'); STATIC_PARSE.BOMBARD_N = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match) || !Number.isInteger(e.n) || e.n < 1 || e.n > 5) return 'needs to:"own", "match" and "n" 1-5'; o.match = e.match; o.n = e.n; return null; };
function bombardN(c, n) {
  const k = CARDS[c.src.id]; if (!/Bombardment/.test(k.text || k.desc || '')) return n;
  for (const f of fieldList(c.p)) for (const { e } of fxEntries(f)) if (e.trigger === 'STATIC' && e.flag === 'BOMBARD_N' && (!e.lv || e.lv.includes(lvNo(f))) && fxMatch(k, e.match, c.src) && fxIf(c.p, c.opp, e.if || {}, { selfInst: f })) return e.n;
  return n; }
/* SHOW_HAND {match}: "by showing a <X> from your Hand to the opponent" (it stays in the Hand) */
FX_ACTIONS.SHOW_HAND = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'show a matching card from your Hand', cands: (c, a) => c.p.hand.filter(h => h !== c.src && fxMatch(CARDS[h.id], a.match)), can: (c, a) => FX_ACTIONS.SHOW_HAND.cands(c, a).length > 0,
  run: async (c, a) => { const h = FX_ACTIONS.SHOW_HAND.cands(c, a)[0]; c.ctx.did = !!h; if (h) log(`${CARDS[c.src.id].name}: ${who(c.p)} ${c.p.cpu ? 'shows' : 'show'} ${CARDS[h.id].name} from the Hand.`); } };
/* DISCARD_THIS_HAND: "by discarding this card from your Hand" */
FX_ACTIONS.DISCARD_THIS_HAND = { chk: a => kwKeys(a, []), txt: () => 'discard this card from your Hand', can: c => c.p.hand.includes(c.src),
  run: async c => { c.ctx.did = removeFrom(c.p.hand, c.src); if (!c.ctx.did) return; c.p.trash.push(c.src); log(`${CARDS[c.src.id].name} is discarded from the Hand.`); io.view({ type: 'board' }); } };
/* BANISH_SELF also from the Trash: "by banishing this card from the Trash" */
{ const X = FX_ACTIONS.BANISH_SELF, { can, run } = X; X.can = c => c.p.trash.includes(c.src) || can(c);
  X.run = async c => { if (!c.p.trash.includes(c.src)) return run(c); removeFrom(c.p.trash, c.src); toBanished(c.p, c.src); c.ctx.did = true; log(`${CARDS[c.src.id].name} is banished from the Trash.`); io.view({ type: 'board' }); }; }
/* conditions: discardedSelf = this very card is among the discarded ones; ctrlOrSoul {match} = such a card on your Field or in your Soul State */
const FX_COND15 = {
  discardedSelf: { ok: v => v === true, is: (o, v, x) => !!x && !!x.selfInst && (x.discarded || []).includes(x.selfInst) },
  ctrlOrSoul: { ok: hasMatch, is: (o, v) => fieldList(o).concat(o.soulState).some(f => fxMatch(CARDS[f.id], v, f)) } };
Object.assign(FX_COND2, FX_COND15); for (const k of Object.keys(FX_COND15)) FX_COND_KEYS.add(k);
/* STAGE_GUARD_PICK plain: only "can't be blocked during this battle" */
{ const X = FX_ACTIONS.STAGE_GUARD_PICK, { chk, txt, run } = X, bare = a => { const q = Object.assign({}, a); delete q.plain; return q; };
  X.chk = a => [undefined, true].includes(a.plain) && chk(bare(a)); X.txt = a => a.plain ? "one of your matching Spirits can't be blocked in this battle" : txt(a);
  X.run = async (c, a) => { const was = new Map(c.p.spirits.map(s => [s, (s.grantFx || []).length])); await run(c, bare(a)); if (a.plain) for (const [s, n] of was) if (s.grantFx && s.grantFx.length > n) s.grantFx.length = n; }; }
/* ---- sixth batch (schema 708) ---- */
/* COMBINE_THIS: "you can brave this Spirit-condition Brave to any Spirit you control in the same state as that Spirit": the state of the Spirit stays (official Q&A BS64-069) */
FX_ACTIONS.COMBINE_THIS = { chk: a => kwKeys(a, []), txt: () => 'combine this Brave with one of your Spirits, which keeps its state',
  cands: c => c.p.spirits.includes(c.src) && CARDS[c.src.id].brave ? c.p.spirits.filter(s => s !== c.src && CARDS[s.id].type === 'Spirit' && braveFits(c.src, s)) : [], can: c => FX_ACTIONS.COMBINE_THIS.cands(c).length > 0,
  run: async c => { const L = FX_ACTIONS.COMBINE_THIS.cands(c); c.ctx.did = false; if (!L.length) return;
    const s = c.p.cpu || L.length === 1 ? L.slice().sort((x, y) => (x.exhausted ? 1 : 0) - (y.exhausted ? 1 : 0) || bpOf(y) - bpOf(x))[0] : await fxPickTarget(c, L, `✨ <b>${esc(CARDS[c.src.id].name)}</b><br>Tap the Spirit to combine with (glowing).`); if (!s) return;
    const ex = s.exhausted; combineBrave(c.p, c.src, s); s.exhausted = ex; c.ctx.did = true; checkDepletion(c.p); io.view({ type: 'board' }); } };
/* REFRESH_ALL_SAFE {match}: "refresh all your Spirits/Nexuses with <X>, and during this turn, all the targets that refreshed are unaffected by opposing effects" (BS70-045) */
FX_ACTIONS.REFRESH_ALL_SAFE = { chk: a => kwKeys(a, ['match']) && hasMatch(a.match), txt: () => 'refresh all your matching Spirits/Nexuses; those are unaffected by opposing effects this turn',
  cands: (c, a) => c.p.spirits.filter(s => !isUlt(s)).concat(c.p.nexus).filter(t => t.exhausted && fxMatch(CARDS[t.id], a.match, t)), can: (c, a) => FX_ACTIONS.REFRESH_ALL_SAFE.cands(c, a).length > 0,
  run: async (c, a) => { let n = 0;
    for (const t of FX_ACTIONS.REFRESH_ALL_SAFE.cands(c, a)) { const h = t.heavy; refreshOne(t); if (t.exhausted && !(h && !t.heavy)) continue; n++; t.unaffTurn = G.turnNo; t.unaffB = false; log(`${CARDS[t.id].name} is refreshed and unaffected by opposing effects this turn.`); await fireFx(c.p, 'REFRESHED', t, {}); }
    c.ctx.did = n > 0; io.view({ type: 'board' }); } };
/* Removed Zone cards an opposing effect can't touch: the card says so itself ("in Hand/Removed Zone"), or a STATIC UNAFFECTED {zone:'removed', cards:true, match} among them covers it (BS69-043) */
function remSafe(x, o, c) {
  if (!c || !c.p || c.p === o) return false; if (zoneStatic(o, 'REMOVED_SAFE')) return true; if (x.faceDown) return false; const k = CARDS[x.id];
  return (k.handUnaffected === true && /Removed Zone is unaffected/.test(k.text || k.desc || '')) || o.removed.some(r => !r.faceDown && (CARDS[r.id].effects || []).some(e => e.zone === 'removed' && e.cards && fxMatch(k, e.match)));
}
/* conditions of OPP_MILLED / OPP_BANISHED: milled [types] = such a card is among them; byCrush = they were discarded by Crush. selfRemoved: this card is in your Removed Zone */
const FX_COND16 = {
  milled: { ok: v => Array.isArray(v) && v.length > 0 && v.every(t => ['Spirit', 'Ultimate', 'Nexus', 'Magic', 'Brave'].includes(t)), is: (o, v, x) => !!x && (x.milled || []).some(i => v.includes(CARDS[i.id].type)) },
  byCrush: { ok: v => v === true, is: (o, v, x) => !!x && !!x.crush },
  selfRemoved: { ok: v => v === true, is: (o, v, x) => !!x && !!x.selfInst && o.removed.includes(x.selfInst) } };
Object.assign(FX_COND2, FX_COND16); for (const k of Object.keys(FX_COND16)) FX_COND_KEYS.add(k);
/* SET_THIS_MIRAGE: "you can set this card from the Trash": the ordinary once-per-turn action of the Main Step with its Mirage cost; the Mirage set before goes to the Trash (official Q&A BS68-017) */
FX_ACTIONS.SET_THIS_MIRAGE = { chk: a => kwKeys(a, []), txt: () => 'set this card as your Mirage by paying its Mirage cost', can: c => (c.p.trash.includes(c.src) || c.p.hand.includes(c.src)) && mirageUsable(c.p, c.src),
  run: async c => { const p = c.p, x = c.src, k = CARDS[x.id]; c.ctx.did = false; if (!FX_ACTIONS.SET_THIS_MIRAGE.can(c)) return; const n = mirageCost(p, k); let plan = null;
    if (!p.cpu && wantPayChoice(p, n, 0)) { plan = await askPayment(p, k, n, 0); if (!plan) return; }
    payCost(p, n, plan); checkDepletion(p); await setMirageFree(p, x, true); p.mirageSetThisTurn = true; c.ctx.did = true; } };
/* STATIC KIND_DRAW_LOCK {n, match}: "if you control n or more <match> Spirits/Braves/Nexuses, the opponent can't draw via Brave/Nexus effects": Bursts of such cards and sources this card can't reach too (official Q&A CB25-021) */
STATIC_FLAGS.push('KIND_DRAW_LOCK'); STATIC_PARSE.KIND_DRAW_LOCK = (e, o) => { if (!hasMatch(e.match) || !Number.isInteger(e.n) || e.n < 1 || e.n > 9) return 'needs "match" and "n" 1-9'; o.match = e.match; o.n = e.n; return null; };
const braveFx = (src, e) => !!e && (bravesOf(src).some(b => (CARDS[b.id].effects || []).includes(e)) || (src.deadBrave || []).includes(e));
function kindDrawLocked(p) {
  const c = FX_CUR; if (!p || !c || !c.src || !CARDS[c.src.id]) return false;
  if (!['Brave', 'Nexus'].includes(CARDS[c.src.id].type) && !braveFx(c.src, c.fxE)) return false; const o = G.p[other(p.key)];
  return fieldList(o).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'KIND_DRAW_LOCK' && (!e.lv || e.lv.includes(lvNo(f))) && fxIf(o, p, e.if || {}, { selfInst: f })
    && fieldList(o).filter(x => !isUlt(x)).concat(...fieldList(o).map(bravesOf)).filter(x => fxMatch(CARDS[x.id], e.match, x)).length >= e.n));
}
/* STATIC SUMMON_FX_MUTE {to:'own', match}: "when you activate the (When Summoned/Advents) effect of a <match> Spirit, the opponent can't activate Burst effects due to that effect" (02d sets G.burstMute): the Burst can be
   activated, but its effect does nothing and the card goes to the Trash (official Q&A BS63-036) */
STATIC_FLAGS.push('SUMMON_FX_MUTE', 'DRAW_FX_MUTE');
/* STATIC DRAW_FX_MUTE {to:'own', match}: "when you draw via your <match> effect, the opponent can't activate 'when draw / when increase Hand' effects"; a Burst with such a condition still works (official Q&A BS71-RV004) */
for (const k of ['SUMMON_FX_MUTE', 'DRAW_FX_MUTE']) STATIC_PARSE[k] = (e, o) => { if (e.to !== 'own' || !hasMatch(e.match)) return 'needs to:"own" and "match"'; o.match = e.match; return null; };
/* p has drawn k cards: the event the "when the opponent draws" effects hear */
let drawnEv = function (p, k) {
  if (!k || !G || G.over || !G.evQ) return; const src = G.fxBy === p.key ? G.fxSrc : null, k0 = src && CARDS[src.id];
  const mute = !!k0 && withMirage(p).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'DRAW_FX_MUTE' && mirZoneOK(p, f, e) && (!e.lv || e.lv.includes(lvNo(f))) && fxMatch(k0, e.match, src)));
  G.evQ.push({ type: 'DRAWS', key: p.key, n: k, mute });
}
/* the Hand went up by the draw just before it */
const drawnUp = p => { const l = G.evQ[G.evQ.length - 1]; return !!l && l.type === 'DRAWS' && l.key === p.key && !!l.mute; };
/* DISCARD_THIS_REMOVED: "by discarding this card from the Removed Zone" */
FX_ACTIONS.DISCARD_THIS_REMOVED = { chk: a => kwKeys(a, []), txt: () => 'discard this card from the Removed Zone', can: c => c.p.removed.includes(c.src),
  run: async c => { c.ctx.did = removeFrom(c.p.removed, c.src); if (!c.ctx.did) return; c.p.trash.push(c.src); log(`${CARDS[c.src.id].name} is discarded from the Removed Zone.`); io.view({ type: 'board' }); } };
/* trashTrigger orSet: "by adding it to the Hand or setting it" (the effect sets it, so also when a Mirage was set this turn) */
async function addOrSet(c, x) {
  const p = c.p, k = CARDS[x.id], v = p.cpu ? (p.mirage ? 'hand' : 'set') : await ask({ title: `✨ ${k.name}`, peek: true, wide: true, html: `It was sent to the Trash by your Core Charge. Add it to your Hand, or set it as your Mirage${p.mirage ? ' (your set Mirage goes to the Trash)' : ''}?`, cards: cardIds([x]),
    buttons: [{ label: 'Add to Hand', cls: 'primary', value: 'hand' }, { label: 'Set as Mirage', cls: 'purple', value: 'set' }, { label: 'Keep in Trash', cls: 'cancel', value: 'no' }] }, p.key);
  if (v === 'set') { await setMirageFree(p, x); return true; } if (v !== 'hand') return false;
  removeFrom(p.trash, x); p.hand.push(x); log(`${k.name} is added to the Hand (${who(p)}).`); handUp(p, 1); return true;
}
/* "During Set": the STATIC of this flag on the set Mirage that covers t (NEXUS_SAFE_OPP in nexusGuarded 02z, CORE_SAFE floorN below), against opposing effects */
function mirageStatic(p, flag, t) {
  const m = p.mirage; if (!m || !m.mirage || !G.fxBy || G.fxBy === p.key || pierced(p, m)) return null;
  const x = fxEntries(m).find(({ e }) => e.trigger === 'STATIC' && e.zone === 'mirage' && e.flag === flag && fxMatch(CARDS[t.id], e.match, t) && fxIf(p, G.p[other(p.key)], e.if || {}, { selfInst: m })); return x ? x.e : null;
}
const mirageFloor = (p, t) => { const e = mirageStatic(p, 'CORE_SAFE', t); return e && !notNexus(e, t) ? e.mode : null; };
/* REVEAL_LIFE_RESERVE.miss on the other copies: "when your Bombardment did not reduce the opposing Life" hears the Bombardment of any copy, not only its own (BS37-X01, BS76-X02) */
async function missHeard(c) {
  for (const f of c.p.spirits.filter(x => x !== c.src && x.id === c.src.id)) for (const { e } of fxEntries(f)) {
    const a = (e.actions || []).find(x => x.do === 'REVEAL_LIFE_RESERVE' && x.miss);
    if (!a || G.over || (e.lv && !e.lv.includes(lvNo(f))) || !fxIf(c.p, c.opp, e.if || {}, { selfInst: f })) continue;
    for (const x of a.miss) await subAct({ ...c, src: f, ctx: {} }, x);
  }
}
