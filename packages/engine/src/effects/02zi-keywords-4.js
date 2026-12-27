/* Keywords, part 4 (v0.284.0): effects that one card gives to others, prices for a block, the start of every opposing step, Seal from a named place. docs/ai/effect-format.md, "Schema 700". */
/* STATIC GIVE_FX {to:'own', match, fx}: "give all your <match> Spirits: '<effect>'", as long as the holder gives it (level, condition). The receiver runs it as its own effect. */
STATIC_FLAGS.push('GIVE_FX');
STATIC_PARSE.GIVE_FX = (e, o) => {
  if (e.to !== 'own') return 'needs to:"own"'; if (!hasMatch(e.match)) return 'needs a "match"'; if (!e.fx || typeof e.fx !== 'object') return 'needs "fx"';
  const r = parseEffects([e.fx]); if (r.error || !r.effects || r.effects.length !== 1) return '"fx": ' + (r.error || 'one effect'); if (e.fx.flag === 'GIVE_FX') return '"fx" can not give on';
  o.match = e.match; o.fx = r.effects[0]; return null;
};
let GIVE_IDS = null, _giveBusy = false;
const giveIds = () => GIVE_IDS || (GIVE_IDS = new Set(Object.keys(CARDS).filter(k => CARDS[k] && (CARDS[k].effects || []).some(e => e.flag === 'GIVE_FX'))));
{ const base = fxEntries;
  fxEntries = f => {
    const out = base(f); if (_giveBusy || !G || !giveIds().size || f.asSpirit) return out;
    const o = ownerOf(f); if (!o) return out; let add = null;
    for (const h of fieldList(o)) {
      if (!giveIds().has(h.id)) continue;
      _giveBusy = true;
      try { base(h).forEach(({ e }, j) => { if (e.flag === 'GIVE_FX' && (!e.lv || e.lv.includes(lvNo(h))) && (!e.oc || ocActive(h)) && fxIf(o, G.p[other(o.key)], e.if, { selfInst: h }) && fxMatch(CARDS[f.id], e.match, f)) (add = add || []).push({ e: e.fx, idx: 'G' + h.uid + ':' + j }); }); } finally { _giveBusy = false; }
    }
    return add ? out.concat(add) : out;
  }; }
/* STATIC BLOCK_TAX, more prices ("the opponent can't block unless they ..."): life = send a Life to the Void; exhaust n = exhaust n of their other refreshed Spirits;
   destroy = destroy one of their other Spirits; coresVoid n = send n cores of their Spirits to the Void */
const TAX_MORE = {
  life: { txt: () => 'send a core from your Life to the Void', ok: D => FX_ACTIONS.OWN_LIFE_TO_VOID.can({ p: D }, { n: 1 }), cpu: D => D.life > 2, pay: (D, A, att) => FX_ACTIONS.OWN_LIFE_TO_VOID.run({ p: D, opp: A, src: att, ctx: {} }, { do: 'OWN_LIFE_TO_VOID', n: 1 }) },
  exhaust: { txt: e => `exhaust ${e.n} Spirits that do not block`, ok: (D, s, e) => D.spirits.filter(x => x !== s && !x.exhausted).length >= e.n, cpu: () => true,
    pay: async (D, A, att, s, e) => { for (let i = 0; i < e.n; i++) { const L = D.spirits.filter(x => x !== s && !x.exhausted), t = D.cpu || L.length === 1 ? L.slice().sort((x, y) => bpOf(x) - bpOf(y))[0] : await fxPickTarget({ p: D, opp: A, src: att, ctx: {} }, L, '🛡 Tap the Spirit you exhaust so that you can block.') || L[0]; t.exhausted = true; } } },
  destroy: { txt: () => 'destroy another Spirit you control', ok: (D, s) => D.spirits.some(x => x !== s && !isUlt(x)), cpu: D => D.life < 3,
    pay: async (D, A, att, s) => { const L = D.spirits.filter(x => x !== s && !isUlt(x)), t = D.cpu || L.length === 1 ? L.slice().sort((x, y) => bpOf(x) - bpOf(y))[0] : await fxPickTarget({ p: D, opp: A, src: att, ctx: {} }, L, '🛡 Tap the Spirit you destroy so that you can block.') || L[0]; removeSpirit(D, t, 'destroyed', 'fx'); } },
  coresVoid: { txt: e => `send ${e.n} cores from your Spirits to the Void`, ok: (D, s, e) => voidPool(D, s).reduce((n, x) => n + x[1], 0) >= e.n, cpu: () => true,
    pay: async (D, A, att, s, e) => { for (let k = e.n; k > 0;) { const L = voidPool(D, s).sort((x, y) => spare(y[0]) - spare(x[0])); if (!L.length) break; const x = L[0][0], m = Math.min(k, Math.max(1, Math.min(L[0][1], spare(x)))); coreEvN(D, x.uid, 'void', m, false); x.cores -= m; D.void += m; k -= m; } checkDepletion(D); } },
};
const voidPool = (D, s) => D.spirits.filter(x => !isUlt(x) && !coreLocked(x)).map(x => [x, x === s ? Math.min(x.cores, spare(x)) : x.cores]).filter(x => x[1] > 0);      // the blocker keeps the cores it needs to stay
STATIC_PARSE.BLOCK_TAX = (e, o) => { if (!e.kind || e.kind === 'spiritCore' || e.kind === 'magic') return null; if (!TAX_MORE[e.kind]) return 'unknown "kind"'; if (e.kind === 'exhaust' || e.kind === 'coresVoid') { if (!Number.isInteger(e.n) || e.n < 1 || e.n > 3) return '"n" is 1-3'; o.n = e.n; } return null; };
const taxesOn = att => { const A = ownerOf(att), opp = A && G.p[other(A.key)]; return !A ? [] : fieldList(A).flatMap(f => fxEntries(f).filter(({ e }) => e.trigger === 'STATIC' && e.flag === 'BLOCK_TAX' && TAX_MORE[e.kind] && (!e.lv || e.lv.includes(lvNo(f))) && (!e.oc || ocActive(f)) && fxIf(A, opp, e.if || {}, { selfInst: f }) && fxMatch(CARDS[att.id], e.match, att)).map(x => x.e)); };
{ const ok = blockTaxOK, pay = payBlockTax;
  blockTaxOK = (D, att, s) => ok(D, att, s) && taxesOn(att).every(e => TAX_MORE[e.kind].ok(D, s, e));
  payBlockTax = async (D, att, s) => {
    for (const e of taxesOn(att)) {
      const k = TAX_MORE[e.kind]; if (!k.ok(D, s, e)) return false;
      if (!(D.cpu ? k.cpu(D) : await ask({ title: '🛡 Block cost', peek: true, html: `${esc(CARDS[s.id].name)} can only block if you ${k.txt(e)}.`, buttons: [{ label: 'Pay and block', cls: 'primary', value: true }, { label: 'Do not block', cls: 'cancel', value: false }] }, D.key))) return false;
      log(`${who(D)} ${D.cpu ? 'pays' : 'pay'} to block: ${k.txt(e)}.`); await k.pay(D, G.p[other(D.key)], att, s, e); io.view({ type: 'board' });
      if (G.over || !D.spirits.includes(s)) return false;
    }
    return pay(D, att, s);
  }; }
/* trigger OPP_EACH_STEP: "(Opposing Turn) at the start of each of the opponent's steps" (Curse Bind, Curse Song): Start, Core, Draw, Refresh, Main, Attack, Second Main, End.
   shortcut: an extra Draw / Refresh Step given by an effect does not fire it, add it there when a card needs it */
FX_TRIGGERS.push('OPP_EACH_STEP'); FX_TRIGGER_TEXT.OPP_EACH_STEP = 'At the start of each opposing step';
async function eachStepFx(p, i) {
  const o = G.p[other(p.key)]; if (G.over || !fieldList(o).some(f => fxEntries(f).some(({ e }) => e.trigger === 'OPP_EACH_STEP'))) return;
  if (i != null && G.step !== i) setStep(i);
  await fireFx(o, 'OPP_EACH_STEP', null, {}); await flushBursts(); checkDepletion(p); checkDepletion(o); io.view({ type: 'board' });
}
/* SEAL.from: self (this Spirit), reserve, trash, spirit (any of your Spirits), selfOrTrash, fieldReserve; without it: wherever the Soul Core is */
{ const X = FX_ACTIONS.SEAL, { chk, txt } = X, base = sealHolder, W = { reserve: 'your Reserve', trash: 'your Trash', spirit: 'your Spirits', selfOrTrash: 'this Spirit / your Trash', fieldReserve: 'your Field / Reserve' }, onSpirit = p => p.spirits.find(x => x.soul && !isUlt(x) && spare(x) >= 1) || null;
  X.chk = a => W[a.from] ? kwKeys(a, ['from']) : chk(a); X.txt = a => a && W[a.from] ? `Seal: send the Soul Core from ${W[a.from]} to your Life` : txt(a);
  sealHolder = (c, a) => { const f = a && a.from, p = c.p, R = () => p.reserve.soul ? 'reserve' : null, T = () => p.trashCores.soul ? 'trash' : null;
    return !W[f] ? base(c, a) : f === 'reserve' ? R() : f === 'trash' ? T() : f === 'spirit' ? onSpirit(p) : f === 'selfOrTrash' ? base(c, { from: 'self' }) || T() : R() || fieldList(p).find(x => x.soul && (!isSpiritForm(CARDS[x.id]) || spare(x) >= 1)) || null; }; }
/* per {type:'AttackerSymbol'}: the symbols of the Spirit of this event ("for each symbol of this Spirit") */
PER_TYPES.push('AttackerSymbol'); PER_TXT.AttackerSymbol = 'symbols of that Spirit';
{ const base = perCount; perCount = (owner, q, opp, ctx) => { if (q.type !== 'AttackerSymbol') return base(owner, q, opp, ctx); const t = (ctx && (ctx.attacker || ctx.subject)) || G.attacker; return t ? Math.min(q.max != null ? q.max : Infinity, csymbols(CARDS[t.id], t)) : 0; }; }
/* STATIC SUMMON_SYMBOL.perField <match>: one reduction symbol of the card you pay is filled for each of your Magic cards on the Field that matches ("for each Flower Magic card on your Field") */
STATIC_PARSE.SUMMON_SYMBOL = (e, o) => { if (e.perField == null) return null; o.perField = e.perField; return hasMatch(e.perField) ? null : '"perField" is empty'; };
const fieldMagN = (p, m) => (p.fieldMag || []).filter(x => fxMatch(CARDS[x.id], m, x)).length;
/* STATIC REBIRTH_ZERO {to:'own', match}: "when your <match> card would activate 0Rebirth, the number of your counters is treated as zero" */
STATIC_FLAGS.push('REBIRTH_ZERO'); STATIC_PARSE.REBIRTH_ZERO = (e, o) => { o.match = e.match; return e.to === 'own' && hasMatch(e.match) ? null : 'needs to:"own" and a "match"'; };
{ const X = FX_ACTIONS.REBIRTH_FLIP, can = X.can; X.can = (c, a) => can(c, a && a.countLe === 0 && c.p.count > 0 && c.src && flagActive(c.p, 'REBIRTH_ZERO', c.src) ? Object.assign({}, a, { countLe: c.p.count }) : a); }
/* STATIC REMAIN_DESTROYED {state, oppLife?}: "when destroyed by the opponent (, by sending an opposing Life to the Reserve), this Spirit remains on the Field refreshed | exhausted" (Curse Death Play): battle or effect. oppLife:'trash' = the Life goes to the opposing Trash (Spell Blight) */
STATIC_FLAGS.push('REMAIN_DESTROYED');
STATIC_PARSE.REMAIN_DESTROYED = (e, o) => { if (e.to !== 'self' || !['refreshed', 'exhausted'].includes(e.state) || ![undefined, null, true, 'trash'].includes(e.oppLife)) return 'needs to:"self" and "state" refreshed | exhausted'; o.state = e.state; if (e.oppLife) o.oppLife = e.oppLife; return null; };
{ const base = leaveHook;
  leaveHook = (p, s, why, battle) => {
    const q = G && G.p[other(p.key)], byOpp = battle || (G && G.fxBy && G.fxBy !== p.key);
    if (why === 'destroyed' && byOpp && p.spirits.includes(s) && !s.noRemain) {
      const x = fxEntries(s).find(({ e }) => e.trigger === 'STATIC' && e.flag === 'REMAIN_DESTROYED' && (!e.lv || e.lv.includes(lvNo(s))) && (!e.oppLife || q.life > 0) && fxIf(p, q, e.if || {}, { selfInst: s }));
      if (x && (!x.e.oppLife || lifeTake(q, 1, x.e.oppLife === 'trash' ? 'trash' : 'reserve'))) {
        s.exhausted = x.e.state === 'exhausted'; if (!s.exhausted) s.heavy = false;
        log(`${CARDS[s.id].name}${x.e.oppLife ? `: an opposing Life goes to the ${x.e.oppLife === 'trash' ? 'Trash' : 'Reserve'}; it` : ''} remains on the Field, ${x.e.state}.`);
        if (x.e.oppLife) { if (q.life <= 0) win(p.key, `${poss(q)} Life reached 0`); else G.burstQ.push({ key: q.key, when: 'LIFE_DECREASE', inst: s }); }
        return true;
      }
    }
    return base(p, s, why, battle);
  }; }
/* ATTACK_SPIRIT.noExhaust: "it does not exhaust by that attack" (Infinite Blade) */
{ const X = FX_ACTIONS.ATTACK_SPIRIT, { chk, run } = X; X.chk = a => { const q = Object.assign({}, a); delete q.noExhaust; return (a.noExhaust == null || a.noExhaust === true) && chk(q); };
  X.run = async (c, a) => { await run(c, a); if (a.noExhaust && c.ctx.did !== false && c.src.atkT && c.src.atkT.b === G.battleNo) { c.src.exhausted = false; io.view({ type: 'board' }); } }; }
/* conditions for the end of a battle: atkTarget = this Spirit attacked a named Spirit; foeLost = the opposing Spirit of this battle was destroyed or depleted in it */
const FX_COND6 = {
  atkTarget: { ok: v => typeof v === 'boolean', is: (o, v, x) => { const s = x && x.selfInst; return !!(s && s.atkT && s.atkT.b === G.battleNo) === v; } },
  foeLost: { ok: v => typeof v === 'boolean', is: (o, v) => !!(G.foe && G.foe.no === G.battleNo && G.foe.s.lostB === G.battleNo) === v },
  blockerTopLv: { ok: v => typeof v === 'boolean', is: (o, v, x) => !!(x && x.blocker) && (lvNo(x.blocker) >= CARDS[x.blocker.id].levels.length) === v },      // blocked by a Spirit (not) on its highest level
};
Object.assign(FX_COND2, FX_COND6); for (const k of Object.keys(FX_COND6)) FX_COND_KEYS.add(k);
/* STATIC IGNORE_BRAVE_COND to self: "this Spirit can combine with a Brave ignoring the Brave conditions" */
STATIC_FLAGS.push('IGNORE_BRAVE_COND');
/* DESTROY.noBraveBp: "ignoring the BP+ of Braves" */
{ const X = FX_ACTIONS.DESTROY, { chk, cands } = X;
  X.chk = a => { const q = Object.assign({}, a); delete q.noBraveBp; return (a.noBraveBp == null || (a.noBraveBp === true && a.bpLe != null)) && chk(q); };
  X.cands = (c, a) => a && a.noBraveBp ? cands(c, Object.assign({}, a, { bpLe: 999999 })).filter(t => bpOf(t) - braveBp(t) <= a.bpLe) : cands(c, a); }
/* DISCARD_UNDER.any: "by discarding one of the cards under this Spirit" (you choose which) */
{ const X = FX_ACTIONS.DISCARD_UNDER, { chk, can, run, txt } = X;
  X.chk = a => a.any ? a.any === true && kwKeys(a, ['any']) : chk(a); X.txt = a => a.any ? 'discard a pre-advent card underneath this Spirit' : txt(a); X.can = (c, a) => a && a.any ? !!(c.src.under && c.src.under.length) : can(c, a);
  X.run = async (c, a) => { if (!a.any) return run(c, a); c.ctx.did = false; const L = c.src.under || []; if (!L.length) return; const t = L.length < 2 || c.p.cpu ? L[L.length - 1] : await chooseCard(c, L, `✨ ${CARDS[c.src.id].name}`, 'Discard which card under it?', false) || L[0]; removeFrom(L, t); c.p.trash.push(t); c.ctx.did = true; log(`${CARDS[t.id].name} (pre-advent) is discarded.`); io.view({ type: 'board' }); }; }
/* OPP_NEXUS_ALL_TO {to, life}: "return all opposing Nexuses to the decktop; for each one, send an opposing Life to the Reserve" (Count Break) */
FX_ACTIONS.OPP_NEXUS_ALL_TO = { chk: a => kwKeys(a, ['to', 'life']) && ['deckTop', 'deckBottom', 'hand'].includes(a.to) && (a.life == null || a.life === true), txt: a => `return every opposing Nexus to the ${a.to === 'hand' ? 'Hand' : a.to === 'deckTop' ? 'top of the Deck' : 'bottom of the Deck'}${a.life ? '; for each one an opposing Life goes to the Reserve' : ''}`,
  cands: c => c.opp.nexus.filter(n => !isGW(n) && !fxImmune(c.opp, n, c)), can: c => FX_ACTIONS.OPP_NEXUS_ALL_TO.cands(c).length > 0,
  run: async (c, a) => { const L = FX_ACTIONS.OPP_NEXUS_ALL_TO.cands(c).slice(); let k = 0; for (const n of L) { bounceCard(c.opp, n, a.to); if (!c.opp.nexus.includes(n)) k++; } c.ctx.did = k > 0; io.view({ type: 'board' }); if (k && a.life) await FX_ACTIONS.LIFE_TO_RESERVE.run(c, { do: 'LIFE_TO_RESERVE', n: k }); } };
/* REVEAL_LIFE_RESERVE.match {match}: the counted cards are those that match (Nova Cannon); only they go to the Hand, the rest to the deckbottom or decktop as printed is not needed: "add these cards to the Hand" */
{ const X = FX_ACTIONS.REVEAL_LIFE_RESERVE, { chk } = X; const names = Object.getOwnPropertyDescriptor(X, 'run').value;
  X.chk = a => (a.miss == null || !parseActionList(a.miss).error) && (a.gwCore == null || typeof a.gwCore === 'string') && a.match ? hasMatch(a.match) && kwKeys(a, ['n', 'match', 'miss', 'gwCore']) && Number.isInteger(a.n) && a.n >= 1 && a.n <= 5 : chk(a);
  X.txt = (t => a => a.match ? `reveal ${a.n} cards from the top of your Deck; for each matching card, send an opposing Life to the Reserve; add the revealed cards to the Hand` : t(a))(X.txt);
  X.run = (c, a) => names(c, a); }
/* CANT_BE_BLOCKED_BY.coresSelf: "can't be blocked by opposing Spirits / Ultimates with as many cores as this Spirit or fewer" */
{ const X = FX_ACTIONS.CANT_BE_BLOCKED_BY, { chk, run } = X, bare = a => { const q = Object.assign({}, a); delete q.coresSelf; return q; };
  X.chk = a => a.coresSelf ? a.coresSelf === true && kwKeys(a, ['coresSelf']) : chk(a); X.run = (c, a) => run(c, a.coresSelf ? { do: a.do, coresLe: totalCores(c.src) } : bare(a)); }
/* STATIC NEXUS_COST_LOCK to own: "the opponent can't use Magic cards nor activate the Burst effects of cards with the same cost as your Nexuses" */
STATIC_FLAGS.push('NEXUS_COST_LOCK'); STATIC_PARSE.NEXUS_COST_LOCK = e => e.to === 'own' ? null : 'needs to:"own"';
const nexusCostLock = (p, card) => { const o = G && G.p[other(p.key)]; return !!o && o.nexus.some(n => ccost(CARDS[n.id], n) === card.cost)
  && fieldList(o).some(f => fxEntries(f).some(({ e }) => e.trigger === 'STATIC' && e.flag === 'NEXUS_COST_LOCK' && (!e.lv || e.lv.includes(lvNo(f))) && fxIf(o, p, e.if || {}, { selfInst: f }))); };
{ const base = noMagicHit; noMagicHit = (p, card) => base(p, card) || nexusCostLock(p, card); }
