/* ---------------------------------------------------------------------
   ZONES, LOG, RULES COVERAGE
   --------------------------------------------------------------------- */
/** the word for a side on the battle screen; in CPU vs CPU both sides are named alike (owner 2026-12-26) */
const sideWord = (k, you, cpu) => (G && G.watch ? (k === 'player' ? 'CPU 1' : 'CPU 2') : k === 'player' ? you : cpu);
function openZoneModal(key, zone) {
  const p = G.p[key], mine = key === 'player' && !p.cpu, label = mine ? 'YOUR' : sideWord(key, 'CPU', 'CPU');
  let desc = '', list = [];
  switch (zone) {
    case 'life': desc = `Life: ${p.life}${p.lifeSoul ? ' (one is your Soul Core: Sealed)' : ''}`; break;
    case 'reserve': desc = `Reserve: ${p.reserve.n} core${p.reserve.n === 1 ? '' : 's'}${p.reserve.soul ? ' + Soul Core' : ''}`; break;
    case 'count': desc = `Count Area: ${p.count} cores`; break;
    case 'trashcards':
    case 'trash': {
      desc = `Trash: ${p.trash.length} cards, ${p.trashCores.n}${p.trashCores.soul ? ' + Soul' : ''} cores`; list = p.trash.slice().reverse();
      const ta = []; if (mine && humanCan() && isMainStep()) for (const t of list) for (const { idx, e } of activatable(p, t, 'MAIN')) ta.push({ t, idx, e });      // v432 [Main] effects that work from the Trash
      if (ta.length) {
        modal({ uiOnly: true, title: `${label} TRASH`, wide: true, html: esc(desc) + cardStripHTML(list, 'Cards (newest first)'), buttons: /** @type {any[]} */ (ta.map((x, i) => ({ label: `⚡ ${CARDS[x.t.id].name}: ${fxDescribe(x.e)}`.slice(0, 140), cls: 'primary', value: 't' + i, card: x.t.id, zone: 'Trash' }))).concat([{ label: 'Close', cls: 'cancel', value: null }]) })
          .then(async v => { const x = typeof v === 'string' && ta[Number(v.slice(1))]; if (x && humanCan()) await sendIntent({ type: 'act', uid: x.t.uid, idx: x.idx }); });
        return;
      }
      break; }
    case 'deck': desc = `Deck: ${deckLeft(p)} cards${(p.deckUp || []).length ? `, ${p.deckUp.length} face-up on top` : ''}`; list = (p.deckUp || []).slice(); break;
    case 'hand': desc = `Hand: ${p.hand.length} cards`; if (mine) list = p.hand.slice(); break;
    case 'burst': {
      const b = p.mirage || p.burst, vis = b && (b.mirage || mine), ma = mine && p.mirage && humanCan() && isMainStep() ? activatable(p, p.mirage, 'MAIN') : [];
      desc = !b ? 'The Burst / Mirage Area is empty.' : [p.mirage ? `Mirage set face up: ${CARDS[p.mirage.id].name}` : '', p.burst ? (mine ? `Burst set face down: ${CARDS[p.burst.id].name}` : 'A Burst is set (face down).') : ''].filter(Boolean).join(' · ');
      if (vis) { modal({ uiOnly: true, title: `${label} BURST / MIRAGE AREA`, wide: true, html: esc(desc) + cardStripHTML([p.mirage, mine ? p.burst : null].filter(Boolean)), buttons: /** @type {any[]} */ (ma.map(x => ({ label: `⚡ ${fxDescribe(x.e)}`.slice(0, 140), cls: 'primary', value: 'x' + x.idx }))).concat([{ label: '🔎 Full Card Details', cls: 'blue', value: 'detail' }, { label: 'Close', cls: 'cancel', value: null }]) }).then(v => { if (v === 'detail') showCardDetail(b.id); else if (typeof v === 'string' && v[0] === 'x' && p.mirage && humanCan()) sendIntent({ type: 'act', uid: p.mirage.uid, idx: Number(v.slice(1)) }); }); return; }
      break; }
    case 'void': desc = `Void: ${p.void} core${p.void === 1 ? '' : 's'}`; break;
    case 'soulstate': {
      desc = `Cards in Soul State: ${p.soulState.length}`; list = p.soulState.slice();
      const rv = mine && humanCan() ? reviveTargets(p) : [];
      const ms = mine && humanCan() && isMainStep() ? p.soulState.filter(x => CARDS[x.id].mirage && CARDS[x.id].mirageNexus && CARDS[x.id].mirageNexus.soul && mirageUsable(p, x)) : [];      // v433 Mirage set from Soul State
      const ca = mine && humanCan() && isMainStep() ? cadvSources(p).filter(x => p.soulState.includes(x) && contractAdventTargets(p, x, 'main').length) : [];
      const sa = mine && humanCan() && isMainStep() ? p.soulState.flatMap(t => activatable(p, t, 'MAIN').map(x => ({ t, idx: x.idx, e: x.e }))) : [];      // Soul State effects to activate
      if (rv.length || ca.length || ms.length || sa.length) {
        modal({ uiOnly: true, title: `${label} SOUL STATE`, wide: true, html: esc(desc) + cardStripHTML(list, 'Cards'), buttons: sa.map((x, i) => ({ label: `⚡ ${CARDS[x.t.id].name}: ${fxDescribe(x.e)}`.slice(0, 140), cls: 'primary', value: 'a' + i, card: x.t.id, zone: 'Soul State' })).concat(rv.map(t => ({ label: `⚡ Revive: deploy ${CARDS[t.id].name}`, cls: 'primary', value: 'r' + t.uid, card: t.id, zone: 'Soul State' }))).concat(ca.map(t => ({ label: `✨ Contract Advent: ${CARDS[t.id].name}`, cls: 'purple', value: 'c' + t.uid, card: t.id, zone: 'Soul State' }))).concat(ms.map(t => ({ label: `🌀 Set as Mirage: ${CARDS[t.id].name} (Pay ${CARDS[t.id].mirage.cost})`, cls: 'blue', value: 'm' + t.uid, card: t.id, zone: 'Soul State' }))).concat([{ label: 'Close', cls: 'cancel', value: null }]) })
          .then(async v => {
            if (typeof v !== 'string' || !humanCan()) return;
            const s0 = v[0] === 'a' && sa[Number(v.slice(1))]; if (s0) { await sendIntent({ type: 'act', uid: s0.t.uid, idx: s0.idx }); return; }
            const m = ms.find(x => 'm' + x.uid === v); if (m) { await sendIntent({ type: 'mirage', uid: m.uid }); return; }
            const t = rv.find(x => 'r' + x.uid === v); if (t) { await sendIntent({ type: 'revive', uid: t.uid }); return; }
            const u = ca.find(x => 'c' + x.uid === v); if (u) await sendIntent({ type: 'cadvent', uid: u.uid });
          });
        return;
      }
      break; }
    case 'removed': {
      const wall = p.barrier || [], hid = mine ? 0 : p.removed.filter(x => x.faceDown).length;      // two places, one box: the Removed Zone (cards that can still be used) and cards banished from the game
      desc = `Removed Zone: ${p.removed.length}${hid ? ` (${hid} face-down)` : ''}. Banished from the game: ${p.banished.length}.${wall.length ? ` Barrier (face-down): ${wall.length}.` : ''}`; list = p.removed.filter(x => mine || !x.faceDown).concat(mine ? wall : [], p.banished);
      const rs = mine && humanCan() && isMainStep() ? removedSummonable(p) : [];      // v0.50: Accel Spirits can be summoned from here
      if (rs.length) {
        modal({ uiOnly: true, title: `${label} REMOVED ZONE`, wide: true, html: esc(desc) + cardStripHTML(list, 'Cards'), buttons: rs.map(t => ({ label: `🎴 Summon ${CARDS[t.id].name} (Pay ${effCost(p, CARDS[t.id])})`, cls: 'primary', value: 'z' + t.uid })).concat([{ label: 'Close', cls: 'cancel', value: null }]) })
          .then(async v => { const t = rs.find(x => 'z' + x.uid === v); if (t && humanCan()) await sendIntent({ type: 'summonRemoved', uid: t.uid }); });
        return;
      }
      break; }
  }
  const head = zone === 'trash' || zone === 'trashcards' ? 'Cards (newest first)' : 'Cards';
  modal({ uiOnly: true, title: `${label} ${zone.toUpperCase()}`, wide: list.length > 0, html: esc(desc) + cardStripHTML(list, head), buttons: [{ label: 'Close', cls: 'cancel', value: null }] });
}
/* v0.205.2 (owner): what is in force on the Field right now - continuous (STATIC) effects of the cards in play, effects granted for this turn / battle,
   and BP changes - both sides, one line each. Display only: it reads the same entries the rules read and never changes the match. */
/** the printed lines of a continuous effect: the n-th effect of a level run takes the n-th block with that run ([] = none found) */
function fxPrinted(card, e, all) {
  const lvs = l => { const out = []; for (const m of (l.match(/^(?:\[LV\d(?:-\d)*\]\s*)+/) || [''])[0].matchAll(/LV(\d)(?:-(\d))?/g)) for (let n = +m[1]; n <= +(m[2] || m[1]); n++) out.push(n); return out; };
  const blocks = []; for (const l of effectLines(card.desc)) { if (!blocks.length || /^\[LV\d/.test(l) || /^(?:During Brave|\(?Flash|\{?Burst|Rebirth|Trigger Counter|Contract)/.test(l)) blocks.push([l]); else blocks[blocks.length - 1].push(l); }
  const key = x => (x || []).join(), still = blocks.filter(b => !/\(When |\bRebirth\b|\bFlash\b|\bBurst:|^Main\b/.test(b[0]));
  const at = b => key(lvs(b[0])) === key(e.lv), same = still.some(at) ? still.filter(at) : e.lv ? blocks.filter(at) : [], pool = same.length ? same : still.filter(b => { const L = lvs(b[0]); return !L.length || !e.lv || e.lv.every(n => L.includes(n)); });
  return pool[Math.min(all.filter(x => key(x.lv) === key(e.lv)).indexOf(e), pool.length - 1)] || [];
}
/** the step or turn the printed line names ("(Your Main Step)") is not the one the match is in */
function fxNotNow(line, p) {
  const m = /\((Your|Opposing|Either|Opponent's) (Main Step|Attack Step|End Step|Turn)\)/.exec(line || ''); if (!m) return false;
  return (m[1] !== 'Either' && (m[1] === 'Your') !== (G.active === p.key)) || (m[2] !== 'Turn' && STEPS[G.step] !== m[2].split(' ')[0].toUpperCase());
}
function fieldFxRows() {
  const rows = /** @type {any[]} */ ([]);
  for (const key of ['player', 'opponent']) {
    const p = G.p[key];
    for (const f of fieldList(p)) {
      const c = CARDS[f.id], L = lvNo(f);
      for (const { e, idx } of fxEntries(f)) {
        const granted = idx >= GRANT_IDX;
        if (!granted && e.trigger !== 'STATIC') continue;
        if (e.lv && !e.lv.includes(L)) continue;
        let t = ''; try { t = e.actions ? fxDescribe(e) : ''; } catch (x) { t = ''; }
        if (!t && e.flag === 'EXTRA_SYMBOL') t = `+${e.n || 1} ${e.color ? e.color[0].toUpperCase() + e.color.slice(1) + ' ' : ''}symbol`;
        if (!t && e.bp) t = `${e.bp > 0 ? '+' : ''}${e.bp} BP`;
        if (!t) t = String(e.flag || e.trigger || '').toLowerCase().replace(/_/g, ' ') + (e.n != null ? ' ' + e.n : '');
        /* 2026-11-09 owner: a continuous effect with a condition ("If your Life is at two or less ...") was listed as "Always on"; it now
           says whether the condition holds right now (the same fxIf the rules use) and names the condition */
        let on = true; if (!granted && e.if) { try { on = !!fxIf(p, G.p[other(key)], e.if, { selfInst: f }); } catch (x) { on = true; } }
        if (e.oc && typeof ocActive === 'function' && !ocActive(f)) on = false;
        const cond = !granted && (e.if || e.oc) ? fxCondText(e.if || {}, e.oc) : '';
        const own = granted ? null : (c.effects || []).includes(e) ? c : f.brave && CARDS[f.brave.id], say = own ? fxPrinted(own, e, own.effects.filter(x => x.trigger === 'STATIC')) : [];
        const row = { key, id: f.id, uid: f.uid, name: own && own !== c ? `${c.name} + ${own.name}` : c.name, tag: granted ? 'granted' : !cond ? 'continuous' : on ? 'on' : 'off', t: cond ? `${t} (${cond})` : t, say };
        if (row.tag === 'continuous' && say.length) row.tag = fxNotNow(say[0], p) ? 'off' : /\((?:Your|Opposing|Either) /.test(say[0]) ? 'on' : 'continuous';
        const twin = say.length && rows.find(r => r.uid === f.uid && r.say && r.say[0] === say[0]);      // two parts of one printed effect are one row
        if (twin) { if (twin.tag === 'off' || (twin.tag === 'continuous' && row.tag === 'on')) twin.tag = row.tag; } else rows.push(row);
      }
      if (f.bpMod) rows.push({ key, id: f.id, name: c.name, tag: 'BP', t: `${f.bpMod > 0 ? '+' : ''}${f.bpMod} BP until the end of the turn` });
    }
  }
  return rows;
}
/** a short English phrase for the common conditions of a continuous effect (the rest reads "a condition on the card") */
function fxCondText(c, oc) {
  const out = [], STEP = { MAIN: 'Main Step', ATTACK: 'Attack Step', START: 'Start Step', END: 'End Step' };
  if (c.oppTurn === false) out.push('during your turn'); else if (c.oppTurn === true) out.push("during the opponent's turn");
  if (c.step) out.push('in the ' + [].concat(c.step).map(x => STEP[x] || String(x)).join(' / '));
  if (c.attackStep) out.push('in an Attack Step');
  if (c.lifeLe != null) out.push(`while your Life is ${c.lifeLe} or less`);
  if (c.lifeGe != null) out.push(`while your Life is ${c.lifeGe} or more`);
  if (c.handLe != null) out.push(`while your hand has ${c.handLe} or fewer cards`);
  if (c.trashGe != null) out.push(`while your Trash has ${c.trashGe} or more cards`);
  if (c.burstSet) out.push('while your Burst is set');
  if (c.selfSoul || c.soulOn) out.push('while this card has the Soul Core');
  if (c.selfAttacking) out.push('while this Spirit attacks');
  if (c.selfExhausted) out.push('while this card is exhausted');
  if (c.sealed) out.push('while a core is sealed');
  if (oc) out.push('while its Overcharge is active');
  const known = ['oppTurn', 'step', 'attackStep', 'lifeLe', 'lifeGe', 'handLe', 'trashGe', 'burstSet', 'selfSoul', 'soulOn', 'selfAttacking', 'selfExhausted', 'sealed'];
  if (Object.keys(c).some(k => !known.includes(k))) out.push('when the condition on the card is met');
  return out.join(', ');
}
function openFieldFx() {
  if (!G) return;
  const rows = fieldFxRows();
  const lab = { continuous: 'Always on', on: 'Active now', off: 'Not active now', granted: 'Given by another card', BP: 'This turn' };
  const grp = k => { const rs = rows.filter(r => r.key === k); return rs.length ? `<div class="fxgrp ${k === 'opponent' ? 'cpu' : 'you'}"><h4>${sideWord(k, 'Your', 'CPU')} Field</h4>${rs.map((r, i) => `<div class="fxrow ${r.tag === 'off' ? 'off' : ''}"><div class="fxhd">${i && r.uid && rs[i - 1].uid === r.uid && rs[i - 1].name === r.name ? '' : `<b>${esc(r.name)}</b>`}<span class="fxtag">${lab[r.tag] || r.tag}</span></div><div class="fxtx">${r.say && r.say.length ? r.say.map(l => `<div class="fx-line">${slashBreak(fxMark(l))}</div>`).join('') : esc(r.t)}</div></div>`).join('')}</div>` : ''; };
  const pg = k => { const c = playerFx(k); return c.length ? `<div class="fxgrp ${k === 'opponent' ? 'cpu' : 'you'}"><h4>${sideWord(k, 'You', 'CPU')} (player effects)</h4>${c.map(x => `<div class="fxrow"><span class="fxn">${esc(x.t)}</span> ${esc(x.tip)}</div>`).join('')}</div>` : ''; };
  const pfx = pg('player') + pg('opponent');
  const html = rows.length || pfx ? `<div class="fx-list">${pfx}${grp('player')}${grp('opponent')}</div>` : 'No continuous effect is in force on the Field right now.';
  uiInfo('Active Effects', html);
}
function openLogModal() {
  if (!G) return;
  uiInfo('Game Log', `<div class="log-list">${logRowsHTML(G.history.slice(-200).reverse())}</div>`);
}
function showRules() {
  uiInfo('Rules coverage (Eternal Ver.17.1 / Standard Ver.1.1)', `
    <div style="text-align:left"><b>Implemented</b>
    <ul class="rule-list"><li>40+ card decks, max 3 per name, one Contract type; Contract card added to the starting Hand</li>
    <li>Setup: 5 Life, 3 Reserve cores + Soul Core, 4-card hand (3 cards + your Contract card if you add it), coin toss winner picks the turn order, one redraw (the whole hand goes back, Contract card too; draw 4; the Contract card cannot be added again)</li>
    <li>Two formats: <b>Eternal</b> (all cards except the banned list) and <b>Standard</b> (letter block icon only; block A until Mar 2027)</li>
    <li>Official banned / limited list (revision of 2026-11-21 switches on by date) is enforced in the deck builder and before a match</li>
    <li>Turn: START, CORE, DRAW, REFRESH, MAIN, ATTACK, END (Standard adds MAIN 2); the first turn skips the Core, Attack and Second Main Steps (the Draw Step still happens)</li>
    <li>Core Step (cores are unlimited), Banished zone, Refresh returning Trash cores, mandatory cost reduction, paying from Reserve or field cores</li>
    <li>Summon / deploy, level by cores, depletion, free core movement, the Soul Core as a normal core</li>
    <li>Attack, block, BP comparison, Life damage by symbols (Life cores go to the Reserve)</li>
    <li>Burst / Mirage Area in the top-left corner of each field (sleeve + SET for a Burst, face-up card for a Mirage, EMPTY when unused; one set per turn), Advent, Soul State, Count, deck-out at the start step</li>
    <li>Magic cards: [Main] in your Main Step, [Flash] also in the two Flash Timings of a battle (defender first, either player, responses possible); CPU casts Magic too</li></ul>
    <b>Not yet</b>
    <ul class="rule-list"><li>Flash effects on Spirits (only Magic uses Flash so far), Mirage effects (the area and setting a Mirage work), [While Braved] effects, Ultimate Trigger (Ultimates themselves work since v0.46), Grandwalker, Flag Nexus, Rebirth, Seal, Heavy Exhaust</li>
    <li>Standard extras: Succession, Soul Magic, Shinkai-ho (Super Unleash), "while attacking" timing</li>
    <li>Most card effects (cards marked with ⚠ in their details)</li><li>Real card data (import your own; add a "block" field for Standard)</li></ul>
    <b>Sources:</b> asia-en.battlespirits.com and www.battlespirits.com</div>`);
}

