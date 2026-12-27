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
  return REM_IDS.size > 0 && owner.removed.some(r => REM_IDS.has(r.id) && CARDS[r.id].effects.some(e => e.zone === 'removed' && e.flag === 'UNAFFECTED' && fxMatch(CARDS[subject.id], e.match, subject) && (!pred || pred(e, r)) && fxIf(owner, G.p[other(owner.key)], e.if, { selfInst: r })));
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
function millsOpp(card) {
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
