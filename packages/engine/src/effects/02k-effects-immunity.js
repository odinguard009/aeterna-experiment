
/* =====================================================================
   v0.58 IMMUNITY (rules audit R3 item 2 + session E): every effect action that lists targets (FX_ACTIONS[k].cands) skips a card
   on the OPPOSING Field that is unaffected by this effect's source (fxImmune with the acting effect c). An action marked
   ignoreImmune ("cannot be prevented") keeps them: FAQ Q4 order "cannot be prevented" > "unaffected" > "cannot activate".
   Trash: a card with trashUnaffected ("this card in Trash is unaffected by any effects") is never picked from a Trash by an effect.
   ===================================================================== */
/* v432: `trashOpp` card flag = "this card in Trash is unaffected by opposing effects"; TRASH_SAFE_TURN sets p.trashSafeFam for a turn (owner-only flag, read here with the acting effect c). */
const trashSafe = (t, c) => {
  const d = t && CARDS[t.id]; if (!d) return false;
  if (d.trashUnaffected) return true;
  if (G && c && trashLocked(t, c.src)) return true;      // v577 TRASH_LOCK
  if (!c || !c.p || !G) return false;
  const own = G.p.player.trash.includes(t) ? G.p.player : G.p.opponent.trash.includes(t) ? G.p.opponent : null;
  if (!own || c.p === own) return false;
  return !!d.trashOpp || (own.trashSafeTurn === G.turnNo && !!own.trashSafeFam && (d.families || []).includes(own.trashSafeFam)) || zoneStatic(own, 'TRASH_SAFE', d);
};
/* v0.106.0: this used to be a bare loop. The action table is now split over 02b and 02q-02t,
   so the parts that load after this one call wrapImmunity() again once they have added their
   entries (the flag makes it idempotent, so calling it more often costs nothing). */
/* v158 Camou N: an opposing Spirit effect can't target this Spirit unless its owner pays N costs; shortcut: the payment is not modelled, so it is never targetable by Spirit effects. */
/* v670 NO_TARGET {from:{types}}: an opposing effect of that card type can't target this card; an effect that names no target ("every", all:true) still reaches it. */
const targetBlocked = (owner, t, c, a) => !!c.src && !!CARDS[c.src.id] && c.p !== owner && !(a && (a.all === true || /EVERY|_ALL(_|$)/.test(a.do)))
  && ((t.noMagicB != null && t.noMagicB === G.battleNo && CARDS[c.src.id].type === 'Magic') || flagActive(owner, 'NO_TARGET', t, e => !e.from || !e.from.types || e.from.types.includes(CARDS[c.src.id].type)));
const camouBlocks = (owner, t, c) => !!c.src && !!CARDS[c.src.id] && CARDS[c.src.id].type === 'Spirit' && c.p !== owner && flagActive(owner, 'CAMOU', t);
/* v0.257 Official Rule Manual [Eternal] 17.0 p.40: Ultimates are not Spirits, "effects that target Spirits do not affect Ultimates" (cards on the Field and cores still count).
   A source whose text names Spirits and never an Ultimate, a card or a core on the Field can't pick an Ultimate. v0.258: a card that names both
   has `spiritOnly` on its Spirit-only effects, so only those skip Ultimates. */
const ultFree = t => !/Ultimate|opposing card|opposing Field|opposing core|cards? on (your |the )?Field|cores? on (your |the )?Field/i.test(t);
const bareSpirit = t => t.replace(/\bthis (?:\w+ )?Spirit\b|\bSpirits? cards?\b/gi, '-');      // the source itself and cards in a Hand / Trash are no targets
const ANY_SPIRIT = /(?:\bopposing|\ban?|\bone|\bevery|\ball|\btwo|\bthree) (?:(?!Zone|Life|Hand|Deck|Trash|\byour\b)[^.\n]){0,60}?Spirit/i;
const oppSpiritText = t => { const q = bareSpirit(t.replace(/[^.\n]*\b(?:unaffected|by opposing)\b[^.\n]*effects[^.\n]*/gi, ''));      // "by opposing Spirit/Ultimate effects" names sources, not targets
  return ANY_SPIRIT.test(q) && ultFree(q); };
const ownSpiritText = t => { const q = bareSpirit(t); return (/your [^.\n]{0,60}?Spirit|Spirits? you control/i.test(q) || /(?:\ban?|\bone) (?:(?!opposing|Zone|Life|Hand|Deck|Trash)[^.\n]){0,60}?Spirit/i.test(q)) && ultFree(q); };
const textMemo = new Map();
const cardSays = (test, id) => { const k = test.name + id; let v = textMemo.get(k); if (v === undefined) { v = test((CARDS[id] && CARDS[id].desc) || ''); textMemo.set(k, v); } return v; };
/* The clause that names the other side of a battle, a block or a destruction: does it leave an Ultimate out ("... opposing Spirit ..." without "Ultimate" in the same sentence)? */
const clauseNoUlt = (id, re) => { const L = ((CARDS[id] && CARDS[id].desc) || '').split(/[.\n]/).filter(x => re.test(x)); return L.length > 0 && !L.some(x => /Ultimate/i.test(x)); };
const blockedByNoUlt = id => clauseNoUlt(id, /blocked by [^.\n]*Spirit/i);
/* "(True) Clash": Clash binds opposing Spirits only, "Spirits/Ultimates must block" and "the opponent must block your first attack" bind both */
const clashBindsUlt = id => { const t = (CARDS[id] && CARDS[id].desc) || ''; return /Ultimates? must block|True-Clash|must block with their Spirits\/Ultimates/i.test(t) || !(/\bClash\b/i.test(t) || clauseNoUlt(id, /Spirits? must block/i)); };
const spiritOnly = (id, flag) => cardSays(oppSpiritText, id) || !!flag;
/* The same rule on the owner's side ("Even if the effect is beneficial to you"). The source itself is never excluded. */
function notForUlt(src, t, flag) {
  if (!src || !t || src === t || !CARDS[t.id] || CARDS[t.id].type !== 'Ultimate') return false;
  return cardSays(ownSpiritText, src.id) || !!flag;
}
/** field walkers: may the resolving effect touch this Spirit-form card of `q` (either side)? */
const spiritReach = (q, t, c) => !ultOutOfReach(q, t, c) && !(c && q === c.p && notForUlt(c.src, t, c.spiritOnly));
/* actions that look at immunity themselves ("only Armor-named effects can prevent it"): the shared filter must not undo that */
const pierces = (a, c) => !!PIERCE || (c && c.ctx && c.ctx.noPrevent === true) || !!a && (a.ignoreImmune === true || a.pierceArmor === true || a.armor === true || /_PIERCE(_|$)/.test(a.do));
/* v685 `pierce` on any action: "this effect can only be prevented by ...": 'heavy' = Heavy / Ultra Heavy Armor, 'ultra' = Heavy / Ultra Armor, 'armor' = every effect with Armor in its name, 'all' = by nothing.
   `pierceIf` = the condition of that sentence. An Armor is known by the keyword of the card that gives it and by the kinds of cards its text names. PIERCE belongs to the action that is resolving. */
const PIERCE_BY = { heavy: ['Heavy Armor', 'Ultra Heavy Armor'], ultra: ['Heavy Armor', 'Ultra Armor'], armor: null, all: [] };
const ARMOR_TYPES = { 'Magic,Nexus,Spirit': 'Armor', 'Brave,Magic,Nexus,Spirit': 'Heavy Armor', 'Magic,Nexus,Spirit,Ultimate': 'Ultra Armor', '': 'Ultra Heavy Armor' };
const ARMOR_OTHER = ['Contract', 'Count', 'Aurora', 'Illusive', 'Illusive Ultra Heavy', 'Knight', 'PS', 'VPS', 'TP'].map(x => x + ' Armor');
const ARMOR_CODE = { 'Heavy Armor': 'ha', 'Ultra Armor': 'ua', 'Ultra Heavy Armor': 'uha', 'PS Armor': 'psa', 'VPS Armor': 'vpsa', 'TP Armor': 'tpa', 'Illusive Armor': 'ia', 'Count Armor': 'coa', 'Aurora Armor': 'aua' };      // the templates of the card texts
let PIERCE = null;
function armorName(e, h) {
  if (!e.from || !h) return null;
  const has = n => [h].concat(bravesOf(h), h.under || []).some(i => CARDS[i.id] && (cardHasKeyword(CARDS[i.id], n) || (CARDS[i.id].desc || '').includes(n) || (ARMOR_CODE[n] && (CARDS[i.id].desc || '').toLowerCase().includes('{{' + ARMOR_CODE[n] + '|')))), n = ARMOR_TYPES[(e.from.types || []).slice().sort().join()];
  return ARMOR_OTHER.find(has) || (n && ((e.from.types && e.from.colors) || has(n)) ? n : null);
}
const armorStops = (owner, t, P) => { const by = PIERCE_BY[P.by]; return unaffectedBy(owner, t, P.src, (e, h) => { if (typeof P.by === 'object') return !weakHolder(P.by, h); const n = armorName(e, h); return !!n && (!by || by.includes(n)); }); };
function pierceOf(c, a) {
  if (a.pierce && fxIf(c.p, c.opp, a.pierceIf, Object.assign({}, c.ctx, { selfInst: c.src }))) return { by: a.pierce, src: c.src, key: c.p.key, c };
  return PIERCE && PIERCE.c === c ? PIERCE : pierceFlag(c, a);
}
/* v686 `pierce` as a match: "can't be prevented by the effects of opposing <match>" ({costLe: 5}, {color: ['white']}); every other card still prevents it */
const weakHolder = (m, h) => !!h && !!CARDS[h.id] && fxMatch(CARDS[h.id], m);
/* does the resolving effect go through a protection other than "unaffected" (can't be returned, cores can't be moved) that card h of `owner` gives? */
const pierced = (owner, h) => !!PIERCE && PIERCE.key !== owner.key && (typeof PIERCE.by === 'string' || weakHolder(PIERCE.by, h));
const bareAction = a => { const b = Object.assign({}, a); for (const k of ['may', 'againPer', 'timesPer', 'pierce', 'pierceIf']) delete b[k]; return b; };      // v589 generic keys are checked by parseActionList, not by each action's own chk
const pierceBy = x => typeof x === 'string' ? x in PIERCE_BY : hasMatch(x);
const pierceOk = a => (a.pierce == null ? a.pierceIf == null : pierceBy(a.pierce)) && (a.pierceIf == null || !parseCond(a.pierceIf).error);
let FX_DESTROY = false;      // a destroy action is choosing its targets (DESTROY_UNPREVENTABLE, 02w)
let FX_CUR = null;      // the context of the resolving effect, for actions that test immunity without passing it
const ultOutOfReach = (owner, t, c) => !!c && !!c.p && !!c.src && c.p !== owner && !!CARDS[t.id] && CARDS[t.id].type === 'Ultimate' && spiritOnly(c.src.id, c.spiritOnly);
function wrapImmunity(actions) {
for (const A of actions) {
  if (typeof A.cands !== 'function' || A.cands.immunityWrapped) continue;
  const raw = A.cands;
  const inner = function (c, ...rest) {
    const L = raw.call(this, c, ...rest);
    if (!Array.isArray(L) || !c || !c.p || !G) return L;
    const a = rest.find(x => x && typeof x === 'object' && typeof x.do === 'string');
    const opp = G.p[other(c.p.key)], oppField = fieldList(opp);
    const only = c.ctx && c.ctx.only;      // TARGET_OPP (02zb): the targets are already chosen
    return L.filter(x => !(only && !only.includes(x)) && !(x && ((G.p.player.trash.includes(x) || G.p.opponent.trash.includes(x)) && trashSafe(x, c)))
      && !(x && oppField.includes(x) && CARDS[x.id].type === 'Ultimate' && c.src && spiritOnly(c.src.id, c.spiritOnly))
      && !(x && (PIERCE || !pierces(a, c)) && oppField.includes(x) && (fxImmune(opp, x, c) || (!pierced(opp, x) && (camouBlocks(opp, x, c) || targetBlocked(opp, x, c, a)))))
      && !(x && fieldList(c.p).includes(x) && notForUlt(c.src, x, c.spiritOnly))
      && !(x && !pierces(a, c) && c.src !== x && fieldList(c.p).includes(x) && flagActive(c.p, 'UNAFFECTED', x, e => e.exceptOwn === true)));      // v566 exceptOwn: also the owner's other effects skip it
  };
  A.cands = function (c, ...rest) {
    const was = FX_DESTROY; FX_DESTROY = rest.some(x => x && typeof x === 'object' && /^DESTROY(?!_OWN)/.test(x.do));
    try { return inner.call(this, c, ...rest); } finally { FX_DESTROY = was; }
  };
  A.cands.immunityWrapped = true;
}
}
wrapImmunity(Object.values(FX_ACTIONS));
/* task B: why an effect was skipped or blocked (display-only log lines, hash-safe) */
/* task B: a short reason for a failed condition, from live values (display only; unknown keys fall back to the key name) */
function ifWhy(owner, opp, c) {
  const W = { lifeLe: ['Life', o => o.life, 'or less'], lifeGe: ['Life', o => o.life, 'or more'], handLe: ['Hand', o => o.hand.length, 'or less'], handGe: ['Hand', o => o.hand.length, 'or more'], soulGe: ['Soul cards', o => o.soulState.length, 'or more'], soulLe: ['Soul cards', o => o.soulState.length, 'or less'], counterGe: ['Count', o => o.count, 'or more'], voidGe: ['Void', o => o.void, 'or more'] };
  for (const k in c) if (W[k]) return `${W[k][0]} is ${W[k][1](owner)}, needs ${c[k]} ${W[k][2]}`;
  return `condition not met (${Object.keys(c).join(', ')})`; }
const fxImmuneWhy = (r, t, c) => { if (r && c && c.src && CARDS[c.src.id] && CARDS[t.id] && G) { const m = `Effect · ${CARDS[c.src.id].name}: ${CARDS[t.id].name} is unaffected (immune), effect skipped`; if (G.last !== m) { log(m); io.view({ type: 'guard', side: G.p.player.spirits.includes(t) || G.p.player.nexus.includes(t) ? 'player' : 'opponent', uid: t.uid }); } } return r; };
